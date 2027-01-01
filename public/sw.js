// Lets the site install as an app and open without a signal. It always asks the network first, so updates
// show straight away, and only falls back to the saved copy when offline. Nothing from /api/ is ever saved.
const C = 'site-5', FILES = ['/', '/style.css', '/app.js', '/data.js', '/embed.js', '/social.js', '/mod.js', '/transfers.js', '/flags.js', '/theme.js', '/icon.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const key = e.request.mode === 'navigate' ? '/' : u.pathname;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && FILES.includes(key)) { const copy = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(key, copy))); }
    return r;
  }).catch(async () => (await caches.match(key)) || Response.error()));
});
