begin;
create table public.training_assessment_templates (
 id uuid primary key default gen_random_uuid(),
 course_id uuid not null references public.in_person_courses(id) on delete restrict,
 title text not null check(length(trim(title)) between 1 and 200),
 criteria jsonb not null check(jsonb_typeof(criteria)='array' and jsonb_array_length(criteria) between 1 and 100),
 created_at timestamptz not null default now()
);
create table public.training_assessment_attempts (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null references public.in_person_bookings(id) on delete restrict,
 template_id uuid not null references public.training_assessment_templates(id) on delete restrict,
 template_snapshot jsonb not null,
 results jsonb not null,
 outcome text not null check(outcome in ('pass','not_yet_competent')),
 feedback text not null default '' check(length(feedback)<=4000),
 assessed_by uuid not null references auth.users(id),
 assessed_at timestamptz not null default now()
);
alter table public.training_assessment_templates enable row level security;
alter table public.training_assessment_attempts enable row level security;
revoke all on public.training_assessment_templates,public.training_assessment_attempts from public,anon,authenticated;
grant select,insert on public.training_assessment_templates to authenticated;
grant select on public.training_assessment_attempts to authenticated;
create policy assessment_template_read on public.training_assessment_templates for select to authenticated using(public.kraken_is_admin());
create policy assessment_template_insert on public.training_assessment_templates for insert to authenticated with check(public.kraken_is_admin());
create policy assessment_attempt_read on public.training_assessment_attempts for select to authenticated using(public.kraken_is_admin());
create function public.kraken_record_assessment(p_booking uuid,p_template uuid,p_results jsonb,p_feedback text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare b public.in_person_bookings%rowtype; s public.in_person_sessions%rowtype; t public.training_assessment_templates%rowtype; c jsonb; i integer:=0; passed boolean:=true; result_id uuid;
begin
 if not coalesce(public.kraken_is_admin(),false) then raise exception 'Administrator required'; end if;
 select * into b from public.in_person_bookings where id=p_booking;
 if not found then raise exception 'Booking not found'; end if;
 select * into s from public.in_person_sessions where id=b.session_id for update;
 select * into b from public.in_person_bookings where id=p_booking for update;
 if b.status<>'confirmed' or s.status<>'published' or now()<s.starts_at then raise exception 'Confirmed booking in a started published session required'; end if;
 if not exists(select 1 from public.training_attendance where booking_id=p_booking and status in ('present','late')) then raise exception 'Record attendance first'; end if;
 select * into t from public.training_assessment_templates where id=p_template and course_id=s.course_id;
 if not found then raise exception 'Assessment template not valid for course'; end if;
 if p_results is null or jsonb_typeof(p_results)<>'array' then raise exception 'Invalid results'; end if;
 if jsonb_array_length(p_results)<>jsonb_array_length(t.criteria) then raise exception 'All criteria must be assessed'; end if;
 for c in select value from jsonb_array_elements(t.criteria) loop
 if jsonb_typeof(c)<>'object' or nullif(trim(c->>'label'),'') is null or jsonb_typeof(c->'critical') is distinct from 'boolean' then raise exception 'Invalid template criterion'; end if;
 if (p_results->>i) is null or (p_results->>i) not in ('met','not_met') then raise exception 'All criteria must be assessed'; end if;
 if p_results->>i='not_met' then passed:=false; end if;
 i:=i+1;
 end loop;
 insert into public.training_assessment_attempts(booking_id,template_id,template_snapshot,results,outcome,feedback,assessed_by) values(p_booking,p_template,to_jsonb(t),p_results,case when passed then 'pass' else 'not_yet_competent' end,coalesce(p_feedback,''),auth.uid()) returning id into result_id;
 return result_id;
end; $$;
revoke all on function public.kraken_record_assessment(uuid,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.kraken_record_assessment(uuid,uuid,jsonb,text) to authenticated;
notify pgrst,'reload schema';
commit;