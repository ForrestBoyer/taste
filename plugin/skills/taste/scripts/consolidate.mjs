#!/usr/bin/env node
// Says which areas of the library are due to be consolidated, and records
// that one has been.
//
//   node consolidate.mjs [--library <dir>]
//     Every area, with when its ideas were last consolidated and the
//     answered rounds and notes it has gained since, in all of its profiles.
//     An area that has gained enough is marked due.
//   node consolidate.mjs done <area> [<area> ...] [--library <dir>]
//     Records that each area was consolidated now. Run it only once the
//     area's files have been rewritten from all of its evidence.

import fs from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { ideasPath, readAreas, requireLibrary, sinceConsolidated, stampConsolidated } from './lib/store.mjs';

// Enough new evidence that files revised a session at a time have probably
// drifted from what all of the evidence shows together.
const DUE = { rounds: 50, notes: 10 };

const { values: args, positionals } = parseArgs({ allowPositionals: true, options: { library: { type: 'string' } } });
const library = requireLibrary(args.library);
const areas = readAreas(library).map((area) => area.id);
const [command, ...named] = positionals;

function fail(message) {
  console.error(message);
  process.exit(1);
}

const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;

if (command === 'done') {
  if (!named.length) fail('Name the areas that were consolidated: node consolidate.mjs done <area> [<area> ...]');
  const unknown = named.filter((id) => !areas.includes(id));
  if (unknown.length) fail(`No area "${unknown.join('", "')}" in ${library}. There are: ${areas.join(', ')}.`);
  const at = new Date().toISOString();
  for (const id of named) {
    const ideas = await fs.readFile(ideasPath(library, id), 'utf8').catch(() => null);
    if (ideas == null) fail(`The area "${id}" has no ideas.md to consolidate.`);
    await fs.writeFile(ideasPath(library, id), stampConsolidated(ideas, at));
    console.log(`Recorded that "${id}" was consolidated at ${at}`);
  }
} else if (!command) {
  console.log(`Consolidation of ${library}:`);
  for (const id of areas) {
    const { consolidated, rounds, notes } = await sinceConsolidated(library, id);
    const due = rounds >= DUE.rounds || notes >= DUE.notes;
    const gained = `${count(rounds, 'answered round')}, ${count(notes, 'note')}`;
    const when = consolidated ? `last consolidated ${consolidated.slice(0, 10)}; since then ${gained}` : `never consolidated; ${gained}`;
    console.log(`${due ? '*' : ' '} ${id} — ${when}${due ? ' — due' : ''}`);
  }
  console.log(`An area is due at ${count(DUE.rounds, 'answered round')} or ${count(DUE.notes, 'note')} since it was last consolidated.`);
} else {
  fail('Usage: node consolidate.mjs | done <area> [<area> ...] [--library <dir>]');
}
