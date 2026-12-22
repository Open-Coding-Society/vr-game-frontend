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

const isSignedOut = (error) => [401, 403].includes(error.cause?.status);

export async function startAdminPage({ root, flask, baseurl }) {
  const api = new AdminApi({ flask });
  const showLogin = () => root.replaceChildren(make('p', { className: 'ocs__text', role: 'status' },
    'Log in to see the admin panel. ', make('a', { href: `${baseurl}/login` }, 'Log in')));

  let person;
  try {
    person = await api.signedInPerson();
  } catch (error) {
    if (isSignedOut(error)) showLogin();
    else root.replaceChildren(make('p', { className: 'ocs__text', role: 'status' }, error.message));
    return;
  }

  const panel = make('div', { id: 'admin-panel', role: 'tabpanel', tabIndex: -1 });
  const result = make('div', { className: 'ocsvr-admin__result', role: 'status' });
  const opened = {};
  let current = null;

  const say = (text) => result.replaceChildren(...(text
    ? [make('div', { className: 'ocs__banner ocs__banner--toast' }, make('p', { className: 'ocs__banner-text' }, text))]
    : []));

  // Loading draws the rows again. The page is put back where it was, and the button that had the keyboard's
  // focus is found by its name.
  async function reload() {
    const label = document.activeElement?.getAttribute('aria-label');
    const hadFocus = panel.contains(document.activeElement);
    const { scrollX, scrollY } = window;
    await current.load();
    window.scrollTo(scrollX, scrollY);
    if (!hadFocus || panel.contains(document.activeElement)) return;
    const again = [...panel.querySelectorAll('button')].find((element) => label && element.getAttribute('aria-label') === label);
    (again ?? panel).focus({ preventScroll: true });
  }

  // One change to the data, then the open tab again with what is saved now.
  async function run(work, done) {
    try {
      await work();
      await reload();
      say(done);
    } catch (error) {
      // A sign-in can end while the panel is open. A refused change is also a 403, so only a 401 means that.
      if (error.cause?.status === 401) showLogin();
      else say(error.message);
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
    panel, result,
  );
  const openFromAddress = () => open(window.location.hash.slice(1));
  window.addEventListener('hashchange', openFromAddress);
  await openFromAddress();
}
