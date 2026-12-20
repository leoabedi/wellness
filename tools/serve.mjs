// Local dev server for docs/. Not shipped.
// With ?seed=<scenario> it injects tools/seed.js, which fills localStorage with
// clearly synthetic sample data so screens can be inspected. The shipped app never has this.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..', 'docs');
const PORT = +process.env.PORT || 5173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    // Dev-only: an image that answers late keeps the page's load event (and so a screenshot) waiting.
    if (url.pathname === '/__delay.gif') {
      await new Promise((r) => setTimeout(r, Math.min(+url.searchParams.get('ms') || 3000, 15000)));
      res.writeHead(200, { 'Content-Type': 'image/gif', 'Cache-Control': 'no-store' });
      res.end(Buffer.from('R0lGODlhAQABAAAAACw=', 'base64')); return;
    }
    if (url.pathname === '/__seed.js') {
      res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
      return res.end(await readFile(join(here, 'seed.js')));
    }
    let p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (p.includes('..')) throw new Error('bad path');
    let body = await readFile(join(ROOT, p));
    if (p === '/index.html' && url.searchParams.has('seed')) {
      const sc = JSON.stringify(url.searchParams.get('seed'));
      body = Buffer.from(body.toString().replace('<link rel="manifest"', `<script>window.__SEED=${sc}</script><script src="/__seed.js"></script>\n<link rel="manifest"`));
    }
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('not found');
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}/`));
