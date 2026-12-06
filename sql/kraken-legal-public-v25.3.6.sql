-- Public read-only release view. No policies are activated by this migration.
create table if not exists public.kraken_legal_publication (
 policy_id uuid primary key references public.kraken_legal_policies(id) on delete restrict,
 policy_key text not null unique,
 version text not null,
 body text not null,
 published_at timestamptz not null default now()
);
alter table public.kraken_legal_publication enable row level security;
revoke all on public.kraken_legal_publication from anon, authenticated;
grant select on public.kraken_legal_publication to anon, authenticated;
drop policy if exists legal_public_read on public.kraken_legal_publication;
create policy legal_public_read on public.kraken_legal_publication for select to anon, authenticated using (true);
