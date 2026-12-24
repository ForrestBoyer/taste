// An answer the user gives or changes while the agent acts on what it was
// told is never marked processed before the agent hears it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { aloneWith, inTab, listRounds, markProcessed, saveAnswer, writeInstance } from '../lib/store.mjs';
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

test('the site and an agent never write over each other in one round', async () => {
  const { library, record, answer } = await tab('r-1');
  await answer('r-1', 'a');
  // The agent is between reading and writing the round when the user
  // changes the answer; the answer waits for it, and stands.
  let changing;
  await inTab(record, () => aloneWith(library, 'r-1', async () => {
    let landed = false;
    changing = answer('r-1', 'b').then(() => { landed = true; });
    await sleep(300);
    assert.equal(landed, false);
  }));
  await changing;
  // And the agent waits for an answer being saved.
  let marking;
  await inTab(record, () => aloneWith(library, 'r-1', async () => {
    let marked = false;
    marking = markProcessed(library).then(() => { marked = true; });
    await sleep(300);
    assert.equal(marked, false);
  }));
  await marking;
  const [round] = await inTab(record, () => listRounds(library));
  assert.deepEqual([round.answer.chosen, round.processed, round.earlier.length], [['b'], true, 1]);
});

test('a lock left by a process that ended does not hold a round for good', async () => {
  const { library, record, answer } = await tab('r-1');
  let lock;
  await inTab(record, () => aloneWith(library, 'r-1', async () => {
    const locks = path.join(process.env.XDG_CONFIG_HOME, 'taste', 'locks');
    lock = path.join(locks, (await fs.readdir(locks))[0]);
  }));
  await fs.mkdir(lock);
  const old = new Date(Date.now() - 60_000);
  await fs.utimes(lock, old, old);
  await answer('r-1', 'b');
  assert.deepEqual((await inTab(record, () => listRounds(library)))[0].answer.chosen, ['b']);
  await assert.rejects(fs.access(lock));
});

test('an answer that lands while rounds are being marked is not written over', async () => {
  const { library, answer } = await tab('r-1', 'r-2');
  await answer('r-1', 'a');
  await answer('r-2', 'a');
  const file = path.join(library, 'areas', 'everything', 'profiles', 'one', 'rounds', 'r-2', 'round.json');
  const changed = JSON.parse(await fs.readFile(file, 'utf8'));
  changed.answer.chosen = ['b'];
  const { writeFileSync } = await import('node:fs');
  await inTab({ name: 'cards', library, area: 'everything', profile: 'one' }, () => markProcessed(library, [], (each) => {
    if (each.id === 'r-1') writeFileSync(file, JSON.stringify(changed));
    return each.answer.chosen[0] === 'a';
  }));
  assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), changed);
});
