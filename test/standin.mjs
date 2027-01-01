// Stands in for Supabase, Hevy and Google so the whole app can run offline.
// The database is real Postgres (PGlite) running the real migration.
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';

export const SEND = 'https://www.googleapis.com/auth/gmail.send';

export async function standin(port = 0) {
  const db = new PGlite();
  await db.exec(readFileSync(new URL('../supabase/migrations/0001_app.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../supabase/migrations/0003_shorter_deadlines.sql', import.meta.url), 'utf8'));
  const s = {
    db, workouts: [], mail: [], codes: new Map(), refreshes: 0, revoked: [],
    hevyUser: { id: 'hevy-1', username: 'alex_lifts' }, hevyRefresh: 'hr0', hevyDown: false, hevyBroken: false,
    googleBroken: false, tickBox: true, gmail: 200, decline: false,
    addWorkout(title, start = new Date(), created = new Date()) {
      const w = { id: randomUUID(), title, start_time: new Date(start).toISOString(), end_time: new Date(+new Date(start) + 1000).toISOString(), created_at: new Date(created).toISOString() };
      s.workouts.unshift(w); return w;
    },
    hook: (secret, body) => ({ body, signature: 'sha256=' + createHmac('sha256', secret).update(body).digest('hex') }),
    q: async (sql, args) => (await db.query(sql, args)).rows,
    secret: async () => (await db.query("select value from app_config where key = 'sweep_secret'")).rows[0].value,
  };
  const server = createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const url = new URL(req.url, 'http://x'), send = (code, body, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...h }); res.end(body === undefined ? '' : JSON.stringify(body)); };
    const go = (to) => send(302, undefined, { location: to });
    const form = Object.fromEntries(new URLSearchParams(raw));
    try {
      if (url.pathname.startsWith('/rest/v1/rpc/')) {
        if (req.headers.apikey !== 'test-key') return send(401, { message: 'no key' });
        const args = JSON.parse(raw || '{}'), keys = Object.keys(args);
        const r = await db.query(`select ${url.pathname.slice(13)}(${keys.map((k, i) => `${k} => $${i + 1}`).join()}) as v`, Object.values(args));
        return send(200, r.rows[0].v);
      }
      if (url.pathname === '/hevy/oauth/authorize') {
        const to = new URL(url.searchParams.get('redirect_uri')); to.searchParams.set('state', url.searchParams.get('state'));
        if (s.decline) to.searchParams.set('error', 'access_denied'); else to.searchParams.set('code', 'hc');
        return go(to);
      }
      if (url.pathname === '/hevy/api/token') {
        if (s.hevyDown) return send(503, {});
        if (form.client_secret !== 'hevy-secret') return send(400, { error: 'invalid_client' });
        const first = form.grant_type === 'authorization_code';
        if (!first && (s.hevyBroken || form.refresh_token !== s.hevyRefresh)) return send(400, { error: 'invalid_grant' });
        s.refreshes++; s.hevyRefresh = 'hr' + s.refreshes; s.hevyBroken = false;
        return send(200, { access_token: 'ha' + s.refreshes, refresh_token: s.hevyRefresh, expires_in: 3600, ...(first ? { user_id: s.hevyUser.id, username: s.hevyUser.username, profile_pic: null } : {}) });
      }
      if (url.pathname === '/hevyapi/v1/workouts') {
        if (s.hevyDown) return send(503, {});
        if (req.headers.authorization !== 'Bearer ha' + s.refreshes || s.hevyBroken) return send(401, {});
        const n = +url.searchParams.get('page'), size = +url.searchParams.get('pageSize');
        return send(200, { page: n, page_count: Math.ceil(s.workouts.length / size), workouts: s.workouts.slice((n - 1) * size, n * size) });
      }
      if (url.pathname === '/gauth/o/oauth2/v2/auth') {
        const to = new URL(url.searchParams.get('redirect_uri')); to.searchParams.set('state', url.searchParams.get('state')); to.searchParams.set('code', 'gc');
        return go(to);
      }
      if (url.pathname === '/gtoken/token') {
        if (form.grant_type === 'authorization_code') {
          s.googleBroken = false;
          const id = `x.${Buffer.from(JSON.stringify({ email: 'alex@example.com' })).toString('base64url')}.x`;
          return send(200, { access_token: 'ga', refresh_token: 'gr', id_token: id, scope: 'openid email' + (s.tickBox ? ' ' + SEND : '') });
        }
        return s.googleBroken ? send(400, { error: 'invalid_grant' }) : send(200, { access_token: 'ga' });
      }
      if (url.pathname === '/gtoken/revoke') { s.revoked.push(form.token); return send(200, {}); }
      if (url.pathname === '/gmail/gmail/v1/users/me/messages/send') {
        if (s.gmail !== 200) return send(s.gmail, {});
        s.mail.push(Buffer.from(JSON.parse(raw).raw, 'base64url').toString());
        return send(200, { id: 'm' + s.mail.length });
      }
      send(404, { path: url.pathname });
    } catch (e) { send(500, { message: String(e) }); }
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  s.env = {
    APP_SECRET: 'test-secret-test-secret-test-secret', SUPABASE_URL: base, SUPABASE_SECRET_KEY: 'test-key',
    HEVY_CLIENT_ID: 'hid', HEVY_CLIENT_SECRET: 'hevy-secret', GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gs',
    HEVY_WEB: base + '/hevy', HEVY_API: base + '/hevyapi', GOOGLE_AUTH: base + '/gauth', GOOGLE_TOKEN: base + '/gtoken', GMAIL_API: base + '/gmail',
  };
  s.reset = async () => {
    await db.exec('truncate users cascade');
    s.workouts.length = s.mail.length = s.revoked.length = 0;
    Object.assign(s, { refreshes: 0, hevyRefresh: 'hr0', hevyDown: false, hevyBroken: false, googleBroken: false, tickBox: true, gmail: 200, decline: false });
  };
  s.close = async () => { server.close(); await db.close(); };
  return s;
}
/** Headers and decoded body of a raw email. */
export function parse(raw) {
  const [h, b] = raw.split('\r\n\r\n');
  return { headers: h, body: Buffer.from(b, 'base64').toString() };
}
