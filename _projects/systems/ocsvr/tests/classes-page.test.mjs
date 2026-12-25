// The Classes tab used the way a teacher does: opening classes, filling in dialogs, pressing Back, and what the
// page shows when the backend refuses something. Run: node --test _projects/systems/ocsvr/tests/classes-page.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { document, openPanel, refusal, rest } from './admin-panel-dom.mjs';

const MISSIONS = [{ id: 'setup_pc.unbox', title: 'Unbox the PC', module: 'setup_pc', module_title: 'Set up a PC' }];
const learner = (uid, results = []) => ({ uid, name: `Learner ${uid}`, active: true, results });
const assignment = (id, more = {}) => ({
  id, mission_id: 'setup_pc.unbox', title: 'Unbox the PC', note: 'Old note', min_score: 70, due_at: null, whole_class: true, learners: [], ...more,
});
const results = (id, { assignments = [], rows = [learner('hop')] } = {}) => ({ class: { id, name: `Class ${id}` }, assignments, rows });

// A backend with classes 2 and 3. `more` answers first; undefined leaves it to this one.
const backend = (more = () => undefined, classes = {}) => (method, path, body) => {
  const said = more(method, path, body);
  if (said !== undefined) return said;
  const open = /^\/api\/vr\/classes\/(\d+)\/results$/.exec(path);
  if (open) return classes[open[1]] ?? results(Number(open[1]));
  if (path === '/api/vr/classes') return { classes: [2, 3].map((id) => ({ id, name: `Class ${id}`, learners: 1, assignments: 0, owner: null })) };
  if (path === '/api/vr/missions') return { missions: MISSIONS };
  if (path === '/api/admin/accounts') return { accounts: [] };
  return {};
};
const changes = (page) => page.calls.filter((call) => !call.startsWith('GET'));

async function openAssign(page) {
  await page.press('Assign a mission');
  page.field('mission').value = 'setup_pc.unbox';
  page.field('who').value = 'all';
}

test('Back closes an open dialog, so it can never save to another class', async () => {
  const page = await openPanel({ hash: '#classes/2', answer: backend() });
  await page.go('classes/3');
  await openAssign(page);
  assert.ok(page.dialog());
  await page.go('classes/2');
  assert.ok(page.dialog() === null, 'the dialog is still open');
  assert.match(page.text(), /Class 2/);
  assert.deepEqual(changes(page), []);
});

test('a dialog saves to the class it was opened in, also when the address changes while it saves', async () => {
  let finish;
  const page = await openPanel({
    hash: '#classes/3', answer: backend((method) => (method === 'POST' ? new Promise((resolve) => { finish = resolve; }) : undefined)),
  });
  await openAssign(page);
  page.submit({ wait: false });
  await page.go('classes/2');
  finish({});
  await rest();
  assert.deepEqual(changes(page), ['POST /api/vr/classes/3/assignments']);
});

test('learners are added to the class the dialog was opened in, and never to no class', async () => {
  const accounts = { accounts: [{ uid: 'ada', name: 'Ada', role: 'User', active: true, sections: [] }] };
  const added = { added: [{ uid: 'ada' }], already: [], refused: [] };
  const page = await openPanel({
    hash: '#classes/3', answer: backend((method, path) => (path === '/api/admin/accounts' ? accounts : method === 'POST' ? added : undefined)),
  });
  await page.press('Add learners');
  await page.choose('ada');
  await page.go('classes');
  assert.ok(page.dialog() === null, 'the dialog is still open');
  assert.deepEqual(changes(page), []);
  await page.go('classes/3');
  await page.press('Add learners');
  await page.choose('ada');
  await page.submit();
  assert.deepEqual(changes(page), ['POST /api/vr/classes/3/learners']);
  assert.equal(page.toast(), '1 learner is added.');
});

test('a refused change loads the class again and says why', async () => {
  let gone = false;
  const page = await openPanel({
    hash: '#classes/3',
    answer: backend((method, path) => {
      if (method === 'DELETE') { gone = true; return refusal(404, 'Assignment not found'); }
      return path.endsWith('/results') ? results(3, { assignments: gone ? [] : [assignment(8)] }) : undefined;
    }),
  });
  assert.match(page.text(), /Unbox the PC/);
  await page.press('Delete Unbox the PC');
  assert.equal(page.toast(), 'Assignment not found');
  assert.match(page.text(), /Nothing is assigned yet/);
});

test('a refused save says why in the dialog, and leaving the dialog loads the class again', async () => {
  let gone = false;
  const page = await openPanel({
    hash: '#classes/3',
    answer: backend((method, path) => {
      if (method === 'PUT') { gone = true; return refusal(404, 'Assignment not found'); }
      return path.endsWith('/results') ? results(3, { assignments: gone ? [] : [assignment(8)] }) : undefined;
    }),
  });
  await page.press('Edit Unbox the PC');
  await page.submit();
  assert.match(page.dialog().textContent, /Assignment not found/);
  await page.press('Cancel', { within: page.dialog() });
  assert.equal(page.toast(), 'Assignment not found');
  assert.match(page.text(), /Nothing is assigned yet/);
});

test('a refusal is still acted on when the next try is stopped by the form itself', async () => {
  const accounts = { accounts: [{ uid: 'ada', name: 'Ada', role: 'User', active: true, sections: [] }] };
  const page = await openPanel({
    hash: '#classes/3',
    answer: backend((method, path) => (path === '/api/admin/accounts' ? accounts : method === 'POST' ? refusal(500, 'The backend answered 500.') : undefined)),
  });
  await page.press('Add learners');
  await page.choose('ada');
  await page.submit();
  await page.press('Clear', { within: page.dialog() });
  await page.submit();
  assert.match(page.dialog().textContent, /Choose at least one learner/);
  const loads = () => page.calls.filter((call) => call.endsWith('/results')).length;
  const before = loads();
  await page.press('Cancel', { within: page.dialog() });
  assert.equal(loads(), before + 1);
});

test('two assignments of one mission have buttons that say which is which', async () => {
  const twice = [assignment(8), assignment(9, { due_at: '2027-01-15T12:00:00Z' })];
  const asked = [];
  const page = await openPanel({ hash: '#classes/3', answer: backend(undefined, { 3: results(3, { assignments: twice }) }) });
  window.confirm = (text) => { asked.push(text); return true; };
  await page.press('Delete Unbox the PC (no due date)');
  assert.match(asked[0], /^Delete the assignment Unbox the PC \(no due date\)\?/);
  assert.deepEqual(changes(page), ['DELETE /api/vr/assignments/8']);
  window.confirm = () => true;
});

test('the learner list is one Tab stop, and the arrow keys, Home and End move in it', async () => {
  const accounts = { accounts: ['ada', 'gm', 'hop2'].map((uid) => ({ uid, name: uid, role: 'User', active: true, sections: [] })) };
  const page = await openPanel({ hash: '#classes/3', answer: backend((method, path) => (path === '/api/admin/accounts' ? accounts : undefined)) });
  await page.press('Add learners');
  const list = page.dialog().querySelector('.ocs__menu');
  const rows = () => list.querySelectorAll('.ocs__menu-item');
  const stops = () => rows().map((row) => row.tabIndex);
  const key = (name) => {
    const event = { type: 'keydown', key: name, preventDefault() { this.defaultPrevented = true; } };
    list.dispatchEvent(event);
    return [rows().indexOf(document.activeElement), Boolean(event.defaultPrevented)];
  };
  assert.deepEqual(stops(), [0, -1, -1]);
  rows()[0].focus();
  assert.deepEqual(['ArrowDown', 'End', 'ArrowDown', 'ArrowUp', 'Home', 'ArrowUp'].map((name) => key(name)[0]), [1, 2, 2, 1, 0, 0]);
  assert.deepEqual(key('ArrowDown'), [1, true]);
  assert.deepEqual(stops(), [-1, 0, -1]);
  assert.deepEqual(key('a'), [1, false]);
  const chosen = () => rows().map((row) => row.getAttribute('aria-selected'));
  assert.deepEqual([key(' '), chosen()], [[1, true], ['false', 'true', 'false']]);
  assert.deepEqual([key('Enter'), chosen()], [[1, true], ['false', 'false', 'false']]);
});

test('Escape closes a dialog, and keeps the key from the rest of the site', async () => {
  const page = await openPanel({ hash: '#classes/3', answer: backend() });
  await openAssign(page);
  const event = { type: 'keydown', key: 'Escape', preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
  page.dialog().dispatchEvent(event);
  await rest();
  assert.ok(page.dialog() === null, 'the dialog is still open');
  assert.deepEqual([event.prevented, event.stopped], [true, true]);
  assert.deepEqual(changes(page), []);
});

test('Escape while a character is being composed is left to the keyboard', async () => {
  const page = await openPanel({ hash: '#classes/3', answer: backend() });
  await openAssign(page);
  page.dialog().dispatchEvent({ type: 'keydown', key: 'Escape', isComposing: true, preventDefault() {}, stopPropagation() {} });
  assert.ok(page.dialog() !== null, 'the dialog closed');
});

test('an error stays until its close button is pressed, and the list is open before the text is added', async () => {
  const page = await openPanel({
    hash: '#classes/3', answer: backend((method) => (method === 'DELETE' ? refusal(500, 'No') : undefined), { 3: results(3, { assignments: [assignment(8)] }) }),
  });
  const region = document.querySelector('.ocs__toasts');
  const list = region.querySelector('[role="alert"]');
  const append = list.append;
  let openWhenAdded = null;
  list.append = function add(...nodes) { openWhenAdded = region.popoverOpen === true; return append.apply(this, nodes); };
  await page.press('Delete Unbox the PC');
  assert.equal(openWhenAdded, true);
  assert.equal(page.alert(), 'No');
  document.querySelector('[aria-label="Close this message"]').focus();
  await page.press('Close this message');
  assert.deepEqual([page.alert(), region.popoverOpen], ['', false]);
  assert.equal(document.activeElement.id, 'admin-panel');
});

test('news that leaves by itself gives the focus to the panel only when its close button had it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { AdminToasts } = await import('../js/admin-toasts.js');
  let moved = 0;
  const toasts = new AdminToasts({ onClose: () => { moved += 1; } });
  document.body.replaceChildren(toasts.element);
  document.activeElement = document.body;
  toasts.say('Saved.');
  t.mock.timers.tick(8000);
  assert.deepEqual([toasts.element.textContent, moved], ['', 0]);
  toasts.say('Saved.');
  toasts.element.querySelector('button').focus();
  t.mock.timers.tick(8000);
  assert.deepEqual([toasts.element.textContent, moved], ['', 1]);
});

test("a header that fails can't leave the last person's data on screen", async () => {
  let ended = false;
  const page = await openPanel({
    hash: '#classes/3', answer: backend(() => (ended ? refusal(401, 'No') : undefined)), onSignedOut: () => { throw new Error('no header'); },
  });
  assert.match(page.text(), /Class 3/);
  ended = true;
  await page.press('Refresh').catch(() => {});
  assert.match(page.text(), /Log in to see the admin panel/);
  assert.doesNotMatch(page.text(), /Class 3/);
});

test('Escape in a search box clears the search first, and keeps the dialog and who was chosen', async () => {
  const accounts = { accounts: ['ada', 'gm'].map((uid) => ({ uid, name: uid, role: 'User', active: true, sections: [] })) };
  const page = await openPanel({ hash: '#classes/3', answer: backend((method, path) => (path === '/api/admin/accounts' ? accounts : undefined)) });
  await page.press('Add learners');
  await page.choose('ada');
  const search = page.dialog().querySelector('[id="admin-learners-search"]');
  const escape = () => page.dialog().dispatchEvent({ type: 'keydown', key: 'Escape', target: search, preventDefault() {}, stopPropagation() {} });
  search.value = 'gm';
  search.oninput();
  escape();
  assert.equal(search.value, '');
  assert.equal(page.dialog().querySelectorAll('.ocs__menu-item').length, 2);
  assert.match(page.dialog().textContent, /1 selected/);
  escape();
  assert.ok(page.dialog() === null, 'the dialog is still open');
});

test('an error is announced as an alert, news is not, and a sign-in that ended tells the header', async () => {
  let status = 500;
  const page = await openPanel({
    hash: '#classes/3', answer: backend((method) => (method === 'DELETE' ? refusal(status, 'No') : undefined), { 3: results(3, { assignments: [assignment(8)] }) }),
  });
  await page.press('Refresh');
  assert.deepEqual([page.toast(), page.alert()], ['Up to date.', '']);
  await page.press('Delete Unbox the PC');
  assert.deepEqual([page.toast(), page.alert()], ['No', 'No']);
  assert.equal(page.signedOut, 0);
  status = 401;
  await page.press('Delete Unbox the PC');
  assert.equal(page.signedOut, 1);
  assert.match(page.text(), /Log in to see the admin panel/);
});

test('leaving a dialog that nothing was refused in asks the backend nothing', async () => {
  const page = await openPanel({ hash: '#classes/3', answer: backend() });
  await openAssign(page);
  const before = page.calls.length;
  await page.press('Cancel', { within: page.dialog() });
  assert.equal(page.calls.length, before);
});

test('trying again after a part of the learners failed sends only the rest, and counts each once', async () => {
  const accounts = Array.from({ length: 150 }, (_, index) => ({
    uid: `s${String(index).padStart(3, '0')}`, name: `S${String(index).padStart(3, '0')}`, role: 'User', active: true, sections: [],
  }));
  const batches = [];
  const page = await openPanel({
    hash: '#classes/3',
    answer: backend((method, path, body) => {
      if (path === '/api/admin/accounts') return { accounts };
      if (method !== 'POST') return undefined;
      batches.push(body.uids.length);
      return batches.length === 2 ? refusal(500, 'The backend answered 500.') : { added: body.uids.map((uid) => ({ uid })), already: [], refused: [] };
    }),
  });
  await page.press('Add learners');
  await page.press('Select all that match', { within: page.dialog() });
  await page.submit();
  assert.match(page.dialog().textContent, /answered 500/);
  await page.submit();
  assert.deepEqual(batches, [100, 50, 50]);
  assert.equal(page.toast(), '150 learners are added.');
});

test('an assignment nobody has any more can still have its note edited', async () => {
  const page = await openPanel({
    hash: '#classes/3', answer: backend(undefined, { 3: results(3, { assignments: [assignment(8, { whole_class: false })] }) }),
  });
  assert.match(page.text(), /Nobody now/);
  await page.press('Edit Unbox the PC');
  page.field('note').value = 'New note';
  await page.submit();
  assert.ok(page.dialog() === null, 'the dialog is still open');
  assert.deepEqual(changes(page), ['PUT /api/vr/assignments/8']);
  assert.equal(page.toast(), 'Unbox the PC is saved.');
});

test("the search in one class doesn't carry over to another, and a refresh keeps it", async () => {
  const classes = { 2: results(2, { rows: [learner('hop'), learner('ada')] }), 3: results(3, { rows: [learner('gm')] }) };
  const page = await openPanel({ hash: '#classes/2', answer: backend(undefined, classes) });
  page.search('learners').value = 'hop';
  await page.press('Refresh');
  assert.equal(page.search('learners').value, 'hop');
  assert.match(page.text(), /Showing 1 of 2/);
  await page.go('classes/3');
  assert.equal(page.search('learners').value, '');
  assert.match(page.text(), /Learner gm/);
});

test('the learner list is hidden until only some learners get the assignment', async () => {
  const page = await openPanel({ hash: '#classes/3', answer: backend() });
  await openAssign(page);
  const listed = () => {
    for (let element = page.dialog().querySelector('.ocs__menu'); element; element = element.parentNode) if (element.hidden) return false;
    return true;
  };
  assert.equal(listed(), false);
  page.field('who').value = 'some';
  page.field('who').onchange();
  assert.equal(listed(), true);
  await page.submit();
  assert.match(page.dialog().textContent, /Choose at least one learner/);
  await page.choose('hop');
  await page.submit();
  assert.deepEqual(changes(page), ['POST /api/vr/classes/3/assignments']);
});

test('someone who is not a teacher gets no Classes tab, and no class is asked for', async () => {
  const page = await openPanel({ hash: '#classes/3', answer: backend(() => refusal(403, 'No')), person: { uid: 'hop' } });
  assert.doesNotMatch(page.text(), /Learners and results/);
  assert.deepEqual(page.calls.filter((call) => call.includes('/api/vr/')), []);
  assert.equal(page.toast(), 'Only teachers and admins can open Classes.');
});
