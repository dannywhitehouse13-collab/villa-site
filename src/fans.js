// The prediction league and the player of the match vote.
import { FIX, MATCHES } from '../public/data.js';
const DAY = 864e5, VOTE = 3 * DAY, H36 = 36 * 36e5;
const uk = (t, o) => new Date(t).toLocaleString('en-GB', { timeZone: 'Europe/London', ...o });
// Villa never play twice in a day, so the UK date names a match whichever source it came from.
export const dayOf = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const like = (a, b) => { a = a.toLowerCase(); b = b.toLowerCase(); return a.includes(b) || b.includes(a); };
const J = (kv, k, d) => { try { return JSON.parse(kv[k]?.v || '') || d; } catch { return d; } };

// Everything known about a match someone wants to predict. `k` is the kick-off.
export function matchOf(id, kv, now) {
  const sched = J(kv, 'sched', []), f = FIX.find(x => x[0] === id), s = f ? sched.find(x => x.h === f[3] && Math.abs(x.t - new Date(f[1])) < H36) : sched.find(x => x.id === id);
  if (!f && !s) return null;
  let k = f ? +new Date(f[1]) : s.t;
  if (f && s && uk(s.t, { hour: '2-digit', minute: '2-digit' }) !== '15:00') k = s.t; // the feed shows 15:00 until it catches up with TV moves
  const L = J(kv, 'live', {}), started = (s && !/^(NS|TBD|PST)$/.test(s.s)) || (L.ko && L.status !== 'pre' && dayOf(L.ko) === dayOf(k));
  return { k, o: f ? f[2] : s.o, h: f ? f[3] : s.h, c: f ? f[4] : s.c, open: !started && k > now };
}

// Finished matches this season, from the feed and from data.js
export function results(kv) {
  const out = J(kv, 'done', []).map(d => ({ ...d }));
  for (const m of MATCHES) if (!out.some(d => dayOf(d.t) === m.date)) out.push({ t: +new Date(m.date + 'T15:00Z'), o: m.o, h: m.h, c: m.c, g: m.s.split('–').map(Number) });
  return out.sort((a, b) => a.t - b.t);
}
const outcome = (a, b) => Math.sign(a - b);
export const points = (p, r) => { const [h, a] = r.h ? r.g : [r.g[1], r.g[0]]; return p.h === h && p.a === a ? 3 : outcome(p.h, p.a) === outcome(h, a) ? 1 : 0; };
// A postponed match keeps its predictions: same opponent, ground and competition within two months.
export const resultFor = (p, res) => res.find(r => r.h === p.hm && Math.abs(r.t - p.k) < H36) || res.find(r => r.h === p.hm && r.c === p.c && like(r.o, p.o || '') && r.t > p.k && r.t - p.k < 60 * DAY);
export function table(preds, res) {
  const by = new Map();
  for (const p of preds) {
    const r = resultFor(p, res); if (!r) continue;
    const e = by.get(p.u) || { u: p.u, name: p.name, pts: 0, ex: 0, n: 0 }, s = points(p, r);
    e.pts += s; e.n++; if (s === 3) e.ex++; by.set(p.u, e);
  }
  const l = [...by.values()].sort((a, b) => b.pts - a.pts || b.ex - a.ex || a.n - b.n || a.name.localeCompare(b.name));
  l.forEach((e, i) => { const q = l[i - 1]; e.pos = q && q.pts === e.pts && q.ex === e.ex ? q.pos : i + 1; });
  return l;
}

// Who can be voted for, and until when
export function poll(kv, now) {
  const m = results(kv).at(-1); if (!m) return null;
  const key = dayOf(m.t), men = J(kv, 'recap', {})[key]?.pl || MATCHES.find(x => x.date === key)?.men;
  return men?.length ? { key, o: m.o, h: m.h, g: m.g, men, ends: m.t + VOTE, open: now < m.t + VOTE } : null;
}

let memo = { k: '' };
export async function extra(db, kv, me, now) {
  const res = results(kv), k = kv.rev.n + '|' + JSON.stringify(res), out = { tables: { pl: J(kv, 'tab39', null), cl: J(kv, 'tab2', null) }, recap: J(kv, 'recap', {}), stats: J(kv, 'stats', null) };
  const nx = J(kv, 'sched', []).find(f => f.s === 'NS' && f.t > now), news = J(kv, 'news', {}), past = J(kv, 'past', {});
  if (nx) out.next = { t: nx.t, oi: nx.oi, h: nx.h, news: news.id === nx.id ? { t: news.t, l: news.l } : null, past: past.oi && past.oi === nx.oi ? past.l : null };
  if (memo.k !== k || memo.db !== db) {
    const [p, v] = await db.batch([
      db.prepare("SELECT d.u, d.data, COALESCE(a.name, 'Site owner') name FROM docs d LEFT JOIN accounts a ON a.u = d.u WHERE d.col = 'predictions' AND d.st = 1"),
      db.prepare("SELECT json_extract(data, '$.m') m, json_extract(data, '$.n') n, COUNT(*) c FROM docs WHERE col = 'votes' GROUP BY 1, 2")]);
    const votes = {}; for (const r of v.results) (votes[r.m] ??= {})[r.n] = r.c;
    memo = { k, db, votes, league: table(p.results.map(r => ({ ...JSON.parse(r.data), u: r.u, name: r.name })), res) };
  }
  out.run = res.filter(r => r.c === 'Premier League').slice(-20).map(r => ({ t: r.t, o: r.o, g: r.g }));
  out.league = memo.league.slice(0, 50).map(({ u, ...e }) => ({ ...e, ...(u === me.u ? { me: 1 } : {}) }));
  const mine = memo.league.find(e => e.u === me.u); if (mine) out.mine = { pos: mine.pos, pts: mine.pts, ex: mine.ex, n: mine.n };
  out.players = memo.league.length;
  if (me.u) {
    out.preds = (await db.prepare("SELECT data, st FROM docs WHERE col = 'predictions' AND u = ? ORDER BY t DESC LIMIT 60").bind(me.u).all()).results.map(r => { const p = JSON.parse(r.data), x = resultFor(p, res); return { m: p.m, o: p.o, hm: p.hm, k: p.k, h: p.h, a: p.a, ...(r.st ? {} : { wait: 1 }), ...(x ? { r: x.h ? x.g : [x.g[1], x.g[0]], pts: points(p, x) } : {}) }; });
  }
  const q = poll(kv, now), sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
  out.votes = Object.fromEntries(Object.entries(memo.votes).filter(([m]) => m !== q?.key || !q.open));
  if (q) {
    const my = me.u ? (await db.prepare('SELECT data FROM docs WHERE path = ?').bind(`votes/${q.key}_${me.u}`).first())?.data : null, mineN = my ? JSON.parse(my).n : null;
    out.poll = { ...q, total: sum(memo.votes[q.key]), mine: mineN, n: mineN || !q.open ? memo.votes[q.key] || {} : null }; // the running score stays hidden until you've voted
  }
  return out;
}
