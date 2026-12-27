// Clicks through the built app in a real browser against the stand-ins.
// Run `npm run build` first. Needs Playwright. Screenshots land in test/shots.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { parse, standin } from './standin.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 3111, URL_ = `http://localhost:${PORT}`, shots = new URL('./shots/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
const s = await standin();
const app = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', PORT], { env: { ...process.env, ...s.env, APP_URL: URL_ }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; app.stdout.on('data', (d) => (log += d)); app.stderr.on('data', (d) => (log += d));
const browser = await chromium.launch(), errors = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/New_York' });
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const sizes = [[390, 844], [360, 640], [820, 1100], [1280, 800], [1512, 860]];
async function shot(name) {
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height }); await p.waitForTimeout(60);
    const bad = await p.evaluate(() => {
      const out = [], W = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > W) out.push('page is too wide');
      for (const e of document.querySelectorAll('h1,h2,p,a,button,li,input,textarea,b,small')) {
        const r = e.getBoundingClientRect(); if (!r.width || e.closest('.steps')) continue;
        if (r.right > W + 1 || r.left < -1) out.push(`${e.tagName} off screen: ${(e.innerText || e.id).slice(0, 30)}`);
        if (e.tagName === 'TEXTAREA' && W < 500 && e.scrollHeight > e.clientHeight + 1) out.push('email text is cut off');
      }
      if (W > 1000 && document.documentElement.scrollHeight > innerHeight + 1) out.push(`taller than the window by ${document.documentElement.scrollHeight - innerHeight}`);
      return out;
    });
    if (bad.length) errors.push(`${name} ${width}x${height}: ${bad.join('; ')}`);
    if ([390, 360, 1280].includes(width)) await p.screenshot({ path: `${shots}${name}-${width}.png` });
  }
  await p.setViewportSize({ width: 390, height: 844 });
}
const btn = (name) => p.getByRole('button', { name, exact: true }), link = (name) => p.getByRole('link', { name, exact: true });
const at = (path) => p.waitForURL((u) => u.pathname + u.search === path, { timeout: 8000 }), sees = (t) => p.getByText(t).first().waitFor({ timeout: 8000 });
const sweep = async () => (await fetch(URL_ + '/api/sweep', { method: 'POST', headers: { 'x-sweep-secret': await s.secret() } })).json();
const setup = async (who, to) => { await btn('Choose who finds out').click(); await at('/who'); if (who !== 'Ex') await btn(who).click(); await p.fill('#to', to); await p.getByRole('button', { name: /^Next/ }).click(); };

try {
  for (let i = 0; ; i++) { if (await fetch(URL_).then((r) => r.ok, () => false)) break; if (i > 60) throw new Error('app did not start\n' + log); await new Promise((r) => setTimeout(r, 250)); }
  s.addWorkout('Leg day', Date.now() - 2 * 864e5, Date.now() - 2 * 864e5);

  // Declining Hevy, then linking it
  await p.goto(URL_); await shot('01-welcome');
  s.decline = true; await link('Continue with Hevy').click(); await at('/hevy'); await shot('12-hevy-missing');
  s.decline = false; await link('Link Hevy').click(); await at('/promise');
  await sees('Last workout: Leg day'); await btn('One fewer workout').click(); await btn('One fewer workout').click();
  await shot('02-promise'); await btn('Other').click(); await shot('02b-other-day');
  const day = new Date(Date.now() + 3 * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  await p.fill('#date', day);

  // The email
  await btn('Choose who finds out').click(); await at('/who');
  await p.getByRole('button', { name: 'Next: link Gmail' }).click(); await sees('Enter one full email address');
  await p.fill('#to', 'ex@example.com');
  assert.match(await p.inputValue('textarea'), /I promised two workouts this week/);
  await p.fill('#name', 'Sam'); assert.match(await p.inputValue('textarea'), /No reply needed, Sam$/); await p.fill('#name', 'Alex');
  await p.fill('#subject', 'My own words'); await btn('Another joke').click(); assert.notEqual(await p.inputValue('#subject'), 'My own words');
  await btn('Restore my version').click(); assert.equal(await p.inputValue('#subject'), 'My own words');
  await btn('Another joke').click(); await btn('Another joke').click(); await shot('03-who');
  await p.getByRole('button', { name: 'Next: link Gmail' }).click(); await at('/gmail'); await shot('04-gmail');

  // Google with the box left empty, then ticked
  s.tickBox = false; await link('Link Gmail').click(); await at('/gmail?missing=1'); await shot('13-gmail-missing');
  s.tickBox = true; await link('Link Gmail again').click(); await at('/arm'); await sees('2 workouts by'); await shot('05-arm');
  await btn('Send myself a test first').click(); await sees('Test sent. Check your inbox.');
  assert.match(s.mail[0], /To: alex@example\.com\r\nSubject: \[Test\] Update on my revenge body/);

  // Before the lock: edit, keep, then a workout arrives by webhook
  await btn('Arm it').click(); await at('/countdown'); await sees('until your ex gets the email'); await shot('06-early');
  await link('Edit the email').click(); await at('/edit'); await p.fill('#subject', 'The nap, again'); await shot('07-edit');
  await btn('Save changes').click(); await at('/countdown');
  await btn('Cancel promise').click(); await sees('Your email will be deleted.'); await shot('06b-cancel'); await btn('Keep promise').click();
  s.addWorkout('Push day', new Date(Date.now() + 1000));
  const h = s.hook('hevy-secret', JSON.stringify({ type: 'workout.created', workoutId: 'w', userId: 'hevy-1' }));
  const post = (signature) => fetch(URL_ + '/api/hevy/webhook', { method: 'POST', body: h.body, headers: { 'hevy-signature': signature } });
  assert.equal((await post('sha256=bad')).status, 401); assert.equal((await post(h.signature)).status, 200);
  await new Promise((r) => setTimeout(r, 700)); await p.reload(); await sees('Push day');
  assert.equal((await p.textContent('.num')), '1');

  // Locked
  await s.q("update promises set deadline = now() + interval '19 hours 42 minutes', locks_at = now() - interval '4 hours', starts_at = now() - interval '2 days' where status = 'armed'");
  await p.reload(); await sees('Locked since'); await shot('08-locked');
  await btn('Use sick pass').click(); await sees('Use your sick pass?'); await shot('08b-pass'); await btn('Keep going').click();
  await p.goto(URL_ + '/edit'); await at('/countdown');
  await link('Your account').click(); await at('/account'); await shot('11-account');
  await btn('Log out').click(); await at('/bye?live=1'); await shot('14-logged-out');
  await link('Log in with Hevy').click(); await at('/countdown');

  // Gmail breaks and is linked again
  await s.q('update users set google_ok = false'); await p.reload(); await sees('Gmail got unlinked.'); await shot('15-relink');
  await link('Back to countdown').click(); await sees('until your ex'); await p.goto(URL_ + '/countdown'); await link('Link Gmail again').click(); await at('/countdown');

  // Deadline passes one workout short
  assert.equal((await fetch(URL_ + '/api/sweep', { method: 'POST' })).status, 401);
  await s.q("update promises set deadline = now() + interval '2 seconds', next_try = now() where status = 'armed'");
  let letGo; const held = new Promise((r) => { letGo = r; }); // the send finishes before the page's first check
  await p.route('**/api/state', async (r) => { await held; await r.continue(); });
  await p.reload(); await sees('Checking your workouts'); await shot('09-checking');
  assert.deepEqual(await sweep(), { due: 1, checkups: 0 }); assert.deepEqual(await sweep(), { due: 0, checkups: 0 }); letGo();
  await sees('Your ex knows.'); await shot('10-sent'); // the page notices by itself
  assert.equal(s.mail.length, 2); assert.match(parse(s.mail[1]).headers, /To: ex@example\.com\r\nSubject: The nap, again/);

  // A second promise, kept
  await btn('Make a new promise').click(); await at('/promise');
  await btn('Other').click(); await p.fill('#date', day); await setup('In-laws', 'inlaws@example.com'); await at('/arm');
  await sees('your in-laws get the email'); await btn('Arm it').click(); await at('/countdown'); s.addWorkout('A', new Date(Date.now() + 500)); s.addWorkout('B', new Date(Date.now() + 600)); s.addWorkout('C', new Date(Date.now() + 700)); s.addWorkout('D', new Date(Date.now() + 800));
  await post(h.signature); await new Promise((r) => setTimeout(r, 700)); await p.reload(); await sees('Your in-laws suspect nothing.'); await shot('10b-kept');
  await btn('Repeat next week').click(); await at('/who'); assert.equal(await p.inputValue('#to'), '');
  await p.fill('#to', 'inlaws@example.com'); await btn('Next: arm it').click(); await at('/arm'); await btn('Arm it').click(); await at('/countdown');

  // Unlinking Gmail ends it, and deleting the account leaves nothing
  await p.goto(URL_ + '/account'); await btn('Unlink Gmail').click(); await sees('This promise ends and no email sends.'); await shot('11b-unlink'); await btn('Unlink Gmail').click();
  await sees('Not linked'); await p.goto(URL_ + '/countdown'); await sees('Nothing sent.'); await shot('10c-dud');
  await p.goto(URL_ + '/account'); await btn('Delete account').click(); await sees("you can't undo it"); await btn('Delete account').click(); await at('/');
  assert.deepEqual(await s.q('select (select count(*) from users) + (select count(*) from promises) n'), [{ n: 0 }]);
  assert.deepEqual(s.revoked.includes('gr'), true); assert.equal(s.mail.length, 2);
  for (const x of ['privacy', 'terms']) { await p.goto(`${URL_}/${x}`); sizes.splice(3); await shot(x); }
  console.log('Run-through passed.');
} catch (e) {
  console.log('FAILED at', p.url(), '\n', e.message); await p.screenshot({ path: shots + 'failed.png' }); process.exitCode = 1;
} finally {
  if (errors.length) { console.log('Problems:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
  const bad = log.split('\n').filter((l) => /error|⨯/i.test(l)); if (bad.length) console.log('Server log:\n' + bad.slice(0, 20).join('\n'));
  await browser.close(); app.kill(); await s.close(); process.exit();
}
