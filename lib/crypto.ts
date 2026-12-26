import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from './env';

const key = (use: string) => Buffer.from(hkdfSync('sha256', env.secret, 'dead-mans-switch', use, 32));

export function seal(text: string): string {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key('store'), iv);
  return Buffer.concat([iv, c.update(text, 'utf8'), c.final(), c.getAuthTag()]).toString('base64url');
}

export function open(sealed: string): string {
  const b = Buffer.from(sealed, 'base64url'), d = createDecipheriv('aes-256-gcm', key('store'), b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString('utf8');
}

export function same(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const mac = (s: string) => createHmac('sha256', key('session')).update(s).digest('base64url');

export function signSession(userId: string, days: number, now = Date.now()): string {
  const v = `${userId}.${now + days * 864e5}`;
  return `${v}.${mac(v)}`;
}

export function readSession(token: string | undefined, now = Date.now()): string | null {
  const [id, exp, sig] = (token ?? '').split('.');
  if (!id || !exp || !sig || !same(sig, mac(`${id}.${exp}`)) || Number(exp) < now) return null;
  return id;
}

export function hevySignature(raw: string): string {
  return 'sha256=' + createHmac('sha256', env.hevySecret).update(raw).digest('hex');
}
