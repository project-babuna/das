-- Run after deploying the app that writes Free Clarity registrations to leads.
begin;

do $$
begin
  if to_regclass('public.free_clarity_registrations') is null then
    return;
  end if;

  lock table public.free_clarity_registrations in access exclusive mode;

  -- Include registrations accepted by the old deployment during the rollout.
  perform public.save_free_clarity_lead(mobile, name, email, profession, created_at, verified_at)
  from public.free_clarity_registrations;

  if exists (
    select 1
    from public.free_clarity_registrations as legacy
    where not exists (
      select 1 from public.leads as lead
      where lead.phone = legacy.mobile
        and lead.free_clarity_verified_at >= legacy.verified_at
        and lead.created_at <= legacy.created_at
    )
  ) then
    raise exception 'Some legacy Free Clarity registrations were not migrated';
  end if;

  drop table public.free_clarity_registrations;
end;
$$;

notify pgrst, 'reload schema';
commit;
