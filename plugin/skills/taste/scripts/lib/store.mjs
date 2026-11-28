// Reads and writes a taste library. A library holds one person's taste in
// two layers: ideas/, the reasons that hold whatever the design looks like,
// and profiles/<name>/, one set of concrete designs built from those ideas
// (its rounds, notes, preferences and playground). A round is one folder
// under a profile's rounds/, holding round.json and one HTML file per
// option, and is pending until round.json carries an answer. The library
// lives apart from this skill, which holds only the method.

import { readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// What the design is built as. Rounds learned before media existed were all
// web designs.
export const MEDIA = ['web', 'ios', 'android', 'macos', 'windows', 'game'];
export const DEFAULT_MEDIUM = 'web';
// The device it is used on.
export const PLATFORMS = ['desktop', 'mobile', 'tablet', 'tv', 'console', 'watch'];
export const TOPIC_KINDS = ['components', 'combinations', 'concepts', 'layouts', 'patterns'];
export const VERDICTS = ['chosen', 'none', 'skipped'];
export const DEFAULT_VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
  tv: { width: 1920, height: 1080 },
  console: { width: 1920, height: 1080 },
  watch: { width: 205, height: 251 },
};

const TOPIC_PATTERN = new RegExp(`^(${TOPIC_KINDS.join('|')})/[a-z0-9]+(-[a-z0-9]+)*$`);
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const OPTION_ID_PATTERN = /^[a-z]$/;

// The file that remembers which library this machine trains and designs from.
export function pointerPath() {
  const config = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(config, 'taste', 'library');
}

// The library to use: the one named on the command line, then TASTE_LIBRARY,
// then the one this machine was last pointed at. Null when there is none.
export function findLibrary(named) {
  if (named) return path.resolve(named);
  if (process.env.TASTE_LIBRARY) return path.resolve(process.env.TASTE_LIBRARY);
  try {
    const pointed = readFileSync(pointerPath(), 'utf8').trim();
    return pointed ? path.resolve(pointed) : null;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export function requireLibrary(named) {
  const library = findLibrary(named);
  if (library) return library;
  console.error([
    'No taste library to use. Either:',
    '  node scripts/library.mjs init <folder>   start an empty one',
    '  node scripts/library.mjs use <folder>    use one that exists',
    '  or pass --library <folder>',
  ].join('\n'));
  process.exit(2);
}

const PROFILE_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
let namedProfile = null;

// Use this profile for the rest of the run, as --profile names it.
export function useProfile(name) {
  if (name && !PROFILE_PATTERN.test(name)) throw new Error(`The profile "${name}" must be lowercase words joined by hyphens.`);
  namedProfile = name || null;
}

export function profilesDir(library) {
  return path.join(library, 'profiles');
}

// The file in the library that names the profile training works in.
export function currentProfilePath(library) {
  return path.join(profilesDir(library), 'current');
}

// The profile to use: the one named on the command line, then TASTE_PROFILE,
// then the one the library says is current.
export function profileName(library) {
  if (namedProfile) return namedProfile;
  if (process.env.TASTE_PROFILE) return process.env.TASTE_PROFILE;
  try {
    const current = readFileSync(currentProfilePath(library), 'utf8').trim();
    if (current) return current;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  throw new Error(`${library} names no current profile. Run: node scripts/library.mjs profile use <name>, or pass --profile <name>.`);
}

export function profileDir(library) {
  return path.join(profilesDir(library), profileName(library));
}

export function roundsDir(library) {
  return path.join(profileDir(library), 'rounds');
}

// One file per topic, holding what is true everywhere down to what is true
// only in one medium, platform or context.
export function playgroundDir(library) {
  return path.join(profileDir(library), 'playground');
}

// What the user said about the playground itself, one JSON object a line.
export function playgroundFeedbackPath(library) {
  return path.join(playgroundDir(library), 'feedback.jsonl');
}

const FEEDBACK_KINDS = ['score', 'feedback'];

export async function savePlaygroundFeedback(library, feedback) {
  if (!FEEDBACK_KINDS.includes(feedback?.kind)) throw Object.assign(new Error(`kind must be one of ${FEEDBACK_KINDS.join(', ')}`), { status: 400 });
  const text = typeof feedback.text === 'string' ? feedback.text.trim().slice(0, 4000) : '';
  if (feedback.kind === 'feedback' && !text) throw Object.assign(new Error('Say what you think'), { status: 400 });
  const score = Number(feedback.score);
  if (feedback.kind === 'score' && !(Number.isInteger(score) && score >= 1 && score <= 10)) throw Object.assign(new Error('score must be a whole number from 1 to 10'), { status: 400 });
  const target = feedback.target ?? {};
  const entry = {
    at: new Date().toISOString(),
    page: String(feedback.page ?? '').slice(0, 80),
    kind: feedback.kind,
    ...(feedback.kind === 'score' ? { score } : {}),
    text,
    target: {
      name: String(target.name ?? '').slice(0, 200),
      path: String(target.path ?? '').slice(0, 400),
      html: String(target.html ?? '').slice(0, 400),
      rect: Array.isArray(target.rect) ? target.rect.slice(0, 4).map(Number) : [],
    },
    viewport: Array.isArray(feedback.viewport) ? feedback.viewport.slice(0, 2).map(Number) : [],
    scheme: feedback.scheme === 'dark' ? 'dark' : 'light',
    handled: false,
  };
  await fs.mkdir(playgroundDir(library), { recursive: true });
  await fs.appendFile(playgroundFeedbackPath(library), `${JSON.stringify(entry)}\n`);
  return entry;
}

export async function listPlaygroundFeedback(library) {
  const text = await fs.readFile(playgroundFeedbackPath(library), 'utf8').catch(() => '');
  return text.split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

export function preferencePath(library, topic) {
  return path.join(profileDir(library), 'preferences', `${topic}.md`);
}

// The ideas: why the user likes what they like. They hold in every profile.
export function whyPath(library) {
  return path.join(library, 'ideas', 'why.md');
}

// What one profile settled on: its components, values, icons and distances.
export function specificsPath(library) {
  return path.join(profileDir(library), 'specifics.md');
}

export function notesDir(library) {
  return path.join(profileDir(library), 'notes');
}

export function validateRound(round, folderName) {
  const errors = [];
  if (!round || typeof round !== 'object') return ['round.json is not an object'];
  if (round.id !== folderName) errors.push(`id "${round.id}" does not match folder "${folderName}"`);
  if (!ID_PATTERN.test(round.id ?? '')) errors.push('id must be lowercase words joined by hyphens');
  if (!MEDIA.includes(round.medium)) errors.push(`medium must be one of ${MEDIA.join(', ')}`);
  if (!PLATFORMS.includes(round.platform)) errors.push(`platform must be one of ${PLATFORMS.join(', ')}`);
  if (!Array.isArray(round.topics) || round.topics.length === 0) {
    errors.push('topics must list at least one topic');
  } else {
    for (const topic of round.topics) {
      if (!TOPIC_PATTERN.test(topic)) errors.push(`topic "${topic}" must look like components/toggle`);
    }
  }
  if (!ID_PATTERN.test(round.context ?? '')) {
    errors.push('context must name the setting in lowercase words joined by hyphens, such as settings-list');
  }
  if (typeof round.question !== 'string' || !round.question.trim()) errors.push('question is required');
  if (round.isolates !== undefined && !ID_PATTERN.test(round.isolates ?? '')) {
    errors.push('isolates must name the one idea the round isolates, in lowercase words joined by hyphens');
  }
  if (round.ideas !== undefined && !(Array.isArray(round.ideas) && round.ideas.every((idea) => ID_PATTERN.test(idea ?? '')))) {
    errors.push('ideas must list the ideas the options were built from, each in lowercase words joined by hyphens');
  }
  if (round.viewport !== undefined) {
    const { width, height } = round.viewport ?? {};
    if (!(width > 0 && height > 0)) errors.push('viewport needs positive width and height');
  }
  if (round.timelineMs !== undefined && !(Number.isFinite(round.timelineMs) && round.timelineMs > 0)) {
    errors.push('timelineMs must be a positive number of milliseconds');
  }
  if (!Array.isArray(round.options) || round.options.length < 1 || round.options.length > 8) {
    errors.push('options must hold 1 to 8 options');
  } else {
    const seen = new Set();
    for (const option of round.options) {
      if (!OPTION_ID_PATTERN.test(option.id ?? '')) errors.push(`option id "${option.id}" must be one letter`);
      if (seen.has(option.id)) errors.push(`option id "${option.id}" is repeated`);
      seen.add(option.id);
      if (typeof option.file !== 'string' || option.file.includes('/') || !option.file.endsWith('.html')) {
        errors.push(`option "${option.id}" needs an .html file in the round folder`);
      }
    }
  }
  if (round.stacked !== undefined && !(Number.isInteger(round.stacked) && round.stacked >= 2 && round.stacked <= 4)) errors.push('stacked must be a whole number from 2 to 4');
  if (round.tester !== undefined) {
    const { file, viewport } = round.tester ?? {};
    if (typeof file !== 'string' || file.includes('/') || !file.endsWith('.html')) errors.push('tester needs an .html file in the round folder');
    if (!(viewport?.width > 0 && viewport?.height > 0)) errors.push('tester needs a viewport with positive width and height');
  }
  if (round.testing !== undefined && (typeof round.testing !== 'string' || !round.testing.trim())) errors.push('testing must say in a sentence what the round is finding out');
  if (round.subject !== undefined && (typeof round.subject !== 'string' || !round.subject.trim())) errors.push('subject must be a few words');
  if (round.priority !== undefined && !Number.isFinite(round.priority)) errors.push('priority must be a number');
  const current = (Array.isArray(round.options) ? round.options : []).filter((option) => option.current);
  if (round.improves !== undefined) {
    const { app, part } = round.improves ?? {};
    if (typeof app !== 'string' || !app.trim() || typeof part !== 'string' || !part.trim()) {
      errors.push('improves names the app and the part');
    }
    if (current.length > 1) errors.push('only one option can be the current one');
  } else if (current.length) {
    errors.push('an option is marked current, so the round needs improves');
  }
  if (round.answer != null) errors.push(...validateAnswer(round, round.answer));
  return errors;
}

export function validateAnswer(round, answer) {
  const errors = [];
  const optionIds = (round.options ?? []).map((option) => option.id);
  if (!VERDICTS.includes(answer?.verdict)) errors.push(`verdict must be one of ${VERDICTS.join(', ')}`);
  const chosen = answer?.chosen ?? [];
  if (!Array.isArray(chosen)) errors.push('chosen is a list of option ids');
  else {
    if (answer?.verdict === 'chosen' && chosen.length === 0) errors.push('a chosen verdict names at least one option');
    if (answer?.verdict !== 'chosen' && chosen.length > 0) errors.push('only a chosen verdict names options');
    if (new Set(chosen).size !== chosen.length) errors.push('chosen lists each option once');
    for (const id of chosen) if (!optionIds.includes(id)) errors.push(`chosen names unknown option "${id}"`);
  }
  const order = answer?.shownOrder ?? [];
  if (order.length !== optionIds.length || !optionIds.every((id) => order.includes(id))) {
    errors.push('shownOrder lists every option once');
  }
  for (const [id, score] of Object.entries(answer?.scores ?? {})) {
    if (!optionIds.includes(id)) errors.push(`score names unknown option "${id}"`);
    if (!Number.isInteger(score) || score < 1 || score > 10) errors.push(`score for "${id}" must be a whole number from 1 to 10`);
  }
  for (const [key, strokes] of Object.entries(answer?.feedback?.sketches ?? {})) {
    if (key !== 'overall' && !optionIds.includes(key)) errors.push(`sketch names unknown option "${key}"`);
    // Sent as strokes; stored as the name of the drawing made from them.
    const stored = typeof strokes === 'string' && strokes === `sketch-${key}.svg`;
    if (!stored && !validStrokes(strokes)) errors.push(`sketch for "${key}" is not a list of strokes`);
  }
  const optionFeedback = answer?.feedback?.options ?? {};
  for (const id of Object.keys(optionFeedback)) {
    if (!optionIds.includes(id)) errors.push(`feedback names unknown option "${id}"`);
  }
  return errors;
}

const COLOR = /^#[0-9a-f]{6}$/i;

function validStrokes(strokes) {
  return Array.isArray(strokes) && strokes.length > 0 && strokes.length <= 2000 && strokes.every((stroke) =>
    COLOR.test(stroke?.color ?? '')
    && Number.isFinite(stroke.width) && stroke.width > 0 && stroke.width < 200
    && Array.isArray(stroke.points) && stroke.points.length > 0 && stroke.points.length <= 20000
    && stroke.points.every((point) => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)));
}

function sketchSvg(strokes, { width, height }) {
  const marks = strokes.map(({ color, width: weight, points }) => (points.length === 1
    ? `<circle cx="${points[0][0]}" cy="${points[0][1]}" r="${weight / 2}" fill="${color}"/>`
    : `<polyline points="${points.map((point) => point.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round"/>`));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n${marks.join('\n')}\n</svg>\n`;
}

// An option with its sketch laid over it, to open and see both together.
function sketchedOption(html, svg) {
  const overlay = `<div style="position:fixed;inset:0;pointer-events:none;z-index:2147483647">${svg}</div>`;
  return html.includes('</body>') ? html.replace('</body>', `${overlay}</body>`) : html + overlay;
}

// Answers once named a single chosen option, or null, rather than a list.
function chosenList(chosen) {
  if (chosen == null) return [];
  return typeof chosen === 'string' ? [chosen] : chosen;
}

async function readRound(library, folderName) {
  const file = path.join(roundsDir(library), folderName, 'round.json');
  const round = JSON.parse(await fs.readFile(file, 'utf8'));
  round.medium ??= DEFAULT_MEDIUM;
  if (round.answer) round.answer.chosen = chosenList(round.answer.chosen);
  const errors = validateRound(round, folderName);
  if (errors.length) throw new Error(`Round ${folderName} is invalid: ${errors.join('; ')}`);
  return round;
}

export async function listRounds(library) {
  let entries;
  try {
    entries = await fs.readdir(roundsDir(library), { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  return Promise.all(folders.map((name) => readRound(library, name)));
}

export function isPending(round) {
  return round.answer == null;
}

// The rounds still to answer, in the order to show them: a round the user
// went back to first (the one reopened last leading), then a higher
// priority, then by id.
export function pendingQueue(rounds) {
  return rounds.filter(isPending).sort(
    (a, b) =>
      (b.reopenedAt ?? '').localeCompare(a.reopenedAt ?? '') || (b.priority ?? 0) - (a.priority ?? 0) || a.id.localeCompare(b.id),
  );
}

// The order the user walks through with the previous and next buttons: the
// rounds they have answered that the agent has not yet processed, in the
// order they first answered them, then the ones still waiting. Once an
// answer is processed its round is gone from the page.
function firstAnsweredAt(round) {
  return round.earlier?.[0]?.answeredAt ?? round.answer?.answeredAt ?? '';
}

// Marks answered rounds as processed: recorded and acted on. With no ids,
// every answered round. Returns the ids it marked.
export async function markProcessed(library, ids = []) {
  const marked = [];
  for (const round of await listRounds(library)) {
    if (isPending(round) || round.processed || (ids.length && !ids.includes(round.id))) continue;
    const file = path.join(roundsDir(library), round.id, 'round.json');
    await fs.writeFile(file, `${JSON.stringify({ ...round, processed: true }, null, 2)}\n`);
    marked.push(round.id);
  }
  return marked;
}

export function visitOrder(rounds) {
  const answered = rounds.filter((round) => !isPending(round) && !round.processed).sort((a, b) => firstAnsweredAt(a).localeCompare(firstAnsweredAt(b)) || a.id.localeCompare(b.id));
  return [...answered, ...pendingQueue(rounds)];
}

// The strokes of the sketches in a round's last answer, so a revisit can
// show them again.
export async function loadSketchStrokes(library, round) {
  const answer = round.answer;
  const strokes = {};
  for (const key of Object.keys(answer?.feedback?.sketches ?? {})) {
    const text = await fs.readFile(path.join(roundsDir(library), round.id, `sketch-${key}.json`), 'utf8').catch(() => null);
    if (text) strokes[key] = JSON.parse(text);
  }
  return strokes;
}

export function viewportOf(round) {
  return round.viewport ?? DEFAULT_VIEWPORTS[round.platform];
}

export async function loadRoundWithHtml(library, round) {
  const folder = path.join(roundsDir(library), round.id);
  const options = await Promise.all(
    round.options.map(async (option) => ({
      ...option,
      html: await fs.readFile(path.join(folder, option.file), 'utf8'),
    })),
  );
  const tester = round.tester && { ...round.tester, html: await fs.readFile(path.join(folder, round.tester.file), 'utf8') };
  return { ...round, viewport: viewportOf(round), options, ...(tester ? { tester } : {}) };
}

export async function saveAnswer(library, id, answer) {
  const rounds = await listRounds(library);
  const round = rounds.find((candidate) => candidate.id === id);
  if (!round) throw Object.assign(new Error(`No round "${id}"`), { status: 404 });
  const clean = {
    answeredAt: new Date().toISOString(),
    verdict: answer?.verdict,
    chosen: answer?.verdict === 'chosen' ? chosenList(answer.chosen) : [],
    shownOrder: answer?.shownOrder,
    scores: Object.fromEntries(Object.entries(answer?.scores ?? {}).filter(([, score]) => score != null)),
    feedback: {
      overall: trimText(answer?.feedback?.overall),
      options: Object.fromEntries(
        Object.entries(answer?.feedback?.options ?? {})
          .map(([key, value]) => [key, trimText(value)])
          .filter(([, value]) => value),
      ),
    },
  };
  const sketches = answer?.feedback?.sketches ?? {};
  const errors = validateAnswer(round, { ...clean, feedback: { ...clean.feedback, sketches } });
  if (errors.length) throw Object.assign(new Error(errors.join('; ')), { status: 400 });
  const folder = path.join(roundsDir(library), id);
  const viewport = viewportOf(round);
  if (Object.keys(sketches).length) clean.feedback.sketches = {};
  const moments = Object.entries(answer?.feedback?.sketchAt ?? {})
    .filter(([key, at]) => sketches[key] && key !== 'overall' && Number.isInteger(at) && at >= 0);
  if (moments.length) clean.feedback.sketchAt = Object.fromEntries(moments);
  for (const [key, strokes] of Object.entries(sketches)) {
    const svg = sketchSvg(strokes, viewport);
    await fs.writeFile(path.join(folder, `sketch-${key}.svg`), svg);
    await fs.writeFile(path.join(folder, `sketch-${key}.json`), JSON.stringify(strokes));
    clean.feedback.sketches[key] = `sketch-${key}.svg`;
    if (key === 'overall') continue;
    const option = round.options.find((candidate) => candidate.id === key);
    const html = await fs.readFile(path.join(folder, option.file), 'utf8');
    await fs.writeFile(path.join(folder, `sketch-${key}.html`), sketchedOption(html, svg));
  }
  const file = path.join(folder, 'round.json');
  const temporary = `${file}.${process.pid}.tmp`;
  // Answering a round again keeps the answer it replaces, unless nothing
  // but the time differs.
  const same = (a, b) => JSON.stringify({ ...a, answeredAt: 0 }) === JSON.stringify({ ...b, answeredAt: 0 });
  if (round.answer && same(round.answer, clean)) return round.answer;
  const earlier = round.answer ? { earlier: [...(round.earlier ?? []), round.answer] } : {};
  // A new answer has not been processed yet.
  const { processed, ...rest } = round;
  await fs.writeFile(temporary, `${JSON.stringify({ ...rest, ...earlier, answer: clean }, null, 2)}\n`);
  await fs.rename(temporary, file);
  return clean;
}

function trimText(value) {
  return typeof value === 'string' ? value.trim() : '';
}
