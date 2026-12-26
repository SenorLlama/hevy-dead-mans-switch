import { getUser } from '@/lib/db';
import { recount } from '@/lib/hevy';
import { currentUser } from '@/lib/session';

/** The countdown polls this. It answers with a tag that changes when the page should refresh. */
export async function GET() {
  let user = await currentUser();
  const p = user?.live;
  if (user && p?.status === 'armed' && user.hevy_ok && Date.parse(p.deadline!) > Date.now() && Date.now() - Date.parse(p.checked_at!) > 60_000) {
    await recount(user, p).catch((e) => console.error('state recount', (e as Error).message));
    user = await getUser(user.id);
  }
  const s = user?.live ?? user?.last;
  return Response.json({ tag: [s?.id, s?.status, s?.logged, user?.google_ok, user?.hevy_ok].join() }, { headers: { 'cache-control': 'no-store' } });
}
