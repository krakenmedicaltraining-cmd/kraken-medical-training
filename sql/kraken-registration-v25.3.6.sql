create or replace function public.kraken_enforce_signup_legal()
returns trigger language plpgsql security definer set search_path='' as $$
declare t uuid; p uuid; m jsonb;
begin
 m := coalesce(new.raw_user_meta_data,'{}'::jsonb)->'kraken_registration';
 select policy_id into t from public.kraken_legal_publication where policy_key='terms';
 select policy_id into p from public.kraken_legal_publication where policy_key='privacy';
 if (select count(*) from public.kraken_legal_publication) <> 10 or t is null or p is null or m is null
 or (m->>'terms_id') is distinct from t::text
 or (m->>'privacy_id') is distinct from p::text
 or (m->'age_confirmed') is distinct from 'true'::jsonb
 or (m->'terms_accepted') is distinct from 'true'::jsonb
 or (m->'privacy_acknowledged') is distinct from 'true'::jsonb
 then raise exception 'Registration requires current legal agreements'; end if;
 insert into public.kraken_legal_acceptances(learner_id,policy_id,context,choices)
 values(new.id,t,'registration',jsonb_build_object('age_confirmed',true,'terms_accepted',true)),
 (new.id,p,'registration',jsonb_build_object('privacy_acknowledged',true));
 return new;
end; $$;
revoke all on function public.kraken_enforce_signup_legal() from public,anon,authenticated;
drop trigger if exists kraken_signup_legal on auth.users;
create trigger kraken_signup_legal after insert on auth.users for each row execute function public.kraken_enforce_signup_legal();