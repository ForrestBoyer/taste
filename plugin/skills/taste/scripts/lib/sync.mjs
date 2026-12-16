// Keeps a library the same on every machine that trains from it, through
// its Git remote. What the site and the scripts write for the user (an
// answer, a tab opened, moved or closed, a round marked processed) is
// committed by path and pushed at once, and the site pulls every little
// while, so the user can leave one machine and carry on at another. The
// agents' own files are theirs to commit. Nothing here stops the work: a
// library with no remote, or a push or pull that fails, is said in the log
// and tried again next time.

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import { repositoryOf } from './store.mjs';

const run = promisify(execFile);
// How often the site pulls.
export const PULL_MS = 30_000;
// Another process, such as an agent's commit, may hold the repository's
// index for a moment.
const LOCK_TRIES = 20;
const LOCK_WAIT_MS = 150;

async function git(root, ...args) {
  for (let tries = 1; ; tries += 1) {
    try {
      return (await run('git', args, { cwd: root, windowsHide: true, maxBuffer: 16 * 1024 * 1024 })).stdout.trim();
    } catch (error) {
      if (tries >= LOCK_TRIES || !/index\.lock/.test(error.stderr ?? '')) throw error;
      await sleep(LOCK_WAIT_MS);
    }
  }
}

const quietly = (work) => work.catch(() => null);
const said = (error) => (error.stderr || error.message).trim().split('\n')[0];

// One Git command at a time from this process.
let queue = Promise.resolve();
function inTurn(work) {
  const turn = queue.then(work, work);
  queue = turn.catch(() => {});
  return turn;
}

const off = () => process.env.TASTE_SYNC === 'off';
const hasUpstream = async (root) => Boolean(await quietly(git(root, 'rev-parse', '--abbrev-ref', '@{u}')));

// Merges what the remote has. A merge that conflicts is undone, so the
// checkout is never left half merged; the conflict is said and the local
// work stays as it was.
async function merge(root) {
  try {
    await git(root, 'pull', '--no-rebase', '--no-edit', '-q');
  } catch (error) {
    await quietly(git(root, 'merge', '--abort'));
    throw error;
  }
}

export function pullLibrary(library) {
  if (off()) return Promise.resolve(false);
  return inTurn(async () => {
    const root = repositoryOf(library);
    if (!root || !(await hasUpstream(root))) return false;
    await merge(root);
    return true;
  }).catch((error) => {
    console.error(`Could not pull ${library}: ${said(error)}`);
    return false;
  });
}

// Commits these paths, files or folders, and nothing else that is staged,
// then pushes. A push the remote refuses is merged and pushed again. Paths
// outside the library's repository are left alone. Returns whether
// anything was committed.
export function share(library, paths, message) {
  if (off()) return Promise.resolve(false);
  return inTurn(async () => {
    const root = repositoryOf(library);
    if (!root) return false;
    const inside = paths.map((each) => path.relative(root, path.resolve(each)))
      .filter((each) => each && !each.startsWith('..') && !path.isAbsolute(each));
    // A path gone from disk is shared only if Git knew it, as a removal.
    const known = [];
    for (const each of inside) if (existsSync(path.join(root, each)) || await git(root, 'ls-files', '--', each)) known.push(each);
    if (!known.length) return false;
    await git(root, 'add', '-A', '--', ...known);
    if (!(await git(root, 'diff', '--cached', '--name-only', '--', ...known))) return false;
    await git(root, 'commit', '-q', '-m', message, '--', ...known);
    if (!(await hasUpstream(root))) return true;
    try {
      await git(root, 'push', '-q');
    } catch {
      await merge(root);
      await git(root, 'push', '-q');
    }
    return true;
  }).catch((error) => {
    console.error(`Could not share ${message} from ${library}: ${said(error)}`);
    return false;
  });
}
