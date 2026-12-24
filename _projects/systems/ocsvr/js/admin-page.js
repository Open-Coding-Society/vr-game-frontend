// /admin/: signs nobody in itself. It asks vr-backend who is signed in, sends a signed-out visitor to
// /login, and otherwise shows the Classes, Accounts, Sections and Personas tabs. The tab is kept in the address
// (#sections, or #classes/3 for one class), so a tab can be linked and the browser's Back button works.
import { AccountsTab } from './admin-accounts.js';
import { AdminApi } from './admin-api.js';
import { ClassesTab } from './admin-classes.js';
import { make } from './admin-elements.js';
import { PersonasTab } from './admin-personas.js';
import { SectionsTab } from './admin-sections.js';

// A staffOnly tab is left out for anyone who isn't a Teacher or Admin; vr-backend refuses them its requests too.
const TABS = Object.freeze([
  { name: 'classes', title: 'Classes', Tab: ClassesTab, staffOnly: true },
  { name: 'accounts', title: 'Accounts', Tab: AccountsTab },
  { name: 'sections', title: 'Sections', Tab: SectionsTab },
  { name: 'personas', title: 'Personas', Tab: PersonasTab },
]);

export async function startAdminPage({ root, flask, baseurl }) {
  // Also when a sign-in ends while the panel, or one of its dialogs, is open.
  function showLogin() {
    document.querySelectorAll('.ocsvr-admin dialog').forEach((dialog) => dialog.close());
    root.replaceChildren(make('p', { className: 'ocs__text', role: 'status' },
      'Log in to see the admin panel. ', make('a', { href: `${baseurl}/login` }, 'Log in')));
  }
  const api = new AdminApi({ flask, onSignedOut: showLogin });

  let person;
  try {
    person = await api.signedInPerson();
  } catch (error) {
    if (error.cause?.status !== 401) root.replaceChildren(make('p', { className: 'ocs__text', role: 'status' }, error.message));
    return;
  }

  const isStaff = Boolean(person.is_admin || person.is_teacher);
  const tabs = TABS.filter((tab) => isStaff || !tab.staffOnly);
  const panel = make('div', { id: 'admin-panel', role: 'tabpanel', tabIndex: -1 });
  const result = make('div', { className: 'ocsvr-admin__result', role: 'status' });
  const opened = {};
  let current = null;

  const say = (text) => result.replaceChildren(...(text
    ? [make('div', { className: 'ocs__banner ocs__banner--toast' }, make('p', { className: 'ocs__banner-text' }, text))]
    : []));

  // Loading draws the buttons again, so the one that had the keyboard's focus is found by its name.
  async function reload() {
    const nameOf = (element) => element.getAttribute('aria-label') ?? element.textContent;
    const focused = panel.contains(document.activeElement) ? nameOf(document.activeElement) : null;
    await current.load();
    if (focused === null || panel.contains(document.activeElement)) return;
    const again = [...panel.querySelectorAll('button:enabled')].find((element) => nameOf(element) === focused);
    (again ?? panel).focus({ preventScroll: true });
  }

  // One change to the data, then the open tab again with what is saved now.
  async function run(work, done) {
    try {
      await work();
      await reload();
      say(done);
    } catch (error) {
      say(error.message);
    }
  }

  const links = tabs.map(({ name, title }) => make('a', { className: 'ocs__tabs-btn', href: `#${name}`, role: 'tab', 'aria-controls': panel.id }, title));

  async function open(address) {
    const [name, rest] = address.split('/');
    const chosen = tabs.find((tab) => tab.name === name) ?? tabs[0];
    links.forEach((link, index) => link.setAttribute('aria-selected', String(tabs[index] === chosen)));
    opened[chosen.name] ??= new chosen.Tab({ api, run, isAdmin: Boolean(person.is_admin), baseurl });
    current = opened[chosen.name];
    current.open?.(rest);
    panel.replaceChildren(current.element);
    const refused = TABS.find((tab) => tab.name === name && !tabs.includes(tab));
    await run(() => {}, refused ? `Only teachers and admins can open ${refused.title}.` : '');
  }

  root.replaceChildren(
    make('div', { className: 'ocs__tabs' },
      make('div', { className: 'ocs__tabs-list', role: 'tablist', 'aria-label': 'Admin panel' }, ...links)),
    panel, result,
  );
  const openFromAddress = () => open(window.location.hash.slice(1));
  window.addEventListener('hashchange', openFromAddress);
  await openFromAddress();
}
