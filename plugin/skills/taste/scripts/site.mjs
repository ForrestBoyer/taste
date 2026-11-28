#!/usr/bin/env node
// Opens and closes tabs on the training site, and says where it is. The
// site is one server on this machine that shows every open instance, each
// in a tab of its own.
//
//   node site.mjs open <instance> [--area <id>] [--profile <name>] [--library <dir>]
//     Open a tab for an instance, or move the tab it has, and print the
//     tab's address. Starts the site when it is not running, and replaces
//     it when it runs older code than is here.
//   node site.mjs close <instance>
//     Close an instance's tab. Its rounds stay in the library.
//   node site.mjs list
//     Print the site's address and every open tab.
//   node site.mjs stop
//     Stop the site. Every tab stays open and shows when it next starts.

import fs from 'node:fs/promises';
import { parseArgs } from 'node:util';
import {
  areaChain, areaName, isOwn, isPending, listInstances, listRounds, profileDir, profileName, readInstance, removeInstance,
  requireLibrary, useArea, useInstance, useProfile, withNamed, writeInstance,
} from './lib/store.mjs';
import { ensureSite, runningSite, siteAddress, stopSite } from './lib/site.mjs';

// The site's own addresses begin with this, so no tab can have it as a name.
const RESERVED = ['api'];

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: { area: { type: 'string' }, profile: { type: 'string' }, library: { type: 'string' } },
});
const [command = 'list', name] = positionals;

function fail(message) {
  console.error(message);
  process.exit(2);
}

if (command === 'open') {
  if (!name) fail('Usage: node site.mjs open <instance> [--area <id>] [--profile <name>] [--library <dir>]');
  if (RESERVED.includes(name)) fail(`"${name}" is an address of the site itself. Give the instance another name.`);
  const opened = readInstance(name);
  let record;
  try {
    useInstance(name);
    const library = requireLibrary(args.library ?? opened?.library);
    // What is left out stays as the tab has it. A tab moved to another
    // area takes that area's current profile.
    const moved = Boolean(args.area) && args.area !== opened?.area;
    useArea(args.area ?? opened?.area);
    useProfile(args.profile ?? (moved ? null : opened?.profile));
    areaChain(library);
    if (!(await fs.stat(profileDir(library)).catch(() => null))?.isDirectory()) throw new Error(`The area "${areaName(library)}" has no profile "${profileName(library)}". Run: node scripts/library.mjs profile list --area ${areaName(library)}`);
    record = { name, library, area: areaName(library), profile: profileName(library), openedAt: opened?.openedAt ?? new Date().toISOString() };
  } catch (error) {
    fail(error.message);
  }
  await writeInstance(record);
  const site = await ensureSite().catch((error) => fail(error.message));
  console.log(`Tab: ${siteAddress(site, name)}`);
  console.log(`Library: ${record.library}`);
  console.log(`Area: ${record.area}`);
  console.log(`Profile: ${record.profile}`);
} else if (command === 'close') {
  if (!name) fail('Usage: node site.mjs close <instance>');
  if (!readInstance(name)) fail(`No instance "${name}" is open.`);
  await removeInstance(name);
  console.log(`Closed the tab of "${name}". Its rounds stay in the library.`);
} else if (command === 'list') {
  const site = await runningSite();
  console.log(site ? `Site: ${siteAddress(site)}` : 'The site is not running. `node scripts/site.mjs open <instance>` starts it.');
  const records = await listInstances();
  if (!records.length) console.log('No tab is open.');
  for (const record of records) {
    const pending = await withNamed({ instance: record.name, area: record.area, profile: record.profile }, async () => (await listRounds(record.library)).filter((round) => isOwn(round) && isPending(round)).length).catch(() => '?');
    console.log(`- ${record.name} — ${site ? `${siteAddress(site, record.name)}, ` : ''}area ${record.area}, profile ${record.profile}, ${pending} waiting, ${record.library}`);
  }
} else if (command === 'stop') {
  console.log(await stopSite() ? 'Stopped the site. Its tabs stay open and show when it next starts.' : 'The site is not running.');
} else {
  fail('Usage: node site.mjs open <instance> [--area <id>] [--profile <name>] [--library <dir>] | close <instance> | list | stop');
}
