// Reaching the training site from anywhere, when the user asks: from a
// phone away from home, or from another computer. The site stays on the
// computer that runs it, on 127.0.0.1. A Cloudflare Tunnel carries it to a
// hostname on the user's own domain, and Cloudflare Access lets only the
// user through. Turning it on refuses to leave the site open to the
// internet: when the hostname answers without asking anyone to sign in, the
// tunnel is stopped again.
//
// What is kept on this computer, beside the library pointer: remote.json,
// with the hostname and, while it is on, the tunnel process; cloudflared.yml,
// the tunnel's settings; remote.log, what cloudflared prints.

import { execFile, spawn } from 'node:child_process';
import { existsSync, openSync, readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { pointerPath } from './store.mjs';

const run = promisify(execFile);
// The tunnel every computer of one user shares. A second computer reuses it
// once it has the same Cloudflare login.
export const TUNNEL = 'taste';
// How long a new tunnel may take to answer before it counts as failed.
const READY_MS = 45_000;
const TRY_MS = 1500;

const KNOWN_PLACES = {
  darwin: ['/opt/homebrew/bin/cloudflared', '/usr/local/bin/cloudflared'],
  linux: ['/usr/bin/cloudflared', '/usr/local/bin/cloudflared'],
  win32: ['C:\\Program Files (x86)\\cloudflared\\cloudflared.exe', 'C:\\Program Files\\cloudflared\\cloudflared.exe'],
};

const configDir = () => path.dirname(pointerPath());
export const remotePath = () => path.join(configDir(), 'remote.json');
export const tunnelConfigPath = () => path.join(configDir(), 'cloudflared.yml');
export const remoteLogPath = () => path.join(configDir(), 'remote.log');

export function readRemote() {
  try {
    return JSON.parse(readFileSync(remotePath(), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

async function writeRemote(remote) {
  await fs.mkdir(configDir(), { recursive: true });
  await fs.writeFile(remotePath(), `${JSON.stringify(remote, null, 2)}\n`);
}

// cloudflared's command line: TASTE_CLOUDFLARED, then its known places,
// then whatever the PATH has.
export function cloudflaredCommand() {
  if (process.env.TASTE_CLOUDFLARED) return process.env.TASTE_CLOUDFLARED;
  return (KNOWN_PLACES[process.platform] ?? []).find((place) => existsSync(place)) ?? 'cloudflared';
}

async function cloudflared(...args) {
  const { stdout } = await run(cloudflaredCommand(), args, { windowsHide: true, timeout: 60_000, maxBuffer: 16 * 1024 * 1024 });
  return stdout;
}

const said = (error) => [error.stdout, error.stderr, error.message].filter(Boolean).join('\n').trim();

// The certificate `cloudflared tunnel login` leaves, which lets this
// computer create and route tunnels.
function loggedIn() {
  const homes = [path.join(os.homedir(), '.cloudflared'), '/etc/cloudflared', '/usr/local/etc/cloudflared'];
  return homes.some((home) => existsSync(path.join(home, 'cert.pem')));
}

// The tunnel's id, creating the tunnel when this Cloudflare account has
// none by its name.
async function tunnelId() {
  const listed = JSON.parse((await cloudflared('tunnel', 'list', '--output', 'json', '--name', TUNNEL)) || '[]');
  const found = listed.find((tunnel) => tunnel.name === TUNNEL && !tunnel.deleted_at);
  if (found) return found.id;
  await cloudflared('tunnel', 'create', TUNNEL);
  return tunnelId();
}

// What cloudflared reads: this hostname goes to the site on this port, and
// nothing else is served.
export function tunnelConfig(id, hostname, port) {
  return [
    `tunnel: ${id}`,
    'ingress:',
    `  - hostname: ${hostname}`,
    `    service: http://127.0.0.1:${port}`,
    '  - service: http_status:404',
    '',
  ].join('\n');
}

// When this computer last started. A process id recorded before then
// belongs to nothing of ours, even if another process has it now.
const bootedAt = () => Date.now() - os.uptime() * 1000;
const BOOT_SLACK_MS = 60_000;

function alive(on) {
  const { pid, bootedAt: booted } = on ?? {};
  if (!pid || Math.abs((booted ?? 0) - bootedAt()) > BOOT_SLACK_MS) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

// What a request from nobody in particular gets at the site's address: 'open'
// when the site itself answers, 'protected' when Cloudflare Access asks for
// a sign-in, or 'down' when nothing answers yet.
export async function exposure(address) {
  try {
    const response = await fetch(new URL('api/site', address), { redirect: 'manual', signal: AbortSignal.timeout(5000) });
    const location = response.headers.get('location') ?? '';
    if (/cloudflareaccess\.com/.test(location) || response.headers.has('cf-access-domain')) return 'protected';
    if (response.status === 200) return (await response.json().catch(() => ({}))).taste ? 'open' : 'down';
    if (response.status === 401 || response.status === 403) return 'protected';
    return 'down';
  } catch {
    return 'down';
  }
}

async function startTunnel(remote, port) {
  await fs.writeFile(tunnelConfigPath(), tunnelConfig(remote.tunnelId, remote.hostname, port));
  const log = openSync(remoteLogPath(), 'a');
  const child = spawn(cloudflaredCommand(), ['tunnel', '--no-autoupdate', '--config', tunnelConfigPath(), 'run', remote.tunnelId], {
    detached: true, stdio: ['ignore', log, log], windowsHide: true,
  });
  child.unref();
  return child.pid;
}

function stopTunnel(on) {
  if (alive(on)) process.kill(on.pid);
}

// Serves the site on this port at the hostname, and returns its address.
// The hostname is remembered, so later it can be left out. Throws with what
// is missing when the setup in references/remote.md is not done.
export async function serveRemote(port, hostname = readRemote().hostname) {
  if (!hostname) throw new Error('Name the hostname the site should have, on a domain in your Cloudflare account: node scripts/site.mjs remote --hostname taste.example.com');
  try {
    await cloudflared('--version');
  } catch (error) {
    throw new Error(error.code === 'ENOENT'
      ? 'cloudflared is not installed on this computer. See references/remote.md.'
      : `cloudflared did not answer: ${said(error)}`);
  }
  if (!loggedIn()) throw new Error('This computer is not logged in to Cloudflare. Run `cloudflared tunnel login` and have the user pick the domain in the browser it opens.');
  stopTunnel(readRemote().on);
  let id;
  try {
    id = await tunnelId();
    await cloudflared('tunnel', 'route', 'dns', '--overwrite-dns', id, hostname);
  } catch (error) {
    throw new Error(`Cloudflare would not set up the tunnel:\n${said(error)}`);
  }
  const next = { hostname, tunnelId: id };
  const running = { pid: await startTunnel(next, port), bootedAt: bootedAt() };
  const deadline = Date.now() + READY_MS;
  let state = 'down';
  while (Date.now() < deadline && alive(running)) {
    state = await exposure(`https://${hostname}/`);
    if (state !== 'down') break;
    await sleep(TRY_MS);
  }
  if (state !== 'protected') {
    stopTunnel(running);
    await writeRemote(next);
    throw new Error(state === 'open'
      ? `https://${hostname} answered without asking anyone to sign in, so the tunnel is stopped again. Protect the hostname with Cloudflare Access (references/remote.md), then run this again.`
      : `https://${hostname} did not answer within ${READY_MS / 1000} seconds. See ${remoteLogPath()}.`);
  }
  const address = `https://${hostname}/`;
  await writeRemote({ ...next, on: { address, port, ...running, since: new Date().toISOString() } });
  return address;
}

// Stops serving the site at the hostname. The hostname stays remembered.
// Returns whether it was on.
export async function stopRemote() {
  const remote = readRemote();
  if (!remote.on) return false;
  stopTunnel(remote.on);
  const { on, ...rest } = remote;
  await writeRemote(rest);
  return true;
}

// While remote use is on, keeps the tunnel running and pointed at the
// site: after the computer restarts, or when the site comes up on another
// port. What goes wrong is said, not thrown: the site works here either way.
export async function followSite(site) {
  const remote = readRemote();
  if (!remote.on || (remote.on.port === site.port && alive(remote.on))) return;
  try {
    stopTunnel(remote.on);
    const pid = await startTunnel(remote, site.port);
    await writeRemote({ ...remote, on: { ...remote.on, port: site.port, pid, bootedAt: bootedAt() } });
  } catch (error) {
    console.error(`Could not serve the site remotely again: ${error.message}`);
  }
}

// The remote address of the site, or of one tab on it, while remote use is
// on; otherwise null.
export function remoteAddress(instance) {
  const { on } = readRemote();
  return on ? `${on.address}${instance ? `${instance}/` : ''}` : null;
}
