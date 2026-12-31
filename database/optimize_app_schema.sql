-- For existing DreamAndScale tables. Inspect review_app_schema.sql first.
-- All eight tables are used through server-side service-role routes in this application.
begin;
set local lock_timeout = '3s';

alter table public.leads enable row level security;
alter table public.payments enable row level security;
alter table public.queries enable row level security;
alter table public.email_logs enable row level security;
alter table public.whatsapp_logs enable row level security;
alter table public.mentor_applications enable row level security;
alter table public.meta_conversion_events enable row level security;
alter table public.active_page_viewers enable row level security;

revoke all privileges on table
  public.leads, public.payments, public.queries, public.email_logs,
  public.whatsapp_logs, public.mentor_applications, public.meta_conversion_events,
  public.active_page_viewers
from public, anon, authenticated;
commit;

-- Skip any index already covered under another name in the catalog report.
-- These ordinary builds can briefly block writes on small tables. For busy/large
-- tables, execute each CREATE INDEX separately with CONCURRENTLY outside a transaction.
begin;
set local lock_timeout = '3s';

-- Payment reminders look up successful payments by lead; the leading column also
-- supports foreign-key checks when a lead is changed or deleted.
create index if not exists payments_lead_id_status_idx
  on public.payments (lead_id, status);

-- The admin lists request newest-first pages and optional date ranges.
create index if not exists leads_created_at_idx
  on public.leads (created_at desc nulls last);
create index if not exists leads_free_clarity_created_at_idx
  on public.leads (created_at desc nulls last) where is_free_clarity;
create index if not exists payments_created_at_idx
  on public.payments (created_at desc nulls last);
create index if not exists queries_created_at_idx
  on public.queries (created_at desc nulls last);

-- Older installations can have the log tables without the provider ID uniqueness
-- declared in their setup scripts. The Resend webhook expects at most one match.
-- Pending and failed sends may still have NULL provider IDs.
create unique index if not exists email_logs_provider_message_id_key
  on public.email_logs (provider_message_id);
create unique index if not exists whatsapp_logs_provider_message_id_key
  on public.whatsapp_logs (provider_message_id);
commit;
