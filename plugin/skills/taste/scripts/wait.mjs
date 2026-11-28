#!/usr/bin/env node
// Waits until few enough rounds are pending, then lists the rounds answered
// while it waited. Run it in the background so the agent is woken in time to
// prepare the next rounds.
// Usage: node wait.mjs [--pending-at-most 1] [--timeout-minutes 120] [--library <dir>] [--area <id>] [--profile <name>]

import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { isPending, listPlaygroundFeedback, listRounds, requireLibrary, useArea, useProfile } from './lib/store.mjs';

const { values: args } = parseArgs({
  options: {
    'pending-at-most': { type: 'string', default: '1' },
    'timeout-minutes': { type: 'string', default: '120' },
    library: { type: 'string' },
    area: { type: 'string' },
    profile: { type: 'string' },
  },
});
useArea(args.area);
useProfile(args.profile);
const library = requireLibrary(args.library);
const threshold = Number(args['pending-at-most']);
const deadline = Date.now() + Number(args['timeout-minutes']) * 60_000;

const answeredBefore = new Set((await listRounds(library)).filter((round) => !isPending(round)).map((round) => round.id));

const feedbackBefore = (await listPlaygroundFeedback(library)).length;

for (;;) {
  const rounds = await listRounds(library);
  const pending = rounds.filter(isPending);
  const timedOut = Date.now() >= deadline;
  // Feedback given on the playground ends the wait too, so it is acted on
  // while the user is still there.
  const said = (await listPlaygroundFeedback(library)).slice(feedbackBefore);
  if (said.length) {
    await sleep(8000);
    const all = (await listPlaygroundFeedback(library)).slice(feedbackBefore);
    console.log(`Playground feedback (${all.length}):`);
    for (const entry of all) console.log(`- ${entry.kind}${entry.score ? ` ${entry.score}/10` : ''} | ${entry.page} | ${entry.target.name} | ${entry.target.path}${entry.text ? ` | "${entry.text}"` : ''}`);
  }
  if (said.length || pending.length <= threshold || timedOut) {
    const fresh = rounds.filter((round) => !isPending(round) && !answeredBefore.has(round.id));
    console.log(timedOut ? 'Timed out waiting.' : `${pending.length} round(s) pending.`);
    console.log(fresh.length ? `Answered while waiting: ${fresh.map((round) => round.id).join(', ')}` : 'No new answers.');
    break;
  }
  await sleep(2000);
}
