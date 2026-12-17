// Serving the site through Tailscale, with a stand-in for its command line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { addressFrom, readRemote, remoteAddress, serveRemote, stopRemote } from '../lib/remote.mjs';

const running = { BackendState: 'Running', Self: { DNSName: 'desk.tail1234.ts.net.' } };

test('the address is the computer\'s tailnet name, over HTTPS', () => {
  assert.deepEqual(addressFrom(running), { address: 'https://desk.tail1234.ts.net/' });
  assert.match(addressFrom({ BackendState: 'NeedsLogin' }).problem, /sign in/);
  assert.match(addressFrom({ BackendState: 'Running', Self: {} }).problem, /MagicDNS/);
});

test('remote turns on, follows the port, and turns off', async () => {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-remote-'));
  process.env.XDG_CONFIG_HOME = home;
  const calls = path.join(home, 'calls');
  const fake = path.join(home, 'tailscale');
  await fs.writeFile(fake, `#!/bin/sh\necho "$@" >> ${calls}\n[ "$1" = status ] && echo '${JSON.stringify(running)}'\nexit 0\n`, { mode: 0o755 });
  process.env.TASTE_TAILSCALE = fake;

  assert.equal(remoteAddress('cards'), null);
  assert.equal(await serveRemote(4747), 'https://desk.tail1234.ts.net/');
  assert.equal(remoteAddress('cards'), 'https://desk.tail1234.ts.net/cards/');
  assert.equal(readRemote().port, 4747);
  assert.equal(await stopRemote(), true);
  assert.equal(readRemote(), null);
  assert.equal(await stopRemote(), false);

  const said = (await fs.readFile(calls, 'utf8')).trim().split('\n');
  assert.deepEqual(said, ['status --json', 'serve --bg --yes http://127.0.0.1:4747', 'serve --https=443 off']);
});
