import { open, seal } from './crypto';
import { getUser, rpc, type PromiseRow, type User, type Workout } from './db';
import { env } from './env';

/** The person has to link the account again. Anything else is worth a retry. */
export class LinkBroken extends Error {}

type Tokens = { access_token: string; refresh_token: string; expires_in: number; user_id?: string; username?: string };

async function token(params: Record<string, string>): Promise<Tokens> {
  const res = await fetch(`${env.hevyWeb}/api/token`, {
    method: 'POST',
    body: new URLSearchParams({ ...params, client_id: env.hevyId, client_secret: env.hevySecret }),
    cache: 'no-store', signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 200);
    // A bad client secret is our mistake, not a broken link.
    if (res.status === 400 && !text.includes('invalid_client')) throw new LinkBroken('Hevy refused the token');
    throw new Error(`Hevy token failed: ${res.status}`);
  }
  return res.json();
}

const expires = (t: Tokens) => new Date(Date.now() + (t.expires_in - 120) * 1000).toISOString();

export async function finishHevyLogin(code: string): Promise<string> {
  const t = await token({ grant_type: 'authorization_code', code });
  if (!t.user_id) throw new Error('Hevy sent no user_id');
  const id = await rpc<string>('user_login', {
    p_hevy_user_id: t.user_id, p_username: t.username ?? 'lifter', p_access: seal(t.access_token),
    p_refresh: seal(t.refresh_token), p_expires: expires(t),
  });
  return id!;
}

export async function hevyToken(user: User, force = false): Promise<string> {
  if (!user.hevy_ok) throw new LinkBroken('Hevy is not linked');
  if (!force && user.hevy_access && Date.parse(user.hevy_expires ?? '') > Date.now()) return open(user.hevy_access);
  const refresh = await rpc<string>('hevy_lock', { p_id: user.id });
  if (!refresh) {
    // Another request is swapping the token. Wait for it.
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const u = await getUser(user.id);
      if (!u || !u.hevy_ok) throw new LinkBroken('Hevy is not linked');
      if (u.hevy_access !== user.hevy_access) return open(u.hevy_access!);
    }
    throw new Error('Hevy token is busy');
  }
  // Someone may have finished swapping just before the lock was taken.
  const latest = await getUser(user.id);
  if (latest?.hevy_access && latest.hevy_access !== user.hevy_access) {
    await rpc('hevy_unlock', { p_id: user.id, p_broken: false });
    return open(latest.hevy_access);
  }
  try {
    const t = await token({ grant_type: 'refresh_token', refresh_token: open(refresh) });
    // The old refresh token is dead now, so store the new one before anything else.
    await rpc('hevy_save', { p_id: user.id, p_access: seal(t.access_token), p_refresh: seal(t.refresh_token), p_expires: expires(t) });
    return t.access_token;
  } catch (e) {
    await rpc('hevy_unlock', { p_id: user.id, p_broken: e instanceof LinkBroken });
    throw e;
  }
}

type HevyWorkout = { id: string; title: string; start_time: string; end_time: string; created_at: string };

async function page(user: User, n: number, size: number): Promise<{ page_count: number; workouts: HevyWorkout[] }> {
  let access = await hevyToken(user);
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${env.hevyApi}/v1/workouts?page=${n}&pageSize=${size}`, {
      headers: { authorization: `Bearer ${access}` }, cache: 'no-store', signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return res.json();
    // Past the last page, or an account with no workouts yet.
    if (res.status === 404) return { page_count: 0, workouts: [] };
    if (res.status === 401 && attempt === 0) { access = await hevyToken((await getUser(user.id)) ?? user, true); continue; }
    if (res.status === 401) { await rpc('hevy_unlock', { p_id: user.id, p_broken: true }); throw new LinkBroken('Hevy access was removed'); }
    throw new Error(`Hevy workouts failed: ${res.status}`);
  }
}

export async function lastWorkout(user: User): Promise<Workout | null> {
  const w = (await page(user, 1, 1)).workouts[0];
  return w ? { id: w.id, title: w.title, at: w.start_time } : null;
}

const inWindow = (w: HevyWorkout, from: number, to: number) => Date.parse(w.start_time) >= from && Date.parse(w.end_time) <= to;

/** Workouts started after arming and finished by the deadline, newest first. */
export async function workoutsIn(user: User, startsAt: string, deadline: string): Promise<Workout[]> {
  const from = Date.parse(startsAt), to = Date.parse(deadline), found = new Map<string, Workout>();
  for (let n = 1; ; n++) {
    if (n > 10) throw new Error('Too many workouts to count');
    const { page_count, workouts } = await page(user, n, 10);
    for (const w of workouts) if (inWindow(w, from, to)) found.set(w.id, { id: w.id, title: w.title.slice(0, 80), at: w.start_time });
    const older = workouts.every((w) => Date.parse(w.start_time) < from && Date.parse(w.created_at) < from);
    if (n >= page_count || older) break;
  }
  return [...found.values()].sort((a, b) => b.at.localeCompare(a.at));
}

/** Recounts from Hevy and saves it. Returns the promise's status afterwards. */
export async function recount(user: User, p: PromiseRow): Promise<string | null> {
  const list = await workoutsIn(user, p.starts_at!, p.deadline!);
  return rpc<string>('promise_progress', { p_promise: p.id, p_logged: list.length, p_workouts: list });
}
