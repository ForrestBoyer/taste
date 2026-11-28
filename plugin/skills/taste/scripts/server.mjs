#!/usr/bin/env node
// Serves the taste trial page and records answers into the library.
// Usage: node server.mjs [--instance <name>] [--port <n>] [--host 127.0.0.1] [--library <dir>] [--area <id>] [--profile <name>]
// Started with --instance, it is that agent's own page: it shows only that
// instance's rounds, keeps its own area and profile whatever the library's
// current pointers say, and takes a port of its own, the one it had last
// time when that is free. Several run side by side without sharing.

import http from 'node:http';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { playgroundDir, pendingQueue, listRounds, loadRoundWithHtml, saveAnswer,
  visitOrder, loadSketchStrokes,
  savePlaygroundFeedback, useProfile, profileName, profilesDir, currentProfilePath,
  useArea, areaName, areaChain, readAreas, currentAreaPath, guideName, roundMediaPath, MEDIA_TYPES,
  useNamed, instanceName, isOwn, readInstance, writeInstance, isRunning } from './lib/store.mjs';

const { values: args } = parseArgs({
  options: {
    instance: { type: 'string' },
    port: { type: 'string' },
    host: { type: 'string', default: '127.0.0.1' },
    library: { type: 'string' },
    area: { type: 'string' },
    profile: { type: 'string' },
  },
});
const FIRST_PORT = 4747;
const PORTS_TO_TRY = 50;
const lastRun = args.instance ? readInstance(args.instance) : null;
if (isRunning(lastRun)) {
  console.error(`The instance "${args.instance}" is already running at http://${lastRun.host}:${lastRun.port} (process ${lastRun.pid}). Use that page, stop it first, or name another instance.`);
  process.exit(2);
}
const library = useNamed(args);
// Fail at the start, not on the first request, when the area is unknown.
areaChain(library);
// An instance, or a server started on one area or profile, keeps its own
// place and never moves the library's current pointers.
const keepsOwnArea = Boolean(args.instance || args.area);
const keepsOwnProfile = Boolean(keepsOwnArea || args.profile);
const shownHost = args.host === '0.0.0.0' ? 'localhost' : args.host;

async function recordInstance(port) {
  if (!args.instance) return;
  await writeInstance({ name: args.instance, library, area: areaName(library), profile: profileName(library), host: shownHost, port, pid: process.pid, startedAt: new Date().toISOString() });
}
const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/app');
const staticFiles = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.css': ['app.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/motion-clock.js': ['motion-clock.js', 'text/javascript; charset=utf-8'],
  '/option-media.js': ['option-media.js', 'text/javascript; charset=utf-8'],
  '/playground': ['playground.html', 'text/html; charset=utf-8'],
  '/playground-feedback.js': ['playground-feedback.js', 'text/javascript; charset=utf-8'],
};
// The playground: every settled decision used together in one desktop and
// one mobile app. It is built from the taste, so it lives in the library.
const NO_PLAYGROUND = '<!doctype html><meta charset="utf-8"><body style="margin:0;height:100vh;display:grid;place-items:center;font:15px system-ui;color:#8e8e93;background:Canvas">Nothing here yet. It fills in as decisions settle.';
const THEME_FIRST = `<script>(function(){var t=new URLSearchParams(location.search).get('theme')==='dark'?'dark':'light',r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t;r.style.background=t==='dark'?'#000':'#fff';addEventListener('DOMContentLoaded',function(){r.style.background='';r.style.colorScheme=''})})()</script>`;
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
function withMediaBase(html, roundId) {
  const base = `<base href="/media/${areaName(library)}/${profileName(library)}/${roundId}/">`;
  const head = html.match(/<head[^>]*>/i);
  if (!head) return base + html;
  const at = head.index + head[0].length;
  return html.slice(0, at) + base + html.slice(at);
}

async function roundForPage(round) {
  const full = await loadRoundWithHtml(library, round);
  if (!full.media) return full;
  return {
    ...full,
    options: full.options.map((option) => ({ ...option, html: withMediaBase(option.html, round.id) })),
    ...(full.tester ? { tester: { ...full.tester, html: withMediaBase(full.tester.html, round.id) } } : {}),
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

// The rounds this server shows: its own instance's and no other's.
async function ownRounds() {
  return (await listRounds(library)).filter(isOwn);
}

async function state(id, step = 0, withRound = true) {
  const rounds = await ownRounds();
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
    profiles: await profileNames(),
    pending: pending.length,
    answered,
    before: at > 0,
    // After the last answered round comes the wait for new ones.
    after: at < order.length - 1 || at < first,
    next: round && withRound ? { ...(await roundForPage(round)), strokes: await loadSketchStrokes(library, round) } : null,
  };
}

async function profileNames() {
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

const server = http.createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  try {
    if (request.method === 'GET' && staticFiles[pathname]) {
      const [file, type] = staticFiles[pathname];
      return send(response, 200, await fs.readFile(path.join(appDir, file)), type);
    }
    const playgroundMatch = pathname.match(/^\/playground\/([a-z0-9-]+\.(html|css|js|svg))$/);
    if (request.method === 'GET' && playgroundMatch) {
      const file = await fs.readFile(path.join(playgroundDir(library), playgroundMatch[1])).catch((error) => {
        if (error.code === 'ENOENT' && playgroundMatch[2] === 'html') return NO_PLAYGROUND;
        throw Object.assign(error, { status: error.code === 'ENOENT' ? 404 : undefined });
      });
      // Every playground page takes feedback: right-click anything on it.
      // The theme is set before anything is drawn, so a dark page never
      // shows a light frame first.
      const page = playgroundMatch[2] === 'html' ? `${String(file).replace(/<head>/i, `<head>${THEME_FIRST}`)}<script src="/playground-feedback.js"></script>` : file;
      return send(response, 200, page, playgroundTypes[path.extname(playgroundMatch[1])]);
    }
    // A round's own pictures, video and sound, for its options to use.
    const mediaMatch = pathname.match(/^\/media\/([a-z0-9-]+)\/([a-z0-9-]+)\/([a-z0-9-]+)\/([^/]+)$/);
    if ((request.method === 'GET' || request.method === 'HEAD') && mediaMatch) {
      const [, area, profile, roundId, name] = mediaMatch;
      const file = area === areaName(library) && profile === profileName(library) ? roundMediaPath(library, roundId, decodeURIComponent(name)) : null;
      if (!file) return send(response, 404, { error: 'Not found' });
      return await sendMedia(request, response, file);
    }
    if (request.method === 'GET' && pathname === '/api/state') {
      return send(response, 200, await state());
    }
    // The rounds the user can still go back to, each with one option to
    // picture it by: the one they chose, or else the first they were shown.
    if (request.method === 'GET' && pathname === '/api/answered') {
      const rounds = visitOrder(await ownRounds()).filter((round) => round.answer);
      return send(response, 200, await Promise.all(rounds.map(async (round) => {
        const full = await roundForPage(round);
        const picked = round.answer.chosen?.[0] ?? round.answer.shownOrder?.[0];
        const option = full.options.find((candidate) => candidate.id === picked) ?? full.options[0];
        return {
          id: round.id,
          subject: round.subject ?? round.topics?.[0]?.split('/').pop().replaceAll('-', ' ') ?? '',
          answered: round.answer.verdict === 'chosen' ? round.answer.chosen.map((id) => full.options.find((o) => o.id === id)?.label ?? id).join(', ') : round.answer.verdict === 'none' ? 'None' : 'Skipped',
          viewport: full.viewport,
          stacked: round.stacked ?? 1,
          html: option.html,
        };
      })));
    }
    // Where a round stands, without the round itself: the page asks often.
    if (request.method === 'GET' && pathname === '/api/position') {
      const at = new URL(request.url, 'http://localhost').searchParams.get('at');
      return send(response, 200, await state(at || null, 0, false));
    }
    // The round before or after the one on screen. Nothing is changed.
    if (request.method === 'GET' && pathname === '/api/visit') {
      const query = new URL(request.url, 'http://localhost').searchParams;
      const step = { '-1': -1, 0: 0 }[query.get('step')] ?? 1;
      return send(response, 200, await state(query.get('from') || null, step));
    }
    const answerMatch = pathname.match(/^\/api\/rounds\/([a-z0-9-]+)\/answer$/);
    if (request.method === 'POST' && answerMatch) {
      const answer = await saveAnswer(library, answerMatch[1], await readBody(request));
      console.log(`answered ${answerMatch[1]} (${answer.verdict} ${answer.chosen.join(', ')})`.trim());
      // On to the round after this one, which for a new answer is the next
      // one waiting.
      return send(response, 200, await state(answerMatch[1], 1));
    }
    // Train in another area. A server that keeps its own place switches
    // only itself; otherwise the choice is kept in the library, so the
    // scripts follow it too.
    if (request.method === 'POST' && pathname === '/api/area') {
      const { name } = await readBody(request);
      if (!readAreas(library).some((area) => area.id === name)) throw Object.assign(new Error(`No area "${name}"`), { status: 404 });
      if (keepsOwnArea) useArea(name);
      else await fs.writeFile(currentAreaPath(library), `${name}\n`);
      // The profile is the new area's own.
      useProfile(null);
      await recordInstance(server.address().port);
      console.log(`area ${name}`);
      return send(response, 200, await state());
    }
    // Train in another profile of the area, kept in the library likewise.
    if (request.method === 'POST' && pathname === '/api/profile') {
      const { name } = await readBody(request);
      if (!(await profileNames()).includes(name)) throw Object.assign(new Error(`No profile "${name}"`), { status: 404 });
      if (keepsOwnProfile) useProfile(name);
      else {
        await fs.writeFile(currentProfilePath(library), `${name}\n`);
        useProfile(null);
      }
      await recordInstance(server.address().port);
      console.log(`profile ${name}`);
      return send(response, 200, await state());
    }
    if (request.method === 'POST' && pathname === '/api/playground/feedback') {
      const entry = await savePlaygroundFeedback(library, await readBody(request));
      console.log(`playground feedback (${entry.kind}${entry.score ? ` ${entry.score}` : ''}) on ${entry.target.name}`);
      return send(response, 200, { ok: true });
    }
    send(response, 404, { error: 'Not found' });
  } catch (error) {
    if (!error.status) console.error(error);
    send(response, error.status ?? 500, { error: error.message });
  }
});

// The port asked for, or else the first free one: the port this instance
// had last time, so a page left open still works, then upward from the
// first.
const candidates = args.port
  ? [Number(args.port)]
  : [...new Set([lastRun?.port, ...Array.from({ length: PORTS_TO_TRY }, (_, index) => FIRST_PORT + index)].filter(Boolean))];

function listen(at = 0) {
  server.once('error', (error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    if (at + 1 < candidates.length) return listen(at + 1);
    console.error(args.port ? `Port ${args.port} is in use. Leave --port out to take a free one.` : `No free port from ${FIRST_PORT} to ${FIRST_PORT + PORTS_TO_TRY - 1}.`);
    process.exit(2);
  });
  server.listen(candidates[at], args.host);
}
server.once('listening', async () => {
  server.removeAllListeners('error');
  const { port } = server.address();
  await recordInstance(port);
  console.log(`Taste training at http://${shownHost}:${port}`);
  if (args.instance) console.log(`Instance: ${args.instance}`);
  console.log(`Library: ${library}`);
  console.log(`Area: ${areaName(library)}`);
  console.log(`Profile: ${profileName(library)}`);
});
listen();
