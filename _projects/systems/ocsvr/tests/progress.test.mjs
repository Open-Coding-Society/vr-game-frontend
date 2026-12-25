// What My Progress shows: the learner's assignments and the cards of missions.
// Run: node --test _projects/systems/ocsvr/tests/progress.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { document, refusal } from './admin-panel-dom.mjs';

const { showAssigned } = await import('../js/assigned.js');
const { missionCards } = await import('../js/mission-cards.js');

const SWITCH = {
  id: 1, class_name: 'Period 1', title: 'Add a switch', note: 'Line one\nline two', min_score: 80, due_at: null, status: 'done', overdue: false, score: 90, best_score: 90,
};
async function cardFor(answer) {
  const card = document.createElement('div');
  card.hidden = true;
  await showAssigned(card, async () => { if (answer instanceof Error) throw answer; return answer; });
  return card;
}

test('each assignment is a row with its class, note, status and score', async () => {
  const card = await cardFor({ assignments: [SWITCH, { ...SWITCH, id: 2, title: 'Swap in an SSD', note: '', min_score: 0, status: 'todo', overdue: true, score: null, best_score: null }] });
  const rows = card.querySelectorAll('tr').slice(1).map((row) => row.querySelectorAll('td').map((cell) => cell.textContent));
  assert.deepEqual(rows, [
    ['Add a switchLine oneline two', 'Period 1', 'No due date', '80', 'Done', '90'],
    ['Swap in an SSD', 'Period 1', 'No due date', 'Any', 'Overdue', '—'],
  ]);
  assert.equal(card.hidden, false);
});

test('nothing assigned says so, and a server that is down says to try again', async () => {
  assert.match((await cardFor({ assignments: [] })).textContent, /Nothing is assigned to you right now/);
  const down = await cardFor(refusal(500, 'The backend answered 500.'));
  assert.equal(down.hidden, false);
  assert.match(down.textContent, /Can't load your assignments right now/);
});

test('a guest, or a sign-in that has ended, gets no card', async () => {
  for (const status of [401, 403]) assert.equal((await cardFor(refusal(status, 'No'))).hidden, true, String(status));
});

test('missions become one card for each module, with a row the page finds by its id', () => {
  const mission = (id, module) => ({ id: `${module}.${id}`, title: id, description: `About ${id}`, module, module_title: `Module ${module}` });
  const cards = missionCards([mission('a', 'one'), mission('b', 'two'), mission('c', 'one')]);
  assert.deepEqual(cards.map((card) => [card.querySelector('h3').textContent, card.querySelectorAll('[data-mission]').map((row) => row.getAttribute('data-mission'))]),
    [['Module one', ['one.a', 'one.c']], ['Module two', ['two.b']]]);
  const row = cards[1].querySelector('[data-mission]');
  assert.deepEqual(row.querySelectorAll('[data-field]').map((cell) => [cell.getAttribute('data-field'), cell.textContent]),
    [['status', 'Not yet'], ['best_score', '—'], ['best_duration_s', '—'], ['attempts', '—']]);
});
