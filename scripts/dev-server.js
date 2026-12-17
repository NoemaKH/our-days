// Local preview: serves public/ and the API with Vercel-style req/res helpers.
// Binds 127.0.0.1 only. Without DATABASE_URL the API uses the in-memory store.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import handler from '../api/couple.js';

// The Content-Security-Policy production sends (from vercel.json), so local runs and the e2e meet the same rules.
// TEST_CSP drops frame-ancestors (production still sends it): the e2e runs the app inside iframes.
export const CSP = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
export const TEST_CSP = CSP.replace(/;\s*frame-ancestors[^;]*/, '');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
export function wrap(res) {
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); return res; };
  return res;
}
export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/couple') {
    let body = ''; for await (const c of req) body += c;
    try { req.body = body ? JSON.parse(body) : undefined; } catch { req.body = undefined; }
    return handler(req, wrap(res));
  }
  const p = path.join(root, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname).replace(/^[/\\]+/, ''));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('Content-Type', TYPES[path.extname(p)] || 'application/octet-stream');
  if (path.extname(p) === '.html') res.setHeader('Content-Security-Policy', TEST_CSP);
  fs.createReadStream(p).pipe(res);
});
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = +process.env.PORT || 5178;
  server.listen(port, '127.0.0.1', () => console.log(`Our days at http://127.0.0.1:${port}`));
}
