import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { inTab, markProcessed, saveAnswer } from '../lib/store.mjs';
import { describeAnswer, siteNews } from '../lib/listen.mjs';

const AREAS = [
  { id: 'everything', about: 'Anything at all' },
  { id: 'letters', about: 'Letters to one person', within: ['everything'] },
];

function round(id, instance, overrides = {}) {
  return {
    id,
    instance,
    context: 'birthday-letter',
    topics: ['parts/opening'],
    question: 'Which opening?',
    viewport: { width: 400, height: 300 },
    options: [{ id: 'a', file: 'a.html', label: 'Short' }, { id: 'b', file: 'b.html', label: 'Long' }],
    answer: null,
    ...overrides,
  };
}

// A library with two areas, and the rounds given in each.
async function libraryWith(roundsByArea) {
  const library = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-'));
  await fs.writeFile(path.join(library, 'areas.json'), JSON.stringify({ areas: AREAS }));
  for (const area of AREAS.map((each) => each.id)) {
    const profile = path.join(library, 'areas', area, 'profiles', 'one');
    await fs.mkdir(path.join(profile, 'rounds'), { recursive: true });
    for (const each of roundsByArea[area] ?? []) {
      const folder = path.join(profile, 'rounds', each.id);
      await fs.mkdir(folder);
      await fs.writeFile(path.join(folder, 'round.json'), JSON.stringify(each));
      for (const option of each.options) await fs.writeFile(path.join(folder, option.file), `<p>${option.id}</p>`);
    }
  }
  return library;
}

const tab = (library, name, area) => ({ name, library, area, profile: 'one' });
const chose = (id, extra = {}) => ({ verdict: 'chosen', chosen: [id], shownOrder: ['b', 'a'], ...extra });

test('an answer in any tab is told once, and told again when the user changes it', async () => {
  const library = await libraryWith({
    letters: [round('2026-01-01-001-opening', 'cards'), round('2026-01-01-002-closing', 'cards', { priority: 1 }), round('2026-01-01-003-other', 'notes')],
    everything: [round('2026-01-01-001-thing', 'general')],
  });
  const cards = tab(library, 'cards', 'letters');
  const general = tab(library, 'general', 'everything');
  const tabs = [cards, general];

  let news = await siteNews(tabs);
  // A tab counts its own instance's rounds only, and names the one shown first.
  assert.deepEqual(news.tabs.map((each) => [each.record.name, each.pending, each.first, each.answers.length]), [
    ['cards', 2, '2026-01-01-002-closing', 0],
    ['general', 1, '2026-01-01-001-thing', 0],
  ]);

  await inTab(general, () => saveAnswer(library, '2026-01-01-001-thing', chose('a')));
  news = await siteNews(tabs, news.heard);
  assert.deepEqual(news.tabs.map((each) => each.answers.map((answered) => answered.id)), [[], ['2026-01-01-001-thing']]);
  assert.equal(news.tabs[1].pending, 0);

  // Told already, so not again.
  let heard = news.heard;
  news = await siteNews(tabs, heard);
  assert.deepEqual(news.tabs.map((each) => each.answers.length), [0, 0]);

  // Changed, so told again.
  await inTab(general, () => saveAnswer(library, '2026-01-01-001-thing', chose('b')));
  news = await siteNews(tabs, heard);
  assert.deepEqual(news.tabs[1].answers.map((answered) => answered.id), ['2026-01-01-001-thing']);

  // Once processed it is no longer kept.
  heard = news.heard;
  await inTab(general, () => markProcessed(library));
  news = await siteNews(tabs, heard);
  assert.deepEqual(news.tabs[1].answers, []);
  assert.deepEqual(news.heard, {});
});

test('a tab whose rounds cannot be read says so and the others are still heard', async () => {
  const library = await libraryWith({
    letters: [round('2026-01-01-001-opening', 'cards')],
    everything: [round('2026-01-01-001-thing', 'general', { question: '' })],
  });
  const news = await siteNews([tab(library, 'general', 'everything'), tab(library, 'cards', 'letters')]);
  assert.match(news.tabs[0].error, /question is required/);
  assert.equal(news.tabs[1].pending, 1);
});

test('an answer is described as the user saw it', () => {
  const answered = round('2026-01-01-001-opening', 'cards', {
    answer: { verdict: 'chosen', chosen: ['b'], shownOrder: ['b', 'a'], scores: { a: 4, b: 8 }, feedback: { overall: 'Warmer is better', options: { a: 'Too curt' }, sketches: { a: 'sketch-a.svg' } } },
    earlier: [{ verdict: 'none', chosen: [], shownOrder: ['b', 'a'] }],
  });
  assert.deepEqual(describeAnswer(answered), [
    'Answered 2026-01-01-001-opening: Which opening?',
    '  Chose 1 "Long" (b) 8/10; left 2 "Short" (a) 4/10',
    '  Said: "Warmer is better"',
    '  On 2 (a): "Too curt"',
    '  Drew: sketch-a.html',
    '  This replaces an answer they gave before, kept under earlier.',
  ]);
  const none = round('2026-01-01-002-closing', 'cards', { answer: { verdict: 'none', chosen: [], shownOrder: ['a', 'b'] } });
  assert.deepEqual(describeAnswer(none).slice(1), ['  None of these: 1 "Short" (a), 2 "Long" (b)']);
});
