import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { getUser } from '@/lib/db';
import { finishHevyLogin } from '@/lib/hevy';
import { setSession, takeState } from '@/lib/session';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams, code = q.get('code');
  if (!(await takeState('hevy', q.get('state'))) || !code) redirect('/hevy');
  let to = '/hevy';
  try {
    const id = await finishHevyLogin(code);
    await setSession(id);
    const user = await getUser(id);
    to = user?.live || user?.last ? '/countdown' : '/promise';
  } catch (e) { console.error('hevy callback', (e as Error).message); }
  redirect(to);
}
