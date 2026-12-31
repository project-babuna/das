-- Apply after free_clarity_leads.sql and the existing payment/Meta migrations.
-- Historical rows deliberately retain NULL links until verified individually.
begin;
set local lock_timeout = '5s';

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete restrict,
  name text not null,
  email text not null check (email = lower(trim(email)) and email <> ''),
  phone text,
  created_at timestamptz not null default now(),
  unique (email, phone)
);

create table if not exists public.offerings (
  id text primary key,
  title text not null,
  description text not null,
  category text not null,
  amount integer not null check (amount >= 0),
  currency text not null default 'INR',
  available boolean not null default true,
  fulfillment text not null check (fulfillment in ('session','enrollment'))
);
insert into public.offerings (id,title,description,category,amount,fulfillment) values
  ('free_clarity_session','Free Clarity Session','Live workshop and Q&A','clarity',0,'session'),
  ('clarity_session','Clarity Session','Three-hour live session','clarity',19900,'session'),
  ('full_program','Full Program','Self-paced business education','course',999900,'enrollment'),
  ('mentorship','DreamAndScale Mentorship','Live guidance and learning resources','mentorship',4999900,'enrollment')
on conflict (id) do nothing;

create table if not exists public.offering_sessions (
  id uuid primary key default gen_random_uuid(),
  offering_id text not null references public.offerings,
  starts_at timestamptz not null,
  meeting_url text check (meeting_url like 'https://%'),
  capacity integer check (capacity > 0),
  status text not null default 'scheduled' check (status in ('scheduled','closed','completed','cancelled')),
  unique (offering_id, starts_at),
  unique (id, offering_id)
);

alter table public.leads add column if not exists user_id uuid references public.users;
alter table public.mentor_applications add column if not exists user_id uuid references public.users;
alter table public.queries add column if not exists user_id uuid references public.users;

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users,
  lead_id uuid unique not null references public.leads,
  offering_id text not null references public.offerings,
  session_id uuid,
  status text not null check (status in ('pending','confirmed','cancelled','refunded')),
  attribution jsonb not null default '{}',
  created_at timestamptz not null default now(),
  foreign key(session_id,offering_id) references public.offering_sessions(id,offering_id),
  unique(user_id,session_id),
  unique(id,user_id,offering_id)
);
create unique index if not exists registrations_program_once on public.registrations(user_id,offering_id)
  where session_id is null;
create index if not exists registrations_session_idx on public.registrations(session_id);
alter table public.payments
  add column if not exists registration_id uuid references public.registrations,
  add column if not exists attribution jsonb,
  add column if not exists checkout_closed_at timestamptz,
  add column if not exists fulfillment_pending boolean not null default false,
  add column if not exists refunded_amount integer not null default 0;
create index if not exists payments_registration_idx on public.payments(registration_id);
create unique index if not exists payments_open_booking_idx on public.payments(registration_id)
  where status='created' and registration_id is not null and checkout_closed_at is null;
create index if not exists payments_fulfillment_idx on public.payments(updated_at) where fulfillment_pending;

alter table public.meta_conversion_events add column if not exists platform_event boolean not null default false;

create table if not exists public.attendance (
  registration_id uuid primary key references public.registrations,
  status text not null check (status in ('attended','absent','cancelled')),
  recorded_at timestamptz not null default now()
);
create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users,
  lead_id uuid unique not null references public.leads,
  answers jsonb not null,
  report jsonb not null,
  completed_at timestamptz not null default now()
);
create index if not exists assessments_customer_idx on public.assessments(user_id, completed_at desc);
create table if not exists public.enrollments (
  registration_id uuid primary key,
  user_id uuid not null,
  offering_id text not null references public.offerings,
  activated_at timestamptz not null default now(),
  expires_at timestamptz,
  status text not null default 'active' check (status in ('active','suspended','revoked')),
  foreign key(registration_id,user_id,offering_id) references public.registrations(id,user_id,offering_id),
  unique(user_id, offering_id)
);
create table if not exists public.learning_resources (
  id uuid primary key default gen_random_uuid(),
  offering_id text not null references public.offerings,
  title text not null,
  content text not null,
  position integer not null,
  published boolean not null default false,
  unique(offering_id,position)
);
create table if not exists public.lesson_progress (
  user_id uuid references public.users,
  resource_id uuid references public.learning_resources,
  completed_at timestamptz not null default now(),
  primary key(user_id,resource_id)
);

insert into public.learning_resources(offering_id,title,position,published,content) values
('full_program','Find a problem worth testing',1,true,
$$Think of a task someone repeated this week because the first attempt went wrong. Describe who experienced it, what they tried and what the extra work cost them.

Ask three people to walk you through the last time this happened. Write down their exact words and how they solved it. Look for time spent, money paid or a deadline missed.

Before you build, choose the strongest example. Write one sentence that names the customer, the problem and the evidence that it matters.$$),
('mentorship','Prepare your first mentor discussion',1,true,
$$Choose one decision you need to make in the next two weeks. What would change if you made the wrong call?

Bring a short note with three things you know from customers, two assumptions you still need to test and one question you want your mentor to challenge.

Finish by proposing a small test. Decide what result would make you continue, change direction or pause.$$)
on conflict (offering_id,position) do nothing;

-- Only server routes can read business records. Even a verified Auth token has
-- no direct access to tables containing attribution or another customer's data.
do $$
declare t text;
begin
  foreach t in array array['users','offerings','offering_sessions','registrations','assessments',
    'attendance','enrollments','learning_resources','lesson_progress','leads','payments',
    'queries','mentor_applications','email_logs','whatsapp_logs','meta_conversion_events','active_page_viewers']
  loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select, insert, update on public.%I to service_role',t);
  end loop;
end $$;
grant delete on public.active_page_viewers to service_role;

-- Serialize identity resolution for a normalized email. A verified Auth ID
-- always wins. Guest submissions never edit a profile or bind a login.
create or replace function public.resolve_customer(p_email text, p_phone text, p_name text, p_auth uuid)
returns uuid language plpgsql set search_path = '' as $$
declare
  mail text := lower(trim(p_email));
  mobile text := nullif(regexp_replace(p_phone, '[^0-9]', '', 'g'),'');
  customer public.users;
begin
  if mail is null or mail = '' then raise exception 'Missing email'; end if;
  if mobile ~ '^(91)?[6-9][0-9]{9}$' then mobile := '+91' || right(mobile,10); end if;
  perform pg_advisory_xact_lock(hashtextextended(mail, 0));
  if p_auth is not null then
    select * into customer from public.users where auth_user_id = p_auth for update;
    if found then
      if customer.email <> mail then raise exception 'Email change requires review'; end if;
      if customer.phone is null and mobile is not null then
        update public.users set phone=mobile, name=coalesce(nullif(p_name,''),name) where id=customer.id;
      end if;
      return customer.id;
    end if;
    if exists(select 1 from public.users where email=mail and auth_user_id is not null) then
      raise exception 'Conflicting account';
    end if;
  end if;
  select * into customer from public.users where email=mail and phone is not distinct from mobile;
  if p_auth is null and customer.id is null and (mobile is null or
      exists(select from public.users where email=mail and phone is null)) then
    -- Link activity to a single email-only profile without changing its contact
    -- details. Only a verified checkout can add a phone to that profile.
    if (select count(*) from public.users where email=mail)=1 then
      select * into customer from public.users where email=mail;
    end if;
  end if;
  if p_auth is not null and mobile is null then
    -- A returning user with multiple guest profiles must resolve the conflict with support.
    if (select count(*) from public.users where email=mail) > 1 then raise exception 'Ambiguous account'; end if;
    select * into customer from public.users where email=mail;
  end if;
  if p_auth is not null and customer.id is null and mobile is not null then
    select * into customer from public.users where email=mail and phone is null and auth_user_id is null;
    if found then update public.users set phone=mobile where id=customer.id; end if;
  end if;
  if customer.id is null then
    insert into public.users(email,phone,name,auth_user_id)
    values (mail,mobile,coalesce(p_name,''),p_auth) returning id into customer.id;
  elsif p_auth is not null then
    update public.users set auth_user_id=p_auth where id=customer.id and auth_user_id is null;
  end if;
  return customer.id;
end $$;

create or replace function public.link_application_customer() returns trigger
language plpgsql set search_path = '' as $$
begin
  if nullif(trim(new.email),'') is not null then
    if tg_table_name='mentor_applications' then
      new.user_id := public.resolve_customer(new.email,null,new.full_name_role,null);
    else
      new.user_id := public.resolve_customer(new.email,new.phone,new.name,null);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists link_application on public.mentor_applications;
create trigger link_application before insert on public.mentor_applications
for each row execute function public.link_application_customer();
drop trigger if exists link_application on public.queries;
create trigger link_application before insert on public.queries
for each row execute function public.link_application_customer();

create or replace function public.record_assessment(p_lead jsonb, p_answers jsonb, p_report jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  customer uuid := public.resolve_customer(p_lead->>'email',p_lead->>'phone',p_lead->>'name',null);
  lead uuid;
begin
  insert into public.leads(user_id,name,email,phone,role,message,source_page,status)
  values(customer,p_lead->>'name',p_lead->>'email',p_lead->>'phone',p_lead->>'role',
    p_lead->>'message',p_lead->>'source_page','assessment_completed') returning id into lead;
  insert into public.assessments(user_id,lead_id,answers,report) values(customer,lead,p_answers,p_report);
  return lead;
end $$;

create or replace function public.book_offering(p_offering text, p_start timestamptz, p_contact jsonb,
  p_auth uuid, p_attribution jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  product public.offerings;
  slot public.offering_sessions;
  customer uuid;
  lead uuid;
  contact_email text := lower(trim(p_contact->>'email'));
begin
  select * into strict product from public.offerings where id=p_offering and available;
  if (product.amount=0) <> (product.id='free_clarity_session') then raise exception 'Invalid price'; end if;
  if product.fulfillment='enrollment' and p_auth is null then raise exception 'Login required'; end if;
  if product.id='free_clarity_session' then
    perform pg_advisory_xact_lock(hashtextextended(p_contact->>'phone', 1));
    if exists(select from public.leads where is_free_clarity and phone=p_contact->>'phone'
              and free_clarity_session_at=p_start) then return null; end if;
  end if;
  customer := public.resolve_customer(contact_email,p_contact->>'phone',p_contact->>'name',p_auth);
  perform 1 from public.users where id=customer for update;
  if product.fulfillment='session' then
    if p_start is null or p_start <= now() then raise exception 'Session closed'; end if;
    insert into public.offering_sessions(offering_id,starts_at) values(product.id,p_start)
      on conflict (offering_id,starts_at) do nothing;
    select * into strict slot from public.offering_sessions
      where offering_id=product.id and starts_at=p_start for update;
    if slot.status <> 'scheduled' then raise exception 'Session closed'; end if;
  end if;
  select lead_id into lead from public.registrations where user_id=customer and offering_id=product.id
    and session_id is not distinct from slot.id;
  if found then
    if product.amount=0 then return null; end if;
    -- A new attempt after a full refund may reactivate a refunded enrollment.
    update public.registrations set status='pending' where lead_id=lead and status='refunded';
    return lead;
  end if;
  if slot.capacity is not null and (select count(*) from public.registrations
    where session_id=slot.id and status in ('confirmed','pending')) >= slot.capacity then
    raise exception 'Session full';
  end if;
  if product.id='free_clarity_session' then
    lead := public.register_free_clarity_session(p_contact->>'phone',p_contact->>'name',contact_email,
      p_contact->>'role',p_start,p_attribution)::uuid;
    if lead is null then return null; end if;
    update public.leads set user_id=customer where id=lead;
  else
    insert into public.leads(user_id,name,email,phone,role,interest,message,source_page,
      utm_source,utm_medium,utm_campaign)
    values(customer,p_contact->>'name',contact_email,p_contact->>'phone',p_contact->>'role',
      product.id,p_contact->>'message',p_contact->>'source_page',
      p_attribution->>'utm_source',p_attribution->>'utm_medium',p_attribution->>'utm_campaign')
    returning id into lead;
  end if;
  insert into public.registrations(user_id,lead_id,offering_id,session_id,status,attribution)
    values(customer,lead,product.id,slot.id,case when product.amount=0 then 'confirmed' else 'pending' end,
    p_attribution - array['meta_fbp','meta_fbc','client_ip_address','client_user_agent']);
  return lead;
end $$;

-- Verified payment is committed first. Reconciliation locks the booking, so
-- webhook and browser delivery can safely run concurrently or in either order.
create or replace function public.fulfill_payment(p_payment uuid)
returns void language plpgsql set search_path = '' as $$
declare
  charge public.payments;
  booking public.registrations;
  paid boolean;
begin
  select * into strict charge from public.payments where id=p_payment for update;
  if charge.status not in ('success','refunded') then return; end if;
  if charge.registration_id is null then
    update public.leads set payment_status=charge.status,
      status=case when charge.status='success' then 'paid' else 'refunded' end
      where id=charge.lead_id;
  else
    select * into strict booking from public.registrations where id=charge.registration_id
      and lead_id=charge.lead_id and offering_id=charge.program_id for update;
    select exists(select 1 from public.payments where registration_id=booking.id and status='success') into paid;
    update public.registrations set status=case when paid then 'confirmed' else 'refunded' end where id=booking.id;
    update public.leads set payment_status=case when paid then 'success' else 'refunded' end,
      status=case when paid then 'paid' else 'refunded' end where id=charge.lead_id;
    if booking.session_id is null then
      if paid then
        insert into public.enrollments(registration_id,user_id,offering_id)
          values(booking.id,booking.user_id,booking.offering_id)
          on conflict (registration_id) do update set status='active',activated_at=now(),expires_at=null
          where public.enrollments.status='revoked' and booking.status='pending';
      else
        update public.enrollments set status='revoked' where registration_id=booking.id;
      end if;
    end if;
  end if;
  update public.payments set fulfillment_pending=false where id=p_payment;
end $$;

do $$
declare f regprocedure;
begin
  foreach f in array array[
    'public.resolve_customer(text,text,text,uuid)'::regprocedure,
    'public.link_application_customer()'::regprocedure,
    'public.record_assessment(jsonb,jsonb,jsonb)'::regprocedure,
    'public.book_offering(text,timestamptz,jsonb,uuid,jsonb)'::regprocedure,
    'public.fulfill_payment(uuid)'::regprocedure]
  loop
    execute format('revoke all on function %s from public, anon, authenticated',f);
    execute format('grant execute on function %s to service_role',f);
  end loop;
end $$;
notify pgrst, 'reload schema';
commit;
