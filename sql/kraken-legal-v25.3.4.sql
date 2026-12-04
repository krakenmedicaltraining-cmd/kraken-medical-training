begin;
create table if not exists public.kraken_legal_policies (
 id uuid primary key default gen_random_uuid(),
 policy_key text not null check(policy_key in ('terms','privacy','refunds','membership','cookies','medical','classroom','copyright','complaints','accessibility')),
 version text not null check(length(version) between 1 and 40),
 body text not null check(length(body) between 1 and 100000),
 created_at timestamptz not null default now(),
 created_by uuid not null default auth.uid(),
 unique(policy_key,version)
);
create table if not exists public.kraken_legal_acceptances (
 id uuid primary key default gen_random_uuid(),
 learner_id uuid not null,
 policy_id uuid not null references public.kraken_legal_policies(id) on delete restrict,
 context text not null check(context in ('registration','checkout','membership')),
 order_reference text,
 choices jsonb not null check(jsonb_typeof(choices)='object'),
 accepted_at timestamptz not null default now()
);
create table if not exists public.kraken_privacy_requests (
 id uuid primary key default gen_random_uuid(),
 reference text not null check(length(reference) between 1 and 200),
 request_type text not null check(request_type in ('access','correction','erasure','restriction','portability','objection','other')),
 status text not null default 'received' check(status in ('received','in_progress','closed')),
 received_at timestamptz not null default now(),
 due_at date not null,
 notes text not null default '',
 created_by uuid not null default auth.uid()
);
alter table public.kraken_legal_policies enable row level security;
alter table public.kraken_legal_acceptances enable row level security;
alter table public.kraken_privacy_requests enable row level security;
revoke all on public.kraken_legal_policies,public.kraken_legal_acceptances,public.kraken_privacy_requests from anon,authenticated;
grant select,insert on public.kraken_legal_policies to authenticated;
grant select on public.kraken_legal_acceptances to authenticated;
grant select,insert on public.kraken_privacy_requests to authenticated;
grant update(status,notes,due_at) on public.kraken_privacy_requests to authenticated;
create policy legal_policy_admin_read on public.kraken_legal_policies for select to authenticated using(exists(select 1 from public.admin_users a where a.user_id=auth.uid()));
create policy legal_policy_admin_insert on public.kraken_legal_policies for insert to authenticated with check(created_by=auth.uid() and exists(select 1 from public.admin_users a where a.user_id=auth.uid()));
create policy legal_acceptance_admin_read on public.kraken_legal_acceptances for select to authenticated using(exists(select 1 from public.admin_users a where a.user_id=auth.uid()));
create policy privacy_request_admin_read on public.kraken_privacy_requests for select to authenticated using(exists(select 1 from public.admin_users a where a.user_id=auth.uid()));
create policy privacy_request_admin_insert on public.kraken_privacy_requests for insert to authenticated with check(created_by=auth.uid() and exists(select 1 from public.admin_users a where a.user_id=auth.uid()));
create policy privacy_request_admin_update on public.kraken_privacy_requests for update to authenticated using(exists(select 1 from public.admin_users a where a.user_id=auth.uid())) with check(exists(select 1 from public.admin_users a where a.user_id=auth.uid()));
commit;