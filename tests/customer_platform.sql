-- Disposable test database only. Run as postgres after customer_platform.sql.
begin;
insert into auth.users(id) values ('10000000-0000-0000-0000-000000000001');
insert into auth.users(id) values ('10000000-0000-0000-0000-000000000002');
set local role service_role;
do $$
declare
 contact jsonb := '{"name":"Demo","phone":"+919876543210","email":"Demo@example.test","role":"founder"}';
 account uuid := '10000000-0000-0000-0000-000000000001';
 first_lead uuid;
 customer uuid;
 booked uuid;
 charge uuid;
begin
 first_lead := public.book_offering('free_clarity_session',now()+interval '7 days',contact,null,'{"utm_campaign":"A"}');
 if first_lead is null or public.book_offering('free_clarity_session',now()+interval '7 days',contact,null,'{}') is not null then raise exception 'free duplicate'; end if;
 select user_id into strict customer from public.leads where id=first_lead;
 contact := contact || '{"phone":"9876543210"}'::jsonb;
 perform public.record_assessment(contact,'{}','{}');
 first_lead := public.book_offering('clarity_session',now()+interval '14 days',contact,null,'{}');
 if first_lead is distinct from public.book_offering('clarity_session',now()+interval '14 days',contact,null,'{}') then raise exception 'guest retry'; end if;
 select id into strict booked from public.registrations where lead_id=first_lead;
 insert into public.payments(registration_id,lead_id,amount,status) values(booked,first_lead,19900,'created');
 begin
   insert into public.payments(registration_id,lead_id,amount,status) values(booked,first_lead,19900,'created');
   raise exception 'two open orders';
 exception when unique_violation then null;
 end;
 begin
   perform public.book_offering('full_program',null,contact,null,'{}');
   raise exception 'premium checkout accepted without authentication';
 exception when raise_exception then
   if sqlerrm <> 'Login required' then raise; end if;
 end;
 first_lead := public.book_offering('full_program',null,contact,account,'{"utm_campaign":"B"}');
 select id into strict booked from public.registrations where lead_id=first_lead and user_id=customer;
 if (select count(*) from public.registrations where user_id=customer) <> 3 then raise exception 'unlinked'; end if;
 if (select count(*) from public.assessments where user_id=customer) <> 1 then raise exception 'assessment lost'; end if;
 insert into public.payments(registration_id,lead_id,program_id,amount,status,fulfillment_pending)
 values(booked,first_lead,'full_program',999900,'success',true) returning id into charge;
 perform public.fulfill_payment(charge);
 perform public.fulfill_payment(charge);
 if (select count(*) from public.enrollments where user_id=customer and status='active')<>1 then raise exception 'enrollment'; end if;
 if exists(select from public.payments where id=charge and fulfillment_pending) then raise exception 'still pending'; end if;
 if not exists(select from public.registrations where user_id=customer and attribution->>'utm_campaign'='A') then raise exception 'lost original attribution'; end if;
 update public.payments set status='refunded' where id=charge;
 perform public.fulfill_payment(charge);
 if exists(select from public.enrollments where user_id=customer and status='active') then raise exception 'refund'; end if;
 if public.book_offering('full_program',null,contact,account,'{}') is distinct from first_lead then raise exception 'refund retry'; end if;
 insert into public.payments(registration_id,lead_id,program_id,amount,status,fulfillment_pending)
 values(booked,first_lead,'full_program',999900,'success',true) returning id into charge;
 perform public.fulfill_payment(charge);
 if not exists(select from public.enrollments where user_id=customer and status='active') then raise exception 'repurchase'; end if;
 customer := public.resolve_customer('login@example.test',null,'','10000000-0000-0000-0000-000000000002');
 contact := contact || '{"email":"login@example.test","phone":"9876543211"}'::jsonb;
 first_lead := public.book_offering('clarity_session',now()+interval '14 days',contact,null,'{}');
 if not exists(select from public.leads where id=first_lead and user_id=customer) then raise exception 'login before booking'; end if;
 if exists(select from public.users where id=customer and phone is not null) then raise exception 'guest modified verified profile'; end if;
 if has_table_privilege('authenticated','public.learning_resources','select') or has_table_privilege('anon','public.registrations','select') then raise exception 'direct access'; end if;
 if has_function_privilege('authenticated','public.resolve_customer(text,text,text,uuid)','execute') then raise exception 'bad access'; end if;
end $$;
rollback;
