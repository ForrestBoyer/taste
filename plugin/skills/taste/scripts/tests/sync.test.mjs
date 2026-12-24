// Two machines, each with its own clone of one library, kept the same
// through the remote.
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { repositoryOf, tabsDir } from '../lib/store.mjs';
import { pullLibrary, share } from '../lib/sync.mjs';
import { folder, git } from './home.mjs';

// Git may give a file back with other line endings.
const read = async (file) => (await fs.readFile(file, 'utf8')).trim();
const libraryIn = (root) => path.join(root, 'plugin', 'skills', 'mine');

// Made once and copied for each test: the clones find the remote beside
// them.
let made;
before(async () => {
  made = folder('made');
  git(made, 'init', '-q', '--bare', '--template=', 'remote.git');
  const first = path.join(made, 'first');
  git(made, 'clone', '-q', '--template=', 'remote.git', first);
  git(first, 'remote', 'set-url', 'origin', '../remote.git');
  await fs.mkdir(libraryIn(first), { recursive: true });
  await fs.writeFile(path.join(libraryIn(first), 'areas.json'), '{}\n');
  git(first, 'add', '-A');
  git(first, 'commit', '-q', '-m', 'Start');
  git(first, 'push', '-q', '-u', 'origin', 'HEAD:main');
  await fs.cp(first, path.join(made, 'second'), { recursive: true });
});

async function machines() {
  const home = folder('machines');
  await fs.cp(made, home, { recursive: true });
  const first = path.join(home, 'first');
  const second = path.join(home, 'second');
  return { first, second, library: libraryIn(first), there: libraryIn(second) };
}

test('what is shared reaches the other machine, and nothing else that was staged', async () => {
  const { first, library, there } = await machines();
  // Tabs are at the root of the library's repository, outside the library.
  assert.equal(repositoryOf(library), path.resolve(first));
  assert.equal(tabsDir(library), path.join(path.resolve(first), 'tabs'));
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

test('two machines that changed one file each keep their own, with no merge left half done', async (t) => {
  const { second, library, there } = await machines();
  const said = t.mock.method(console, 'error', () => {});
  await fs.writeFile(path.join(library, 'areas.json'), 'here\n');
  await fs.writeFile(path.join(there, 'areas.json'), 'there\n');
  assert.equal(await share(library, [path.join(library, 'areas.json')], 'Here'), true);
  assert.equal(await share(there, [path.join(there, 'areas.json')], 'There'), false);
  assert.equal(await pullLibrary(there), false);
  assert.equal(said.mock.callCount(), 2);
  assert.equal(await read(path.join(there, 'areas.json')), 'there');
  assert.equal(git(second, 'log', '-1', '--format=%s'), 'There');
  assert.equal(git(second, 'status', '--porcelain'), '');
  await assert.rejects(fs.access(path.join(second, '.git', 'MERGE_HEAD')));
});

test('a path outside the repository, or a library in none, is left alone', async () => {
  const { first, library } = await machines();
  const outside = folder('outside');
  const file = path.join(outside, 'work.json');
  await fs.writeFile(file, '{}\n');
  assert.equal(await share(library, [file], 'Outside'), false);
  assert.equal(git(first, 'log', '-1', '--format=%s'), 'Start');
  assert.equal(await share(outside, [file], 'No repository'), false);
  assert.equal(await pullLibrary(outside), false);
});
