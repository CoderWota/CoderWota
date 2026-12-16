import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { request } from 'node:http';
import { after, before, test } from 'node:test';
import { createPreviewServer } from '../scripts/preview.mjs';

let server;
let port;

before(async () => {
  server = createPreviewServer();
  assert.equal(server.listening, false, 'the factory must not bind a socket');
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  port = server.address().port;
});

after(async () => {
  if (server?.listening) await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

// Raw request targets preserve malformed escapes and dot segments for the server.
function get(path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method, agent: false }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.setTimeout(3000, () => req.destroy(new Error('Preview request timed out')));
    req.end();
  });
}

test('root serves responsive light/dark card markup without caching', async () => {
  const response = await get('/');
  assert.equal(response.status, 200);
  assert.equal(response.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.headers['x-content-type-options'], 'nosniff');
  const html = response.body.toString();
  assert.match(html, /<!doctype html>/u);
  assert.match(html, /prefers-color-scheme: dark/u);
  for (const card of ['hero', 'tv']) for (const theme of ['light', 'dark']) {
    assert.ok(html.includes(`/assets/${card}-${theme}.svg`));
  }
  assert.equal((await get('/?refresh=1')).status, 200);
});

test('all four explicit SVG routes serve their actual repository bytes', async () => {
  for (const card of ['hero', 'tv']) for (const theme of ['light', 'dark']) {
    const path = `/assets/${card}-${theme}.svg`;
    const expected = await readFile(new URL(`..${path}`, import.meta.url));
    const response = await get(`${path}?v=preview`);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers['content-type'], 'image/svg+xml', path);
    assert.equal(response.headers['cache-control'], 'no-store', path);
    assert.deepEqual(response.body, expected, path);
    assert.equal(Number(response.headers['content-length']), expected.length, path);
  }
});

test('HEAD has GET metadata and no response body', async () => {
  for (const path of ['/', '/assets/hero-light.svg', '/missing']) {
    const head = await get(path, 'HEAD');
    const full = await get(path);
    assert.equal(head.status, full.status, path);
    assert.equal(head.headers['content-type'], full.headers['content-type'], path);
    assert.equal(head.headers['content-length'], full.headers['content-length'], path);
    assert.equal(head.body.length, 0, path);
  }
});

test('unwanted files and traversal paths cannot escape the route allowlist', async () => {
  const paths = [
    '/README.md', '/package.json', '/scripts/preview.mjs', '/.git/config',
    '/.claude/launch.json', '/preview.html', '/assets/', '/assets/nope.svg',
    '/assets/hero-light.svg/extra', '/assets/HERO-light.svg',
    '/../assets/hero-light.svg', '/assets/../assets/hero-light.svg',
    '/%2e%2e/assets/hero-light.svg', '/assets/%2e%2e/assets/hero-light.svg',
    '/%252e%252e/package.json', '/assets%252fhero-light.svg',
  ];
  for (const path of paths) assert.equal((await get(path)).status, 404, path);
});

test('malformed targets return 400 and subsequent valid requests still work', async () => {
  const paths = [
    '/%', '/%2', '/%GG', '/%C0%AF', '/%ED%A0%80', '/%E0%A4%A',
    '/%00', '/%0a', '/%7f', '/assets%5chero-light.svg',
    '//example.invalid/assets/hero-light.svg', 'http://example.invalid/', '/#fragment',
  ];
  for (const path of paths) {
    assert.equal((await get(path)).status, 400, path);
    assert.equal((await get('/')).status, 200, `server survives ${path}`);
  }
});

test('unsupported methods return 405 with the supported methods', async () => {
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'TRACE']) {
    const response = await get('/', method);
    assert.equal(response.status, 405, method);
    assert.equal(response.headers.allow, 'GET, HEAD', method);
  }
  assert.equal((await get('/')).status, 200);
});
