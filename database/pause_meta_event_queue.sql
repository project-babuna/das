-- Keep the previous Meta outbox and payment records for reference.
do $$
begin
  if exists (
    select 1
    from pg_trigger
    where tgrelid = to_regclass('public.payments')
      and tgname = 'queue_clarity_meta_purchase'
      and not tgisinternal
  ) then
    alter table public.payments disable trigger queue_clarity_meta_purchase;
  end if;
end;
$$;
