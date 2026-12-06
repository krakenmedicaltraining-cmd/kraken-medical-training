begin;
create table public.kraken_checkout_consent_tests (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null,
 scenario text not null check(scenario in ('digital','classroom','membership','mixed')),
 policy_ids uuid[] not null,
 choices jsonb not null,
 recorded_at timestamptz not null default now()
);
alter table public.kraken_checkout_consent_tests enable row level security;
revoke all on public.kraken_checkout_consent_tests from public,anon,authenticated;
grant select on public.kraken_checkout_consent_tests to authenticated;
create policy checkout_tests_admin_read on public.kraken_checkout_consent_tests for select to authenticated using(exists(select 1 from public.admin_users where user_id=auth.uid()));
create function public.kraken_test_checkout_consent(p_scenario text,p_policies uuid[],p_terms boolean,p_digital boolean,p_loss boolean,p_service boolean,p_service_loss boolean,p_renewal boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare required_keys text[]; actual_keys text[]; result_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Administrator required'; end if;
 required_keys:=case p_scenario when 'digital' then array['refunds','terms'] when 'classroom' then array['classroom','refunds','terms'] when 'membership' then array['membership','refunds','terms'] when 'mixed' then array['classroom','membership','refunds','terms'] else null end;
 if required_keys is null or p_terms is distinct from true then raise exception 'Scenario and terms confirmation required'; end if;
 select array_agg(policy_key order by policy_key) into actual_keys from public.kraken_legal_policies where id=any(p_policies) and review_state<>'archived';
 if actual_keys is distinct from required_keys or cardinality(p_policies) is distinct from cardinality(required_keys) then raise exception 'Invalid policy selection'; end if;
 if p_digital is null or p_loss is null or p_service is null or p_service_loss is null or p_renewal is null then raise exception 'Missing choice'; end if;
 if p_digital<>p_loss or p_service<>p_service_loss then raise exception 'Early supply confirmations must be paired'; end if;
 if p_scenario not in ('digital','mixed') and (p_digital or p_loss) then raise exception 'Digital choices not applicable'; end if;
 if p_scenario not in ('classroom','membership','mixed') and (p_service or p_service_loss) then raise exception 'Service choices not applicable'; end if;
 if p_renewal is distinct from (p_scenario in ('membership','mixed')) then raise exception 'Renewal acknowledgement mismatch'; end if;
 insert into public.kraken_checkout_consent_tests(actor_id,scenario,policy_ids,choices) values(auth.uid(),p_scenario,p_policies,jsonb_build_object('terms',p_terms,'digital_early',p_digital,'digital_loss',p_loss,'service_early',p_service,'service_full_performance_ack',p_service_loss,'renewal',p_renewal)) returning id into result_id;
 return result_id;
end;$$;
revoke all on function public.kraken_test_checkout_consent(text,uuid[],boolean,boolean,boolean,boolean,boolean,boolean) from public,anon,authenticated;
grant execute on function public.kraken_test_checkout_consent(text,uuid[],boolean,boolean,boolean,boolean,boolean,boolean) to authenticated;
commit;