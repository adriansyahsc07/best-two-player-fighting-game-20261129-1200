// Skyline Showdown — Rooftop Duel: a tiny static server for local play (Node 22,
// standard library only). Run `node serve.ts`, then open http://localhost:8080.
// It serves only files under game/, refuses anything outside it, and is a development
// convenience, not a server for the internet.

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = resolve(fileURLToPath(new URL('./game', import.meta.url)));

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

function pickPort(): number {
  const flag = process.argv.indexOf('--port');
  const raw = flag === -1 ? 8080 : Number(process.argv[flag + 1]);
  return Number.isInteger(raw) && raw > 0 && raw < 65536 ? raw : 8080;
}

const port = pickPort();

createServer((req, res) => {
  const rawPath = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
  let cleaned: string;
  try {
    cleaned = decodeURIComponent(rawPath);
  } catch {
    res.writeHead(400);
    res.end('bad request');
    return;
  }
  if (cleaned.endsWith('/')) cleaned += 'index.html';
  const target = resolve(join(gameRoot, normalize(cleaned)));
  if (target !== gameRoot && !target.startsWith(gameRoot + sep)) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  let size: number;
  try {
    const info = statSync(target);
    if (!info.isFile()) throw new Error('not a file');
    size = info.size;
  } catch {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, {
    'content-type': TYPES[extname(target).toLowerCase()] ?? 'application/octet-stream',
    'content-length': size,
    'cache-control': 'no-store',
  });
  createReadStream(target).pipe(res);
}).listen(port, '127.0.0.1', () => {
  console.log(`Skyline Showdown is on http://localhost:${port}`);
});
