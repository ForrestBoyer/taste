#!/usr/bin/env node
// Serves the taste trial page and records answers into the library.
// Usage: node server.mjs [--port 4747] [--host 127.0.0.1] [--library <dir>] [--profile <name>]

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { playgroundDir, pendingQueue, listRounds, loadRoundWithHtml, saveAnswer,
  visitOrder, loadSketchStrokes,
  savePlaygroundFeedback, requireLibrary, useProfile, profileName, profilesDir, currentProfilePath } from './lib/store.mjs';

const { values: args } = parseArgs({
  options: {
    port: { type: 'string', default: '4747' },
    host: { type: 'string', default: '127.0.0.1' },
    library: { type: 'string' },
    profile: { type: 'string' },
  },
});
useProfile(args.profile);
const library = requireLibrary(args.library);
const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/app');
const staticFiles = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.css': ['app.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/motion-clock.js': ['motion-clock.js', 'text/javascript; charset=utf-8'],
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
async function state(id, step = 0, withRound = true) {
  const rounds = await listRounds(library);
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
    profile: profileName(library),
    profiles: await profileNames(),
    pending: pending.length,
    answered,
    before: at > 0,
    // After the last answered round comes the wait for new ones.
    after: at < order.length - 1 || at < first,
    next: round && withRound ? { ...(await loadRoundWithHtml(library, round)), strokes: await loadSketchStrokes(library, round) } : null,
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
    if (request.method === 'GET' && pathname === '/api/state') {
      return send(response, 200, await state());
    }
    // The rounds the user can still go back to, each with one option to
    // picture it by: the one they chose, or else the first they were shown.
    if (request.method === 'GET' && pathname === '/api/answered') {
      const rounds = visitOrder(await listRounds(library)).filter((round) => round.answer);
      return send(response, 200, await Promise.all(rounds.map(async (round) => {
        const full = await loadRoundWithHtml(library, round);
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
    // Train in another profile. The choice is kept in the library, so the
    // scripts follow it too.
    if (request.method === 'POST' && pathname === '/api/profile') {
      const { name } = await readBody(request);
      if (!(await profileNames()).includes(name)) throw Object.assign(new Error(`No profile "${name}"`), { status: 404 });
      await fs.writeFile(currentProfilePath(library), `${name}\n`);
      useProfile(null);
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

server.listen(Number(args.port), args.host, () => {
  console.log(`Taste training at http://${args.host === '0.0.0.0' ? 'localhost' : args.host}:${args.port}`);
  console.log(`Library: ${library}`);
  console.log(`Profile: ${profileName(library)}`);
});
