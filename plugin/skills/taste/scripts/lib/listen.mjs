// What the coordinator has not yet been told: the answers and playground
// feedback given in any open tab since it last listened. Each is told once,
// and an answer the user changes is told again.

import fs from 'node:fs/promises';
import path from 'node:path';
import { inTab, isOwn, isPending, listPlaygroundFeedback, listRounds, pendingQueue, pointerPath } from './store.mjs';

// What has been told already, kept on this machine between one wait and
// the next.
export function heardPath() {
  return path.join(path.dirname(pointerPath()), 'heard.json');
}

export async function readHeard() {
  const text = await fs.readFile(heardPath(), 'utf8').catch(() => null);
  return text ? JSON.parse(text) : {};
}

export async function writeHeard(heard) {
  await fs.mkdir(path.dirname(heardPath()), { recursive: true });
  await fs.writeFile(heardPath(), `${JSON.stringify(heard, null, 2)}\n`);
}

const keyOf = (record, kind, id) => [kind, record.library, record.area, record.profile, id].join('|');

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
    try {
      const { rounds, said } = await inTab(record, async (library) => ({
        rounds: (await listRounds(library)).filter(isOwn),
        said: (await listPlaygroundFeedback(library)).filter((entry) => isOwn(entry) && !entry.handled),
      }));
      const answers = [];
      for (const round of rounds) {
        if (isPending(round) || round.processed) continue;
        const key = keyOf(record, 'answer', round.id);
        if (heard[key] !== round.answer.answeredAt) answers.push(round);
        next[key] = round.answer.answeredAt;
      }
      const feedback = [];
      for (const entry of said) {
        const key = keyOf(record, 'feedback', entry.at);
        if (!heard[key]) feedback.push(entry);
        next[key] = true;
      }
      const pending = pendingQueue(rounds);
      tabs.push({ record, pending: pending.length, first: pending[0]?.id ?? null, answers, feedback });
    } catch (error) {
      tabs.push({ record, pending: null, first: null, answers: [], feedback: [], error: error.message });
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
  if (answer.verdict === 'chosen') lines.push(`  Chose ${answer.chosen.map(named).join(' and ')}${left ? `; left ${left}` : ''}`);
  else lines.push(`  ${answer.verdict === 'none' ? 'None of these' : 'Skipped'}: ${left}`);
  if (answer.feedback?.overall) lines.push(`  Said: "${answer.feedback.overall}"`);
  for (const [id, text] of Object.entries(answer.feedback?.options ?? {})) lines.push(`  On ${order.indexOf(id) + 1} (${id}): "${text}"`);
  const sketches = Object.keys(answer.feedback?.sketches ?? {});
  if (sketches.length) lines.push(`  Drew: ${sketches.map((key) => (key === 'overall' ? 'sketch-overall.svg' : `sketch-${key}.html`)).join(', ')}`);
  if (round.earlier?.length) lines.push('  This replaces an answer they gave before, kept under earlier.');
  return lines;
}

export function describeFeedback(entry) {
  return `Playground feedback: ${entry.kind}${entry.score ? ` ${entry.score}/10` : ''} | ${entry.page} | ${entry.target.name} | ${entry.target.path}${entry.text ? ` | "${entry.text}"` : ''}`;
}
