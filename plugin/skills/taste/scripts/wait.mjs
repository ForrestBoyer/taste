#!/usr/bin/env node
// Listens to one tab of the training site for the agent training it. Run it
// in the background: it ends as soon as the user answers one of the tab's
// rounds, gives feedback on its playground or library, or asks for
// something on its Work page, and prints each answer in a few lines with
// how many rounds still wait. It ends on every answer, so the next rounds
// can build on it. It also ends when the user has sat at the tab with
// nothing to answer, so rounds can be made at once. Each answer is printed
// once; one the user changes is printed again.
//
// One agent listens to a tab at a time. A second wait on the same tab is
// refused while the first is running, so two sessions never act on the same
// answers. Other tabs are listened to by their own agents.
//
// Usage: node wait.mjs --instance <name> [--timeout-minutes 120] [--take-over]
//   --take-over  Listen to this tab from here instead of the session that
//                is listening to it now, whose wait is ended and told why.

import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { readInstance } from './lib/store.mjs';
import { describeAnswer, describeFeedback, describeRequest, readHeard, siteNews, toldElsewhere, writeHeard } from './lib/listen.mjs';
import { BACKLOG, askSite, ensureSite, keepListening, liveListener, readListener, stopListening } from './lib/site.mjs';

const { values: args } = parseArgs({
  options: {
    instance: { type: 'string' },
    'timeout-minutes': { type: 'string', default: '120' },
    'take-over': { type: 'boolean' },
  },
});
const CHECK_MS = 2000;
// Answers given close together are told together.
const SETTLE_MS = 5000;
// How long the user sits at the tab with nothing to answer before that ends
// the wait.
const IDLE_SECONDS = 90;

const name = args.instance;
if (!name) {
  console.error('Usage: node scripts/wait.mjs --instance <name>. Each agent listens to its own tab.');
  process.exit(1);
}
if (!readInstance(name)) {
  console.error(`No tab "${name}" is open, so there is nothing to listen to. Open it: node scripts/site.mjs open ${name} --area <id>`);
  process.exit(2);
}
const other = liveListener(name);
if (other && !args['take-over']) {
  console.error([
    `Another session has been listening to the tab "${name}" since ${other.since}, and trains it.`,
    'Do not train this tab from here: drive only your own. Open a tab of your own instead, or tell the user that session trains this one.',
    `Only if the user says this session should train it instead: node scripts/wait.mjs --instance ${name} --take-over`,
  ].join('\n'));
  process.exit(3);
}
const since = new Date().toISOString();
await keepListening(name, since);
if (other) {
  // The record now names this process, which tells the other why it ends.
  process.kill(other.pid, 'SIGTERM');
  const there = () => {
    try {
      return process.kill(other.pid, 0);
    } catch {
      return false;
    }
  };
  while (there()) await sleep(200);
}
process.on('SIGTERM', () => {
  if (readListener(name)?.pid === process.pid) stopListening(name);
  else console.log(`Another session has taken over the tab "${name}", at the user's word. Stop training it here, and tell the user in a line.`);
  process.exit(0);
});
// Nobody can answer on a site that is not there.
const site = await ensureSite();
const deadline = Date.now() + Number(args['timeout-minutes']) * 60_000;
const heard = await readHeard(name);

// When the user has sat at the tab with nothing to answer for long enough,
// told once for each such stretch.
async function idleSince() {
  const said = await askSite(site.host, site.port);
  const tab = (said?.tabs ?? []).find((each) => each.name === name);
  const at = tab?.waitingSince;
  return at && Date.now() - Date.parse(at) >= IDLE_SECONDS * 1000 && !heard[`idle|${at}`] ? at : null;
}

async function look() {
  const record = readInstance(name);
  if (!record) return null;
  const news = await siteNews([record], heard);
  return { tab: news.tabs[0], heard: news.heard, idle: await idleSince() };
}

const somethingNew = ({ tab, idle }) => Boolean(idle) || tab.answers.length > 0 || tab.feedback.length > 0 || tab.requests.length > 0;

let now;
for (;;) {
  now = await look();
  if (!now) {
    stopListening(name);
    console.error(`The tab "${name}" was closed, so there is nothing to listen to.`);
    process.exit(2);
  }
  if (somethingNew(now)) {
    await sleep(SETTLE_MS);
    now = (await look()) ?? now;
    break;
  }
  if (Date.now() >= deadline) break;
  await keepListening(name, since);
  await sleep(CHECK_MS);
}

const { tab, idle } = now;
const { record } = tab;
if (!somethingNew(now)) console.log('Timed out waiting: nothing new in this tab.');
const short = tab.pending !== null && tab.pending < BACKLOG ? `, wants ${BACKLOG - tab.pending} more` : '';
console.log(`${record.name} — area ${record.area}, profile ${record.profile} — ${tab.error ? `cannot be read: ${tab.error}` : `${tab.pending} waiting${short}`}`);
for (const round of tab.answers) for (const line of describeAnswer(round)) console.log(`  ${line}`);
for (const entry of tab.feedback) console.log(`  ${describeFeedback(entry)}`);
for (const request of tab.requests) console.log(`  ${describeRequest(request)}`);
if (idle) console.log(`  The user has been at this tab with nothing to answer for ${Math.round((Date.now() - Date.parse(idle)) / 1000)} seconds.`);
await writeHeard(name, { ...toldElsewhere(heard, record), ...now.heard, ...(idle ? { [`idle|${idle}`]: true } : {}) });
stopListening(name);
