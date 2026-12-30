// A stand-in for the customer's server: opens a session with the secret key
// and serves a page that mounts the SDK with the client token. Never put the
// secret key in the page.
//   VERIFNER_API_KEY=vn_test_… node example/server.mjs
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = process.env.VERIFNER_API_URL ?? 'https://api.verifner.com';
const KEY = process.env.VERIFNER_API_KEY;
const PORT = Number(process.env.PORT ?? 3000);
if (!KEY) {
  console.error('set VERIFNER_API_KEY to a vn_test_… key from the VerifNer console, API keys page');
  process.exit(1);
}
const here = path.dirname(fileURLToPath(import.meta.url));

http
  .createServer(async (req, res) => {
    if (req.url === '/verifner.iife.js') {
      res.writeHead(200, { 'content-type': 'text/javascript' }).end(await readFile(path.join(here, '..', 'dist', 'verifner.iife.js')));
      return;
    }
    if (req.url === '/favicon.svg') {
      res.writeHead(200, { 'content-type': 'image/svg+xml' }).end(await readFile(path.join(here, 'favicon.svg')));
      return;
    }
    if (req.url?.startsWith('/session/')) {
      // Server-side status check, what a real backend would poll or get by webhook.
      const r = await fetch(`${API}/v1/sessions/${req.url.slice(9)}`, { headers: { authorization: `Bearer ${KEY}` } });
      res.writeHead(r.status, { 'content-type': 'application/json' }).end(await r.text());
      return;
    }
    const r = await fetch(`${API}/v1/sessions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ reference: `demo-${Date.now()}` }),
    });
    if (!r.ok) {
      res.writeHead(502).end(`could not open a session: ${r.status} ${await r.text()}`);
      return;
    }
    const s = await r.json();
    const html = (await readFile(path.join(here, 'index.html'), 'utf8'))
      .replaceAll('__SESSION_ID__', s.id)
      .replaceAll('__CLIENT_TOKEN__', s.client_token)
      .replaceAll('__API_URL__', API);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
  })
  .listen(PORT, () => console.log(`example on http://localhost:${PORT}  (API ${API})`));
