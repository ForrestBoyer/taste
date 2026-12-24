// An answer the user gives or changes while the agent acts on what it was
// told is never marked processed before the agent hears it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { inTab, listRounds, markProcessed, saveAnswer, writeInstance } from '../lib/store.mjs';
import { readHeard, siteNews, toldElsewhere, writeHeard } from '../lib/listen.mjs';
import { makeLibrary, newMachine, run } from './home.mjs';

const round = (id) => ({
  id, instance: 'cards', context: 'birthday-letter', topics: ['parts/opening'], question: 'Which opening?', viewport: { width: 400, height: 300 },
  options: [{ id: 'a', file: 'a.html' }, { id: 'b', file: 'b.html' }], answer: null,
});

const AREAS = [{ id: 'everything', about: 'Anything at all' }, { id: 'letters', about: 'Letters', within: ['everything'] }];

async function tab(...ids) {
  const library = await makeLibrary(AREAS, { everything: ids.map(round) });
  newMachine(library);
  const record = { name: 'cards', library, area: 'everything', profile: 'one' };
  await writeInstance(record);
  return {
    library,
    record,
    // A later answer always has a later time.
    answer: async (id, chosen) => { await sleep(5); await inTab(record, () => saveAnswer(library, id, { verdict: 'chosen', chosen: [chosen], shownOrder: ['a', 'b'] })); },
    // What wait.mjs does: gives the answers not told yet, and keeps that they were.
    listen: async () => {
      const { tabs: [news], heard } = await siteNews([record], await readHeard('cards'));
      await writeHeard('cards', { ...toldElsewhere(await readHeard('cards'), record), ...heard });
      return news.answers.map((told) => `${told.id} ${told.answer.chosen}`);
    },
    processed: async () => (await inTab(record, () => listRounds(library))).filter((each) => each.processed).map((each) => each.id),
  };
}

for (const named of [[], ['r-1', 'r-2']]) {
  test(`an answer changed since the agent was told it is told again before it is processed, with ${named.length ? 'the rounds named' : 'no round named'}`, async () => {
    const { answer, listen, processed } = await tab('r-1', 'r-2');
    await answer('r-1', 'a');
    await answer('r-2', 'a');
    assert.deepEqual(await listen(), ['r-1 a', 'r-2 a']);
    await answer('r-1', 'b');
    const { code, stdout } = await run('processed.mjs', ...named, '--instance', 'cards');
    assert.equal(code, 0);
    assert.deepEqual(await processed(), ['r-2']);
    assert.match(stdout, /^Processed 1: r-2$/m);
    assert.match(stdout, /^Not marked: r-1\./m);
    assert.deepEqual(await listen(), ['r-1 b']);
    assert.equal((await run('processed.mjs', ...named, '--instance', 'cards')).stdout, 'Processed 1: r-1\n');
    assert.deepEqual(await processed(), ['r-1', 'r-2']);
  });
}

test('an answer not told on this machine is told there before it is processed', async () => {
  const { library, record, answer, listen, processed } = await tab('r-1', 'r-2');
  await answer('r-1', 'a');
  await listen();
  await answer('r-2', 'b');
  await run('processed.mjs', 'r-1', 'r-2', '--instance', 'cards');
  assert.deepEqual(await processed(), ['r-1']);
  // Work carried on at another machine, where nothing has been told yet.
  await listen();
  newMachine(library);
  await answer('r-2', 'a');
  await run('processed.mjs', 'r-2', '--instance', 'cards');
  assert.deepEqual(await processed(), ['r-1']);
  assert.deepEqual(await listen(), ['r-2 a']);
  // The tab moves to another area and listens there; what was handled in
  // the first can still be marked.
  Object.assign(record, { area: 'letters' });
  await writeInstance(record);
  assert.deepEqual(await listen(), []);
  await run('processed.mjs', 'r-2', '--instance', 'cards', '--area', 'everything');
  Object.assign(record, { area: 'everything' });
  assert.deepEqual(await processed(), ['r-1', 'r-2']);
});

test('an answer that lands at the moment its round is marked stands, and is told', async () => {
  const { library, record, answer, listen, processed } = await tab('r-1');
  await answer('r-1', 'a');
  await listen();
  // The rounds have been read and this one is about to be marked.
  let changing;
  await inTab(record, () => markProcessed(library, [], () => { changing = answer('r-1', 'b'); return true; }));
  await changing;
  const [round] = await inTab(record, () => listRounds(library));
  assert.deepEqual([round.answer.chosen, round.earlier.length], [['b'], 1]);
  assert.deepEqual(await processed(), []);
  assert.deepEqual(await listen(), ['r-1 b']);
});

test('an answer is not taken as told while its tab cannot be read', async () => {
  const { record, answer, listen, processed } = await tab('r-1', 'r-2');
  await answer('r-1', 'a');
  await listen();
  await answer('r-2', 'b');
  record.work = path.join(record.library, 'no-work-here');
  assert.deepEqual(await listen(), []);
  delete record.work;
  await run('processed.mjs', '--instance', 'cards');
  // What was told before still counts, and is not told again.
  assert.deepEqual(await processed(), ['r-1']);
  assert.deepEqual(await listen(), ['r-2 b']);
});

test('an answer written by hand without a time is told once and can be processed', async () => {
  const { library, listen, processed } = await tab('r-1');
  const file = path.join(library, 'areas', 'everything', 'profiles', 'one', 'rounds', 'r-1', 'round.json');
  const written = { ...round('r-1'), answer: { verdict: 'none', shownOrder: ['a', 'b'] } };
  await fs.writeFile(file, JSON.stringify(written));
  await run('processed.mjs', 'r-1', '--instance', 'cards');
  assert.deepEqual(await processed(), []);
  assert.deepEqual(await listen(), ['r-1 ']);
  assert.deepEqual(await listen(), []);
  await run('processed.mjs', 'r-1', '--instance', 'cards');
  assert.deepEqual(await processed(), ['r-1']);
  // Marked the way it was before the mark had a file of its own.
  await fs.rm(path.join(path.dirname(file), 'processed.json'));
  await fs.writeFile(file, JSON.stringify({ ...written, processed: true }));
  assert.deepEqual(await processed(), ['r-1']);
});
