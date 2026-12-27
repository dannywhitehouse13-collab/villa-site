// The owner's moderation tools, and the box fans use to report a post.
// Everything fans wrote goes in with textContent. The server checks every action again.
import { link } from './embed.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const str = v => typeof v === 'string' ? v : '', n1 = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
export const WHY = ['Abuse or hate', 'Threat or danger', 'Sexual content', 'Spam or scam', 'Private details', 'Something else'];
const btn = (t, go, c = 'quiet') => { const b = el('button', c, t); b.type = 'button'; b.onclick = () => go(b); return b; };

export function moderation(c) {
  const { call, poll, ago, now, fmt } = c, D = () => c.data(), box = $('md');
  let tab = 'queue', B = null, q = '', busy = 0;
  const when = t => fmt(new Date(t), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const say = m => { $('mst').textContent = m; if (m) setTimeout(() => { if ($('mst').textContent === m) $('mst').textContent = ''; }, 5000); };
  async function load() { const id = ++busy; try { const r = await fetch('/api/mod?q=' + encodeURIComponent(q)); if (!r.ok) throw 0; const j = await r.json(); if (id === busy) { B = j; draw(true); } } catch { if (id === busy) say('That didn\'t load. Check your connection.'); } }
  async function run(o, done) { await call('admin', o); await poll(); if (B || !$('v-owner').hidden) await load(); if (done) say(done); }
  const quick = (o, done) => async b => { const was = b.textContent; b.disabled = true; try { await run(o, done); } catch (e) { say(e.message); b.textContent = $('v-owner').hidden ? e.message : was; } b.disabled = false; };

  // One box for anything that needs a reason or a second look
  function ask({ title, text, why, msg, hours, go, yes, done }) {
    const f = el('form'), er = el('p', 'small'), ok = el('button', '', yes); er.setAttribute('role', 'alert'); f.append(el('h2', '', title)); if (text) f.append(el('p', 'sub', text));
    let r = '', h = 24; const pick = (l, set, cur) => { const w = el('div', 'row pk'); for (const [k, t] of l) { const b = btn(t, () => { set(k); for (const x of w.children) x.setAttribute('aria-pressed', x === b); }); b.setAttribute('aria-pressed', k === cur); w.append(b); } return w; };
    if (hours) f.append(el('p', 'lb', 'For how long?'), pick([[1, '1 hour'], [24, '1 day'], [168, '7 days'], [720, '30 days']], k => h = k, 24));
    if (why) f.append(el('p', 'lb', 'Reason'), pick(WHY.map(w => [w, w]), k => r = k));
    let ta = null; if (msg) { const l = el('label', 'lb', msg); ta = el('textarea'); ta.rows = 2; ta.maxLength = 300; ta.id = 'mdt'; l.htmlFor = 'mdt'; f.append(l, ta); }
    const w = el('div', 'row'); w.append(ok, btn('Cancel', () => box.close())); f.append(er, w);
    f.onsubmit = async e => { e.preventDefault(); ok.disabled = true; er.textContent = ''; try { await go({ ...(r ? { why: r } : {}), ...(ta?.value.trim() ? { say: ta.value.trim() } : {}), ...(hours ? { hours: h } : {}) }); box.close(); if (done) c.toast(done); } catch (x) { er.textContent = x.message; } ok.disabled = false; };
    box.replaceChildren(f); box.showModal();
  }
  box.onclick = e => { if (e.target === box) box.close(); };
  const act = (o, t) => ask({ ...t, go: x => run({ ...o, ...x }) });
  const fanActs = (u, name, path) => { const o = path ? { path } : { u }, m = 'Add a message (optional)'; return [
    btn('Warn', () => act({ ...o, do: 'warn' }, { title: 'Warn ' + name, text: 'They see this at the top of the site next time they visit.', why: 1, msg: 'Your message', yes: 'Send warning', done: 'Warning sent.' })),
    btn('Time out', () => act({ ...o, do: 'timeout' }, { title: 'Time out ' + name, text: 'They can still read, but can\'t post, reply or repost.', hours: 1, why: 1, msg: m, yes: 'Time out', done: name + ' is timed out.' })),
    btn('Ban', () => act({ ...o, do: 'ban' }, { title: 'Ban ' + name + '?', text: 'This closes their account and hides everything they posted. You can undo it for 30 days.', why: 1, yes: 'Ban', done: name + ' is banned.' }), 'quiet red')]; };

  // buttons under a post, wherever the owner sees it
  function tools(x, path) {
    const w = el('span', 'row'), col = path.split('/')[0], own = x.u === 'owner', name = str(x.by), pin = D().site.pin; w.style.marginTop = '0';
    if (x.wait !== undefined || x.rep) w.append(btn(x.rep ? 'Keep it' : 'Approve', quick({ do: 'approve', path }, x.rep ? 'Kept.' : 'Approved.'), ''));
    if (col === 'predictions') { if (!own) w.append(...fanActs(x.u, name, path).slice(2)); return w; }
    if (!own) w.append(btn('Remove', () => act({ do: 'remove', path }, { title: 'Remove this post?', text: name + ' is told it was removed. You can put it back for 30 days.', why: 1, msg: 'Add a message (optional)', yes: 'Remove', done: 'Removed.' })), ...fanActs(x.u, name, path));
    if (col === 'posts' && x.wait === undefined) w.append(btn(pin === x.id ? 'Unpin' : 'Pin to top', quick({ do: 'pin', path })), btn(x.lock ? 'Open replies' : 'Close replies', quick({ do: 'lock', path })));
    return w;
  }
  const userTools = f => { const w = el('div', 'row'); w.append(...fanActs(f.u, f.name), btn('Fan record', () => { tab = 'fans'; q = f.name; $('mq').value = q; location.hash = 'owner'; if (location.hash === '#owner') open(); })); return w; };
  function report(path) { const f = el('form'), er = el('p', 'small'), w = el('div', 'pk2'); er.setAttribute('role', 'alert'); f.append(el('h2', '', 'Report this post'), el('p', 'sub', 'What\'s wrong with it? The site owner will check it.')); for (const y of WHY) w.append(btn(y, async b => { b.disabled = true; try { await call('report', { path, why: y }); f.replaceChildren(el('h2', '', 'Thanks for reporting it'), el('p', 'sub', y === 'Threat or danger' ? 'The site owner will check it. If someone is in danger right now, call 999.' : 'The site owner will check it.'), btn('Done', () => box.close(), '')); } catch (e) { er.textContent = e.message; b.disabled = false; } })); f.append(w, er, btn('Cancel', () => box.close())); f.onsubmit = e => e.preventDefault(); box.replaceChildren(f); box.showModal(); }

  const queue = d => [['posts', d.posts], ['replies', d.replies], ['chat', d.chat], ['pics', d.pics], ['predictions', d.preds.filter((p, i) => p.wait !== undefined && d.preds.findIndex(z => z.u === p.u && z.wait !== undefined) === i)]].flatMap(([k, l]) => l.filter(x => x.wait !== undefined || x.rep).map(x => [k, x]))
    .sort((a, b) => /Threat/.test(b[1].why) - /Threat/.test(a[1].why) || (b[1].rep || 0) - (a[1].rep || 0) || a[1].t - b[1].t);
  const KIND = { posts: 'Post', replies: 'Reply', chat: 'Match chat', pics: 'Shared link', predictions: 'Name for the leaderboard' };
  function qCard([k, x], d) {
    const a = el('article', 'mc'), t = el('div', 'mh'), p = k === 'replies' && d.posts.find(p => p.id === x.p); t.append(el('b', '', str(x.by)), el('span', 'small', KIND[k] + ', ' + ago(+x.t))); a.append(t);
    a.append(el('p', 'tag' + (x.rep ? ' hot' : ''), x.rep ? 'Reported by ' + n1(x.rep, 'person').replace('persons', 'people') + (x.why ? ': ' + x.why.split(',').join(', ').toLowerCase() : '') + (x.wait === 2 ? '. Hidden for now' : '. Still showing') : x.held ? 'Held for a blocked word: ' + x.held : k === 'predictions' ? 'Approve this name so it can show' : 'Waiting for approval'));
    if (p) a.append(el('p', 'small', 'Replying to: ' + str(p.body).slice(0, 100))); if (k !== 'predictions') a.append(el('p', 'text', k === 'pics' ? str(x.cap) || 'No caption' : str(x.body)));
    if (k === 'pics') { const g = link(x.url); if (g) { const l = el('a', '', g.url); l.href = g.url; l.rel = 'noopener nofollow ugc'; l.target = '_blank'; l.style.overflowWrap = 'anywhere'; a.append(l); } }
    a.append(tools(x, k + '/' + x.id)); return a;
  }
  const none = t => el('p', 'sub', t);
  function fanCard(f) {
    const a = el('article', 'mc'), t = el('div', 'mh'), l = el('a', '', f.name), w = el('div', 'row'), s = f.ban ? 'Banned' : f.until ? 'Timed out until ' + when(f.until) : f.ok === 1 ? 'Approved' : 'New, posts wait for approval'; l.href = '#fan-' + encodeURIComponent(f.name); t.append(l, el('span', 'small', 'Joined ' + ago(f.t)));
    a.append(t, el('p', 'tag' + (f.ban || f.until ? ' hot' : ''), s), el('p', 'small', [n1(f.posts, 'post'), f.gone + ' removed', n1(f.warns, 'warning')].join(', ')));
    if (f.ban) w.append(btn('Lift ban', quick({ do: 'unban', u: f.u }, 'Ban lifted. Their posts are back.'))); else { if (f.until) w.append(btn('End time out', quick({ do: 'untimeout', u: f.u }, 'Time out ended.'))); w.append(btn(f.ok === 1 ? 'Check their posts first' : 'Let them post freely', quick({ do: f.ok === 1 ? 'untrust' : 'trust', u: f.u }, 'Saved.')), ...fanActs(f.u, f.name)); if (f.posts) w.append(btn('Remove all posts', () => act({ do: 'clear', u: f.u }, { title: 'Remove all of ' + f.name + '\'s posts?', text: 'You can put them back one at a time for 30 days.', why: 1, yes: 'Remove all', done: 'Removed.' }), 'quiet red')); }
    a.append(w); return a;
  }
  const goneCard = r => { const a = el('article', 'mc'), t = el('div', 'mh'), w = el('div', 'row'); t.append(el('b', '', str(r.by)), el('span', 'small', 'Removed ' + ago(r.rt))); a.append(t, el('p', 'text', str(r.text))); if (r.ban) a.append(el('p', 'small', 'Hidden because they\'re banned. Lift the ban to put it back.')); else w.append(btn('Put it back', quick({ do: 'restore', path: r.path }, 'It\'s back up.'))); w.append(btn('Delete for good', () => act({ do: 'purge', path: r.path }, { title: 'Delete this for good?', text: 'This can\'t be undone. If it could be a crime, note the username, time and words first.', yes: 'Delete for good', done: 'Deleted.' }), 'quiet red')); a.append(w); return a; };
  const logRow = l => { const a = el('div', 'lgr'); a.append(el('b', '', l.act + (l.name ? ': ' + l.name : '')), el('span', 'small', when(l.t) + (l.why ? ', ' + l.why.toLowerCase() : ''))); if (l.text) a.append(el('p', 'small', l.text)); return a; };
  const count = () => { const d = D(); return d.owner ? queue(d).length + d.msgs.length : 0; };

  let sig = '', filled = false;
  function draw(force) {
    const d = D(), Q = d.owner ? queue(d) : [], tot = count(); for (const e of document.querySelectorAll('.mcn')) { e.textContent = tot > 99 ? '99+' : tot || ''; e.hidden = !tot; } for (const e of document.querySelectorAll('[data-go=mod]')) e.hidden = !d.owner; if (!d.owner) { B = null; filled = false; sig = ''; return; }
    for (const b of $('mtabs').children) { b.setAttribute('aria-pressed', b.dataset.p === tab); const n = b.dataset.p === 'queue' ? Q.length : b.dataset.p === 'msgs' ? d.msgs.length : 0; b.querySelector('span')?.replaceChildren(n || ''); } for (const p of document.querySelectorAll('.mp')) p.hidden = p.dataset.p !== tab;
    const k = JSON.stringify([Q.map(([c, x]) => [c, x.id, x.wait, x.rep, x.why, x.lock]), d.msgs.map(m => m.id), d.site.pin]); if (k === sig && !force) return; sig = k;
    $('oq').replaceChildren(...(Q.length ? Q.map(e => qCard(e, d)) : [none('All clear. Nothing needs checking.')]));
    $('omsg').replaceChildren(...(d.msgs.length ? d.msgs.map(m => { const a = el('article', 'mc'), t = el('div', 'mh'), w = el('div', 'row'); t.append(el('b', '', str(m.kind)), el('span', 'small', ago(+m.t))); w.append(btn('Done, delete it', quick({ do: 'msgdone', id: m.id }, 'Deleted.'))); a.append(t, el('p', 'text', str(m.body)), el('p', 'small', m.reply ? 'Reply to: ' + str(m.reply) : 'No reply asked for.'), w); return a; }) : [none('No messages.')]));
    if (!B) return; const s = B.stats;
    $('mstat').replaceChildren(...[[Q.length, 'to check'], [s.fans, 'fans'], [s.joined, 'joined this week'], [s.posts, 'posts today']].map(([n, t]) => { const e = el('div'); e.append(el('b', '', n), t); return e; }));
    $('mfans').replaceChildren(...(B.fans.length ? B.fans.map(fanCard) : [none(q ? 'No fan has that name.' : 'Nobody has joined yet.')])); $('mgone').replaceChildren(...(B.removed.length ? B.removed.map(goneCard) : [none('Nothing has been removed.')])); $('mlog').replaceChildren(...(B.log.length ? B.log.map(logRow) : [none('Nothing yet. Everything you do here is listed, with the date and reason.')]));
    if (!filled) { filled = true; for (const k of ['hold', 'pause', 'nojoin']) $('s-' + k).checked = B.set[k]; $('s-slow').value = B.set.slow; $('s-notice').value = B.set.notice; $('s-words').value = B.set.words.join('\n'); $('pn').value = B.profile.name === 'Site owner' ? '' : B.profile.name; $('pb').value = B.profile.bio; }
  }
  for (const b of $('mtabs').children) b.onclick = () => { tab = b.dataset.p; draw(); };
  let st = 0; $('mq').oninput = () => { q = $('mq').value.trim(); clearTimeout(st); st = setTimeout(load, 300); };
  const form = (id, get, m) => $(id).onsubmit = async e => { e.preventDefault(); const b = $(id).querySelector('button'), o = $(id).querySelector('[role=status]'); b.disabled = true; o.textContent = ''; try { await call('admin', get()); filled = false; await poll(); await load(); o.textContent = m; } catch (x) { o.textContent = x.message; } b.disabled = false; };
  form('sform', () => ({ do: 'settings', hold: $('s-hold').checked, pause: $('s-pause').checked, nojoin: $('s-nojoin').checked, slow: +$('s-slow').value, notice: $('s-notice').value }), 'Saved.');
  form('wform', () => ({ do: 'settings', words: $('s-words').value.split(/[\n,]/) }), 'Saved.');
  form('pform', () => ({ do: 'profile', name: $('pn').value.trim(), bio: $('pb').value }), 'Saved. This is how fans see you now.');
  $('pv1').onclick = () => location.hash = 'fan-' + encodeURIComponent(D().site.owner.name);
  const open = t => { if (t) tab = t; if (!D().owner) return; draw(true); load(); };
  addEventListener('hashchange', () => { if (location.hash === '#owner') open(); });
  return { draw, tools, userTools, report, count, open };
}
