// My Progress's cards, one for each part of the game, from the missions vr-backend has (GET /api/vr/missions).
// The page fills each row in from the learner's progress, by the mission's id.
import { make } from './admin-elements.js';

const FIELDS = Object.freeze(['best_score', 'best_duration_s', 'attempts']);

const row = (mission) => make('tr', { 'data-mission': mission.id },
  make('td', {}, make('strong', {}, mission.title), make('br'), mission.description),
  make('td', {}, make('span', { className: 'ocs__status-pill ocs__status-pill--neutral', 'data-field': 'status' }, 'Not yet')),
  ...FIELDS.map((field) => make('td', { 'data-field': field }, '—')));

export function missionCards(missions) {
  const modules = new Map();
  for (const mission of missions) modules.set(mission.module, [...(modules.get(mission.module) ?? []), mission]);
  return [...modules.values()].map((list) => make('div', { className: 'ocs__card' },
    make('h3', { className: 'ocs__section-title' }, list[0].module_title),
    make('div', { className: 'ocs__table-wrap' }, make('table', { className: 'ocs__table' },
      make('thead', {}, make('tr', {}, ...['Mission', 'Status', 'Best score', 'Best time', 'Attempts'].map((title) => make('th', { scope: 'col' }, title)))),
      make('tbody', {}, ...list.map(row))))));
}
