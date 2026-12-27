import { open } from './crypto';
import { env } from './env';

export type Workout = { id: string; title: string; at: string };
export type Status = 'draft' | 'armed' | 'sending' | 'defused' | 'sent' | 'dud' | 'unsure' | 'cancelled' | 'passed';
export type PromiseRow = {
  id: string; user_id: string; status: Status; goal: number; who: string; email: string | null; tz: string;
  deadline: string | null; starts_at: string | null; locks_at: string | null; logged: number; workouts: Workout[];
  reason: string | null; checked_at: string | null; ended_at: string | null;
};
export type User = {
  id: string; username: string; hevy_access: string | null; hevy_expires: string | null; hevy_ok: boolean;
  google_email: string | null; google_refresh: string | null; google_ok: boolean;
  draft: PromiseRow | null; live: PromiseRow | null; last: PromiseRow | null; pass_used: boolean;
};
export type Email = { to: string; name: string; subject: string; body: string; joke: number; edited: boolean };

/** Calls one of the functions in supabase/migrations. Null means nothing matched. */
export async function rpc<T = true>(fn: string, args: Record<string, unknown> = {}): Promise<T | null> {
  const headers: Record<string, string> = { apikey: env.dbKey, 'content-type': 'application/json' };
  if (env.dbKey.startsWith('eyJ')) headers.authorization = `Bearer ${env.dbKey}`; // older style keys
  const res = await fetch(`${env.dbUrl}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers, body: JSON.stringify(args), cache: 'no-store', signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Database ${fn} failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const text = await res.text();
  return text ? (JSON.parse(text) as T | null) : null;
}

export const getUser = (id: string) => rpc<User>('user_get', { p_id: id });
/** Changes when the countdown page should redraw. */
export const stateTag = (user: User | null) => {
  const p = user?.live ?? user?.last;
  return [p?.id, p?.status, p?.logged, user?.google_ok, user?.hevy_ok].join();
};
export const readEmail = (p: PromiseRow | null | undefined): Email | null => (p?.email ? JSON.parse(open(p.email)) : null);
