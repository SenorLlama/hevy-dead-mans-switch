import { open } from './crypto';
import { getUser, readEmail, rpc, type PromiseRow } from './db';
import { googleToken, sendMail } from './google';
import { LinkBroken, recount } from './hevy';

const GIVE_UP = 6 * 3600e3;
const finish = (p: PromiseRow, status: 'sent' | 'dud' | 'unsure', reason: string | null = null) =>
  rpc('promise_finish', { p_promise: p.id, p_status: status, p_reason: reason });

/**
 * Decides one promise whose deadline has passed. The email goes out only after
 * Hevy itself confirms the count, and only once. If anything is in doubt,
 * nothing sends.
 */
export async function settle(p: PromiseRow): Promise<void> {
  if (Date.now() - Date.parse(p.deadline!) > GIVE_UP) { await finish(p, 'dud', 'timeout'); return; }
  let step = 'hevy';
  try {
    const user = await getUser(p.user_id);
    if (!user) return;
    if ((await recount(user, p)) !== 'armed') return; // goal met, or no longer live
    step = 'gmail';
    const access = await googleToken(user);
    const row = await rpc<PromiseRow>('promise_claim', { p_promise: p.id });
    if (!row) return;
    const result = await sendMail(access, open(user.google_email!), readEmail(row)!);
    if (result === 'busy') await rpc('promise_release', { p_promise: p.id });
    else await finish(p, result === 'refused' ? 'dud' : result, result === 'refused' ? 'gmail' : null);
  } catch (e) {
    if (e instanceof LinkBroken) await finish(p, 'dud', step);
    else console.error('settle will retry', p.id, step, (e as Error).message);
  }
}

async function checkup(p: PromiseRow): Promise<void> {
  const user = await getUser(p.user_id);
  if (!user) return;
  await recount(user, p).catch((e) => console.error('checkup hevy', p.id, (e as Error).message));
  if (user.google_ok) await googleToken(user).catch((e) => console.error('checkup gmail', p.id, (e as Error).message));
}

export async function sweep() {
  const due = (await rpc<PromiseRow[]>('sweep_due', { p_limit: 20 })) ?? [];
  await Promise.allSettled(due.map(settle));
  const checkups = (await rpc<PromiseRow[]>('sweep_checkups', { p_limit: 10 })) ?? [];
  await Promise.allSettled(checkups.map(checkup));
  return { due: due.length, checkups: checkups.length };
}
