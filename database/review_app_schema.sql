-- Read-only catalog checks. Run before and after optimize_app_schema.sql.
-- The results describe database objects and permissions without returning customer records.
select c.relname as table_name, c.relrowsecurity as rls_enabled,
       r.role_name, has_any_column_privilege(r.role_name, c.oid, 'SELECT') as can_read_any_column,
       has_any_column_privilege(r.role_name, c.oid, 'INSERT, UPDATE')
         or has_table_privilege(r.role_name, c.oid, 'DELETE, TRUNCATE') as can_change_data
from pg_class c
cross join (values ('anon'::name), ('authenticated'::name), ('service_role'::name)) r(role_name)
where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  and c.relname in ('leads', 'payments', 'queries', 'email_logs', 'whatsapp_logs',
                    'mentor_applications', 'meta_conversion_events', 'active_page_viewers')
order by c.relname, r.role_name;

select tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in (
  'leads', 'payments', 'queries', 'email_logs', 'whatsapp_logs',
  'mentor_applications', 'meta_conversion_events', 'active_page_viewers'
) order by tablename, policyname;

-- Compare definitions as well as names, including session uniqueness predicates.
select t.relname as table_name, i.indisvalid as valid, pg_get_indexdef(i.indexrelid) as definition
from pg_index i join pg_class t on t.oid = i.indrelid
where t.relnamespace = 'public'::regnamespace and t.relname in (
  'leads', 'payments', 'queries', 'email_logs', 'whatsapp_logs',
  'mentor_applications', 'meta_conversion_events', 'active_page_viewers'
) order by t.relname, definition;

select p.oid::regprocedure as registration_function,
       pg_get_function_result(p.oid) as returns_type,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service_execute
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.proname = 'register_free_clarity_session';

-- Both counts should be zero before enforcing provider message uniqueness.
select 'email_logs' as table_name, count(*) as duplicate_provider_id_groups
from (select provider_message_id from public.email_logs where provider_message_id is not null
      group by provider_message_id having count(*) > 1) as duplicates
union all
select 'whatsapp_logs', count(*)
from (select provider_message_id from public.whatsapp_logs where provider_message_id is not null
      group by provider_message_id having count(*) > 1) as duplicates;
