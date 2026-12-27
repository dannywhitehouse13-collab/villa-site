// Villa chat: the feed, single posts, hashtags, fan pages, following and alerts.
// Everything fans write goes in with textContent. Only links from the list in embed.js can be clicked.
import { link, size, MAX } from './embed.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const str = v => typeof v === 'string' ? v : '';
const ICON = {
  reply: 'M20.500 11.500a8 8 0 0 1-8.300 8 9 9 0 0 1-3.700-.8L3.500 20.500l1.700-4.300a7.600 7.600 0 0 1-1.400-4.700 8 8 0 0 1 8.400-8 8 8 0 0 1 8.300 8z',
  re: 'M4 8.500h11.500a3 3 0 0 1 3 3V14M7 5.500l-3 3 3 3M20 15.500H8.500a3 3 0 0 1-3-3V10M17 18.500l3-3-3-3',
  like: 'M12 20S3.500 15 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z',
  share: 'M12 15V4M8 7.500L12 3.500l4 4M5 12.500V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.500',
  more: 'M5.500 12h.01M12 12h.01M18.500 12h.01'
};
const icon = k => { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (k === 'more') s.setAttribute('class', 'dots'); p.setAttribute('d', ICON[k]); s.append(p); return s; };
const face = (name, big) => { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; const e = el('span', 'av a' + h % 6 + (big ? ' big' : ''), (name[0] || '?').toUpperCase()); e.setAttribute('aria-hidden', 'true'); return e; };
const TAG = /#([A-Za-z]\w{1,29})/g, low = s => s.toLowerCase(), n1 = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const fanUrl = n => '#fan-' + encodeURIComponent(n);

export function social(c) {
  const { call, poll, db, uid, now, ago, mod, del, fmt } = c, D = () => c.data();
  let view = { v: 'latest' }, sub = 'posts', limit = 30, cut = 0, keepY = 0, names = new Map(), seenA = 0, q = '', alerts = [], dataSeen = false;
  const nodes = new Map(), open = new Set();
  try { seenA = +localStorage.getItem('alerts') || 0; } catch { }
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
    time.href = '#post-' + (reply ? p.p : p.id); top.append(nameLink(p)); if (p.u === 'owner') top.append(el('span', 'own2', 'Runs the site')); top.append(time);
    more.type = 'button'; more.setAttribute('aria-label', 'More options'); more.append(icon('more')); top.append(more); tx.append(...rich(str(p.body)));
    note.setAttribute('role', 'status'); main.append(re, top, to, tx, bar, note, menu); a.append(side, main);
    const rb = B('reply', 'Reply'), pb = reply ? null : B('re', 'Repost'), lb = B('like', 'Like'), sb = B('share', 'Share');
    const flip = (b, col, list) => async () => { const d = D(); if (!d.write) { location.hash = 'account'; return; } const on = d[list].some(v => v.p === p.id && v.u === d.me), was = b.n.textContent; b.disabled = true; b.setAttribute('aria-pressed', !on); b.n.textContent = Math.max(0, (+was || 0) + (on ? -1 : 1)) || ''; note.textContent = ''; const r = db.doc(col + '/' + p.id + '_x'); try { on ? await r.delete() : await r.set({ p: p.id }); } catch { b.setAttribute('aria-pressed', on); b.n.textContent = was; note.textContent = c.fail(); } b.disabled = false; draw(); };
    lb.onclick = flip(lb, 'ups', 'ups'); if (pb) pb.onclick = flip(pb, 'reposts', 'reposts');
    rb.onclick = () => { const d = D(); if (!d.write) { location.hash = 'account'; return; } const id = reply ? p.p : p.id; const go = () => { const t = $('rt'); if (reply && p.u !== d.me && !t.value.trim() && p.u !== 'owner') t.value = '@' + str(p.by) + ' '; t.focus(); t.dispatchEvent(new Event('input')); }; if (view.v === 'post' && view.id === id) go(); else { location.hash = 'post-' + id; setTimeout(go, 60); } };
    sb.onclick = async () => { const url = location.origin + '/#post-' + (reply ? p.p : p.id); try { if (navigator.share) await navigator.share({ title: 'Claret and Blue Corner', url }); else { await navigator.clipboard.writeText(url); note.textContent = 'Link copied.'; } } catch (e) { if (e.name !== 'AbortError') note.textContent = url; } };
    more.onclick = () => { open.has(p.id) ? open.delete(p.id) : open.add(p.id); draw(); };
    a.onclick = e => { if (reply || (view.v === 'post' && view.id === p.id) || e.target.closest('a,button,textarea') || String(getSelection())) return; location.hash = 'post-' + p.id; };
    return { a, re, to, time, menu, more, note, rb, pb, lb, col, path, reply };
  }
  function item(p, x, opt = {}) {
    const d = D(), key = (x.reply ? 'r' : 'p') + p.id; let e = nodes.get(key); if (!e) { e = make(p, x.reply); nodes.set(key, e); }
    const us = x.ups.get(p.id) || [], rs = x.rps.get(p.id) || [], n = x.reps.get(p.id) || 0, set = (b, l, w) => { if (!b || b.disabled) return; b.n.textContent = l.length || ''; const on = l.some(v => v.u === d.me); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', w + (l.length ? ', ' + l.length : '')); };
    set(e.lb, us, 'Like'); set(e.pb, rs, 'Repost'); e.rb.n.textContent = x.reply ? '' : n || ''; e.rb.setAttribute('aria-label', 'Reply' + (n ? ', ' + n : ''));
    e.time.textContent = short(+p.t); e.time.title = fmt(new Date(+p.t), { dateStyle: 'medium', timeStyle: 'short' }); e.re.textContent = opt.by ? opt.by + ' reposted' : ''; e.re.hidden = !opt.by; e.to.textContent = opt.to ? 'Replying to ' + opt.to : ''; e.to.hidden = !opt.to;
    e.a.classList.toggle('one', !!opt.one);
    const o = open.has(p.id), flag = p.wait !== undefined || (d.owner && p.rep), g = [o, flag, p.wait, p.rep, d.owner, d.me, d.fol.has(p.u)].join();
    e.more.setAttribute('aria-expanded', o);
    if (e.g !== g) { e.g = g; e.menu.hidden = !(o || flag); const w = el('div', 'row');
      if (o && d.write && p.u !== d.me && p.u !== 'owner') w.append(followBtn(p.u, str(p.by)));
      if (d.owner || p.u === d.me) { if (o) { const b = el('button', 'quiet', 'Delete'); del(b, async () => { await db.doc(e.path).delete(); if (view.v === 'post' && view.id === p.id) location.hash = 'board'; }); w.append(b); } }
      w.append(mod(p, e.path)); e.menu.replaceChildren(w); }
    return e.a;
  }
  function followBtn(u, name) { const on = D().fol.has(u), b = el('button', on ? 'quiet' : '', on ? 'Following ' + name : 'Follow ' + name); b.type = 'button'; b.setAttribute('aria-pressed', on); b.onclick = async () => { if (!D().write) { location.hash = 'account'; return; } b.disabled = true; try { const r = db.doc('follows/' + u); on ? await r.delete() : await r.set({}); } catch { b.textContent = c.fail(); } b.disabled = false; }; return b; }
  function fanRow(f) { const r = el('div', 'fr'), i = el('div'), l = nameLink({ by: f.name }); i.append(l, el('span', 'small', n1(f.posts, 'post') + ', ' + n1(D().fc[f.u] || 0, 'follower'))); r.append(face(f.name), i); if (f.u !== D().me && f.u !== 'owner') r.append(followBtn(f.u, f.name)); return r; }

  const group = l => { const m = new Map(); for (const v of l) { const a = m.get(v.p); a ? a.push(v) : m.set(v.p, [v]); } return m; };
  function put(box, want) { want.forEach((n, i) => { if (box.children[i] !== n) box.insertBefore(n, box.children[i] || null); }); while (box.children.length > want.length) box.lastChild.remove(); }
  function trends(d) { const w = now() - 7 * 864e5, m = new Map(); for (const p of [...d.posts, ...d.replies]) if (+p.t > w && p.wait === undefined) for (const t of new Set([...str(p.body).matchAll(TAG)].map(x => low(x[1])))) { const e = m.get(t) || { t, n: 0, show: '' }; e.n++; e.show ||= [...str(p.body).matchAll(TAG)].find(x => low(x[1]) === t)[0]; m.set(t, e); } return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 6); }
  const trendRows = l => l.map(e => { const a = el('a', 'tr'); a.href = '#tag-' + e.t; a.append(el('b', '', e.show), el('span', 'small', n1(e.n, 'post'))); return a; });
  function findAlerts(d, x) {
    if (!d.write || !d.me) return []; const out = [], mineP = new Map(d.posts.filter(p => p.u === d.me).map(p => [p.id, p])), at = d.nm && new RegExp('(^|[^\\w/])@' + d.nm.replace(/[-]/g, '\\-') + '(?![\\w-])', 'i');
    for (const r of d.replies) if (r.u !== d.me && r.wait === undefined) { if (mineP.has(r.p)) out.push({ t: +r.t, id: r.p, w: str(r.by) + ' replied to you', s: str(r.body) }); else if (at && at.test(str(r.body))) out.push({ t: +r.t, id: r.p, w: str(r.by) + ' mentioned you', s: str(r.body) }); }
    for (const p of d.posts) if (p.u !== d.me && p.wait === undefined && at && at.test(str(p.body))) out.push({ t: +p.t, id: p.id, w: str(p.by) + ' mentioned you', s: str(p.body) });
    for (const p of mineP.values()) for (const [m, w] of [[x.ups, 'liked'], [x.rps, 'reposted']]) { const l = (m.get(p.id) || []).filter(v => v.u !== d.me); if (l.length) out.push({ t: Math.max(...l.map(v => +v.t)), id: p.id, w: n1(l.length, 'fan') + ' ' + w + ' your post', s: str(p.body) }); }
    return out.sort((a, b) => b.t - a.t).slice(0, 60);
  }

  function draw() {
    const d = D(); if (d.ready) dataSeen = true; const x = { ups: group(d.ups), rps: group(d.reposts), reps: new Map() }, byId = new Map(d.posts.map(p => [p.id, p])), box = $('fl'); for (const r of d.replies) x.reps.set(r.p, (x.reps.get(r.p) || 0) + 1);
    names = new Map(); for (const p of [...d.posts, ...d.replies]) { const k = low(str(p.by)), f = names.get(k) || { name: str(p.by), u: p.u, posts: 0, last: 0 }; if (byId.has(p.id)) f.posts++; names.set(k, f); }
    // a name inside an older post becomes a link once that fan has posted
    const v = view.v, main = ['latest', 'following', 'explore', 'alerts'].includes(v), ok = p => p.wait === undefined || p.u === d.me || d.owner;
    alerts = findAlerts(d, x); if (v === 'alerts' && !document.hidden && !$('v-board').hidden && alerts[0]?.t > seenA) { alerts.forEach(a => a.nu = a.t > seenA); seenA = alerts[0].t; try { localStorage.setItem('alerts', seenA); } catch { } }
    const fresh = alerts.filter(a => a.t > seenA).length; $('acn').textContent = fresh || ''; $('acn').hidden = !fresh; $('nb').classList.toggle('has', fresh > 0);
    for (const b of $('ftabs').children) b.setAttribute('aria-pressed', b.dataset.v === v); $('ftabs').hidden = !main; $('fback').hidden = main; $('comp').hidden = !d.write || !(v === 'latest' || v === 'following'); $('fjoin').hidden = d.write || !(v === 'latest' || v === 'post'); $('fab').hidden = !d.write || !main;
    $('cav').replaceChildren(face(d.nm || '?')); $('exp').hidden = v !== 'explore'; $('rf').hidden = v !== 'post' || !d.write; $('fhead').hidden = !['tag', 'fan'].includes(v);
    const L = d.live; $('fl1').hidden = !(main && L); if (L) $('fl1t').textContent = L;
    const tl = trends(d); $('tl1').replaceChildren(...trendRows(tl)); $('tl2').replaceChildren(...trendRows(tl)); $('tc').hidden = !tl.length; $('th').hidden = !tl.length || !!q;
    const P = (p, o) => item(p, x, o), Rr = (r, o) => item(r, { ...x, reply: true }, o); let want = [], none = '', pill = 0, total = 0;
    if (v === 'latest' || v === 'following') {
      const items = d.posts.filter(ok).map(p => { const l = (x.rps.get(p.id) || []).filter(r => v === 'latest' || d.fol.has(r.u) || r.u === d.me).sort((a, b) => b.t - a.t), r = l[0], direct = v === 'latest' || d.fol.has(p.u) || p.u === d.me; return direct || r ? { p, t: r ? Math.max(+r.t, direct ? +p.t : 0) : +p.t, by: r && str(r.by) } : null; }).filter(Boolean).sort((a, b) => b.t - a.t);
      if (!cut || scrollY < 120 || $('v-board').hidden) cut = items[0]?.t || 0;
      const vis = items.filter(i => i.t <= cut || i.p.u === d.me); pill = items.length - vis.length; total = vis.length; want = vis.slice(0, limit).map(i => P(i.p, { by: i.by }));
      if (v === 'following' && !vis.length) { const f = top(d, x).filter(f => !d.fol.has(f.u) && f.u !== d.me && f.u !== 'owner').slice(0, 5); none = d.write ? f.length ? 'Follow a few fans and their posts show up here.' : 'Follow fans and their posts show up here. Nobody else has posted yet.' : 'Sign in to follow other fans.'; want = f.map(fanRow); }
    } else if (v === 'explore') {
      const s = low(q); if (s) { const f = [...names.values()].filter(f => low(f.name).includes(s.replace(/^@/, ''))).slice(0, 5); want = [...f.map(fanRow), ...d.posts.filter(p => ok(p) && low(str(p.body)).includes(s)).slice(0, 50).map(p => P(p)), ...d.replies.filter(r => ok(r) && low(str(r.body)).includes(s)).slice(-50).reverse().map(r => Rr(r, { to: str(byId.get(r.p)?.by) }))]; none = want.length ? '' : 'Nothing found for that search.'; }
      else { const w = now() - 7 * 864e5, sc = p => (x.ups.get(p.id) || []).length + 2 * (x.rps.get(p.id) || []).length + 2 * (x.reps.get(p.id) || 0), l = d.posts.filter(p => p.wait === undefined && +p.t > w).map(p => [sc(p), p]).filter(e => e[0]).sort((a, b) => b[0] - a[0]).slice(0, 20); want = l.map(e => P(e[1])); if (l.length) want.unshift(head('Popular this week')); none = l.length ? '' : 'The most liked and talked about posts of the week will show here.'; }
    } else if (v === 'alerts') { want = alerts.map(a => { const e = el('a', 'al' + (a.nu ? ' nu' : '')); e.href = '#post-' + a.id; e.append(el('b', '', a.w), el('span', 'small', ago(a.t)), el('p', 'text', a.s.length > 140 ? a.s.slice(0, 140) + '…' : a.s)); return e; }); none = want.length ? '' : d.write ? 'Replies, mentions, likes and reposts show up here.' : 'Sign in to see your alerts.'; }
    else if (v === 'post') { const p = byId.get(view.id); if (p) { want = [P(p, { one: true })]; $('rf').hidden ||= p.wait !== undefined; const l = d.replies.filter(r => r.p === p.id); $('rl').replaceChildren(); put($('rl'), l.map(r => Rr(r))); } else { put($('rl'), []); $('rf').hidden = true; none = dataSeen ? 'That post can\'t be found. It may have been deleted.' : 'Loading…'; } }
    else if (v === 'tag') { const l = d.posts.filter(p => ok(p) && [...str(p.body).matchAll(TAG)].some(m => low(m[1]) === view.id)); $('fhead').replaceChildren(el('h2', '', '#' + view.id), el('p', 'sub', n1(l.length, 'post'))); want = l.slice(0, 100).map(p => P(p)); if (!l.length) none = 'No posts with this hashtag yet.'; }
    else if (v === 'fan') { const f = names.get(low(view.id)); if (f) { const h = el('div', 'fh'), i = el('div'), lb = d.league.find(e => str(e.name) === f.name); i.append(el('h2', '', f.name), el('p', '', n1(f.posts, 'post') + ', ' + n1(d.fc[f.u] || 0, 'follower')), ...(lb ? [el('p', '', 'Prediction league: ' + n1(lb.pts, 'point') + ', position ' + lb.pos)] : [])); h.append(face(f.name, true), i); const r = el('div', 'row'); if (f.u === d.me) { const a = el('a', 'btn ghost', 'Your account'); a.href = '#account'; r.append(a); } else if (f.u !== 'owner') r.append(followBtn(f.u, f.name)); const t = el('div', 'row tabs'); for (const [k, w] of [['posts', 'Posts'], ['replies', 'Replies']]) { const b = el('button', '', w); b.type = 'button'; b.setAttribute('aria-pressed', sub === k); b.onclick = () => { sub = k; draw(); }; t.append(b); }
        $('fhead').replaceChildren(h, r, t); want = sub === 'posts' ? d.posts.filter(p => ok(p) && (p.u === f.u || (x.rps.get(p.id) || []).some(r => r.u === f.u))).map(p => P(p, p.u === f.u ? {} : { by: f.name })) : d.replies.filter(r => ok(r) && r.u === f.u).reverse().map(r => Rr(r, { to: str(byId.get(r.p)?.by) })); if (!want.length) none = sub === 'posts' ? 'No posts yet.' : 'No replies yet.'; }
      else { $('fhead').replaceChildren(); none = dataSeen ? 'That fan hasn\'t posted yet.' : 'Loading…'; } }
    $('rl').hidden = v !== 'post'; put(box, want); $('fnone').textContent = none; $('fnone').hidden = !none; $('fmore').hidden = !main || total <= limit; $('fnew').hidden = !pill; $('fnew').textContent = 'Show ' + n1(pill, 'new post');
    $('fempty').hidden = v !== 'latest' || d.posts.length > 0 || !dataSeen;
  }
  const head = t => el('h3', 'fs', t);
  const top = (d, x) => [...names.values()].map(f => ({ ...f, s: f.posts + (d.fc[f.u] || 0) * 3 })).sort((a, b) => b.s - a.s);

  // writing
  const auto = (t, cnt, btn) => { const f = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; const n = MAX - size(t.value.trim()); cnt.textContent = n; cnt.classList.toggle('over', n < 0); btn.disabled = !t.value.trim() || n < 0; }; t.addEventListener('input', f); return f; };
  const reset = [auto($('ct'), $('cc'), $('cp')), auto($('rt'), $('rc'), $('rp'))];
  const send = (t, btn, msg, path, data, i) => async e => { e.preventDefault(); const body = t.value.trim(); if (!body || size(body) > MAX) return; btn.disabled = true; msg.textContent = ''; try { await db.doc(path + '/' + uid()).set({ ...data(), body }); t.value = ''; msg.textContent = c.waiting() ? 'Sent. It will show to everyone once the site owner approves it.' : ''; } catch { msg.textContent = c.fail(); } reset[i](); };
  $('comp').onsubmit = send($('ct'), $('cp'), $('cmsg'), 'posts', () => ({}), 0); $('rf').onsubmit = send($('rt'), $('rp'), $('rmsg'), 'replies', () => ({ p: view.id }), 1);
  const compose = text => { if (!D().write) { location.hash = 'account'; return; } const go = () => { view = { v: 'latest' }; draw(); scrollTo(0, 0); const t = $('ct'); if (text) { t.value = text; } t.focus(); reset[0](); }; if (location.hash === '#board') go(); else { location.hash = 'board'; setTimeout(go, 60); } };
  for (const s of ['Who has been Villa\'s best player this season? ', 'Who should we sign in January? #Transfers ', 'What was your first match at Villa Park? ']) { const b = el('button', 'quiet', s.trim()); b.type = 'button'; b.onclick = () => compose(s); $('fstart').append(b); }
  for (const t of ['#MatchDay', '#Transfers', '#Tactics', '#VillaWomen', '#History']) { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { const a = $('ct'); a.value = (a.value.trimEnd() + ' ' + t + ' ').trimStart(); a.focus(); reset[0](); }; $('ctags').append(b); }
  for (const b of $('ftabs').children) b.onclick = () => { view = { v: b.dataset.v }; limit = 30; cut = 0; draw(); };
  $('fab').onclick = () => compose(''); $('fmore').onclick = () => { limit += 30; draw(); }; $('fnew').onclick = () => { cut = Infinity; scrollTo(0, 0); draw(); }; $('fs').oninput = () => { q = $('fs').value.trim(); draw(); };
  $('fback').onclick = () => { if (history.length > 1 && moved) history.back(); else location.hash = 'board'; };
  let moved = false, main = view; addEventListener('scroll', () => { if (location.hash === '#board') keepY = scrollY; }, { passive: true });

  return {
    draw, compose, alerts: () => alerts,
    // called when the address changes. Says whether this page belongs here, and how far down to start.
    open(h) {
      const m = h.match(/^(post|tag|fan)-(.+)$/); if (!m && h !== 'board') { if (['latest', 'following', 'explore', 'alerts'].includes(view.v)) main = view; moved = true; return null; }
      const back = !['latest', 'following', 'explore', 'alerts'].includes(view.v);
      if (!m) { if (back) view = main; draw(); return back ? keepY : 0; }
      if (!back) main = view; let id = m[2]; try { id = decodeURIComponent(id); } catch { } if (m[1] === 'tag') id = low(id); if (view.v !== m[1] || view.id !== id) { sub = 'posts'; $('rt').value = ''; $('rmsg').textContent = ''; reset[1](); } view = { v: m[1], id }; draw(); moved = true; return 0;
    }
  };
}
