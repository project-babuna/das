-- Run in the SQL editor after customer_platform.sql. Results contain counts only.
with old_contacts as (
  select nullif(lower(trim(email)), '') email,
         nullif(regexp_replace(regexp_replace(phone, '[^0-9]', '', 'g'), '^91([6-9][0-9]{9})$', '\1'), '') phone
  from public.leads where user_id is null
)
select count(*) as unlinked_leads,
  count(*) filter (where email is null or phone is null) as incomplete_contacts,
  (select count(*) from (select email from old_contacts where email is not null group by email
    having count(distinct phone)>1) a) as emails_with_multiple_phones,
  (select count(*) from (select phone from old_contacts where phone is not null group by phone
    having count(distinct email)>1) b) as phones_with_multiple_emails,
  (select count(*) from public.payments where registration_id is null and status='success') as unlinked_purchases
from old_contacts;

-- One row per independently verified purchase. Leave empty for review.
-- Verify account ownership and the actual Razorpay capture and refunds first.
-- Supply the confirmed auth UUID, lead UUID, order, payment reference and session UUID
-- (NULL for a course). Keep the filled-in copy private. Dry run rolls back by default.
begin;
create temporary table approved_purchases (
  auth_id uuid not null, lead_id uuid primary key,
  order_ref text unique not null, payment_ref text unique not null, session_id uuid
) on commit drop;
-- insert into approved_purchases values ('…','…','order_…','pay_…',null);
do $$
declare
  mapping record;
  customer uuid;
  charge public.payments;
  original public.leads;
  booking uuid;
begin
  for mapping in select * from approved_purchases loop
    select u.id into strict customer from public.users u join auth.users a on a.id=u.auth_user_id
      where a.id=mapping.auth_id and lower(a.email)=u.email and a.email_confirmed_at is not null for update of u;
    select * into strict original from public.leads where id=mapping.lead_id
      and user_id is null and not is_free_clarity and status <> 'assessment_completed' for update;
    select * into strict charge from public.payments where lead_id=original.id
      and razorpay_order_id=mapping.order_ref and razorpay_payment_id=mapping.payment_ref
      and status='success' and refunded_amount=0 and registration_id is null
      and amount=expected_amount and amount>0 and currency=expected_currency
      and program_id=original.interest for update;
    if not exists(select from public.offerings where id=charge.program_id
      and (fulfillment='session')=(mapping.session_id is not null)) then
      raise exception 'Check the offering and session for the reviewed payment';
    end if;
    update public.leads set user_id=customer where id=original.id;
    insert into public.registrations(user_id,lead_id,offering_id,session_id,status,created_at,attribution)
    values(customer,original.id,charge.program_id,mapping.session_id,'pending',original.created_at,
      jsonb_strip_nulls(jsonb_build_object('utm_source',original.utm_source,'utm_medium',original.utm_medium,
        'utm_campaign',original.utm_campaign,'source_page',original.source_page))) returning id into booking;
    update public.payments set registration_id=booking where id=charge.id;
    perform public.fulfill_payment(charge.id);
  end loop;
end $$;
select count(*) as reviewed_purchases_linked from approved_purchases a join public.payments p
  on p.razorpay_order_id=a.order_ref where p.registration_id is not null;
-- Only in an approved private copy, replace rollback with commit after reviewing the dry run.
rollback;
