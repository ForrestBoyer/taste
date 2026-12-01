import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { GUIDES, componentsDir, declaredIn, inTab, listComponents, listPlaygroundFeedback, savePlaygroundFeedback } from '../lib/store.mjs';
import { describeFeedback, siteNews } from '../lib/listen.mjs';

const AREAS = [
  { id: 'everything', about: 'Anything at all' },
  { id: 'screens', about: 'Screens', within: ['everything'], guide: 'interfaces' },
];

async function emptyLibrary() {
  const library = await fs.mkdtemp(path.join(os.tmpdir(), 'taste-'));
  await fs.writeFile(path.join(library, 'areas.json'), JSON.stringify({ areas: AREAS }));
  await fs.mkdir(path.join(library, 'areas', 'screens', 'profiles', 'one', 'rounds'), { recursive: true });
  return library;
}

const tab = (library) => ({ name: 'kit', library, area: 'screens', profile: 'one' });
const page = (title, metas = {}) => `<!doctype html><html><head><title>${title}</title>${Object.entries(metas).map(([name, content]) => `<meta name="${name}" content="${content}">`).join('')}</head></html>`;

test('a component page declares its name, group, devices and whether it has volumes', () => {
  assert.deepEqual(declaredIn(page('Lines &amp; areas', { group: 'Charts', devices: 'mobile desktop', volumes: 'low medium high' }), 'line-chart'), { id: 'line-chart', name: 'Lines & areas', group: 'Charts', devices: ['desktop', 'mobile'], volumes: true });
  assert.deepEqual(declaredIn(page('Toggle', { devices: 'mobile' }), 'toggle'), { id: 'toggle', name: 'Toggle', group: 'Other', devices: ['mobile'], volumes: false });
  // What is left out or wrong falls back, so the component is still found.
  assert.deepEqual(declaredIn('', 'half-made'), { id: 'half-made', name: 'half-made', group: 'Other', devices: ['desktop', 'mobile'], volumes: false });
  assert.equal(declaredIn(page('Tabs', { volumes: 'low high' }), 'tabs').volumes, false);
});

test('components are listed by group, in the order given, then by name', async () => {
  const library = await emptyLibrary();
  await inTab(tab(library), async () => {
    assert.deepEqual(await listComponents(library), []);
    const folder = componentsDir(library);
    await fs.mkdir(folder);
    for (const [id, title, group] of [['a', 'Zoom', 'Fields'], ['b', 'Bar 10', 'Charts'], ['c', 'Bar 2', 'Charts'], ['d', 'Tree', 'Lists']]) await fs.writeFile(path.join(folder, `${id}.html`), page(title, { group }));
    await fs.writeFile(path.join(folder, 'README.md'), 'Not a component');
    await fs.writeFile(path.join(folder, 'shared.js'), '');
    const names = async () => (await listComponents(library)).map(({ name }) => name);
    assert.deepEqual(await names(), ['Bar 2', 'Bar 10', 'Zoom', 'Tree']);
    await fs.writeFile(path.join(folder, 'groups.json'), '["Lists","Fields"]');
    assert.deepEqual(await names(), ['Tree', 'Zoom', 'Bar 2', 'Bar 10']);
    await fs.writeFile(path.join(folder, 'groups.json'), '["Lis');
    assert.equal((await names()).length, 4);
  });
});

test('feedback on a component is kept with the playground feedback and told by its name', async () => {
  const library = await emptyLibrary();
  const record = tab(library);
  const base = { page: 'data-table.html', target: { name: 'row: Total', path: 'tr' }, scheme: 'dark' };
  await inTab(record, async () => {
    await savePlaygroundFeedback(library, { ...base, kind: 'score', score: 4, component: 'data-table', device: 'desktop', volume: 'high' });
    await savePlaygroundFeedback(library, { ...base, page: 'desktop.html', kind: 'feedback', text: 'Too loud', component: '../x', device: 'tv', volume: 'huge' });
    const [first, second] = await listPlaygroundFeedback(library);
    assert.deepEqual([first.component, first.device, first.volume], ['data-table', 'desktop', 'high']);
    assert.deepEqual([second.component, second.device, second.volume], [undefined, undefined, undefined]);
  });
  const news = await siteNews([record]);
  assert.deepEqual(news.tabs[0].feedback.map(describeFeedback), [
    'Library feedback on data-table: score 4/10 | desktop, high volume, dark | row: Total | tr',
    'Playground feedback: feedback | desktop.html, dark | row: Total | tr | "Too loud"',
  ]);
});

test('the guides say which have a playground', () => {
  assert.equal(GUIDES.interfaces.playground, true);
  assert.equal(GUIDES.video.playground, undefined);
});
