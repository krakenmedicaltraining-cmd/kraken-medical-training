begin;
create table public.kraken_contract_confirmation_tests (
 id uuid primary key default gen_random_uuid(),
 checkout_test_id uuid not null unique references public.kraken_checkout_consent_tests(id),
 created_by uuid not null,
 created_at timestamptz not null default now(),
 snapshot jsonb not null
);
alter table public.kraken_contract_confirmation_tests enable row level security;
revoke all on public.kraken_contract_confirmation_tests from public,anon,authenticated;
grant select on public.kraken_contract_confirmation_tests to authenticated;
create policy contract_tests_admin_read on public.kraken_contract_confirmation_tests for select to authenticated using(exists(select 1 from public.admin_users where user_id=auth.uid()));
create function public.kraken_test_contract_confirmation(p_test uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare t public.kraken_checkout_consent_tests%rowtype; docs jsonb; result_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Administrator required'; end if;
 select * into t from public.kraken_checkout_consent_tests where id=p_test for update;
 if not found then raise exception 'Checkout test not found'; end if;
 select id into result_id from public.kraken_contract_confirmation_tests where checkout_test_id=p_test;
 if found then return result_id; end if;
 select jsonb_agg(jsonb_build_object('id',id,'key',policy_key,'version',version,'body',body) order by policy_key) into docs from public.kraken_legal_policies where id=any(t.policy_ids);
 if docs is null or jsonb_array_length(docs)<>cardinality(t.policy_ids) then raise exception 'Missing policy snapshot'; end if;
 insert into public.kraken_contract_confirmation_tests(checkout_test_id,created_by,snapshot) values(t.id,auth.uid(),jsonb_build_object('test_only',true,'scenario',t.scenario,'consent_recorded_at',t.recorded_at,'choices',t.choices,'policies',docs)) returning id into result_id;
 return result_id;
end;$$;
revoke all on function public.kraken_test_contract_confirmation(uuid) from public,anon,authenticated;
grant execute on function public.kraken_test_contract_confirmation(uuid) to authenticated;
commit;