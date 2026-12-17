// The training site: one server on this machine that shows every open
// instance, each in a tab of its own, as the library's repository has them.
// Its record, kept on this machine, says where it is. Whoever needs it
// starts it, and it keeps running after that agent's session ends. Each tab
// is listened to by the one agent training it, through wait.mjs.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { openSync, readFileSync, rmSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { followSite } from './remote.mjs';
import { pointerPath } from './store.mjs';

const scriptsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Everything the server runs from. The page's own files are read fresh for
// each request, so a change to them needs no restart.
const SERVER_FILES = ['server.mjs', 'lib/store.mjs', 'lib/site.mjs', 'lib/sync.mjs', 'lib/work.mjs', '../references/guides.json'];
const START_TRIES = 80;
const TRY_MS = 100;
// How many rounds a tab keeps waiting, so the user still has something to
// answer while the next rounds are made.
export const BACKLOG = 5;
// A listener that has not said so for this long is no longer listening.
const LISTENER_FRESH_MS = 15_000;

export function sitePath() {
  return path.join(path.dirname(pointerPath()), 'site.json');
}

// What the server prints, since nobody's terminal is attached to it.
export function siteLogPath() {
  return path.join(path.dirname(pointerPath()), 'site.log');
}

function readRecord(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export function readSite() {
  return readRecord(sitePath());
}

// The records of the wait scripts listening now, one for each tab.
export function listenersDir() {
  return path.join(path.dirname(pointerPath()), 'listeners');
}

export function listenerPath(instance) {
  return path.join(listenersDir(), `${instance}.json`);
}

export function readListener(instance) {
  return readRecord(listenerPath(instance));
}

// The listener of this tab that is running now, or null. Its process must
// be there and must have said so lately: after a restart of the machine
// another process may have its id.
export function liveListener(instance) {
  const record = readListener(instance);
  if (!record || Date.now() - Date.parse(record.seen) > LISTENER_FRESH_MS) return null;
  try {
    process.kill(record.pid, 0);
  } catch {
    return null;
  }
  return record;
}

// Says that this process is listening to this tab, and is still there.
export async function keepListening(instance, since) {
  await fs.mkdir(listenersDir(), { recursive: true });
  await fs.writeFile(listenerPath(instance), `${JSON.stringify({ pid: process.pid, since, seen: new Date().toISOString() })}\n`);
}

// Ends this process's listening to this tab. The record of a listener that
// took over is left alone.
export function stopListening(instance) {
  if (readListener(instance)?.pid === process.pid) rmSync(listenerPath(instance), { force: true });
}

// Each stretch the user sat at a tab with nothing to answer while its agent
// was listening, one JSON object a line. The server writes it.
export function waitsPath() {
  return path.join(path.dirname(pointerPath()), 'waits.jsonl');
}

export async function readWaits() {
  const text = await fs.readFile(waitsPath(), 'utf8').catch(() => '');
  return text.split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

export async function writeSite(record) {
  await fs.mkdir(path.dirname(sitePath()), { recursive: true });
  await fs.writeFile(sitePath(), `${JSON.stringify(record, null, 2)}\n`);
}

// A mark of the server's code as it is on disk. A site running older code
// carries an older mark.
export function serverCode() {
  const hash = createHash('sha1');
  for (const file of SERVER_FILES) hash.update(readFileSync(path.join(scriptsDir, file)));
  return hash.digest('hex').slice(0, 12);
}

// What the training site at an address says of itself, or null when there
// is none there.
export async function askSite(host, port) {
  try {
    const response = await fetch(`http://${host}:${port}/api/site`, { signal: AbortSignal.timeout(1500) });
    const said = await response.json();
    return said.taste ? said : null;
  } catch {
    return null;
  }
}

// The record of the site, when it is running. A process id alone is not
// trusted: after a restart of the machine another process may have it.
export async function runningSite() {
  const record = readSite();
  if (!record) return null;
  const said = await askSite(record.host, record.port);
  return said?.pid === record.pid ? record : null;
}

// The address of the site, or of one instance's tab on it.
export function siteAddress(site, instance) {
  return `http://${site.host}:${site.port}/${instance ? `${instance}/` : ''}`;
}

export async function stopSite() {
  const site = await runningSite();
  if (!site) return false;
  process.kill(site.pid);
  for (let tries = 0; tries < START_TRIES && await askSite(site.host, site.port); tries += 1) await sleep(TRY_MS);
  return true;
}

// Makes sure the site is running, on the code that is here: starts it when
// it is not running, and replaces it when it runs older code. Nothing is
// lost by replacing it, since every answer is in the library and open pages
// reload themselves. While remote use is on, the tunnel is kept running and
// pointed at the site. Returns its record.
export async function ensureSite() {
  const code = serverCode();
  let site = await runningSite();
  if (site?.code === code) {
    await followSite(site);
    return site;
  }
  if (site) await stopSite();
  await fs.mkdir(path.dirname(sitePath()), { recursive: true });
  const log = openSync(siteLogPath(), 'a');
  spawn(process.execPath, [path.join(scriptsDir, 'server.mjs')], { detached: true, stdio: ['ignore', log, log] }).unref();
  for (let tries = 0; tries < START_TRIES; tries += 1) {
    await sleep(TRY_MS);
    site = await runningSite();
    if (site?.code === code) {
      await followSite(site);
      return site;
    }
  }
  throw new Error(`The training site did not start. See ${siteLogPath()}.`);
}
