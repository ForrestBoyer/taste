// Serving the site remotely through a Cloudflare Tunnel, behind Access.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { exposure, readRemote, remoteAddress, remotePath, stopRemote, tunnelConfig } from '../lib/remote.mjs';

test('the tunnel sends the hostname to the site and nothing else', () => {
  assert.equal(tunnelConfig('abc-123', 'taste.example.com', 4748), [
    'tunnel: abc-123',
    'ingress:',
    '  - hostname: taste.example.com',
    '    service: http://127.0.0.1:4748',
    '  - service: http_status:404',
    '',
  ].join('\n'));
});

async function answering(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { address: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

test('a site that answers anyone is open; one that asks for a sign-in is protected', async () => {
  const open = await answering((request, response) => response.end(JSON.stringify({ taste: true })));
  const access = await answering((request, response) => response.writeHead(302, { location: 'https://team.cloudflareaccess.com/cdn-cgi/access/login' }).end());
  const refused = await answering((request, response) => response.writeHead(403).end());
  const broken = await answering((request, response) => response.writeHead(530).end());
  try {
    assert.equal(await exposure(open.address), 'open');
    assert.equal(await exposure(access.address), 'protected');
    assert.equal(await exposure(refused.address), 'protected');
    assert.equal(await exposure(broken.address), 'down');
    assert.equal(await exposure('http://127.0.0.1:9/'), 'down');
  } finally {
    [open, access, refused, broken].forEach((server) => server.close());
  }
});

test('remote off forgets the tunnel but keeps the hostname', async () => {
  process.env.XDG_CONFIG_HOME = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-remote-'));
  assert.equal(remoteAddress('cards'), null);
  await fs.mkdir(path.dirname(remotePath()), { recursive: true });
  // A process id from before this computer last started is never stopped.
  await fs.writeFile(remotePath(), JSON.stringify({ hostname: 'taste.example.com', tunnelId: 'abc-123', on: { address: 'https://taste.example.com/', port: 4747, pid: process.pid, bootedAt: 0 } }));
  assert.equal(remoteAddress('cards'), 'https://taste.example.com/cards/');
  assert.equal(await stopRemote(), true);
  assert.deepEqual(readRemote(), { hostname: 'taste.example.com', tunnelId: 'abc-123' });
  assert.equal(remoteAddress(), null);
  assert.equal(await stopRemote(), false);
});
