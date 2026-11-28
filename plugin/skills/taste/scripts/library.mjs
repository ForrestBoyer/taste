#!/usr/bin/env node
// Manages taste libraries. A library is one person's taste in a folder
// apart from this skill: areas.json, the map of the areas they have taste
// in, and areas/<area>/, holding that area's ideas.md (the reasons that hold
// whatever is made) and profiles/<name>/, one set of concrete choices built
// from them (rounds, notes, preferences and playground).
//
//   node library.mjs where
//     Print the library this machine uses.
//   node library.mjs init <folder> [--name <name>]
//     Start an empty library as its own Git repository and use it.
//   node library.mjs use <library>
//     Use an existing library from now on.
//   node library.mjs area list [--library <dir>]
//     Print the map of areas, each under the areas it is within.
//   node library.mjs area new <id> --about <text> [--within <id>,<id>] [--guide <name>]
//     Add an area to the map, with one empty profile, and train in it.
//   node library.mjs area use <id>
//     Train in an area that exists.
//   node library.mjs profile list | new <name> | use <name> [--area <id>]
//     List an area's profiles, start an empty one and train in it, or train
//     in one that exists.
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
import {
  areaChain, areaDir, areaName, areasDir, areasPath, currentAreaPath, currentProfilePath, findLibrary, GUIDES, guideName,
  pointerPath, profilesDir, readAreas, requireLibrary, useArea, validateAreas, WIDEST_AREA,
  listInstances, isRunning,
} from './lib/store.mjs';

const PARTS = ['rounds', 'notes', 'preferences', 'playground'];
const FIRST_PROFILE = 'one';
const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const WIDEST_ABOUT = 'Anything the person makes, uses or judges, in any walk of life.';
// Video and sound in rounds stay out of Git: they are large, and each
// option names where its original is kept.
const IGNORED = ['.DS_Store', 'dist/', '**/rounds/**/*.mp4', '**/rounds/**/*.m4v', '**/rounds/**/*.mov', '**/rounds/**/*.webm', '**/rounds/**/*.m4a', '**/rounds/**/*.mp3', '**/rounds/**/*.wav'];
const templateDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/library-template');

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    library: { type: 'string' },
    area: { type: 'string' },
    name: { type: 'string' },
    confirm: { type: 'string' },
    about: { type: 'string' },
    within: { type: 'string' },
    guide: { type: 'string' },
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
  return (await exists(areasPath(folder))) && (await exists(areasDir(folder)));
}

function requireLibraryFolder() {
  const library = requireLibrary(args.library);
  return isLibrary(library).then((is) => (is ? library : fail(`${library} is not a taste library: it has no areas.json and areas/.`)));
}

async function writeAreas(library, areas) {
  const errors = validateAreas(areas);
  if (errors.length) fail(errors.join('\n'));
  await fs.writeFile(areasPath(library), `${JSON.stringify({ areas }, null, 2)}\n`);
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

// An area with no ideas yet and one empty profile to train in.
async function emptyArea(library, id) {
  useArea(id);
  await fs.mkdir(areaDir(library), { recursive: true });
  await emptyProfile(library, FIRST_PROFILE);
  await fs.writeFile(currentProfilePath(library), `${FIRST_PROFILE}\n`);
  useArea(args.area);
}

// An empty library: the widest area alone, with nothing learned in it.
async function emptyParts(library) {
  await fs.rm(areasDir(library), { recursive: true, force: true });
  await writeAreas(library, [{ id: WIDEST_AREA, about: WIDEST_ABOUT }]);
  await emptyArea(library, WIDEST_AREA);
  await fs.writeFile(currentAreaPath(library), `${WIDEST_AREA}\n`);
}

// How many of something every profile of every area holds together.
async function countAcross(library, part, keep) {
  let count = 0;
  for (const area of readAreas(library)) {
    useArea(area.id);
    for (const profile of await profileNames(library)) {
      const entries = await fs.readdir(path.join(profilesDir(library), profile, part)).catch(() => []);
      count += entries.filter(keep).length;
    }
  }
  useArea(args.area);
  return count;
}

// The library's own SKILL.md names its areas, so an agent can tell from the
// description alone whether the taste covers the work in front of it.
async function writeSkill(library, name) {
  const areas = readAreas(library);
  const narrower = areas.filter((area) => area.id !== WIDEST_AREA);
  const oneLine = (text) => text.replace(/\s+/g, ' ').replace(/[.:]+$/, '').trim();
  const covers = narrower.length
    ? `in these areas: ${narrower.map((area) => `${area.id.replaceAll('-', ' ')} (${oneLine(area.about)})`).join('; ')}`
    : 'in no area yet';
  const list = areas
    .map((area) => `| \`${area.id}\` | ${oneLine(area.about)} | ${area.within?.map((id) => `\`${id}\``).join(', ') ?? ''} |`)
    .join('\n');
  await fs.writeFile(path.join(library, 'SKILL.md'), await fill('SKILL.md', { name, title: titleOf(name), covers, areas: list }));
}

// The map as a tree: each area under every area it is directly within.
function printAreas(library) {
  const areas = readAreas(library);
  let current = null;
  try {
    current = areaName(library);
  } catch {
    // No area is in use yet.
  }
  const lines = [];
  const walk = (id, depth) => {
    const area = areas.find((candidate) => candidate.id === id);
    const guide = guideName(library, id);
    lines.push(`${id === current ? '*' : ' '} ${'  '.repeat(depth)}${id} — ${area.about}${guide ? ` [guide: ${guide}${area.guide ? '' : ', from a wider area'}]` : ''}`);
    for (const narrower of areas.filter((candidate) => (candidate.within ?? []).includes(id))) walk(narrower.id, depth + 1);
  };
  walk(WIDEST_AREA, 0);
  console.log(lines.join('\n'));
}

useArea(args.area);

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
  await fs.writeFile(path.join(root, '.gitignore'), `${IGNORED.join('\n')}\n`);
  await writeSkill(library, name);
  await emptyParts(library);
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'Start an empty taste library');
  await point(library);
  console.log(`Started an empty taste library at ${library}\nThis machine now uses it. Add the first area to train with: node library.mjs area new <id> --about <text>`);
} else if (command === 'use') {
  if (!target) fail('Name the library: node library.mjs use <library>');
  const library = path.resolve(target);
  if (!(await isLibrary(library))) fail(`${library} is not a taste library: it has no areas.json and areas/.`);
  await point(library);
  console.log(`This machine now uses ${library}`);
} else if (command === 'area') {
  const library = await requireLibraryFolder();
  const areas = readAreas(library);
  if (target === 'list') {
    printAreas(library);
  } else if (target === 'new') {
    if (!third || !NAME_PATTERN.test(third)) fail('Name the area in lowercase words joined by hyphens: node library.mjs area new <id> --about <text>');
    if (areas.some((area) => area.id === third)) fail(`The area "${third}" already exists.`);
    if (!args.about?.trim()) fail('Say what the area covers: --about "<one line>"');
    if (args.guide && !GUIDES[args.guide]) fail(`No guide "${args.guide}". There ${Object.keys(GUIDES).length === 1 ? 'is' : 'are'}: ${Object.keys(GUIDES).join(', ')}.`);
    const within = (args.within ?? WIDEST_AREA).split(',').map((id) => id.trim()).filter(Boolean);
    await writeAreas(library, [...areas, { id: third, about: args.about.trim(), within, ...(args.guide ? { guide: args.guide } : {}) }]);
    await emptyArea(library, third);
    await fs.writeFile(currentAreaPath(library), `${third}\n`);
    await writeSkill(library, await nameOf(library));
    console.log(`Added the area "${third}" within ${within.join(' and ')}, and training now works in it.\nWhat holds in ${areaChain(library, third).slice(1).join(', ')} holds in it too.`);
  } else if (target === 'use') {
    if (!areas.some((area) => area.id === third)) fail(`No area "${third}". There ${areas.length === 1 ? 'is' : 'are'}: ${areas.map((area) => area.id).join(', ')}.`);
    await fs.writeFile(currentAreaPath(library), `${third}\n`);
    console.log(`Training now works in the area "${third}" of ${library}`);
  } else {
    fail('Usage: node library.mjs area list | new <id> --about <text> [--within <id>,<id>] [--guide <name>] | use <id>');
  }
} else if (command === 'reset') {
  const library = await requireLibraryFolder();
  const root = gitRoot(library);
  if (!root) fail(`${library} is not in a Git repository, so a reset could not be undone. Commit it first.`);
  if (git(root, 'status', '--porcelain')) fail('The library has changes that are not committed. Commit them first, so the reset can be undone.');
  const name = await nameOf(library);
  const areas = readAreas(library).map((area) => area.id);
  const rounds = await countAcross(library, 'rounds', (entry) => !entry.startsWith('.'));
  const notes = await countAcross(library, 'notes', (entry) => entry.endsWith('.md'));
  if (args.confirm !== name) {
    fail(`This would empty the taste library "${name}" at ${library}:\n  ${areas.length} area(s) (${areas.join(', ')}), with every idea and every profile in them: ${rounds} rounds, ${notes} notes, every preference and playground.\nNothing was changed. Only if the user has asked for exactly this, run it again with --confirm ${name}`);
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
  const library = await requireLibraryFolder();
  const area = areaName(library);
  areaChain(library, area);
  const names = await profileNames(library);
  if (target === 'list') {
    const current = await currentProfile(library);
    console.log(`Profiles of the area "${area}":`);
    console.log(names.map((name) => `${name === current ? '*' : ' '} ${name}`).join('\n') || 'No profiles yet.');
  } else if (target === 'new' || target === 'use') {
    if (!third || !NAME_PATTERN.test(third)) fail(`Name the profile in lowercase words joined by hyphens: node library.mjs profile ${target} <name>`);
    if (target === 'new' && names.includes(third)) fail(`The profile "${third}" already exists in the area "${area}".`);
    if (target === 'use' && !names.includes(third)) fail(`No profile "${third}" in the area "${area}". There ${names.length === 1 ? 'is' : 'are'}: ${names.join(', ') || 'none'}.`);
    if (target === 'new') await emptyProfile(library, third);
    await fs.writeFile(currentProfilePath(library), `${third}\n`);
    console.log(`${target === 'new' ? 'Started the empty profile' : 'Training now works in the profile'} "${third}" of the area "${area}" in ${library}`);
  } else {
    fail('Usage: node library.mjs profile list | new <name> | use <name> [--area <id>]');
  }
} else if (command === 'instance') {
  if (target !== 'list') fail('Usage: node library.mjs instance list');
  const records = await listInstances();
  console.log(records.length
    ? records.map((record) => `${isRunning(record) ? '*' : ' '} ${record.name} — ${isRunning(record) ? `http://${record.host}:${record.port}` : 'stopped'}, area ${record.area}, profile ${record.profile}, ${record.library}`).join('\n')
    : 'No instance has been started on this machine.');
} else if (command === 'sync') {
  const library = requireLibrary(args.library);
  await writeSkill(library, await nameOf(library));
  console.log(`Rewrote ${path.join(library, 'SKILL.md')}`);
} else if (command === 'bundle') {
  const library = await requireLibraryFolder();
  const name = await nameOf(library);
  const dist = path.join(gitRoot(library) ?? library, 'dist');
  const staged = path.join(dist, name);
  await fs.rm(dist, { recursive: true, force: true });
  await fs.mkdir(staged, { recursive: true });
  // The account copy only designs from the taste, so it leaves out the rounds.
  await fs.cp(path.join(library, 'SKILL.md'), path.join(staged, 'SKILL.md'));
  await fs.cp(areasPath(library), path.join(staged, 'areas.json'));
  await fs.cp(areasDir(library), path.join(staged, 'areas'), {
    recursive: true,
    filter: (source) => !path.relative(areasDir(library), source).split(path.sep).includes('rounds'),
  });
  execFileSync('zip', ['-qr', `${name}.zip`, name], { cwd: dist });
  console.log(`Built ${path.join(dist, `${name}.zip`)}`);
} else {
  fail('Usage: node library.mjs where | init <folder> [--name <name>] | use <library> | area list|new|use | profile list|new|use | instance list | reset --confirm <name> | sync | bundle');
}
