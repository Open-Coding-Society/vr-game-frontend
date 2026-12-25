// /admin/: signs nobody in itself. It asks vr-backend who is signed in, sends a signed-out visitor to
// /login, and otherwise shows the Classes, Accounts, Sections and Personas tabs. The tab is kept in the address
// (#sections, or #classes/3 for one class), so a tab can be linked and the browser's Back button works.
import { AccountsTab } from './admin-accounts.js';
import { AdminApi } from './admin-api.js';
import { ClassesTab } from './admin-classes.js';
import { AdminDialogs } from './admin-dialog.js';
import { PersonasTab } from './admin-personas.js';
import { SectionsTab } from './admin-sections.js';
import { AdminToasts } from './admin-toasts.js';
import { make, problem } from './dom.js';

// A staffOnly tab is left out for anyone who isn't a Teacher or Admin; vr-backend refuses them its requests too.
const TABS = Object.freeze([
  { name: 'classes', title: 'Classes', Tab: ClassesTab, staffOnly: true },
  { name: 'accounts', title: 'Accounts', Tab: AccountsTab },
  { name: 'sections', title: 'Sections', Tab: SectionsTab },
  { name: 'personas', title: 'Personas', Tab: PersonasTab },
]);

/**
 * @param {object} options
 * @param {HTMLElement} options.root where the panel goes
 * @param {object} options.flask Login's Backend for vr-backend
 * @param {string} options.baseurl the site's folder
 * @param {Function} [options.onSignedOut] called when nobody is signed in any more, for the site header
 */
export async function startAdminPage({ root, flask, baseurl, onSignedOut = () => {} }) {
  const dialogs = new AdminDialogs({ host: root, run });

  // Also when a sign-in ends while the panel, or one of its dialogs, is open.
  function showLogin() {
    dialogs.closeAll();
    root.replaceChildren(make('p', { className: 'ocs__text', role: 'status' },
      'Log in to see the admin panel. ', make('a', { href: `${baseurl}/login` }, 'Log in')));
    onSignedOut(); // last, so nothing that fails in the header can leave somebody's data on screen
  }
  const api = new AdminApi({ flask, onSignedOut: showLogin });

  let person;
  try {
    person = await api.signedInPerson();
  } catch (error) {
    if (error.status !== 401) {
      console.warn('Admin panel: could not load the account', error);
      root.replaceChildren(problem(error.message, () => startAdminPage({ root, flask, baseurl, onSignedOut })));
    }
    return;
  }

  const isStaff = Boolean(person.is_admin || person.is_teacher);
  const tabs = TABS.filter((tab) => isStaff || !tab.staffOnly);
  const panel = make('div', { id: 'admin-panel', role: 'tabpanel', tabIndex: -1 });
  const toasts = new AdminToasts({ onClose: () => panel.focus({ preventScroll: true }) });
  const opened = {};
  let current = null;

  // Loading draws the buttons again, so the one that had the keyboard's focus is found by its name.
  // False when the tab couldn't load and already says why in its own place.
  async function reload() {
    const nameOf = (element) => element.getAttribute('aria-label') ?? element.textContent;
    const focused = panel.contains(document.activeElement) ? nameOf(document.activeElement) : null;
    const loaded = await current.load();
    if (focused !== null && !panel.contains(document.activeElement)) {
      const again = [...panel.querySelectorAll('button')].find((element) => !element.disabled && nameOf(element) === focused);
      (again ?? panel).focus({ preventScroll: true });
    }
    return loaded !== false;
  }

  // One change to the data, then the open tab again with what is saved now, also when the change was refused:
  // then what is on screen may be out of date. `stays` keeps the message on screen, and `needsLoad` leaves it out
  // when the tab couldn't load, for a refresh, where loading is all there was to do.
  async function run(work, done, { stays = false, needsLoad = false } = {}) {
    let failure = null;
    let loaded = false;
    try {
      await work();
    } catch (error) {
      failure = error;
    }
    try {
      loaded = panel.isConnected && await reload();
    } catch (error) {
      failure ??= error;
    }
    if (failure) {
      if (failure.status !== 401) console.warn('Admin panel: a change or a load failed', failure);
      toasts.say(failure.message, { error: true });
    } else if (done && (loaded || !needsLoad)) toasts.say(done, { stays });
    else toasts.clear();
  }

  const links = tabs.map(({ name, title }) => make('a', { className: 'ocs__tabs-btn', href: `#${name}`, role: 'tab', 'aria-controls': panel.id }, title));

  async function open(address) {
    const [name, rest] = address.split('/');
    const chosen = tabs.find((tab) => tab.name === name) ?? tabs[0];
    links.forEach((link, index) => link.setAttribute('aria-selected', String(tabs[index] === chosen)));
    opened[chosen.name] ??= new chosen.Tab({ api, run, dialogs, isAdmin: Boolean(person.is_admin), baseurl });
    current = opened[chosen.name];
    current.open?.(rest);
    panel.replaceChildren(current.element);
    const refused = TABS.find((tab) => tab.name === name && !tabs.includes(tab));
    await run(() => {});
    if (refused) toasts.say(`Only teachers and admins can open ${refused.title}.`, { error: true });
  }

  root.replaceChildren(
    make('div', { className: 'ocs__tabs' },
      make('div', { className: 'ocs__tabs-list', role: 'tablist', 'aria-label': 'Admin panel' }, ...links)),
    panel, toasts.element,
  );
  const openFromAddress = () => open(window.location.hash.slice(1));
  window.addEventListener('hashchange', async () => {
    dialogs.closeAll(); // the browser's Back button leaves a dialog open over another view
    await openFromAddress();
    // What had the focus may be gone with the last view. The keyboard goes on from the new one, not from the top.
    if (document.activeElement === document.body) panel.focus({ preventScroll: true });
  });
  await openFromAddress();
}
