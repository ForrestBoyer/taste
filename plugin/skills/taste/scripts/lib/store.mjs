// Reads and writes a taste library. A library holds one person's taste by
// area: areas.json maps the areas and which wider areas each is within, and
// areas/<area>/ holds one area's taste in two layers: ideas.md, the reasons
// that hold whatever is made, and profiles/<name>/, one set of concrete
// choices built from those ideas (its rounds, notes, preferences,
// playground and components). A round is one folder under a profile's rounds/, holding
// round.json and one HTML file per option, and is pending until round.json
// carries an answer. The library lives apart from this skill, which holds
// only the method.

import { AsyncLocalStorage } from 'node:async_hooks';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const referencesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../references');

// How each kind of thing is trained: the scopes its rounds record, the kinds
// of topic it has and the size its options show at. The prose for each is in
// references/guides/<name>.md.
export const GUIDES = JSON.parse(readFileSync(path.join(referencesDir, 'guides.json'), 'utf8'));
// An area that names no guide, and is within none that does, follows only
// the general method: any kind of topic, and no fixed scopes.
export const NO_GUIDE = {};
// A round asks the user to choose among options, or, as a rating round, to
// score one thing.
export const VERDICTS = ['chosen', 'none', 'skipped', 'rated', 'unknown'];
const RATING_VERDICTS = ['rated', 'unknown', 'skipped'];
export const isRating = (round) => round?.kind === 'rating';
// The widest area: what holds whatever the thing is.
export const WIDEST_AREA = 'everything';

const TOPIC_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/;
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

const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// What is named: the instance, area and profile to work in. A command names
// them once for its whole run. The site serves every instance at once, so
// it names them again for each request.
const forRun = { instance: null, area: null, profile: null };
const forRequest = new AsyncLocalStorage();
const named = () => forRequest.getStore() ?? forRun;

// Does the work with its own instance, area and profile named, whatever is
// named outside it.
export function withNamed({ instance, area, profile }, work) {
  return forRequest.run({ instance: instance ?? null, area: area ?? null, profile: profile ?? null }, work);
}

// The root of the Git repository a library is in, or null when it is in
// none.
const repositories = new Map();
export function repositoryOf(library) {
  if (!repositories.has(library)) {
    let root = null;
    try {
      root = path.resolve(execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: library, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim());
    } catch {
      // Not in a Git repository, or not there at all.
    }
    repositories.set(library, root);
  }
  return repositories.get(library);
}

// An instance is one piece of training: its own tab on the training site,
// and its own rounds. Its record says which area and profile it trains in.
// The records are kept in tabs/ at the root of the library's repository:
// beside the library and not in it, since a tab is not taste, but pushed
// with it, so every machine with a clone of the library has the same tabs.
// tabs/<name>/tab.json is the record, and tabs/<name>/work/ the record of
// the existing work the tab improves, when it improves some. A library in
// no repository keeps tabs/ in its own folder.
export function tabsDir(library) {
  return path.join(repositoryOf(library) ?? library, 'tabs');
}

export function tabDir(library, name) {
  return path.join(tabsDir(library), name);
}

export function tabWorkDir(library, name) {
  return path.join(tabDir(library, name), 'work');
}

// The libraries other than the one this machine is pointed at that a tab
// was opened in here, one a line, so their tabs show too.
export function otherLibrariesPath() {
  return path.join(path.dirname(pointerPath()), 'libraries');
}

export function knownLibraries() {
  let others = [];
  try {
    others = readFileSync(otherLibrariesPath(), 'utf8').split('\n').map((line) => line.trim()).filter(Boolean);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  return [...new Set([findLibrary(), ...others].filter(Boolean).map((library) => path.resolve(library)))];
}

// A tab's record as the scripts use it: with its library, and the folder of
// its work as a full path. The file keeps a folder inside the repository
// relative to the tab, so the record holds on every machine.
function readTab(library, name) {
  let text;
  try {
    text = readFileSync(path.join(tabDir(library, name), 'tab.json'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  const record = JSON.parse(text);
  return { ...record, name, library, ...(record.work ? { work: path.resolve(tabDir(library, name), record.work) } : {}) };
}

export function readInstance(name) {
  for (const library of knownLibraries()) {
    const record = readTab(library, name);
    if (record) return record;
  }
  return null;
}

// Writes a tab's record and returns its folder.
export async function writeInstance({ library, name, work, ...rest }) {
  const folder = tabDir(library, name);
  const fromRoot = work && path.relative(repositoryOf(library) ?? library, work);
  const inside = fromRoot !== undefined && !fromRoot.startsWith('..') && !path.isAbsolute(fromRoot);
  const kept = work ? { work: inside ? path.relative(folder, work).split(path.sep).join('/') || '.' : work } : {};
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, 'tab.json'), `${JSON.stringify({ name, ...rest, ...kept }, null, 2)}\n`);
  if (!knownLibraries().includes(path.resolve(library))) {
    await fs.mkdir(path.dirname(otherLibrariesPath()), { recursive: true });
    await fs.appendFile(otherLibrariesPath(), `${path.resolve(library)}\n`);
  }
  return folder;
}

// Removes a tab's folder, with the record of any work kept in it, and
// returns the record it had, or null when no tab has the name.
export async function removeInstance(name) {
  const record = readInstance(name);
  if (record) await fs.rm(tabDir(record.library, name), { recursive: true, force: true });
  return record;
}

// Every open instance, in the order they were opened, so a tab keeps its
// place as others come and go.
export async function listInstances() {
  const records = [];
  for (const library of knownLibraries()) {
    const entries = await fs.readdir(tabsDir(library), { withFileTypes: true }).catch(() => []);
    for (const entry of entries) if (entry.isDirectory()) records.push(readTab(library, entry.name));
  }
  return records.filter(Boolean)
    .sort((a, b) => (a.openedAt ?? '').localeCompare(b.openedAt ?? '') || a.name.localeCompare(b.name));
}

// Use this instance for the rest of the run, as --instance names it.
export function useInstance(name) {
  if (name && !NAME_PATTERN.test(name)) throw new Error(`The instance "${name}" must be lowercase words joined by hyphens.`);
  named().instance = name || null;
}

export function instanceName() {
  return named().instance;
}

// Whether a round or a piece of playground feedback belongs to the
// instance that is named.
export function isOwn(item) {
  return (item.instance ?? null) === named().instance;
}

// Takes the instance, area, profile and library a command names, and
// returns the library. What the command leaves out comes from the
// instance's record: where its tab is open.
export function useNamed(args) {
  useInstance(args.instance);
  const opened = args.instance ? readInstance(args.instance) : null;
  useArea(args.area ?? opened?.area);
  useProfile(args.profile ?? opened?.profile);
  return requireLibrary(args.library ?? opened?.library);
}

// The same for a command that acts on one instance's rounds, which must
// name an instance whose tab is open.
export function useOwn(args) {
  if (!args.instance) {
    console.error('Name your instance: --instance <name>. Open its tab first with: node scripts/site.mjs open <name> --area <id>');
    process.exit(2);
  }
  if (!readInstance(args.instance)) {
    console.error(`No instance "${args.instance}" is open. Open its tab with: node scripts/site.mjs open ${args.instance} --area <id>`);
    process.exit(2);
  }
  return useNamed(args);
}

// The map of areas: what each covers, the wider areas it is within and the
// guide it is trained with.
export function areasPath(library) {
  return path.join(library, 'areas.json');
}

export function areasDir(library) {
  return path.join(library, 'areas');
}

export function validateAreas(areas) {
  const errors = [];
  if (!Array.isArray(areas)) return ['areas.json must hold a list named areas'];
  const ids = new Set();
  for (const area of areas) {
    if (!NAME_PATTERN.test(area?.id ?? '')) errors.push(`area id "${area?.id}" must be lowercase words joined by hyphens`);
    if (ids.has(area?.id)) errors.push(`area "${area.id}" is listed twice`);
    ids.add(area?.id);
    if (typeof area?.about !== 'string' || !area.about.trim()) errors.push(`area "${area?.id}" needs an about line saying what it covers`);
    if (area?.guide !== undefined && !GUIDES[area.guide]) errors.push(`area "${area.id}" names the guide "${area.guide}"; there ${Object.keys(GUIDES).length === 1 ? 'is' : 'are'}: ${Object.keys(GUIDES).join(', ')}`);
  }
  if (!ids.has(WIDEST_AREA)) errors.push(`the map needs the area "${WIDEST_AREA}", which every other area is within`);
  for (const area of areas) {
    const within = area?.within ?? [];
    if (!Array.isArray(within)) errors.push(`within of "${area.id}" is a list of area ids`);
    else {
      if (area.id === WIDEST_AREA && within.length) errors.push(`"${WIDEST_AREA}" is within nothing`);
      if (area.id !== WIDEST_AREA && !within.length) errors.push(`area "${area.id}" must be within at least one area; "${WIDEST_AREA}" if no other`);
      for (const wider of within) if (!ids.has(wider)) errors.push(`area "${area.id}" is within "${wider}", which is not in the map`);
    }
  }
  if (!errors.length) {
    const byId = new Map(areas.map((area) => [area.id, area]));
    const loops = (id, seen) => seen.has(id) || (byId.get(id).within ?? []).some((wider) => loops(wider, new Set([...seen, id])));
    for (const area of areas) if (loops(area.id, new Set())) errors.push(`area "${area.id}" is within itself`);
  }
  return [...new Set(errors)];
}

export function readAreas(library) {
  let text;
  try {
    text = readFileSync(areasPath(library), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`${library} has no areas.json, so it is not a taste library this skill can read.`);
    throw error;
  }
  const { areas } = JSON.parse(text);
  const errors = validateAreas(areas);
  if (errors.length) throw new Error(`${areasPath(library)} is invalid: ${errors.join('; ')}`);
  return areas;
}

// Use this area for the rest of the run, as --area names it.
export function useArea(name) {
  if (name && !NAME_PATTERN.test(name)) throw new Error(`The area "${name}" must be lowercase words joined by hyphens.`);
  named().area = name || null;
}

// The file in the library that names the area training works in.
export function currentAreaPath(library) {
  return path.join(areasDir(library), 'current');
}

// The area to use: the one named on the command line, then TASTE_AREA, then
// the one the library says is current.
export function areaName(library) {
  if (named().area) return named().area;
  if (process.env.TASTE_AREA) return process.env.TASTE_AREA;
  try {
    const current = readFileSync(currentAreaPath(library), 'utf8').trim();
    if (current) return current;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  throw new Error(`${library} names no current area. Run: node scripts/library.mjs area use <id>, or pass --area <id>.`);
}

// An area and every area it is within, nearest first: the area, the areas
// it is directly within, the ones those are within, and so to the widest.
// What holds in any of them holds in the area.
export function areaChain(library, id = areaName(library)) {
  const areas = new Map(readAreas(library).map((area) => [area.id, area]));
  if (!areas.has(id)) throw new Error(`No area "${id}" in ${areasPath(library)}. Run: node scripts/library.mjs area list`);
  const chain = [];
  let ring = [id];
  while (ring.length) {
    const next = [];
    for (const each of ring) {
      if (chain.includes(each)) continue;
      chain.push(each);
      next.push(...(areas.get(each).within ?? []));
    }
    ring = next;
  }
  // The widest area closes every chain, however many ways lead to it.
  return [...chain.filter((each) => each !== WIDEST_AREA), ...(chain.includes(WIDEST_AREA) ? [WIDEST_AREA] : [])];
}

// The guide an area is trained with: its own, or the nearest one named by
// an area it is within.
export function guideName(library, id = areaName(library)) {
  const areas = new Map(readAreas(library).map((area) => [area.id, area]));
  return areaChain(library, id).map((each) => areas.get(each).guide).find(Boolean) ?? null;
}

export function guideOf(library, id = areaName(library)) {
  return GUIDES[guideName(library, id)] ?? NO_GUIDE;
}

export function areaDir(library, id = areaName(library)) {
  return path.join(areasDir(library), id);
}

// Use this profile for the rest of the run, as --profile names it.
export function useProfile(name) {
  if (name && !NAME_PATTERN.test(name)) throw new Error(`The profile "${name}" must be lowercase words joined by hyphens.`);
  named().profile = name || null;
}

export function profilesDir(library) {
  return path.join(areaDir(library), 'profiles');
}

// The file in an area that names the profile training works in.
export function currentProfilePath(library) {
  return path.join(profilesDir(library), 'current');
}

// The profile to use: the one named on the command line, then TASTE_PROFILE,
// then the one the area says is current.
export function profileName(library) {
  if (named().profile) return named().profile;
  if (process.env.TASTE_PROFILE) return process.env.TASTE_PROFILE;
  try {
    const current = readFileSync(currentProfilePath(library), 'utf8').trim();
    if (current) return current;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  throw new Error(`The area "${areaName(library)}" of ${library} names no current profile. Run: node scripts/library.mjs profile use <name>, or pass --profile <name>.`);
}

export function profileDir(library) {
  return path.join(profilesDir(library), profileName(library));
}

export function roundsDir(library) {
  return path.join(profileDir(library), 'rounds');
}

export function playgroundDir(library) {
  return path.join(profileDir(library), 'playground');
}

// The component library: one page for each component a profile has worked
// on. The format is in references/playground.md.
export function componentsDir(library) {
  return path.join(profileDir(library), 'components');
}

export const VOLUMES = ['low', 'medium', 'high'];
export const DEVICES = ['desktop', 'mobile'];

const metaOf = (html, name) => html.match(new RegExp(`<meta\\s+name="${name}"\\s+content="([^"]*)"`, 'i'))?.[1].trim() ?? '';
const unescaped = (text) => text.replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[name]);

// What a component page, or a page of the playground, says of itself.
export function declaredIn(html, id) {
  const devices = metaOf(html, 'devices').split(/\s+/).filter((device) => DEVICES.includes(device));
  return {
    id,
    name: unescaped(html.match(/<title>([^<]*)<\/title>/i)?.[1].trim() || id),
    group: unescaped(metaOf(html, 'group')) || 'Other',
    devices: devices.length ? DEVICES.filter((device) => devices.includes(device)) : [...DEVICES],
    volumes: VOLUMES.every((volume) => metaOf(html, 'volumes').split(/\s+/).includes(volume)),
  };
}

// Every component of the profile: the groups in the order groups.json
// gives, then the rest by name, with each group's components by name.
export async function listComponents(library) {
  const files = (await fs.readdir(componentsDir(library)).catch(() => [])).filter((file) => /^[a-z0-9-]+\.html$/.test(file));
  const components = await Promise.all(files.map(async (file) => declaredIn(await fs.readFile(path.join(componentsDir(library), file), 'utf8'), file.slice(0, -'.html'.length))));
  const text = await fs.readFile(path.join(componentsDir(library), 'groups.json'), 'utf8').catch(() => '[]');
  let order = [];
  try {
    order = JSON.parse(text);
  } catch {
    // Half written, or wrong: the groups go by name until it is right.
  }
  if (!Array.isArray(order)) order = [];
  const place = (group) => (order.includes(group) ? order.indexOf(group) : order.length);
  return components.sort((a, b) => place(a.group) - place(b.group) || a.group.localeCompare(b.group) || a.name.localeCompare(b.name, undefined, { numeric: true }));
}

// What the user said about the playground and the component library, one
// JSON object a line.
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
    ...(/^[a-z0-9-]+$/.test(feedback.component ?? '') ? { component: feedback.component } : {}),
    ...(DEVICES.includes(feedback.device) ? { device: feedback.device } : {}),
    ...(VOLUMES.includes(feedback.volume) ? { volume: feedback.volume } : {}),
    ...(named().instance ? { instance: named().instance } : {}),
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

// One file per topic, holding what is true everywhere in the area down to
// what is true only in one of its scopes.
export function preferencePath(library, topic) {
  return path.join(profileDir(library), 'preferences', `${topic}.md`);
}

// An area's ideas: why the user likes what they like there. They hold in
// every profile of the area, and in every area within it.
export function ideasPath(library, id = areaName(library)) {
  return path.join(areaDir(library, id), 'ideas.md');
}

// When an area's ideas were last consolidated: the `consolidated` line at
// the top of its ideas file, or null when they never were.
export function consolidatedAt(ideasText) {
  const block = ideasText?.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  return block.match(/^consolidated:\s*(\S+)\s*$/m)?.[1] ?? null;
}

// The text of an ideas file, saying it was consolidated at this moment.
export function stampConsolidated(ideasText, at) {
  const line = `consolidated: ${at}`;
  if (!/^---\n[\s\S]*?\n---/.test(ideasText)) return `---\n${line}\n---\n\n${ideasText}`;
  if (consolidatedAt(ideasText)) return ideasText.replace(/^consolidated:.*$/m, line);
  return ideasText.replace(/^---\n/, `---\n${line}\n`);
}

async function namesIn(folder, keep) {
  const entries = await fs.readdir(folder, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  return entries.filter(keep).map((entry) => entry.name).sort();
}

// What an area has gained since its ideas were last consolidated, in every
// profile: the rounds answered after that moment and the notes dated after
// that day. An area never consolidated counts all it has. A note written
// later on the day of a consolidation is not counted, since a note carries
// only its date.
export async function sinceConsolidated(library, id) {
  const ideas = await fs.readFile(ideasPath(library, id), 'utf8').catch(() => null);
  const consolidated = consolidatedAt(ideas);
  const profiles = path.join(areaDir(library, id), 'profiles');
  let rounds = 0;
  let notes = 0;
  for (const profile of await namesIn(profiles, (entry) => entry.isDirectory())) {
    const roundsFolder = path.join(profiles, profile, 'rounds');
    for (const round of await namesIn(roundsFolder, (entry) => entry.isDirectory())) {
      const text = await fs.readFile(path.join(roundsFolder, round, 'round.json'), 'utf8').catch(() => null);
      const answeredAt = text ? JSON.parse(text).answer?.answeredAt : null;
      if (answeredAt && (!consolidated || answeredAt > consolidated)) rounds += 1;
    }
    const notesFolder = path.join(profiles, profile, 'notes');
    for (const note of await namesIn(notesFolder, (entry) => entry.name.endsWith('.md'))) {
      const date = (await fs.readFile(path.join(notesFolder, note), 'utf8')).match(/^date:\s*(\S+)/m)?.[1];
      if (!consolidated || (date && date > consolidated.slice(0, 10))) notes += 1;
    }
  }
  return { consolidated, rounds, notes };
}

// Where the library keeps the report of what it has learned.
export function reportDir(library) {
  return path.join(library, 'report');
}

// The area's own map of the ground to cover, when it keeps one.
export function areaTopicsPath(library, id = areaName(library)) {
  return path.join(areaDir(library, id), 'topics.json');
}

// The map of topics an area is trained through: its own, or else its
// guide's. Null when there is neither.
export async function topicMap(library, id = areaName(library)) {
  const own = await fs.readFile(areaTopicsPath(library, id), 'utf8').catch(() => null);
  if (own) return JSON.parse(own);
  const shared = guideOf(library, id).topics;
  return shared ? JSON.parse(await fs.readFile(path.join(referencesDir, shared), 'utf8')) : null;
}

// What one profile settled on: the concrete choices and their values.
export function specificsPath(library) {
  return path.join(profileDir(library), 'specifics.md');
}

export function notesDir(library) {
  return path.join(profileDir(library), 'notes');
}

// A round is checked against its area's guide, which says which scopes it
// records and which kinds of topic it has.
export function validateRound(round, folderName, guide = NO_GUIDE) {
  const errors = [];
  if (!round || typeof round !== 'object') return ['round.json is not an object'];
  if (round.id !== folderName) errors.push(`id "${round.id}" does not match folder "${folderName}"`);
  if (!ID_PATTERN.test(round.id ?? '')) errors.push('id must be lowercase words joined by hyphens');
  if (round.instance !== undefined && !NAME_PATTERN.test(round.instance)) errors.push('instance must be lowercase words joined by hyphens');
  for (const [field, allowed] of [['medium', guide.media], ['platform', guide.platforms]]) {
    if (allowed && !allowed.includes(round[field])) errors.push(`${field} must be one of ${allowed.join(', ')}`);
    if (!allowed && round[field] !== undefined) errors.push(`${field} is not a scope of this area; leave it out`);
  }
  if (!Array.isArray(round.topics) || round.topics.length === 0) {
    errors.push('topics must list at least one topic');
  } else {
    for (const topic of round.topics) {
      if (!TOPIC_PATTERN.test(topic)) errors.push(`topic "${topic}" must look like <kind>/<name>, in lowercase words joined by hyphens`);
      else if (guide.topicKinds && !guide.topicKinds.includes(topic.split('/')[0])) errors.push(`topic "${topic}" must be one of the kinds ${guide.topicKinds.join(', ')}`);
    }
  }
  if (!ID_PATTERN.test(round.context ?? '')) {
    errors.push('context must name the setting in lowercase words joined by hyphens, such as settings-list');
  }
  if (typeof round.question !== 'string' || !round.question.trim()) errors.push('question is required');
  if (round.kind !== undefined && round.kind !== 'rating') errors.push('kind, when given, is rating');
  if (isRating(round) && round.options?.length !== 1) errors.push('a rating round shows one thing, so it has one option');
  if (round.isolates !== undefined && !ID_PATTERN.test(round.isolates ?? '')) {
    errors.push('isolates must name the one idea the round isolates, in lowercase words joined by hyphens');
  }
  if (round.ideas !== undefined && !(Array.isArray(round.ideas) && round.ideas.every((idea) => ID_PATTERN.test(idea ?? '')))) {
    errors.push('ideas must list the ideas the options were built from, each in lowercase words joined by hyphens');
  }
  if (round.viewport !== undefined) {
    const { width, height } = round.viewport ?? {};
    if (!(width > 0 && height > 0)) errors.push('viewport needs positive width and height');
  } else if (!guide.viewports && !guide.viewport) {
    errors.push('viewport is required: this area has no size its options show at by default');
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
  if (round.controls !== undefined) errors.push(...controlErrors(round.controls));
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

// A round's own toggles: each control has an id, an optional label, two to
// eight values (ids, or { id, label }) and an optional default among them.
function controlErrors(controls) {
  if (!Array.isArray(controls) || controls.length < 1 || controls.length > 6) return ['controls must list 1 to 6 controls'];
  const errors = [];
  const seen = new Set();
  for (const control of controls) {
    if (!ID_PATTERN.test(control?.id ?? '')) { errors.push('each control needs an id in lowercase words joined by hyphens'); continue; }
    if (seen.has(control.id)) errors.push(`control "${control.id}" is repeated`);
    seen.add(control.id);
    if (control.label !== undefined && (typeof control.label !== 'string' || !control.label.trim())) errors.push(`control "${control.id}" label must be a few words`);
    const values = Array.isArray(control.values) ? control.values.map((value) => (typeof value === 'string' ? value : value?.id)) : [];
    if (values.length < 2 || values.length > 8) errors.push(`control "${control.id}" needs 2 to 8 values`);
    if (!values.every((value) => ID_PATTERN.test(value ?? ''))) errors.push(`control "${control.id}" values must be lowercase words joined by hyphens`);
    if (new Set(values).size !== values.length) errors.push(`control "${control.id}" repeats a value`);
    if (control.default !== undefined && !values.includes(control.default)) errors.push(`control "${control.id}" default must be one of its values`);
  }
  return errors;
}

// The settings the user had each control at when they answered, kept only
// for the round's own controls and values.
function cleanControls(round, controls) {
  if (!round.controls?.length || !controls || typeof controls !== 'object') return undefined;
  const kept = {};
  for (const control of round.controls) {
    const values = control.values.map((value) => (typeof value === 'string' ? value : value.id));
    if (values.includes(controls[control.id])) kept[control.id] = controls[control.id];
  }
  return Object.keys(kept).length ? kept : undefined;
}

export function validateAnswer(round, answer) {
  const errors = [];
  const optionIds = (round.options ?? []).map((option) => option.id);
  if (!VERDICTS.includes(answer?.verdict)) errors.push(`verdict must be one of ${VERDICTS.join(', ')}`);
  else if (isRating(round) !== RATING_VERDICTS.includes(answer.verdict) && answer.verdict !== 'skipped') {
    errors.push(isRating(round) ? 'a rating round is answered rated, unknown or skipped' : 'only a rating round is answered rated or unknown');
  }
  if (answer?.verdict === 'rated' && answer.scores?.[optionIds[0]] == null) errors.push('a rated verdict gives the thing a score');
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
    const stored = typeof strokes === 'string' && new RegExp(`^sketch-${key}(-\\d+)?\\.svg$`).test(strokes);
    if (!stored && !validStrokes(strokes)) errors.push(`sketch for "${key}" is not a list of strokes`);
  }
  const view = answer?.feedback?.view;
  if (view !== undefined && !validView(view)) errors.push('view is a small object an option gave');
  const optionFeedback = answer?.feedback?.options ?? {};
  for (const id of Object.keys(optionFeedback)) {
    if (!optionIds.includes(id)) errors.push(`feedback names unknown option "${id}"`);
  }
  return errors;
}

const COLOR = /^#[0-9a-f]{6}$/i;

// The view a round's options shared when it was answered, as an option gave
// it; see "Option files" in references/rounds.md.
function validView(view) {
  return view !== null && typeof view === 'object' && !Array.isArray(view) && JSON.stringify(view).length <= 2000;
}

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

// An option with its sketch laid over it, to open and see both together,
// at the view it was drawn on.
function sketchedOption(html, svg, view) {
  const overlay = `<div style="position:fixed;inset:0;pointer-events:none;z-index:2147483647">${svg}</div>`;
  const drawn = html.includes('</body>') ? html.replace('</body>', `${overlay}</body>`) : html + overlay;
  if (!view) return drawn;
  const script = `<script>window.tasteView=${JSON.stringify(view).replaceAll('<', '\\u003c')};</script>`;
  const head = drawn.match(/<head[^>]*>/i);
  return head ? drawn.slice(0, head.index + head[0].length) + script + drawn.slice(head.index + head[0].length) : script + drawn;
}

// Answers once named a single chosen option, or null, rather than a list.
function chosenList(chosen) {
  if (chosen == null) return [];
  return typeof chosen === 'string' ? [chosen] : chosen;
}

// When a round was answered, which tells one answer to it from another. One
// written by hand may lack a time.
export const answerTime = (round) => round.answer.answeredAt ?? 'untimed';

// Which answer to a round was processed, kept in a file of its own beside
// round.json. The user may change the answer at the moment it is marked:
// apart, neither write can undo the other, and the mark holds only for the
// answer it names. Rounds marked before this say so in round.json.
const processedPath = (folder) => path.join(folder, 'processed.json');

async function processedTime(folder) {
  const text = await fs.readFile(processedPath(folder), 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  try {
    return JSON.parse(text)?.answeredAt ?? null;
  } catch {
    // Still being written, so not processed yet.
    return null;
  }
}

// A folder with no round.json yet is a round still being made: its options
// are written first. It is no round until the file is there, so the rounds
// around it go on working meanwhile.
async function readRound(library, folderName, guide) {
  const file = path.join(roundsDir(library), folderName, 'round.json');
  const text = await fs.readFile(file, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (text === null) return null;
  const round = JSON.parse(text);
  // Rounds learned before media existed were all of the guide's first one.
  if (guide.defaultMedium) round.medium ??= guide.defaultMedium;
  if (round.answer) round.answer.chosen = chosenList(round.answer.chosen);
  if (round.answer && await processedTime(path.dirname(file)) === answerTime(round)) round.processed = true;
  const errors = validateRound(round, folderName, guide);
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
  const guide = guideOf(library);
  return (await Promise.all(folders.map((name) => readRound(library, name, guide)))).filter(Boolean);
}

// The rounds of the named instance: the only ones its tab shows. Every
// round is still evidence, so history reads them all.
export async function listOwnRounds(library) {
  return (await listRounds(library)).filter(isOwn);
}

// Does the work with an open instance named as its record says: its
// library, area and profile.
export function inTab(record, work) {
  return withNamed({ instance: record.name, area: record.area, profile: record.profile }, () => work(record.library));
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
// every answered round of the named instance. `wasTold` says whether the
// agent knows a round's answer as it stands; one it does not is left.
// Returns the ids it marked.
export async function markProcessed(library, ids = [], wasTold = () => true) {
  const marked = [];
  for (const round of await listOwnRounds(library)) {
    if (isPending(round) || round.processed || (ids.length && !ids.includes(round.id)) || !wasTold(round)) continue;
    await fs.writeFile(processedPath(path.join(roundsDir(library), round.id)), `${JSON.stringify({ answeredAt: answerTime(round) })}\n`);
    marked.push(round.id);
  }
  return marked;
}

// How a round was answered, in a few words, as the user would say it.
export function answeredAs(round) {
  const { answer } = round;
  if (answer.verdict === 'rated') return `${answer.scores[round.options[0].id]} out of 10`;
  if (answer.verdict === 'unknown') return 'Don\'t know it';
  if (answer.verdict === 'none') return 'None of these';
  if (answer.verdict === 'skipped') return 'Skipped';
  return answer.chosen.map((id) => round.options.find((option) => option.id === id)?.label ?? id).join(', ');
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
  for (const [key, file] of Object.entries(answer?.feedback?.sketches ?? {})) {
    const text = await fs.readFile(path.join(roundsDir(library), round.id, file.replace(/\.svg$/, '.json')), 'utf8').catch(() => null);
    if (text) strokes[key] = JSON.parse(text);
  }
  return strokes;
}

// The size a round's options show at: its own, or else the guide's for
// its platform or for every round. A round's own viewport holds every part
// of a stacked option; the guide's is one screen, so a stacked option
// without one of its own is that screen once for each part.
export function viewportOf(round, guide = NO_GUIDE) {
  if (round.viewport) return round.viewport;
  const screen = guide.viewports?.[round.platform] ?? guide.viewport ?? null;
  return screen && round.stacked > 1 ? { ...screen, height: screen.height * round.stacked } : screen;
}

// Pictures, video and sound an option can use by name from its round's
// folder. Options are otherwise complete in themselves.
export const MEDIA_TYPES = {
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
  '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif',
  '.vtt': 'text/vtt',
};
const MEDIA_FILE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

// The path of a media file in one of the current profile's rounds, or null
// when the name is not one a round may serve.
export function roundMediaPath(library, roundId, file) {
  if (!ID_PATTERN.test(roundId) || !MEDIA_FILE_PATTERN.test(file) || !MEDIA_TYPES[path.extname(file).toLowerCase()]) return null;
  return path.join(roundsDir(library), roundId, file);
}

async function hasMedia(folder) {
  const files = await fs.readdir(folder).catch(() => []);
  return files.some((file) => MEDIA_TYPES[path.extname(file).toLowerCase()] && !file.startsWith('sketch-'));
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
  return { ...round, viewport: viewportOf(round, guideOf(library)), media: await hasMedia(folder), options, ...(tester ? { tester } : {}) };
}

// Answers to a round are saved one after another, so each keeps the one
// before it, however close together they are sent.
const saving = new Map();
export function saveAnswer(library, id, answer) {
  const key = path.join(roundsDir(library), id);
  const save = () => replaceAnswer(library, id, answer);
  const turn = (saving.get(key) ?? Promise.resolve()).then(save, save);
  saving.set(key, turn);
  const done = () => { if (saving.get(key) === turn) saving.delete(key); };
  turn.then(done, done);
  return turn;
}

async function replaceAnswer(library, id, answer) {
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
  const controls = cleanControls(round, answer?.controls);
  if (controls) clean.controls = controls;
  const sketches = answer?.feedback?.sketches ?? {};
  const errors = validateAnswer(round, { ...clean, feedback: { ...clean.feedback, sketches, view: answer?.feedback?.view } });
  if (errors.length) throw Object.assign(new Error(errors.join('; ')), { status: 400 });
  const folder = path.join(roundsDir(library), id);
  const viewport = viewportOf(round, guideOf(library));
  const view = answer?.feedback?.view;
  if (view) clean.feedback.view = view;
  if (Object.keys(sketches).length) clean.feedback.sketches = {};
  const moments = Object.entries(answer?.feedback?.sketchAt ?? {})
    .filter(([key, at]) => sketches[key] && key !== 'overall' && Number.isInteger(at) && at >= 0);
  if (moments.length) clean.feedback.sketchAt = Object.fromEntries(moments);
  // Answering a round again keeps the answer it replaces, unless nothing
  // but the time differs.
  const drawn = round.answer?.feedback?.sketches ?? {};
  const same = (a, b) => JSON.stringify({ ...a, answeredAt: 0 }) === JSON.stringify({ ...b, answeredAt: 0 });
  if (round.answer && isDeepStrictEqual(Object.keys(drawn).sort(), Object.keys(sketches).sort())
    && isDeepStrictEqual(await loadSketchStrokes(library, round), sketches)
    && same(round.answer, { ...clean, feedback: { ...clean.feedback, ...(round.answer.feedback?.sketches ? { sketches: drawn } : {}) } })) return round.answer;
  const earlier = ownDrawings([...(round.earlier ?? []), ...(round.answer ? [round.answer] : [])]);
  const number = drawingNumber(earlier);
  for (const [key, strokes] of Object.entries(sketches)) {
    const name = `sketch-${key}${number}`;
    const svg = sketchSvg(strokes, viewport);
    await fs.writeFile(path.join(folder, `${name}.svg`), svg);
    await fs.writeFile(path.join(folder, `${name}.json`), JSON.stringify(strokes));
    clean.feedback.sketches[key] = `${name}.svg`;
    if (key === 'overall') continue;
    const option = round.options.find((candidate) => candidate.id === key);
    const html = await fs.readFile(path.join(folder, option.file), 'utf8');
    await fs.writeFile(path.join(folder, `${name}.html`), sketchedOption(html, svg, view));
  }
  const file = path.join(folder, 'round.json');
  const temporary = `${file}.${process.pid}.tmp`;
  // A new answer has not been processed yet.
  const { processed, ...rest } = round;
  await fs.writeFile(temporary, `${JSON.stringify({ ...rest, ...(earlier.length ? { earlier } : {}), answer: clean }, null, 2)}\n`);
  await fs.rename(temporary, file);
  return clean;
}

// What follows the option in the names of an answer's drawings: nothing for
// the first answer, then -2, -3 and on. No file of an earlier answer is ever
// written again, so a save that fails leaves the answers before it whole.
function drawingNumber(earlier) {
  const used = new Set(earlier.flatMap((answer) => Object.values(answer.feedback?.sketches ?? {})).map((file) => Number(file.match(/-(\d+)\.svg$/)?.[1] ?? 1)));
  let number = earlier.length + 1;
  while (used.has(number)) number += 1;
  return number === 1 ? '' : `-${number}`;
}

// Drawings once shared one name, so each wrote over the one before. Of the
// answers that name the same drawing only the last still has it; the others
// say theirs is lost rather than show a later one.
function ownDrawings(answers) {
  const seen = new Set();
  return answers.reduceRight((kept, answer) => {
    const sketches = Object.entries(answer.feedback?.sketches ?? {});
    const lost = sketches.filter(([, file]) => seen.has(file)).map(([key]) => key);
    for (const [, file] of sketches) seen.add(file);
    if (!lost.length) return [answer, ...kept];
    const left = Object.fromEntries(sketches.filter(([key]) => !lost.includes(key)));
    return [{ ...answer, feedback: { ...answer.feedback, sketches: left, lostSketches: [...(answer.feedback.lostSketches ?? []), ...lost] } }, ...kept];
  }, []);
}

function trimText(value) {
  return typeof value === 'string' ? value.trim() : '';
}
