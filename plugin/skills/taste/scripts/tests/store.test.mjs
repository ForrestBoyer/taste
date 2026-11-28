import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { isPending, pendingQueue, listRounds, loadRoundWithHtml, saveAnswer, validateRound, markProcessed, visitOrder, useProfile } from '../lib/store.mjs';

function sampleRound(overrides = {}) {
  return {
    id: '2026-01-01-001-toggle',
    created: '2026-01-01T00:00:00.000Z',
    medium: 'ios',
    platform: 'mobile',
    context: 'settings-list',
    topics: ['components/toggle'],
    question: 'Which toggle fits a settings list?',
    options: [
      { id: 'a', file: 'a.html', traits: { 'corner-radius': 'full' } },
      { id: 'b', file: 'b.html', traits: { 'corner-radius': '6px' } },
      { id: 'c', file: 'c.html', traits: { 'corner-radius': '0' } },
    ],
    answer: null,
    ...overrides,
  };
}

async function libraryWith(round) {
  const library = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-'));
  const folder = path.join(library, 'profiles', 'one', 'rounds', round.id);
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(library, 'profiles', 'current'), 'one\n');
  await fs.writeFile(path.join(folder, 'round.json'), JSON.stringify(round));
  for (const option of round.options) await fs.writeFile(path.join(folder, option.file), `<p>${option.id}</p>`);
  return library;
}

test('a well-formed round validates', () => {
  assert.deepEqual(validateRound(sampleRound(), '2026-01-01-001-toggle'), []);
});

test('medium, platform, context and topics are required', () => {
  const errors = validateRound(sampleRound({ medium: 'print', platform: 'fridge', context: 'Settings List', topics: ['toggle'] }), '2026-01-01-001-toggle');
  assert.equal(errors.length, 4);
});

test('rounds from before media existed read as web', async () => {
  const { medium, ...round } = sampleRound();
  const library = await libraryWith(round);
  const [loaded] = await listRounds(library);
  assert.equal(loaded.medium, 'web');
});

test('a missing library names no profile', async () => {
  await assert.rejects(listRounds(path.join(os.tmpdir(), 'taste-missing')), /names no current profile/);
});

test('a profile with no rounds has none, and rounds stay in their own profile', async () => {
  const library = await libraryWith(sampleRound());
  assert.equal((await listRounds(library)).length, 1);
  useProfile('two');
  assert.deepEqual(await listRounds(library), []);
  useProfile(null);
  assert.equal((await listRounds(library)).length, 1);
});

test('a round may name the ideas it was built from', () => {
  assert.deepEqual(validateRound(sampleRound({ ideas: ['feedback-where-the-action-happened'] }), '2026-01-01-001-toggle'), []);
  assert.match(validateRound(sampleRound({ ideas: ['Not An Id'] }), '2026-01-01-001-toggle').join(), /ideas must list/);
});

test('rounds load with their option HTML and default viewport', async () => {
  const library = await libraryWith(sampleRound());
  const [round] = await listRounds(library);
  const loaded = await loadRoundWithHtml(library, round);
  assert.equal(loaded.options[1].html, '<p>b</p>');
  assert.deepEqual(loaded.viewport, { width: 390, height: 844 });
});

test('an answer records the choice, the order shown and trimmed feedback', async () => {
  const library = await libraryWith(sampleRound());
  await saveAnswer(library, '2026-01-01-001-toggle', {
    verdict: 'chosen',
    chosen: ['b', 'c'],
    shownOrder: ['c', 'a', 'b'],
    scores: { a: 4, b: 8, c: null },
    feedback: { overall: '  softer  ', options: { a: ' too round ', c: '' } },
  });
  const [round] = await listRounds(library);
  assert.equal(isPending(round), false);
  assert.deepEqual(round.answer.chosen, ['b', 'c']);
  assert.deepEqual(round.answer.shownOrder, ['c', 'a', 'b']);
  assert.deepEqual(round.answer.scores, { a: 4, b: 8 });
  assert.deepEqual(round.answer.feedback, { overall: 'softer', options: { a: 'too round' } });
});

test('invalid answers are refused, and a repeated one keeps the one before', async () => {
  const library = await libraryWith(sampleRound());
  const id = '2026-01-01-001-toggle';
  await assert.rejects(saveAnswer(library, id, { verdict: 'chosen', chosen: ['z'], shownOrder: ['a', 'b', 'c'] }), { status: 400 });
  await assert.rejects(saveAnswer(library, id, { verdict: 'chosen', chosen: [], shownOrder: ['a', 'b', 'c'] }), { status: 400 });
  await assert.rejects(saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b'] }), { status: 400 });
  await assert.rejects(saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b', 'c'], scores: { a: 11 } }), { status: 400 });
  await assert.rejects(saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b', 'c'], scores: { a: 6.5 } }), { status: 400 });
  await saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b', 'c'] });
  await saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b', 'c'] });
  await saveAnswer(library, id, { verdict: 'chosen', chosen: ['b'], shownOrder: ['a', 'b', 'c'] });
  const [again] = await listRounds(library);
  assert.equal(again.answer.verdict, 'chosen');
  assert.deepEqual(again.earlier.map((answer) => answer.verdict), ['none']);
});

test('answers naming a single chosen option read as a list', async () => {
  const library = await libraryWith(sampleRound({
    answer: { answeredAt: '2026-01-01T00:00:00.000Z', verdict: 'chosen', chosen: 'b', shownOrder: ['a', 'b', 'c'], feedback: { overall: '', options: {} } },
  }));
  const [round] = await listRounds(library);
  assert.deepEqual(round.answer.chosen, ['b']);
});

test('sketches are saved as drawings and over their option', async () => {
  const library = await libraryWith(sampleRound());
  const id = '2026-01-01-001-toggle';
  const stroke = { color: '#ff3b30', width: 3, points: [[10, 10], [40, 30]] };
  await saveAnswer(library, id, {
    verdict: 'none', shownOrder: ['a', 'b', 'c'],
    feedback: { sketches: { b: [stroke], overall: [{ ...stroke, points: [[5, 5]] }] } },
  });
  const [round] = await listRounds(library);
  assert.deepEqual(round.answer.feedback.sketches, { b: 'sketch-b.svg', overall: 'sketch-overall.svg' });
  const folder = path.join(library, 'profiles', 'one', 'rounds', id);
  assert.match(await fs.readFile(path.join(folder, 'sketch-b.svg'), 'utf8'), /points="10,10 40,30"/);
  assert.match(await fs.readFile(path.join(folder, 'sketch-b.html'), 'utf8'), /<p>b<\/p><div style="position:fixed/);
  assert.match(await fs.readFile(path.join(folder, 'sketch-overall.svg'), 'utf8'), /<circle cx="5"/);
});

test('malformed sketches are refused', async () => {
  const library = await libraryWith(sampleRound());
  const id = '2026-01-01-001-toggle';
  const bad = (sketches) => saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b', 'c'], feedback: { sketches } });
  await assert.rejects(bad({ z: [{ color: '#000000', width: 2, points: [[1, 1]] }] }), { status: 400 });
  await assert.rejects(bad({ a: [{ color: 'red', width: 2, points: [[1, 1]] }] }), { status: 400 });
  await assert.rejects(bad({ a: [{ color: '#000000', width: 2, points: [['1', 1]] }] }), { status: 400 });
});

test('a round that improves an app names it and has at most one current option', () => {
  const improves = { app: 'notes-app', part: 'toolbar' };
  const options = sampleRound().options.map((option, index) => ({ ...option, current: index === 0 }));
  assert.deepEqual(validateRound(sampleRound({ improves, options }), '2026-01-01-001-toggle'), []);
  assert.match(validateRound(sampleRound({ options }), '2026-01-01-001-toggle').join(), /needs improves/);
  const both = options.map((option) => ({ ...option, current: true }));
  assert.match(validateRound(sampleRound({ improves, options: both }), '2026-01-01-001-toggle').join(), /only one option/);
  assert.match(validateRound(sampleRound({ improves: { app: 'x' } }), '2026-01-01-001-toggle').join(), /names the app and the part/);
});

test('pending rounds queue by priority, then id', () => {
  const rounds = [
    sampleRound({ id: 'a-1' }), sampleRound({ id: 'a-2', priority: 1 }),
    sampleRound({ id: 'a-3', answer: {} }), sampleRound({ id: 'a-4', priority: 1 }),
  ];
  assert.deepEqual(pendingQueue(rounds).map((round) => round.id), ['a-2', 'a-4', 'a-1']);
});

test('a processed round leaves the rounds the user can step through', async () => {
  const library = await libraryWith(sampleRound());
  const id = '2026-01-01-001-toggle';
  await saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b', 'c'] });
  assert.equal(visitOrder(await listRounds(library)).length, 1);
  assert.deepEqual(await markProcessed(library), [id]);
  assert.equal(visitOrder(await listRounds(library)).length, 0);
});
