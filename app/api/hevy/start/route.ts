import { redirect } from 'next/navigation';
import { env } from '@/lib/env';
import { newState } from '@/lib/session';

export async function GET() {
  if (!env.ready) redirect('/hevy?soon=1');
  redirect(`${env.hevyWeb}/oauth/authorize?` + new URLSearchParams({
    client_id: env.hevyId, redirect_uri: `${env.appUrl}/api/hevy/callback`, state: await newState('hevy'),
  }));
}
