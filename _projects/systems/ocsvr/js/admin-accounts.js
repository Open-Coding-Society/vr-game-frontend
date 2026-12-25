// The admin panel's Accounts tab: the Guest Window, the account list with its filters, and each account's
// buttons. vr-backend says which buttons an account gets (its `actions`) and checks again on every request.
import { AdminTable } from './admin-table.js';
import { button, make } from './dom.js';

const STATES = Object.freeze({
  active_verified: { text: 'Active', pill: 'good' },
  active_verification_required: { text: 'Active, verification required', pill: 'warn' },
  inactive: { text: 'Inactive', pill: 'neutral' },
});
const STATUS_FILTERS = Object.freeze([
  { value: '', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' },
]);

/** Accounts with a chosen status ('active' or 'inactive') and role; an empty choice lets every one through. */
export function filteredAccounts(accounts, { status, role }) {
  return accounts.filter((account) => (
    (!status || account.active === (status === 'active')) && (!role || account.role === role)
  ));
}

export class AccountsTab {
  #api;
  #run;
  #dialogs;
  #data = null;
  #guestWindow = make('section', { className: 'ocs__card ocs__stack' });
  #filters = make('div', { className: 'ocsvr-admin__row' });
  #status = make('select', { className: 'ocs__input', id: 'admin-status', onchange: () => this.#showRows() });
  #role = make('select', { className: 'ocs__input', id: 'admin-role', onchange: () => this.#showRows() });
  #table;

  /** `run(work, done)` does one change, reloads the tab and says `done`, or says why it failed. */
  constructor({ api, run, dialogs }) {
    this.#api = api;
    this.#run = run;
    this.#dialogs = dialogs;
    this.#status.append(...STATUS_FILTERS.map(({ value, label }) => make('option', { value }, label)));
    this.#filters.append(
      make('div', { className: 'ocs__field' }, make('label', { className: 'ocs__label', htmlFor: 'admin-status' }, 'Status'), this.#status),
      make('div', { className: 'ocs__field' }, make('label', { className: 'ocs__label', htmlFor: 'admin-role' }, 'Role'), this.#role),
    );
    this.#table = new AdminTable({
      label: 'accounts',
      empty: 'No account matches.',
      columns: [
        { title: 'ID', text: (account) => account.id },
        { title: 'UID', text: (account) => account.uid },
        { title: 'Name', text: (account) => account.name },
        { title: 'Email', text: (account) => account.email },
        { title: 'Role', text: (account) => account.role },
        { title: 'Status', text: (account) => STATES[account.verification_state].text, show: (account) => this.#statePill(account) },
        { title: 'Picture', show: (account) => this.#picture(account) },
        { title: 'Courses', text: (account) => account.sections.join(', ') },
        { title: 'Actions', show: (account) => this.#buttons(account) },
      ],
    });
    this.element = make('div', { className: 'ocs__stack ocs__stack--wide' }, this.#table.element);
  }

  async load() {
    this.#data = await this.#api.accounts();
    if (this.#data.is_staff) {
      this.#showGuestWindow();
      this.#showRoles();
      if (!this.#filters.isConnected) this.element.prepend(this.#guestWindow, this.#filters);
    }
    this.#showRows();
  }

  #showRows() {
    this.#table.show(filteredAccounts(this.#data.accounts, { status: this.#status.value, role: this.#role.value }));
  }

  #showRoles() {
    const chosen = this.#role.value;
    const roles = [...new Set(this.#data.accounts.map((account) => account.role))].sort();
    this.#role.replaceChildren(make('option', { value: '' }, 'All'), ...roles.map((role) => make('option', { value: role }, role)));
    this.#role.value = roles.includes(chosen) ? chosen : '';
  }

  #showGuestWindow() {
    const { closes_at: closesAt, max_minutes: longest } = this.#data.guest_window;
    const minutes = make('input', {
      className: 'ocs__input', id: 'admin-guest-minutes', type: 'number', min: 1, max: longest, value: Math.min(60, longest),
    });
    const close = button('Close', '', () => this.#run(() => this.#api.closeGuestWindow(), 'The Guest Window is closed.'), 'the Guest Window');
    close.disabled = !closesAt;
    this.#guestWindow.replaceChildren(
      make('h2', { className: 'ocs__section-title' }, 'Guest Window'),
      make('p', { className: 'ocs__text' }, closesAt
        ? `Open until ${new Date(closesAt).toLocaleTimeString()}.`
        : 'Closed. Guests cannot sign up or come back.'),
      make('div', { className: 'ocsvr-admin__row' },
        make('div', { className: 'ocs__field' },
          make('label', { className: 'ocs__label', htmlFor: minutes.id }, `Minutes to open for (up to ${longest})`), minutes),
        button('Open', 'alert-green fill', () => this.#run(() => this.#api.openGuestWindow(Number(minutes.value)), 'The Guest Window is open.'), 'the Guest Window'),
        close,
        button('Disable all guests now', 'alert-red', () => {
          if (!window.confirm('Close the Guest Window and make every guest inactive now?')) return;
          this.#run(() => this.#api.disableGuests(), 'Every guest is inactive.');
        })),
    );
  }

  #statePill(account) {
    const state = STATES[account.verification_state];
    return make('b', { className: `ocs__status-pill ocs__status-pill--${state.pill}` }, state.text);
  }

  // Someone with no picture, or whose picture is gone from the server, shows as initials.
  #picture(account) {
    const letters = account.name.split(/\s+/).map((word) => word[0] ?? '').join('').slice(0, 2).toUpperCase();
    const initials = make('abbr', { className: 'ocs__avatar', title: account.name }, letters);
    const url = this.#api.pictureUrl(account);
    if (!url) return initials;
    const picture = make('img', {
      className: 'ocs__image-frame', src: url, alt: `${account.name}'s picture`, width: 48, height: 48, loading: 'lazy',
    });
    picture.addEventListener('error', () => picture.replaceWith(initials), { once: true });
    return picture;
  }

  #buttons(account) {
    const { uid, actions } = account;
    const buttons = make('div', { className: 'ocs__links' });
    const add = (allowed, text, look, onClick) => { if (allowed) buttons.append(button(text, look, onClick, uid)); };
    add(actions.change_role, 'Edit', 'accent', () => this.#changeRole(account));
    add(actions.verify, account.active ? 'Verify' : 'Activate', 'alert-green', () => this.#verify(account));
    add(actions.deactivate, 'Deactivate', '', () => {
      if (!window.confirm(`Deactivate ${uid}? They will be blocked until verified again.`)) return;
      this.#run(() => this.#api.deactivate(uid), `${uid} is inactive.`);
    });
    add(actions.delete, 'Delete', 'alert-red', () => {
      if (!window.confirm(`Delete ${uid} and everything saved on the account? This can't be undone.`)) return;
      this.#run(() => this.#api.deleteAccount(uid), `${uid} is deleted.`);
    });
    add(actions.reset_password, 'Reset password', 'alert-yellow', () => {
      if (!window.confirm(`Set ${uid}'s password back to the default? They will be signed out.`)) return;
      this.#run(() => this.#api.resetPassword(uid), `${uid}'s password is the default one again.`);
    });
    return buttons;
  }

  #changeRole({ uid, role }) {
    return this.#dialogs.open({
      title: `Change ${uid}'s role`,
      fields: [{ name: 'role', label: 'New role', value: role, options: this.#data.role_options }],
      save: (values) => this.#api.changeRole(uid, values.role),
      saved: (values) => this.#run(() => {}, `${uid} is now ${values.role}.`),
    });
  }

  #verify({ uid, actions }) {
    const done = `${uid} is verified.`;
    if (!actions.verify_prompt_days) return this.#run(() => this.#api.verify(uid), done);
    return this.#dialogs.open({
      title: `Verify ${uid}`,
      fields: [{ name: 'days', label: 'Days until they must be verified again', type: 'number', min: 1, value: actions.verify_prompt_days, required: true }],
      saveLabel: 'Verify',
      save: (values) => this.#api.verify(uid, Number(values.days)),
      saved: () => this.#run(() => {}, done),
    });
  }
}
