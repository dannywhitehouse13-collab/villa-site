// API-Sports (API-Football): fixtures, results and the live match. Only one viewer's request triggers a fetch at a time.
import { SQUAD } from '../public/data.js';
import { dayOf } from './fans.js';
const BASE = 'https://v3.football.api-sports.io/', DAY = 864e5, VILLA = 66;
const season = (d = new Date()) => d.getUTCFullYear() - (d.getUTCMonth() < 6 ? 1 : 0);
// Cloudflare sends requests from addresses shared with other sites, and API-Sports sometimes refuses those with
// "Too many requests" when this key has plenty left. Waiting a moment and asking again usually gets through.
export const WAITS = [1500, 2500, 4000];
const note = (env, col) => env.DB.prepare(`INSERT INTO kv (k, v, n) VALUES ('${col}', '', 1) ON CONFLICT(k) DO UPDATE SET n = n + 1`).run();
async function get(env, path, q) {
  for (let i = 0; ; i++) {
    try { const x = await once(env, path, q); await note(env, 'feedok'); return x; }
    catch (e) { if (!e.busy) throw e; await note(env, 'feedbusy'); if (i >= WAITS.length) throw e; await new Promise(r => setTimeout(r, WAITS[i])); }
  }
}
async function once(env, path, q = {}) {
  const r = await fetch(BASE + path + '?' + new URLSearchParams(q), { headers: { 'x-apisports-key': env.APISPORTS_KEY } });
  const b = await r.json().catch(() => ({})), e = b.errors, msg = Array.isArray(e) ? e.join(' ') : e && typeof e === 'object' ? Object.values(e).join(' ') : '';
  // They answer 200 with an errors object when a key, plan or limit is the problem
  if (!r.ok || msg || b.response === undefined) { const x = new Error(String(msg || b.message || r.status).slice(0, 200)); x.season = /season/i.test(msg); x.busy = r.status === 429 || /too many requests/i.test(msg); throw x; }
  const lim = +r.headers.get('x-ratelimit-requests-limit'), left = r.headers.get('x-ratelimit-requests-remaining');
  if (lim) await env.DB.prepare("INSERT OR REPLACE INTO kv (k, v, n) VALUES ('quota', ?, ?)").bind(JSON.stringify({ lim, left: left === null ? lim : +left, day: new Date().toISOString().slice(0, 10) }), Date.now()).run();
  if (Array.isArray(b.response)) b.response.pages = b.paging?.total;
  return b.response;
}
const kv = async (db, k) => (await db.prepare('SELECT v FROM kv WHERE k = ?').bind(k).first())?.v || '';
const lock = async (db, k, ms) => (await db.prepare('UPDATE kv SET n = ? WHERE k = ? AND n < ?').bind(Date.now(), k, Date.now() - ms).run()).meta.changes === 1;
// Requests left today. Counts reset at midnight UTC.
const quota = async db => { const q = JSON.parse(await kv(db, 'quota') || '{}'); return q.lim ? { lim: q.lim, left: q.day === new Date().toISOString().slice(0, 10) ? q.left : q.lim } : { lim: 100, left: 100 }; };

export async function syncSchedule(env) {
  const { lim, left } = await quota(env.DB);
  const old = JSON.parse(await kv(env.DB, 'sched') || '[]');
  if (left < 5 || !await lock(env.DB, 'schedlock', lim < 1000 ? 6 * 36e5 : old.length && !old[0].oi ? 12e4 : 36e5)) return;
  let list; const now = Date.now();
  try { list = await get(env, 'fixtures', { team: VILLA, season: season() }); }
  catch (e) { if (e.busy) await env.DB.prepare("UPDATE kv SET n = ? WHERE k = 'schedlock'").bind(now - (lim > 1000 ? 36e5 : 6 * 36e5) + 12e4).run(); throw e; } // try again in two minutes, not an hour
  const all = list.map(f => {
    const st = f.fixture.status.short, h = f.teams.home.id === VILLA, g = h ? [f.goals.home, f.goals.away] : [f.goals.away, f.goals.home];
    return { id: 'as' + f.fixture.id, t: f.fixture.timestamp * 1e3, o: (h ? f.teams.away : f.teams.home).name, oi: (h ? f.teams.away : f.teams.home).id, h: h ? 1 : 0, c: String(f.league.name).replace(/^UEFA /, ''), s: st === 'PEN' ? 'FT' : st, g: [g[0] ?? 0, g[1] ?? 0] };
  }), out = all.filter(f => f.t > now - 30 * DAY && f.t < now + 60 * DAY && !/^(TBD|PST|CANC|ABD|AWD|WO)$/.test(f.s)).sort((a, b) => a.t - b.t);
  const done = JSON.stringify(all.filter(f => /^(FT|AET)$/.test(f.s) && !/friendl/i.test(f.c)).sort((a, b) => a.t - b.t).map(({ s, ...f }) => f));
  await env.DB.batch([env.DB.prepare("UPDATE kv SET v = ? WHERE k = 'sched'").bind(JSON.stringify(out)), env.DB.prepare("UPDATE kv SET v = ? WHERE k = 'done'").bind(done)]);
}

const STATS = [['Ball Possession', 'Possession', 1], ['Total Shots', 'Shots'], ['Shots on Goal', 'On target'], ['expected_goals', 'Expected goals (xG)'], ['Corner Kicks', 'Corners'], ['Fouls', 'Fouls'], ['Offsides', 'Offsides'], ['Yellow Cards', 'Yellow cards'], ['Red Cards', 'Red cards']];
const RIGHT = [2, 29], LEFT = [22, 13]; // Villa's full-backs, used to check which way round a line-up is listed

// Turns their fixture into the shape the page draws. `old` is what was stored last time.
export function shape(f, old, now) {
  const home = f.teams.home.id === VILLA, V = home ? f.teams.home : f.teams.away, O = home ? f.teams.away : f.teams.home, id = 'as' + f.fixture.id;
  if (old?.id !== id) old = null;
  const S = t => (f.statistics || []).find(s => s.team.id === t)?.statistics || [], val = (t, k) => { const v = S(t).find(s => s.type === k)?.value; return v === null || v === undefined ? null : parseFloat(v); };
  const st = STATS.map(([k, l, p]) => ({ l, v: val(V.id, k), o: val(O.id, k), ...(p ? { p: true } : {}) })).filter(s => s.v !== null || s.o !== null).map(s => ({ ...s, v: s.v || 0, o: s.o || 0 })).filter(s => s.l !== 'Red cards' || s.v || s.o);
  const code = f.fixture.status.short, final = /^(FT|AET|PEN|AWD|WO)$/.test(code), brk = /^(HT|BT)$/.test(code), play = /^(1H|2H|ET|P|LIVE|INT|SUSP)$/.test(code), el = f.fixture.status.elapsed || 0, extra = f.fixture.status.extra || 0, half = code === '1H' ? 1 : 2;
  const lu = t => (f.lineups || []).find(l => l.team.id === t) || {}, vl = lu(V.id), start = (vl.startXI || []).map(x => x.player), all = [...start, ...(vl.substitutes || []).map(x => x.player)], num = Object.fromEntries(all.map(p => [p.id, p.number]));
  const at = {}, grid = start.filter(p => /^\d+:\d+$/.test(p.grid || '')).map(p => [p, ...p.grid.split(':').map(Number)]), rows = Math.max(1, ...grid.map(g => g[1]));
  for (const [p, r, c] of grid) { const n = grid.filter(g => g[1] === r).length; at[p.id] = [Math.round((c - .5) / n * 100), r === 1 ? 91 : Math.round(76 - (r - 2) / Math.max(1, rows - 2) * 60)]; }
  const x = ns => Object.keys(at).filter(i => ns.includes(num[i])).map(i => at[i][0]), rx = x(RIGHT)[0], lx = x(LEFT)[0];
  if ((rx !== undefined && rx < 50) || (rx === undefined && lx !== undefined && lx > 50)) for (const i in at) at[i][0] = 100 - at[i][0];
  const on = new Set(start.map(p => p.id)), him = new Set((lu(O.id).startXI || []).map(p => p.player.id)), side = e => e.team.id === V.id ? 'Villa' : O.name, name = p => p?.name || 'a player';
  const ev = [...(f.events || [])].map((e, i) => [e, i]).sort((a, b) => a[0].time.elapsed - b[0].time.elapsed || (a[0].time.extra || 0) - (b[0].time.extra || 0) || a[1] - b[1]).map(([e]) => {
    const d = e.detail || '', mine = e.team.id === V.id; let t = null;
    if (e.type === 'Goal') t = d === 'Own Goal' ? `Own goal by ${name(e.player)}.` : d === 'Missed Penalty' ? `${name(e.player)} misses a penalty for ${side(e)}.` : `${d === 'Penalty' ? 'Penalty scored by ' + name(e.player) + ' for ' + side(e) : 'Goal for ' + side(e) + '! ' + name(e.player) + ' scores'}${e.assist?.name && d !== 'Penalty' ? ', set up by ' + e.assist.name : ''}.`;
    else if (e.type === 'Card') { t = /yellow card/i.test(d) && !/second/i.test(d) ? `Yellow card for ${name(e.player)} (${side(e)}).` : `${/second/i.test(d) ? 'Second yellow, and ' : ''}${name(e.player)} (${side(e)}) is sent off.`; if (mine && !/^yellow/i.test(d)) { on.delete(e.player.id); delete at[e.player.id]; } }
    else if (/^subst/i.test(e.type)) { // whoever is already on the pitch is the one going off
      const p = mine ? on : him, out = p.has(e.assist?.id) && !p.has(e.player?.id) ? e.assist : e.player, inn = out === e.player ? e.assist : e.player;
      p.delete(out?.id); p.add(inn?.id); if (mine && at[out?.id]) { at[inn?.id] = at[out.id]; delete at[out.id]; }
      t = `${name(inn)} replaces ${name(out)} for ${side(e)}.`; }
    else if (/^var$/i.test(e.type)) t = `VAR: ${d}${e.player?.name ? ' (' + e.player.name + ')' : ''}.`;
    return t && { m: e.time.elapsed + (e.time.extra ? '+' + e.time.extra : ''), t };
  }).filter(Boolean);
  const xn = {}; for (const i in at) if (num[i]) xn[num[i]] = at[i];
  // Pressure: shots, shots on target and corners over about the last ten minutes
  const press = t => ['Total Shots', 'Shots on Goal', 'Corner Kicks'].map(k => val(t, k) || 0), hist = (old?.hist || []).filter(h => now - h[0] < 63e4); if (play && S(V.id).length) hist.push([now, press(V.id), press(O.id)]);
  // Momentum: running totals at the end of every three minutes. The page draws the change between them.
  const mo = { ...(old?.mo || {}) }; if (play && S(V.id).length) mo[Math.floor(el / 3)] = [V.id, O.id].map(t => press(t).reduce((a, b) => a + b, 0));
  const pr = { v: 0, o: 0, t: 'Builds up as the match goes on.' };
  if (final) { const a = press(V.id), b = press(O.id); Object.assign(pr, { v: a[0], o: b[0], t: `Total shots over the match: Villa ${a[0]}, ${O.name} ${b[0]}.` }); }
  else if (hist.length > 1) { const a = hist[0], b = hist.at(-1), d = i => b[i].map((n, j) => Math.max(0, n - a[i][j])), v = d(1), o = d(2), say = q => `${q[0]} ${q[0] === 1 ? 'shot' : 'shots'} and ${q[2]} ${q[2] === 1 ? 'corner' : 'corners'}`; Object.assign(pr, { v: v[0] + v[1] + v[2], o: o[0] + o[1] + o[2], t: `Last ${Math.max(1, Math.round((b[0] - a[0]) / 6e4))} min: Villa ${say(v)}, ${O.name} ${say(o)}.` }); }
  // They give whole minutes only, so keep our own seconds going while they agree with the minute
  const run = old?.ca && old.status === 'live' ? old.cs + (now - old.ca) / 1e3 : -1, mins = el + extra, cs = play && old?.half === half && run >= mins * 60 - 60 && run < mins * 60 + 90 ? run : mins * 60;
  const form = l => l.formation ? l.formation : '';
  const pl = [...new Set([...start.map(p => p.number), ...[...on].map(i => num[i]), ...(f.events || []).filter(e => /^subst/i.test(e.type) && e.team.id === V.id).flatMap(e => [num[e.player?.id], num[e.assist?.id]])])].filter(Number.isInteger); // everyone who played
  return { id, pl, mo, feed: true, opp: O.name, home, status: final ? 'ft' : brk ? 'ht' : play ? 'live' : 'pre', ko: f.fixture.timestamp * 1e3, min: String(el), cs: Math.round(cs), ca: now, half, gv: (home ? f.goals.home : f.goals.away) ?? 0, go: (home ? f.goals.away : f.goals.home) ?? 0, t: now,
    info: [f.league?.name, f.fixture.venue?.name].filter(Boolean).join(', ') + '.' + (f.fixture.referee ? ' Referee: ' + f.fixture.referee.split(',')[0] + '.' : ''), form: (form(vl) ? `Villa started ${form(vl)}. ` : '') + 'Substitutes are shown in the position they took over.', ox: (form(lu(O.id)) ? form(lu(O.id)) + ': ' : '') + ((lu(O.id).startXI || []).map(p => p.player.name).join(', ') || 'Not out yet') + '.', xn, ev, st, hist, pr };
}
export async function syncLive(env) {
  const now = Date.now(), sch = JSON.parse(await kv(env.DB, 'sched') || '[]'), m = sch.find(f => now > f.t - 45 * 6e4 && now < f.t + 180 * 6e4);
  if (!m) return;
  const old = JSON.parse(await kv(env.DB, 'live') || '{}'), mine = old.id === m.id, { lim, left } = await quota(env.DB);
  if (left < 3 || (mine && old.status === 'ft' && now - old.ca > 6e5)) return;
  // Every 15 seconds on a paid plan, or slowly enough to last a match on 100 a day
  if (!await lock(env.DB, 'livelock', mine && old.status === 'live' ? (lim > 1000 ? 15e3 : 1e5) : lim > 1000 ? 6e4 : 3e5)) return;
  const f = (await get(env, 'fixtures', { id: m.id.slice(2) }))[0]; if (!f) return;
  const s = shape(f, mine ? old : null, now);
  await env.DB.prepare("UPDATE kv SET v = ?, n = n + 1 WHERE k = 'live'").bind(JSON.stringify(s)).run();
  if (s.status === 'ft' && old.status !== 'ft') await env.DB.prepare("UPDATE kv SET n = 0 WHERE k IN ('schedlock', 'tab39', 'tab2')").run(); // pick up the result and new tables now
}
// Line-up, goals and stats of the last finished match, for the vote and its own page
export async function syncRecap(env) {
  const now = Date.now(), m = JSON.parse(await kv(env.DB, 'done') || '[]').at(-1), rec = JSON.parse(await kv(env.DB, 'recap') || '{}');
  if (!m || now - m.t > 3 * DAY || rec[dayOf(m.t)] || !await lock(env.DB, 'recaplock', 12e4)) return;
  const f = (await get(env, 'fixtures', { id: m.id.slice(2) }))[0], s = f && shape(f, null, now); if (!s?.pl.length) return;
  const st = ['Possession', 'Shots', 'On target', 'Corners'].map(l => s.st.find(x => x.l === l)).map(x => x ? [x.v, x.o] : [0, 0]);
  rec[dayOf(m.t)] = { pl: s.pl, st: s.st.length ? st : null, goals: s.ev.filter(e => /^(Goal for|Penalty scored|Own goal)/.test(e.t)).map(e => [e.m, e.t]), v: f.fixture.venue?.name || '' };
  await env.DB.prepare("UPDATE kv SET v = ? WHERE k = 'recap'").bind(JSON.stringify(Object.fromEntries(Object.entries(rec).sort().slice(-60)))).run();
}
// Runs fn at most once every `ms`, using row `k` as the timer. A refusal is tried again in two minutes.
async function every(env, k, ms, fn) {
  const { lim, left } = await quota(env.DB), gap = lim > 1000 ? ms : Math.max(ms, DAY), now = Date.now();
  if (left < 50 || !await lock(env.DB, k, gap)) return;
  try { const v = await fn(now); if (v) await env.DB.prepare('UPDATE kv SET v = ? WHERE k = ?').bind(JSON.stringify({ t: now, ...v }), k).run(); }
  catch (e) { if (e.busy) await env.DB.prepare('UPDATE kv SET n = ? WHERE k = ?').bind(now - gap + 12e4, k).run(); throw e; }
}
export const syncTable = (env, id) => every(env, 'tab' + id, id === 39 ? 18e5 : 72e5, async () => {
  const r = await get(env, 'standings', { league: id, season: season() });
  const rows = (r[0]?.league?.standings?.[0] || []).map(x => ({ p: x.rank, n: x.team.name, id: x.team.id, ...(x.team.id === VILLA ? { v: 1 } : {}), a: [x.all.played, x.all.win, x.all.draw, x.all.lose], gd: x.goalsDiff, pts: x.points, f: String(x.form || ''), z: String(x.description || '') }));
  return rows.length && { rows };
});

// Premier League player stats. They come in pages, so each run collects one and `statw` keeps what has arrived so far.
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
export function players(rows) {
  const p = {}, names = rows.map(r => [r, ' ' + fold([r.player.name, r.player.firstname, r.player.lastname].join(' ')) + ' ']);
  for (const [slug, , name, short, , , , , , , mins] of SQUAD) {
    const hit = names.filter(([, n]) => n.includes(' ' + fold(short) + ' ')), first = fold(name).split(' ')[0], one = hit.length > 1 ? hit.filter(([, n]) => n.includes(' ' + first + ' ')) : hit;
    if (one.length !== 1) continue;
    const s = one[0][0].statistics.find(x => x.league.id === 39 && x.team.id === VILLA); if (!s) continue;
    const m = s.games.minutes || 0; if (m < mins - 30) continue; // well behind what we already have. A few minutes either way is just different rounding.
    p[slug] = [s.games.appearences || 0, m, s.goals.total || 0, s.goals.assists || 0, s.tackles.total || 0, s.passes.total || 0];
  }
  const all = rows.reduce((a, r) => a + (r.statistics.find(x => x.league.id === 39 && x.team.id === VILLA)?.games.minutes || 0), 0);
  return { p, games: Math.round(all / 990) };
}
export async function syncStats(env) {
  const have = JSON.parse(await kv(env.DB, 'stats') || '{}'), now = Date.now();
  if (have.ver === 2 && now - have.t < 6 * 36e5) return;
  let w = JSON.parse(await kv(env.DB, 'statw') || '{}'); if (!w.t || now - w.t > 36e5) w = { t: now, page: 1, rows: [] };
  if ((await quota(env.DB)).left < 50 || !await lock(env.DB, 'statw', 3e4)) return;
  const r = await get(env, 'players', { team: VILLA, league: 39, season: season(), page: w.page });
  w.rows.push(...r.map(x => ({ player: { name: x.player.name, firstname: x.player.firstname, lastname: x.player.lastname }, statistics: x.statistics.map(s => ({ league: { id: s.league.id }, team: { id: s.team.id }, games: s.games, goals: s.goals, tackles: s.tackles, passes: s.passes })) })));
  if (w.page < (r.pages || 1) && w.page < 8) { w.page++; await env.DB.prepare("UPDATE kv SET v = ? WHERE k = 'statw'").bind(JSON.stringify(w)).run(); return; }
  await env.DB.batch([env.DB.prepare("UPDATE kv SET v = ? WHERE k = 'stats'").bind(JSON.stringify({ ver: 2, t: now, ...players(w.rows) })), env.DB.prepare("UPDATE kv SET v = '' WHERE k = 'statw'")]);
}

// For the match preview: who's missing, and the last meetings
const nextMatch = async env => JSON.parse(await kv(env.DB, 'sched') || '[]').find(f => f.s === 'NS' && f.t > Date.now());
export async function syncNews(env) {
  const m = await nextMatch(env); if (!m?.oi) return;
  const old = JSON.parse(await kv(env.DB, 'news') || '{}'); if (old.id && old.id !== m.id) await env.DB.prepare("UPDATE kv SET n = 0 WHERE k = 'news'").run();
  await every(env, 'news', 3 * 36e5, async () => {
    const seen = new Set(), l = (await get(env, 'injuries', { fixture: m.id.slice(2) })).filter(x => !seen.has(x.player.id) && seen.add(x.player.id));
    return { id: m.id, l: l.map(x => ({ v: x.team.id === VILLA ? 1 : 0, n: x.player.name, d: /question/i.test(x.player.type || '') ? 1 : 0, r: String(x.player.reason || '') })) };
  });
}
export async function syncPast(env) {
  const m = await nextMatch(env); if (!m?.oi) return;
  const old = JSON.parse(await kv(env.DB, 'past') || '{}'); if (old.oi && old.oi !== m.oi) await env.DB.prepare("UPDATE kv SET n = 0 WHERE k = 'past'").run();
  await every(env, 'past', DAY, async () => ({ oi: m.oi, l: (await get(env, 'fixtures/headtohead', { h2h: VILLA + '-' + m.oi, last: 12 })).filter(f => /^(FT|AET|PEN)$/.test(f.fixture.status.short) && !/friendl/i.test(f.league.name)).sort((a, b) => b.fixture.timestamp - a.fixture.timestamp).slice(0, 6).map(f => { const h = f.teams.home.id === VILLA; return { t: f.fixture.timestamp * 1e3, c: f.league.name, h: h ? 1 : 0, g: h ? [f.goals.home, f.goals.away] : [f.goals.away, f.goals.home] }; }) }));
}
// The live match always goes first. The rest take turns, stopping in time for Cloudflare's 30-second limit, and one failing never stops the others.
export async function syncAll(env) {
  const log = e => console.error('feed', e?.message), t = Date.now();
  await Promise.all([syncLive(env).catch(log), (async () => {
    for (const f of [syncSchedule, syncRecap, e => syncTable(e, 39), syncStats, syncNews, syncPast, e => syncTable(e, 2)]) { if (Date.now() - t > 12e3) return; await f(env).catch(log); }
  })()]);
}
export async function check(env) {
  if (!env.APISPORTS_KEY) return 'No key is set yet. Add APISPORTS_KEY in Cloudflare as a secret.';
  const test = async (id, pre) => {
    if (!id) return pre + ' There was no finished match to test with.';
    const s = shape((await get(env, 'fixtures', { id }))[0], null, Date.now());
    return `${pre} Test match: Villa ${s.gv}–${s.go} ${s.opp}, with ${s.ev.length} events, ${s.st.length} stats and ${Object.keys(s.xn).length} Villa players placed on the pitch.`;
  };
  try {
    await env.DB.prepare("UPDATE kv SET n = 0 WHERE k = 'schedlock'").run();
    try { await syncSchedule(env); const l = JSON.parse(await kv(env.DB, 'sched') || '[]'); return await test(l.filter(f => f.s === 'FT').at(-1)?.id.slice(2), `Ready for live matches. ${l.length} Villa matches loaded.`); }
    catch (e) { if (!e.season) throw e; return await test((await get(env, 'fixtures', { team: VILLA, season: 2024 })).filter(f => f.fixture.status.short === 'FT').at(-1)?.fixture.id, 'Your key works, but your plan doesn\'t include this season. You need a paid plan for live matches.'); }
  } catch (e) { return e.busy ? 'API-Sports was too busy to answer after four tries. Your key and plan are fine. Wait a minute, then check again.' : 'API-Sports said no: ' + e.message; }
}
