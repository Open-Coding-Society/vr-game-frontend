// The Classes tab's rules and words, with no DOM and no fetch.
import { fromField, isFinished, showTime, toField } from './assignment-words.js';

/** The missions as a list box's groups, one for each part of the game, in the game's order. */
export function missionGroups(missions) {
  const groups = new Map();
  for (const mission of missions) {
    if (!groups.has(mission.module)) groups.set(mission.module, { label: mission.module_title, options: [] });
    groups.get(mission.module).options.push({ value: mission.id, label: mission.title });
  }
  return [...groups.values()];
}

/** The accounts that can join a class: active, not staff, not a guest and not in it yet. vr-backend checks again. */
export function canJoin(accounts, inClass) {
  const already = new Set(inClass);
  return accounts.filter((account) => account.active && !['Admin', 'Teacher', 'Guest'].includes(account.role) && !already.has(account.uid));
}

/** {finished, given} for one assignment: how many of the learners who have it are finished. */
export function finishedCount(assignmentId, rows) {
  const results = rows.flatMap((row) => row.results).filter((result) => result.assignment_id === assignmentId);
  return { finished: results.filter(isFinished).length, given: results.length };
}

/** Each assignment's column title: the mission, with the due date, then a number, when the title alone isn't enough. */
export function columnTitles(assignments) {
  const repeats = (titles) => titles.map((title) => titles.filter((other) => other === title).length > 1);
  const names = assignments.map(({ title }) => title);
  const again = repeats(names);
  const dated = names.map((name, index) => (again[index] ? `${name} (${showTime(assignments[index].due_at, 'no due date')})` : name));
  const still = repeats(dated);
  return dated.map((name, index) => (still[index] ? `${name}, ${dated.slice(0, index + 1).filter((other) => other === name).length}` : name));
}

/**
 * An assignment's form as vr-backend takes it, or an Error that says what to fix. For an edit, `was` is the assignment
 * as it is now: a due date and learners that weren't changed are left out, so they stay exactly as they are.
 */
export function assignmentFrom(values, { now = Date.now(), was = null } = {}) {
  const given = { note: values.note.trim(), min_score: values.minScore === '' ? 0 : Number(values.minScore) };
  if (!was || values.due !== toField(was.due_at)) {
    given.due_at = fromField(values.due);
    if (given.due_at && Date.parse(given.due_at) <= now) throw new Error('That due date has already passed.');
  }
  const uids = values.who === 'some' ? values.learners : null;
  if (was && sameLearners(uids, was.whole_class ? null : was.learners)) return given;
  if (uids && !uids.length) throw new Error('Choose at least one learner, or give it to the whole class.');
  return { ...given, learners: uids };
}

/** Whether two choices of learners are the same, in any order. null is the whole class. */
function sameLearners(one, other) {
  if (!one || !other) return one === other;
  return one.length === other.length && one.every((uid) => other.includes(uid));
}

/** One sentence for what vr-backend said about the learners it was asked to add. */
export function addedText({ added, already, refused }) {
  const parts = [`${added.length} ${added.length === 1 ? 'learner is' : 'learners are'} added.`];
  if (already.length) parts.push(`${already.length} already in the class.`);
  if (refused.length) parts.push(`Not added: ${refused.map(({ uid, reason }) => `${uid} (${reason.replace(/\.$/, '')})`).join(', ')}.`);
  return parts.join(' ');
}
