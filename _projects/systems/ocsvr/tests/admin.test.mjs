// The admin panel's own rules: what is searched, sorted, filtered and sent.
// Run: node --test _projects/systems/ocsvr/tests/admin.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { filteredAccounts } from '../js/admin-accounts.js';
import { AdminApi } from '../js/admin-api.js';
import { matchingRows, sortedRows } from '../js/admin-elements.js';
import { personaFields, personaFrom } from '../js/admin-personas.js';

const ACCOUNTS = [
  { id: 10, uid: 'hop', name: 'Grace Hopper', role: 'User', active: true },
  { id: 9, uid: 'niko', name: 'Nikola Tesla', role: 'Teacher', active: true },
  { id: 2, uid: 'ada', name: 'ada lovelace', role: 'User', active: false },
];
const ID = { text: (row) => row.id };
const NAME = { text: (row) => row.name };
const uids = (rows) => rows.map((row) => row.uid);

test('search needs every word, in any column and any case', () => {
  assert.deepEqual(uids(matchingRows(ACCOUNTS, [ID, NAME, {}], 'GRACE 10')), ['hop']);
  assert.deepEqual(uids(matchingRows(ACCOUNTS, [ID, NAME], 'grace 9')), []);
  assert.equal(matchingRows(ACCOUNTS, [NAME], '  ').length, 3);
});

test('numbers sort by size and names by letter, both ways, leaving the list alone', () => {
  assert.deepEqual(uids(sortedRows(ACCOUNTS, ID)), ['ada', 'niko', 'hop']);
  assert.deepEqual(uids(sortedRows(ACCOUNTS, NAME)), ['ada', 'hop', 'niko']);
  assert.deepEqual(uids(sortedRows(ACCOUNTS, NAME, true)), ['niko', 'hop', 'ada']);
  assert.deepEqual(uids(ACCOUNTS), ['hop', 'niko', 'ada']);
});

test('status and role filters work alone and together', () => {
  assert.equal(filteredAccounts(ACCOUNTS, { status: '', role: '' }).length, 3);
  assert.deepEqual(uids(filteredAccounts(ACCOUNTS, { status: 'inactive', role: '' })), ['ada']);
  assert.deepEqual(uids(filteredAccounts(ACCOUNTS, { status: 'active', role: 'User' })), ['hop']);
});

test('a persona is unchanged after the dialog opens and saves it', () => {
  const persona = {
    alias: 'indy', category: 'student',
    bio_map: { title: 'Technologist', description: 'Works alone', archetype: ['Introvert', 'Analytical'], personality_type: ['Focused'] },
    empathy_map: { says: ['Look at this', 'I built it'], thinks: [], feels: ['Proud'], does: [] },
  };
  const values = Object.fromEntries(personaFields(persona).map(({ name, value }) => [name, value]));
  assert.deepEqual(personaFrom(values), persona);
});

function fakeFlask(answer) {
  const calls = [];
  return {
    calls,
    baseUrl: 'http://flask.test',
    request: async (path, { method, body }) => {
      calls.push([method, path, body]);
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
}

test('requests go to the routes vr-backend has, with ids made safe for an address', async () => {
  const flask = fakeFlask(null);
  const api = new AdminApi({ flask });
  await api.changeRole('a/b', 'Mentor');
  await api.verify('hop');
  await api.verify('hop', 45);
  await api.resetPassword('hop');
  await api.deleteAccount('hop');
  await api.deleteSection('CSP');
  assert.deepEqual(flask.calls, [
    ['POST', '/api/user/a%2Fb/role', { role: 'Mentor' }],
    ['POST', '/api/user/hop/verify', undefined],
    ['POST', '/api/user/hop/verify', { days: 45 }],
    ['POST', '/api/admin/accounts/hop/reset-password', undefined],
    ['DELETE', '/api/user', { uid: 'hop' }],
    ['DELETE', '/api/section', { abbreviation: 'CSP' }],
  ]);
  assert.equal(api.pictureUrl({ uid: 'hop', pfp: 'hop 1.png' }), 'http://flask.test/uploads/hop/hop%201.png');
  assert.equal(api.pictureUrl({ uid: 'hop', pfp: '' }), null);
});

test("a failure says the backend's reason, its status, or that it can't be reached", async () => {
  const failure = async (details) => {
    const api = new AdminApi({ flask: fakeFlask(Object.assign(new Error('technical'), details)) });
    return api.accounts().then(() => null, (error) => error.message);
  };
  assert.equal(await failure({ status: 403, body: { message: 'Only an Admin can do that' } }), 'Only an Admin can do that');
  assert.equal(await failure({ status: 502, body: '<html>' }), 'The backend answered 502.');
  assert.equal(await failure({ status: 0 }), "Can't reach the OCS VR backend right now.");
});

test('only a 401 means nobody is signed in: a refused change is a 403', async () => {
  const signedOutAfter = async (status) => {
    let signedOut = 0;
    const api = new AdminApi({ flask: fakeFlask(Object.assign(new Error('technical'), { status })), onSignedOut: () => { signedOut += 1; } });
    await assert.rejects(api.accounts());
    return signedOut;
  };
  assert.equal(await signedOutAfter(401), 1);
  assert.equal(await signedOutAfter(403), 0);
  assert.equal(await signedOutAfter(0), 0);
});
