#!/usr/bin/env node
// Marks answered rounds as processed, once their answers are recorded and
// acted on. A processed round no longer shows on the training page; until
// then the user can step back to it and change the answer.
// Usage: node processed.mjs [round-id ...] [--library <dir>] [--area <id>] [--profile <name>]
// With no ids, every answered round is marked.

import { parseArgs } from 'node:util';
import { markProcessed, requireLibrary, useArea, useProfile } from './lib/store.mjs';

const { values: args, positionals } = parseArgs({ options: { library: { type: 'string' }, area: { type: 'string' }, profile: { type: 'string' } }, allowPositionals: true });
useArea(args.area);
useProfile(args.profile);
const marked = await markProcessed(requireLibrary(args.library), positionals);
console.log(marked.length ? `Processed ${marked.length}: ${marked.join(', ')}` : 'Nothing to mark.');
