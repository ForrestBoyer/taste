#!/usr/bin/env node
// Waits until few enough rounds are pending, then lists the rounds answered
// while it waited. Run it in the background so the agent is woken in time to
// prepare the next rounds.
// Usage: node wait.mjs [--pending-at-most 1] [--timeout-minutes 120] [--library <dir>]

import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { isPending, listRounds, requireLibrary } from './lib/store.mjs';

const { values: args } = parseArgs({
  options: {
    'pending-at-most': { type: 'string', default: '1' },
    'timeout-minutes': { type: 'string', default: '120' },
    library: { type: 'string' },
  },
});
const library = requireLibrary(args.library);
const threshold = Number(args['pending-at-most']);
const deadline = Date.now() + Number(args['timeout-minutes']) * 60_000;

const answeredBefore = new Set((await listRounds(library)).filter((round) => !isPending(round)).map((round) => round.id));

for (;;) {
  const rounds = await listRounds(library);
  const pending = rounds.filter(isPending);
  const timedOut = Date.now() >= deadline;
  if (pending.length <= threshold || timedOut) {
    const fresh = rounds.filter((round) => !isPending(round) && !answeredBefore.has(round.id));
    console.log(timedOut ? 'Timed out waiting.' : `${pending.length} round(s) pending.`);
    console.log(fresh.length ? `Answered while waiting: ${fresh.map((round) => round.id).join(', ')}` : 'No new answers.');
    break;
  }
  await sleep(2000);
}
