#!/usr/bin/env node
// Prints what the library holds about the user's taste.
//
// Every form works in the library's current area and profile; --area and
// --profile name another.
//
//   node history.mjs
//     Coverage of the area's topic map, in priority order, and of any other
//     topic with evidence: answered rounds and notes per scope, their
//     contexts, and how much evidence the condensed preference does not yet
//     account for.
//   node history.mjs --ideas
//     The ideas that hold in the area: its own, then those of each area it
//     is within, out to the widest.
//   node history.mjs <topic> [--medium <m>] [--platform <p>] [--context <c>]
//     Those ideas, the profile's specifics, the topic's condensed
//     preference, then its evidence from the closest scope to the furthest:
//     the same context, the same medium and platform, the same medium, then
//     other media. Notes naming the topic come last. --medium and --platform
//     apply only where the area's guide records them.

import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  areaChain, areaName, guideOf, ideasPath, isPending, listRounds, notesDir, preferencePath, profileName, readAreas, roundsDir,
  specificsPath, topicMap, useNamed,
} from './lib/store.mjs';

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    medium: { type: 'string' },
    platform: { type: 'string' },
    context: { type: 'string' },
    ideas: { type: 'boolean' },
    instance: { type: 'string' },
    library: { type: 'string' },
    area: { type: 'string' },
    profile: { type: 'string' },
  },
});
const library = useNamed(args);
const area = areaName(library);
const chain = areaChain(library, area);
const guide = guideOf(library, area);
const answered = (await listRounds(library)).filter((round) => !isPending(round));
const notes = await readNotes();

async function readText(file) {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// A note's front matter names its scope and topics; a note without a
// medium or platform speaks to every one.
function frontMatter(text) {
  const block = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  const fields = {};
  for (const line of block.split('\n')) {
    const match = line.match(/^([a-z]+):\s*(.*)$/);
    if (!match) continue;
    const value = match[2].trim();
    fields[match[1]] = value.startsWith('[')
      ? value.slice(1, -1).split(',').map((item) => item.trim()).filter(Boolean)
      : value;
  }
  return fields;
}

async function readNotes() {
  let files;
  try {
    files = (await fs.readdir(notesDir(library))).filter((file) => file.endsWith('.md')).sort();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  return Promise.all(files.map(async (file) => {
    const text = await fs.readFile(path.join(notesDir(library), file), 'utf8');
    const fields = frontMatter(text);
    return {
      id: `notes/${file.replace(/\.md$/, '')}`,
      text: text.trim(),
      medium: fields.medium,
      platform: fields.platform,
      context: fields.context,
      topics: Array.isArray(fields.topics) ? fields.topics : [],
    };
  }));
}

function accountedFor(preference) {
  const block = preference?.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  return new Set([...block.matchAll(/^\s*-\s*([a-z0-9/-]+)\s*$/gm)].map((match) => match[1]));
}

// Where a round or note sits among the scopes the area's guide records.
// An area whose guide records none has one scope: the whole area.
const scopeOf = (item) => [
  ...(guide.media ? [item.medium ?? 'any medium'] : []),
  ...(guide.platforms ? [item.platform ?? 'any platform'] : []),
].join(' · ') || area;

async function printTopicLine(id, about) {
  const rounds = answered.filter((round) => round.topics.includes(id));
  const topicNotes = notes.filter((note) => note.topics.includes(id));
  console.log(`  ${id}${about ? ` — ${about}` : ''}`);
  if (!rounds.length && !topicNotes.length) return;
  const scopes = new Map();
  for (const item of [...rounds, ...topicNotes]) {
    const key = scopeOf(item);
    const entry = scopes.get(key) ?? { rounds: 0, notes: 0, contexts: new Set() };
    if (item.id.startsWith('notes/')) entry.notes += 1;
    else entry.rounds += 1;
    if (item.context) entry.contexts.add(item.context);
    scopes.set(key, entry);
  }
  const parts = [...scopes].map(([key, entry]) => {
    const counts = [entry.rounds && `${entry.rounds} rounds`, entry.notes && `${entry.notes} notes`].filter(Boolean).join(', ');
    const contexts = [...entry.contexts].sort().join(', ');
    return `${key}: ${counts}${contexts ? ` (${contexts})` : ''}`;
  });
  const covered = accountedFor(await readText(preferencePath(library, id)));
  const open = [...rounds, ...topicNotes].filter((item) => !covered.has(item.id)).length;
  const status = covered.size ? (open ? `${open} not yet condensed` : 'condensed') : 'not condensed';
  console.log(`      ${parts.join(' · ')} — ${status}`);
}

async function printCoverage() {
  const sections = (await topicMap(library, area))?.sections ?? [];
  const scopes = new Map();
  for (const round of answered) scopes.set(scopeOf(round), (scopes.get(scopeOf(round)) ?? 0) + 1);
  const summary = [...scopes].map(([key, count]) => `${count} ${key}`).join(', ') || 'none';
  console.log(`Area ${area}, profile ${profileName(library)}. Within: ${chain.slice(1).join(', ') || 'nothing wider'}.`);
  console.log(`Answered rounds: ${summary}. Notes: ${notes.length}.${sections.length ? ' Sections are in priority order.' : ' This area has no topic map yet.'}`);
  const mapped = new Set();
  for (const section of sections) {
    const media = !section.media || section.media.includes('*') ? '' : ` (${section.media.join(', ')})`;
    console.log(`\n${section.name}${media}`);
    for (const topic of section.topics) {
      mapped.add(topic.id);
      await printTopicLine(topic.id, topic.about);
    }
  }
  const other = [...new Set([...answered, ...notes].flatMap((item) => item.topics))].filter((id) => !mapped.has(id)).sort();
  if (other.length) {
    console.log(sections.length ? '\nOther topics' : '\nTopics');
    for (const id of other) await printTopicLine(id);
  }
}

function describeRound(round) {
  const lines = [
    `### ${round.id} (${[round.medium, round.platform, round.context].filter(Boolean).join(' · ')})`,
    `Question: ${round.question}`,
  ];
  if (round.varies) lines.push(`Varies: ${round.varies}`);
  if (round.improves) lines.push(`Improves: ${round.improves.part} of ${round.improves.app}`);
  if (round.topics.length > 1) lines.push(`Topics: ${round.topics.join(', ')}`);
  const { verdict, chosen, feedback, scores = {} } = round.answer;
  const said = { chosen: `chose ${chosen.join(' and ')}`, rated: `rated ${scores[round.options[0].id]} out of 10`, unknown: 'does not know it' };
  lines.push(`Verdict: ${said[verdict] ?? verdict}`);
  if (round.answer.controls) lines.push(`Answered with: ${Object.entries(round.answer.controls).map(([key, value]) => `${key}=${value}`).join(', ')}`);
  for (const option of round.options) {
    const mark = round.kind === 'rating' ? 'the thing rated' : `${chosen.includes(option.id) ? 'CHOSEN' : 'left'}${option.current ? ', as it is now' : ''}`;
    const traits = Object.entries(option.traits ?? {}).map(([key, value]) => `${key}=${value}`).join(', ');
    const score = scores[option.id] ? ` ${scores[option.id]}/10` : '';
    const position = round.answer.shownOrder.indexOf(option.id) + 1;
    lines.push(`- ${option.id} [${mark}${score}, shown ${position}] ${traits}`);
    if (option.note) lines.push(`    note: ${option.note}`);
    if (feedback.options[option.id]) lines.push(`    feedback: ${feedback.options[option.id]}`);
    lines.push(`    file: ${path.join(roundsDir(library), round.id, option.file)}`);
  }
  if (feedback.overall) lines.push(`Overall feedback: ${feedback.overall}`);
  for (const [key, file] of Object.entries(feedback.sketches ?? {})) {
    const on = key === 'overall' ? 'an idea on a blank page' : `option ${key}`;
    const at = feedback.sketchAt?.[key] === undefined ? '' : `, drawn at ${feedback.sketchAt[key]}ms`;
    const files = [file, key === 'overall' ? null : file.replace(/\.svg$/, '.html')].filter(Boolean)
      .map((name) => path.join(roundsDir(library), round.id, name)).join(' and ');
    lines.push(`Sketch of ${on}${at}: ${files}`);
  }
  return lines.join('\n');
}

// Closer evidence comes first; anything not asked about falls in the
// closest group it can.
function closeness(round) {
  const sameMedium = !args.medium || round.medium === args.medium;
  const samePlatform = !args.platform || round.platform === args.platform;
  const sameContext = !args.context || round.context === args.context;
  if (sameMedium && samePlatform && sameContext) return 0;
  if (sameMedium && samePlatform) return 1;
  if (sameMedium) return 2;
  return 3;
}

// The ideas that hold in the area, widest first, so the nearest are read
// last and each is read knowing what it sits within.
async function printIdeas() {
  const about = new Map(readAreas(library).map((each) => [each.id, each.about]));
  for (const id of [...chain].reverse()) {
    console.log(`# Ideas of ${id}${id === area ? '' : ` (${area} is within it)`}\n`);
    console.log(`${about.get(id)}\n`);
    const ideas = await readText(ideasPath(library, id));
    console.log(ideas ? ideas.trim() : 'No ideas condensed here yet.');
    console.log('');
  }
}

async function printTopic(topic) {
  for (const [name, value, allowed] of [['medium', args.medium, guide.media], ['platform', args.platform, guide.platforms]]) {
    if (value && !allowed) throw new Error(`The area "${area}" does not record a ${name}; leave --${name} out.`);
    if (value && !allowed.includes(value)) throw new Error(`${name} must be one of ${allowed.join(', ')}`);
  }
  const scope = [args.medium, args.platform, args.context].filter(Boolean).join(' · ') || 'every scope';
  console.log(`# ${topic} in ${area} — ${scope}\n`);
  await printIdeas();
  const specifics = await readText(specificsPath(library));
  console.log(`# Profile ${profileName(library)} of ${area}\n`);
  console.log(specifics ? specifics.trim() : 'No specifics settled in this profile yet.');
  console.log('');
  const preference = await readText(preferencePath(library, topic));
  console.log(preference ? preference.trim() : `No condensed preference for ${topic} yet.`);
  const rounds = answered.filter((round) => round.topics.includes(topic));
  const groups = [
    `Rounds in ${scope}`,
    `Rounds in ${[args.medium, args.platform].filter(Boolean).join(' · ') || area}, other contexts`,
    `Rounds in ${args.medium ?? 'this medium'}, other platforms`,
    'Rounds in other media',
  ];
  let printed = false;
  for (const [index, title] of groups.entries()) {
    const group = rounds.filter((round) => closeness(round) === index);
    if (!group.length) continue;
    console.log(`\n## ${title} (${group.length})\n`);
    console.log(group.map(describeRound).join('\n\n'));
    printed = true;
  }
  if (!printed) console.log('\n## Rounds\n\nNone.');
  const topicNotes = notes.filter((note) => note.topics.includes(topic));
  if (topicNotes.length) {
    console.log(`\n## Notes (${topicNotes.length})\n`);
    console.log(topicNotes.map((note) => `### ${note.id}\n${note.text}`).join('\n\n'));
  }
}

if (args.ideas && positionals.length === 0) await printIdeas();
else if (positionals.length === 0) await printCoverage();
else if (positionals.length === 1) await printTopic(positionals[0]);
else {
  console.error('Usage: node history.mjs [--ideas | <topic> [--medium <m>] [--platform <p>] [--context <c>]] [--area <id>] [--profile <name>]');
  process.exit(1);
}
