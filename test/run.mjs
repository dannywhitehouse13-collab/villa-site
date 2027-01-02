import assert from 'node:assert/strict';
import { d1, serve } from './local.mjs';
import worker from '../src/worker.js';
import { shape, players, WAITS } from '../src/feed.js';
import { points, table, matchOf, poll, dayOf } from '../src/fans.js';
const KEY = 'a-long-test-password', port = 8791, O = `http://localhost:${port}`, env = { DB: d1(), ADMIN_KEY: KEY, BOARD_MODE: 'approve' }, s = await serve(worker, env, port);
const jar = () => { const c = {}; return async (path, body, h = {}) => { const r = await fetch(O + '/api/' + path, { method: body ? 'POST' : 'GET', headers: { cookie: Object.entries(c).map(x => x.join('=')).join('; '), ...(body ? { 'content-type': 'application/json', origin: O } : {}), ...h }, body: body && JSON.stringify(body) }); const k = r.headers.get('set-cookie'); if (k) { const [n, v] = k.split(';')[0].split('='); c[n] = v; } return { s: r.status, ...(await r.json()) }; }; };
const A = jar(), B = jar(), W = jar(), K = c => c.repeat(64), post = (id, t = 'Hi') => ({ op: 'set', path: 'posts/' + id, data: { body: t + ' #UTV', by: 'Someone else' } });
const join = (name, k = 'a', x = {}) => ({ name, key: K(k), age: true, ...x });
assert.equal((await A('write', post('p0'))).s, 401, 'posting needs an account');
assert.equal((await A('signup', join('Al', 'a'))).s, 400); assert.equal((await A('signup', join('Admin_1'))).s, 400); assert.equal((await A('signup', join('Alan', 'a', { age: false }))).s, 400);
const up = await A('signup', join('Alan')); assert.equal(up.s, 200); assert.match(up.code, /^(\w{4}-){3}\w{4}$/);
assert.equal((await B('signup', join('alan', 'b'))).s, 409, 'usernames are unique whatever the case'); assert.equal((await B('signup', join('Bea', 'b'))).s, 200);
let r = await A('write', post('p1')); assert.equal(r.s, 200); assert.equal(r.wait, true);
assert.equal((await B('state')).docs.posts.length, 0, 'waiting posts are hidden from others');
r = (await A('state')); assert.equal(r.docs.posts.length, 1, 'but the author sees it'); assert.equal(r.docs.posts[0].by, 'Alan', 'the name comes from the account'); assert.equal(r.me.name, 'Alan');
assert.ok(!JSON.stringify(await B('state')).includes(K('a')));
assert.equal((await A('write', post('p9'), { origin: 'https://evil.example' })).s, 403, 'other sites are blocked');
assert.equal((await W('login', { key: 'wrong' })).s, 403); assert.equal((await W('login', { key: KEY })).s, 200);
assert.equal((await A('admin', { do: 'approve', path: 'posts/p1' })).s, 403);
assert.equal((await W('admin', { do: 'approve', path: 'posts/p1' })).s, 200);
assert.equal((await B('state')).docs.posts.length, 1);
assert.equal((await A('write', post('p2'))).wait, false, 'approved fans skip the queue');
assert.equal((await W('write', post('p5'))).s, 200); assert.equal((await B('state')).docs.posts.find(p => p.id === 'p5').by, 'Site owner');
assert.equal((await B('write', { op: 'delete', path: 'posts/p1' })).s, 403); assert.equal((await A('write', post('p1', 'x'))).s, 409);
assert.equal((await B('write', { op: 'set', path: 'ups/p1_x', data: { p: 'p1' } })).s, 200); assert.equal((await A('state')).docs.ups.length, 1);
assert.equal((await B('write', { op: 'set', path: 'live/current', data: { gv: 9 } })).s, 403); assert.equal((await W('write', { op: 'set', path: 'live/current', data: { gv: 1 } })).s, 200);
assert.equal((await B('write', { op: 'set', path: 'predictions/lee1_x', data: { m: 'nope', h: 1, a: 1 } })).s, 400);
// pictures
const pic = (id, url) => ({ op: 'set', path: 'pics/' + id, data: { m: 'leeds-dec-26', url, cap: 'Look' } });
for (const bad of ['javascript:alert(1)', 'https://evil.example/a.jpg', 'https://x.com.evil.example/a/status/123456']) assert.equal((await A('write', pic('q0', bad))).s, 400);
assert.equal((await A('write', pic('q1', 'https://twitter.com/AstonVilla/status/123456789?s=20'))).s, 200);
assert.equal((await B('state')).docs.pics[0].url, 'https://x.com/AstonVilla/status/123456789');
assert.equal((await B('write', pic('q2', 'https://www.instagram.com/p/ABCdef123/?x=1'))).wait, true);
assert.equal((await jar()('report', { path: 'posts/p1' }, { 'x-test-ip': '2' })).s, 200);
assert.equal((await W('state')).docs.posts.find(p => p.id === 'p1').rep, 1, 'the owner sees the first report'); assert.ok(!('rep' in (await B('state')).docs.posts.find(p => p.id === 'p1')), 'nobody else does'); assert.equal((await B('state')).docs.posts.find(p => p.id === 'p1').low, 1, 'a reported post is not recommended');
for (const ip of ['2', '3', '4']) await jar()('report', { path: 'posts/p1' }, { 'x-test-ip': ip });
assert.ok(!(await B('state')).docs.posts.some(p => p.id === 'p1'), 'three reports hide a post');
// signing in, forgotten passwords, closing an account
const C = jar(); assert.equal((await C('signin', { name: 'ALAN', key: K('c') })).s, 403); assert.equal((await C('signin', { name: 'ALAN', key: K('a') })).s, 200); assert.equal((await C('state')).me.name, 'Alan');
assert.equal((await jar()('reset', { name: 'Alan', code: 'AAAA-AAAA-AAAA-AAAA', key: K('d') })).s, 403);
const D = jar(), rs = await D('reset', { name: 'Alan', code: up.code.toLowerCase(), key: K('d') }); assert.equal(rs.s, 200); assert.notEqual(rs.code, up.code);
assert.equal((await A('state')).me.id, null, 'a reset signs other devices out'); assert.equal((await jar()('reset', { name: 'Alan', code: up.code, key: K('e') })).s, 403, 'codes work once');
assert.equal((await B('write', { op: 'set', path: 'replies/r1', data: { p: 'p2', body: 'Yes' } })).s, 200);
assert.equal((await D('close', { key: K('a') })).s, 403); assert.equal((await D('close', { key: K('d') })).s, 200); r = await W('state');
assert.ok(!r.docs.posts.some(p => p.by === 'Alan') && !r.docs.replies.length && !r.docs.pics.some(p => p.by === 'Alan'), 'closing an account removes its posts'); assert.equal((await jar()('signin', { name: 'Alan', key: K('d') })).s, 403);
assert.equal((await W('admin', { do: 'ban', path: 'pics/q2' })).s, 200); assert.equal((await B('state')).me.id, null); assert.equal((await jar()('signin', { name: 'Bea', key: K('b') })).s, 403, 'banned accounts stay out');
const E = jar(); assert.equal((await E('signup', join('Eve', 'e'), { 'x-test-ip': '7' })).s, 200);
let last; for (let i = 0; i < 14; i++) last = await E('write', { op: 'set', path: 'chat/c' + i, data: { m: 'x', body: 'a' } }); assert.equal(last.s, 429, 'spam is slowed down');
for (let i = 0; i < 9; i++) last = await jar()('signin', { name: 'Eve', key: K('0') }, { 'x-test-ip': '9' }); assert.equal(last.s, 429, 'password guessing is slowed down');
for (let i = 0; i < 7; i++) last = await jar()('login', { key: 'no' }, { 'x-test-ip': '9' }); assert.equal(last.s, 429, 'so is guessing the owner password');

// live feed, using API-Football's field names
const P = (id, number, grid) => ({ player: { id, name: 'P' + id, number, grid } }), T = { v: { id: 66, name: 'Aston Villa' }, o: { id: 40, name: 'Liverpool' } }, sv = (team, x) => ({ team, statistics: Object.entries(x).map(([type, value]) => ({ type, value })) });
const ev = (elapsed, team, type, detail, player, assist = { id: null, name: null }) => ({ time: { elapsed, extra: null }, team, type, detail, player, assist });
const fx = (o = {}) => ({ fixture: { id: 7, timestamp: 1, referee: 'A. Ref, England', venue: { name: 'Villa Park' }, status: { short: '2H', elapsed: 70, extra: null, ...o.status } }, league: { name: 'Premier League' }, teams: { home: T.v, away: T.o }, goals: { home: 2, away: 1 },
  events: [ev(60, T.v, 'subst', 'Substitution 1', { id: 1, name: 'Off' }, { id: 2, name: 'On' }), ev(9, T.v, 'Goal', 'Normal Goal', { id: 9, name: 'N. Jackson' }, { id: 5, name: 'I. Maatsen' }), ev(65, T.o, 'Card', 'Red Card', { id: 30, name: 'X' })],
  statistics: [sv(T.v, { 'Ball Possession': '55%', 'Total Shots': o.shots ?? 8, 'Shots on Goal': 3, 'Corner Kicks': null, expected_goals: '1.42' }), sv(T.o, { 'Ball Possession': '45%', 'Total Shots': 4, 'Shots on Goal': 1, 'Corner Kicks': 2, expected_goals: '0.30' })],
  lineups: [{ team: T.v, formation: '4-2-3-1', startXI: [P(8, 1, '1:1'), P(1, 2, o.flip ? '2:1' : '2:2'), P(5, 22, o.flip ? '2:2' : '2:1'), P(9, 11, '5:1')], substitutes: [P(2, 29, null)] }, { team: T.o, formation: '4-3-3', startXI: [P(30, 4, '2:1')], substitutes: [] }] });
let q = shape(fx(), null, 1e6); assert.deepEqual([q.gv, q.go, q.cs, q.status, q.ev.length, q.ev[0].m], [2, 1, 4200, 'live', 3, '9']); assert.equal(q.st[0].v, 55); assert.equal(q.st.find(s => s.l.includes('xG')).v, 1.42);
assert.ok(q.xn[29] && !q.xn[2], 'substitutes take over the position'); assert.equal(q.ev[1].t, 'On replaces Off for Villa.');
for (const flip of [false, true]) { const z = shape(fx({ flip }), null, 1e6).xn; assert.ok(z[29][0] > 50 && z[22][0] < 50, 'right-back is on the right whichever way they list it'); }
q = shape(fx({ shots: 10 }), q, 1e6 + 3e4); assert.equal(q.cs, 4230, 'the clock keeps its seconds'); assert.equal(q.pr.v, 2);
assert.equal(shape(fx({ status: { short: 'FT', elapsed: 90 } }), q, 2e6).status, 'ft'); assert.equal(shape({ ...fx({ status: { short: 'NS', elapsed: null } }), events: [], lineups: [], statistics: [] }, null, 1).status, 'pre');
// the whole route, with their service faked
const real = globalThis.fetch, calls = [], ko = Math.floor(Date.now() / 1e3) - 4200; let mode = 'free', refuse = 0; WAITS.fill(5);
const env2 = { DB: d1(), ADMIN_KEY: KEY, APISPORTS_KEY: 'k'.repeat(32) }, s2 = await serve((await import('../src/worker.js?second')).default, env2, 8793); // a fresh copy, as the worker remembers its database
globalThis.fetch = async (u, o) => { if (!String(u).startsWith('https://v3.football')) return real(u, o); u = new URL(u); calls.push(u.search); assert.equal(o.headers['x-apisports-key'], env2.APISPORTS_KEY); const h = { 'x-ratelimit-requests-limit': mode === 'free' ? '100' : '7500', 'x-ratelimit-requests-remaining': '90' };
  if (refuse > 0) { refuse--; return new Response(JSON.stringify({ errors: { rateLimit: 'Too many requests. You have exceeded the limit of requests per minute of your subscription.' }, response: [] })); }
  if (mode === 'free' && u.searchParams.get('season') !== '2024' && !u.searchParams.has('id')) return new Response(JSON.stringify({ errors: { plan: 'Free plans do not have access to this season, try from 2022 to 2024.' }, response: [] }), { headers: h });
  const f = fx(u.searchParams.has('season') && mode === 'free' ? { status: { short: 'FT' } } : {}); f.fixture.timestamp = ko; return new Response(JSON.stringify({ errors: [], response: [f] }), { headers: h }); };
await real('http://localhost:8793/api/state'); await env2.last;
const lg = await real('http://localhost:8793/api/login', { method: 'POST', headers: { origin: 'http://localhost:8793', 'content-type': 'application/json' }, body: JSON.stringify({ key: KEY }) }), ck = lg.headers.get('set-cookie').split(';')[0];
const chk = async () => (await (await real('http://localhost:8793/api/admin', { method: 'POST', headers: { origin: 'http://localhost:8793', 'content-type': 'application/json', cookie: ck }, body: '{"do":"check"}' })).json()).text;
assert.match(await chk(), /doesn't include this season.*Test match: Villa 2–1 Liverpool/); mode = 'paid'; assert.match(await chk(), /Ready for live matches/);
refuse = 3; assert.match(await chk(), /Ready for live matches/, 'a refusal is tried again'); refuse = 99; assert.match(await chk(), /too busy to answer/);
assert.ok((await env2.DB.prepare("SELECT n FROM kv WHERE k = 'schedlock'").first()).n < Date.now() - 34e5, 'a refused schedule is retried soon'); refuse = 0; await chk();
await real('http://localhost:8793/api/state'); await env2.last; const now1 = calls.length; for (let i = 0; i < 5; i++) { await real('http://localhost:8793/api/state'); await env2.last; }
const st2 = await (await real('http://localhost:8793/api/state')).json(); assert.equal(st2.live.current.gv, 2); assert.equal(st2.fx.length, 1); assert.equal(calls.length, now1, 'many viewers share one request'); assert.ok(!JSON.stringify(st2).includes(env2.APISPORTS_KEY));
// player stats, matched by name
const ps = (name, first, last, minutes, goals, id = 39) => ({ player: { name, firstname: first, lastname: last }, statistics: [{ league: { id }, team: { id: 66 }, games: { appearences: 17, minutes }, goals: { total: goals, assists: null }, tackles: { total: 3 }, passes: { total: 9 } }] });
const pq = players([ps('N. Jackson', 'Nicolas', 'Jackson', 1273, 10), ps('Pau Torres', 'Pau', 'Torres Pérez', 1027, 0), ps('L. Cissé', 'Modou Kéba', 'Cissé', 5, 0), ps('M. Cash', 'Matthew', 'Cash', 10, 0), ps('O. Watkins', 'Ollie', 'Watkins', 90, 0)]).p;
assert.deepEqual(pq.jackson, [17, 1273, 10, 0, 3, 9]); assert.ok(pq.torres && pq.cisse, 'accents are fine'); assert.ok(!pq.cash, 'old numbers never replace newer ones'); assert.equal(Object.keys(pq).length, 3);
// prediction league
const hr = { h: 1, g: [2, 1], t: 1e12, o: 'Leeds', c: 'PL' }, aw = { ...hr, h: 0 };
assert.deepEqual([points({ h: 2, a: 1 }, hr), points({ h: 1, a: 0 }, hr), points({ h: 1, a: 2 }, hr), points({ h: 1, a: 2 }, aw), points({ h: 1, a: 1 }, hr)], [3, 1, 0, 3, 0], 'scores are home first, whichever side Villa are');
const pr = (u, h, a, x = {}) => ({ u, name: u, h, a, k: 1e12, hm: 1, o: 'Leeds United', c: 'PL', ...x }), lt = table([pr('a', 1, 0), pr('b', 2, 1), pr('c', 3, 0), pr('d', 0, 0, { hm: 0 }), pr('e', 2, 1, { k: 1e12 - 20 * 864e5 })], [hr]);
assert.deepEqual(lt.map(e => [e.pos, e.u, e.pts]), [[1, 'b', 3], [1, 'e', 3], [3, 'a', 1], [3, 'c', 1]], 'ties share a place, postponed matches still count, other matches do not');
const KV = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { v: JSON.stringify(v) }])), mt = +new Date('2027-01-16T17:30Z'), sc = (t, x) => KV({ sched: [{ id: 'as5', t: +new Date(t), o: 'Man Utd', h: 1, c: 'Premier League', s: 'NS', g: [0, 0], ...x }] });
assert.equal(matchOf('mun1', sc('2027-01-16T15:00Z'), 1).k, mt, 'a 15:00 placeholder is ignored'); assert.equal(matchOf('mun1', sc('2027-01-16T12:30Z'), 1).k, mt - 5 * 36e5, 'a real change is used'); assert.equal(matchOf('mun1', sc('2027-01-16T12:30Z', { s: '1H' }), 1).open, false); assert.equal(matchOf('nope', sc('2027-01-16T12:30Z'), 1), null);
const dn = KV({ done: [{ id: 'as9', t: mt, o: 'Man Utd', h: 1, c: 'PL', g: [1, 0] }], recap: { [dayOf(mt)]: { pl: [1, 2] } } }); assert.equal(poll(dn, mt + 1e6).open, true); assert.equal(poll(dn, mt + 4 * 864e5).open, false);
// tables and votes through the site itself
const kvs = o => Promise.all(Object.entries(o).map(([k, v]) => env.DB.prepare('UPDATE kv SET v = ? WHERE k = ?').bind(JSON.stringify(v), k).run())), today = dayOf(Date.now() - 72e5), vote = (n, m = today) => ({ op: 'set', path: 'votes/x', data: { m, n } });
await kvs({ done: [{ id: 'as9', t: Date.now() - 72e5, o: 'Leeds', h: 1, c: 'PL', g: [1, 0] }], recap: { [today]: { pl: [7, 11] } } });
const V = jar(), N = jar(); assert.equal((await V('signup', join('Voter1', 'c'))).s, 200);
assert.equal((await N('write', vote(7))).s, 401, 'votes need an account'); assert.equal((await V('write', vote(99))).s, 400, 'only players who played'); assert.equal((await V('write', vote(7, '2020-01-01'))).s, 400);
let xt = await V('extra'); assert.equal(xt.poll.n, null, 'the score is hidden until you vote');
assert.equal((await V('write', vote(7))).s, 200); assert.equal((await V('write', vote(11))).s, 200); xt = await V('extra'); assert.deepEqual([xt.poll.total, xt.poll.mine, xt.poll.n], [1, 11, { 11: 1 }], 'one vote each, and it can change');
assert.ok(!JSON.stringify((await V('state')).docs).includes('votes/') && !('votes' in (await V('state')).docs), 'who voted for whom stays private');
const guess = { op: 'set', path: 'predictions/x', data: { m: 'liv1', h: 2, a: 1 } }, before = Date.now() < +new Date('2026-12-30T20:15Z');
if (before) { let g = await V('write', guess); assert.equal(g.wait, true, 'a new name waits'); const vu = (await V('state')).me.id;
  assert.equal((await W('admin', { do: 'approve', path: 'predictions/liv1_' + vu })).s, 200); assert.equal((await V('write', guess)).wait, false); assert.equal((await V('write', post('pv1'))).wait, true, 'posts still need their own approval'); }
// complaints
const M = { kind: 'Something else', body: '<b>Hello</b>', reply: 'a@b.co' };
assert.equal((await jar()('contact', { ...M, kind: 'x' })).s, 400); assert.equal((await jar()('contact', { ...M, body: '' })).s, 400); assert.equal((await jar()('contact', M)).s, 200, 'no account needed');
assert.ok(!('msgs' in (await jar()('state')).me), 'only the owner sees messages'); r = await W('state'); assert.equal(r.me.msgs.length, 1); assert.equal(r.me.msgs[0].body, M.body);
assert.equal((await jar()('admin', { do: 'msgdone', id: r.me.msgs[0].id })).s, 403); assert.equal((await W('admin', { do: 'msgdone', id: r.me.msgs[0].id })).s, 200); assert.equal((await W('state')).me.msgs.length, 0);
// the feed: length, likes on replies, reposts, following
{ const X1 = jar(), X2 = jar(); const act = (o, p, d) => ({ op: o, path: p, data: d }); await X1('signup', join('Feed_One', 'a')); await X2('signup', join('FeedTwo', 'b')); const u1 = (await X1('state')).me.id, u2 = (await X2('state')).me.id;
  assert.equal((await X1('write', act('set', 'posts/f0', { body: 'x'.repeat(281) }))).s, 400, '280 characters at most'); assert.equal((await X1('write', act('set', 'posts/f1', { body: 'Look https://www.bbc.co.uk/sport/' + 'x'.repeat(270) }))).s, 200, 'a long address counts as 23');
  assert.equal((await X2('write', act('set', 'ups/f1_x', { p: 'f1' }))).s, 400, 'nothing to like until it is approved'); assert.equal((await W('admin', { do: 'approve', path: 'posts/f1' })).s, 200);
  assert.equal((await X2('write', act('set', 'reposts/f1_x', { p: 'f1' }))).s, 400, 'reposting shows a name, so it needs approval first'); assert.equal((await X2('write', act('set', 'replies/fr', { p: 'f1', body: '@Feed_One yes' }))).wait, true); await W('admin', { do: 'approve', path: 'replies/fr' });
  assert.equal((await X2('write', act('set', 'reposts/f1_x', { p: 'f1' }))).s, 200); assert.equal((await X1('write', act('set', 'ups/fr_x', { p: 'fr' }))).s, 200, 'replies can be liked'); assert.equal((await X1('write', act('set', 'reposts/fr_x', { p: 'fr' }))).s, 400);
  assert.equal((await X2('write', act('set', 'follows/' + u1, {}))).s, 200); assert.equal((await X2('write', act('set', 'follows/' + u1, {}))).s, 200); assert.equal((await X1('write', act('set', 'follows/' + u1, {}))).s, 400); assert.equal((await X1('write', act('set', 'follows/nobody', {}))).s, 400); assert.equal((await jar()('write', act('set', 'follows/' + u1, {}))).s, 401);
  let q = await X1('state'); assert.equal(q.fc[u1], 1); assert.deepEqual(q.fol, []); assert.ok(!JSON.stringify(q.docs).includes('follows') && !q.docs.follows, 'who follows whom stays private'); assert.deepEqual((await X2('state')).fol, [u1]); assert.equal(q.docs.reposts[0].by, 'FeedTwo');
  assert.equal((await X2('write', act('delete', 'follows/' + u1))).s, 200); assert.equal((await X1('state')).fc[u1], undefined); await X2('write', act('set', 'follows/' + u1, {})); await X1('write', act('set', 'follows/' + u2, {}));
  assert.equal((await X1('close', { key: K('a') })).s, 200); q = await X2('state'); assert.deepEqual(q.fol, []); assert.deepEqual(q.fc, {}); assert.ok(!q.docs.reposts.length && !q.docs.replies.some(r => r.p === 'f1'), 'closing an account clears what hung off it'); }
// moderation
{ const F = jar(), G = jar(), O2 = (o, x = {}) => W('admin', { do: o, ...x }), P = (id, body = 'Hello all') => ({ op: 'set', path: 'posts/' + id, data: { body } });
  await F('signup', join('Mod_Fan', 'a')); await G('signup', join('Good_Fan', 'b')); const fu = (await F('state')).me.id, seen = async id => (await G('state')).docs.posts.some(p => p.id === id);
  assert.equal((await F('mod')).s, 403); assert.equal((await F('admin', { do: 'ban', u: fu })).s, 403, 'only the owner moderates');
  await F('write', P('m1')); await O2('approve', { path: 'posts/m1' }); assert.ok(await seen('m1'));
  assert.equal((await F('write', P('m2', 'go and k y s mate'))).wait, true, 'blocked words wait, even for approved fans'); assert.equal((await F('write', P('m3', 'Skysports said so'))).wait, false, 'but not inside other words'); assert.equal((await W('state')).docs.posts.find(p => p.id === 'm2').held, 'kys'); assert.ok(!('held' in (await F('state')).docs.posts.find(p => p.id === 'm2')));
  await jar()('report', { path: 'posts/m3', why: 'Spam or scam' }, { 'x-test-ip': '9' }); assert.equal((await W('state')).docs.posts.find(p => p.id === 'm3').why, 'Spam or scam');
  assert.equal((await O2('remove', { path: 'posts/m1', why: 'Abuse or hate', say: 'Calm down' })).s, 200); assert.ok(!await seen('m1')); let n = (await F('state')).me.notes; assert.equal(n.length, 1); assert.match(n[0].text, /removed.*abuse or hate[\s\S]*Calm down/); await G('seen', { id: n[0].id }); assert.equal((await F('state')).me.notes.length, 1, 'only yours to dismiss'); await F('seen', { id: n[0].id }); assert.equal((await F('state')).me.notes.length, 0);
  assert.equal((await W('mod')).removed[0].path, 'posts/m1'); await O2('restore', { path: 'posts/m1' }); assert.ok(await seen('m1'), 'removed posts can come back');
  assert.equal((await O2('timeout', { u: fu, hours: 5 })).s, 400); await O2('timeout', { u: fu, hours: 24, why: 'Spam or scam' }); assert.match((await F('write', P('m4'))).error, /can't post until/); assert.ok((await F('state')).me.until > Date.now()); await O2('untimeout', { u: fu }); assert.equal((await F('write', P('m4'))).s, 200);
  await O2('lock', { path: 'posts/m1' }); await G('write', P('g1')); await O2('approve', { path: 'posts/g1' }); assert.match((await G('write', { op: 'set', path: 'replies/z1', data: { p: 'm1', body: 'x' } })).error, /closed/); await O2('lock', { path: 'posts/m1' }); assert.equal((await G('write', { op: 'set', path: 'replies/z1', data: { p: 'm1', body: 'x' } })).s, 200);
  await O2('pin', { path: 'posts/m1' }); assert.equal((await G('state')).site.pin, 'm1');
  await O2('settings', { pause: true, notice: 'Back soon' }); assert.equal((await G('write', P('g2'))).s, 403); assert.equal((await G('state')).site.notice, 'Back soon'); await O2('settings', { pause: false, hold: true }); assert.equal((await G('write', P('g2'))).wait, true); await O2('settings', { hold: false, slow: 60 }); await G('write', P('g3')); assert.equal((await G('write', P('g4'))).s, 429); await O2('settings', { slow: 0, nojoin: true }); assert.equal((await jar()('signup', join('Late_Fan'))).s, 403); await O2('settings', { nojoin: false, words: ['Badger', ' '] }); assert.deepEqual((await W('mod')).set.words, ['badger']); assert.equal((await jar()('signup', join('xB4dger_x'))).s, 400); assert.ok(!('words' in (await G('state')).site));
  await O2('ban', { u: fu, why: 'Threat or danger' }); assert.ok(!await seen('m1') && !await seen('m3')); assert.match((await jar()('signin', { name: 'Mod_Fan', key: K('a') })).error, /closed/); await O2('unban', { u: fu }); assert.ok(await seen('m1') && await seen('m3') && !await seen('m2'), 'lifting a ban puts back what was showing'); assert.equal((await F('signin', { name: 'Mod_Fan', key: K('a') })).s, 200);
  await O2('purge', { path: 'posts/m1' }); let bd = await W('mod'); assert.ok(!bd.removed.some(x => x.path === 'posts/m1') && !(await G('state')).docs.replies.some(x => x.p === 'm1')); assert.ok(bd.log.some(l => l.act === 'Banned' && l.name === 'Mod_Fan') && bd.stats.fans > 1); assert.equal((await W('mod?q=mod_')).fans.length, 1);
  assert.equal((await O2('profile', { name: 'Good_Fan', bio: '' })).s, 409); assert.equal((await O2('profile', { name: 'AstonVilla_FC' })).s, 400); assert.equal((await O2('profile', { name: 'Danny_V', bio: 'I run this' })).s, 200); await W('write', P('o1')); const st = await G('state'); assert.deepEqual(st.site.owner, { name: 'Danny_V', bio: 'I run this' }); assert.ok(st.docs.posts.filter(p => p.u === 'owner').every(p => p.by === 'Danny_V')); assert.equal((await jar()('signup', join('danny_v'))).s, 409, 'nobody can copy the owner');
  assert.equal((await G('write', { op: 'set', path: 'follows/owner', data: {} })).s, 200); assert.equal((await O2('ban', { u: 'owner' })).s, 400); }
{ const { TRANSFERS: T } = await import('../public/data.js'); const D = /^\d{4}-\d\d-\d\d$/;
  for (const r of T.talk) assert.ok(D.test(r.d) && r.p && r.t && r.s && /^https:\/\//.test(r.u) && ['in', 'out'].includes(r.dir), 'every report needs a date, a source and a link: ' + r.p);
  for (const x of T.deals) assert.ok(D.test(x[0]) && ['in', 'out'].includes(x[1]) && x.length === 7, 'deal: ' + x[2]); assert.ok(D.test(T.checked) && Date.parse(T.window.opens) < Date.parse(T.window.closes)); }
{ const { PREVIEW: Q, SQUAD } = await import('../public/data.js'), ids = SQUAD.map(p => p[0]), need = f => 1 + f.split('-').reduce((a, b) => a + +b, 0);
  assert.equal(need(Q.form), 11); assert.equal(need(Q.oform), 11); assert.equal(new Set(Q.xi).size, 11); assert.ok(Q.xi.every(i => ids.includes(i)), 'preview line-up uses player ids'); assert.equal(Q.oxi.length, 11);
  assert.ok(/^\d{4}-\d\d-\d\d$/.test(Q.date) && Q.src.length && Q.src.every(x => /^https:\/\//.test(x[1])), 'the preview needs its sources'); }
console.log('All tests passed'); s.close(); s2.close();
