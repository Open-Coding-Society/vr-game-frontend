// /admin/: signs nobody in itself. It asks vr-backend who is signed in, sends a signed-out visitor to
// /login, and otherwise shows the Accounts, Sections and Personas tabs. The tab is kept in the address
// (#sections), so a tab can be linked and the browser's Back button works.
import { AccountsTab } from './admin-accounts.js';
import { AdminApi } from './admin-api.js';
import { make } from './admin-elements.js';
import { PersonasTab } from './admin-personas.js';
import { SectionsTab } from './admin-sections.js';

const TABS = Object.freeze([
  { name: 'accounts', title: 'Accounts', Tab: AccountsTab },
  { name: 'sections', title: 'Sections', Tab: SectionsTab },
  { name: 'personas', title: 'Personas', Tab: PersonasTab },
]);

export async function startAdminPage({ root, session, flask, baseurl }) {
  const message = make('p', { className: 'ocs__text', role: 'status' }, 'Loading…');
  root.replaceChildren(message);

  const person = await session.currentUser();
  if (!person) {
    message.replaceChildren('Log in to see the admin panel. ', make('a', { href: `${baseurl}/login` }, 'Log in'));
    return;
  }

  const api = new AdminApi({ flask });
  const panel = make('div', { id: 'admin-panel', role: 'tabpanel' });
  const opened = {};
  let current = null;

  // One change to the data, then the open tab again with what is saved now.
  async function run(work, done) {
    try {
      await work();
      await current.load();
      message.textContent = done;
    } catch (error) {
      message.textContent = error.message;
    }
  }

  const links = TABS.map(({ name, title }) => make('a', { className: 'ocs__tabs-btn', href: `#${name}`, role: 'tab', 'aria-controls': panel.id }, title));

  async function open(name) {
    const chosen = TABS.find((tab) => tab.name === name) ?? TABS[0];
    links.forEach((link, index) => link.setAttribute('aria-selected', String(TABS[index] === chosen)));
    opened[chosen.name] ??= new chosen.Tab({ api, run, isAdmin: Boolean(person.is_admin) });
    current = opened[chosen.name];
    panel.replaceChildren(current.element);
    await run(() => {}, '');
  }

  root.replaceChildren(
    make('div', { className: 'ocs__tabs' },
      make('div', { className: 'ocs__tabs-list', role: 'tablist', 'aria-label': 'Admin panel' }, ...links)),
    message, panel,
  );
  const openFromAddress = () => open(window.location.hash.slice(1));
  window.addEventListener('hashchange', openFromAddress);
  await openFromAddress();
}
