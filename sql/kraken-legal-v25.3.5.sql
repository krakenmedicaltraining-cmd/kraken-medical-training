begin;
alter table public.kraken_legal_policies add column if not exists review_state text not null default 'draft' check(review_state in ('draft','reviewed','archived'));
create table if not exists public.kraken_legal_review_events (
 id uuid primary key default gen_random_uuid(),
 policy_id uuid not null references public.kraken_legal_policies(id),
 actor_id uuid not null,
 old_state text not null,
 new_state text not null,
 occurred_at timestamptz not null default now()
);
alter table public.kraken_legal_review_events enable row level security;
revoke all on public.kraken_legal_review_events from anon,authenticated;
grant select on public.kraken_legal_review_events to authenticated;
create policy legal_review_events_admin_read on public.kraken_legal_review_events for select to authenticated using(exists(select 1 from public.admin_users where user_id=auth.uid()));
create or replace function public.kraken_legal_review(p_id uuid,p_state text) returns void language plpgsql security definer set search_path='' as $$
declare old_value text;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Administrator required'; end if;
 if p_state is null or p_state not in ('draft','reviewed','archived') then raise exception 'Invalid review state'; end if;
 select review_state into old_value from public.kraken_legal_policies where id=p_id for update;
 if not found then raise exception 'Policy not found'; end if;
 if old_value=p_state then return; end if;
 update public.kraken_legal_policies set review_state=p_state where id=p_id;
 insert into public.kraken_legal_review_events(policy_id,actor_id,old_state,new_state) values(p_id,auth.uid(),old_value,p_state);
end;$$;
revoke all on function public.kraken_legal_review(uuid,text) from public,anon,authenticated;
grant execute on function public.kraken_legal_review(uuid,text) to authenticated;
-- Prevent clients from setting review state or timestamps directly.
revoke insert on public.kraken_legal_policies from authenticated;
grant insert(policy_key,version,body) on public.kraken_legal_policies to authenticated;
commit;