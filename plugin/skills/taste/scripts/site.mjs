#!/usr/bin/env node
// Opens and closes tabs on the training site, and says where it is. The
// site is one server on this machine that shows every open instance, each
// in a tab of its own. A tab's record is pushed with its library, so the
// tab is open on every machine that has the library.
//
//   node site.mjs open <instance> [--area <id>] [--profile <name>] [--library <dir>] [--work <folder>]
//     Open a tab for an instance, or move the tab it has, and print the
//     tab's address. Starts the site when it is not running, and replaces
//     it when it runs older code than is here. --work names the record of
//     the existing work the tab's rounds improve, which gives the tab its
//     Work page.
//   node site.mjs close <instance>
//     Close an instance's tab, with the record of its work when that is
//     kept in the tab. Its rounds stay in the library.
//   node site.mjs list
//     Print the site's address and every open tab, with how many rounds
//     wait in it and whether a session is listening to it.
//   node site.mjs start
//     Start the site when it is not running, and replace it when it runs
//     older code than is here.
//   node site.mjs stop
//     Stop the site. Every tab stays open and shows when it next starts.
//   node site.mjs remote [off] [--hostname <name>]
//     Only when the user asks: serve the site at a hostname on their own
//     domain through a Cloudflare Tunnel, behind Cloudflare Access, so they
//     can open it from a phone or another computer anywhere, and print that
//     address. The hostname is remembered after the first time. It stays on,
//     across restarts, until `remote off`. See references/remote.md.
//   node site.mjs waits [--days <n>]
//     Print how long the user sat with nothing to answer, by day and tab.

import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  areaChain, areaName, listInstances, profileDir, profileName, readInstance, removeInstance,
  requireLibrary, tabDir, useArea, useInstance, useProfile, writeInstance,
} from './lib/store.mjs';
import { siteNews } from './lib/listen.mjs';
import { pullLibrary, share } from './lib/sync.mjs';
import { readWork } from './lib/work.mjs';
import { remoteAddress, serveRemote, stopRemote } from './lib/remote.mjs';
import { BACKLOG, ensureSite, liveListener, readWaits, runningSite, siteAddress, stopSite } from './lib/site.mjs';

// The site's own addresses begin with this, so no tab can have it as a name.
const RESERVED = ['api'];

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: { area: { type: 'string' }, profile: { type: 'string' }, library: { type: 'string' }, work: { type: 'string' }, days: { type: 'string', default: '7' }, hostname: { type: 'string' } },
});
const [command = 'list', name] = positionals;

function fail(message) {
  console.error(message);
  process.exit(2);
}

if (command === 'open') {
  if (!name) fail('Usage: node site.mjs open <instance> [--area <id>] [--profile <name>] [--library <dir>] [--work <folder>]');
  if (RESERVED.includes(name)) fail(`"${name}" is an address of the site itself. Give the instance another name.`);
  // A tab opened on another machine is picked up, not opened again.
  await pullLibrary(requireLibrary(args.library ?? readInstance(name)?.library));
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
    const work = args.work ? path.resolve(args.work) : opened?.work;
    if (work) readWork(work);
    record = { name, library, area: areaName(library), profile: profileName(library), ...(work ? { work } : {}), openedAt: opened?.openedAt ?? new Date().toISOString() };
  } catch (error) {
    fail(error.message);
  }
  await share(record.library, [await writeInstance(record)], `Open the tab ${name}`);
  const site = await ensureSite().catch((error) => fail(error.message));
  console.log(`Tab: ${siteAddress(site, name)}`);
  if (remoteAddress()) console.log(`Remote: ${remoteAddress(name)}`);
  console.log(`Library: ${record.library}`);
  console.log(`Area: ${record.area}`);
  console.log(`Profile: ${record.profile}`);
  if (record.work) console.log(`Work: ${record.work}`);
} else if (command === 'close') {
  if (!name) fail('Usage: node site.mjs close <instance>');
  if (!readInstance(name)) fail(`No instance "${name}" is open.`);
  const record = await removeInstance(name);
  await share(record.library, [tabDir(record.library, name)], `Close the tab ${name}`);
  console.log(`Closed the tab of "${name}". Its rounds stay in the library.`);
} else if (command === 'list') {
  const site = await runningSite();
  console.log(site ? `Site: ${siteAddress(site)}` : 'The site is not running. `node scripts/site.mjs open <instance>` starts it.');
  if (remoteAddress()) console.log(`Remote: ${remoteAddress()}`);
  const { tabs } = await siteNews(await listInstances());
  if (!tabs.length) console.log('No tab is open.');
  for (const { record, pending, first, error } of tabs) {
    const waiting = error ? 'rounds cannot be read' : `${pending} waiting${pending < BACKLOG ? `, wants ${BACKLOG - pending} more` : ''}${first ? `, first ${first}` : ''}`;
    const listener = liveListener(record.name);
    const heard = listener ? `trained by a session listening since ${listener.since}` : 'nobody listening';
    const remote = remoteAddress(record.name);
    console.log(`- ${record.name} — ${site ? `${siteAddress(site, record.name)}, ` : ''}${remote ? `${remote}, ` : ''}area ${record.area}, profile ${record.profile}, ${waiting}, ${heard}, ${record.library}`);
  }
} else if (command === 'start') {
  const site = await ensureSite().catch((error) => fail(error.message));
  console.log(`Site: ${siteAddress(site)}`);
  if (remoteAddress()) console.log(`Remote: ${remoteAddress()}`);
} else if (command === 'remote') {
  if (name === 'off') {
    const was = await stopRemote().catch((error) => fail(error.message));
    console.log(was ? 'The site is no longer served remotely. It still runs here.' : 'The site was not being served remotely.');
  } else if (name) {
    fail('Usage: node site.mjs remote [off] [--hostname <name>]');
  } else {
    const site = await ensureSite().catch((error) => fail(error.message));
    const address = await serveRemote(site.port, args.hostname).catch((error) => fail(error.message));
    console.log(`Remote: ${address}`);
    console.log('Only the people Cloudflare Access allows can open it. It stays on until `node scripts/site.mjs remote off`.');
  }
} else if (command === 'stop') {
  console.log(await stopSite() ? 'Stopped the site. Its tabs stay open and show when it next starts.' : 'The site is not running.');
} else if (command === 'waits') {
  const from = new Date(Date.now() - Number(args.days) * 86_400_000).toISOString();
  const waits = (await readWaits()).filter((wait) => wait.from >= from);
  if (!waits.length) console.log(`The user was not kept waiting in the last ${args.days} days.`);
  const minutes = (seconds) => `${(seconds / 60).toFixed(1)} min`;
  const times = (count) => `${count} ${count === 1 ? 'time' : 'times'}`;
  const total = (list) => list.reduce((sum, wait) => sum + wait.seconds, 0);
  const longest = (list) => Math.max(...list.map((wait) => wait.seconds));
  for (const day of [...new Set(waits.map((wait) => wait.from.slice(0, 10)))].sort()) {
    const ofDay = waits.filter((wait) => wait.from.startsWith(day));
    console.log(`${day}: kept waiting ${times(ofDay.length)}, ${minutes(total(ofDay))} in all, longest ${minutes(longest(ofDay))}`);
    for (const tab of [...new Set(ofDay.map((wait) => wait.tab))].sort()) {
      const ofTab = ofDay.filter((wait) => wait.tab === tab);
      console.log(`- ${tab}: ${times(ofTab.length)}, ${minutes(total(ofTab))} in all, longest ${minutes(longest(ofTab))}`);
    }
  }
} else {
  fail('Usage: node site.mjs open <instance> [--area <id>] [--profile <name>] [--library <dir>] [--work <folder>] | close <instance> | list | start | stop | remote [off] [--hostname <name>] | waits [--days <n>]');
}
