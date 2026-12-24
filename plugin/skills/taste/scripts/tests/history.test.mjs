import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { makeLibrary, run } from './home.mjs';

const AREAS = [
  { id: 'everything', about: 'Anything at all' },
  { id: 'screens', about: 'Screens', within: ['everything'], guide: 'interfaces' },
];
const round = (id, scope, topic = 'components/toggle') => ({
  id, medium: 'ios', platform: 'mobile', context: 'settings-list', topics: [topic], question: 'Which toggle?',
  options: [{ id: 'a', file: 'a.html', traits: { radius: 'full' } }, { id: 'b', file: 'b.html' }],
  answer: { answeredAt: '2026-01-01T00:00:00.000Z', verdict: 'chosen', chosen: ['b'], shownOrder: ['b', 'a'], scores: { b: 8 }, feedback: { overall: 'Softer', options: { a: 'Too round' }, sketches: { a: 'sketch-a-2.svg' } } },
  ...scope,
});

test('a topic is read with the ideas from the widest in, then its evidence from the closest scope out', async () => {
  const library = await makeLibrary(AREAS, { screens: [
    round('r-1-other-medium', { medium: 'web', platform: 'desktop' }),
    round('r-2-other-platform', { platform: 'tablet' }),
    round('r-3-other-context', { context: 'checkout-form' }),
    round('r-4-same', {}),
    round('r-5-other-topic', {}, 'components/tabs'),
    round('r-6-waiting', { answer: null }),
  ] });
  await fs.writeFile(path.join(library, 'areas', 'everything', 'ideas.md'), 'Widest idea');
  await fs.writeFile(path.join(library, 'areas', 'screens', 'ideas.md'), 'Nearest idea');
  const notes = path.join(library, 'areas', 'screens', 'profiles', 'one', 'notes');
  await fs.mkdir(notes);
  await fs.writeFile(path.join(notes, 'said.md'), '---\ntopics: [components/toggle]\n---\n\nSaid outside a round\n');
  await fs.writeFile(path.join(notes, 'unrelated.md'), '---\ntopics: [components/tabs]\n---\n\nUnrelated\n');

  const { code, stdout } = await run('history.mjs', 'components/toggle', '--medium', 'ios', '--platform', 'mobile', '--context', 'settings-list', '--library', library);
  assert.equal(code, 0);
  assert.deepEqual(stdout.match(/Widest idea|Nearest idea|r-\d-[a-z-]+(?= \()|Said outside a round|Unrelated/g), [
    'Widest idea', 'Nearest idea', 'r-4-same', 'r-3-other-context', 'r-2-other-platform', 'r-1-other-medium', 'Said outside a round',
  ]);
  assert.match(stdout, /Verdict: chose b\n- a \[left, shown 2\] radius=full\n {4}feedback: Too round\n.*\n- b \[CHOSEN 8\/10, shown 1\]/);
  assert.match(stdout, /Overall feedback: Softer/);
  assert.match(stdout, /Sketch of option a: .*r-4-same.sketch-a-2\.svg and .*r-4-same.sketch-a-2\.html/);

  // What a condensed preference does not yet account for: two rounds and a note.
  const preference = path.join(library, 'areas', 'screens', 'profiles', 'one', 'preferences', 'components', 'toggle.md');
  await fs.mkdir(path.dirname(preference), { recursive: true });
  await fs.writeFile(preference, '---\nevidence:\n  - r-1-other-medium\n  - r-4-same\n---\n\nSoft\n');
  const coverage = await run('history.mjs', '--library', library);
  assert.match(coverage.stdout, /^ {2}components\/toggle .*\n.*ios · mobile: 2 rounds \(checkout-form, settings-list\).* — 3 not yet condensed$/m);
});
