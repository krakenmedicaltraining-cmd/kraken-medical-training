begin;
create table public.kraken_legal_release_candidates (
 policy_key text primary key,
 policy_id uuid not null references public.kraken_legal_policies(id),
 selected_by uuid not null,
 selected_at timestamptz not null default now()
);
create table public.kraken_legal_release_events (
 id uuid primary key default gen_random_uuid(),
 policy_key text not null,
 policy_id uuid not null references public.kraken_legal_policies(id),
 action text not null check(action in ('selected','removed')),
 actor_id uuid not null,
 occurred_at timestamptz not null default now()
);
alter table public.kraken_legal_release_candidates enable row level security;
alter table public.kraken_legal_release_events enable row level security;
revoke all on public.kraken_legal_release_candidates,public.kraken_legal_release_events from public,anon,authenticated;
grant select on public.kraken_legal_release_candidates,public.kraken_legal_release_events to authenticated;
create policy legal_candidate_admin_read on public.kraken_legal_release_candidates for select to authenticated using(exists(select 1 from public.admin_users where user_id=auth.uid()));
create policy legal_release_event_admin_read on public.kraken_legal_release_events for select to authenticated using(exists(select 1 from public.admin_users where user_id=auth.uid()));
create function public.kraken_legal_stage_release(p_id uuid,p_remove boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare p public.kraken_legal_policies%rowtype;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Administrator required'; end if;
 select * into p from public.kraken_legal_policies where id=p_id for update;
 if not found then raise exception 'Policy not found'; end if;
 if p_remove then
 delete from public.kraken_legal_release_candidates where policy_key=p.policy_key and policy_id=p.id;
 if not found then return; end if;
 else
 if p.review_state<>'reviewed' or p.version ilike 'test%' then raise exception 'Only reviewed non-test policies can be staged'; end if;
 insert into public.kraken_legal_release_candidates(policy_key,policy_id,selected_by) values(p.policy_key,p.id,auth.uid())
 on conflict(policy_key) do update set policy_id=excluded.policy_id,selected_by=excluded.selected_by,selected_at=now();
 end if;
 insert into public.kraken_legal_release_events(policy_key,policy_id,action,actor_id) values(p.policy_key,p.id,case when p_remove then 'removed' else 'selected' end,auth.uid());
end;$$;
revoke all on function public.kraken_legal_stage_release(uuid,boolean) from public,anon,authenticated;
grant execute on function public.kraken_legal_stage_release(uuid,boolean) to authenticated;
commit;