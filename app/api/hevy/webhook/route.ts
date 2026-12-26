import { after } from 'next/server';
import { hevySignature, same } from '@/lib/crypto';
import { getUser, rpc } from '@/lib/db';
import { env } from '@/lib/env';
import { recount } from '@/lib/hevy';

// Hevy wants exactly 200 within five seconds, so the counting happens after the
// reply. If it fails, opening the countdown or the deadline check recounts.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!env.hevySecret || !same(req.headers.get('hevy-signature') ?? '', hevySignature(raw))) return new Response('Bad signature', { status: 401 });
  let hook: { type?: string; userId?: string };
  try { hook = JSON.parse(raw); } catch { return new Response('Bad body', { status: 400 }); }
  if (hook.type === 'workout.created' && typeof hook.userId === 'string') {
    after(async () => {
      try {
        const id = await rpc<string>('user_by_hevy', { p_hevy_user_id: hook.userId });
        const user = id && (await getUser(id));
        if (user && user.live?.status === 'armed') await recount(user, user.live);
      } catch (e) { console.error('webhook recount', (e as Error).message); }
    });
  }
  return new Response('ok');
}
