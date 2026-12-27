// Moderation: what the site owner can do, and the rules the server applies to every post.
// Removed posts are hidden (st = 3) for 30 days so a wrong decision can be undone, then deleted.
export const DAY = 864e5, KEEP = 30 * DAY, LOGKEEP = 365 * DAY;
export const WHY = ['Abuse or hate', 'Threat or danger', 'Sexual content', 'Spam or scam', 'Private details', 'Something else'];
// The owner adds their own on the moderation page. They live in the database, not here, because this code is public.
const DEF = { words: ['kys', 'kill yourself', 'onlyfans', 'telegram', 'free stream', 'tickets for sale', 'crypto'], hold: false, pause: false, nojoin: false, slow: 0, notice: '', pin: '' };
const J = (v, d) => { try { return { ...d, ...JSON.parse(v || '{}') }; } catch { return d; } };
export const rules = kv => J(kv.mod?.v, DEF);
export const profile = v => J(v, { name: 'Site owner', bio: '' });

const norm = s => s.normalize('NFKD').replace(/[\u0300-\u036f\u200b-\u200d]/g, '').toLowerCase().replace(/[013457@$]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' })[c]);
const flat = s => ' ' + norm(s).replace(/[^a-z]+/g, ' ').trim() + ' ';
// Whole words only, so harmless words that contain a blocked one still go through. Spaced-out l e t t e r s are joined up first.
export function hit(words, text) { const a = flat(text), b = a.replace(/(?<= [a-z]) (?=[a-z] )/g, ''); return words.find(w => { const k = flat(w); return k.trim() && (a.includes(k) || b.includes(k)); }) || ''; }
export const inName = (words, name) => { const n = norm(name).replace(/[^a-z]/g, ''); return words.some(w => { const k = norm(w).replace(/[^a-z]/g, ''); return k.length > 2 && n.includes(k); }); };

export const TABLES = [
  'CREATE TABLE IF NOT EXISTS mutes (u TEXT PRIMARY KEY, until INTEGER)',
  'CREATE TABLE IF NOT EXISTS notices (id TEXT PRIMARY KEY, u TEXT, t INTEGER, kind TEXT, text TEXT, seen INTEGER DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS modlog (id TEXT PRIMARY KEY, t INTEGER, act TEXT, u TEXT, name TEXT, path TEXT, why TEXT, text TEXT)',
  'CREATE TABLE IF NOT EXISTS rwhy (path TEXT, who TEXT, r TEXT, PRIMARY KEY (path, who))',
  "INSERT OR IGNORE INTO kv (k, v, n) VALUES ('mod', '{}', 0), ('owner', '{}', 0)"
];
export const tidy = now => [`DELETE FROM docs WHERE st = 3 AND json_extract(data, '$.rt') < ${now - KEEP}`, `DELETE FROM modlog WHERE t < ${now - LOGKEEP}`, `DELETE FROM notices WHERE t < ${now - LOGKEEP}`];

const HOURS = { 1: '1 hour', 24: '1 day', 168: '7 days', 720: '30 days' };
const PATH = /^(posts|replies|chat|pics|predictions)\/[\w-]+$/;
const words = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : '';
const BACK = "json_remove(data, '$.was', '$.rt', '$.rm', '$.held')";

export async function act(db, b, { Bad, rnd, bump, kv }) {
  const now = Date.now(), p = s => db.prepare(s), path = String(b.path || ''), why = WHY.includes(b.why) ? b.why : '', say = words(b.say, 300), ok = { ok: true };
  const save = async o => { await p("UPDATE kv SET v = ? WHERE k = 'mod'").bind(JSON.stringify({ ...rules(await kv(db)), ...o })).run(); await bump(db); return ok; };
  if (b.do === 'msgdone') { await p('DELETE FROM msgs WHERE id = ?').bind(String(b.id || '')).run(); return ok; }
  if (b.do === 'settings') {
    const o = {}; for (const k of ['hold', 'pause', 'nojoin']) if (typeof b[k] === 'boolean') o[k] = b[k];
    if ([0, 30, 60, 300].includes(b.slow)) o.slow = b.slow; if (typeof b.notice === 'string') o.notice = words(b.notice, 200);
    if (Array.isArray(b.words)) o.words = [...new Set(b.words.map(w => words(w, 40).toLowerCase()).filter(w => flat(w).trim()))].slice(0, 300);
    return save(o);
  }
  if (b.do === 'profile') {
    const name = words(b.name, 40), low = name.toLowerCase(), bio = words(b.bio, 160);
    if (!/^[A-Za-z0-9_-]{3,20}$/.test(name)) throw new Bad('Names are 3 to 20 letters, numbers, dashes or underscores, with no spaces.');
    if (/official|astonvilla|avfc/.test(low.replace(/[_-]/g, ''))) throw new Bad('That could look like the club. Try another name.');
    if (await p('SELECT 1 x FROM accounts WHERE lname = ?').bind(low).first()) throw new Bad('A fan already has that name. Try another.', 409);
    await db.batch([p("UPDATE kv SET v = ? WHERE k = 'owner'").bind(JSON.stringify({ name, bio })), p("UPDATE docs SET data = json_set(data, '$.by', ?) WHERE u = 'owner' AND json_extract(data, '$.by') IS NOT NULL").bind(name)]);
    await bump(db); return ok;
  }
  if (path && !PATH.test(path)) throw new Bad('That address isn\'t valid.');
  const doc = path ? await p('SELECT u, st, data FROM docs WHERE path = ?').bind(path).first() : null;
  if (path && !doc) throw new Bad('That post has gone.', 404);
  const u = doc ? doc.u : String(b.u || ''), d = doc ? JSON.parse(doc.data) : {}, text = words(d.body || d.cap || d.url || '', 300);
  if (b.do === 'pin') { if (!path.startsWith('posts/') || doc.st !== 1) throw new Bad('Only posts that are showing can be pinned.'); const id = path.slice(6); return save({ pin: rules(await kv(db)).pin === id ? '' : id }); }
  if (b.do === 'lock') { if (!path.startsWith('posts/')) throw new Bad('That isn\'t supported.'); await p(d.lock ? "UPDATE docs SET data = json_remove(data, '$.lock') WHERE path = ?" : "UPDATE docs SET data = json_set(data, '$.lock', 1) WHERE path = ?").bind(path).run(); await bump(db); return ok; }
  const fan = u === 'owner' ? null : await p('SELECT name FROM accounts WHERE u = ?').bind(u).first(), name = fan?.name || d.by || '';
  const log = (a, x = {}) => p('INSERT INTO modlog (id, t, act, u, name, path, why, text) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(rnd(8), now, a, u, name, path, why, x.text ?? text);
  const tell = (kind, t) => p('INSERT INTO notices (id, u, t, kind, text) VALUES (?, ?, ?, ?, ?)').bind(rnd(8), u, now, kind, t + (why ? ` Reason: ${why.toLowerCase()}.` : '') + (say ? '\n\n' + say : ''));
  const noRep = p('DELETE FROM reports WHERE path = ?').bind(path), noWhy = p('DELETE FROM rwhy WHERE path = ?').bind(path), quote = text ? ` “${text.length > 80 ? text.slice(0, 80) + '…' : text}”` : '';
  const go = async l => { await db.batch(l); await bump(db); return ok; };
  if (b.do === 'approve') {
    // Approving a prediction only clears the name for the leaderboard (ok = 2). Posts still need their own approval.
    if (path.startsWith('predictions/')) return go([p('INSERT INTO users (u, ok) VALUES (?, 2) ON CONFLICT(u) DO UPDATE SET ok = CASE WHEN ok = 1 THEN 1 ELSE 2 END').bind(u), p("UPDATE docs SET st = 1 WHERE col = 'predictions' AND u = ? AND st = 0").bind(u)]);
    if (!doc || doc.st === 3) throw new Bad('Restore that post instead.');
    return go([p('INSERT INTO users (u, ok) VALUES (?, 1) ON CONFLICT(u) DO UPDATE SET ok = 1').bind(u), p("UPDATE docs SET st = 1, data = json_remove(data, '$.held') WHERE path = ?").bind(path), p("UPDATE docs SET st = 1 WHERE u = ? AND st = 0 AND json_extract(data, '$.held') IS NULL").bind(u), noRep, noWhy, log(doc.st === 1 ? 'Kept' : 'Approved')]);
  }
  if (b.do === 'remove') {
    if (!doc || path.startsWith('predictions/')) throw new Bad('That isn\'t supported.'); if (doc.st === 3) return ok;
    return go([p("UPDATE docs SET st = 3, data = json_set(data, '$.was', ?, '$.rt', ?) WHERE path = ?").bind(doc.st, now, path), noRep, noWhy, log('Removed'), ...(u !== 'owner' ? [tell('removed', `Your post was removed.${quote}`)] : [])]);
  }
  if (b.do === 'restore') { if (doc?.st !== 3) throw new Bad('That post isn\'t removed.'); return go([p(`UPDATE docs SET st = 1, data = ${BACK} WHERE path = ?`).bind(path), log('Restored'), ...(u !== 'owner' ? [tell('info', `Your post is back up.${quote}`)] : [])]); }
  if (b.do === 'purge') {
    if (!doc) throw new Bad('That post has gone.', 404); const id = path.split('/')[1];
    return go([p('DELETE FROM docs WHERE path = ?').bind(path), p("DELETE FROM docs WHERE col IN ('replies', 'ups', 'reposts') AND json_extract(data, '$.p') = ?").bind(id), noRep, noWhy, p("UPDATE modlog SET text = '' WHERE path = ?").bind(path), p("DELETE FROM notices WHERE u = ? AND kind = 'removed' AND seen = 1").bind(u), log('Deleted for good', { text: '' })]);
  }
  // from here on it's about a fan, not a post
  if (u === 'owner') throw new Bad('You can\'t do that to the site owner.');
  if (!fan) throw new Bad('That account has gone.', 404);
  if (b.do === 'warn') { if (!why && !say) throw new Bad('Choose a reason or write a message.'); await db.batch([tell('warn', 'This is a warning from the site owner.' + (doc ? ` It's about your post:${quote}` : '')), log('Warned')]); return ok; }
  if (b.do === 'timeout') { const h = HOURS[b.hours]; if (!h) throw new Bad('Choose how long.'); return go([p('INSERT INTO mutes (u, until) VALUES (?, ?) ON CONFLICT(u) DO UPDATE SET until = excluded.until').bind(u, now + b.hours * 36e5), log(`Timed out for ${h}`), tell('timeout', `You can't post for ${h}.`)]); }
  if (b.do === 'untimeout') return go([p('DELETE FROM mutes WHERE u = ?').bind(u), log('Time out ended')]);
  if (b.do === 'trust' || b.do === 'untrust') { const t = b.do === 'trust' ? 1 : 0; return go([p('INSERT INTO users (u, ok) VALUES (?, ?) ON CONFLICT(u) DO UPDATE SET ok = excluded.ok').bind(u, t), log(t ? 'Can post without approval' : 'Needs approval again')]); }
  const hide = rm => p("UPDATE docs SET data = json_set(data, '$.was', st, '$.rt', ?, '$.rm', ?), st = 3 WHERE u = ? AND st < 3 AND col IN ('posts', 'replies', 'chat', 'pics', 'predictions')").bind(now, rm, u);
  const reps = t => p(`DELETE FROM ${t} WHERE path IN (SELECT path FROM docs WHERE u = ?)`).bind(u);
  if (b.do === 'clear') return go([reps('reports'), reps('rwhy'), p("UPDATE docs SET data = json_set(data, '$.was', st, '$.rt', ?), st = 3 WHERE u = ? AND st < 3 AND col IN ('posts', 'replies', 'chat', 'pics')").bind(now, u), log('All posts removed'), tell('removed', 'All of your posts were removed.')]);
  if (b.do === 'ban') return go([
    p('INSERT INTO users (u, ban) VALUES (?, 1) ON CONFLICT(u) DO UPDATE SET ban = 1, ok = 0').bind(u), p('DELETE FROM sessions WHERE u = ?').bind(u), p('DELETE FROM mutes WHERE u = ?').bind(u), reps('reports'), reps('rwhy'), hide('ban'),
    p("DELETE FROM docs WHERE u = ? AND col IN ('ups', 'reposts', 'votes', 'follows')").bind(u), p("DELETE FROM docs WHERE col = 'follows' AND path LIKE ? ESCAPE '\\'").bind(`follows/${u}\\_%`), log('Banned')]);
  if (b.do === 'unban') return go([p('UPDATE users SET ban = 0 WHERE u = ?').bind(u), p(`UPDATE docs SET st = CASE json_extract(data, '$.was') WHEN 0 THEN 0 ELSE 1 END, data = json_remove(data, '$.was', '$.rt', '$.rm') WHERE u = ? AND st = 3 AND json_extract(data, '$.rm') = 'ban'`).bind(u), log('Ban lifted'), tell('info', 'Your account is open again.')]);
  throw new Bad('That isn\'t supported.');
}

export async function board(db, kv, q) {
  const now = Date.now(), like = '%' + String(q || '').slice(0, 20).toLowerCase().replace(/[\\%_]/g, '\\$&') + '%', n = (col, st) => `(SELECT COUNT(*) FROM docs d WHERE d.u = a.u AND d.col IN (${col}) AND d.st ${st})`;
  const [fans, removed, log, s] = await db.batch([
    db.prepare(`SELECT a.u, a.name, a.t, COALESCE(x.ok, 0) ok, COALESCE(x.ban, 0) ban, m.until, ${n("'posts', 'replies', 'chat'", '= 1')} posts, ${n("'posts', 'replies', 'chat', 'pics'", '= 3')} gone, (SELECT COUNT(*) FROM notices w WHERE w.u = a.u AND w.kind = 'warn') warns FROM accounts a LEFT JOIN users x ON x.u = a.u LEFT JOIN mutes m ON m.u = a.u AND m.until > ? WHERE a.lname LIKE ? ESCAPE '\\' ORDER BY a.t DESC LIMIT 100`).bind(now, like),
    db.prepare("SELECT path, u, t, data FROM docs WHERE st = 3 AND col IN ('posts', 'replies', 'chat', 'pics') ORDER BY json_extract(data, '$.rt') DESC LIMIT 100"),
    db.prepare('SELECT t, act, name, why, text FROM modlog ORDER BY t DESC LIMIT 100'),
    db.prepare(`SELECT (SELECT COUNT(*) FROM accounts) fans, (SELECT COUNT(*) FROM accounts WHERE t > ${now - 7 * DAY}) joined, (SELECT COUNT(*) FROM docs WHERE col IN ('posts', 'replies', 'chat') AND st = 1 AND t > ${now - DAY}) posts`)]);
  return { fans: fans.results, removed: removed.results.map(r => { const d = JSON.parse(r.data); return { path: r.path, u: r.u, by: d.by, text: d.body || d.cap || d.url || '', rt: d.rt, ban: d.rm === 'ban' }; }), log: log.results, stats: s.results[0], set: rules(kv), profile: profile(kv.owner?.v) };
}
