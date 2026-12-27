import { getUser, stateTag } from '@/lib/db';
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
  return Response.json({ tag: stateTag(user) }, { headers: { 'cache-control': 'no-store' } });
}
