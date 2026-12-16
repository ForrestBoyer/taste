import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  isPending, pendingQueue, listRounds, loadRoundWithHtml, saveAnswer, validateRound, markProcessed, visitOrder, useProfile,
  useArea, areaChain, guideName, validateAreas, roundMediaPath, roundsDir, GUIDES,
  useInstance, useNamed, listOwnRounds, writeInstance, readInstance, removeInstance, listInstances, knownLibraries, tabDir, tabWorkDir, withNamed, areaName, profileName,
  consolidatedAt, stampConsolidated, sinceConsolidated, answeredAs,
} from '../lib/store.mjs';

const interfaces = GUIDES.interfaces;
const valid = (round, guide = interfaces) => validateRound(round, round.id ?? '2026-01-01-001-toggle', guide);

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

const AREAS = [
  { id: 'everything', about: 'Anything at all' },
  { id: 'interfaces', about: 'Things people operate', within: ['everything'], guide: 'interfaces' },
  { id: 'posts', about: 'Things posted to a feed', within: ['everything'] },
  { id: 'films', about: 'Things people watch', within: ['everything'], guide: 'video' },
  { id: 'clips', about: 'Short films posted to a feed', within: ['posts', 'films'] },
  { id: 'recipes', about: 'Written steps for cooking', within: ['everything'] },
];

async function libraryWith(round, area = 'interfaces') {
  const library = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-'));
  const profiles = path.join(library, 'areas', area, 'profiles');
  const folder = path.join(profiles, 'one', 'rounds', round.id);
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(library, 'areas.json'), JSON.stringify({ areas: AREAS }));
  await fs.writeFile(path.join(library, 'areas', 'current'), `${area}\n`);
  await fs.writeFile(path.join(profiles, 'current'), 'one\n');
  await fs.writeFile(path.join(folder, 'round.json'), JSON.stringify(round));
  for (const option of round.options) await fs.writeFile(path.join(folder, option.file), `<p>${option.id}</p>`);
  return library;
}

test('a well-formed round validates', () => {
  assert.deepEqual(valid(sampleRound()), []);
});

test('views name slices that fill each option, or each half of one stacked light above dark', () => {
  const viewport = { width: 400, height: 1000 };
  const views = [{ label: 'In place', height: 700 }, { label: 'Close up', height: 300 }];
  assert.deepEqual(valid(sampleRound({ viewport, views })), []);
  assert.match(valid(sampleRound({ viewport, views: [views[0]] })).join(), /2 to 6 views/);
  assert.match(valid(sampleRound({ viewport, views: [views[0], { height: 300 }] })).join(), /a label and a positive height/);
  assert.match(valid(sampleRound({ viewport, views: [views[0], { label: 'Close up', height: '300' }] })).join(), /a label and a positive height/);
  assert.match(valid(sampleRound({ viewport, views: [views[0], { label: ' In place ', height: 300 }] })).join(), /a label of its own/);
  assert.match(valid(sampleRound({ viewport, views: [views[0], { label: '  ', height: 300 }] })).join(), /a label and a positive height/);
  assert.match(valid(sampleRound({ viewport, views: [{ label: 'whole', height: 700 }, views[1]] })).join(), /cannot be named Whole/);
  for (const height of [0, -300, 299.5]) {
    assert.match(valid(sampleRound({ viewport, views: [views[0], { label: 'Close up', height }] })).join(), /a positive height in whole pixels/);
  }
  assert.match(valid(sampleRound({ viewport, views: [{ label: 'In place', height: 700.5 }, { label: 'Close up', height: 299.5 }] })).join(), /whole pixels/);
  const seven = Array.from({ length: 7 }, (_, i) => ({ label: `View ${i + 1}`, height: 100 }));
  assert.match(valid(sampleRound({ viewport: { width: 400, height: 700 }, views: seven })).join(), /2 to 6 views/);
  assert.deepEqual(valid(sampleRound({ viewport: { width: 400, height: 600 }, views: seven.slice(0, 6) })), []);
  assert.match(valid(sampleRound({ viewport: { width: 400, height: 1200 }, views })).join(), /add up to 1200/);
  assert.match(valid(sampleRound({ viewport: { width: 400, height: 1001 }, views })).join(), /add up to 1001/);
  assert.deepEqual(valid(sampleRound({ viewport: { width: 400, height: 2000 }, stacked: 2, views })), []);
  assert.match(valid(sampleRound({ viewport: { width: 400, height: 2001 }, stacked: 2, views })).join(), /add up to 1000\.5, the height of each half/);
  for (const stacked of [3, 4]) {
    assert.match(valid(sampleRound({ viewport: { width: 400, height: 1000 * stacked }, stacked, views })).join(), /views or stacked parts, not both/);
  }
  // Without a viewport of its own, a round's views slice the area's screen.
  const { viewport: screen, ...bare } = sampleRound({ views });
  assert.deepEqual(valid(bare, { ...interfaces, viewports: { mobile: { width: 400, height: 1000 } } }), []);
  assert.match(valid(bare, { ...interfaces, viewports: { mobile: { width: 400, height: 800 } } }).join(), /add up to 800/);
  assert.deepEqual(valid(bare, { ...interfaces, viewports: undefined }).filter((error) => /view/.test(error)), ['viewport is required: this area has no size its options show at by default']);
});

test('an interface round needs a medium, a platform, a context and topics of its kinds', () => {
  const errors = valid(sampleRound({ medium: 'print', platform: 'fridge', context: 'Settings List', topics: ['toggle'] }));
  assert.equal(errors.length, 4);
  assert.match(valid(sampleRound({ topics: ['formats/countdown'] })).join(), /one of the kinds components/);
});

test('a round is checked against the guide of its area', () => {
  const { medium, platform, ...plain } = sampleRound({ topics: ['parts/opening'], context: 'countdown' });
  assert.deepEqual(valid(plain, GUIDES.video), []);
  assert.match(valid(sampleRound({ topics: ['parts/opening'] }), GUIDES.video).join(), /medium is not a scope of this area.*platform is not a scope/);
  assert.match(valid({ ...plain, topics: ['components/toggle'] }, GUIDES.video).join(), /one of the kinds formats/);
});

test('an area with no guide takes any kind of topic and needs its own viewport', () => {
  const { medium, platform, ...plain } = sampleRound({ topics: ['steps/order'], context: 'weeknight-dinner' });
  assert.match(valid(plain, {}).join(), /viewport is required/);
  assert.deepEqual(valid({ ...plain, viewport: { width: 600, height: 800 } }, {}), []);
});

test('an area holds what every area it is within holds, nearest first', async () => {
  const library = await libraryWith(sampleRound());
  assert.deepEqual(areaChain(library, 'interfaces'), ['interfaces', 'everything']);
  assert.deepEqual(areaChain(library, 'clips'), ['clips', 'posts', 'films', 'everything']);
  assert.throws(() => areaChain(library, 'missing'), /No area "missing"/);
});

test('an area is trained with its own guide, or the nearest wider one', async () => {
  const library = await libraryWith(sampleRound());
  assert.equal(guideName(library, 'interfaces'), 'interfaces');
  assert.equal(guideName(library, 'clips'), 'video');
  assert.equal(guideName(library, 'recipes'), null);
});

test('the map of areas must hang together', () => {
  assert.deepEqual(validateAreas(AREAS), []);
  assert.match(validateAreas(AREAS.slice(1)).join(), /needs the area "everything"/);
  assert.match(validateAreas([...AREAS, { id: 'songs', about: 'Music' }]).join(), /must be within at least one area/);
  assert.match(validateAreas([...AREAS, { id: 'songs', about: 'Music', within: ['albums'] }]).join(), /which is not in the map/);
  assert.match(validateAreas([...AREAS, { id: 'songs', about: 'Music', within: ['everything'], guide: 'opera' }]).join(), /names the guide "opera"/);
  const loop = [AREAS[0], { id: 'a', about: 'A', within: ['b'] }, { id: 'b', about: 'B', within: ['a'] }];
  assert.match(validateAreas(loop).join(), /is within itself/);
});

test('a round folder with no round.json yet is left out', async () => {
  const library = await libraryWith(sampleRound());
  const [whole] = await listRounds(library);
  await fs.mkdir(path.join(roundsDir(library), 'half-made'));
  await fs.writeFile(path.join(roundsDir(library), 'half-made', 'a.html'), '<p>An option</p>');
  assert.deepEqual((await listRounds(library)).map((round) => round.id), [whole.id]);
});

test('rounds stay in their own area', async () => {
  const library = await libraryWith(sampleRound());
  assert.equal((await listRounds(library)).length, 1);
  await fs.mkdir(path.join(library, 'areas', 'recipes', 'profiles', 'one', 'rounds'), { recursive: true });
  await fs.writeFile(path.join(library, 'areas', 'recipes', 'profiles', 'current'), 'one\n');
  useArea('recipes');
  try {
    assert.deepEqual(await listRounds(library), []);
  } finally {
    useArea(null);
  }
  assert.equal((await listRounds(library)).length, 1);
});

test('a round serves only media files from its own folder', async () => {
  const library = await libraryWith(sampleRound());
  const id = '2026-01-01-001-toggle';
  const folder = path.join(library, 'areas', 'interfaces', 'profiles', 'one', 'rounds', id);
  assert.equal(roundMediaPath(library, id, 'cut-a.mp4'), path.join(folder, 'cut-a.mp4'));
  assert.equal(roundMediaPath(library, id, 'round.json'), null);
  assert.equal(roundMediaPath(library, id, '..%2Fsecret.mp4'), null);
  assert.equal(roundMediaPath(library, '../other', 'cut-a.mp4'), null);
  assert.equal((await loadRoundWithHtml(library, (await listRounds(library))[0])).media, false);
  await fs.writeFile(path.join(folder, 'cut-a.mp4'), '');
  assert.equal((await loadRoundWithHtml(library, (await listRounds(library))[0])).media, true);
});

test('rounds from before media existed read as web', async () => {
  const { medium, ...round } = sampleRound();
  const library = await libraryWith(round);
  const [loaded] = await listRounds(library);
  assert.equal(loaded.medium, 'web');
});

test('a missing library names no area', async () => {
  await assert.rejects(listRounds(path.join(os.tmpdir(), 'taste-missing')), /names no current area/);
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
  assert.deepEqual(valid(sampleRound({ ideas: ['feedback-where-the-action-happened'] })), []);
  assert.match(valid(sampleRound({ ideas: ['Not An Id'] })).join(), /ideas must list/);
});

test('a round may give controls every option takes, and the answer keeps their settings', async () => {
  const controls = [
    { id: 'density', values: ['sparse', 'dense'], default: 'dense' },
    { id: 'scale', label: 'Scale', values: [{ id: 'small', label: '12 nodes' }, { id: 'large' }] },
  ];
  assert.deepEqual(valid(sampleRound({ controls })), []);
  assert.match(valid(sampleRound({ controls: [{ id: 'density', values: ['only'] }] })).join(), /2 to 8 values/);
  assert.match(valid(sampleRound({ controls: [{ id: 'density', values: ['a', 'b'], default: 'c' }] })).join(), /default must be one/);
  assert.match(valid(sampleRound({ controls: [] })).join(), /1 to 6 controls/);
  const library = await libraryWith(sampleRound({ controls }));
  await saveAnswer(library, '2026-01-01-001-toggle', {
    verdict: 'chosen', chosen: ['a'], shownOrder: ['a', 'b', 'c'],
    controls: { density: 'sparse', scale: 'nowhere', extra: 'x' },
  });
  const [round] = await listRounds(library);
  assert.deepEqual(round.answer.controls, { density: 'sparse' });
});

test('rounds load with their option HTML and default viewport', async () => {
  const library = await libraryWith(sampleRound());
  const [round] = await listRounds(library);
  const loaded = await loadRoundWithHtml(library, round);
  assert.equal(loaded.options[1].html, '<p>b</p>');
  assert.deepEqual(loaded.viewport, { width: 390, height: 844 });
});

test('a stacked round without a viewport of its own holds one default screen per part', async () => {
  const library = await libraryWith(sampleRound({ stacked: 2 }));
  const [round] = await listRounds(library);
  const loaded = await loadRoundWithHtml(library, round);
  assert.deepEqual(loaded.viewport, { width: 390, height: 1688 });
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
  const folder = path.join(library, 'areas', 'interfaces', 'profiles', 'one', 'rounds', id);
  assert.match(await fs.readFile(path.join(folder, 'sketch-b.svg'), 'utf8'), /points="10,10 40,30"/);
  assert.match(await fs.readFile(path.join(folder, 'sketch-b.html'), 'utf8'), /<p>b<\/p><div style="position:fixed/);
  assert.match(await fs.readFile(path.join(folder, 'sketch-overall.svg'), 'utf8'), /<circle cx="5"/);
});

test('a sketch opens at the view it was drawn on', async () => {
  const library = await libraryWith(sampleRound());
  const id = '2026-01-01-001-toggle';
  const view = { scale: 'whole', node: 'n</script>', x: 0.5, y: 0.5, zoom: 3 };
  await saveAnswer(library, id, {
    verdict: 'none', shownOrder: ['a', 'b', 'c'],
    feedback: { sketches: { b: [{ color: '#ff3b30', width: 3, points: [[10, 10]] }] }, view },
  });
  const [round] = await listRounds(library);
  assert.deepEqual(round.answer.feedback.view, view);
  const folder = path.join(library, 'areas', 'interfaces', 'profiles', 'one', 'rounds', id);
  const html = await fs.readFile(path.join(folder, 'sketch-b.html'), 'utf8');
  assert.match(html, /<script>window\.tasteView=\{"scale":"whole","node":"n\\u003c\/script>"/);
  await assert.rejects(saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b', 'c'], feedback: { view: [1] } }), { status: 400 });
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
  assert.deepEqual(valid(sampleRound({ improves, options })), []);
  assert.match(valid(sampleRound({ options })).join(), /needs improves/);
  const both = options.map((option) => ({ ...option, current: true }));
  assert.match(valid(sampleRound({ improves, options: both })).join(), /only one option/);
  assert.match(valid(sampleRound({ improves: { app: 'x' } })).join(), /names the app and the part/);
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

test('an instance waits on and marks only its own rounds', async () => {
  const library = await libraryWith(sampleRound({ instance: 'kitchen' }));
  const rounds = path.join(library, 'areas', 'interfaces', 'profiles', 'one', 'rounds');
  for (const [id, instance] of [['2026-01-01-002-garden', 'garden'], ['2026-01-01-003-nobody', undefined]]) {
    await fs.mkdir(path.join(rounds, id));
    await fs.writeFile(path.join(rounds, id, 'round.json'), JSON.stringify(sampleRound({ id, instance })));
  }
  const own = async () => (await listOwnRounds(library)).map((round) => round.id);
  try {
    assert.equal((await listRounds(library)).length, 3);
    assert.deepEqual(await own(), ['2026-01-01-003-nobody']);
    useInstance('kitchen');
    assert.deepEqual(await own(), ['2026-01-01-001-toggle']);
    for (const id of await fs.readdir(rounds)) await saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b', 'c'] });
    assert.deepEqual(await markProcessed(library), ['2026-01-01-001-toggle']);
    assert.deepEqual(await markProcessed(library, ['2026-01-01-002-garden']), []);
    useInstance('garden');
    assert.deepEqual(await own(), ['2026-01-01-002-garden']);
  } finally {
    useInstance(null);
  }
  assert.match(valid(sampleRound({ instance: 'Not A Name' })).join(';'), /instance must be/);
});

test('a command that names an instance works where that instance has its tab', async () => {
  const config = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-config-'));
  const before = process.env.XDG_CONFIG_HOME;
  process.env.XDG_CONFIG_HOME = config;
  try {
    const library = await libraryWith(sampleRound(), 'recipes');
    await fs.mkdir(path.join(config, 'taste'), { recursive: true });
    await fs.writeFile(path.join(config, 'taste', 'library'), `${library}\n`);
    assert.equal(readInstance('kitchen'), null);
    await writeInstance({ name: 'kitchen', library, area: 'recipes', profile: 'one', openedAt: '2026-01-02T00:00:00.000Z' });
    assert.equal(useNamed({ instance: 'kitchen' }), library);
    assert.equal(areaName(library), 'recipes');
    assert.equal(profileName(library), 'one');
    // What the command names itself comes first.
    useNamed({ instance: 'kitchen', area: 'posts' });
    assert.equal(areaName(library), 'posts');
    // Tabs keep the order they were opened in, and a closed one is gone.
    await writeInstance({ name: 'attic', library, area: 'recipes', profile: 'one', openedAt: '2026-01-03T00:00:00.000Z' });
    assert.deepEqual((await listInstances()).map((record) => record.name), ['kitchen', 'attic']);
    await removeInstance('kitchen');
    assert.deepEqual((await listInstances()).map((record) => record.name), ['attic']);
  } finally {
    useInstance(null);
    useArea(null);
    useProfile(null);
    if (before === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = before;
  }
});

test('a tab is kept with its library, its work by a path that holds on any machine', async () => {
  const config = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-config-'));
  const before = process.env.XDG_CONFIG_HOME;
  process.env.XDG_CONFIG_HOME = config;
  try {
    const library = await libraryWith(sampleRound());
    const other = await libraryWith(sampleRound());
    await fs.mkdir(path.join(config, 'taste'), { recursive: true });
    await fs.writeFile(path.join(config, 'taste', 'library'), `${library}\n`);
    const work = tabWorkDir(library, 'garden');
    const folder = await writeInstance({ name: 'garden', library, area: 'interfaces', profile: 'one', work, openedAt: '2026-01-02T00:00:00.000Z' });
    assert.equal(folder, tabDir(library, 'garden'));
    const kept = JSON.parse(await fs.readFile(path.join(folder, 'tab.json'), 'utf8'));
    assert.deepEqual(kept, { name: 'garden', area: 'interfaces', profile: 'one', openedAt: '2026-01-02T00:00:00.000Z', work: 'work' });
    assert.equal(readInstance('garden').work, work);
    assert.equal(readInstance('garden').library, library);
    // A tab opened in another library is remembered on this machine.
    await writeInstance({ name: 'attic', library: other, area: 'interfaces', profile: 'one', openedAt: '2026-01-03T00:00:00.000Z' });
    assert.deepEqual(knownLibraries(), [library, other]);
    assert.deepEqual((await listInstances()).map((record) => [record.name, record.library]), [['garden', library], ['attic', other]]);
    // Closing a tab takes the record of its work with it.
    await fs.mkdir(work, { recursive: true });
    assert.equal((await removeInstance('garden')).name, 'garden');
    await assert.rejects(fs.access(tabDir(library, 'garden')));
    assert.equal(await removeInstance('garden'), null);
  } finally {
    if (before === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = before;
  }
});

test('the site names an instance for each request without disturbing the others', async () => {
  const library = await libraryWith(sampleRound({ instance: 'kitchen' }));
  const rounds = path.join(library, 'areas', 'interfaces', 'profiles', 'one', 'rounds');
  await fs.mkdir(path.join(rounds, '2026-01-01-002-garden'));
  await fs.writeFile(path.join(rounds, '2026-01-01-002-garden', 'round.json'), JSON.stringify(sampleRound({ id: '2026-01-01-002-garden', instance: 'garden' })));
  const own = (instance) => withNamed({ instance, area: 'interfaces', profile: 'one' }, async () => {
    // Let the other request run in between, as two requests to a server do.
    await new Promise((done) => setTimeout(done, 5));
    return (await listOwnRounds(library)).map((round) => round.id);
  });
  assert.deepEqual(await Promise.all([own('kitchen'), own('garden')]), [['2026-01-01-001-toggle'], ['2026-01-01-002-garden']]);
  // Outside a request nothing is named.
  assert.deepEqual((await listOwnRounds(library)).map((round) => round.id), []);
});

test('an ideas file remembers when it was consolidated', () => {
  const ideas = '---\nevidence:\n  - one/2026-01-01-001-toggle\n---\n\n# Ideas\n';
  assert.equal(consolidatedAt(ideas), null);
  const first = stampConsolidated(ideas, '2026-02-01T10:00:00.000Z');
  assert.equal(consolidatedAt(first), '2026-02-01T10:00:00.000Z');
  assert.match(first, /evidence:\n  - one\/2026-01-01-001-toggle/);
  const second = stampConsolidated(first, '2026-03-01T10:00:00.000Z');
  assert.equal(consolidatedAt(second), '2026-03-01T10:00:00.000Z');
  assert.equal(second.match(/consolidated:/g).length, 1);
  assert.equal(consolidatedAt(stampConsolidated('# Ideas\n', '2026-02-01T10:00:00.000Z')), '2026-02-01T10:00:00.000Z');
  assert.equal(consolidatedAt('# Ideas\n\nconsolidated: never\n'), null);
});

test('an area counts what it has gained since it was consolidated, in every profile', async () => {
  const answered = (at) => ({ answeredAt: at, verdict: 'skipped', chosen: [], scores: {}, feedback: { overall: '', options: {} } });
  const library = await libraryWith(sampleRound({ answer: answered('2026-01-02T09:00:00.000Z') }));
  const area = path.join(library, 'areas', 'interfaces');
  const later = path.join(area, 'profiles', 'two', 'rounds', '2026-02-10-001-toggle');
  await fs.mkdir(later, { recursive: true });
  await fs.writeFile(path.join(later, 'round.json'), JSON.stringify(sampleRound({ id: '2026-02-10-001-toggle', answer: answered('2026-02-10T09:00:00.000Z') })));
  const waiting = path.join(area, 'profiles', 'two', 'rounds', '2026-02-11-002-toggle');
  await fs.mkdir(waiting, { recursive: true });
  await fs.writeFile(path.join(waiting, 'round.json'), JSON.stringify(sampleRound({ id: '2026-02-11-002-toggle' })));
  await fs.mkdir(path.join(area, 'profiles', 'one', 'notes'), { recursive: true });
  await fs.writeFile(path.join(area, 'profiles', 'one', 'notes', '2026-01-05-early.md'), '---\ndate: 2026-01-05\n---\n\n> Early.\n');
  await fs.writeFile(path.join(area, 'profiles', 'one', 'notes', '2026-02-12-late.md'), '---\ndate: 2026-02-12\n---\n\n> Late.\n');
  assert.deepEqual(await sinceConsolidated(library, 'interfaces'), { consolidated: null, rounds: 2, notes: 2 });
  await fs.writeFile(path.join(area, 'ideas.md'), stampConsolidated('# Ideas\n', '2026-02-01T10:00:00.000Z'));
  assert.deepEqual(await sinceConsolidated(library, 'interfaces'), { consolidated: '2026-02-01T10:00:00.000Z', rounds: 1, notes: 1 });
  assert.deepEqual(await sinceConsolidated(library, 'recipes'), { consolidated: null, rounds: 0, notes: 0 });
});

test('a rating round shows one thing and is answered with its score', async () => {
  const rating = sampleRound({ kind: 'rating', options: [{ id: 'a', file: 'a.html', label: 'Fern' }] });
  assert.deepEqual(valid(rating), []);
  assert.match(valid(sampleRound({ kind: 'rating' })).join(), /one option/);
  assert.match(valid(sampleRound({ kind: 'ranking' })).join(), /kind, when given, is rating/);

  const library = await libraryWith(rating);
  const shown = { shownOrder: ['a'] };
  // The score is the answer, so a rating without one is refused.
  await assert.rejects(saveAnswer(library, rating.id, { verdict: 'rated', ...shown }), /gives the thing a score/);
  await assert.rejects(saveAnswer(library, rating.id, { verdict: 'chosen', chosen: ['a'], ...shown }), /rated, unknown or skipped/);
  const answer = await saveAnswer(library, rating.id, { verdict: 'rated', scores: { a: 8 }, ...shown });
  assert.deepEqual([answer.verdict, answer.chosen, answer.scores], ['rated', [], { a: 8 }]);
  assert.equal(answeredAs((await listRounds(library))[0]), '8 out of 10');
  // Not knowing the thing is an answer too, and replaces the score.
  await saveAnswer(library, rating.id, { verdict: 'unknown', ...shown });
  assert.equal(answeredAs((await listRounds(library))[0]), 'Don\'t know it');

  // A round of options is never answered as a rating.
  const choice = await libraryWith(sampleRound());
  await assert.rejects(saveAnswer(choice, '2026-01-01-001-toggle', { verdict: 'unknown', shownOrder: ['a', 'b', 'c'] }), /only a rating round/);
});
