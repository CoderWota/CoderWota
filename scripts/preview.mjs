#!/usr/bin/env node
/** Local, zero-dependency preview. Run with Node 22+: node scripts/preview.mjs [port]. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const CARDS = ['hero', 'tv'];
const ASSETS = new Map(CARDS.flatMap((card) => ['light', 'dark'].map((theme) => {
  const path = `/assets/${card}-${theme}.svg`;
  return [path, new URL(path.slice(1), ROOT)];
})));

const PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Card preview</title>
<style>
  body{margin:0;padding:24px;background:#fff}
  @media (prefers-color-scheme:dark){body{background:#0d1117}}
  main{max-width:880px;margin:0 auto;display:grid;gap:16px}
  img{width:100%;height:auto;display:block}
</style>
<main>
${CARDS.map((card) => `  <picture><source media="(prefers-color-scheme: dark)" srcset="/assets/${card}-dark.svg"><img src="/assets/${card}-light.svg" alt="${card === 'hero' ? 'Profile introduction' : 'Animated seaside station'}"></picture>`).join('\n')}
</main>
</html>
`;

function send(req, res, status, body, type = 'text/plain; charset=utf-8', headers = {}) {
  res.writeHead(status, {
    'content-type': type,
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...headers,
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

/** Return an unbound server; callers choose a local port (0 selects an ephemeral port). */
export function createPreviewServer() {
  return createServer(async (req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return send(req, res, 405, 'Method not allowed\n', undefined, { allow: 'GET, HEAD' });
      }

      // Match paths without URL normalization, which can hide traversal segments.
      const target = req.url ?? '';
      if (!target.startsWith('/') || target.startsWith('//') || target.includes('#')) {
        return send(req, res, 400, 'Bad request\n');
      }
      let pathname;
      try {
        pathname = decodeURIComponent(target.split('?', 1)[0]);
      } catch {
        return send(req, res, 400, 'Bad request\n');
      }
      if (/[\\\u0000-\u001f\u007f]/u.test(pathname)) {
        return send(req, res, 400, 'Bad request\n');
      }
      if (pathname === '/') return send(req, res, 200, PAGE, 'text/html; charset=utf-8');
      const asset = ASSETS.get(pathname);
      if (!asset) return send(req, res, 404, 'Not found\n');
      const body = await readFile(asset);
      return send(req, res, 200, body, 'image/svg+xml');
    } catch (error) {
      const code = /** @type {NodeJS.ErrnoException} */ (error).code;
      const missing = code === 'ENOENT' || code === 'ENOTDIR';
      return send(req, res, missing ? 404 : 500, missing ? 'Not found\n' : 'Internal server error\n');
    }
  });
}

// Importing the module never opens a socket or reads CLI arguments.
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const value = process.argv[2] ?? process.env.PORT ?? '4400';
  const port = /^\d+$/u.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error('Preview port must be an integer between 0 and 65535.');
    process.exitCode = 1;
  } else {
    const server = createPreviewServer();
    server.once('error', (error) => {
      console.error(`Preview failed: ${error.message}`);
      process.exitCode = 1;
    });
    server.listen(port, '127.0.0.1', () => {
      console.log(`Preview: http://127.0.0.1:${server.address()?.port ?? port}/`);
    });
  }
}
