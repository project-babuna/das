begin;

alter table public.leads
  add column if not exists free_clarity_verified_at timestamptz,
  add column if not exists is_free_clarity boolean not null default false,
  add column if not exists free_clarity_session_at timestamptz,
  add column if not exists free_clarity_attribution jsonb;

update public.leads set is_free_clarity = true
where free_clarity_verified_at is not null and not is_free_clarity;

-- Preserve the legacy signup path for older deployments and the legacy migration.
drop index if exists public.leads_free_clarity_phone_idx;
create unique index leads_free_clarity_phone_idx
  on public.leads (phone) where is_free_clarity and free_clarity_session_at is null;

create unique index if not exists leads_free_clarity_phone_session_idx
  on public.leads (phone, free_clarity_session_at)
  where is_free_clarity and free_clarity_session_at is not null;

create or replace function public.save_free_clarity_lead(
  p_phone text,
  p_name text,
  p_email text,
  p_role text,
  p_created_at timestamptz default now(),
  p_verified_at timestamptz default now()
) returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.leads (
    name, email, phone, role, interest, source_page, status, payment_status,
    message, utm_source, utm_medium, utm_campaign, created_at, free_clarity_verified_at, is_free_clarity
  )
  values (
    p_name, p_email, p_phone, p_role, 'clarity_session',
    '/free-startup-and-business-clarity-session', 'registered', 'pending',
    '', '', '', '', p_created_at, p_verified_at, true
  )
  on conflict (phone) where is_free_clarity and free_clarity_session_at is null
  do update set
    name = case when excluded.free_clarity_verified_at >= leads.free_clarity_verified_at then excluded.name else leads.name end,
    email = case when excluded.free_clarity_verified_at >= leads.free_clarity_verified_at then excluded.email else leads.email end,
    role = case when excluded.free_clarity_verified_at >= leads.free_clarity_verified_at then excluded.role else leads.role end,
    created_at = least(leads.created_at, excluded.created_at),
    free_clarity_verified_at = greatest(leads.free_clarity_verified_at, excluded.free_clarity_verified_at)
  where excluded.free_clarity_verified_at is not null;
$$;

revoke execute on function public.save_free_clarity_lead(text, text, text, text, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.save_free_clarity_lead(text, text, text, text, timestamptz, timestamptz)
  to service_role;

-- The default keeps older five-argument registration clients working.
drop function if exists public.register_free_clarity_session(text, text, text, text, timestamptz);

create or replace function public.register_free_clarity_session(
  p_phone text,
  p_name text,
  p_email text,
  p_role text,
  p_session_at timestamptz,
  p_attribution jsonb default '{}'::jsonb
) returns text
language sql
security invoker
set search_path = ''
as $$
  insert into public.leads (
    name, email, phone, role, interest, source_page, status, payment_status,
    message, utm_source, utm_medium, utm_campaign, free_clarity_session_at, is_free_clarity,
    free_clarity_attribution
  )
  values (
    p_name, p_email, p_phone, p_role, 'clarity_session',
    '/free-startup-and-business-clarity-session', 'registered', 'pending',
    '', coalesce(p_attribution->>'utm_source', ''), coalesce(p_attribution->>'utm_medium', ''),
    coalesce(p_attribution->>'utm_campaign', ''), p_session_at, true,
    jsonb_strip_nulls(p_attribution - array['utm_source', 'utm_medium', 'utm_campaign'])
  )
  on conflict (phone, free_clarity_session_at)
    where is_free_clarity and free_clarity_session_at is not null
  do nothing
  returning id::text;
$$;

revoke execute on function public.register_free_clarity_session(text, text, text, text, timestamptz, jsonb)
  from public, anon, authenticated;
grant execute on function public.register_free_clarity_session(text, text, text, text, timestamptz, jsonb)
  to service_role;

notify pgrst, 'reload schema';
commit;
