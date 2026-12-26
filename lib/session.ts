import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { randomBytes } from 'node:crypto';
import { readSession, same, signSession } from './crypto';
import { getUser, type User } from './db';
import { env } from './env';

const DAYS = 60;
const opts = () => ({ httpOnly: true, sameSite: 'lax' as const, secure: env.appUrl.startsWith('https'), path: '/' });

export async function setSession(userId: string) {
  (await cookies()).set('session', signSession(userId, DAYS), { ...opts(), maxAge: DAYS * 86400 });
}
export async function clearSession() { (await cookies()).delete('session'); }

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get('session')?.value;
  if (!token || !env.ready) return null;
  const id = readSession(token);
  return id ? getUser(id) : null;
});

export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect('/');
}

export async function newState(kind: 'hevy' | 'google'): Promise<string> {
  const state = randomBytes(24).toString('base64url');
  (await cookies()).set(`state_${kind}`, state, { ...opts(), maxAge: 900 });
  return state;
}
export async function takeState(kind: 'hevy' | 'google', got: string | null): Promise<boolean> {
  const jar = await cookies(), want = jar.get(`state_${kind}`)?.value;
  jar.delete(`state_${kind}`);
  return !!want && !!got && same(want, got);
}
