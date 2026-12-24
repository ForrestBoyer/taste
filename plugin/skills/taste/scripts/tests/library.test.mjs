// Starting a library, and emptying one: the only command that takes a
// person's taste away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { findLibrary, readAreas } from '../lib/store.mjs';
import { folder, git, newMachine, run, writeRound } from './home.mjs';

const round = {
  id: '2026-01-01-001-opening', context: 'birthday-letter', topics: ['parts/opening'], question: 'Which opening?',
  viewport: { width: 400, height: 300 }, options: [{ id: 'a', file: 'a.html' }], answer: null,
};

test('a library is started, trained in a new area, and emptied only by name, with everything kept in Git', async () => {
  newMachine();
  const root = path.join(folder('new'), 'my-taste');
  assert.equal((await run('library.mjs', 'init', root)).code, 0);
  const library = findLibrary();
  assert.equal(library, path.join(root, 'plugin', 'skills', 'my-taste'));
  assert.deepEqual(readAreas(library).map((area) => area.id), ['everything']);
  assert.equal(git(root, 'status', '--porcelain'), '');

  assert.equal((await run('library.mjs', 'area', 'new', 'letters', '--about', 'Letters to one person')).code, 0);
  assert.match(await fs.readFile(path.join(library, 'SKILL.md'), 'utf8'), /in these areas: letters \(Letters to one person\)/);
  assert.equal((await fs.readFile(path.join(library, 'areas', 'current'), 'utf8')).trim(), 'letters');
  const kept = path.join(await writeRound(library, 'letters', round), 'round.json');

  // What is not committed could not be brought back.
  const early = await run('library.mjs', 'reset', '--confirm', 'my-taste');
  assert.equal(early.code, 1);
  assert.match(early.stderr, /not committed/);
  await fs.access(kept);

  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'Learn');
  const learned = git(root, 'rev-parse', 'HEAD');
  for (const confirm of [[], ['--confirm', 'other-taste']]) {
    const unnamed = await run('library.mjs', 'reset', ...confirm);
    assert.equal(unnamed.code, 1);
    assert.match(unnamed.stderr, /2 area\(s\) \(everything, letters\).*: 1 rounds, 0 notes/);
    assert.equal(git(root, 'rev-parse', 'HEAD'), learned);
    assert.equal(git(root, 'status', '--porcelain'), '');
  }

  assert.equal((await run('library.mjs', 'reset', '--confirm', 'my-taste')).code, 0);
  await assert.rejects(fs.access(path.join(library, 'areas', 'letters')));
  assert.deepEqual(readAreas(library).map((area) => area.id), ['everything']);
  assert.equal(git(root, 'rev-parse', git(root, 'tag', '--list', 'before-reset-*')), learned);
  git(root, 'revert', '--no-edit', 'HEAD');
  assert.equal(JSON.parse(await fs.readFile(kept, 'utf8')).question, 'Which opening?');
});

test('a folder that holds something is never made into a library', async () => {
  const root = folder('full');
  await fs.writeFile(path.join(root, 'mine.txt'), 'mine');
  const { code, stderr } = await run('library.mjs', 'init', root, '--name', 'mine');
  assert.equal(code, 1);
  assert.match(stderr, /is not empty/);
  assert.deepEqual(await fs.readdir(root), ['mine.txt']);
});
