// Claret and Blue Corner: API for the board, chat, predictions and the live match.
// Secrets (set in Cloudflare, never in this repo): ADMIN_KEY, SPORTMONKS_TOKEN (optional).
import { FIX } from '../public/data.js';
import { syncSchedule, syncLive } from './feed.js';

const LISTS = { posts: 100, replies: 500, ups: 2000, predictions: 500, chat: 200 };
const FIELDS = { posts: { title: 100, body: 2000, cat: 30, by: 30 }, replies: { p: 40, body: 1000, by: 30 }, chat: { m: 40, body: 300, by: 30 } };
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const hmac = async (key, s) => hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(s)));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const cookies = r => Object.fromEntries((r.headers.get('cookie') || '').split(/;\s*/).filter(Boolean).map(c => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]));
class Bad extends Error { constructor(m, s = 400) { super(m); this.status = s; } }

let ready = null, cache = { rev: -1, rows: [], users: {} };
const setup = db => ready ??= db.batch([
  'CREATE TABLE IF NOT EXISTS docs (path TEXT PRIMARY KEY, col TEXT, u TEXT, t INTEGER, data TEXT, st INTEGER DEFAULT 1)',
  'CREATE INDEX IF NOT EXISTS docs_col ON docs (col, t)',
  'CREATE TABLE IF NOT EXISTS users (u TEXT PRIMARY KEY, ok INTEGER DEFAULT 0, ban INTEGER DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS reports (path TEXT, who TEXT, PRIMARY KEY (path, who))',
  'CREATE TABLE IF NOT EXISTS hits (k TEXT, t INTEGER)',
  'CREATE INDEX IF NOT EXISTS hits_k ON hits (k, t)',
  'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, n INTEGER DEFAULT 0)',
  "INSERT OR IGNORE INTO kv (k, v, n) VALUES ('rev', '', 1), ('live', '{}', 0), ('ball', '', 0), ('sched', '[]', 0), ('livelock', '', 0), ('schedlock', '', 0)"
].map(s => db.prepare(s))).catch(e => { ready = null; throw e; });
const bump = db => db.prepare("UPDATE kv SET n = n + 1 WHERE k = 'rev'").run();

async function limit(db, k, max, ms) {
  const now = Date.now();
  const n = (await db.prepare('SELECT COUNT(*) c FROM hits WHERE k = ? AND t > ?').bind(k, now - ms).first()).c;
  if (n >= max) throw new Bad('That\'s a lot at once. Wait a little and try again.', 429);
  await db.batch([db.prepare('INSERT INTO hits (k, t) VALUES (?, ?)').bind(k, now), db.prepare('DELETE FROM hits WHERE t < ?').bind(now - 864e5)]);
}
const adminOn = env => (env.ADMIN_KEY || '').length >= 12;
async function who(req, env) {
  const c = cookies(req), u = c.fan && /^[0-9a-f]{48}$/.test(c.fan) ? (await sha(c.fan)).slice(0, 20) : null;
  let owner = false;
  if (adminOn(env) && c.adm) { const [exp, sig] = c.adm.split('.'); owner = +exp > Date.now() && same(sig || '', await hmac(env.ADMIN_KEY, 'adm' + exp)); }
  return { u, owner };
}
const kv = async db => Object.fromEntries((await db.prepare('SELECT k, v, n FROM kv').all()).results.map(r => [r.k, r]));

async function state(req, env, ctx, url) {
  const me = await who(req, env), k = await kv(env.DB), out = { me: { id: me.u, owner: me.owner }, rev: k.rev.n, lr: k.live.n + k.ball.n };
  if (env.SPORTMONKS_TOKEN) ctx.waitUntil(Promise.all([syncSchedule(env), syncLive(env)]).catch(e => console.error('feed', e.message)));
  out.live = { current: k.live.v === '{}' ? null : JSON.parse(k.live.v), ball: k.ball.v ? JSON.parse(k.ball.v) : null };
  out.fx = JSON.parse(k.sched.v);
  if (url.searchParams.get('r') === String(k.rev.n)) return json(out);
  if (cache.rev !== k.rev.n) {
    const q = await env.DB.batch(Object.entries(LISTS).map(([c, n]) => env.DB.prepare('SELECT path, col, u, t, data, st FROM docs WHERE col = ? ORDER BY t DESC LIMIT ?').bind(c, n)));
    cache = { rev: k.rev.n, rows: q.flatMap(r => r.results) };
  }
  out.docs = Object.fromEntries(Object.keys(LISTS).map(c => [c, []]));
  for (const r of cache.rows) if (r.st === 1 || me.owner || (me.u && r.u === me.u && r.st === 0))
    out.docs[r.col].push({ ...JSON.parse(r.data), id: r.path.split('/')[1], u: r.u, t: r.t, ...(r.st !== 1 ? { wait: r.st } : {}) });
  return json(out);
}

const clean = (v, n) => { if (typeof v !== 'string') throw new Bad('Something was missing.'); const s = v.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim(); if (!s || s.length > n) throw new Bad('Check the length and try again.'); return s; };
async function write(req, env, b) {
  const db = env.DB, me = await who(req, env), [col, id, extra] = String(b.path || '').split('/'), d = b.data || {};
  if (extra !== undefined || !/^[\w-]{1,80}$/.test(id || '')) throw new Bad('That address isn\'t valid.');
  if (col === 'live') {
    if (!me.owner) throw new Bad('Only the site owner can do that.', 403);
    if (!['current', 'ball'].includes(id) || JSON.stringify(d).length > 30000) throw new Bad('That didn\'t look right.');
    const key = id === 'current' ? 'live' : 'ball', old = (await db.prepare('SELECT v FROM kv WHERE k = ?').bind(key).first()).v;
    const v = b.op === 'update' ? { ...JSON.parse(old || '{}'), ...d } : d;
    await db.prepare('UPDATE kv SET v = ?, n = n + 1 WHERE k = ?').bind(JSON.stringify(v), key).run();
    return json({ ok: true });
  }
  if (!LISTS[col]) throw new Bad('That address isn\'t valid.');
  if (b.op === 'delete') {
    let path = col + '/' + id;
    if (col === 'ups') path = 'ups/' + id.split('_')[0] + '_' + me.u;
    const r = await db.prepare('SELECT u FROM docs WHERE path = ?').bind(path).first();
    if (r && !me.owner && (!me.u || r.u !== me.u)) throw new Bad('You can only delete your own posts.', 403);
    await db.prepare('DELETE FROM docs WHERE path = ?').bind(path).run(); await bump(db);
    return json({ ok: true });
  }
  if (b.op !== 'set') throw new Bad('That isn\'t supported.');
  const h = {}; let u = me.u;
  const ip = (await hmac(env.ADMIN_KEY || 'fan', 'ip' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 20);
  if (!me.owner) { await limit(db, 'w' + ip, 12, 6e4); await limit(db, 'd' + ip, 200, 864e5); }
  if (!u) { const tok = hex(crypto.getRandomValues(new Uint8Array(24))); u = (await sha(tok)).slice(0, 20); h['set-cookie'] = `fan=${tok}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`; }
  const usr = await db.prepare('SELECT ok, ban FROM users WHERE u = ?').bind(u).first() || { ok: 0, ban: 0 };
  if (usr.ban) throw new Bad('You can\'t post here.', 403);
  const now = Date.now(); let path = col + '/' + id, v = {}, st = 1;
  if (FIELDS[col]) {
    for (const [f, n] of Object.entries(FIELDS[col])) v[f] = clean(d[f], n);
    if (col === 'replies' && !await db.prepare("SELECT 1 x FROM docs WHERE path = ? AND st = 1").bind('posts/' + v.p).first()) throw new Bad('That topic isn\'t there any more.');
    if (await db.prepare('SELECT 1 x FROM docs WHERE path = ?').bind(path).first()) throw new Bad('That was already posted.', 409);
    st = me.owner || usr.ok || env.BOARD_MODE === 'open' ? 1 : 0;
  } else if (col === 'ups') { v.p = clean(d.p, 40); path = 'ups/' + v.p + '_' + u; if (!await db.prepare('SELECT 1 x FROM docs WHERE path = ?').bind('posts/' + v.p).first()) throw new Bad('That topic isn\'t there any more.'); }
  else {
    v.m = clean(d.m, 40); v.by = clean(d.by, 30); for (const f of ['h', 'a']) { if (!Number.isInteger(d[f]) || d[f] < 0 || d[f] > 20) throw new Bad('Scores go from 0 to 20.'); v[f] = d[f]; }
    const m = FIX.find(f => f[0] === v.m)?.[1], s = m ? +new Date(m) : JSON.parse((await db.prepare("SELECT v FROM kv WHERE k = 'sched'").first()).v).find(f => f.id === v.m)?.t;
    if (!s || s <= now) throw new Bad('Predictions for this match are closed.');
    path = 'predictions/' + v.m + '_' + u; st = me.owner || usr.ok || env.BOARD_MODE === 'open' ? 1 : 0;
  }
  await db.prepare('INSERT INTO docs (path, col, u, t, data, st) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(path) DO UPDATE SET t = excluded.t, data = excluded.data, st = excluded.st').bind(path, col, u, now, JSON.stringify(v), st).run();
  await bump(db);
  return json({ ok: true, id: u, wait: st === 0 }, 200, h);
}

async function admin(req, env, b) {
  if (!(await who(req, env)).owner) throw new Bad('Sign in as the owner first.', 403);
  const db = env.DB, path = String(b.path || '');
  if (b.do === 'check') { const { check } = await import('./feed.js'); return json({ ok: true, text: await check(env) }); }
  if (b.do === 'ends') { const v = JSON.parse((await db.prepare("SELECT v FROM kv WHERE k = 'live'").first()).v); v.flip = !v.flip; v.sure = true; await db.prepare("UPDATE kv SET v = ?, n = n + 1 WHERE k = 'live'").bind(JSON.stringify(v)).run(); return json({ ok: true }); }
  const r = await db.prepare('SELECT u FROM docs WHERE path = ?').bind(path).first();
  if (!r) throw new Bad('That post has gone.', 404);
  if (b.do === 'approve') await db.batch([
    db.prepare('INSERT INTO users (u, ok) VALUES (?, 1) ON CONFLICT(u) DO UPDATE SET ok = 1, ban = 0').bind(r.u),
    db.prepare('UPDATE docs SET st = 1 WHERE path = ? OR (u = ? AND st = 0)').bind(path, r.u), db.prepare('DELETE FROM reports WHERE path = ?').bind(path)]);
  else if (b.do === 'ban') await db.batch([
    db.prepare('INSERT INTO users (u, ban) VALUES (?, 1) ON CONFLICT(u) DO UPDATE SET ban = 1, ok = 0').bind(r.u), db.prepare('DELETE FROM docs WHERE u = ?').bind(r.u)]);
  else throw new Bad('That isn\'t supported.');
  await bump(db); return json({ ok: true });
}

async function api(req, env, ctx, url) {
  await setup(env.DB);
  if (req.method === 'GET' && url.pathname === '/api/state') return state(req, env, ctx, url);
  if (req.method !== 'POST') throw new Bad('Not found.', 404);
  if (req.headers.get('origin') !== url.origin || !(req.headers.get('content-type') || '').startsWith('application/json')) throw new Bad('That request was blocked.', 403);
  const raw = await req.text(); if (raw.length > 40000) throw new Bad('That\'s too long.', 413);
  let b; try { b = JSON.parse(raw); } catch { throw new Bad('That didn\'t look right.'); }
  if (!b || typeof b !== 'object') throw new Bad('That didn\'t look right.');
  if (url.pathname === '/api/write') return write(req, env, b);
  if (url.pathname === '/api/admin') return admin(req, env, b);
  const ip = (await hmac(env.ADMIN_KEY || 'fan', 'ip' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 20);
  if (url.pathname === '/api/login') {
    if (!adminOn(env)) throw new Bad('Set ADMIN_KEY in Cloudflare first, with at least 12 characters.', 503);
    await limit(env.DB, 'l' + ip, 6, 9e5);
    if (!same(await sha(String(b.key || '')), await sha(env.ADMIN_KEY))) throw new Bad('That password isn\'t right.', 403);
    const exp = Date.now() + 30 * 864e5;
    return json({ ok: true }, 200, { 'set-cookie': `adm=${exp}.${await hmac(env.ADMIN_KEY, 'adm' + exp)}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict` });
  }
  if (url.pathname === '/api/logout') return json({ ok: true }, 200, { 'set-cookie': 'adm=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict' });
  if (url.pathname === '/api/report') {
    const path = String(b.path || ''); await limit(env.DB, 'r' + ip, 10, 36e5);
    if (!/^(posts|replies|chat)\/[\w-]+$/.test(path)) throw new Bad('That address isn\'t valid.');
    await env.DB.prepare('INSERT OR IGNORE INTO reports (path, who) VALUES (?, ?)').bind(path, ip).run();
    const n = (await env.DB.prepare('SELECT COUNT(*) c FROM reports WHERE path = ?').bind(path).first()).c;
    if (n >= 3) { await env.DB.prepare('UPDATE docs SET st = 2 WHERE path = ?').bind(path).run(); await bump(env.DB); }
    return json({ ok: true });
  }
  throw new Bad('Not found.', 404);
}
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await api(req, env, ctx, url); }
    catch (e) { if (!(e instanceof Bad)) console.error(e); return json({ error: e instanceof Bad ? e.message : 'Something went wrong. Try again.' }, e.status || 500); }
  }
};
