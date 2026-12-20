create table if not exists public.free_clarity_registrations (
  mobile text primary key check (mobile ~ '^\+91[6-9][0-9]{9}$'),
  name text not null,
  email text not null,
  profession text not null,
  created_at timestamptz not null default now(),
  verified_at timestamptz not null default now()
);

alter table public.free_clarity_registrations enable row level security;
revoke all on public.free_clarity_registrations from anon, authenticated;
grant select, insert, update on public.free_clarity_registrations to service_role;
