import { redirect } from 'next/navigation';
import { open } from '@/lib/crypto';
import { env } from '@/lib/env';
import { redirectUri, SEND } from '@/lib/google';
import { newState, requireUser } from '@/lib/session';

export async function GET() {
  const user = await requireUser();
  if (!env.googleId) redirect('/gmail?error=1');
  const q = new URLSearchParams({
    client_id: env.googleId, redirect_uri: redirectUri(), response_type: 'code', scope: `openid email ${SEND}`,
    access_type: 'offline', prompt: 'consent', state: await newState('google'), // consent is what returns a refresh token
  });
  if (user.google_email) q.set('login_hint', open(user.google_email));
  redirect(`${env.googleAuth}/o/oauth2/v2/auth?${q}`);
}
