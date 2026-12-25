// The Classes tab's own rules, and the words an assignment's result is shown with.
// Run: node --test _projects/systems/ocsvr/tests/classes.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { AdminApi } from '../js/admin-api.js';
import { addedText, assignmentFrom, canJoin, columnTitles, finishedCount, missionGroups } from '../js/admin-classes.js';
import { sortedRows } from '../js/admin-elements.js';
import { matchingPeople } from '../js/admin-people.js';
import { fromField, scoreText, showTime, statusOf, toField } from '../js/assignment-words.js';

const FORM = { note: ' Before the lab ', minScore: '70', due: '', who: 'all', learners: [] };
const uids = (people) => people.map((person) => person.uid);

test('missions are grouped by module, in the order they came', () => {
  const groups = missionGroups([
    { id: 'setup_pc.unbox', title: 'Unbox the PC', module: 'setup_pc', module_title: 'Set up a pre-built PC' },
    { id: 'build_network.switch', title: 'Add a switch', module: 'build_network', module_title: 'Build a Network' },
    { id: 'setup_pc.power_on', title: 'Plug in power', module: 'setup_pc', module_title: 'Set up a pre-built PC' },
  ]);
  assert.deepEqual(groups.map((group) => [group.label, group.options.map((option) => option.value)]), [
    ['Set up a pre-built PC', ['setup_pc.unbox', 'setup_pc.power_on']], ['Build a Network', ['build_network.switch']],
  ]);
});

test('only active learner accounts that are not in the class yet can be added', () => {
  const accounts = [
    { uid: 'hop', role: 'User', active: true }, { uid: 'in', role: 'User', active: true }, { uid: 'idle', role: 'User', active: false },
    { uid: 'niko', role: 'Teacher', active: true }, { uid: 'toby', role: 'Admin', active: true },
    { uid: 'visitor', role: 'Guest', active: true }, { uid: 'mel', role: 'Mentor', active: true },
  ];
  assert.deepEqual(uids(canJoin(accounts, ['in'])), ['hop', 'mel']);
});

test('people are found by name, user ID and course section', () => {
  const people = [{ uid: 'hop', name: 'Grace Hopper', sections: ['CSP'] }, { uid: 'ada', name: 'Ada Lovelace', sections: [] }, { uid: 'gm', name: 'Grace Murray' }];
  assert.deepEqual(uids(matchingPeople(people, 'grace')), ['hop', 'gm']);
  assert.deepEqual(uids(matchingPeople(people, 'ADA')), ['ada']);
  assert.deepEqual(uids(matchingPeople(people, '', 'CSP')), ['hop']);
  assert.deepEqual(uids(matchingPeople(people, 'ada', 'CSP')), []);
});

test('an assignment form becomes what vr-backend takes', () => {
  assert.deepEqual(assignmentFrom(FORM), { note: 'Before the lab', min_score: 70, due_at: null, learners: null });
  assert.equal(assignmentFrom({ ...FORM, minScore: '' }).min_score, 0);
  assert.deepEqual(assignmentFrom({ ...FORM, who: 'some', learners: ['hop'] }).learners, ['hop']);
  // Learners ticked before choosing the whole class again don't narrow it.
  assert.equal(assignmentFrom({ ...FORM, who: 'all', learners: ['hop'] }).learners, null);
  assert.throws(() => assignmentFrom({ ...FORM, who: 'some' }), /at least one learner/);
});

test('an edit sends the learners only when they changed', () => {
  const sends = (was, learners) => 'learners' in assignmentFrom({ ...FORM, who: learners ? 'some' : 'all', learners: learners ?? [] }, { was: { due_at: null, ...was } });
  const everyone = { whole_class: true, learners: [] };
  const some = { whole_class: false, learners: ['hop', 'ada'] };
  assert.equal(sends(everyone, null), false);
  assert.equal(sends(everyone, ['hop']), true);
  assert.equal(sends(some, ['ada', 'hop']), false);
  assert.equal(sends(some, ['ada']), true);
  assert.equal(sends(some, ['ada', 'gm']), true);
  assert.equal(sends(some, null), true);
  assert.throws(() => sends(some, []), /at least one learner/);
  assert.equal(sends({ whole_class: false, learners: [] }, []), false); // nobody has it now, and that isn't changed
});

test('a due date that was not touched is not sent, so it cannot move', () => {
  process.env.TZ = 'America/Los_Angeles';
  // 1:30 in the night the clocks go back happens twice; the field can only say it once.
  for (const due of ['2026-11-01T08:30:00Z', '2026-11-01T09:30:00Z', '2027-01-15T23:59:42Z', null]) {
    const was = { due_at: due, whole_class: true, learners: [] };
    assert.equal('due_at' in assignmentFrom({ ...FORM, due: toField(due) }, { was }), false, String(due));
  }
  const was = { due_at: '2027-01-15T23:59:00Z', whole_class: true, learners: [] };
  assert.equal(assignmentFrom({ ...FORM, due: '' }, { was }).due_at, null);
});

test('assignments of the same mission get columns that can be told apart', () => {
  process.env.TZ = 'UTC';
  const titles = columnTitles([
    { title: 'Unbox', due_at: null }, { title: 'Power', due_at: null }, { title: 'Unbox', due_at: '2027-01-15T23:59:00Z' }, { title: 'Unbox', due_at: null },
  ]);
  assert.equal(titles[0], 'Unbox (no due date), 1');
  assert.equal(titles[1], 'Power');
  assert.match(titles[2], /^Unbox \(.*15.*\)$/);
  assert.equal(titles[3], 'Unbox (no due date), 2');
});

test('a due date in the past is refused, unless it is the one the assignment already had', () => {
  const now = Date.parse('2027-01-10T12:00:00Z');
  const past = toField('2027-01-09T12:00:00Z');
  assert.throws(() => assignmentFrom({ ...FORM, due: past }, { now }), /already passed/);
  assert.equal('due_at' in assignmentFrom({ ...FORM, due: past }, { now, was: { due_at: '2027-01-09T12:00:00Z', whole_class: true, learners: [] } }), false);
  assert.equal(assignmentFrom({ ...FORM, due: toField('2027-01-11T12:00:00Z') }, { now }).due_at, '2027-01-11T12:00:00Z');
});

test('a due date survives the field, in any time zone and across a clock change', () => {
  for (const zone of ['America/Los_Angeles', 'Asia/Kolkata', 'UTC', 'Pacific/Auckland']) {
    process.env.TZ = zone;
    for (const time of ['2027-01-15T23:59:00Z', '2027-03-14T10:30:00Z', '2027-07-01T00:00:00Z']) assert.equal(fromField(toField(time)), time, zone);
  }
  process.env.TZ = 'America/Los_Angeles';
  assert.equal(toField('2027-01-16T07:59:00Z'), '2027-01-15T23:59');
  assert.equal(fromField('2027-01-15T23:59'), '2027-01-16T07:59:00Z');
  assert.match(showTime('2027-01-16T07:59:00Z'), /15.*11:59/);
  assert.equal(toField(null), '');
  assert.equal(fromField(''), null);
  assert.equal(showTime(null, 'No due date'), 'No due date');
});

test('a result says its status and score in words', () => {
  assert.deepEqual(statusOf({ status: 'done', overdue: false }), { text: 'Done', pill: 'good' });
  assert.deepEqual(statusOf({ status: 'late', overdue: false }), { text: 'Done late', pill: 'warn' });
  assert.deepEqual(statusOf({ status: 'todo', overdue: true }), { text: 'Overdue', pill: 'bad' });
  assert.deepEqual(statusOf({ status: 'below', overdue: true }), { text: 'Overdue, score too low', pill: 'bad' });
  assert.equal(statusOf({ status: 'something new' }).text, 'something new');
  assert.equal(scoreText({ score: 70, best_score: 100 }), '70 (best 100)');
  assert.equal(scoreText({ score: 0, best_score: 0 }), '0');
  assert.equal(scoreText({ score: null, best_score: null }), '');
});

test('results in a column sort with the scores in them by size', () => {
  const column = { text: (row) => row };
  assert.deepEqual(sortedRows(['Done 100', 'Done 90', 'Done 9'], column), ['Done 9', 'Done 90', 'Done 100']);
});

test('finished counts done and late work of the learners who have it', () => {
  const result = (status, id = 1) => ({ assignment_id: id, status });
  const rows = [{ results: [result('done')] }, { results: [result('late'), result('done', 2)] }, { results: [result('below')] }, { results: [] }];
  assert.deepEqual(finishedCount(1, rows), { finished: 2, given: 3 });
  assert.deepEqual(finishedCount(3, rows), { finished: 0, given: 0 });
});

test('adding learners says who was added, who was in already and who was refused', () => {
  assert.equal(addedText({ added: ['a'], already: [], refused: [] }), '1 learner is added.');
  assert.equal(
    addedText({ added: [], already: ['b'], refused: [{ uid: 'c', reason: 'This account is not active.' }] }),
    '0 learners are added. 1 already in the class. Not added: c (This account is not active).',
  );
});

test('class requests go to the routes vr-backend has, with ids made safe for an address', async () => {
  const calls = [];
  const api = new AdminApi({ flask: { request: async (path, { method, body }) => { calls.push([method, path, body]); } } });
  await api.classes();
  await api.addClass('Period 1');
  await api.renameClass(3, 'Period 2');
  await api.classResults(3);
  await api.addLearners(3, ['hop']);
  await api.removeLearner(3, 'a/b');
  await api.addAssignment(3, { mission_id: 'build_network.switch' });
  await api.editAssignment(8, { due_at: null });
  await api.deleteAssignment(8);
  await api.deleteClass(3);
  await api.missions();
  assert.deepEqual(calls, [
    ['GET', '/api/vr/classes', undefined],
    ['POST', '/api/vr/classes', { name: 'Period 1' }],
    ['PUT', '/api/vr/classes/3', { name: 'Period 2' }],
    ['GET', '/api/vr/classes/3/results', undefined],
    ['POST', '/api/vr/classes/3/learners', { uids: ['hop'] }],
    ['DELETE', '/api/vr/classes/3/learners/a%2Fb', undefined],
    ['POST', '/api/vr/classes/3/assignments', { mission_id: 'build_network.switch' }],
    ['PUT', '/api/vr/assignments/8', { due_at: null }],
    ['DELETE', '/api/vr/assignments/8', undefined],
    ['DELETE', '/api/vr/classes/3', undefined],
    ['GET', '/api/vr/missions', undefined],
  ]);
});
