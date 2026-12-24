#!/usr/bin/env node
// Marks answered rounds as processed, once their answers are recorded and
// acted on. A processed round no longer shows on the training page; until
// then the user can step back to it and change the answer.
// Usage: node processed.mjs [round-id ...] --instance <name> [--library <dir>] [--area <id>] [--profile <name>]
// With no ids, every answered round of the instance is marked. It never
// marks another instance's round. Only an answer that wait.mjs has told
// on this machine, as it still stands, is marked: listen again to hear any
// other first. What it marks is pushed at once.

import path from 'node:path';
import { parseArgs } from 'node:util';
import { answerTime, areaName, markProcessed, profileName, roundsDir, useOwn } from './lib/store.mjs';
import { readHeard, toldAnswer } from './lib/listen.mjs';
import { share } from './lib/sync.mjs';

const { values: args, positionals } = parseArgs({ options: { instance: { type: 'string' }, library: { type: 'string' }, area: { type: 'string' }, profile: { type: 'string' } }, allowPositionals: true });
const library = useOwn(args);
const record = { library, area: areaName(library), profile: profileName(library) };
const heard = await readHeard(args.instance);
const unheard = [];
const marked = await markProcessed(library, positionals, (round) => {
  const known = toldAnswer(heard, record, round.id) === answerTime(round);
  if (!known) unheard.push(round.id);
  return known;
});
if (marked.length) await share(library, marked.map((id) => path.join(roundsDir(library), id)), `${args.instance}: processed ${marked.join(', ')}`);
console.log(marked.length ? `Processed ${marked.length}: ${marked.join(', ')}` : unheard.length ? 'Processed none.' : 'Nothing to mark.');
if (unheard.length) console.log(`Not marked: ${unheard.join(', ')}. You have not been told the answer as it is now. Listen again with wait.mjs, act on it, then mark it.`);
