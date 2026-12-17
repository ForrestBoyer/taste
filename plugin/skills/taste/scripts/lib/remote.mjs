// Reaching the training site from anywhere: from a phone away from home, or
// from another computer. The site stays on the computer that runs it, on
// 127.0.0.1, and Tailscale serves it at that computer's private HTTPS
// address, which only devices signed in to the same tailnet can open. The
// record that it is on is kept on this computer, so a site that restarts on
// another port is served again there.

import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { pointerPath } from './store.mjs';

const run = promisify(execFile);
// The first `tailscale serve` on a tailnet without HTTPS waits for it to be
// turned on, so a call that takes longer is ended and its words passed on.
const SERVE_MS = 20_000;

// Where Tailscale keeps its command line when it is not on the PATH.
const KNOWN_PLACES = {
  darwin: ['/Applications/Tailscale.app/Contents/MacOS/Tailscale', '/usr/local/bin/tailscale', '/opt/homebrew/bin/tailscale'],
  win32: ['C:\\Program Files\\Tailscale\\tailscale.exe'],
  linux: ['/usr/bin/tailscale', '/usr/local/bin/tailscale'],
};

export function remotePath() {
  return path.join(path.dirname(pointerPath()), 'remote.json');
}

export function readRemote() {
  try {
    return JSON.parse(readFileSync(remotePath(), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// The Tailscale command line: TASTE_TAILSCALE, then its known places, then
// whatever the PATH has.
export function tailscaleCommand() {
  if (process.env.TASTE_TAILSCALE) return process.env.TASTE_TAILSCALE;
  return (KNOWN_PLACES[process.platform] ?? []).find((place) => existsSync(place)) ?? 'tailscale';
}

async function tailscale(...args) {
  const { stdout } = await run(tailscaleCommand(), args, { windowsHide: true, timeout: SERVE_MS, maxBuffer: 16 * 1024 * 1024 });
  return stdout;
}

// This computer's address on the tailnet, from `tailscale status --json`,
// or why there is none.
export function addressFrom(status) {
  if (status.BackendState !== 'Running') return { problem: `Tailscale is ${status.BackendState ?? 'not running'} on this computer. Open it and sign in.` };
  const name = status.Self?.DNSName?.replace(/\.$/, '');
  if (!name) return { problem: 'This computer has no name on the tailnet. Turn on MagicDNS in the Tailscale admin console (DNS page).' };
  return { address: `https://${name}/` };
}

const said = (error) => [error.stdout, error.stderr, error.message].filter(Boolean).join('\n').trim();

// Serves the site on this port at this computer's tailnet address, and
// records that remote use is on. Returns the address, or throws with what to
// do, including the link Tailscale gives when HTTPS must first be turned on.
export async function serveRemote(port) {
  let status;
  try {
    status = JSON.parse(await tailscale('status', '--json'));
  } catch (error) {
    throw new Error(error.code === 'ENOENT'
      ? 'Tailscale is not installed on this computer. See references/remote.md for setting it up.'
      : `Tailscale did not answer: ${said(error)}`);
  }
  const { address, problem } = addressFrom(status);
  if (problem) throw new Error(problem);
  try {
    await tailscale('serve', '--bg', '--yes', `http://127.0.0.1:${port}`);
  } catch (error) {
    throw new Error(`Tailscale would not serve the site:\n${said(error)}\nIf it names a link, open it to turn on HTTPS for the tailnet, then run this again.`);
  }
  await fs.mkdir(path.dirname(remotePath()), { recursive: true });
  await fs.writeFile(remotePath(), `${JSON.stringify({ address, port, since: new Date().toISOString() }, null, 2)}\n`);
  return address;
}

// Stops serving the site at the tailnet address. Returns whether it was on.
export async function stopRemote() {
  if (!readRemote()) return false;
  try {
    await tailscale('serve', '--https=443', 'off');
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('Tailscale is not installed, so nothing is being served.');
    if (!/not found|does not exist|nothing/i.test(said(error))) throw new Error(`Tailscale would not stop serving the site: ${said(error)}`);
  }
  await fs.rm(remotePath(), { force: true });
  return true;
}

// Serves the site again when it has moved to another port while remote use
// is on. What goes wrong is said, not thrown: the site works here either way.
export async function followSite(site) {
  const remote = readRemote();
  if (!remote || remote.port === site.port) return;
  await serveRemote(site.port).catch((error) => console.error(`The site moved to port ${site.port} and could not be served remotely there: ${error.message}`));
}

// The remote address of the site, or of one tab on it, while remote use is
// on; otherwise null.
export function remoteAddress(instance) {
  const remote = readRemote();
  return remote ? `${remote.address}${instance ? `${instance}/` : ''}` : null;
}
