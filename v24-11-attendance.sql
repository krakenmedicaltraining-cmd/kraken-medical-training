begin;
create table public.training_attendance (
 booking_id uuid primary key references public.in_person_bookings(id) on delete restrict,
 status text not null check(status in ('present','late','absent','withdrawn','unmarked')),
 arrival_at timestamptz, departure_at timestamptz, notes text not null default '' check(length(notes)<=2000),
 recorded_by uuid not null references auth.users(id), recorded_at timestamptz not null default now(),
 check(departure_at is null or (arrival_at is not null and departure_at>=arrival_at))
);
create table public.training_attendance_history (
 id bigint generated always as identity primary key, booking_id uuid not null references public.in_person_bookings(id) on delete restrict,
 previous_record jsonb, new_record jsonb not null, recorded_by uuid not null references auth.users(id), recorded_at timestamptz not null default now()
);
alter table public.training_attendance enable row level security;
alter table public.training_attendance_history enable row level security;
revoke all on public.training_attendance,public.training_attendance_history from public,anon,authenticated;
grant select on public.training_attendance,public.training_attendance_history to authenticated;
create policy attendance_admin_read on public.training_attendance for select to authenticated using(public.kraken_is_admin());
create policy attendance_history_admin_read on public.training_attendance_history for select to authenticated using(public.kraken_is_admin());
create function public.kraken_record_attendance(p_booking uuid,p_status text,p_arrival timestamptz,p_departure timestamptz,p_notes text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare b public.in_person_bookings%rowtype; s public.in_person_sessions%rowtype; old_record jsonb; new_record jsonb;
begin
 if not coalesce(public.kraken_is_admin(),false) then raise exception 'Administrator required'; end if;
 select * into b from public.in_person_bookings where id=p_booking;
 if not found then raise exception 'Booking not found'; end if;
 select * into s from public.in_person_sessions where id=b.session_id for update;
 select * into b from public.in_person_bookings where id=p_booking for update;
 if b.status<>'confirmed' or s.status<>'published' then raise exception 'Confirmed booking in published session required'; end if;
 select to_jsonb(a) into old_record from public.training_attendance a where booking_id=p_booking;
 insert into public.training_attendance as a(booking_id,status,arrival_at,departure_at,notes,recorded_by,recorded_at)
 values(p_booking,p_status,p_arrival,p_departure,coalesce(p_notes,''),auth.uid(),now())
 on conflict(booking_id) do update set status=excluded.status,arrival_at=excluded.arrival_at,departure_at=excluded.departure_at,notes=excluded.notes,recorded_by=excluded.recorded_by,recorded_at=excluded.recorded_at
 returning to_jsonb(a) into new_record;
 insert into public.training_attendance_history(booking_id,previous_record,new_record,recorded_by) values(p_booking,old_record,new_record,auth.uid());
end; $$;
revoke all on function public.kraken_record_attendance(uuid,text,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.kraken_record_attendance(uuid,text,timestamptz,timestamptz,text) to authenticated;
notify pgrst,'reload schema';
commit;