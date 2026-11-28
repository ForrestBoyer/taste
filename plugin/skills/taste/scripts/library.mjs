#!/usr/bin/env node
// Manages taste libraries. A library is one person's taste in a folder
// apart from this skill: ideas/, the reasons that hold whatever the design
// looks like, and profiles/<name>/, one set of concrete designs built from
// them (rounds, notes, preferences and playground).
//
//   node library.mjs where
//     Print the library this machine uses.
//   node library.mjs init <folder> [--name <name>]
//     Start an empty library as its own Git repository and use it.
//   node library.mjs use <library>
//     Use an existing library from now on.
//   node library.mjs profile list | new <name> | use <name> [--library <dir>]
//     List the profiles, start an empty one and train in it, or train in
//     one that exists.
//   node library.mjs reset --confirm <name> [--library <dir>]
//     Empty the library, named in full so the wrong one is never emptied.
//     Everything stays in Git under a tag.
//   node library.mjs sync [--library <dir>]
//     Rewrite the library's SKILL.md from this skill's template.
//   node library.mjs bundle [--library <dir>]
//     Build dist/<name>.zip for uploading to a claude.ai account.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { currentProfilePath, findLibrary, pointerPath, profilesDir, requireLibrary } from './lib/store.mjs';

const PARTS = ['rounds', 'notes', 'preferences', 'playground'];
const FIRST_PROFILE = 'one';
const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const templateDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/library-template');

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    library: { type: 'string' },
    name: { type: 'string' },
    confirm: { type: 'string' },
  },
});
const [command, target, third] = positionals;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function git(cwd, ...gitArgs) {
  return execFileSync('git', gitArgs, { cwd, encoding: 'utf8' }).trim();
}

function gitRoot(folder) {
  try {
    return git(folder, 'rev-parse', '--show-toplevel');
  } catch {
    return null;
  }
}

async function exists(file) {
  return fs.access(file).then(() => true, () => false);
}

async function fill(template, values) {
  const text = await fs.readFile(path.join(templateDir, template), 'utf8');
  return text.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]);
}

function titleOf(name) {
  return name.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
}

async function nameOf(library) {
  const skill = await fs.readFile(path.join(library, 'SKILL.md'), 'utf8').catch(() => '');
  return skill.match(/^name:\s*(\S+)/m)?.[1] ?? path.basename(library);
}

async function point(library) {
  await fs.mkdir(path.dirname(pointerPath()), { recursive: true });
  await fs.writeFile(pointerPath(), `${library}\n`);
}

async function isLibrary(folder) {
  return (await exists(path.join(folder, 'ideas'))) && (await exists(profilesDir(folder)));
}

async function profileNames(library) {
  const entries = await fs.readdir(profilesDir(library), { withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

async function currentProfile(library) {
  return (await fs.readFile(currentProfilePath(library), 'utf8').catch(() => '')).trim();
}

async function emptyProfile(library, profile) {
  for (const part of PARTS) {
    const folder = path.join(profilesDir(library), profile, part);
    await fs.mkdir(folder, { recursive: true });
    await fs.writeFile(path.join(folder, '.gitkeep'), '');
  }
}

// An empty library: no ideas yet, and one empty profile to train in.
async function emptyParts(library) {
  await fs.rm(path.join(library, 'ideas'), { recursive: true, force: true });
  await fs.rm(profilesDir(library), { recursive: true, force: true });
  await fs.mkdir(path.join(library, 'ideas'), { recursive: true });
  await fs.writeFile(path.join(library, 'ideas', '.gitkeep'), '');
  await emptyProfile(library, FIRST_PROFILE);
  await fs.writeFile(currentProfilePath(library), `${FIRST_PROFILE}\n`);
}

// How many of something every profile holds together.
async function countAcross(library, part, keep) {
  let count = 0;
  for (const profile of await profileNames(library)) {
    const entries = await fs.readdir(path.join(profilesDir(library), profile, part)).catch(() => []);
    count += entries.filter(keep).length;
  }
  return count;
}

async function writeSkill(library, name) {
  await fs.writeFile(path.join(library, 'SKILL.md'), await fill('SKILL.md', { name, title: titleOf(name) }));
}

if (command === 'where') {
  const library = findLibrary(args.library);
  console.log(library ?? 'No taste library is in use on this machine.');
} else if (command === 'init') {
  if (!target) fail('Name the folder to create: node library.mjs init <folder>');
  const root = path.resolve(target);
  const name = args.name ?? path.basename(root);
  if (!NAME_PATTERN.test(name)) fail(`The name "${name}" must be lowercase words joined by hyphens; pass --name.`);
  if ((await exists(root)) && (await fs.readdir(root)).length) fail(`${root} is not empty.`);
  const library = path.join(root, 'plugin', 'skills', name);
  const values = { name, title: titleOf(name), owner: os.userInfo().username };
  await fs.mkdir(path.join(root, '.claude-plugin'), { recursive: true });
  await fs.mkdir(path.join(root, 'plugin', '.claude-plugin'), { recursive: true });
  await fs.mkdir(library, { recursive: true });
  await fs.writeFile(path.join(root, '.claude-plugin', 'marketplace.json'), await fill('marketplace.json', values));
  await fs.writeFile(path.join(root, 'plugin', '.claude-plugin', 'plugin.json'), await fill('plugin.json', values));
  await fs.writeFile(path.join(root, 'README.md'), await fill('README.md', values));
  await fs.writeFile(path.join(root, '.gitignore'), '.DS_Store\ndist/\n');
  await writeSkill(library, name);
  await emptyParts(library);
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'Start an empty taste library');
  await point(library);
  console.log(`Started an empty taste library at ${library}\nThis machine now uses it.`);
} else if (command === 'use') {
  if (!target) fail('Name the library: node library.mjs use <library>');
  const library = path.resolve(target);
  if (!(await isLibrary(library))) fail(`${library} is not a taste library: it has no ideas/ and profiles/.`);
  await point(library);
  console.log(`This machine now uses ${library}`);
} else if (command === 'reset') {
  const library = requireLibrary(args.library);
  if (!(await isLibrary(library))) fail(`${library} is not a taste library.`);
  const root = gitRoot(library);
  if (!root) fail(`${library} is not in a Git repository, so a reset could not be undone. Commit it first.`);
  if (git(root, 'status', '--porcelain')) fail('The library has changes that are not committed. Commit them first, so the reset can be undone.');
  const name = await nameOf(library);
  const profiles = await profileNames(library);
  const rounds = await countAcross(library, 'rounds', (entry) => !entry.startsWith('.'));
  const notes = await countAcross(library, 'notes', (entry) => entry.endsWith('.md'));
  if (args.confirm !== name) {
    fail(`This would empty the taste library "${name}" at ${library}:\n  every idea, and ${profiles.length} profile(s) (${profiles.join(', ')}) holding ${rounds} rounds, ${notes} notes, every preference and playground.\nNothing was changed. Only if the user has asked for exactly this, run it again with --confirm ${name}`);
  }
  const tag = `before-reset-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}`;
  await emptyParts(library);
  git(root, 'add', '-A');
  if (!git(root, 'status', '--porcelain')) {
    console.log(`${library} is already empty.`);
    process.exit(0);
  }
  git(root, 'tag', tag, 'HEAD');
  git(root, 'commit', '-q', '-m', 'Reset the taste library');
  console.log(`Emptied ${library}\nThe taste as it was is tagged ${tag}. To bring it back: git revert HEAD`);
} else if (command === 'profile') {
  const library = requireLibrary(args.library);
  if (!(await isLibrary(library))) fail(`${library} is not a taste library.`);
  const names = await profileNames(library);
  if (target === 'list') {
    const current = await currentProfile(library);
    console.log(names.map((name) => `${name === current ? '*' : ' '} ${name}`).join('\n') || 'No profiles yet.');
  } else if (target === 'new' || target === 'use') {
    if (!third || !NAME_PATTERN.test(third)) fail(`Name the profile in lowercase words joined by hyphens: node library.mjs profile ${target} <name>`);
    if (target === 'new' && names.includes(third)) fail(`The profile "${third}" already exists.`);
    if (target === 'use' && !names.includes(third)) fail(`No profile "${third}". There ${names.length === 1 ? 'is' : 'are'}: ${names.join(', ') || 'none'}.`);
    if (target === 'new') await emptyProfile(library, third);
    await fs.writeFile(currentProfilePath(library), `${third}\n`);
    console.log(`${target === 'new' ? 'Started the empty profile' : 'Training now works in the profile'} "${third}" in ${library}`);
  } else {
    fail('Usage: node library.mjs profile list | new <name> | use <name>');
  }
} else if (command === 'sync') {
  const library = requireLibrary(args.library);
  await writeSkill(library, await nameOf(library));
  console.log(`Rewrote ${path.join(library, 'SKILL.md')}`);
} else if (command === 'bundle') {
  const library = requireLibrary(args.library);
  const name = await nameOf(library);
  const dist = path.join(gitRoot(library) ?? library, 'dist');
  const staged = path.join(dist, name);
  await fs.rm(dist, { recursive: true, force: true });
  await fs.mkdir(staged, { recursive: true });
  // The account copy only designs from the taste, so it leaves out the rounds.
  await fs.cp(path.join(library, 'SKILL.md'), path.join(staged, 'SKILL.md'));
  await fs.cp(path.join(library, 'ideas'), path.join(staged, 'ideas'), { recursive: true });
  await fs.cp(profilesDir(library), path.join(staged, 'profiles'), {
    recursive: true,
    filter: (source) => !path.relative(profilesDir(library), source).split(path.sep).includes('rounds'),
  });
  execFileSync('zip', ['-qr', `${name}.zip`, name], { cwd: dist });
  console.log(`Built ${path.join(dist, `${name}.zip`)}`);
} else {
  fail('Usage: node library.mjs where | init <folder> [--name <name>] | use <library> | profile list|new|use | reset --confirm <name> | sync | bundle');
}
