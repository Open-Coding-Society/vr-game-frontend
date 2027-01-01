// A job in the game is a level, and an OCS page is a lesson, in what people read on the OCS VR pages. In the code, the
// backend's names stay: /api/vr/missions, mission_id and data-mission.
// Run: node --test _projects/systems/ocsvr/tests/words.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const POSTS = '../../capstone/posts/2026-2027/';
const OLD = /\b(missions?|adventures?|lessons?)\b/i;
// In a script: a word that starts a label, or one after a word that code doesn't put there.
const OLD_IN_CODE = /\b(Missions?|(a|any|each|every|this|the|assign|story) missions?|adventures?|[Ll]essons?)\b|"missions?"\)/;

// Jake's and Kashyap's own graded pages. Only they change them.
const NOT_OURS = ['2026-12-14-ocsvr-personal-best.md', '2026-12-14-ocsvr-story-progress.md'];
// It lists pages of OCS, and those are lessons.
const OCS_LESSONS = '2026-12-10-ocsvr-unit4-resources.md';

const lines = (text, old) => text.split('\n').filter((line) => old.test(line));
const withoutComments = (code) => code.replace(/^\s*(\/\/|\/?\*).*$/gm, '');

for (const name of readdirSync(new URL(POSTS, import.meta.url)).filter((file) => file.includes('ocsvr') && ![...NOT_OURS, OCS_LESSONS].includes(file))) {
  test(`${name} says level`, () => {
    const page = read(POSTS + name).replace(/<!--[\s\S]*?-->/g, '');
    const scripts = [...page.matchAll(/<script[\s\S]*?<\/script>/g)].map(([script]) => script).join('\n');
    const text = page.replace(/<script[\s\S]*?<\/script>/g, '').replace(/\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}|<[^>]*>/g, ' ');
    assert.deepEqual(lines(text, OLD), []);
    assert.deepEqual(lines(withoutComments(scripts), OLD_IN_CODE), []);
  });
}

test('the home page and the project page say level', () => {
  for (const file of ['../data/home.yml', '../../capstone/data/ocsvr_infograph.yml']) {
    const values = read(file).replace(/^\s*#.*$/gm, '').replace(/^\s*(- )?(missions|file|procedure|id):.*$/gm, '');
    assert.deepEqual(lines(values, OLD), [], file);
  }
});

test('the admin panel and My Progress say level', () => {
  for (const file of readdirSync(new URL('../js/', import.meta.url))) {
    assert.deepEqual(lines(withoutComments(read(`../js/${file}`)), OLD_IN_CODE), [], file);
  }
});
