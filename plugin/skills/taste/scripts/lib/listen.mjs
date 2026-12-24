// What a tab's agent has not yet been told: the answers and playground
// feedback given in its tab since it last listened, and what the user asked
// for on the tab's Work page. Each is told once, and an answer the user
// changes is told again.

import fs from 'node:fs/promises';
import path from 'node:path';
import { answerTime, inTab, isOwn, isPending, listPlaygroundFeedback, listRounds, pendingQueue, pointerPath } from './store.mjs';
import { listRequests, readWork } from './work.mjs';

// What a tab's agent has been told already, kept on this machine between
// one wait and the next, a file for each tab.
export function heardPath(instance) {
  return path.join(path.dirname(pointerPath()), 'heard', `${instance}.json`);
}

export async function readHeard(instance) {
  const text = await fs.readFile(heardPath(instance), 'utf8').catch(() => null);
  return text ? JSON.parse(text) : {};
}

export async function writeHeard(instance, heard) {
  await fs.mkdir(path.dirname(heardPath(instance)), { recursive: true });
  await fs.writeFile(heardPath(instance), `${JSON.stringify(heard, null, 2)}\n`);
}

const keyOf = (record, kind, id) => [kind, record.library, record.area, record.profile, id].join('|');

// The answer time the agent was last told of for a round of this tab, or
// undefined when it was told of none.
export const toldAnswer = (heard, record, id) => heard[keyOf(record, 'answer', id)];

// What was told of the tab's rounds in areas and profiles it is not in now.
// It is kept, so an answer handled there can still be marked processed, and
// is not told again when the tab goes back.
export function toldElsewhere(heard, record) {
  const here = keyOf(record, '', '');
  return Object.fromEntries(Object.entries(heard).filter(([key]) => !key.startsWith('idle|') && !key.slice(key.indexOf('|')).startsWith(here)));
}

// Every open tab as it stands: how many of its rounds wait, which is shown
// first, and the answers and playground feedback not yet told. `heard` is
// what was told before; the `heard` returned is what will have been told
// once these are. An answer stays in it until its round is processed, and
// feedback until it is handled, so nothing is told twice and nothing kept
// for good. A tab whose rounds cannot be read carries the error instead.
export async function siteNews(records, heard = {}) {
  const next = {};
  const tabs = [];
  for (const record of records) {
    // Only a tab that could be read has been told.
    const told = {};
    try {
      const { rounds, said } = await inTab(record, async (library) => ({
        rounds: (await listRounds(library)).filter(isOwn),
        said: (await listPlaygroundFeedback(library)).filter((entry) => isOwn(entry) && !entry.handled),
      }));
      const answers = [];
      for (const round of rounds) {
        if (isPending(round) || round.processed) continue;
        const key = keyOf(record, 'answer', round.id);
        if (heard[key] !== answerTime(round)) answers.push(round);
        told[key] = answerTime(round);
      }
      const feedback = [];
      for (const entry of said) {
        const key = keyOf(record, 'feedback', entry.at);
        if (!heard[key]) feedback.push(entry);
        told[key] = true;
      }
      const requests = [];
      if (record.work) {
        const names = new Map(readWork(record.work).parts.map((part) => [part.id, part.name]));
        for (const request of (await listRequests(record.work)).filter((each) => !each.handled)) {
          const key = keyOf(record, 'request', request.at);
          if (!heard[key]) requests.push({ ...request, name: names.get(request.part) ?? request.part });
          told[key] = true;
        }
      }
      const pending = pendingQueue(rounds);
      tabs.push({ record, pending: pending.length, first: pending[0]?.id ?? null, answers, feedback, requests });
      Object.assign(next, told);
    } catch (error) {
      const here = keyOf(record, '', '');
      for (const [key, value] of Object.entries(heard)) if (key.slice(key.indexOf('|')).startsWith(here)) next[key] = value;
      tabs.push({ record, pending: null, first: null, answers: [], feedback: [], requests: [], error: error.message });
    }
  }
  return { tabs, heard: next };
}

// An answer in a few lines, enough to pass on without opening its round.
// Options are named as the user saw them: by the number of their place,
// then their label.
export function describeAnswer(round) {
  const { answer } = round;
  const order = answer.shownOrder ?? round.options.map((option) => option.id);
  const named = (id) => {
    const label = round.options.find((option) => option.id === id)?.label;
    const score = answer.scores?.[id];
    return `${order.indexOf(id) + 1}${label ? ` "${label}"` : ''} (${id})${score ? ` ${score}/10` : ''}`;
  };
  const left = order.filter((id) => !answer.chosen.includes(id)).map(named).join(', ');
  const lines = [`Answered ${round.id}: ${round.question}`];
  if (answer.verdict === 'rated') lines.push(`  Rated it ${answer.scores[order[0]]} out of 10`);
  else if (answer.verdict === 'unknown') lines.push('  Does not know it');
  else if (answer.verdict === 'chosen') lines.push(`  Chose ${answer.chosen.map(named).join(' and ')}${left ? `; left ${left}` : ''}`);
  else lines.push(`  ${answer.verdict === 'none' ? 'None of these' : 'Skipped'}: ${left}`);
  if (answer.feedback?.overall) lines.push(`  Said: "${answer.feedback.overall}"`);
  for (const [id, text] of Object.entries(answer.feedback?.options ?? {})) lines.push(`  On ${order.indexOf(id) + 1} (${id}): "${text}"`);
  const sketches = Object.entries(answer.feedback?.sketches ?? {});
  if (sketches.length) lines.push(`  Drew: ${sketches.map(([key, file]) => (key === 'overall' ? file : file.replace(/\.svg$/, '.html'))).join(', ')}`);
  if (round.earlier?.length) lines.push('  This replaces an answer they gave before, kept under earlier.');
  return lines;
}

// What the user asked for on the Work page, about one part of the work.
export function describeRequest(request) {
  const asked = request.next === true ? 'asked for this part next'
    : request.next === false ? 'no longer asks for this part next'
      : request.out ? 'wants this part left out' : 'wants this part brought back';
  return `On the Work page: ${asked}: ${request.name} (${request.part})`;
}

export function describeFeedback(entry) {
  const seen = [entry.component && entry.device, entry.volume && `${entry.volume} volume`, entry.scheme].filter(Boolean).join(', ');
  return `${entry.component ? `Library feedback on ${entry.component}` : 'Playground feedback'}: ${entry.kind}${entry.score ? ` ${entry.score}/10` : ''} | ${entry.component ? '' : `${entry.page}, `}${seen} | ${entry.target.name} | ${entry.target.path}${entry.text ? ` | "${entry.text}"` : ''}`;
}
