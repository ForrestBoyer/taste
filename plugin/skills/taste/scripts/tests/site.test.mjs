// The training site and the scripts agents use with it, run as they are
// for real, on a site and a library of their own.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { liveListener } from '../lib/site.mjs';
import { writeInstance } from '../lib/store.mjs';
import { folder, git, makeLibrary, newMachine, run } from './home.mjs';

const AREAS = [
  { id: 'everything', about: 'Anything at all' },
  { id: 'screens', about: 'Screens', within: ['everything'], guide: 'interfaces' },
  { id: 'letters', about: 'Letters', within: ['everything'] },
];
const round = (id, instance) => ({
  id, instance, context: 'birthday-letter', topics: ['parts/opening'], question: `Which ${id}?`, viewport: { width: 400, height: 300 },
  options: [{ id: 'a', file: 'a.html', label: 'Short' }, { id: 'b', file: 'b.html', label: 'Long' }], answer: null,
});
const answer = (chosen) => ({ verdict: 'chosen', chosen: [chosen], shownOrder: ['a', 'b'] });

let origin;
let remote;
let library;
let server;
const get = (at, options) => fetch(`${origin}${at}`, { redirect: 'manual', ...options });
const post = (at, body) => get(at, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
const roundFile = (id) => path.join(library, 'areas', 'letters', 'profiles', 'one', 'rounds', id, 'round.json');
const roundOf = async (id) => JSON.parse(await fs.readFile(roundFile(id), 'utf8'));

async function until(done, what) {
  for (const deadline = Date.now() + 20_000; Date.now() < deadline; await sleep(100)) if (await done()) return;
  assert.fail(`Waited 20 seconds for ${what}`);
}

before(async () => {
  const home = folder('site');
  git(home, 'init', '-q', '--bare', '--template=', 'remote.git');
  remote = path.join(home, 'remote.git');
  const root = path.join(home, 'mine');
  library = await makeLibrary(AREAS, { letters: [round('r-1', 'cards'), round('r-2', 'cards'), round('r-3', 'notes'), round('r-4', 'talk')] }, path.join(root, 'library'));
  await fs.writeFile(path.join(path.dirname(roundFile('r-1')), 'clip.mp4'), '0123456789');
  await fs.mkdir(path.join(library, 'areas', 'screens', 'profiles', 'one', 'components'));
  await fs.writeFile(path.join(library, 'areas', 'screens', 'profiles', 'one', 'components', 'toggle.html'), '<!doctype html><html><head><title>Toggle</title><meta name="group" content="Fields"></head></html>');
  const work = path.join(home, 'work');
  await fs.mkdir(work);
  await fs.writeFile(path.join(work, 'work.json'), JSON.stringify({ name: 'Garden plan', parts: [{ id: 'beds', name: 'Raised beds' }] }));
  newMachine(library);
  git(root, 'init', '-q', '--template=');
  for (const [name, area] of [['cards', 'letters'], ['notes', 'letters'], ['talk', 'letters'], ['kit', 'screens']]) await writeInstance({ name, library, area, profile: 'one' });
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'Start');
  git(root, 'remote', 'add', 'origin', remote);
  git(root, 'push', '-q', '-u', 'origin', 'main');

  server = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url)), '--port', '0'], { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true });
  const [said] = await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(() => assert.fail('The site did not start'))]);
  origin = String(said).match(/http:\/\/127\.0\.0\.1:\d+/)[0];

  const opened = await run('site.mjs', 'open', 'garden', '--area', 'letters', '--work', work);
  assert.equal(opened.code, 0, opened.stderr);
  assert.match(opened.stdout, new RegExp(`Tab: ${origin}/garden/`));
});

after(async () => {
  if (!server) return;
  assert.equal(server.exitCode, null, 'The site stopped during the tests');
  server.kill();
  await once(server, 'exit');
});

test('every page of a tab opens with all it needs, and a section the tab lacks leads to its rounds', async () => {
  const assets = new Set();
  for (const [at, current] of [['/cards/', 'Training'], ['/kit/playground', 'Playground'], ['/kit/library', 'Library'], ['/kit/kitchen-sink', 'Library'], ['/garden/work', 'Work']]) {
    const response = await get(at);
    const html = await response.text();
    assert.equal(response.status, 200, at);
    assert.match(html, new RegExp(`aria-current="page">${current}</a>`), at);
    if (at.startsWith('/kit/')) assert.match(html, /<a href="\.\/">Training<\/a><a href="playground".*><a href="library"/, at);
    if (current === 'Library') assert.match(html, /window\.stageData = \[\{"id":"toggle","name":"Toggle","group":"Fields"/, at);
    if (current === 'Work') assert.match(html, /window\.work = \{"name":"Garden plan"/);
    for (const [, src] of html.matchAll(/(?:src|href)="(\/[a-z-]+\.(?:js|css))"/g)) assets.add(src);
  }
  assert.ok(assets.has('/app.js'));
  for (const src of [...assets, '/playground-feedback.js']) assert.equal((await get(src)).status, 200, src);
  for (const [at, to] of [['/cards/library', '/cards/'], ['/cards/kitchen-sink', '/cards/'], ['/cards/work', '/cards/'], ['/garden/library', '/garden/'], ['/closed/', '/']]) {
    assert.equal((await get(at)).headers.get('location'), to, at);
  }
});

test('an answer given on the site is kept, pushed, and leads to the next round of that tab only', async () => {
  assert.equal((await (await get('/cards/api/state')).json()).next.id, 'r-1');
  for (const [at, body, status] of [
    ['/cards/api/rounds/r-3/answer', answer('a'), 404],
    ['/cards/api/rounds/r-1/answer', answer('z'), 400],
    ['/cards/api/rounds/r-1/answer', '{"verdict":', 400],
  ]) assert.equal((await post(at, body)).status, status, at);
  assert.equal((await roundOf('r-1')).answer, null);
  assert.equal((await roundOf('r-3')).answer, null);

  const answered = await post('/cards/api/rounds/r-1/answer', answer('b'));
  assert.equal(answered.status, 200);
  const { next, pending } = await answered.json();
  assert.deepEqual([next.id, pending], ['r-2', 1]);
  assert.deepEqual((await roundOf('r-1')).answer.chosen, ['b']);
  await until(() => git(remote, 'log', '--format=%s', 'main').split('\n').includes('cards: answer r-1'), 'the answer to be pushed');
});

test('what the user asks for on the Work page and says of a component is kept', async () => {
  const { parts } = await (await post('/garden/api/work/ask', { part: 'beds', next: true })).json();
  assert.equal(parts[0].next, true);
  const { stdout } = await run('work.mjs', '--instance', 'garden');
  assert.match(stdout, /beds — Raised beds — not asked, asked for next/);

  assert.equal((await post('/kit/api/playground/feedback', { kind: 'feedback', text: 'Too loud', component: 'toggle' })).status, 200);
  const said = JSON.parse(await fs.readFile(path.join(library, 'areas', 'screens', 'profiles', 'one', 'playground', 'feedback.jsonl'), 'utf8'));
  assert.deepEqual([said.instance, said.component, said.text], ['kit', 'toggle', 'Too loud']);
});

test('only media is served from a round, whole or in the part asked for', async () => {
  const clip = '/cards/media/letters/one/r-1/clip.mp4';
  assert.equal(await (await get(clip)).text(), '0123456789');
  for (const [range, status, body] of [['bytes=2-4', 206, '234'], ['bytes=7-', 206, '789'], ['bytes=-2', 206, '89'], ['bytes=20-', 416, '']]) {
    const part = await get(clip, { headers: { range } });
    assert.deepEqual([part.status, await part.text()], [status, body], range);
  }
  for (const at of ['/cards/media/letters/one/r-1/round.json', '/cards/media/letters/one/r-1/..%2F..%2Fsecret.mp4', '/garden/work/file/work.json', '/cards/components/..%2Fcurrent.html']) {
    assert.equal((await get(at)).status, 404, at);
  }
});

test('one agent listens to a tab at a time, and is told an answer once', async () => {
  const listening = run('wait.mjs', '--instance', 'talk', '--timeout-minutes', '1');
  await until(() => liveListener('talk'), 'the agent to listen');
  const second = await run('wait.mjs', '--instance', 'talk');
  assert.equal(second.code, 3, second.stdout);
  assert.match(second.stderr, /Another session has been listening to the tab "talk"/);

  assert.equal((await post('/talk/api/rounds/r-4/answer', answer('b'))).status, 200);
  const first = await listening;
  assert.equal(first.code, 0, first.stderr);
  assert.match(first.stdout, /talk — area letters, profile one — 0 waiting, wants 5 more\n.*Answered r-4: Which r-4\?\n.*Chose 2 "Long" \(b\); left 1 "Short" \(a\)/);

  const again = await run('wait.mjs', '--instance', 'talk', '--timeout-minutes', '0');
  assert.match(again.stdout, /nothing new in this tab/);
  assert.doesNotMatch(again.stdout, /Answered/);

  // Processed, it is gone from the page.
  assert.match((await run('processed.mjs', '--instance', 'talk')).stdout, /Processed 1: r-4/);
  assert.deepEqual(await (await get('/talk/api/answered')).json(), []);
});
