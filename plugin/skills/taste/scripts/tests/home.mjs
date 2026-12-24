// What the tests share. Importing this moves the test, and every script it
// runs, away from this machine's own library, site and Git settings, and
// clears up after them, so import it in every test file that touches disk.
import { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pointerPath } from '../lib/store.mjs';

const root = realpathSync.native(mkdtempSync(path.join(os.tmpdir(), 'taste-test-')));
after(() => fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

// TASTE_LIBRARY names a real library, and a Git hook's GIT_DIR a real
// repository. Either would be written to.
for (const name of Object.keys(process.env)) if (/^(TASTE|GIT)_/i.test(name)) delete process.env[name];
writeFileSync(path.join(root, 'gitconfig'), '[user]\n\tname = Taste\n\temail = taste@example.com\n[init]\n\tdefaultBranch = main\n[maintenance]\n\tauto = false\n[gc]\n\tauto = 0\n');
process.env.HOME = root;
process.env.USERPROFILE = root;
process.env.GIT_CONFIG_GLOBAL = path.join(root, 'gitconfig');
process.env.GIT_CEILING_DIRECTORIES = root;
process.env.GIT_TERMINAL_PROMPT = '0';

let made = 0;
export function folder(name = 'folder') {
  const at = path.join(root, `${name}-${made += 1}`);
  mkdirSync(at, { recursive: true });
  return at;
}

// Makes this a machine that has never used Taste, or one that uses the
// library given. Returns the folder of its settings.
export function newMachine(library) {
  process.env.XDG_CONFIG_HOME = folder('config');
  const config = path.join(process.env.XDG_CONFIG_HOME, 'taste');
  mkdirSync(config);
  if (library) writeFileSync(path.join(config, 'library'), `${library}\n`);
  return config;
}
newMachine();
assert.ok(pointerPath().startsWith(process.env.XDG_CONFIG_HOME), `The tests would use this machine's own settings, at ${pointerPath()}`);

export const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }).trim();

const scripts = fileURLToPath(new URL('..', import.meta.url));
// A script that finds the test's site gone or slow would start another,
// which outlives the test and may take the port of this machine's own.
const NO_NEW_SITE = `data:text/javascript,${encodeURIComponent("import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module'; cp.spawn = () => { throw new Error('The site of the test did not answer'); }; syncBuiltinESMExports();")}`;
// Runs one of the skill's scripts to its end.
export const run = (script, ...args) => new Promise((resolve) => {
  execFile(process.execPath, ['--import', NO_NEW_SITE, path.join(scripts, script), ...args], { windowsHide: true, timeout: 60_000 }, (error, stdout, stderr) => resolve({ code: error ? error.code ?? error.signal : 0, stdout, stderr }));
});

export async function writeRound(library, area, round, profile = 'one') {
  const at = path.join(library, 'areas', area, 'profiles', profile, 'rounds', round.id);
  await fs.mkdir(at, { recursive: true });
  for (const option of round.options) await fs.writeFile(path.join(at, option.file), `<p>${option.id}</p>`);
  await fs.writeFile(path.join(at, 'round.json'), JSON.stringify(round));
  return at;
}

// A library with these areas, each with the one profile "one", and the
// rounds given by area. The first area that has rounds is the current one.
export async function makeLibrary(areas, rounds = {}, library = folder('library')) {
  await fs.mkdir(path.join(library, 'areas'), { recursive: true });
  await fs.writeFile(path.join(library, 'areas.json'), JSON.stringify({ areas }));
  await fs.writeFile(path.join(library, 'areas', 'current'), `${Object.keys(rounds)[0] ?? areas[0].id}\n`);
  for (const { id } of areas) {
    await fs.mkdir(path.join(library, 'areas', id, 'profiles', 'one', 'rounds'), { recursive: true });
    await fs.writeFile(path.join(library, 'areas', id, 'profiles', 'current'), 'one\n');
    for (const round of rounds[id] ?? []) await writeRound(library, id, round);
  }
  return library;
}
