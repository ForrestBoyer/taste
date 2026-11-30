#!/usr/bin/env node
// Prints the record of the existing work a tab improves, as its Work page
// shows it, and marks what the user asked for there as acted on.
//
//   node work.mjs --instance <name>
//     Every part of the work in order, with its state, the rounds waiting
//     on the user, how each round about it was answered, and what the user
//     asked for on the Work page that is not yet acted on.
//   node work.mjs handled --instance <name>
//     Mark everything the user asked for on the Work page as acted on.
//
// The record itself is written by hand: see references/work.md.

import { parseArgs } from 'node:util';
import { readInstance } from './lib/store.mjs';
import { markRequestsHandled, partState, workView } from './lib/work.mjs';

const { values: args, positionals } = parseArgs({ allowPositionals: true, options: { instance: { type: 'string' } } });

function fail(message) {
  console.error(message);
  process.exit(2);
}

const record = args.instance ? readInstance(args.instance) : null;
if (!args.instance) fail('Name the tab: --instance <name>');
if (!record) fail(`No instance "${args.instance}" is open.`);
if (!record.work) fail(`The tab "${args.instance}" improves no existing work. Open it with: node scripts/site.mjs open ${args.instance} --work <folder>`);

const [command] = positionals;
if (command === 'handled') {
  const marked = await markRequestsHandled(record.work);
  console.log(marked ? `Marked ${marked} as acted on.` : 'Nothing was asked for.');
} else if (command === undefined) {
  const work = await workView(record).catch((error) => fail(error.message));
  console.log(`${work.name}${work.about ? ` — ${work.about}` : ''}`);
  console.log(`Record: ${record.work}`);
  if (work.changes) console.log(`Changes: ${work.changes}`);
  let group;
  for (const part of work.parts) {
    if (part.group !== group) console.log(`\n${part.group ?? 'Parts'}`);
    group = part.group;
    console.log(`- ${part.id} — ${part.name} — ${partState(part)}${part.next ? ', asked for next' : ''}${part.change ? `: ${part.change}` : ''}`);
    for (const id of part.waiting) console.log(`    waiting: ${id}`);
    for (const round of part.asked) console.log(`    ${round.id}: ${round.question} → ${round.answered}`);
  }
  if (work.left.length) console.log(`\nLeft to do\n${work.left.map((line) => `- ${line}`).join('\n')}`);
} else {
  fail('Usage: node work.mjs [handled] --instance <name>');
}
