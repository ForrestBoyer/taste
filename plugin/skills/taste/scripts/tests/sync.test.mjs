// Two machines, each with its own clone of one library, kept the same
// through the remote.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { repositoryOf, tabsDir } from '../lib/store.mjs';
import { pullLibrary, share } from '../lib/sync.mjs';

// Git may give a file back with other line endings.
const read = async (file) => (await fs.readFile(file, 'utf8')).trim();
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

async function machines() {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-sync-'));
  const remote = path.join(home, 'remote.git');
  git(home, 'init', '-q', '--bare', '-b', 'main', remote);
  const clone = (name) => {
    const root = path.join(home, name);
    git(home, 'clone', '-q', remote, root);
    git(root, 'config', 'user.name', 'Taste');
    git(root, 'config', 'user.email', 'taste@example.com');
    git(root, 'checkout', '-q', '-B', 'main');
    return root;
  };
  const first = clone('first');
  const library = path.join(first, 'plugin', 'skills', 'mine');
  await fs.mkdir(library, { recursive: true });
  await fs.writeFile(path.join(library, 'areas.json'), '{}\n');
  git(first, 'add', '-A');
  git(first, 'commit', '-q', '-m', 'Start');
  git(first, 'push', '-q', '-u', 'origin', 'main');
  const second = clone('second');
  return { first, second, library, there: path.join(second, 'plugin', 'skills', 'mine') };
}

test('tabs are kept at the root of the library\'s repository, outside the library', async () => {
  const { first, library } = await machines();
  assert.equal(repositoryOf(library), path.resolve(first));
  assert.equal(tabsDir(library), path.join(path.resolve(first), 'tabs'));
});

test('what is shared reaches the other machine, and nothing else that was staged', async () => {
  const { first, library, there } = await machines();
  const tab = path.join(first, 'tabs', 'kitchen');
  await fs.mkdir(tab, { recursive: true });
  await fs.writeFile(path.join(tab, 'tab.json'), '{"name":"kitchen"}\n');
  // An agent's file, staged but not its to share.
  await fs.writeFile(path.join(library, 'ideas.md'), 'half written\n');
  git(first, 'add', path.join(library, 'ideas.md'));
  assert.equal(await share(library, [tab], 'Open the tab kitchen'), true);
  assert.equal(await share(library, [tab], 'Open the tab kitchen'), false);
  assert.match(git(first, 'status', '--porcelain'), /^A {2}plugin\/skills\/mine\/ideas\.md$/m);
  assert.equal(await pullLibrary(there), true);
  assert.equal(await read(path.join(tabsDir(there), 'kitchen', 'tab.json')), '{"name":"kitchen"}');
  await assert.rejects(fs.access(path.join(there, 'ideas.md')));
  // Closing the tab there closes it here.
  await fs.rm(path.join(tabsDir(there), 'kitchen'), { recursive: true });
  assert.equal(await share(there, [path.join(tabsDir(there), 'kitchen')], 'Close the tab kitchen'), true);
  await pullLibrary(library);
  await assert.rejects(fs.access(tab));
});

test('a push the remote refuses is merged and pushed again', async () => {
  const { first, second, library, there } = await machines();
  await fs.writeFile(path.join(library, 'a.json'), 'a\n');
  await fs.writeFile(path.join(there, 'b.json'), 'b\n');
  assert.equal(await share(library, [path.join(library, 'a.json')], 'Here'), true);
  assert.equal(await share(there, [path.join(there, 'b.json')], 'There'), true);
  await pullLibrary(library);
  assert.equal(await read(path.join(library, 'b.json')), 'b');
  assert.equal(git(first, 'rev-parse', 'HEAD'), git(second, 'rev-parse', 'HEAD'));
});

test('a path outside the repository, or a library in none, is left alone', async () => {
  const { library } = await machines();
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-outside-'));
  await fs.writeFile(path.join(outside, 'work.json'), '{}\n');
  assert.equal(await share(library, [path.join(outside, 'work.json')], 'Outside'), false);
  assert.equal(await share(outside, [path.join(outside, 'work.json')], 'No repository'), false);
  assert.equal(await pullLibrary(outside), false);
});
