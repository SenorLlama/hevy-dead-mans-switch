'use server';
import { redirect } from 'next/navigation';
import { checkEmail, drafts, FIRST, firstName, isWeek, isWho } from '@/lib/copy';
import { open, seal } from '@/lib/crypto';
import { readEmail, rpc, type Email, type User } from '@/lib/db';
import { googleToken, revoke, sendMail } from '@/lib/google';
import { LinkBroken } from '@/lib/hevy';
import { clearSession, requireUser } from '@/lib/session';

const DAY = 864e5;
const save = (user: User, v: { goal?: number; who?: string; email?: string; tz?: string; deadline?: string }) => rpc('draft_save', {
  p_id: user.id, p_goal: v.goal ?? null, p_who: v.who ?? null, p_email: v.email ?? null, p_tz: v.tz ?? null, p_deadline: v.deadline ?? null,
});

export async function savePromise(goal: number, deadline: string, tz: string): Promise<string | void> {
  const user = await requireUser();
  if (user.live) redirect('/countdown');
  const at = Date.parse(deadline), now = Date.now();
  if (!Number.isInteger(goal) || goal < 1 || goal > 7) return 'Choose 1 to 7 workouts.';
  if (!(at > now + 30 * 6e4)) return 'Pick a time at least 30 minutes from now.';
  if (at > now + 31 * DAY) return 'Pick a day within the next month.';
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); } catch { tz = 'UTC'; }
  // Keep an untouched joke in step with the new number.
  const old = readEmail(user.draft);
  let email: string | undefined;
  if (old && !old.edited) {
    const [subject, body] = drafts(user.draft!.who, goal, old.name, isWeek(deadline, now))[old.joke] ?? [old.subject, old.body];
    email = seal(JSON.stringify({ ...old, subject, body }));
  }
  await save(user, { goal, who: user.draft?.who ?? FIRST, deadline: new Date(at).toISOString(), tz, email });
  redirect('/who');
}

function clean(who: string, e: Email): string | { sealed: string } {
  if (!isWho(who)) return 'Pick who finds out.';
  const line = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const email: Email = { to: line(e.to), name: line(e.name), subject: line(e.subject), body: String(e.body ?? '').trim(), joke: e.joke === 1 ? 1 : 0, edited: !!e.edited };
  return checkEmail(email) ?? { sealed: seal(JSON.stringify(email)) };
}

export async function saveEmail(who: string, email: Email): Promise<string | void> {
  const user = await requireUser();
  const c = clean(who, email);
  if (typeof c === 'string') return c;
  if (user.live) {
    if (!(await rpc('promise_edit', { p_id: user.id, p_who: who, p_email: c.sealed }))) return 'This email is locked now, so your change was not saved.';
    redirect('/countdown');
  }
  await save(user, { who, email: c.sealed });
  redirect(user.google_ok ? '/arm' : '/gmail');
}

export async function sendTest(): Promise<{ ok: boolean; text: string }> {
  const user = await requireUser(), email = readEmail(user.draft);
  if (!email || !user.google_email) return { ok: false, text: 'Link Gmail first.' };
  if (!(await rpc('test_take', { p_id: user.id }))) return { ok: false, text: 'You sent 5 tests today. Try again tomorrow.' };
  try {
    const me = open(user.google_email);
    const result = await sendMail(await googleToken(user), me, { ...email, to: me, subject: `[Test] ${email.subject}` });
    return result === 'sent' ? { ok: true, text: 'Test sent. Check your inbox.' } : { ok: false, text: "Gmail didn't send it. Try again." };
  } catch (e) {
    return { ok: false, text: e instanceof LinkBroken ? 'Gmail got unlinked. Link it again.' : "Gmail didn't send it. Try again." };
  }
}

export async function arm(): Promise<string | void> {
  const user = await requireUser();
  const r = await rpc<string>('promise_arm', { p_id: user.id });
  if (r === 'late') return 'That deadline is too close. Go back and pick a later one.';
  if (r === 'unlinked') redirect(user.hevy_ok ? '/gmail?missing=1' : '/hevy');
  redirect(r === 'incomplete' ? '/promise' : '/countdown');
}

export async function cancelPromise(): Promise<string | void> {
  const user = await requireUser();
  if (!(await rpc('promise_cancel', { p_id: user.id }))) return "It's locked now, so you can't cancel.";
  redirect('/');
}

export async function sickPass(): Promise<string | void> {
  const user = await requireUser();
  if (!(await rpc('promise_pass', { p_id: user.id }))) return 'No sick pass left this month.';
  redirect('/');
}

/** Leaves a result screen. The email's text and workout list are deleted with it. */
export async function finishResult(next: 'again' | 'new' | 'home') {
  const user = await requireUser(), last = user.last;
  await rpc('promise_seen', { p_id: user.id });
  if (next === 'home') redirect('/');
  if (next === 'again' && last?.deadline) {
    let at = Date.parse(last.deadline) + 7 * DAY;
    while (at < Date.now() + DAY) at += 7 * DAY;
    const [subject, body] = drafts(last.who, last.goal, firstName(user.username))[1];
    // Only the address is missing, because it was deleted with the email.
    await save(user, { goal: last.goal, who: last.who, tz: last.tz, deadline: new Date(at).toISOString(),
      email: seal(JSON.stringify({ to: '', name: firstName(user.username), subject, body, joke: 1, edited: false })) });
    redirect('/who');
  }
  redirect('/promise');
}

export async function unlinkGmail() {
  const user = await requireUser();
  await rpc('google_unlink', { p_id: user.id });
  if (user.google_refresh) await revoke(open(user.google_refresh));
  redirect('/account');
}

export async function logOut() {
  const user = await requireUser();
  await clearSession();
  redirect(user.live ? '/bye?live=1' : '/bye');
}

/** Hevy is the login, so unlinking Hevy and deleting the account are the same thing. */
export async function deleteAccount() {
  const user = await requireUser();
  await rpc('user_delete', { p_id: user.id });
  await clearSession();
  if (user.google_refresh) await revoke(open(user.google_refresh));
  redirect('/');
}
