// Sportmonks: fixtures, results and the live match. Only one viewer's request triggers a fetch at a time.
const BASE = 'https://api.sportmonks.com/v3/football/', DAY = 864e5;
const isVilla = p => /aston villa/i.test(p?.name || '') && !/women|u21|u18/i.test(p.name);
async function get(env, path, q = {}) {
  const r = await fetch(BASE + path + '?' + new URLSearchParams(q), { headers: { Authorization: env.SPORTMONKS_TOKEN, accept: 'application/json' } });
  const b = await r.json().catch(() => ({}));
  if (!r.ok || b.data === undefined) throw new Error(`${r.status} ${String(b.message || 'no data').slice(0, 200)}`);
  return b.data;
}
const lock = async (db, k, ms) => (await db.prepare('UPDATE kv SET n = ? WHERE k = ? AND n < ?').bind(Date.now(), k, Date.now() - ms).run()).meta.changes === 1;
const goals = (f, id) => (f.scores || []).find(s => s.description === 'CURRENT' && s.participant_id === id)?.score?.goals ?? 0;
async function teamId(env) {
  const row = await env.DB.prepare("SELECT v FROM kv WHERE k = 'team'").first(); if (row) return row.v;
  const t = (await get(env, 'teams/search/Aston%20Villa')).find(x => /^aston villa( fc)?$/i.test(x.name) && x.gender !== 'female');
  if (!t) throw new Error('Aston Villa not found on this plan');
  await env.DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('team', ?)").bind(String(t.id)).run(); return String(t.id);
}
export async function syncSchedule(env) {
  if (!await lock(env.DB, 'schedlock', 36e5)) return;
  const d = n => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
  const list = await get(env, `fixtures/between/${d(-30)}/${d(60)}/${await teamId(env)}`, { include: 'participants;scores;league;state', per_page: 50 });
  const out = list.map(f => { const v = f.participants.find(isVilla), o = f.participants.find(p => p !== v); return v && o && { id: 'sm' + f.id, t: f.starting_at_timestamp * 1e3, o: o.name, h: v.meta?.location === 'home' ? 1 : 0, c: f.league?.name || '', s: f.state?.state || '', g: [goals(f, v.id), goals(f, o.id)] }; }).filter(Boolean).sort((a, b) => a.t - b.t);
  await env.DB.prepare("UPDATE kv SET v = ? WHERE k = 'sched'").bind(JSON.stringify(out)).run();
}
const STATS = [['BALL_POSSESSION', 'Possession', 1], ['SHOTS_TOTAL', 'Shots'], ['SHOTS_ON_TARGET', 'On target'], ['DANGEROUS_ATTACKS', 'Dangerous attacks'], ['CORNERS', 'Corners'], ['FOULS', 'Fouls'], ['OFFSIDES', 'Offsides'], ['YELLOWCARDS', 'Yellow cards']];
const INC = 'participants;scores;state;periods;events.type;statistics.type;lineups;formations;venue;league';

// Turns a Sportmonks fixture into the shape the page draws. `old` is what was stored last time.
export function shape(f, old, now) {
  const v = f.participants.find(isVilla), o = f.participants.find(p => p !== v), home = v.meta?.location === 'home';
  if (old?.id !== 'sm' + f.id) old = null;
  const stat = (code, id) => { const s = (f.statistics || []).find(s => s.type?.developer_name === code && s.participant_id === id); return s ? +s.data?.value || 0 : null; };
  const st = STATS.map(([c, l, p]) => ({ l, v: stat(c, v.id), o: stat(c, o.id), ...(p ? { p: true } : {}) })).filter(s => s.v !== null || s.o !== null).map(s => ({ ...s, v: s.v || 0, o: s.o || 0 }));
  const code = f.state?.state || '', final = /^(FT|AET|FT_PEN|AWARDED|WO)$/.test(code), brk = /^(HT|BREAK|EXTRA_TIME_BREAK)$/.test(code), play = /^INPLAY|^PEN_BREAK/.test(code);
  const per = (f.periods || []).find(p => p.ticking) || [...(f.periods || [])].sort((a, b) => b.sort_order - a.sort_order)[0], half = per?.type_id === 1 ? 1 : per ? 2 : 1;
  const side = e => e.participant_id === v.id ? 'Villa' : o.name, off = new Set(), on = [];
  const ev = [...(f.events || [])].sort((a, b) => a.minute - b.minute || (a.extra_minute || 0) - (b.extra_minute || 0) || a.sort_order - b.sort_order).map(e => {
    const n = e.type?.developer_name || '', p = e.player_name || 'a player', q = e.related_player_name, res = e.result ? ' ' + e.result + '.' : '';
    const t = n === 'GOAL' ? `Goal for ${side(e)}! ${p} scores${q ? ', set up by ' + q : ''}.${res}` : n === 'OWNGOAL' ? `Own goal by ${p}.${res}` : n === 'PENALTY' ? `Penalty scored by ${p} for ${side(e)}.${res}` : n === 'MISSED_PENALTY' ? `${p} misses a penalty for ${side(e)}.`
      : n === 'SUBSTITUTION' ? `${p} replaces ${q || 'a team-mate'} for ${side(e)}.` : n === 'YELLOWCARD' ? `Yellow card for ${p} (${side(e)}).` : n === 'YELLOWREDCARD' ? `Second yellow, and ${p} (${side(e)}) is sent off.` : n === 'REDCARD' ? `Red card for ${p} (${side(e)}).` : /^VAR/.test(n) ? `VAR check${e.info ? ': ' + e.info : ''}.` : null;
    if (e.participant_id === v.id) { if (n === 'SUBSTITUTION') { off.add(e.related_player_id); on.push([e.player_id, e.related_player_id]); } if (/REDCARD/.test(n) && !e.rescinded) off.add(e.player_id); }
    return t && { m: e.minute + (e.extra_minute ? '+' + e.extra_minute : ''), t };
  }).filter(Boolean);
  // Where Villa's players line up: rows run from the goalkeeper, columns from the right
  const start = (f.lineups || []).filter(p => p.team_id === v.id && p.type_id === 11 && p.formation_field), rows = Math.max(1, ...start.map(p => +p.formation_field.split(':')[0])), at = {};
  for (const p of start) { const [r, c] = p.formation_field.split(':').map(Number), n = start.filter(q => +q.formation_field.split(':')[0] === r).length; at[p.player_id] = [Math.round(100 - (c - .5) / n * 100), r === 1 ? 91 : Math.round(76 - (r - 2) / Math.max(1, rows - 2) * 60)]; }
  for (const [a, b] of on) if (at[b]) at[a] = at[b];
  const num = Object.fromEntries((f.lineups || []).filter(p => p.team_id === v.id).map(p => [p.player_id, p.jersey_number])), xn = {};
  for (const [id, xy] of Object.entries(at)) if (!off.has(+id) && num[id]) xn[num[id]] = xy;
  // Pressure: change in dangerous attacks over roughly the last five minutes
  const da = [stat('DANGEROUS_ATTACKS', v.id), stat('DANGEROUS_ATTACKS', o.id)], hist = [...(old?.hist || []).filter(h => now - h[0] < 36e4)];
  if (da[0] !== null && play) hist.push([now, da[0] || 0, da[1] || 0]);
  const pr = hist.length > 1 ? { v: hist.at(-1)[1] - hist[0][1], o: hist.at(-1)[2] - hist[0][2] } : { v: 0, o: 0 };
  const mins = hist.length > 1 ? Math.max(1, Math.round((now - hist[0][0]) / 6e4)) : 0; pr.t = mins ? `Dangerous attacks in the last ${mins} min: Villa ${pr.v}, ${o.name} ${pr.o}.` : 'Builds up as the match goes on.';
  const fm = id => (f.formations || []).find(x => x.participant_id === id)?.formation, ox = (f.lineups || []).filter(p => p.team_id === o.id && p.type_id === 11).sort((a, b) => a.formation_position - b.formation_position).map(p => p.player_name).join(', ');
  const cur = { id: 'sm' + f.id, feed: true, opp: o.name, home, status: final ? 'ft' : brk ? 'ht' : play ? 'live' : 'pre', ko: f.starting_at_timestamp * 1e3, min: String(per?.minutes ?? 0), cs: (per?.minutes || 0) * 60 + (per?.seconds || 0), ca: now, half, gv: goals(f, v.id), go: goals(f, o.id), t: now, info: [f.league?.name, f.venue?.name].filter(Boolean).join(', ') + '.', form: (fm(v.id) ? `Villa started ${fm(v.id)}. ` : '') + 'Substitutes are shown in the position they took over.', ox: (fm(o.id) ? fm(o.id) + ': ' : '') + (ox ? ox + '.' : 'Not out yet.'), xn, ev, st, hist, pr, flip: old?.flip ?? false, vote: old?.vote || 0, sure: old?.sure || false, lastBall: old?.lastBall || 0 };
  // The ball feed doesn't say who has it or which way teams kick, so work out ends from which side's
  // dangerous attacks go up while the ball is deep in one end. The owner can correct it.
  const bc = [...(f.ballcoordinates || [])].sort((a, b) => a.id - b.id), fresh = bc.filter(b => b.id > cur.lastBall), last = bc.at(-1); let ball = null;
  if (last && play) {
    const h0 = (old?.hist || []).at(-1), dv = h0 ? da[0] - h0[1] : 0, dO = h0 ? da[1] - h0[2] : 0;
    if (!cur.sure && fresh.length && (dv > 0) !== (dO > 0)) { const xs = fresh.map(b => +b.x), far = xs.reduce((a, b) => Math.abs(b - .5) > Math.abs(a - .5) ? b : a, .5); if (Math.abs(far - .5) > .22) { const up = (far > .5) === (dv > 0), first = half === 1 ? up : !up; cur.vote += first ? 1 : -1; cur.flip = cur.vote < 0; } }
    const known = cur.sure || Math.abs(cur.vote) >= 3, up = cur.flip === (half === 2); // up: Villa attack towards x = 1
    const pt = b => up ? [Math.round(+b.y * 100), Math.round((1 - +b.x) * 100)] : [Math.round((1 - +b.y) * 100), Math.round(+b.x * 100)];
    ball = { m: cur.id, feed: true, known, id: last.id, tr: bc.slice(-6).map(pt), x: pt(last)[0], y: pt(last)[1], da: dv > 0 && !(dO > 0) ? 'v' : dO > 0 && !(dv > 0) ? 'o' : '', t: last.id === cur.lastBall ? (old?.ballT || now) : now };
    cur.lastBall = last.id; cur.ballT = ball.t;
  }
  return { cur, ball };
}
const fixture = async (env, id) => {
  try { return [await get(env, 'fixtures/' + id, { include: INC + ';ballCoordinates' }), true]; }
  catch (e) { if (!/^40[03]|^422/.test(e.message)) throw e; return [await get(env, 'fixtures/' + id, { include: INC }), false]; }
};
export async function syncLive(env) {
  const now = Date.now(), sch = JSON.parse((await env.DB.prepare("SELECT v FROM kv WHERE k = 'sched'").first()).v), m = sch.find(f => now > f.t - 45 * 6e4 && now < f.t + 180 * 6e4);
  if (!m) return;
  const old = JSON.parse((await env.DB.prepare("SELECT v FROM kv WHERE k = 'live'").first()).v), mine = old.id === m.id;
  if (mine && old.status === 'ft' && now - old.t > 6e5) return;
  if (!await lock(env.DB, 'livelock', mine && (old.status === 'live') ? 6000 : 45000)) return;
  const { cur, ball } = shape((await fixture(env, m.id.slice(2)))[0], mine ? old : null, now);
  await env.DB.batch([env.DB.prepare("UPDATE kv SET v = ?, n = n + 1 WHERE k = 'live'").bind(JSON.stringify(cur)), ...(ball ? [env.DB.prepare("UPDATE kv SET v = ?, n = n + 1 WHERE k = 'ball'").bind(JSON.stringify(ball))] : [])]);
}
export async function check(env) {
  if (!env.SPORTMONKS_TOKEN) return 'No Sportmonks key is set yet. Add SPORTMONKS_TOKEN in Cloudflare.';
  try {
    await env.DB.prepare("UPDATE kv SET n = 0 WHERE k = 'schedlock'").run(); await syncSchedule(env);
    const s = JSON.parse((await env.DB.prepare("SELECT v FROM kv WHERE k = 'sched'").first()).v), done = s.filter(f => /^FT/.test(f.s)).at(-1);
    if (!s.length) return 'The key works, but no Villa matches came back. Check that the Premier League is one of your chosen leagues.';
    if (!done) return `The key works and found ${s.length} Villa matches. There's no finished match to test the ball with yet.`;
    const [f, ok] = await fixture(env, done.id.slice(2));
    return `The key works and found ${s.length} Villa matches. Ball position: ${!ok ? 'not included in your plan.' : f.ballcoordinates?.length ? 'yes, ' + f.ballcoordinates.length + ' positions for the match against ' + done.o + '.' : 'allowed, but there was none for the match against ' + done.o + '.'}`;
  } catch (e) { return 'Sportmonks said no: ' + e.message; }
}
