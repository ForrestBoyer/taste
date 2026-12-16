#!/usr/bin/env node
// The training site: serves every open instance, each in a tab of its own
// at /<instance>/, and records answers into each one's library. What it
// records is pushed at once, and it pulls every little while, so another
// machine's site shows the same tabs, rounds and answers.
// Usage: node server.mjs [--port <n>] [--host 127.0.0.1]
// Agents do not run this themselves: `site.mjs open` starts it when it is
// not running. It takes the port it had last time when that is free, so a
// page left open still works, and otherwise the first free one.

import http from 'node:http';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { playgroundDir, componentsDir, listComponents, declaredIn, guideOf, pendingQueue, listRounds, loadRoundWithHtml, saveAnswer,
  visitOrder, loadSketchStrokes, isPending, roundsDir,
  savePlaygroundFeedback, playgroundFeedbackPath, profileName, profilesDir, knownLibraries,
  areaName, readAreas, guideName, roundMediaPath, MEDIA_TYPES,
  withNamed, instanceName, isOwn, readInstance, writeInstance, listInstances, answeredAs } from './lib/store.mjs';
import { askSite, liveListener, readSite, serverCode, waitsPath, writeSite } from './lib/site.mjs';
import { PULL_MS, pullLibrary, share } from './lib/sync.mjs';
import { requestsPath, saveRequest, workFilePath, workView } from './lib/work.mjs';

const { values: args } = parseArgs({
  options: {
    port: { type: 'string' },
    host: { type: 'string', default: '127.0.0.1' },
  },
});
const FIRST_PORT = 4747;
const PORTS_TO_TRY = 50;
const shownHost = args.host === '0.0.0.0' ? 'localhost' : args.host;
// The mark of the code this server was started from.
const CODE = serverCode();
const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/app');
const staticFiles = {
  '/app.css': ['app.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/site-tabs.js': ['site-tabs.js', 'text/javascript; charset=utf-8'],
  '/motion-clock.js': ['motion-clock.js', 'text/javascript; charset=utf-8'],
  '/option-media.js': ['option-media.js', 'text/javascript; charset=utf-8'],
  '/choices.js': ['choices.js', 'text/javascript; charset=utf-8'],
  '/component-size.js': ['component-size.js', 'text/javascript; charset=utf-8'],
  '/library.css': ['library.css', 'text/css; charset=utf-8'],
  '/library.js': ['library.js', 'text/javascript; charset=utf-8'],
  '/stage.css': ['stage.css', 'text/css; charset=utf-8'],
  '/stage.js': ['stage.js', 'text/javascript; charset=utf-8'],
  '/playground-feedback.js': ['playground-feedback.js', 'text/javascript; charset=utf-8'],
  '/dictation.js': ['dictation.js', 'text/javascript; charset=utf-8'],
};
// The pages of a tab, by what follows the instance in the address.
const pages = { '/': 'index.html', '/playground': 'playground.html', '/library': 'library.html', '/kitchen-sink': 'library.html', '/work': 'work.html' };
// The sections a tab has, each a page: a tab that improves a piece of work
// has its rounds and the work; any other has its training and playground, and the
// component library where its area's guide has a playground.
const SECTIONS = {
  work: [['./', 'Rounds', 'index.html'], ['work', 'Work', 'work.html']],
  training: [['./', 'Training', 'index.html'], ['playground', 'Playground', 'playground.html'], ['library', 'Library', 'library.html']],
};
const COMPONENT_PAGES = ['library.html'];
// The playground: every settled decision used together in one desktop and
// one mobile app. The component library: one page for each component. Both
// are built from the taste, so they live in the library and not here.
const NO_PLAYGROUND = '<!doctype html><meta charset="utf-8"><body style="margin:0;height:100vh;display:grid;place-items:center;font:15px system-ui;color:#8e8e93;background:Canvas">Nothing here yet. It fills in as decisions settle.';
const PAGE_FIRST = `<script>(function(){var q=new URLSearchParams(location.search),v=q.get('volume'),d=q.get('device'),K={theme:['light','dark'],volume:['low','medium','high'],device:['desktop','mobile']};var t=q.get('theme')==='dark'?'dark':'light',r=document.documentElement;r.dataset.theme=t;r.dataset.volume=K.volume.indexOf(v)<0?'medium':v;r.dataset.device=K.device.indexOf(d)<0?(/\\/mobile\\.html$/.test(location.pathname)?'mobile':'desktop'):d;addEventListener('message',function(e){if(e.source!==parent||!e.data)return;['theme','volume'].forEach(function(k){var x=e.data[k];if(K[k].indexOf(x)<0||r.dataset[k]===x)return;var P=[r].concat([].slice.call(document.querySelectorAll('body,body *'))).filter(function(n){return n.scrollTop||n.scrollLeft}).map(function(n){return[n,n.scrollTop,n.scrollLeft]});r.dataset[k]=x;dispatchEvent(new CustomEvent(k,{detail:x}));P.forEach(function(p){p[0].scrollTop=p[1];p[0].scrollLeft=p[2]})})});r.style.colorScheme=t;r.style.background=t==='dark'?'#000':'#fff';addEventListener('DOMContentLoaded',function(){r.style.background='';r.style.colorScheme=''})})()</script>`;
const playgroundTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
// Sketches make answers larger than text alone.
const MAX_BODY_BYTES = 4 * 1024 * 1024;
// Changes each time the server starts, so an open page knows to reload.
const VERSION = String(Date.now());

// What the page shows: one round, and whether there is one before and after
// it in the order the user walks through. Without an id it is the first
// round still waiting.
// An option that uses media from its round's folder names each file alone,
// as it would opened from disk. A base address makes those names resolve
// here; options without media get none, so their own links are untouched.
function withMediaBase(library, html, roundId) {
  const base = `<base href="/${instanceName()}/media/${areaName(library)}/${profileName(library)}/${roundId}/">`;
  const head = html.match(/<head[^>]*>/i);
  if (!head) return base + html;
  const at = head.index + head[0].length;
  return html.slice(0, at) + base + html.slice(at);
}

async function roundForPage(library, round) {
  const full = await loadRoundWithHtml(library, round);
  if (!full.media) return full;
  return {
    ...full,
    options: full.options.map((option) => ({ ...option, html: withMediaBase(library, option.html, round.id) })),
    ...(full.tester ? { tester: { ...full.tester, html: withMediaBase(library, full.tester.html, round.id) } } : {}),
  };
}

// A media file is sent whole, or in the part asked for: players ask for
// parts to seek, and some will not play without them.
async function sendMedia(request, response, file) {
  const stat = await fs.stat(file).catch(() => null);
  if (!stat?.isFile()) return send(response, 404, { error: 'Not found' });
  const type = MEDIA_TYPES[path.extname(file).toLowerCase()];
  const range = request.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  let start = 0;
  let end = stat.size - 1;
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), end);
    } else {
      start = Math.max(stat.size - Number(range[2]), 0);
    }
    if (start > end || start >= stat.size) {
      response.writeHead(416, { 'content-range': `bytes */${stat.size}` });
      return response.end();
    }
  }
  const partial = Boolean(range) && (start > 0 || end < stat.size - 1 || Boolean(range[1] || range[2]));
  response.writeHead(partial ? 206 : 200, {
    'content-type': type,
    'content-length': end - start + 1,
    'accept-ranges': 'bytes',
    'cache-control': 'no-store',
    ...(partial ? { 'content-range': `bytes ${start}-${end}/${stat.size}` } : {}),
  });
  if (request.method === 'HEAD') return response.end();
  return createReadStream(file, { start, end }).pipe(response);
}

// The rounds a tab shows: its own instance's and no other's.
async function ownRounds(library) {
  return (await listRounds(library)).filter(isOwn);
}

// Every open tab asks how many rounds wait in every tab, every few
// seconds, and two instances may train in one profile. The rounds of a
// profile are read once for all who ask within a second.
const KEEP_MS = 1000;
const recentRounds = new Map();
function roundsLately(library) {
  const key = roundsDir(library);
  const kept = recentRounds.get(key);
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.rounds;
  const rounds = listRounds(library);
  recentRounds.set(key, { at: Date.now(), rounds });
  return rounds;
}

const namesOf = (record) => ({ instance: record.name, area: record.area, profile: record.profile });

// How long the user sits at a tab with nothing to answer while an agent is
// listening: the time the rounds kept them waiting. A page says every few
// seconds whether it is in view with no round to show. Each stretch is
// written to the waits file when it ends, and the one going on is told to
// whoever asks for the tabs.
const GONE_MS = 30_000;
const SHORTEST_WAIT_MS = 5000;
const waiting = new Map();

async function endWait(name, to) {
  const stretch = waiting.get(name);
  waiting.delete(name);
  if (to - stretch.from < SHORTEST_WAIT_MS) return;
  const line = { tab: name, area: stretch.area, profile: stretch.profile, from: new Date(stretch.from).toISOString(), to: new Date(to).toISOString(), seconds: Math.round((to - stretch.from) / 1000) };
  await fs.appendFile(waitsPath(), `${JSON.stringify(line)}\n`);
}

async function noteWaiting(record, isWaiting) {
  const now = Date.now();
  const stretch = waiting.get(record.name);
  // A page that stopped saying so was closed or put away: the wait ended
  // when it was last heard from.
  if (stretch && now - stretch.last > GONE_MS) await endWait(record.name, stretch.last);
  else if (stretch && !isWaiting) await endWait(record.name, now);
  if (!isWaiting) return;
  const open = waiting.get(record.name);
  if (open) open.last = now;
  else waiting.set(record.name, { area: record.area, profile: record.profile, from: now, last: now });
}

// When the wait going on at a tab began, or null when nobody is waiting
// there.
function waitingSince(name) {
  const stretch = waiting.get(name);
  return stretch && Date.now() - stretch.last <= GONE_MS ? new Date(stretch.from).toISOString() : null;
}

// The tabs of the site: every open instance, with how many of its rounds
// wait. A tab whose rounds cannot be read has no count; its own page says
// what is wrong.
async function tabs() {
  return Promise.all((await listInstances()).map(async (record) => ({
    name: record.name,
    area: record.area,
    profile: record.profile,
    pending: await withNamed(namesOf(record), async () => (await roundsLately(record.library)).filter((round) => isOwn(round) && isPending(round)).length).catch(() => null),
    waitingSince: waitingSince(record.name),
    work: Boolean(record.work),
  })));
}

// The site's light or dark: the one chosen at the top right, remembered in
// the browser, or else the system's. It is set before the page paints, and
// site-tabs.js keeps it.
const APPEARANCE_FIRST = "(function(){var s=localStorage.getItem('taste-appearance');document.documentElement.dataset.appearance=s==='light'||s==='dark'?s:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'})();";
const APPEARANCE_SWITCH = '<button type="button" id="appearance" class="icon site-mode" aria-label="Light or dark, for the site"><svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700"/></svg><svg class="moon" viewBox="0 0 24 24"><path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/></svg><span class="tip">Site light or dark</span></button>';

// A page of the site, carrying the tabs as they are now so the row is
// drawn with the page and not a moment after it.
// Whether a tab has the sections that show components: it trains an area whose guide has a
// playground. An area that cannot be read has none; its page says why.
function hasComponents(record) {
  if (!record || record.work) return false;
  try {
    return Boolean(withNamed(namesOf(record), () => guideOf(record.library)).playground);
  } catch {
    return false;
  }
}

// What the Playground or Library page is served with, so the
// page is whole in its first frame.
async function stageData(file, { library }) {
  if (COMPONENT_PAGES.includes(file)) return listComponents(library);
  const page = async (device) => declaredIn(await fs.readFile(path.join(playgroundDir(library), `${device}.html`), 'utf8').catch(() => ''), device);
  return { desktop: await page('desktop'), mobile: await page('mobile') };
}

async function sitePage(file, record) {
  const html = await fs.readFile(path.join(appDir, file), 'utf8');
  const open = JSON.stringify(await tabs()).replaceAll('<', '\\u003c');
  const sections = SECTIONS[record?.work ? 'work' : 'training']
    .filter(([, , page]) => !COMPONENT_PAGES.includes(page) || hasComponents(record))
    .map(([href, name, page]) => `<a href="${href}"${page === file ? ' aria-current="page"' : ''}>${name}</a>`).join('');
  // The Work page is served with the work, so it is whole in its first
  // frame. A record that cannot be read is said on the page.
  const work = file === 'work.html' && record?.work
    ? `window.work = ${JSON.stringify(await workView(record).catch((error) => ({ error: error.message }))).replaceAll('<', '\\u003c')};`
    : '';
  const stage = COMPONENT_PAGES.includes(file) || file === 'playground.html'
    ? `window.stageData = ${JSON.stringify(await stageData(file, record)).replaceAll('<', '\\u003c')};`
    : '';
  return html.replace('<head>', () => `<head>\n  <script>${APPEARANCE_FIRST}window.siteTabs = ${open};${work}${stage}</script>`).replace('<!--sections-->', () => sections + APPEARANCE_SWITCH);
}

async function state(library, id, step = 0, withRound = true) {
  const rounds = await ownRounds(library);
  const pending = pendingQueue(rounds);
  const order = visitOrder(rounds);
  const answered = rounds.length - pending.length;
  // Where the first waiting round sits among the rounds the page can show.
  const first = order.length - pending.length;
  const from = id ? order.findIndex((round) => round.id === id) : first;
  if (from < 0) throw Object.assign(new Error(`No round "${id}"`), { status: 404 });
  const at = Math.min(Math.max(from + step, 0), order.length);
  const round = order[at];
  return {
    version: VERSION,
    instance: instanceName(),
    area: areaName(library),
    areas: readAreas(library).map((area) => ({ id: area.id, about: area.about })),
    guide: guideName(library),
    profile: profileName(library),
    profiles: await profileNames(library),
    pending: pending.length,
    answered,
    before: at > 0,
    // After the last answered round comes the wait for new ones.
    after: at < order.length - 1 || at < first,
    next: round && withRound ? { ...(await roundForPage(library, round)), strokes: await loadSketchStrokes(library, round) } : null,
  };
}

async function profileNames(library) {
  const entries = await fs.readdir(profilesDir(library), { withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

async function readBody(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('Answer is too large'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Answer is not valid JSON'), { status: 400 });
  }
}

function send(response, status, body, type = 'application/json; charset=utf-8') {
  response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  response.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}

function redirect(response, to) {
  response.writeHead(302, { location: to, 'cache-control': 'no-store' });
  response.end();
}

// What one tab serves, with its instance, area and profile named: `rest`
// is the address after the instance.
async function serveInstance(request, response, url, record, rest) {
  const { library } = record;
  const get = request.method === 'GET';
  if (get && pages[rest]) {
    // A section the tab does not have leads to its rounds.
    const lacks = COMPONENT_PAGES.includes(pages[rest]) ? !hasComponents(record) : (rest === '/work') !== Boolean(record.work) && rest !== '/';
    if (lacks) return redirect(response, `/${record.name}/`);
    return send(response, 200, await sitePage(pages[rest], record), 'text/html; charset=utf-8');
  }
  // The work a tab improves: its parts and what is decided for each, the
  // pictures and video that show them, and what the user asks for there.
  if (record.work) {
    if (get && rest === '/api/work') return send(response, 200, await workView(record));
    const captureMatch = rest.match(/^\/work\/file\/([^/]+)$/);
    if ((get || request.method === 'HEAD') && captureMatch) {
      const file = workFilePath(record.work, decodeURIComponent(captureMatch[1]));
      if (!file) return send(response, 404, { error: 'Not found' });
      return sendMedia(request, response, file);
    }
    if (request.method === 'POST' && rest === '/api/work/ask') {
      const entry = await saveRequest(record.work, await readBody(request));
      console.log(`${record.name}: asked ${JSON.stringify(entry)}`);
      share(record.library, [requestsPath(record.work)], `${record.name}: ask about the part ${entry.part}`);
      return send(response, 200, await workView(record));
    }
  }
  if (get && rest === '/api/components') return send(response, 200, await listComponents(library));
  const playgroundMatch = rest.match(/^\/(playground|components)\/([a-z0-9-]+\.(html|css|js|svg))$/);
  if (get && playgroundMatch) {
    const file = await fs.readFile(path.join(playgroundMatch[1] === 'components' ? componentsDir(library) : playgroundDir(library), playgroundMatch[2])).catch((error) => {
      if (error.code === 'ENOENT' && playgroundMatch[3] === 'html') return NO_PLAYGROUND;
      throw Object.assign(error, { status: error.code === 'ENOENT' ? 404 : undefined });
    });
    // Every such page takes feedback: right-click anything on it. The theme
    // and volume are set before anything is drawn, so a dark page never
    // shows a light frame first.
    const page = playgroundMatch[3] === 'html' ? `${String(file).replace(/<head>/i, () => `<head>${PAGE_FIRST}`)}<script src="/dictation.js"></script><script src="/playground-feedback.js"></script>` : file;
    return send(response, 200, page, playgroundTypes[`.${playgroundMatch[3]}`]);
  }
  // A round's own pictures, video and sound, for its options to use. The
  // address names the area and profile the round is in, so it still works
  // after the tab moves to another.
  const mediaMatch = rest.match(/^\/media\/([a-z0-9-]+)\/([a-z0-9-]+)\/([a-z0-9-]+)\/([^/]+)$/);
  if ((get || request.method === 'HEAD') && mediaMatch) {
    const [, area, profile, roundId, name] = mediaMatch;
    const file = withNamed({ instance: record.name, area, profile }, () => roundMediaPath(library, roundId, decodeURIComponent(name)));
    if (!file) return send(response, 404, { error: 'Not found' });
    return sendMedia(request, response, file);
  }
  if (get && rest === '/api/state') return send(response, 200, await state(library));
  // The rounds the user can still go back to, each with one option to
  // picture it by: the one they chose, or else the first they were shown.
  if (get && rest === '/api/answered') {
    const rounds = visitOrder(await ownRounds(library)).filter((round) => round.answer);
    return send(response, 200, await Promise.all(rounds.map(async (round) => {
      const full = await roundForPage(library, round);
      const picked = round.answer.chosen?.[0] ?? round.answer.shownOrder?.[0];
      const option = full.options.find((candidate) => candidate.id === picked) ?? full.options[0];
      return {
        id: round.id,
        subject: round.subject ?? round.topics?.[0]?.split('/').pop().replaceAll('-', ' ') ?? '',
        answered: answeredAs(round),
        viewport: full.viewport,
        stacked: round.stacked ?? 1,
        ...(round.views ? { views: round.views } : {}),
        html: option.html,
      };
    })));
  }
  // Where a round stands, without the round itself: the page asks often.
  if (get && rest === '/api/position') {
    const at = url.searchParams.get('at') || null;
    const position = await state(library, at, 0, false);
    await noteWaiting(record, !at && position.pending === 0 && url.searchParams.get('seen') === '1' && Boolean(liveListener(record.name)));
    return send(response, 200, position);
  }
  // The round before or after the one on screen, or with a step of 0 that
  // round again. Nothing is changed.
  if (get && rest === '/api/visit') {
    const step = { '-1': -1, 0: 0 }[url.searchParams.get('step')] ?? 1;
    return send(response, 200, await state(library, url.searchParams.get('from') || null, step));
  }
  const answerMatch = rest.match(/^\/api\/rounds\/([a-z0-9-]+)\/answer$/);
  if (request.method === 'POST' && answerMatch) {
    // A tab answers only its own instance's rounds.
    if (!(await ownRounds(library)).some((round) => round.id === answerMatch[1])) throw Object.assign(new Error(`No round "${answerMatch[1]}"`), { status: 404 });
    const answer = await saveAnswer(library, answerMatch[1], await readBody(request));
    recentRounds.clear();
    console.log(`${record.name}: answered ${answerMatch[1]} (${answer.verdict} ${answer.chosen.join(', ')})`.trim());
    share(library, [path.join(roundsDir(library), answerMatch[1])], `${record.name}: answer ${answerMatch[1]}`);
    // On to the round after this one, which for a new answer is the next
    // one waiting.
    return send(response, 200, await state(library, answerMatch[1], 1));
  }
  // Train in another area, or another profile of the area. It moves this
  // instance and nothing else: its record changes, so its agent's scripts
  // follow, and the library's own current area and profile stay as they
  // are.
  if (request.method === 'POST' && rest === '/api/area') {
    const { name } = await readBody(request);
    if (!readAreas(library).some((area) => area.id === name)) throw Object.assign(new Error(`No area "${name}"`), { status: 404 });
    // The profile is the new area's own current one.
    const profile = withNamed({ instance: record.name, area: name }, () => profileName(library));
    share(library, [await writeInstance({ ...record, area: name, profile })], `${record.name}: train in the area ${name}`);
    console.log(`${record.name}: area ${name}`);
    return send(response, 200, { ok: true });
  }
  if (request.method === 'POST' && rest === '/api/profile') {
    const { name } = await readBody(request);
    if (!(await profileNames(library)).includes(name)) throw Object.assign(new Error(`No profile "${name}"`), { status: 404 });
    share(library, [await writeInstance({ ...record, profile: name })], `${record.name}: train in the profile ${name}`);
    console.log(`${record.name}: profile ${name}`);
    return send(response, 200, { ok: true });
  }
  if (request.method === 'POST' && rest === '/api/playground/feedback') {
    const entry = await savePlaygroundFeedback(library, await readBody(request));
    share(library, [playgroundFeedbackPath(library)], `${record.name}: feedback on ${entry.component ?? entry.page}`);
    console.log(`${record.name}: feedback${entry.component ? ` on ${entry.component}` : ''} (${entry.kind}${entry.score ? ` ${entry.score}` : ''}) on ${entry.target.name}`);
    return send(response, 200, { ok: true });
  }
  return send(response, 404, { error: 'Not found' });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const { pathname } = url;
  const get = request.method === 'GET';
  try {
    if (get && staticFiles[pathname]) {
      const [file, type] = staticFiles[pathname];
      return send(response, 200, await fs.readFile(path.join(appDir, file)), type);
    }
    // What the site says of itself: that it is the training site, which
    // process it is, and its tabs.
    if (get && pathname === '/api/site') return send(response, 200, { taste: true, pid: process.pid, version: VERSION, tabs: await tabs() });
    // The site's own address leads to a tab: the first with rounds
    // waiting, or else the first. With no tab open, the page says so.
    if (get && pathname === '/') {
      const open = await tabs();
      const first = open.find((tab) => tab.pending) ?? open[0];
      if (first) return redirect(response, `/${first.name}/`);
      return send(response, 200, await sitePage('index.html'), 'text/html; charset=utf-8');
    }
    const [, name, rest] = pathname.match(/^\/([a-z0-9-]+)(\/.*)?$/) ?? [];
    const record = name ? readInstance(name) : null;
    if (!record) {
      // A page of a tab that has closed leads back to the ones that are open.
      if (get && name && pages[rest ?? '/']) return redirect(response, '/');
      return send(response, 404, { error: 'Not found' });
    }
    if (!rest) return redirect(response, `/${name}/`);
    return await withNamed(namesOf(record), () => serveInstance(request, response, url, record, rest));
  } catch (error) {
    if (!error.status) console.error(error);
    send(response, error.status ?? 500, { error: error.message });
  }
});

// The port asked for, or else the first free one: the port the site had
// last time, so a page left open still works, then upward from the first.
const candidates = args.port
  ? [Number(args.port)]
  : [...new Set([readSite()?.port, ...Array.from({ length: PORTS_TO_TRY }, (_, index) => FIRST_PORT + index)].filter(Boolean))];

function listen(at = 0) {
  server.once('error', async (error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    // Two agents may start the site at the same moment. The one that finds
    // the other already there leaves it to serve.
    if (await askSite(shownHost, candidates[at])) {
      console.log(`The training site is already running at http://${shownHost}:${candidates[at]}`);
      process.exit(0);
    }
    if (at + 1 < candidates.length) return listen(at + 1);
    console.error(args.port ? `Port ${args.port} is in use. Leave --port out to take a free one.` : `No free port from ${FIRST_PORT} to ${FIRST_PORT + PORTS_TO_TRY - 1}.`);
    process.exit(2);
  });
  server.listen(candidates[at], args.host);
}
server.once('listening', async () => {
  server.removeAllListeners('error');
  const { port } = server.address();
  await writeSite({ host: shownHost, port, pid: process.pid, code: CODE, startedAt: new Date().toISOString() });
  console.log(`Taste training at http://${shownHost}:${port}`);
  const pull = async () => {
    for (const library of knownLibraries()) await pullLibrary(library);
    recentRounds.clear();
  };
  pull();
  setInterval(pull, PULL_MS).unref();
});
listen();
