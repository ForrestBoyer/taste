import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUIDES } from '../lib/store.mjs';

const server = fileURLToPath(new URL('../server.mjs', import.meta.url));

// A site of its own, away from this machine's, with one tab.
async function site(t, guide) {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-site-'));
  const library = path.join(home, 'library');
  const profile = path.join(library, 'areas', 'screens', 'profiles', 'one');
  await fs.mkdir(path.join(profile, 'components'), { recursive: true });
  await fs.writeFile(path.join(library, 'areas.json'), JSON.stringify({ areas: [{ id: 'everything', about: 'Anything at all' }, { id: 'screens', about: 'Screens', within: ['everything'], ...(guide ? { guide } : {}) }] }));
  await fs.writeFile(path.join(profile, 'components', 'toggle.html'), '<!doctype html><html><head><title>Toggle</title><meta name="group" content="Fields"><meta name="devices" content="mobile"></head></html>');
  await fs.mkdir(path.join(home, 'config', 'taste'), { recursive: true });
  await fs.writeFile(path.join(home, 'config', 'taste', 'library'), library);
  await fs.mkdir(path.join(library, 'tabs', 'kit'), { recursive: true });
  await fs.writeFile(path.join(library, 'tabs', 'kit', 'tab.json'), JSON.stringify({ name: 'kit', area: 'screens', profile: 'one' }));
  const port = 20_000 + Math.floor(Math.random() * 20_000);
  const child = spawn(process.execPath, [server, '--port', String(port)], { env: { ...process.env, XDG_CONFIG_HOME: path.join(home, 'config') }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => child.kill());
  await new Promise((resolve, reject) => {
    child.stdout.once('data', resolve);
    child.once('exit', () => reject(new Error('The site did not start')));
  });
  return (at) => fetch(`http://127.0.0.1:${port}/kit/${at}`, { redirect: 'manual' });
}

test('Library shows the components, in areas with a playground, also at the old Kitchen sink address', async (t) => {
  const get = await site(t, Object.keys(GUIDES).find((name) => GUIDES[name].playground));
  for (const at of ['library', 'kitchen-sink']) {
    const response = await get(at);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /window\.stageData = \[\{"id":"toggle","name":"Toggle","group":"Fields"/);
    assert.match(html, /<a href="library" aria-current="page">/);
    assert.doesNotMatch(html, /Kitchen sink/);
    for (const [, src] of html.matchAll(/(?:src|href)="\/([a-z-]+\.(?:js|css))"/g)) assert.equal((await get(`../${src}`)).status, 200, src);
  }
});

test('an area without a playground has neither', async (t) => {
  const get = await site(t);
  for (const at of ['library', 'kitchen-sink']) assert.equal((await get(at)).headers.get('location'), '/kit/');
  assert.doesNotMatch(await (await get('')).text(), /Kitchen sink/);
});
