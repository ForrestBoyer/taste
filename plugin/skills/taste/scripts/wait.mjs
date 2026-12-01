#!/usr/bin/env node
// Listens to the whole training site for its coordinator. Run it in the
// background: it ends as soon as the user answers a round, gives feedback
// on the playground or library, or asks for something on a Work page in any open tab, and prints
// each answer in a few lines with how many rounds wait in every tab. It also ends when the user
// has sat at a tab with nothing to answer, so that tab's rounds can be
// chased. Each answer is printed once; one the user changes is printed
// again.
//
// One agent listens at a time. A second wait is refused while the first is
// running, so two sessions never act on the same answers.
//
// Usage: node wait.mjs [--timeout-minutes 120] [--take-over]
//   --take-over  Listen from here instead of the session that is listening
//                now, whose wait is ended and told why.

import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { listInstances } from './lib/store.mjs';
import { describeAnswer, describeFeedback, describeRequest, readHeard, siteNews, writeHeard } from './lib/listen.mjs';
import { BACKLOG, askSite, ensureSite, keepListening, liveListener, readListener, stopListening } from './lib/site.mjs';

const { values: args } = parseArgs({
  options: {
    'timeout-minutes': { type: 'string', default: '120' },
    'take-over': { type: 'boolean' },
  },
});
const CHECK_MS = 2000;
// Answers given close together are told together.
const SETTLE_MS = 5000;
// How long the user sits at a tab with nothing to answer before that ends
// the wait.
const IDLE_SECONDS = 90;

const other = liveListener();
if (other && !args['take-over']) {
  console.error([
    `Another session has been listening to the training site since ${other.since}. It is the coordinator, and the site has one.`,
    'Do not train from this session: tell the user their training is coordinated from that session, and that they can ask for this work there.',
    'Only if the user says this session should coordinate instead: node scripts/wait.mjs --take-over',
  ].join('\n'));
  process.exit(3);
}
const since = new Date().toISOString();
await keepListening(since);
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
  if (readListener()?.pid === process.pid) stopListening();
  else console.log('Another session has taken over listening to the training site, at the user\'s word. Stop coordinating here: end the agents you started once they have recorded what they hold, and tell the user in a line.');
  process.exit(0);
});
// Nobody can answer on a site that is not there.
const site = await ensureSite();
const deadline = Date.now() + Number(args['timeout-minutes']) * 60_000;
const heard = await readHeard();

// The tabs the user has sat at with nothing to answer for long enough,
// each told once for each such stretch.
async function idleTabs() {
  const said = await askSite(site.host, site.port);
  return (said?.tabs ?? []).filter((tab) => tab.waitingSince && Date.now() - Date.parse(tab.waitingSince) >= IDLE_SECONDS * 1000 && !heard[`idle|${tab.name}|${tab.waitingSince}`]);
}

async function look() {
  const news = await siteNews(await listInstances(), heard);
  return { ...news, idle: await idleTabs() };
}

const somethingNew = ({ tabs, idle }) => idle.length > 0 || tabs.some((tab) => tab.answers.length || tab.feedback.length || tab.requests.length);

let now;
for (;;) {
  now = await look();
  if (!now.tabs.length) {
    stopListening();
    console.error('No tab is open, so there is nothing to listen to. Open one: node scripts/site.mjs open <name> --area <id>');
    process.exit(2);
  }
  if (somethingNew(now)) {
    await sleep(SETTLE_MS);
    now = await look();
    break;
  }
  if (Date.now() >= deadline) break;
  await keepListening(since);
  await sleep(CHECK_MS);
}

if (!somethingNew(now)) console.log('Timed out waiting: nothing new in any tab.');
for (const tab of now.tabs) {
  const { record } = tab;
  const short = tab.pending !== null && tab.pending < BACKLOG ? `, wants ${BACKLOG - tab.pending} more` : '';
  console.log(`${record.name} — area ${record.area}, profile ${record.profile} — ${tab.error ? `cannot be read: ${tab.error}` : `${tab.pending} waiting${short}`}`);
  for (const round of tab.answers) for (const line of describeAnswer(round)) console.log(`  ${line}`);
  for (const entry of tab.feedback) console.log(`  ${describeFeedback(entry)}`);
  for (const request of tab.requests) console.log(`  ${describeRequest(request)}`);
  const idle = now.idle.find((each) => each.name === record.name);
  if (idle) console.log(`  The user has been at this tab with nothing to answer for ${Math.round((Date.now() - Date.parse(idle.waitingSince)) / 1000)} seconds.`);
}
await writeHeard({ ...now.heard, ...Object.fromEntries(now.idle.map((tab) => [`idle|${tab.name}|${tab.waitingSince}`, true])) });
stopListening();
