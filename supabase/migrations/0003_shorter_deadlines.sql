-- Promises can now be as short as 5 minutes, so arming only needs 1 minute left.
create or replace function promise_arm(p_id uuid) returns jsonb language plpgsql set search_path = public as $$
declare r promises;
begin
  if not exists (select 1 from users where id = p_id and google_ok and hevy_ok) then return to_jsonb('unlinked'::text); end if;
  if exists (select 1 from promises where user_id = p_id and status in ('armed','sending')) then return to_jsonb('live'::text); end if;
  select * into r from promises where user_id = p_id and status = 'draft' for update;
  if r.id is null or r.email is null or r.deadline is null then return to_jsonb('incomplete'::text); end if;
  if r.deadline < now() + interval '1 minute' then return to_jsonb('late'::text); end if;
  update promises set seen = true, email = null, workouts = '[]' where user_id = p_id and status not in ('draft','armed','sending');
  update promises set status = 'armed', starts_at = now(), locks_at = r.deadline - interval '24 hours',
    checked_at = now(), next_try = r.deadline where id = r.id;
  return to_jsonb('armed'::text);
end $$;
