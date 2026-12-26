import { open, seal } from './crypto';
import { rpc, type Email, type User } from './db';
import { env } from './env';
import { LinkBroken } from './hevy';

export const SEND = 'https://www.googleapis.com/auth/gmail.send';
export const redirectUri = () => `${env.appUrl}/api/google/callback`;

const post = (path: string, params: Record<string, string>) => fetch(`${env.googleToken}${path}`, {
  method: 'POST', body: new URLSearchParams(params), cache: 'no-store', signal: AbortSignal.timeout(10_000),
});

/** False means the person left the "Send email on your behalf" box empty. */
export async function finishGoogleLink(userId: string, code: string): Promise<boolean> {
  const res = await post('/token', {
    grant_type: 'authorization_code', code, redirect_uri: redirectUri(),
    client_id: env.googleId, client_secret: env.googleSecret,
  });
  if (!res.ok) throw new Error(`Google token failed: ${res.status}`);
  const t = await res.json();
  if (!String(t.scope ?? '').split(' ').includes(SEND) || !t.refresh_token) {
    await revoke(t.refresh_token ?? t.access_token);
    return false;
  }
  // The id_token came straight from Google over HTTPS, so its signature needs no check.
  const { email } = JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url').toString());
  await rpc('google_save', { p_id: userId, p_email: seal(email), p_refresh: seal(t.refresh_token) });
  return true;
}

export async function googleToken(user: User): Promise<string> {
  if (!user.google_ok || !user.google_refresh) throw new LinkBroken('Gmail is not linked');
  const res = await post('/token', {
    grant_type: 'refresh_token', refresh_token: open(user.google_refresh), client_id: env.googleId, client_secret: env.googleSecret,
  });
  if (res.ok) return (await res.json()).access_token;
  const { error } = await res.json().catch(() => ({ error: '' }));
  if (error === 'invalid_grant') {
    await rpc('google_broken', { p_id: user.id, p_refresh: user.google_refresh });
    throw new LinkBroken('Google refused the token');
  }
  throw new Error(`Google token failed: ${res.status} ${error}`);
}

/** Best effort. Our copy is deleted either way. */
export async function revoke(token?: string | null) {
  if (token) await post('/revoke', { token }).catch(() => {});
}

export const footer = (name: string) =>
  `${name} is fine, just short on workouts. This email was set to send automatically by Dead Man's Switch, a workout app.`;

/** Non-ASCII headers must be split into short encoded words. */
export function header(text: string, quote = false): string {
  const clean = text.replace(/[\x00-\x1f\x7f]+/g, ' ').trim();
  if (quote ? /^[\w .'-]+$/.test(clean) : /^[\x20-\x7e]*$/.test(clean) && !clean.includes('=?')) return quote ? `"${clean}"` : clean;
  const parts: string[] = [];
  let part = '';
  for (const ch of clean) {
    if (Buffer.byteLength(part + ch) > 42) { parts.push(part); part = ''; }
    part += ch;
  }
  parts.push(part);
  return parts.map((p) => `=?UTF-8?B?${Buffer.from(p).toString('base64')}?=`).join('\r\n ');
}

export function message(from: string, e: Email): string {
  const body = Buffer.from(`${e.body.trim()}\n\n--\n${footer(e.name)}\n`).toString('base64').replace(/.{76}/g, '$&\r\n');
  return [
    `From: ${header(e.name, true)} <${from}>`, `To: ${e.to}`, `Subject: ${header(e.subject)}`, 'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', body,
  ].join('\r\n');
}

/** refused: Gmail said no. busy: safe to retry. unsure: it may have gone out, so never retry. */
export async function sendMail(access: string, from: string, e: Email): Promise<'sent' | 'refused' | 'busy' | 'unsure'> {
  try {
    const res = await fetch(`${env.gmailApi}/gmail/v1/users/me/messages/send`, {
      method: 'POST', headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json' },
      body: JSON.stringify({ raw: Buffer.from(message(from, e)).toString('base64url') }),
      cache: 'no-store', signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) return 'sent';
    if (res.status >= 500) return 'unsure';
    const text = await res.text();
    return res.status === 429 || /rateLimitExceeded/i.test(text) ? 'busy' : 'refused';
  } catch {
    return 'unsure';
  }
}
