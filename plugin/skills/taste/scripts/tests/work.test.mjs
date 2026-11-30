import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { listRequests, markRequestsHandled, partState, saveRequest, validateWork, workFilePath, workView } from '../lib/work.mjs';

const AREAS = [{ id: 'everything', about: 'Anything at all' }];

function work(overrides = {}) {
  return {
    name: 'Garden plan',
    parts: [
      { id: 'beds', name: 'Raised beds', group: 'Layout', before: 'beds.png' },
      { id: 'path', name: 'Path', group: 'Layout', outcome: 'changed', change: 'Gravel in place of bark', before: 'path.png', after: 'path-after.png' },
      { id: 'shed', name: 'Shed', outcome: 'left-out' },
    ],
    ...overrides,
  };
}

function round(id, part, answer = null) {
  return {
    id,
    instance: 'garden',
    context: 'garden-plan',
    topics: ['parts/bed'],
    question: `Which ${part}?`,
    viewport: { width: 400, height: 300 },
    improves: { app: 'Garden plan', part },
    options: [{ id: 'a', file: 'a.html', label: 'As it is', current: true }, { id: 'b', file: 'b.html', label: 'Wider' }],
    answer,
  };
}

// A tab that improves a piece of work: its library with the rounds given,
// and the work's folder.
async function tabWith(rounds, record = work()) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-work-'));
  const library = path.join(root, 'library');
  const folder = path.join(root, 'work');
  await fs.mkdir(path.join(library, 'areas', 'everything', 'profiles', 'one', 'rounds'), { recursive: true });
  await fs.writeFile(path.join(library, 'areas.json'), JSON.stringify({ areas: AREAS }));
  for (const each of rounds) {
    const at = path.join(library, 'areas', 'everything', 'profiles', 'one', 'rounds', each.id);
    await fs.mkdir(at);
    await fs.writeFile(path.join(at, 'round.json'), JSON.stringify(each));
  }
  await fs.mkdir(folder);
  await fs.writeFile(path.join(folder, 'work.json'), JSON.stringify(record));
  return { name: 'garden', library, area: 'everything', profile: 'one', work: folder };
}

const chose = (id, at) => ({ answeredAt: at, verdict: 'chosen', chosen: [id], shownOrder: ['a', 'b'] });

test('a work record is checked', () => {
  assert.deepEqual(validateWork(work()), []);
  assert.match(validateWork(work({ name: '' })).join(), /name says what the work is/);
  assert.match(validateWork(work({ parts: [{ id: 'Beds', name: 'Beds' }] })).join(), /lowercase words/);
  assert.match(validateWork(work({ parts: [{ id: 'beds', name: 'Beds' }, { id: 'beds', name: 'Again' }] })).join(), /listed twice/);
  assert.match(validateWork(work({ parts: [{ id: 'beds', name: 'Beds', outcome: 'changed' }] })).join(), /change says how/);
  assert.match(validateWork(work({ parts: [{ id: 'beds', name: 'Beds', before: '../beds.png' }] })).join(), /picture or video/);
  assert.match(validateWork(work({ parts: [{ id: 'beds', name: 'Beds', outcome: 'done' }] })).join(), /outcome/);
});

test('only pictures and video are served from a work folder', () => {
  assert.equal(workFilePath('/w', 'beds.png'), path.join('/w', 'beds.png'));
  assert.equal(workFilePath('/w', 'work.json'), null);
  assert.equal(workFilePath('/w', '../beds.png'), null);
});

test('each part is shown with its rounds, waiting and answered', async () => {
  const record = await tabWith([
    round('2026-01-01-001-beds', 'beds'),
    round('2026-01-01-002-path', 'path', chose('b', '2026-01-01T10:00:00.000Z')),
    round('2026-01-01-003-path', 'path', { answeredAt: '2026-01-01T09:00:00.000Z', verdict: 'none', chosen: [], shownOrder: ['a', 'b'] }),
    // Another tab's round about the same part is not this tab's.
    { ...round('2026-01-01-004-beds', 'beds'), instance: 'other' },
  ]);
  const view = await workView(record);
  const [beds, walk, shed] = view.parts;
  assert.deepEqual(beds.waiting, ['2026-01-01-001-beds']);
  assert.equal(partState(beds), 'waiting on the user');
  // Answered rounds read in the order they were answered.
  assert.deepEqual(walk.asked.map((asked) => asked.answered), ['None of these', 'Wider']);
  assert.equal(partState(walk), 'changed');
  assert.equal(partState(shed), 'left out');
  assert.deepEqual(view.left, []);
});

test('what the user asks for shows at once, and the last word stands', async () => {
  const record = await tabWith([]);
  await saveRequest(record.work, { part: 'beds', next: true });
  await saveRequest(record.work, { part: 'path', out: true });
  await saveRequest(record.work, { part: 'shed', out: false });
  let view = await workView(record);
  assert.deepEqual(view.parts.map((part) => [part.id, part.next, partState(part)]), [
    ['beds', true, 'not asked'],
    ['path', false, 'left out'],
    ['shed', false, 'not asked'],
  ]);
  // Taken back.
  await saveRequest(record.work, { part: 'beds', next: false });
  view = await workView(record);
  assert.equal(view.parts[0].next, false);
  // Once acted on, the record alone says how each part stands.
  assert.equal(await markRequestsHandled(record.work), 4);
  assert.equal((await listRequests(record.work)).every((request) => request.handled), true);
  assert.deepEqual((await workView(record)).parts.map(partState), ['not asked', 'changed', 'left out']);
});

test('a request names a part of the work and one thing', async () => {
  const record = await tabWith([]);
  await assert.rejects(saveRequest(record.work, { part: 'pond', next: true }), /No part "pond"/);
  await assert.rejects(saveRequest(record.work, { part: 'beds' }), /one thing/);
  await assert.rejects(saveRequest(record.work, { part: 'beds', next: true, out: true }), /one thing/);
});
