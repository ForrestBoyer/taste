#!/usr/bin/env node
// Marks answered rounds as processed, once their answers are recorded and
// acted on. A processed round no longer shows on the training page; until
// then the user can step back to it and change the answer.
// Usage: node processed.mjs [round-id ...] --instance <name> [--library <dir>] [--area <id>] [--profile <name>]
// With no ids, every answered round of the instance is marked. It never
// marks another instance's round. What it marks is pushed at once.

import path from 'node:path';
import { parseArgs } from 'node:util';
import { markProcessed, roundsDir, useOwn } from './lib/store.mjs';
import { share } from './lib/sync.mjs';

const { values: args, positionals } = parseArgs({ options: { instance: { type: 'string' }, library: { type: 'string' }, area: { type: 'string' }, profile: { type: 'string' } }, allowPositionals: true });
const library = useOwn(args);
const marked = await markProcessed(library, positionals);
if (marked.length) await share(library, marked.map((id) => path.join(roundsDir(library), id)), `${args.instance}: processed ${marked.join(', ')}`);
console.log(marked.length ? `Processed ${marked.length}: ${marked.join(', ')}` : 'Nothing to mark.');
