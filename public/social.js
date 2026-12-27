// Villa chat: the feed, single posts, hashtags, fan pages, following and alerts.
// Everything fans write goes in with textContent. Only links from the list in embed.js can be clicked.
import { link, size, MAX } from './embed.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const str = v => typeof v === 'string' ? v : '';
const ICON = {
  reply: 'M20.500 11.500a8 8 0 0 1-8.300 8 9 9 0 0 1-3.700-.8L3.500 20.500l1.700-4.300a7.600 7.600 0 0 1-1.400-4.700 8 8 0 0 1 8.400-8 8 8 0 0 1 8.300 8z',
  re: 'M4 8.500h11.500a3 3 0 0 1 3 3V14M7 5.500l-3 3 3 3M20 15.500H8.500a3 3 0 0 1-3-3V10M17 18.500l3-3-3-3',
  like: 'M12 20S3.500 15 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z',
  back: 'M20 12H5M11 6l-6 6 6 6',
  share: 'M12 15V4M8 7.500L12 3.500l4 4M5 12.500V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.500',
  home: 'M4 11l8-7 8 7v8.500a1 1 0 0 1-1 1h-4.500v-6h-5v6H5a1 1 0 0 1-1-1z',
  find: 'M10.500 17.500a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.500 15.500l5 5',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4',
  me: 'M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c0-4 3.300-6 7.500-6s7.500 2 7.500 6',
  shield: 'M12 3l7.500 2.800v5.700c0 4.600-3.200 7.800-7.500 9.500-4.300-1.700-7.500-4.900-7.500-9.500V5.800zM9 12l2.200 2.200L15.200 10',
  more: 'M5.500 12h.01M12 12h.01M18.500 12h.01'
};
const icon = k => { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (k === 'more') s.setAttribute('class', 'dots'); p.setAttribute('d', ICON[k]); s.append(p); return s; };
const face = (name, big) => { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; const e = el('span', 'av a' + h % 6 + (big ? ' big' : ''), (name[0] || '?').toUpperCase()); e.setAttribute('aria-hidden', 'true'); return e; };
const TAG = /#([A-Za-z]\w{1,29})/g, low = s => s.toLowerCase(), n1 = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const fanUrl = n => '#fan-' + encodeURIComponent(n);

// Questions to get people talking. One a day.
const ASK = ['Who has been Villa\'s best player this season?', 'What was your first match at Villa Park?', 'Who should we sign in January? #Transfers', 'Best Villa goal you\'ve ever seen live?', 'Who is the most underrated Villa player of all time? #History', 'What\'s your matchday routine? #MatchDay', 'Which kit is your favourite ever?', 'Pick a five-a-side team from any Villa era. #History', 'What would you change about our set pieces? #Tactics', 'Who in the squad would you want as captain one day?'];
const MAIN = ['foryou', 'following', 'latest'], TOP = [...MAIN, 'explore', 'alerts'];

export function social(c) {
  const { call, poll, db, uid, now, ago, mod, del, fmt } = c, D = () => c.data();
  let view = { v: 'foryou' }, order = null, hid = new Set(), mute = new Set(), sub = 'posts', sheet = false, moved = false, limit = 30, cut = 0, keepY = 0, names = new Map(), shown = new Map(), seenA = 0, q = '', alerts = [], dataSeen = false;
  const nodes = new Map(), open = new Set();
  try { seenA = +localStorage.getItem('alerts') || 0; hid = new Set(JSON.parse(localStorage.getItem('hid') || '[]')); mute = new Set(JSON.parse(localStorage.getItem('mute') || '[]')); } catch { }
  const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify([...v].slice(-500))); } catch { } };
  let tt = 0; const toast = m => { $('toast').textContent = m; $('toast').hidden = !m; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 5000); };
  const short = t => { const m = Math.max(0, Math.round((now() - t) / 6e4)); return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.floor(m / 60) + 'h' : m < 10080 ? Math.floor(m / 1440) + 'd' : fmt(new Date(t), { day: 'numeric', month: 'short' }); };

  // words, hashtags, @names and links
  function rich(text) {
    const out = [], re = /(https?:\/\/[^\s]+)|#([A-Za-z]\w{1,29})|@([A-Za-z0-9_-]{3,20})/g; let i = 0, m;
    while ((m = re.exec(text))) {
      let raw = m[0], node = null; const before = text[m.index - 1];
      if (m[1]) { raw = raw.replace(/[.,!?)\]'"]+$/, ''); const g = link(raw); if (g) { node = el('a', 'out', 'Open on ' + g.site); node.href = g.url; node.target = '_blank'; node.rel = 'noopener nofollow ugc'; } }
      else if (before && /[\w/]/.test(before)) node = null;
      else if (m[2]) { node = el('a', '', raw); node.href = '#tag-' + low(m[2]); }
      else { const f = names.get(low(m[3])); if (f) { node = el('a', '', raw); node.href = fanUrl(f.name); } }
      if (node) { out.push(text.slice(i, m.index), node); i = m.index + raw.length; }
      re.lastIndex = m.index + raw.length;
    }
    out.push(text.slice(i)); return out;
  }
  const nameLink = p => { const a = el('a', 'who2', str(p.by)); a.href = fanUrl(str(p.by)); return a; };

  // one post or reply. Built once, then only its numbers change.
  function make(p, reply) {
    const a = el('article', 'post'), side = el('a', 'avl'), main = el('div', 'pm'), top = el('div', 'pt'), time = el('a', 'tm'), re = el('p', 'rp'), to = el('p', 'small to'), tx = el('p', 'text'), bar = el('div', 'pb'), menu = el('div', 'menu'), note = el('p', 'small nt2'), more = el('button', 'ic mr');
    const col = reply ? 'replies' : 'posts', path = col + '/' + p.id, B = (k, label) => { const b = el('button', 'ic ' + (k === 'reply' ? 'rpl' : k)); b.type = 'button'; b.setAttribute('aria-label', label); const n = el('span'); b.append(icon(k), n); b.n = n; bar.append(b); return b; };
    side.href = fanUrl(str(p.by)); side.tabIndex = -1; side.setAttribute('aria-hidden', 'true'); side.append(face(str(p.by)));
    time.href = '#post-' + (reply ? p.p : p.id); top.append(nameLink(p)); if (p.u === 'owner') top.append(el('span', 'own2', 'Owner')); top.append(time);
    more.type = 'button'; more.setAttribute('aria-label', 'More options'); more.append(icon('more')); top.append(more); tx.append(...rich(str(p.body)));
    note.setAttribute('role', 'status'); main.append(re, top, to, tx, bar, note, menu); a.append(side, main);
    const rb = B('reply', 'Reply'), pb = reply ? null : B('re', 'Repost'), lb = B('like', 'Like'), sb = B('share', 'Share');
    const flip = (b, col, list) => async () => { const d = D(); if (!d.write) { location.hash = 'account'; return; } const on = d[list].some(v => v.p === p.id && v.u === d.me), was = b.n.textContent; b.disabled = true; b.setAttribute('aria-pressed', !on); b.n.textContent = Math.max(0, (+was || 0) + (on ? -1 : 1)) || ''; note.textContent = ''; const r = db.doc(col + '/' + p.id + '_x'); try { on ? await r.delete() : await r.set({ p: p.id }); } catch { b.setAttribute('aria-pressed', on); b.n.textContent = was; note.textContent = c.fail(); } b.disabled = false; draw(); };
    lb.onclick = flip(lb, 'ups', 'ups'); if (pb) pb.onclick = flip(pb, 'reposts', 'reposts');
    rb.onclick = () => { const d = D(); if (!d.write) { location.hash = 'account'; return; } const id = reply ? p.p : p.id; const go = () => { const t = $('rt'); if (reply && p.u !== d.me && !t.value.trim() && !/\s/.test(str(p.by))) t.value = '@' + str(p.by) + ' '; t.focus(); t.dispatchEvent(new Event('input')); }; if (view.v === 'post' && view.id === id) go(); else { location.hash = 'post-' + id; setTimeout(go, 60); } };
    sb.onclick = async () => { const url = location.origin + '/#post-' + (reply ? p.p : p.id); try { if (navigator.share) await navigator.share({ title: 'Claret and Blue Corner', url }); else { await navigator.clipboard.writeText(url); note.textContent = 'Link copied.'; } } catch (e) { if (e.name !== 'AbortError') note.textContent = url; } };
    more.onclick = () => { open.has(p.id) ? open.delete(p.id) : open.add(p.id); draw(); };
    a.onclick = e => { if (reply || (view.v === 'post' && view.id === p.id) || e.target.closest('a,button,textarea') || String(getSelection())) return; location.hash = 'post-' + p.id; };
    return { a, re, to, time, menu, more, note, rb, pb, lb, col, path, reply };
  }
  function item(p, x, opt = {}) {
    const d = D(), key = (x.reply ? 'r' : 'p') + p.id; let e = nodes.get(key); if (!e) { e = make(p, x.reply); nodes.set(key, e); }
    const us = x.ups.get(p.id) || [], rs = x.rps.get(p.id) || [], n = x.reps.get(p.id) || 0, set = (b, l, w) => { if (!b || b.disabled) return; b.n.textContent = l.length || ''; const on = l.some(v => v.u === d.me); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', w + (l.length ? ', ' + l.length : '')); };
    set(e.lb, us, 'Like'); set(e.pb, rs, 'Repost'); e.rb.n.textContent = x.reply ? '' : n || ''; e.rb.setAttribute('aria-label', 'Reply' + (n ? ', ' + n : ''));
    e.time.textContent = short(+p.t); e.time.title = fmt(new Date(+p.t), { dateStyle: 'medium', timeStyle: 'short' }); e.re.textContent = opt.by ? opt.by + ' reposted' : opt.why || ''; e.re.hidden = !(opt.by || opt.why); e.to.textContent = opt.to ? 'Replying to ' + opt.to : ''; e.to.hidden = !opt.to;
    e.a.classList.toggle('one', !!opt.one);
    const o = open.has(p.id), flag = p.wait !== undefined || (d.owner && p.rep), g = [o, flag, p.wait, p.rep, p.why, p.lock, d.info.pin === p.id, d.owner, d.me, d.fol.has(p.u)].join();
    e.more.setAttribute('aria-expanded', o);
    if (e.g !== g) { e.g = g; e.menu.hidden = !(o || flag); const w = el('div', 'row');
      if (o && d.write && p.u !== d.me) { const b = followBtn(p.u, str(p.by)); b.textContent = (d.fol.has(p.u) ? 'Unfollow ' : 'Follow ') + str(p.by); w.append(b); }
      if (p.u === d.me) { if (o) { const b = el('button', 'quiet', 'Delete'); del(b, async () => { await db.doc(e.path).delete(); if (view.v === 'post' && view.id === p.id) location.hash = 'board'; }); w.append(b); } }
      if (o && p.u !== d.me && !d.owner) {
        if (!x.reply && view.v === 'foryou') { const b = el('button', 'quiet', 'Not interested'); b.type = 'button'; b.onclick = () => { hid.add(p.id); keep('hid', hid); open.delete(p.id); toast('Thanks. You\'ll see less like this.'); draw(); }; w.append(b); }
        if (p.u !== 'owner') { const on = mute.has(p.u), b = el('button', 'quiet', (on ? 'Unmute ' : 'Mute ') + str(p.by)); b.type = 'button'; b.onclick = () => { on ? mute.delete(p.u) : mute.add(p.u); keep('mute', mute); open.delete(p.id); e.g = ''; toast(on ? 'Unmuted.' : 'Muted on this device. You won\'t see their posts in your feed.'); draw(); }; w.append(b); } }
      w.append(mod(p, e.path)); e.menu.replaceChildren(w); }
    return e.a;
  }
  function followBtn(u, name) { const on = D().fol.has(u), b = el('button', 'fb' + (on ? ' quiet' : ''), on ? 'Following' : 'Follow'); b.setAttribute('aria-label', (on ? 'Following ' : 'Follow ') + name); b.type = 'button'; b.setAttribute('aria-pressed', on); b.onclick = async () => { if (!D().write) { location.hash = 'account'; return; } b.disabled = true; try { const r = db.doc('follows/' + u); on ? await r.delete() : await r.set({}); } catch { b.textContent = c.fail(); } b.disabled = false; }; return b; }
  function fanRow(f) { const r = el('div', 'fr'), i = el('div'), l = nameLink({ by: f.name }); i.append(l, el('span', 'small', f.why || n1(f.posts, 'post') + ', ' + n1(D().fc[f.u] || 0, 'follower'))); r.append(face(f.name), i); if (f.u !== D().me) r.append(followBtn(f.u, f.name)); return r; }

  const group = l => { const m = new Map(); for (const v of l) { const a = m.get(v.p); a ? a.push(v) : m.set(v.p, [v]); } return m; };
  function put(box, want) { want.forEach((n, i) => { if (box.children[i] !== n) box.insertBefore(n, box.children[i] || null); }); while (box.children.length > want.length) box.lastChild.remove(); }
  function trends(d) { const w = now() - 7 * 864e5, m = new Map(); for (const p of [...d.posts, ...d.replies]) if (+p.t > w && p.wait === undefined) for (const t of new Set([...str(p.body).matchAll(TAG)].map(x => low(x[1])))) { const e = m.get(t) || { t, n: 0, show: '' }; e.n++; e.show ||= [...str(p.body).matchAll(TAG)].find(x => low(x[1]) === t)[0]; m.set(t, e); } return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 6); }
  const trendRows = l => l.map(e => { const a = el('a', 'tr'); a.href = '#tag-' + e.t; a.append(el('b', '', e.show), el('span', 'small', n1(e.n, 'post'))); return a; });
  // ----- For you. Everything is worked out on this device from public posts and what you've done here.
  // Posts that are waiting, muted or have a report nobody has checked yet are never recommended.
  const tagsOf = p => [...str(p.body).matchAll(TAG)].map(m => low(m[1]));
  const cased = t => shown.get(t) || '#' + t;
  function taste(d) {
    const tag = new Map(), fan = new Map(), add = (m, k, n) => m.set(k, (m.get(k) || 0) + n); if (!d.me || !d.write) return { tag, fan };
    const by = new Map([...d.posts, ...d.replies].map(p => [p.id, p])), hit = (id, n) => { const p = by.get(id); if (!p) return; for (const t of tagsOf(p)) add(tag, t, n); if (p.u !== d.me) add(fan, p.u, n); };
    for (const v of d.ups) if (v.u === d.me) hit(v.p, 1); for (const v of d.reposts) if (v.u === d.me) hit(v.p, 2); for (const r of d.replies) if (r.u === d.me) hit(r.p, 2); for (const p of d.posts) if (p.u === d.me) for (const t of tagsOf(p)) add(tag, t, 2);
    for (const id of hid) hit(id, -2); return { tag, fan };
  }
  function rank(d, x) {
    const T = taste(d), t = now(), l = [];
    for (const p of d.posts) {
      if (p.wait !== undefined && p.u !== d.me || p.low || hid.has(p.id) || mute.has(p.u)) continue;
      const age = Math.max(0, (t - p.t) / 36e5); if (age > 21 * 24) continue;
      const likes = (x.ups.get(p.id) || []).filter(v => v.u !== p.u).length, rps = x.rps.get(p.id) || [], reps = x.reps.get(p.id) || 0, eng = Math.log2(1 + likes + 2 * reps + 3 * rps.length), fr = rps.filter(r => d.fol.has(r.u) && !mute.has(r.u)).sort((a, b) => b.t - a.t)[0];
      const hot = tagsOf(p).map(k => [T.tag.get(k) || 0, k]).sort((a, b) => b[0] - a[0])[0], aff = Math.max(-2, Math.min(2.5, (T.fan.get(p.u) || 0) * .5)), tg = hot ? Math.max(-1, Math.min(2.5, hot[0] * .5)) : 0, done = (x.ups.get(p.id) || []).some(v => v.u === d.me);
      let s = Math.max(.2, 1 + Math.min(4, eng) + aff + tg + (d.fol.has(p.u) ? 2.5 : 0) + (fr ? 1.5 : 0)) / Math.pow(age + 3, .75); if (done) s *= .6; if (p.u === d.me) s *= age < .5 ? 40 : .5;
      const why = d.fol.has(p.u) || p.u === d.me ? '' : tg >= 1 ? 'Because you like ' + cased(hot[1]) : aff >= 1 ? 'Because you liked posts by ' + str(p.by) : likes + reps * 2 >= 6 ? 'Popular with Villa fans' : '';
      l.push({ p, s, by: fr && !d.fol.has(p.u) ? str(fr.by) : '', why });
    }
    const out = [], n = new Map(); // spread fans out, so one busy account can't fill the page
    while (l.length) { let b = 0, bs = -1; l.forEach((e, i) => { const k = e.s * Math.pow(.6, n.get(e.p.u) || 0); if (k > bs) { bs = k; b = i; } }); const e = l.splice(b, 1)[0]; n.set(e.p.u, (n.get(e.p.u) || 0) + 1); out.push(e); }
    return out;
  }
  function suggest(d, x, max) {
    const T = taste(d), f = new Map();
    for (const p of d.posts) { if (p.wait !== undefined || p.u === d.me || d.fol.has(p.u) || mute.has(p.u)) continue; const e = f.get(p.u) || { u: p.u, name: str(p.by), posts: 0, s: 0, tag: '', tn: 0, low: false }; e.posts++; e.low ||= !!p.low; e.s += .3 + Math.log2(1 + (x.ups.get(p.id) || []).length) * .4; for (const t of new Set(tagsOf(p))) { const n = Math.min(3, T.tag.get(t) || 0); if (n > 0) { e.s += n * .5; if (n > e.tn) { e.tn = n; e.tag = t; } } } f.set(p.u, e); }
    return [...f.values()].filter(e => !e.low).map(e => { const n = d.fc[e.u] || 0; e.s += n * .5 + (T.fan.get(e.u) || 0); e.why = e.tag ? 'Posts about ' + cased(e.tag) : (T.fan.get(e.u) || 0) > 0 ? 'You liked their posts' : ''; return e; }).sort((a, b) => b.s - a.s).slice(0, max);
  }
  // ----- cards from the site itself, made from real match and squad data
  const cache = new Map(), once = (k, sig, f) => { const e = cache.get(k); if (e && e.sig === sig) return e.n; const n = f(); cache.set(k, { sig, n }); return n; };
  const siteCard = o => once('s' + o.k, JSON.stringify([o.title, o.sub, o.text, o.btn]), () => { const a = el('article', 'post site'), i = el('span', 'av logo2'), m = el('div', 'pm'), t = el('div', 'pt'), b = el(o.ask ? 'button' : 'a', 'sc'), w = el('span', 'sw'), im = el('img'); im.src = 'icon.svg'; im.alt = ''; i.append(im); t.append(el('b', 'who2', 'Claret and Blue Corner'), el('span', 'tm', 'From the site')); w.append(el('b', '', o.title)); if (o.sub) w.append(el('span', '', o.sub)); if (o.art) { const g = el('span', 'sa'); g.innerHTML = o.art; b.append(g); } b.append(w, el('span', 'sb2', o.btn)); if (o.ask) { b.type = 'button'; b.onclick = () => compose(o.ask); } else b.href = o.href; m.append(t, el('p', 'text', o.text), b); a.append(i, m); return a; });
  const askCard = () => { const n = Math.floor(now() / 864e5) % ASK.length, q = ASK[n]; return siteCard({ k: 'ask', text: 'Question of the day', title: q.replace(/ #\w+$/, ''), btn: 'Answer', ask: q + '\n\n' }); };
  const fansCard = l => once('fans', JSON.stringify([l, D().me]), () => { const a = el('section', 'wtf'); a.append(el('h3', '', 'Fans to follow'), ...l.map(fanRow)); return a; });

  function findAlerts(d, x) {
    if (!d.write || !d.me) return []; const out = [], mineP = new Map(d.posts.filter(p => p.u === d.me).map(p => [p.id, p])), at = d.nm && new RegExp('(^|[^\\w/])@' + d.nm.replace(/[-]/g, '\\-') + '(?![\\w-])', 'i');
    for (const r of d.replies) if (r.u !== d.me && r.wait === undefined) { if (mineP.has(r.p)) out.push({ t: +r.t, id: r.p, w: str(r.by) + ' replied to you', s: str(r.body) }); else if (at && at.test(str(r.body))) out.push({ t: +r.t, id: r.p, w: str(r.by) + ' mentioned you', s: str(r.body) }); }
    for (const p of d.posts) if (p.u !== d.me && p.wait === undefined && at && at.test(str(p.body))) out.push({ t: +p.t, id: p.id, w: str(p.by) + ' mentioned you', s: str(p.body) });
    for (const p of mineP.values()) for (const [m, w] of [[x.ups, 'liked'], [x.rps, 'reposted']]) { const l = (m.get(p.id) || []).filter(v => v.u !== d.me); if (l.length) out.push({ t: Math.max(...l.map(v => +v.t)), id: p.id, w: n1(l.length, 'fan') + ' ' + w + ' your post', s: str(p.body) }); }
    return out.sort((a, b) => b.t - a.t).slice(0, 60);
  }

  function draw() {
    const d = D(); if (d.ready) dataSeen = true; const x = { ups: group(d.ups), rps: group(d.reposts), reps: new Map() }, byId = new Map(d.posts.map(p => [p.id, p])), box = $('fl'); d.replies = d.replies.filter(r => byId.has(r.p)); for (const r of d.replies) x.reps.set(r.p, (x.reps.get(r.p) || 0) + 1);
    names = new Map(); shown = new Map(); for (const p of [...d.posts, ...d.replies]) { for (const m of str(p.body).matchAll(TAG)) shown.set(low(m[1]), m[0]); const k = low(str(p.by)), f = names.get(k) || { name: str(p.by), u: p.u, posts: 0, last: 0 }; if (byId.has(p.id)) f.posts++; names.set(k, f); }
    // a name inside an older post becomes a link once that fan has posted
    const v = view.v, main = TOP.includes(v), feed = MAIN.includes(v), ok = p => p.wait === undefined || p.u === d.me || d.owner, wide = !matchMedia('(max-width:900px)').matches;
    alerts = findAlerts(d, x); if (v === 'alerts' && !document.hidden && !$('v-board').hidden && alerts[0]?.t > seenA) { alerts.forEach(a => a.nu = a.t > seenA); seenA = alerts[0].t; try { localStorage.setItem('alerts', seenA); } catch { } }
    const fresh = alerts.filter(a => a.t > seenA).length; for (const e of document.querySelectorAll('.acn')) { e.textContent = fresh > 9 ? '9+' : fresh || ''; e.hidden = !fresh; } $('nb').classList.toggle('has', fresh > 0);
    for (const b of $('ftabs').children) b.setAttribute('aria-pressed', b.dataset.v === v); $('ftabs').hidden = !feed; $('fbk').hidden = feed; $('fttl').textContent = { explore: 'Explore', alerts: 'Alerts', post: 'Post', tag: cased(str(view.id)), fan: 'Fan' }[v] || ''; $('fback').hidden = main;
    $('comp').hidden = !d.write || !(sheet || (feed && wide)); $('comp').classList.toggle('sheet', sheet); document.documentElement.classList.toggle('nosc', sheet && !wide); $('fjoin').hidden = d.write || !(feed || v === 'post'); $('fab').hidden = !main;
    for (const a of document.querySelectorAll('.nvs a')) { const k = a.dataset.go; if (k === 'me') a.href = d.write && d.nm ? fanUrl(d.nm) : '#account'; const on = k === 'home' ? feed : k === v || (k === 'me' && v === 'fan' && low(view.id) === low(d.nm)); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
    $('cav').replaceChildren(face(d.nm || '?')); $('exp').hidden = v !== 'explore'; $('rf').hidden = v !== 'post' || !d.write; $('fhead').hidden = v !== 'fan';
    const L = d.live; $('fl1').hidden = !(feed && L); if (L) $('fl1t').textContent = L;
    const tl = trends(d); $('tl1').replaceChildren(...trendRows(tl)); $('tl2').replaceChildren(...trendRows(tl)); $('tc').hidden = !tl.length; $('th').hidden = !tl.length || !!q;
    const sg = suggest(d, x, 3); put($('tw'), sg.map(fanRow)); $('twc').hidden = !sg.length;
    const I = d.info, stop = d.owner ? '' : I.pause ? 'Posting is paused for now. You can still read and like posts.' : d.until > now() ? 'You can\'t post until ' + fmt(new Date(d.until), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.' : '';
    $('fntc').textContent = I.notice || ''; $('fntc').hidden = !(feed && I.notice); $('fstop').textContent = stop; $('fstop').hidden = !(stop && d.write && (feed || v === 'post')); if (stop) { $('comp').hidden = true; $('fab').hidden = true; $('rf').hidden = true; } $('rlock').hidden = true;
    if (!dataSeen) return;
    const P = (p, o) => item(p, x, o), Rr = (r, o) => item(r, { ...x, reply: true }, o); let want = [], none = '', pill = 0, total = 0;
    if (v === 'foryou') {
      const r = rank(d, x), m = new Map(r.map(e => [e.p.id, e])); if (!order || !order.some(id => m.has(id))) order = r.map(e => e.p.id);
      const inO = new Set(order), nw = r.filter(e => !inO.has(e.p.id)); for (const e of nw) if (e.p.u === d.me) order.unshift(e.p.id); pill = nw.filter(e => e.p.u !== d.me).length;
      const l = order.filter(id => m.has(id)).map(id => m.get(id)); total = l.length; want = l.slice(0, limit).map(e => P(e.p, { by: e.by, why: e.why }));
      const S = c.site(), extra = [[2, askCard()], [4, sg.length && fansCard(sg)], ...S.map((o, i) => [[1, 7, 11, 16, 22][i] ?? 22 + i * 5, siteCard(o)])].filter(e => e[1]).sort((a, b) => a[0] - b[0]); let k = 0; for (const [at, n] of extra) { want.splice(Math.min(at + k, want.length), 0, n); k++; }
    } else if (v === 'latest' || v === 'following') {
      const items = d.posts.filter(p => ok(p) && !mute.has(p.u)).map(p => { const l = (x.rps.get(p.id) || []).filter(r => v === 'latest' || d.fol.has(r.u) || r.u === d.me).sort((a, b) => b.t - a.t), r = l[0], direct = v === 'latest' || d.fol.has(p.u) || p.u === d.me; return direct || r ? { p, t: r ? Math.max(+r.t, direct ? +p.t : 0) : +p.t, by: r && str(r.by) } : null; }).filter(Boolean).sort((a, b) => b.t - a.t);
      if (!cut || scrollY < 120 || $('v-board').hidden) cut = items[0]?.t || 0;
      const vis = items.filter(i => i.t <= cut || i.p.u === d.me); pill = items.length - vis.length; total = vis.length; want = vis.slice(0, limit).map(i => P(i.p, { by: i.by }));
      if (!vis.length) { if (v === 'latest') want = [askCard()]; else { none = d.write ? 'Follow a few fans and their posts show up here.' : 'Sign in to follow other fans.'; if (sg.length) want = [fansCard(sg)]; } }
    } else if (v === 'explore') {
      const s = low(q); if (s) { const f = [...names.values()].filter(f => low(f.name).includes(s.replace(/^@/, ''))).slice(0, 5); want = [...f.map(fanRow), ...d.posts.filter(p => ok(p) && low(str(p.body)).includes(s)).slice(0, 50).map(p => P(p)), ...d.replies.filter(r => ok(r) && low(str(r.body)).includes(s)).slice(-50).reverse().map(r => Rr(r, { to: str(byId.get(r.p)?.by) }))]; none = want.length ? '' : 'Nothing found for that search.'; }
      else { const w = now() - 7 * 864e5, sc = p => (x.ups.get(p.id) || []).length + 2 * (x.rps.get(p.id) || []).length + 2 * (x.reps.get(p.id) || 0), l = d.posts.filter(p => p.wait === undefined && !p.low && !mute.has(p.u) && +p.t > w).map(p => [sc(p), p]).filter(e => e[0]).sort((a, b) => b[0] - a[0]).slice(0, 20); want = l.map(e => P(e[1])); if (l.length) want.unshift(head('Popular this week')); if (sg.length) want.unshift(fansCard(sg)); none = l.length ? '' : 'The most liked and talked about posts of the week will show here.'; }
    } else if (v === 'alerts') { want = alerts.map(a => { const e = el('a', 'al' + (a.nu ? ' nu' : '')); e.href = '#post-' + a.id; e.append(el('b', '', a.w), el('span', 'small', ago(a.t)), el('p', 'text', a.s.length > 140 ? a.s.slice(0, 140) + '…' : a.s)); return e; }); none = want.length ? '' : d.write ? 'Replies, mentions, likes and reposts show up here.' : 'Sign in to see your alerts.'; }
    else if (v === 'post') { const p = byId.get(view.id); if (p) { want = [P(p, { one: true })]; $('rf').hidden ||= p.wait !== undefined; const l = d.replies.filter(r => r.p === p.id); const same = new Set(tagsOf(p)), rel = rank(d, x).filter(e => e.p.id !== p.id && e.p.u !== d.me).map(e => [e.s * (1 + 2 * tagsOf(e.p).filter(t => same.has(t)).length), e]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(e => P(e[1].p)); put($('rl'), [...l.map(r => Rr(r)), ...(rel.length ? [once('rel', '', () => head('More posts like this')), ...rel] : [])]); } else { put($('rl'), []); $('rf').hidden = true; none = dataSeen ? 'That post can\'t be found. It may have been deleted.' : 'Loading…'; } }
    else if (v === 'tag') { const l = d.posts.filter(p => ok(p) && [...str(p.body).matchAll(TAG)].some(m => low(m[1]) === view.id)); want = l.slice(0, 100).map(p => P(p)); if (!l.length) none = 'No posts with this hashtag yet.'; }
    else if (v === 'fan') { const f = names.get(low(view.id)) || (low(view.id) === low(d.info.owner.name) ? { name: d.info.owner.name, u: 'owner', posts: 0 } : d.nm && low(view.id) === low(d.nm) ? { name: d.nm, u: d.me, posts: 0 } : null); if (f) { $('fttl').textContent = f.name; const h = el('div', 'fh'), i = el('div', 'fi'), lb = d.league.find(e => str(e.name) === f.name); const hn = el('h2', '', f.name); if (f.u === 'owner') hn.append(el('span', 'own2', 'Owner')); i.append(hn, ...(f.u === 'owner' ? [el('p', 'bio', d.info.owner.bio || 'Runs Claret and Blue Corner.')] : []), el('p', '', n1(f.posts, 'post') + ', ' + n1(d.fc[f.u] || 0, 'follower')), ...(lb ? [el('p', '', 'Prediction league: ' + n1(lb.pts, 'point') + ', position ' + lb.pos)] : [])); const r = el('div', 'fa'); h.append(el('div', 'bn a' + face(f.name).className.match(/a(\d)/)[1]), face(f.name, true), r, i); if (f.u === d.me) { const a = el(d.owner ? 'button' : 'a', 'btn ghost', d.owner ? 'Edit profile' : 'Your account'); if (d.owner) { a.type = 'button'; a.onclick = () => c.edit(); } else a.href = '#account'; r.append(a); } else r.append(followBtn(f.u, f.name)); if (d.owner && f.u !== 'owner') i.append(c.tools(f)); const t = el('div', 'ut'); for (const [k, w] of [['posts', 'Posts'], ['replies', 'Replies']]) { const b = el('button', '', w); b.type = 'button'; b.setAttribute('aria-pressed', sub === k); b.onclick = () => { sub = k; draw(); }; t.append(b); }
        $('fhead').replaceChildren(h, t); want = sub === 'posts' ? d.posts.filter(p => ok(p) && (p.u === f.u || (x.rps.get(p.id) || []).some(r => r.u === f.u))).map(p => P(p, p.u === f.u ? {} : { by: f.name })) : d.replies.filter(r => ok(r) && r.u === f.u).reverse().map(r => Rr(r, { to: str(byId.get(r.p)?.by) })); if (!want.length) none = sub === 'posts' ? 'No posts yet.' : 'No replies yet.'; }
      else { $('fhead').replaceChildren(); none = dataSeen ? 'That fan hasn\'t posted yet.' : 'Loading…'; } }
    if (v === 'foryou' || v === 'latest') { const p = byId.get(I.pin); if (p && p.wait === undefined) { const n = P(p, { why: 'Pinned' }); want = [n, ...want.filter(e => e !== n)]; } }
    if (v === 'post' && byId.get(view.id)?.lock) { $('rlock').hidden = false; if (!d.owner) $('rf').hidden = true; }
    $('rl').hidden = v !== 'post'; box.classList.toggle('last', !none); put(box, want); $('fnone').textContent = none; $('fnone').hidden = !none; $('fmore').hidden = !main || total <= limit; $('fnew').hidden = !pill; $('fnew').textContent = 'Show ' + n1(pill, 'new post');
  }
  const head = t => el('h3', 'fs', t);

  // writing
  const auto = (t, cnt, btn) => { const f = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; const n = MAX - size(t.value.trim()); cnt.textContent = n <= 20 ? n : ''; cnt.style.setProperty('--p', Math.min(100, 100 - n / MAX * 100) + '%'); cnt.classList.toggle('over', n < 0); cnt.setAttribute('aria-label', n + ' characters left'); btn.disabled = !t.value.trim() || n < 0; }; t.addEventListener('input', f); return f; };
  const reset = [auto($('ct'), $('cc'), $('cp')), auto($('rt'), $('rc'), $('rp'))];
  const send = (t, btn, msg, path, data, i) => async e => { e.preventDefault(); const body = t.value.trim(); if (!body || size(body) > MAX) return; btn.disabled = true; msg.textContent = ''; try { await db.doc(path + '/' + uid()).set({ ...data(), body }); t.value = ''; sheet = false; toast(c.waiting() ? 'Sent. It will show to everyone once the site owner approves it.' : i ? 'Reply sent.' : 'Posted.'); if (!i) scrollTo(0, 0); draw(); } catch { msg.textContent = c.fail(); } reset[i](); };
  $('comp').onsubmit = send($('ct'), $('cp'), $('cmsg'), 'posts', () => ({}), 0); $('rf').onsubmit = send($('rt'), $('rp'), $('rmsg'), 'replies', () => ({ p: view.id }), 1);
  const compose = text => { if (!D().write) { location.hash = 'account'; return; } const go = () => { if (!MAIN.includes(view.v)) view = { v: 'foryou' }; sheet = matchMedia('(max-width:900px)').matches; draw(); if (!sheet) scrollTo(0, 0); const t = $('ct'); if (text) t.value = text; t.focus(); reset[0](); }; if (location.hash === '#board') go(); else { location.hash = 'board'; setTimeout(go, 60); } };
  $('cx').onclick = () => { sheet = false; draw(); }; addEventListener('keydown', e => { if (e.key === 'Escape' && sheet) { sheet = false; draw(); } });
  for (const t of ['#MatchDay', '#Transfers', '#Tactics', '#VillaWomen', '#History']) { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { const a = $('ct'); a.value = (a.value.trimEnd() + ' ' + t + ' ').trimStart(); a.focus(); reset[0](); }; $('ctags').append(b); }
  for (const b of $('ftabs').children) b.onclick = () => { view = { v: b.dataset.v }; limit = 30; cut = 0; order = null; scrollTo(0, 0); draw(); };
  $('fab').onclick = $('rail').querySelector('button').onclick = () => compose(''); for (const a of document.querySelectorAll('.nvs a')) { a.prepend(icon(a.dataset.go === 'home' ? 'home' : a.dataset.go === 'explore' ? 'find' : a.dataset.go === 'alerts' ? 'bell' : a.dataset.go === 'mod' ? 'shield' : 'me')); if (a.dataset.go === 'home') a.addEventListener('click', () => { if (location.hash === '#board') { limit = 30; cut = 0; order = null; scrollTo(0, 0); draw(); } }); } $('bk').append(icon('back')); $('fmore').onclick = () => { limit += 30; draw(); }; $('fnew').onclick = () => { cut = Infinity; order = null; scrollTo(0, 0); draw(); }; $('fs').oninput = () => { q = $('fs').value.trim(); draw(); };
  $('fs2').onsubmit = e => { e.preventDefault(); q = $('fs3').value.trim(); $('fs').value = q; $('fs3').blur(); location.hash === '#explore' ? draw() : location.hash = 'explore'; };
  $('fback').onclick = () => { if (history.length > 1 && moved) history.back(); else location.hash = 'board'; };
  matchMedia('(max-width:900px)').addEventListener('change', () => { sheet = false; draw(); });
  let main = view; addEventListener('scroll', () => { if (location.hash === '#board') keepY = scrollY; }, { passive: true });

  return {
    draw, compose, toast, alerts: () => alerts,
    // called when the address changes. Says whether this page belongs here, and how far down to start.
    open(h) {
      sheet = false; if (h !== 'board') { $('comp').classList.remove('sheet'); document.documentElement.classList.remove('nosc'); }
      if (MAIN.includes(view.v)) main = view; const m = h.match(/^(post|tag|fan)-(.+)$/); if (!m && !['board', 'explore', 'alerts'].includes(h)) { moved = true; return null; }
      if (h === 'board') { const back = !MAIN.includes(view.v); view = main; draw(); return back || !$('v-board').hidden ? keepY : 0; }
      moved = true; if (!m) { view = { v: h }; draw(); return 0; }
      let id = m[2]; try { id = decodeURIComponent(id); } catch { } if (m[1] === 'tag') id = low(id); if (view.v !== m[1] || view.id !== id) { sub = 'posts'; $('rt').value = ''; $('rmsg').textContent = ''; reset[1](); } view = { v: m[1], id }; draw(); return 0;
    }
  };
}
