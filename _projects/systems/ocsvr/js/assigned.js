// "Assigned to you" on My Progress (/capstone/ocsvr/progress/): what the signed-in learner has been given, and how
// each one is going. vr-backend answers with that learner's assignments only.
import { scoreText, showTime, statusOf } from './assignment-words.js';
import { lines, make } from './dom.js';

const line = (assignment) => {
  const { text, pill } = statusOf(assignment);
  const mission = make('td', {}, make('strong', {}, assignment.title));
  if (assignment.note) mission.append(make('br'), ...lines(assignment.note));
  return make('tr', {},
    mission,
    make('td', {}, assignment.class_name),
    make('td', {}, showTime(assignment.due_at, 'No due date')),
    make('td', {}, String(assignment.min_score || 'Any')),
    make('td', {}, make('b', { className: `ocs__status-pill ocs__status-pill--${pill}` }, text)),
    make('td', {}, scoreText(assignment) || '—'));
};

/**
 * Fills the card and shows it. Someone with nothing assigned is told so. An account that can't be assigned
 * anything (a guest), or a sign-in that has ended, gets no card.
 * @param {HTMLElement} card an empty ocs__card
 * @param {Function} request resolves with the answer of GET /api/vr/assignments, or rejects with an Error with its status
 */
export async function showAssigned(card, request) {
  const body = make('div', { className: 'ocs__loading', role: 'status', 'aria-label': 'Loading' }, make('div', { className: 'ocs__spinner' }));
  card.replaceChildren(make('h3', { className: 'ocs__section-title' }, 'Assigned to you'), body);
  card.hidden = false;
  try {
    const { assignments } = await request();
    body.replaceWith(assignments.length
      ? make('div', { className: 'ocs__table-wrap' }, make('table', { className: 'ocs__table' },
        make('thead', {}, make('tr', {}, ...['Mission', 'Class', 'Due', 'Score needed', 'Status', 'Score'].map((title) => make('th', { scope: 'col' }, title)))),
        make('tbody', {}, ...assignments.map(line))))
      : make('p', { className: 'ocs__text' }, 'Nothing is assigned to you right now. When a teacher assigns a mission, it shows up here and in the game.'));
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      card.hidden = true;
      return;
    }
    console.warn('OCS VR: could not load the assignments', error);
    body.replaceWith(make('p', { className: 'ocs__text', role: 'status' }, "Can't load your assignments right now. Reload the page to try again."));
  }
}
