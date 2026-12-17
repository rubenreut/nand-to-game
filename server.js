// Tiny static file server for the browser page. No dependencies.
// Usage: npm start, then open http://127.0.0.1:4280

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 4280;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const allowed = ['web/', 'src/'];

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1);
  if (path === '') path = 'web/index.html';
  path = normalize(path);
  if (req.method !== 'GET' || !allowed.some((dir) => path.startsWith(dir)) || path.includes('..')) {
    res.writeHead(404).end('not found');
    return;
  }
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`nand-to-game running at http://127.0.0.1:${port}`));
