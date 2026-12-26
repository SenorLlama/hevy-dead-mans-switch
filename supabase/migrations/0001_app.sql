-- Every read and write goes through the functions below, called by the server
-- with the secret key. RLS is on with no policies, so nothing else gets in.

create table users (
  id uuid primary key default gen_random_uuid(),
  hevy_user_id text not null unique,
  username text not null,
  hevy_access text,              -- encrypted by the app
  hevy_refresh text,             -- encrypted by the app, works once
  hevy_expires timestamptz,
  hevy_lock timestamptz,         -- held while one request swaps the refresh token
  hevy_ok boolean not null default true,
  google_email text,             -- encrypted by the app
  google_refresh text,           -- encrypted by the app
  google_ok boolean not null default false,
  tests int not null default 0,
  tests_day date,
  created_at timestamptz not null default now()
);

create table promises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  -- unsure: Gmail never confirmed the send, so it is not tried again
  status text not null default 'draft' check (status in
    ('draft','armed','sending','defused','sent','dud','unsure','cancelled','passed')),
  goal int not null default 4 check (goal between 1 and 7),
  who text not null default 'Mom',
  email text,                    -- encrypted by the app: to, name, subject, body
  tz text not null default 'UTC',
  deadline timestamptz,
  starts_at timestamptz,
  locks_at timestamptz,
  logged int not null default 0,
  workouts jsonb not null default '[]',
  reason text,
  next_try timestamptz,
  checked_at timestamptz,
  ended_at timestamptz,
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index one_draft on promises (user_id) where status = 'draft';
create unique index one_live on promises (user_id) where status in ('armed','sending');
create index due on promises (deadline) where status = 'armed';
create index by_user on promises (user_id);

create table app_config (key text primary key, value text not null);
insert into app_config values
  ('sweep_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

alter table users enable row level security;
alter table promises enable row level security;
alter table app_config enable row level security;

-- ---- people

create function user_login(p_hevy_user_id text, p_username text, p_access text, p_refresh text, p_expires timestamptz)
returns jsonb language sql set search_path = public as $$
  insert into users as u (hevy_user_id, username, hevy_access, hevy_refresh, hevy_expires)
  values (p_hevy_user_id, p_username, p_access, p_refresh, p_expires)
  on conflict (hevy_user_id) do update set username = excluded.username, hevy_access = excluded.hevy_access,
    hevy_refresh = excluded.hevy_refresh, hevy_expires = excluded.hevy_expires, hevy_ok = true, hevy_lock = null
  returning to_jsonb(u.id);
$$;

create function user_get(p_id uuid) returns jsonb language sql stable set search_path = public as $$
  select to_jsonb(u) || jsonb_build_object(
    'draft', (select to_jsonb(p) from promises p where p.user_id = u.id and status = 'draft'),
    'live', (select to_jsonb(p) from promises p where p.user_id = u.id and status in ('armed','sending')),
    'last', (select to_jsonb(p) from promises p where p.user_id = u.id and not seen
             and status in ('defused','sent','dud','unsure') order by ended_at desc limit 1),
    'pass_used', exists (select 1 from promises p where p.user_id = u.id and status = 'passed'
             and date_trunc('month', p.ended_at at time zone p.tz) = date_trunc('month', now() at time zone p.tz)))
  from users u where u.id = p_id;
$$;

create function user_by_hevy(p_hevy_user_id text) returns jsonb language sql stable set search_path = public as $$
  select to_jsonb(id) from users where hevy_user_id = p_hevy_user_id;
$$;

create function user_delete(p_id uuid) returns jsonb language sql set search_path = public as $$
  delete from users where id = p_id returning to_jsonb(true);
$$;

-- Hevy refresh tokens work once, so only one request may swap one at a time.
create function hevy_lock(p_id uuid) returns jsonb language sql set search_path = public as $$
  update users set hevy_lock = now() where id = p_id and hevy_ok
    and (hevy_lock is null or hevy_lock < now() - interval '30 seconds')
  returning to_jsonb(hevy_refresh);
$$;

create function hevy_save(p_id uuid, p_access text, p_refresh text, p_expires timestamptz)
returns jsonb language sql set search_path = public as $$
  update users set hevy_access = p_access, hevy_refresh = p_refresh, hevy_expires = p_expires, hevy_lock = null, hevy_ok = true
  where id = p_id returning to_jsonb(true);
$$;

create function hevy_unlock(p_id uuid, p_broken boolean) returns jsonb language sql set search_path = public as $$
  update users set hevy_lock = null, hevy_ok = hevy_ok and not p_broken where id = p_id returning to_jsonb(true);
$$;

create function google_save(p_id uuid, p_email text, p_refresh text) returns jsonb language sql set search_path = public as $$
  update users set google_email = p_email, google_refresh = p_refresh, google_ok = true where id = p_id returning to_jsonb(true);
$$;

-- Only marks the token that failed, in case a new one was linked meanwhile.
create function google_broken(p_id uuid, p_refresh text) returns jsonb language sql set search_path = public as $$
  update users set google_ok = false where id = p_id and google_refresh = p_refresh returning to_jsonb(true);
$$;

create function google_unlink(p_id uuid) returns jsonb language plpgsql set search_path = public as $$
begin
  update promises set status = 'dud', reason = 'unlinked', email = null, ended_at = now()
    where user_id = p_id and status = 'armed';
  update users set google_email = null, google_refresh = null, google_ok = false where id = p_id;
  return to_jsonb(true);
end $$;

create function test_take(p_id uuid) returns jsonb language sql set search_path = public as $$
  update users set tests = case when tests_day = current_date then tests + 1 else 1 end, tests_day = current_date
  where id = p_id and (tests_day is distinct from current_date or tests < 5) returning to_jsonb(true);
$$;

-- ---- promises

create function draft_save(p_id uuid, p_goal int, p_who text, p_email text, p_tz text, p_deadline timestamptz)
returns jsonb language sql set search_path = public as $$
  insert into promises as p (user_id, goal, who, email, tz, deadline)
  values (p_id, coalesce(p_goal, 4), coalesce(p_who, 'Mom'), p_email, coalesce(p_tz, 'UTC'), p_deadline)
  on conflict (user_id) where status = 'draft' do update set
    goal = coalesce(p_goal, p.goal), who = coalesce(p_who, p.who), email = coalesce(p_email, p.email),
    tz = coalesce(p_tz, p.tz), deadline = coalesce(p_deadline, p.deadline)
  returning to_jsonb(p);
$$;

create function promise_arm(p_id uuid) returns jsonb language plpgsql set search_path = public as $$
declare r promises;
begin
  if not exists (select 1 from users where id = p_id and google_ok and hevy_ok) then return to_jsonb('unlinked'::text); end if;
  if exists (select 1 from promises where user_id = p_id and status in ('armed','sending')) then return to_jsonb('live'::text); end if;
  select * into r from promises where user_id = p_id and status = 'draft' for update;
  if r.id is null or r.email is null or r.deadline is null then return to_jsonb('incomplete'::text); end if;
  if r.deadline < now() + interval '15 minutes' then return to_jsonb('late'::text); end if;
  update promises set seen = true, email = null, workouts = '[]' where user_id = p_id and status not in ('draft','armed','sending');
  update promises set status = 'armed', starts_at = now(), locks_at = r.deadline - interval '24 hours',
    checked_at = now(), next_try = r.deadline where id = r.id;
  return to_jsonb('armed'::text);
end $$;

create function promise_edit(p_id uuid, p_who text, p_email text) returns jsonb language sql set search_path = public as $$
  update promises set who = p_who, email = p_email
  where user_id = p_id and status = 'armed' and now() < locks_at returning to_jsonb(true);
$$;

create function promise_cancel(p_id uuid) returns jsonb language sql set search_path = public as $$
  update promises set status = 'cancelled', email = null, workouts = '[]', ended_at = now(), seen = true
  where user_id = p_id and status = 'armed' and now() < locks_at returning to_jsonb(true);
$$;

create function promise_pass(p_id uuid) returns jsonb language sql set search_path = public as $$
  update promises p set status = 'passed', email = null, workouts = '[]', ended_at = now(), seen = true
  where user_id = p_id and status = 'armed' and now() < deadline
    and not exists (select 1 from promises o where o.user_id = p_id and o.status = 'passed'
      and date_trunc('month', o.ended_at at time zone o.tz) = date_trunc('month', now() at time zone o.tz))
  returning to_jsonb(true);
$$;

create function promise_seen(p_id uuid) returns jsonb language sql set search_path = public as $$
  with s as (update promises set seen = true, email = null, workouts = '[]'
    where user_id = p_id and status in ('defused','sent','dud','unsure') and not seen returning 1)
  select to_jsonb(count(*)) from s;
$$;

-- Records what Hevy says. Reaching the goal defuses it and deletes the email.
create function promise_progress(p_promise uuid, p_logged int, p_workouts jsonb) returns jsonb language sql set search_path = public as $$
  update promises set logged = p_logged, workouts = p_workouts, checked_at = now(),
    status = case when p_logged >= goal then 'defused' else status end,
    email = case when p_logged >= goal then null else email end,
    ended_at = case when p_logged >= goal then least(now(), deadline) else ended_at end
  where id = p_promise and status = 'armed' returning to_jsonb(status);
$$;

-- ---- the timer

create function sweep_ok(p_secret text) returns jsonb language sql stable set search_path = public as $$
  select to_jsonb(exists (select 1 from app_config where key = 'sweep_secret' and value = p_secret));
$$;

-- Hands out promises past their deadline. The two-minute lease keeps two
-- sweeps off the same one.
create function sweep_due(p_limit int) returns jsonb language sql set search_path = public as $$
  with stuck as (
    update promises set status = 'unsure', reason = 'timeout', ended_at = now()
    where status = 'sending' and next_try < now() returning 1
  ), pick as (
    select id from promises where status = 'armed' and deadline <= now() and next_try <= now()
    order by deadline limit p_limit for update skip locked
  ), took as (
    update promises p set next_try = now() + interval '2 minutes' from pick where p.id = pick.id returning p.*
  ) select coalesce(jsonb_agg(to_jsonb(took)), '[]') from took;
$$;

-- Live promises not looked at for six hours, to catch a missed webhook or a
-- broken link while there is still time to fix it.
create function sweep_checkups(p_limit int) returns jsonb language sql set search_path = public as $$
  with pick as (
    select id from promises where status = 'armed' and deadline > now() and checked_at < now() - interval '6 hours'
    order by checked_at limit p_limit for update skip locked
  ), took as (
    update promises p set checked_at = now() from pick where p.id = pick.id returning p.*
  ) select coalesce(jsonb_agg(to_jsonb(took)), '[]') from took;
$$;

-- armed to sending happens once, right before the email goes to Gmail. The
-- returned row is the last word on what to send.
create function promise_claim(p_promise uuid) returns jsonb language sql set search_path = public as $$
  update promises p set status = 'sending', next_try = now() + interval '10 minutes'
  where id = p_promise and status = 'armed' and deadline <= now() and logged < goal and email is not null
  returning to_jsonb(p);
$$;

create function promise_release(p_promise uuid) returns jsonb language sql set search_path = public as $$
  update promises set status = 'armed', next_try = now() + interval '5 minutes'
  where id = p_promise and status = 'sending' returning to_jsonb(true);
$$;

create function promise_finish(p_promise uuid, p_status text, p_reason text) returns jsonb language sql set search_path = public as $$
  update promises set status = p_status, reason = p_reason, ended_at = now(),
    email = case when p_status in ('sent','unsure') then email else null end
  where id = p_promise and p_status in ('sent','dud','unsure') and status in ('armed','sending') returning to_jsonb(true);
$$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname ~ '^(user|hevy|google|test|draft|promise|sweep)_' loop
    execute format('revoke execute on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('revoke execute on function %s from anon, authenticated', f);
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke all on users, promises, app_config from anon, authenticated;
    grant all on users, promises, app_config to service_role;
  end if;
end $$;
