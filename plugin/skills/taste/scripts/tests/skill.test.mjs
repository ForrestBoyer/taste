// Guards the skill against the slow growth that once buried its core: the
// instructions stay within their budgets, and every place REQUESTS.md says
// carries a user's request still exists, so a cut cannot silently drop one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = fileURLToPath(new URL('../..', import.meta.url));
const repo = path.resolve(skill, '../../..');
const lines = (text) => text.trimEnd().split('\n').length;
const budgets = { 'SKILL.md': 450, guide: 200 };

const headings = (text) => new Set([...text.matchAll(/^#{2,4} (.+)$/gm)].map((m) => m[1].trim()));

test('SKILL.md stays within its budget', async () => {
  const text = await fs.readFile(path.join(skill, 'SKILL.md'), 'utf8');
  assert.ok(lines(text) <= budgets['SKILL.md'], `SKILL.md has ${lines(text)} lines; the budget is ${budgets['SKILL.md']}. Merge or cut first, checking REQUESTS.md.`);
});

test('each guide stays within its budget', async () => {
  const dir = path.join(skill, 'references', 'guides');
  for (const name of await fs.readdir(dir)) {
    const text = await fs.readFile(path.join(dir, name), 'utf8');
    assert.ok(lines(text) <= budgets.guide, `${name} has ${lines(text)} lines; the budget is ${budgets.guide}.`);
  }
});

test('every place REQUESTS.md names still exists', async () => {
  const requests = await fs.readFile(path.join(repo, 'REQUESTS.md'), 'utf8');
  const sections = headings(await fs.readFile(path.join(skill, 'SKILL.md'), 'utf8'));
  const rows = requests.split('\n').filter((line) => line.startsWith('| ') && !line.startsWith('| Request') && !line.startsWith('| ---'));
  assert.ok(rows.length > 0, 'REQUESTS.md lists no requests');
  for (const row of rows) {
    const carried = row.split('|').at(-2).trim();
    for (const part of carried.split(';')) {
      const named = part.trim().match(/^SKILL: (.+)$/);
      if (named) {
        for (const section of named[1].replace(/\(.*?\)/g, '').split(',')) {
          const heading = section.replace(/ step \d+$/, '').trim();
          assert.ok(sections.has(heading), `REQUESTS.md names SKILL section "${heading}", which no longer exists: ${row}`);
        }
      }
    }
    for (const [, file] of carried.matchAll(/`([^`]+)`/g)) {
      const at = file === 'REQUESTS.md' ? path.join(repo, file) : path.join(skill, file);
      await assert.doesNotReject(fs.access(at), `REQUESTS.md names ${file}, which no longer exists: ${row}`);
    }
  }
});
