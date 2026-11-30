// A piece of existing work that a tab's rounds improve, and its record: the
// parts the work is made of, in the order a person meets them, and what has
// been decided for each. The record is a folder holding work.json, a
// picture or video of each part before and after, and requests.jsonl, what
// the user asked for on the tab's Work page. It belongs to the work and not
// to anyone's taste, so it lives outside the library; the tab's record
// names its folder.

import { readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { MEDIA_TYPES, inTab, isOwn, isPending, listRounds } from './store.mjs';

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FILE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const OUTCOMES = ['changed', 'kept', 'left-out'];

export function workPath(folder) {
  return path.join(folder, 'work.json');
}

// What the user asked for on the Work page, one JSON object a line.
export function requestsPath(folder) {
  return path.join(folder, 'requests.jsonl');
}

const isLine = (value) => typeof value === 'string' && value.trim() !== '';
const isCapture = (value) => typeof value === 'string' && FILE_PATTERN.test(value) && Boolean(MEDIA_TYPES[path.extname(value).toLowerCase()]);

export function validateWork(work) {
  const errors = [];
  if (!work || typeof work !== 'object') return ['work.json is not an object'];
  if (!isLine(work.name)) errors.push('name says what the work is');
  for (const field of ['about', 'changes']) if (work[field] !== undefined && !isLine(work[field])) errors.push(`${field} is one line`);
  if (work.width !== undefined && !(work.width > 0)) errors.push('width is the width its pictures show at, a positive number');
  if (work.left !== undefined && !(Array.isArray(work.left) && work.left.every(isLine))) errors.push('left lists what is still to do, a line each');
  if (!Array.isArray(work.parts)) return [...errors, 'parts lists the parts of the work'];
  const seen = new Set();
  for (const part of work.parts) {
    const named = `part "${part?.id}"`;
    if (!ID_PATTERN.test(part?.id ?? '')) errors.push(`${named} needs an id in lowercase words joined by hyphens`);
    if (seen.has(part?.id)) errors.push(`${named} is listed twice`);
    seen.add(part?.id);
    if (!isLine(part?.name)) errors.push(`${named} needs a name`);
    if (part?.group !== undefined && !isLine(part.group)) errors.push(`group of ${named} is a few words`);
    if (part?.outcome !== undefined && !OUTCOMES.includes(part.outcome)) errors.push(`outcome of ${named} must be one of ${OUTCOMES.join(', ')}`);
    if (part?.outcome === 'changed' && !isLine(part.change)) errors.push(`${named} is changed, so change says how, in a line`);
    if (part?.width !== undefined && !(part.width > 0)) errors.push(`width of ${named} is a positive number`);
    for (const field of ['before', 'after']) {
      if (part?.[field] !== undefined && !isCapture(part[field])) errors.push(`${field} of ${named} names a picture or video in the work's folder`);
    }
  }
  return errors;
}

export function readWork(folder) {
  let text;
  try {
    text = readFileSync(workPath(folder), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`${folder} has no work.json, so it is not the record of a piece of work.`);
    throw error;
  }
  const work = JSON.parse(text);
  const errors = validateWork(work);
  if (errors.length) throw new Error(`${workPath(folder)} is invalid: ${errors.join('; ')}`);
  return work;
}

// The path of a picture or video in a work's folder, or null when the name
// is not one the site may serve.
export function workFilePath(folder, file) {
  return isCapture(file) ? path.join(folder, file) : null;
}

export async function listRequests(folder) {
  const text = await fs.readFile(requestsPath(folder), 'utf8').catch(() => '');
  return text.split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

// The user asks for a part next, or takes that back; leaves a part out, or
// brings it back.
export async function saveRequest(folder, request) {
  const work = readWork(folder);
  if (!work.parts.some((part) => part.id === request?.part)) throw Object.assign(new Error(`No part "${request?.part}"`), { status: 404 });
  const asked = ['next', 'out'].filter((kind) => typeof request[kind] === 'boolean');
  if (asked.length !== 1) throw Object.assign(new Error('Ask for one thing: next or out, true or false'), { status: 400 });
  const entry = { at: new Date().toISOString(), part: request.part, [asked[0]]: request[asked[0]], handled: false };
  await fs.appendFile(requestsPath(folder), `${JSON.stringify(entry)}\n`);
  return entry;
}

// Marks every request as acted on. Returns how many it marked.
export async function markRequestsHandled(folder) {
  const requests = await listRequests(folder);
  const open = requests.filter((request) => !request.handled).length;
  if (open) await fs.writeFile(requestsPath(folder), requests.map((request) => `${JSON.stringify({ ...request, handled: true })}\n`).join(''));
  return open;
}

const answeredAs = (round) => {
  if (round.answer.verdict === 'none') return 'None of these';
  if (round.answer.verdict === 'skipped') return 'Skipped';
  return round.answer.chosen.map((id) => round.options.find((option) => option.id === id)?.label ?? id).join(', ');
};

// The work as its page shows it: each part with its outcome, the rounds
// that wait on the user, what was asked about it and how it was answered,
// and what the user has asked for that is not yet acted on. A part's rounds
// are the tab's rounds whose `improves.part` is its id.
export async function workView(record) {
  const work = readWork(record.work);
  const rounds = await inTab(record, async (library) => (await listRounds(library)).filter(isOwn));
  const requests = (await listRequests(record.work)).filter((request) => !request.handled);
  // The last word on each thing asked stands.
  const asked = (part, kind) => requests.filter((request) => request.part === part && typeof request[kind] === 'boolean').at(-1)?.[kind];
  const parts = work.parts.map((part) => {
    const own = rounds.filter((round) => round.improves?.part === part.id);
    const out = asked(part.id, 'out') ?? part.outcome === 'left-out';
    return {
      ...part,
      outcome: out ? 'left-out' : part.outcome === 'left-out' ? undefined : part.outcome,
      width: part.width ?? work.width ?? null,
      waiting: own.filter(isPending).map((round) => round.id).sort(),
      asked: own.filter((round) => !isPending(round))
        .sort((a, b) => a.answer.answeredAt.localeCompare(b.answer.answeredAt))
        .map((round) => ({ id: round.id, question: round.question, answered: answeredAs(round) })),
      next: !out && asked(part.id, 'next') === true,
    };
  });
  return { name: work.name, about: work.about ?? null, changes: work.changes ?? null, left: work.left ?? [], parts };
}

// The state of a part in one word, as the page and the scripts say it.
export function partState(part) {
  if (part.outcome === 'left-out') return 'left out';
  if (part.waiting.length) return 'waiting on the user';
  if (part.outcome) return part.outcome;
  return part.asked.length ? 'open' : 'not asked';
}
