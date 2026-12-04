begin;
create table public.kraken_registration_consent_tests (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null,
 terms_policy_id uuid not null references public.kraken_legal_policies(id),
 privacy_policy_id uuid not null references public.kraken_legal_policies(id),
 age_confirmed boolean not null check(age_confirmed),
 terms_accepted boolean not null check(terms_accepted),
 privacy_acknowledged boolean not null check(privacy_acknowledged),
 marketing_opt_in boolean not null default false,
 recorded_at timestamptz not null default now()
);
alter table public.kraken_registration_consent_tests enable row level security;
revoke all on public.kraken_registration_consent_tests from public,anon,authenticated;
grant select on public.kraken_registration_consent_tests to authenticated;
create policy registration_tests_admin_read on public.kraken_registration_consent_tests for select to authenticated using(exists(select 1 from public.admin_users where user_id=auth.uid()));
create function public.kraken_test_registration_consent(p_terms uuid,p_privacy uuid,p_age boolean,p_accept boolean,p_ack boolean,p_marketing boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare result_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Administrator required'; end if;
 if p_age is distinct from true or p_accept is distinct from true or p_ack is distinct from true then raise exception 'Required confirmations missing'; end if;
 if not exists(select 1 from public.kraken_legal_policies where id=p_terms and policy_key='terms' and review_state<>'archived') or not exists(select 1 from public.kraken_legal_policies where id=p_privacy and policy_key='privacy' and review_state<>'archived') then raise exception 'Invalid policy versions'; end if;
 insert into public.kraken_registration_consent_tests(actor_id,terms_policy_id,privacy_policy_id,age_confirmed,terms_accepted,privacy_acknowledged,marketing_opt_in) values(auth.uid(),p_terms,p_privacy,true,true,true,coalesce(p_marketing,false)) returning id into result_id;
 return result_id;
end;$$;
revoke all on function public.kraken_test_registration_consent(uuid,uuid,boolean,boolean,boolean,boolean) from public,anon,authenticated;
grant execute on function public.kraken_test_registration_consent(uuid,uuid,boolean,boolean,boolean,boolean) to authenticated;
commit;