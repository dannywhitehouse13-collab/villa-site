// Runs the site on this computer with a throwaway database, for tests. No installs needed (Node 22.5+).
import { DatabaseSync } from 'node:sqlite';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
export function d1() {
  const db = new DatabaseSync(':memory:');
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }), all: async () => ({ results: db.prepare(sql).all(...a) }), first: async () => db.prepare(sql).get(...a) ?? null, go: () => /^\s*select/i.test(sql) ? { results: db.prepare(sql).all(...a) } : db.prepare(sql).run(...a) });
  return { prepare: s => st(s), batch: async l => l.map(x => x.go()) };
}
const TYPES = { js: 'text/javascript', html: 'text/html', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', png: 'image/png' };
export async function serve(worker, env, port) {
  env.ASSETS = { fetch: async r => { const p = new URL(r.url).pathname; const f = p === '/' ? '/index.html' : p; try { const csp = (await readFile('public/_headers', 'utf8')).match(/Content-Security-Policy: (.*)/)[1]; return new Response(await readFile('public' + f), { headers: { 'content-type': TYPES[f.split('.').pop()] || 'text/plain', 'content-security-policy': csp } }); } catch { return new Response('Not found', { status: 404 }); } } };
  const s = http.createServer(async (q, a) => {
    const b = []; for await (const c of q) b.push(c);
    const h = new Headers(Object.entries(q.headers).map(([k, v]) => [k, String(v)])); h.set('cf-connecting-ip', q.headers['x-test-ip'] || '1.1.1.1');
    const r = await worker.fetch(new Request(`http://localhost:${port}${q.url}`, { method: q.method, headers: h, body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(b) }), env, { waitUntil: p => { env.last = p; } });
    a.writeHead(r.status, Object.fromEntries(r.headers)); a.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise(r => s.listen(port, r)); return s;
}
