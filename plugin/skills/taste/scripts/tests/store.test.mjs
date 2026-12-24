import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  isPending, pendingQueue, listRounds, loadRoundWithHtml, saveAnswer, validateRound, markProcessed, visitOrder, useProfile,
  useArea, areaChain, guideName, validateAreas, roundMediaPath, roundsDir, GUIDES,
  useInstance, useNamed, listOwnRounds, writeInstance, readInstance, removeInstance, listInstances, knownLibraries, tabDir, tabWorkDir, withNamed, areaName, profileName,
  consolidatedAt, stampConsolidated, sinceConsolidated, answeredAs, loadSketchStrokes,
} from '../lib/store.mjs';
import { makeLibrary, newMachine, writeRound } from './home.mjs';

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

const ID = sampleRound().id;
const libraryWith = (round, area = 'interfaces') => makeLibrary(AREAS, { [area]: [round] });
const roundFolder = (library, id = ID) => path.join(library, 'areas', 'interfaces', 'profiles', 'one', 'rounds', id);

test('a round that is wrong is refused, saying what is wrong and nothing else', () => {
  const two = [{ id: 'density', values: ['sparse', 'dense'] }];
  const [a, b] = sampleRound().options;
  for (const good of [
    {}, { ideas: ['feedback-where-the-action-happened'] }, { controls: two }, { stacked: 2 }, { instance: 'kitchen' },
    { kind: 'rating', options: [a] }, { improves: { app: 'notes-app', part: 'toolbar' }, options: [{ ...a, current: true }, b] },
  ]) assert.deepEqual(valid(sampleRound(good)), [], JSON.stringify(good));
  for (const [wrong, says] of [
    [{ medium: 'print' }, /medium must be one of/],
    [{ platform: 'fridge' }, /platform must be one of/],
    [{ context: 'Settings List' }, /context must name/],
    [{ topics: ['toggle'] }, /must look like <kind>/],
    [{ topics: ['formats/countdown'] }, /one of the kinds components/],
    [{ topics: [] }, /at least one topic/],
    [{ question: ' ' }, /question is required/],
    [{ instance: 'Not A Name' }, /instance must be/],
    [{ ideas: ['Not An Id'] }, /ideas must list/],
    [{ options: [] }, /1 to 8 options/],
    [{ options: [a, { ...b, id: 'a' }] }, /"a" is repeated/],
    [{ options: [{ ...a, file: '../a.html' }] }, /in the round folder/],
    [{ tester: { file: '../a.html', viewport: { width: 1, height: 1 } } }, /in the round folder/],
    [{ viewport: { width: 0, height: 10 } }, /positive width and height/],
    [{ stacked: 1 }, /from 2 to 4/],
    [{ kind: 'ranking' }, /kind, when given, is rating/],
    [{ kind: 'rating' }, /one option/],
    [{ controls: [] }, /1 to 6 controls/],
    [{ controls: [{ id: 'density', values: ['only'] }] }, /2 to 8 values/],
    [{ controls: [{ ...two[0], default: 'c' }] }, /default must be one/],
    [{ options: [{ ...a, current: true }, b] }, /needs improves/],
    [{ improves: { app: 'x', part: 'y' }, options: [{ ...a, current: true }, { ...b, current: true }] }, /only one option/],
    [{ improves: { app: 'x' } }, /names the app and the part/],
  ]) {
    const errors = valid(sampleRound(wrong));
    assert.equal(errors.length, 1, `${JSON.stringify(wrong)}: ${errors.join('; ')}`);
    assert.match(errors[0], says);
  }
  assert.match(validateRound(sampleRound(), 'another-folder', interfaces).join(), /does not match folder/);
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

test('rounds stay in their own area and profile', async () => {
  const library = await libraryWith(sampleRound());
  const ids = async () => (await listRounds(library)).map((round) => round.id);
  assert.deepEqual(await ids(), [ID]);
  try {
    useArea('recipes');
    assert.deepEqual(await ids(), []);
    useArea(null);
    useProfile('two');
    assert.deepEqual(await ids(), []);
  } finally {
    useArea(null);
    useProfile(null);
  }
  assert.deepEqual(await ids(), [ID]);
  await assert.rejects(listRounds(path.join(library, 'missing')), /names no current area/);
});

test('a round serves only media files from its own folder', async () => {
  const library = await libraryWith(sampleRound());
  const id = ID;
  const folder = roundFolder(library);
  assert.equal(roundMediaPath(library, id, 'cut-a.mp4'), path.join(folder, 'cut-a.mp4'));
  assert.equal(roundMediaPath(library, id, 'round.json'), null);
  for (const outside of ['../secret.mp4', '..\\secret.mp4', '..%2Fsecret.mp4']) assert.equal(roundMediaPath(library, id, outside), null);
  assert.equal(roundMediaPath(library, '../other', 'cut-a.mp4'), null);
  assert.equal((await loadRoundWithHtml(library, (await listRounds(library))[0])).media, false);
  await fs.writeFile(path.join(folder, 'cut-a.mp4'), '');
  assert.equal((await loadRoundWithHtml(library, (await listRounds(library))[0])).media, true);
});

test('an answer keeps the settings of the round\'s own controls', async () => {
  const controls = [
    { id: 'density', values: ['sparse', 'dense'], default: 'dense' },
    { id: 'scale', label: 'Scale', values: [{ id: 'small', label: '12 nodes' }, { id: 'large' }] },
  ];
  const library = await libraryWith(sampleRound({ controls }));
  await saveAnswer(library, '2026-01-01-001-toggle', {
    verdict: 'chosen', chosen: ['a'], shownOrder: ['a', 'b', 'c'],
    controls: { density: 'sparse', scale: 'nowhere', extra: 'x' },
  });
  const [round] = await listRounds(library);
  assert.deepEqual(round.answer.controls, { density: 'sparse' });
});

test('rounds load with their option HTML, at one default screen for each stacked part', async () => {
  for (const [round, height] of [[sampleRound(), 844], [sampleRound({ stacked: 2 }), 1688]]) {
    const library = await libraryWith(round);
    const loaded = await loadRoundWithHtml(library, (await listRounds(library))[0]);
    assert.deepEqual(loaded.options.map((option) => option.html), ['<p>a</p>', '<p>b</p>', '<p>c</p>']);
    assert.deepEqual(loaded.viewport, { width: 390, height });
  }
});

test('rounds kept in older forms still read', async () => {
  // Before media existed, and when one chosen option was named alone.
  const { medium, ...round } = sampleRound({
    answer: { answeredAt: '2026-01-01T00:00:00.000Z', verdict: 'chosen', chosen: 'b', shownOrder: ['a', 'b', 'c'], feedback: { overall: '', options: {} } },
  });
  const [read] = await listRounds(await libraryWith(round));
  assert.equal(read.medium, 'web');
  assert.deepEqual(read.answer.chosen, ['b']);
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

test('a wrong answer is refused, saying why, and nothing is written', async () => {
  const library = await libraryWith(sampleRound());
  const before = await fs.readFile(path.join(roundFolder(library), 'round.json'), 'utf8');
  const stroke = { color: '#000000', width: 2, points: [[1, 1]] };
  for (const [wrong, says] of [
    [{ verdict: 'maybe' }, /verdict must be one of/],
    [{ verdict: 'unknown' }, /only a rating round/],
    [{ verdict: 'chosen', chosen: ['z'] }, /unknown option "z"/],
    [{ verdict: 'chosen', chosen: [] }, /at least one option/],
    [{ verdict: 'chosen', chosen: ['a', 'a'] }, /each option once/],
    [{ shownOrder: ['a', 'b'] }, /lists every option once/],
    [{ scores: { a: 11 } }, /from 1 to 10/],
    [{ scores: { a: 6.5 } }, /from 1 to 10/],
    [{ scores: { z: 5 } }, /unknown option "z"/],
    [{ feedback: { options: { z: 'x' } } }, /unknown option "z"/],
    [{ feedback: { sketches: { z: [stroke] } } }, /unknown option "z"/],
    [{ feedback: { sketches: { a: [{ ...stroke, color: 'red' }] } } }, /not a list of strokes/],
    [{ feedback: { sketches: { a: [{ ...stroke, points: [['1', 1]] }] } } }, /not a list of strokes/],
    [{ feedback: { view: [1] } }, /view is a small object/],
  ]) {
    await assert.rejects(saveAnswer(library, ID, { verdict: 'none', shownOrder: ['a', 'b', 'c'], ...wrong }), (error) => {
      assert.equal(error.status, 400, JSON.stringify(wrong));
      assert.match(error.message, says);
      return true;
    });
  }
  await assert.rejects(saveAnswer(library, '2026-01-01-009-gone', { verdict: 'none', shownOrder: ['a', 'b', 'c'] }), { status: 404 });
  assert.equal(await fs.readFile(path.join(roundFolder(library), 'round.json'), 'utf8'), before);
  assert.deepEqual((await fs.readdir(roundFolder(library))).sort(), ['a.html', 'b.html', 'c.html', 'round.json']);
});

test('a changed answer keeps every one before, and the same one again changes nothing', async () => {
  const library = await libraryWith(sampleRound());
  const none = { verdict: 'none', shownOrder: ['a', 'b', 'c'] };
  await saveAnswer(library, ID, none);
  await saveAnswer(library, ID, none);
  await saveAnswer(library, ID, { ...none, verdict: 'chosen', chosen: ['b'] });
  // The same choice with another score, or something else said, is a change.
  await saveAnswer(library, ID, { ...none, verdict: 'chosen', chosen: ['b'], scores: { b: 7 } });
  await saveAnswer(library, ID, { ...none, verdict: 'chosen', chosen: ['b'], scores: { b: 7 }, feedback: { overall: 'Softer' } });
  const [again] = await listRounds(library);
  assert.equal(again.answer.feedback.overall, 'Softer');
  assert.deepEqual(again.earlier.map((answer) => [answer.verdict, answer.scores]), [['none', {}], ['chosen', {}], ['chosen', { b: 7 }]]);
});

test('sketches are saved as drawings and over their option, at the view they were drawn on', async () => {
  const library = await libraryWith(sampleRound());
  const stroke = { color: '#ff3b30', width: 3, points: [[10, 10], [40, 30]] };
  const view = { scale: 'whole', node: 'n</script>', x: 0.5, y: 0.5, zoom: 3 };
  await saveAnswer(library, ID, {
    verdict: 'none', shownOrder: ['a', 'b', 'c'],
    feedback: { sketches: { b: [stroke], overall: [{ ...stroke, points: [[5, 5]] }] }, view },
  });
  const [round] = await listRounds(library);
  assert.deepEqual(round.answer.feedback.sketches, { b: 'sketch-b.svg', overall: 'sketch-overall.svg' });
  assert.deepEqual(round.answer.feedback.view, view);
  assert.deepEqual((await loadSketchStrokes(library, round)).b, [stroke]);
  const read = (file) => fs.readFile(path.join(roundFolder(library), file), 'utf8');
  assert.match(await read('sketch-b.svg'), /points="10,10 40,30"/);
  assert.match(await read('sketch-overall.svg'), /<circle cx="5"/);
  assert.match(await read('sketch-b.html'), /^<script>window\.tasteView=\{"scale":"whole","node":"n\\u003c\/script>".*<p>b<\/p><div style="position:fixed/);
  // Most options share no view.
  await saveAnswer(library, ID, { verdict: 'none', shownOrder: ['a', 'b', 'c'], feedback: { sketches: { b: [stroke] } } });
  assert.equal((await listRounds(library))[0].answer.feedback.view, undefined);
  assert.match(await read('sketch-b-2.html'), /^<p>b<\/p><div style="position:fixed/);
});

test('a changed sketch is a new answer, and the drawing it replaces is kept', async () => {
  const library = await libraryWith(sampleRound());
  const read = (file) => fs.readFile(path.join(roundFolder(library), file), 'utf8');
  const draw = (x) => saveAnswer(library, ID, {
    verdict: 'chosen', chosen: ['a'], shownOrder: ['a', 'b', 'c'],
    feedback: { sketches: { b: [{ color: '#ff3b30', width: 3, points: [[x, x], [40, 30]] }], overall: [{ color: '#ff3b30', width: 3, points: [[x, x], [50, 50]] }] } },
  });
  await draw(1);
  await markProcessed(library);
  // The same drawing again is the same answer.
  await draw(1);
  assert.equal((await listRounds(library))[0].processed, true);
  await draw(2);
  const [changed] = await listRounds(library);
  assert.equal(changed.processed, undefined);
  assert.equal(changed.earlier.length, 1);
  await draw(3);
  const [round] = await listRounds(library);
  assert.deepEqual(round.answer.feedback.sketches, { b: 'sketch-b-3.svg', overall: 'sketch-overall-3.svg' });
  assert.deepEqual(round.earlier.map((answer) => answer.feedback.sketches), [
    { b: 'sketch-b.svg', overall: 'sketch-overall.svg' }, { b: 'sketch-b-2.svg', overall: 'sketch-overall-2.svg' },
  ]);
  for (const [name, x] of [['b', 1], ['b-2', 2], ['b-3', 3], ['overall', 1], ['overall-2', 2], ['overall-3', 3]]) {
    assert.match(await read(`sketch-${name}.svg`), new RegExp(`points="${x},${x} `), name);
    assert.equal(JSON.parse(await read(`sketch-${name}.json`))[0].points[0][0], x, name);
  }
  assert.match(await read('sketch-b-3.html'), /<p>b<\/p>.*\n?.*points="3,3 /);
});

test('an answer that could not be saved leaves the drawings before it whole, and can be sent again', async (t) => {
  const library = await libraryWith(sampleRound());
  const draw = (x) => saveAnswer(library, ID, { verdict: 'none', shownOrder: ['a', 'b', 'c'], feedback: { sketches: { b: [{ color: '#ff3b30', width: 3, points: [[x, x], [40, 30]] }] } } });
  const first = await draw(1);
  const rename = t.mock.method(fs, 'rename', async () => { throw new Error('The disk is full'); });
  await assert.rejects(draw(2), /disk is full/);
  rename.mock.restore();
  assert.deepEqual((await listRounds(library))[0].answer, first);
  const second = await draw(2);
  assert.notEqual(second.answeredAt, first.answeredAt);
  await draw(3);
  const [{ earlier, answer }] = await listRounds(library);
  const drawings = await Promise.all([...earlier, answer].map(async (each) => (await fs.readFile(path.join(roundFolder(library), each.feedback.sketches.b), 'utf8')).match(/points="(\d)/)[1]));
  assert.deepEqual(drawings, ['1', '2', '3']);
});

test('answers sent at the same moment are each kept, with their own drawings', async () => {
  const library = await libraryWith(sampleRound());
  const draw = (x) => saveAnswer(library, ID, { verdict: 'none', shownOrder: ['a', 'b', 'c'], feedback: { overall: String(x), sketches: { b: [{ color: '#ff3b30', width: 3, points: [[x, x], [40, 30]] }] } } });
  await Promise.all([1, 2, 3, 4].map(draw));
  const [{ earlier = [], answer }] = await listRounds(library);
  const all = [...earlier, answer];
  assert.deepEqual(all.map((each) => each.feedback.overall).sort(), ['1', '2', '3', '4']);
  for (const { feedback } of all) {
    for (const type of ['svg', 'html']) assert.match(await fs.readFile(path.join(roundFolder(library), feedback.sketches.b.replace('svg', type)), 'utf8'), new RegExp(`points="${feedback.overall},`));
  }
  // One that is refused does not hold up the next.
  await Promise.all([assert.rejects(saveAnswer(library, ID, { verdict: 'maybe' })), draw(5)]);
  assert.equal((await listRounds(library))[0].answer.feedback.overall, '5');
});

test('a drawing replaced before drawings were kept is named as lost, not shown as a later one', async () => {
  const sketched = (verdict) => ({ answeredAt: '2026-01-01T00:00:00.000Z', verdict, chosen: [], shownOrder: ['a', 'b', 'c'], scores: {}, feedback: { overall: '', options: {}, sketches: { b: 'sketch-b.svg' } } });
  const library = await libraryWith(sampleRound({ earlier: [sketched('none')], answer: sketched('skipped') }));
  await fs.writeFile(path.join(roundFolder(library), 'sketch-b.svg'), 'the second');
  await saveAnswer(library, ID, { verdict: 'none', shownOrder: ['a', 'b', 'c'], feedback: { sketches: { b: [{ color: '#ff3b30', width: 3, points: [[1, 1]] }] } } });
  const [{ earlier: [first, second] }] = await listRounds(library);
  assert.deepEqual([first.feedback.sketches, first.feedback.lostSketches], [{}, ['b']]);
  assert.deepEqual([second.feedback.sketches, second.feedback.lostSketches], [{ b: 'sketch-b.svg' }, undefined]);
  assert.equal(await fs.readFile(path.join(roundFolder(library), 'sketch-b.svg'), 'utf8'), 'the second');
});

test('the drawing of an answer moved to earlier, to ask the round again, is kept too', async () => {
  const library = await libraryWith(sampleRound());
  const draw = (x) => saveAnswer(library, ID, { verdict: 'none', shownOrder: ['a', 'b', 'c'], feedback: { sketches: { b: [{ color: '#ff3b30', width: 3, points: [[x, x], [40, 30]] }] } } });
  await draw(1);
  const { answer, ...round } = (await listRounds(library))[0];
  await writeRound(library, 'interfaces', { ...round, earlier: [answer], answer: null });
  await draw(2);
  const [again] = await listRounds(library);
  assert.deepEqual([again.earlier[0], again.answer].map((each) => each.feedback.sketches), [{ b: 'sketch-b.svg' }, { b: 'sketch-b-2.svg' }]);
  assert.match(await fs.readFile(path.join(roundFolder(library), 'sketch-b.svg'), 'utf8'), /points="1,1 /);
  assert.match(await fs.readFile(path.join(roundFolder(library), 'sketch-b-2.svg'), 'utf8'), /points="2,2 /);
});

test('pending rounds queue by priority, then id', () => {
  const rounds = [
    sampleRound({ id: 'a-1' }), sampleRound({ id: 'a-2', priority: 1 }),
    sampleRound({ id: 'a-3', answer: {} }), sampleRound({ id: 'a-4', priority: 1 }),
  ];
  assert.deepEqual(pendingQueue(rounds).map((round) => round.id), ['a-2', 'a-4', 'a-1']);
});

test('a processed round leaves the rounds the user can step through, until its answer changes', async () => {
  const library = await libraryWith(sampleRound());
  const id = ID;
  await saveAnswer(library, id, { verdict: 'none', shownOrder: ['a', 'b', 'c'] });
  assert.equal(visitOrder(await listRounds(library)).length, 1);
  assert.deepEqual(await markProcessed(library), [id]);
  assert.equal(visitOrder(await listRounds(library)).length, 0);
  // An answer changed after that has not been processed.
  await saveAnswer(library, id, { verdict: 'skipped', shownOrder: ['a', 'b', 'c'] });
  assert.equal(visitOrder(await listRounds(library)).length, 1);
});

test('an instance waits on and marks only its own rounds', async () => {
  const library = await libraryWith(sampleRound({ instance: 'kitchen' }));
  const rounds = roundsDir(library);
  for (const [id, instance] of [['2026-01-01-002-garden', 'garden'], ['2026-01-01-003-nobody', undefined]]) {
    await writeRound(library, 'interfaces', sampleRound({ id, instance }));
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
});

test('a command that names an instance works where that instance has its tab', async () => {
  try {
    const library = await libraryWith(sampleRound(), 'recipes');
    newMachine(library);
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
  }
});

test('a tab is kept with its library, its work by a path that holds on any machine', async () => {
  const library = await libraryWith(sampleRound());
  const other = await libraryWith(sampleRound());
  newMachine(library);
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
});

test('the site names an instance for each request without disturbing the others', async () => {
  const library = await libraryWith(sampleRound({ instance: 'kitchen' }));
  await writeRound(library, 'interfaces', sampleRound({ id: '2026-01-01-002-garden', instance: 'garden' }));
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
  await writeRound(library, 'interfaces', sampleRound({ id: '2026-02-10-001-toggle', answer: answered('2026-02-10T09:00:00.000Z') }), 'two');
  await writeRound(library, 'interfaces', sampleRound({ id: '2026-02-11-002-toggle' }), 'two');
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
});
