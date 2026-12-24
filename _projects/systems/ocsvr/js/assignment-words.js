// How an assignment reads on the site: its status, its times and its score. The admin panel's Classes tab and
// a learner's My Progress page both use these, so the same result is worded the same in both.

const STATUSES = Object.freeze({
  todo: { text: 'Not started', pill: 'neutral' },
  started: { text: 'Started', pill: 'neutral' },
  below: { text: 'Score too low', pill: 'warn' },
  done: { text: 'Done', pill: 'good' },
  late: { text: 'Done late', pill: 'warn' },
});

/** {text, pill} for a result from vr-backend. Unfinished work past its due date says so first. */
export function statusOf({ status, overdue }) {
  const known = STATUSES[status] ?? { text: String(status), pill: 'neutral' };
  if (!overdue) return known;
  return { text: status === 'todo' ? 'Overdue' : `Overdue, ${known.text.toLowerCase()}`, pill: 'bad' };
}

export const isFinished = ({ status }) => status === 'done' || status === 'late';

/** A time from vr-backend (UTC) in the reader's own time zone, or `none` when there isn't one. */
export function showTime(time, none = '') {
  return time ? new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : none;
}

/** A datetime-local field's value for a time from vr-backend: the reader's own date and clock time. */
export function toField(time) {
  if (!time) return '';
  const at = new Date(time);
  const two = (number) => String(number).padStart(2, '0');
  return `${String(at.getFullYear()).padStart(4, '0')}-${two(at.getMonth() + 1)}-${two(at.getDate())}T${two(at.getHours())}:${two(at.getMinutes())}`;
}

/** What a datetime-local field says, as the UTC time vr-backend keeps, or null when it is empty. */
export function fromField(value) {
  return value ? new Date(value).toISOString().replace(/\.\d+Z$/, 'Z') : null;
}

/** The score of the run that counts, and the best one when a later run beat it. Empty with no finished run. */
export function scoreText({ score, best_score: best }) {
  if (score === null || score === undefined) return '';
  return best > score ? `${score} (best ${best})` : String(score);
}
