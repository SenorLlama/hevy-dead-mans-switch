import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { finishGoogleLink } from '@/lib/google';
import { requireUser, takeState } from '@/lib/session';

export async function GET(req: NextRequest) {
  const user = await requireUser();
  const q = req.nextUrl.searchParams, code = q.get('code');
  if (!(await takeState('google', q.get('state'))) || !code) redirect('/gmail?missing=1');
  let to = '/gmail?error=1';
  try {
    to = !(await finishGoogleLink(user.id, code)) ? '/gmail?missing=1' : user.live ? '/countdown' : user.draft?.email ? '/arm' : '/promise';
  } catch (e) { console.error('google callback', (e as Error).message); }
  redirect(to);
}
