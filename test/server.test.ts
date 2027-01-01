import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { hevySignature, open, readSession, seal, signSession } from '@/lib/crypto';
import { getUser, rpc, type PromiseRow } from '@/lib/db';
import { finishGoogleLink, message } from '@/lib/google';
import { finishHevyLogin, hevyToken, workoutsIn } from '@/lib/hevy';
import { sweep } from '@/lib/sweep';
// @ts-ignore plain JS helper shared with the browser run
import { parse, standin } from './standin.mjs';

let s: any, id: string;
const HOUR = 36e5, ago = (h: number) => new Date(Date.now() - h * HOUR), ahead = (h: number) => ago(-h).toISOString();
const mail = (o = {}) => seal(JSON.stringify({ to: 'mom@example.com', name: 'Alex', subject: 'You were right', body: 'I did not.', joke: 0, edited: false, ...o }));
const row = async (): Promise<PromiseRow> => (await s.q('select * from promises order by created_at desc limit 1'))[0];

async function armed(hours = 72, goal = 2) {
  await rpc('draft_save', { p_id: id, p_goal: goal, p_who: 'Mom', p_email: mail(), p_tz: 'America/New_York', p_deadline: ahead(hours) });
  expect(await rpc('promise_arm', { p_id: id })).toBe('armed');
}
/** Moves a live promise back in time so its deadline has just passed. */
const expire = (hoursPast = 0.01) => s.q(`update promises set starts_at = now() - interval '3 days', deadline = now() - $1 * interval '1 hour',
  locks_at = now() - interval '1 day', next_try = now() - interval '1 second' where status = 'armed'`, [hoursPast]);

beforeAll(async () => { s = await standin(); });
beforeEach(async () => {
  await s.reset();
  Object.assign(process.env, s.env);
  id = await finishHevyLogin('hc');
  await finishGoogleLink(id, 'gc');
});
afterAll(() => s.close());

test('tokens and emails are unreadable in the database', async () => {
  await armed();
  const all = JSON.stringify([await s.q('select * from users'), await s.q('select * from promises')]);
  for (const x of ['ha1', 'hr1', '"gr"', 'alex@example.com', 'mom@example.com', 'You were right']) expect(all).not.toContain(x);
  expect(() => open(seal('x').slice(0, -2) + 'AA')).toThrow();
});
test('sessions reject tampering and expiry', () => {
  const t = signSession('u1', 1);
  expect(readSession(t)).toBe('u1');
  expect(readSession(t.replace('u1', 'u2'))).toBeNull();
  expect(readSession(t, Date.now() + 2 * 864e5)).toBeNull();
  expect(readSession(undefined)).toBeNull();
});
test('signature matches the example in the Hevy docs', () => {
  const body = '{"type":"workout.created"}';
  expect(hevySignature(body)).toBe(s.hook('hevy-secret', body).signature);
});

test('missing the goal sends exactly one email, even with sweeps overlapping', async () => {
  await armed(); await expire(); s.addWorkout('Push day', ago(5));
  await Promise.all([sweep(), sweep(), sweep()]);
  await s.q("update promises set next_try = now() - interval '1 hour'");
  await sweep();
  expect(s.mail).toHaveLength(1);
  const m = parse(s.mail[0]);
  expect(m.headers).toContain('From: "Alex" <alex@example.com>\r\nTo: mom@example.com\r\nSubject: You were right');
  expect(m.body).toContain('I did not.\n\n--\nAlex is fine, just short on workouts.');
  expect(await row()).toMatchObject({ status: 'sent', logged: 1 });
});
test('meeting the goal at the last second sends nothing and deletes the email', async () => {
  await armed(); await expire(); s.addWorkout('A', ago(5)); s.addWorkout('B', ago(4));
  await sweep();
  expect(s.mail).toHaveLength(0);
  expect(await row()).toMatchObject({ status: 'defused', email: null, logged: 2 });
});
test('nothing sends before the deadline', async () => {
  await armed(); await sweep();
  expect(s.mail).toHaveLength(0);
  expect(await rpc('promise_claim', { p_promise: (await row()).id })).toBeNull();
});
test('Hevy being down delays the decision, then gives up without sending', async () => {
  await armed(); await expire(); s.hevyDown = true;
  await sweep();
  expect(await row()).toMatchObject({ status: 'armed' });
  await expire(7); s.hevyDown = false;
  await sweep();
  expect(await row()).toMatchObject({ status: 'dud', reason: 'timeout', email: null });
  expect(s.mail).toHaveLength(0);
});
test('a removed Hevy or Gmail link never sends', async () => {
  await armed(); await expire(); s.hevyBroken = true;
  await sweep();
  expect(await row()).toMatchObject({ status: 'dud', reason: 'hevy' });
  id = await finishHevyLogin('hc');
  await armed(); await expire(); s.googleBroken = true;
  await sweep();
  expect(await row()).toMatchObject({ status: 'dud', reason: 'gmail' });
  expect((await getUser(id))!.google_ok).toBe(false);
  expect(s.mail).toHaveLength(0);
});
test.each([[500, 'unsure'], [403, 'dud'], [429, 'armed']])('Gmail answering %i ends as %s', async (code, status) => {
  await armed(); await expire(); s.gmail = code;
  await sweep();
  expect((await row()).status).toBe(status);
});
test('a send that never reported back is not tried again', async () => {
  await armed(); await expire();
  await rpc('promise_claim', { p_promise: (await row()).id });
  await s.q("update promises set next_try = now() - interval '1 minute'");
  await sweep();
  expect((await row()).status).toBe('unsure');
  expect(s.mail).toHaveLength(0);
});

test('edit and cancel work until the lock, then only the monthly sick pass', async () => {
  await armed(72);
  expect(await rpc('promise_edit', { p_id: id, p_who: 'Boss', p_email: mail() })).toBe(true);
  expect(await rpc('promise_cancel', { p_id: id })).toBe(true);
  await armed(20);
  expect(await rpc('promise_edit', { p_id: id, p_who: 'Mom', p_email: mail() })).toBeNull();
  expect(await rpc('promise_cancel', { p_id: id })).toBeNull();
  expect(await rpc('promise_pass', { p_id: id })).toBe(true);
  expect((await getUser(id))!.pass_used).toBe(true);
  await armed(20);
  expect(await rpc('promise_pass', { p_id: id })).toBeNull();
  await s.q("update promises set ended_at = now() - interval '32 days' where status = 'passed'");
  await expire();
  expect(await rpc('promise_pass', { p_id: id })).toBeNull(); // too late once the deadline passes
});
test('arming needs both links, a draft, enough time and no other promise', async () => {
  expect(await rpc('promise_arm', { p_id: id })).toBe('incomplete');
  await armed();
  expect(await rpc('promise_arm', { p_id: id })).toBe('live');
  await rpc('google_unlink', { p_id: id });
  expect(await row()).toMatchObject({ status: 'dud', reason: 'unlinked', email: null });
  expect(await rpc('promise_arm', { p_id: id })).toBe('unlinked');
  await finishGoogleLink(id, 'gc');
  await rpc('draft_save', { p_id: id, p_goal: 1, p_who: 'Mom', p_email: mail(), p_tz: 'UTC', p_deadline: ahead(0.01) });
  expect(await rpc('promise_arm', { p_id: id })).toBe('late');
  await rpc('draft_save', { p_id: id, p_goal: 1, p_who: 'Mom', p_email: mail(), p_tz: 'UTC', p_deadline: ahead(0.08) });
  expect(await rpc('promise_arm', { p_id: id })).toBe('armed');
});
test('an empty send box does not link Gmail', async () => {
  s.tickBox = false;
  await rpc('google_unlink', { p_id: id });
  expect(await finishGoogleLink(id, 'gc')).toBe(false);
  expect((await getUser(id))!.google_ok).toBe(false);
});

test('counts only workouts inside the window, across pages', async () => {
  for (let i = 0; i < 12; i++) s.addWorkout('old ' + i, ago(500 - i), ago(500 - i));
  s.addWorkout('before arming', ago(11), ago(11));
  for (let i = 0; i < 11; i++) s.addWorkout('in ' + i, ago(9 - i / 10));
  s.addWorkout('after deadline', ago(0.5));
  s.addWorkout('logged late for an old day', ago(300));
  const list = await workoutsIn((await getUser(id))!, ago(10).toISOString(), ago(1).toISOString());
  expect(list).toHaveLength(11);
  expect(list[0].title).toBe('in 10');
});
test('an expired Hevy token is swapped once, however many ask', async () => {
  await s.q("update users set hevy_expires = now() - interval '1 minute'");
  const user = (await getUser(id))!, before = s.refreshes;
  const got = await Promise.all([hevyToken(user), hevyToken(user), hevyToken(user)]);
  expect(s.refreshes).toBe(before + 1);
  expect(new Set(got)).toEqual(new Set(['ha' + s.refreshes]));
});
test('our own bad client secret does not unlink people', async () => {
  await s.q("update users set hevy_expires = now() - interval '1 minute'");
  process.env.HEVY_CLIENT_SECRET = 'wrong';
  await expect(hevyToken((await getUser(id))!)).rejects.toThrow('Hevy token failed');
  expect((await getUser(id))!.hevy_ok).toBe(true);
});
test('headers cannot be injected and accents survive', () => {
  const raw = message('alex@example.com', { to: 'm@example.com', name: 'Zo\u00eb "Z" <x@y.z>', subject: 'H\u00e9llo\r\nBcc: evil@example.com ' + '\ud83d\udca3'.repeat(30), body: 'caf\u00e9', joke: 0, edited: true });
  const { headers, body } = parse(raw);
  expect(headers).not.toMatch(/^Bcc/m);
  expect(headers.split('\r\n').every((l: string) => l.length <= 78)).toBe(true);
  const words = [...headers.matchAll(/=\?UTF-8\?B\?(.*?)\?=/g)].map((m) => Buffer.from(m[1], 'base64').toString()).join('');
  expect(words).toContain('H\u00e9llo Bcc: evil@example.com ' + '\ud83d\udca3'.repeat(30));
  expect(body).toContain('caf\u00e9');
});
test('checkups find a broken Gmail link early', async () => {
  await armed(); s.googleBroken = true;
  await s.q("update promises set checked_at = now() - interval '7 hours'");
  expect(await sweep()).toEqual({ due: 0, checkups: 1 });
  expect((await getUser(id))!.google_ok).toBe(false);
});
test('five tests a day, and deleting an account leaves nothing', async () => {
  for (let i = 0; i < 5; i++) expect(await rpc('test_take', { p_id: id })).toBe(true);
  expect(await rpc('test_take', { p_id: id })).toBeNull();
  await armed();
  await rpc('user_delete', { p_id: id });
  expect(await s.q('select (select count(*) from users) + (select count(*) from promises) n')).toEqual([{ n: 0 }]);
});
