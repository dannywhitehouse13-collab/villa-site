// Claret and Blue Corner: API for Villa chat, match chat, predictions and the live match.
// Secrets (set in Cloudflare, never in this repo): ADMIN_KEY, APISPORTS_KEY (optional).
import { link, size, MAX } from '../public/embed.js';
import { syncAll } from './feed.js';
import { extra, matchOf, poll } from './fans.js';
import { act, board, hit, inName, profile, rules, tidy, TABLES, WHY } from './mod.js';

const LISTS = { posts: 200, replies: 800, ups: 3000, reposts: 800, predictions: 500, chat: 200, pics: 400 };
const FIELDS = { posts: { body: 1000 }, replies: { p: 40, body: 1000 }, chat: { m: 40, body: 300 }, pics: { m: 40 } };
const KINDS = ['Something illegal or harmful', 'My post or account was removed', 'Privacy or my details', 'Something else'];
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
  'CREATE TABLE IF NOT EXISTS accounts (u TEXT PRIMARY KEY, name TEXT, lname TEXT UNIQUE, salt TEXT, hash TEXT, code TEXT, t INTEGER)',
  'CREATE TABLE IF NOT EXISTS sessions (tok TEXT PRIMARY KEY, u TEXT, exp INTEGER)',
  'CREATE TABLE IF NOT EXISTS reports (path TEXT, who TEXT, PRIMARY KEY (path, who))',
  'CREATE TABLE IF NOT EXISTS msgs (id TEXT PRIMARY KEY, t INTEGER, kind TEXT, body TEXT, reply TEXT)',
  'CREATE TABLE IF NOT EXISTS hits (k TEXT, t INTEGER)',
  'CREATE INDEX IF NOT EXISTS hits_k ON hits (k, t)',
  'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT, n INTEGER DEFAULT 0)',
  "INSERT OR IGNORE INTO kv (k, v, n) VALUES ('rev', '', 1), ('live', '{}', 0), ('ball', '', 0), ('sched', '[]', 0), ('livelock', '', 0), ('schedlock', '', 0), ('done', '[]', 0), ('recap', '{}', 0), ('recaplock', '', 0), ('tab39', '', 0), ('tab2', '', 0), ('stats', '', 0), ('statw', '', 0), ('news', '', 0), ('past', '', 0)",
  ...TABLES, ...tidy(Date.now())
].map(s => db.prepare(s))).catch(e => { ready = null; throw e; });
const bump = db => db.prepare("UPDATE kv SET n = n + 1 WHERE k = 'rev'").run();

async function limit(db, k, max, ms, say = 'That\'s a lot at once. Wait a little and try again.') {
  const now = Date.now();
  const n = (await db.prepare('SELECT COUNT(*) c FROM hits WHERE k = ? AND t > ?').bind(k, now - ms).first()).c;
  if (n >= max) throw new Bad(say, 429);
  await db.batch([db.prepare('INSERT INTO hits (k, t) VALUES (?, ?)').bind(k, now), db.prepare('DELETE FROM hits WHERE t < ?').bind(now - 864e5)]);
}
const adminOn = env => (env.ADMIN_KEY || '').length >= 12;
async function who(req, env) {
  const c = cookies(req); let acc = null, owner = false;
  if (/^[0-9a-f]{48}$/.test(c.fan || '')) acc = await env.DB.prepare('SELECT a.u, a.name FROM sessions s JOIN accounts a ON a.u = s.u WHERE s.tok = ? AND s.exp > ?').bind(await sha(c.fan), Date.now()).first();
  if (adminOn(env) && c.adm) { const [exp, sig] = c.adm.split('.'); owner = +exp > Date.now() && same(sig || '', await hmac(env.ADMIN_KEY, 'adm' + exp)); }
  if (owner) return { u: 'owner', name: profile((await env.DB.prepare("SELECT v FROM kv WHERE k = 'owner'").first())?.v).name, acc: false, owner };
  return { u: acc?.u || null, name: acc?.name || null, acc: !!acc, owner };
}
const kv = async db => Object.fromEntries((await db.prepare('SELECT k, v, n FROM kv').all()).results.map(r => [r.k, r]));

async function state(req, env, ctx, url) {
  const me = await who(req, env), k = await kv(env.DB), out = { me: { id: me.u, name: me.name, acc: me.acc, owner: me.owner }, rev: k.rev.n, lr: k.live.n + k.ball.n };
  const R = rules(k), own = profile(k.owner?.v);
  out.site = { pause: R.pause, nojoin: R.nojoin, notice: R.notice, pin: R.pin, owner: own };
  if (me.acc) {
    const [a, b] = await env.DB.batch([env.DB.prepare('SELECT id, t, text FROM notices WHERE u = ? AND seen = 0 ORDER BY t LIMIT 10').bind(me.u), env.DB.prepare('SELECT until FROM mutes WHERE u = ? AND until > ?').bind(me.u, Date.now())]);
    out.me.notes = a.results; if (b.results[0]) out.me.until = b.results[0].until;
  }
  if (me.owner) out.me.msgs = (await env.DB.prepare('SELECT id, t, kind, body, reply FROM msgs ORDER BY t LIMIT 100').all()).results;
  if (env.APISPORTS_KEY) ctx.waitUntil(syncAll(env));
  out.live = { current: k.live.v === '{}' ? null : JSON.parse(k.live.v), ball: k.ball.v ? JSON.parse(k.ball.v) : null };
  out.fx = JSON.parse(k.sched.v);
  if (url.searchParams.get('r') === String(k.rev.n)) return json(out);
  if (cache.rev !== k.rev.n) {
    const q = await env.DB.batch(Object.entries(LISTS).map(([c, n]) => env.DB.prepare('SELECT path, col, u, t, data, st FROM docs WHERE col = ? AND st < 3 ORDER BY t DESC LIMIT ?').bind(c, n)));
    const f = (await env.DB.prepare("SELECT substr(path, 9, instr(path, '_') - 9) f, COUNT(*) c FROM docs WHERE col = 'follows' GROUP BY f").all()).results;
    cache = { rev: k.rev.n, rows: q.flatMap(r => r.results), fc: Object.fromEntries(f.map(r => [r.f, r.c])) };
  }
  // The owner sees how many reports. Everyone else only gets low, which keeps a reported post out of recommendations until it's checked.
  const rep = Object.fromEntries((await env.DB.prepare('SELECT path, COUNT(*) c FROM reports GROUP BY path').all()).results.map(r => [r.path, r.c]));
  out.fc = cache.fc; // follower numbers are public, who follows whom isn't
  out.fol = me.u ? (await env.DB.prepare("SELECT substr(path, 9, instr(path, '_') - 9) f FROM docs WHERE col = 'follows' AND u = ?").bind(me.u).all()).results.map(r => r.f) : [];
  const why = me.owner ? Object.fromEntries((await env.DB.prepare("SELECT path, GROUP_CONCAT(DISTINCT r) r FROM rwhy WHERE r != '' GROUP BY path").all()).results.map(r => [r.path, r.r])) : {};
  out.docs = Object.fromEntries(Object.keys(LISTS).map(c => [c, []]));
  for (const r of cache.rows) if (r.st === 1 || me.owner || (me.u && r.u === me.u && r.st === 0))
    { const { held, was, rt, rm, ...d } = JSON.parse(r.data); out.docs[r.col].push({ ...d, ...(me.owner && held ? { held } : {}), id: r.path.split('/')[1], u: r.u, t: r.t, ...(r.st !== 1 ? { wait: r.st } : {}), ...(rep[r.path] ? { low: 1, ...(me.owner ? { rep: rep[r.path], why: why[r.path] || '' } : {}) } : {}) }); }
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
  if (!LISTS[col] && col !== 'votes' && col !== 'follows') throw new Bad('That address isn\'t valid.');
  if (b.op === 'delete' && col !== 'votes') {
    let path = col + '/' + id;
    if (col === 'ups' || col === 'reposts' || col === 'follows') path = col + '/' + id.split('_')[0] + '_' + me.u;
    const r = await db.prepare('SELECT u FROM docs WHERE path = ?').bind(path).first();
    if (r && !me.owner && (!me.u || r.u !== me.u)) throw new Bad('You can only delete your own posts.', 403);
    await db.batch([db.prepare('DELETE FROM docs WHERE path = ?').bind(path), db.prepare('DELETE FROM reports WHERE path = ?').bind(path)]);
    if (col === 'posts' || col === 'replies') await db.prepare("DELETE FROM docs WHERE col IN ('replies', 'ups', 'reposts') AND json_extract(data, '$.p') = ?").bind(id).run();
    await bump(db);
    return json({ ok: true });
  }
  if (b.op !== 'set') throw new Bad('That isn\'t supported.');
  if (!me.u) throw new Bad('Sign in to do that.', 401);
  const u = me.u, ip = await ipOf(req, env);
  if (!me.owner) { await limit(db, 'w' + u, 12, 6e4); await limit(db, 'd' + ip, 400, 864e5); }
  const usr = await db.prepare('SELECT ok, ban FROM users WHERE u = ?').bind(u).first() || { ok: 0, ban: 0 };
  if (usr.ban) throw new Bad('You can\'t post here.', 403);
  const now = Date.now(), K = await kv(db), R = rules(K);
  if (!me.owner && (FIELDS[col] || col === 'reposts')) {
    if (R.pause) throw new Bad('Posting is paused for now. Try again later.', 403);
    const m = await db.prepare('SELECT until FROM mutes WHERE u = ? AND until > ?').bind(u, now).first();
    if (m) throw new Bad('You can\'t post until ' + new Date(m.until).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.', 403);
  }
  let path = col + '/' + id, v = {}, st = 1;
  if (FIELDS[col]) {
    for (const [f, n] of Object.entries(FIELDS[col])) v[f] = clean(d[f], n);
    v.by = me.name;
    if (v.body && col !== 'chat') { v.body = v.body.replace(/\n{3,}/g, '\n\n'); if (size(v.body) > MAX) throw new Bad(`Posts can be up to ${MAX} characters.`); }
    if (col === 'pics') { const l = link(d.url); if (!l) throw new Bad('That link isn\'t from a site we can show. Copy the link to the post itself.'); v.url = l.url; v.cap = d.cap ? clean(d.cap, 120) : ''; }
    if (col === 'replies' && !await db.prepare("SELECT 1 x FROM docs WHERE path = ? AND st = 1").bind('posts/' + v.p).first()) throw new Bad('That post isn\'t there any more.');
    if (await db.prepare('SELECT 1 x FROM docs WHERE path = ?').bind(path).first()) throw new Bad('That was already posted.', 409);
    if (col === 'replies' && !me.owner && await db.prepare("SELECT 1 x FROM docs WHERE path = ? AND json_extract(data, '$.lock') = 1").bind('posts/' + v.p).first()) throw new Bad('Replies to that post are closed.');
    if (!me.owner && R.slow) await limit(db, 'slow' + u, 1, R.slow * 1000, `Slow mode is on. You can post once every ${R.slow < 60 ? R.slow + ' seconds' : R.slow === 60 ? 'minute' : R.slow / 60 + ' minutes'}.`);
    st = me.owner || (usr.ok === 1 && !R.hold) || env.BOARD_MODE === 'open' ? 1 : 0;
    const bad = me.owner ? '' : hit(R.words, `${v.body || ''} ${v.cap || ''}`); if (bad) { st = 0; v.held = bad; } // waits for the owner, whoever wrote it
  } else if (col === 'votes') {
    const q = poll(await kv(db), now); v = { m: q?.key, n: d.n };
    if (!q?.open || d.m !== q.key) throw new Bad('Voting for this match has closed.');
    if (!q.men.includes(d.n)) throw new Bad('That player didn\'t play in this match.');
    path = `votes/${q.key}_${u}`;
  } else if (col === 'ups' || col === 'reposts') {
    v.p = clean(d.p, 40); path = `${col}/${v.p}_${u}`;
    if (!/^[\w-]+$/.test(v.p) || !await db.prepare('SELECT 1 x FROM docs WHERE path IN (?, ?) AND st = 1').bind('posts/' + v.p, col === 'ups' ? 'replies/' + v.p : '').first()) throw new Bad('That post isn\'t there any more.');
    if (col === 'reposts') { if (!me.owner && usr.ok !== 1 && env.BOARD_MODE !== 'open') throw new Bad('You can repost once the site owner has approved your first post.'); v.by = me.name; }
  } else if (col === 'follows') {
    if (id === u || id !== 'owner' && !await db.prepare('SELECT 1 x FROM accounts WHERE u = ?').bind(id).first()) throw new Bad('You can\'t follow that account.');
    path = `follows/${id}_${u}`;
  }
  else {
    v.m = clean(d.m, 40); v.by = me.name; for (const f of ['h', 'a']) { if (!Number.isInteger(d[f]) || d[f] < 0 || d[f] > 20) throw new Bad('Scores go from 0 to 20.'); v[f] = d[f]; }
    const m = matchOf(v.m, await kv(db), now);
    if (!m?.open) throw new Bad('Predictions for this match are closed.');
    Object.assign(v, { k: m.k, o: m.o, hm: m.h, c: m.c }); // kept so it can be scored after the fixture list moves on
    path = 'predictions/' + v.m + '_' + u; st = me.owner || usr.ok || env.BOARD_MODE === 'open' ? 1 : 0;
  }
  await db.prepare('INSERT INTO docs (path, col, u, t, data, st) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(path) DO UPDATE SET t = excluded.t, data = excluded.data, st = excluded.st').bind(path, col, u, now, JSON.stringify(v), st).run();
  await bump(db);
  return json({ ok: true, wait: st === 0 });
}

async function admin(req, env, b) {
  if (!(await who(req, env)).owner) throw new Bad('Sign in as the owner first.', 403);
  if (b.do === 'check') { const { check } = await import('./feed.js'); return json({ ok: true, text: await check(env) }); }
  return json(await act(env.DB, b, { Bad, rnd, bump, kv }));
}

const ipOf = async (req, env) => (await hmac(env.ADMIN_KEY || 'fan', 'ip' + (req.headers.get('cf-connecting-ip') || ''))).slice(0, 20);
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
// The browser stretches the password (600,000 rounds of PBKDF2) and sends only the result, which is salted and hashed again here.
const keyOf = k => { if (!/^[0-9a-f]{64}$/.test(k || '')) throw new Bad('That didn\'t look right. Reload the page and try again.'); return k; };
const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', out = []; while (out.length < 16) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 248 && out.length < 16) out.push(A[b % 31]); return out.join('').replace(/(.{4})(?=.)/g, '$1-'); };
const codeHash = c => sha('code' + String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
async function session(db, u) {
  const tok = rnd(24), exp = Date.now() + 60 * 864e5;
  await db.batch([db.prepare('INSERT INTO sessions (tok, u, exp) VALUES (?, ?, ?)').bind(await sha(tok), u, exp), db.prepare('DELETE FROM sessions WHERE exp < ?').bind(Date.now())]);
  return { 'set-cookie': `fan=${tok}; Path=/; Max-Age=5184000; HttpOnly; Secure; SameSite=Lax` };
}
const gone = { 'set-cookie': 'fan=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' };
async function account(req, env, b, what) {
  const db = env.DB, ip = await ipOf(req, env), name = String(b.name || '').trim(), low = name.toLowerCase();
  if (what === 'signout') { const c = cookies(req).fan; if (c) await db.prepare('DELETE FROM sessions WHERE tok = ?').bind(await sha(c)).run(); return json({ ok: true }, 200, gone); }
  if (what === 'signup') {
    if (!/^[A-Za-z0-9_-]{3,20}$/.test(name)) throw new Bad('Usernames are 3 to 20 letters, numbers, dashes or underscores.');
    if (/admin|moderator|official|siteowner|^owner$|^astonvilla(fc)?$/.test(low.replace(/[_-]/g, ''))) throw new Bad('That username is reserved. Try another.');
    if (b.age !== true) throw new Bad('You need to be 13 or over to join.');
    if (b.site) throw new Bad('Something went wrong. Try again.');
    const K = await kv(db), R = rules(K); if (R.nojoin) throw new Bad('New accounts are closed for now. Try again later.', 403);
    if (inName(R.words, name)) throw new Bad('That username isn\'t allowed. Try another.'); if (low === profile(K.owner?.v).name.toLowerCase()) throw new Bad('That username is taken. Try another.', 409);
    keyOf(b.key); await limit(db, 's' + ip, 8, 36e5);
    if (await db.prepare('SELECT 1 x FROM accounts WHERE lname = ?').bind(low).first()) throw new Bad('That username is taken. Try another.', 409);
    const u = rnd(10), salt = rnd(16), code = newCode();
    const done = await db.prepare('INSERT OR IGNORE INTO accounts (u, name, lname, salt, hash, code, t) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(u, name, low, salt, await sha(salt + b.key), await codeHash(code), Date.now()).run();
    if (done.meta.changes !== 1) throw new Bad('That username is taken. Try another.', 409);
    return json({ ok: true, code }, 200, await session(db, u));
  }
  if (what === 'signin' || what === 'reset') {
    await limit(db, 'i' + ip, 40, 9e5); await limit(db, 'i' + ip + low.slice(0, 20), 8, 9e5); keyOf(b.key);
    const a = await db.prepare('SELECT a.*, u.ban FROM accounts a LEFT JOIN users u ON u.u = a.u WHERE a.lname = ?').bind(low).first();
    const ok = what === 'signin' ? same(await sha((a?.salt || '') + b.key), a?.hash || '') : same(await codeHash(b.code), a?.code || '');
    if (!a || !ok) throw new Bad(what === 'signin' ? 'That username or password isn\'t right.' : 'That username or recovery code isn\'t right.', 403);
    if (a.ban) throw new Bad('This account has been closed. If you think that\'s wrong, use the form on the Rules page.', 403);
    if (what === 'signin') return json({ ok: true }, 200, await session(db, a.u));
    const salt = rnd(16), code = newCode();
    await db.batch([db.prepare('UPDATE accounts SET salt = ?, hash = ?, code = ? WHERE u = ?').bind(salt, await sha(salt + b.key), await codeHash(code), a.u), db.prepare('DELETE FROM sessions WHERE u = ?').bind(a.u)]);
    return json({ ok: true, code }, 200, await session(db, a.u));
  }
  // delete my account
  const me = await who(req, env); if (!me.acc) throw new Bad('Sign in first.', 401);
  await limit(db, 'x' + me.u, 8, 9e5); keyOf(b.key);
  const a = await db.prepare('SELECT salt, hash FROM accounts WHERE u = ?').bind(me.u).first();
  if (!same(await sha(a.salt + b.key), a.hash)) throw new Bad('That password isn\'t right.', 403);
  await db.batch([
    db.prepare("DELETE FROM docs WHERE col IN ('replies', 'ups', 'reposts') AND json_extract(data, '$.p') IN (SELECT substr(path, 7) FROM docs WHERE col = 'posts' AND u = ?)").bind(me.u),
    db.prepare("DELETE FROM docs WHERE col = 'follows' AND path LIKE ? ESCAPE '\\'").bind('follows/' + me.u + '\\_%'),
    ...['docs', 'sessions', 'users', 'mutes', 'notices', 'accounts'].map(t => db.prepare(`DELETE FROM ${t} WHERE u = ?`).bind(me.u))]);
  await bump(db); return json({ ok: true }, 200, gone);
}
async function api(req, env, ctx, url) {
  await setup(env.DB);
  if (req.method === 'GET' && url.pathname === '/api/state') return state(req, env, ctx, url);
  if (req.method === 'GET' && url.pathname === '/api/extra') return json(await extra(env.DB, await kv(env.DB), await who(req, env), Date.now()));
  if (req.method === 'GET' && url.pathname === '/api/mod') { if (!(await who(req, env)).owner) throw new Bad('Sign in as the owner first.', 403); return json(await board(env.DB, await kv(env.DB), url.searchParams.get('q'))); }
  if (req.method !== 'POST') throw new Bad('Not found.', 404);
  if (req.headers.get('origin') !== url.origin || !(req.headers.get('content-type') || '').startsWith('application/json')) throw new Bad('That request was blocked.', 403);
  const raw = await req.text(); if (raw.length > 40000) throw new Bad('That\'s too long.', 413);
  let b; try { b = JSON.parse(raw); } catch { throw new Bad('That didn\'t look right.'); }
  if (!b || typeof b !== 'object') throw new Bad('That didn\'t look right.');
  if (url.pathname === '/api/write') return write(req, env, b);
  if (url.pathname === '/api/admin') return admin(req, env, b);
  const what = url.pathname.slice(5);
  if (['signup', 'signin', 'signout', 'reset', 'close'].includes(what)) return account(req, env, b, what);
  if (what === 'seen') { const me = await who(req, env); if (me.acc) await env.DB.prepare('UPDATE notices SET seen = 1 WHERE id = ? AND u = ?').bind(String(b.id || ''), me.u).run(); return json({ ok: true }); }
  const ip = await ipOf(req, env);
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
    if (!/^(posts|replies|chat|pics)\/[\w-]+$/.test(path)) throw new Bad('That address isn\'t valid.');
    await env.DB.prepare('INSERT OR IGNORE INTO reports (path, who) VALUES (?, ?)').bind(path, ip).run();
    if (WHY.includes(b.why)) await env.DB.prepare('INSERT OR IGNORE INTO rwhy (path, who, r) VALUES (?, ?, ?)').bind(path, ip, b.why).run();
    const n = (await env.DB.prepare('SELECT COUNT(*) c FROM reports WHERE path = ?').bind(path).first()).c;
    if (n >= 3) await env.DB.prepare('UPDATE docs SET st = 2 WHERE path = ? AND st = 1').bind(path).run();
    await bump(env.DB); // the owner sees every report, from the first one
    return json({ ok: true });
  }
  // Complaints and appeals. No account needed, so banned members and people who only read can use it too.
  if (url.pathname === '/api/contact') {
    if (b.site) throw new Bad('Something went wrong. Try again.');
    if (!KINDS.includes(b.kind)) throw new Bad('Choose what it\'s about.');
    const body = clean(b.body, 2000), reply = b.reply ? clean(b.reply, 120) : '';
    await limit(env.DB, 'c' + ip, 5, 36e5); await limit(env.DB, 'call', 200, 864e5);
    await env.DB.prepare('INSERT INTO msgs (id, t, kind, body, reply) VALUES (?, ?, ?, ?, ?)').bind(rnd(8), Date.now(), b.kind, body, reply).run();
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
