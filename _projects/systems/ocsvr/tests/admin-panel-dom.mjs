// The admin panel on a stand-in page and a stand-in vr-backend, for the tests that press its buttons.
// It adds what the panel needs to the shared fake DOM (messages/tests/fake-dom.mjs): handler properties such as
// onclick, dialogs, and an address whose changes the page hears about.
import { fakeEvent, installFakeDom, settle } from '../../messages/tests/fake-dom.mjs';

const { document, window } = installFakeDom();
const Element = Object.getPrototypeOf(document.createElement('div'));
const plain = { type: '', name: '', href: '', htmlFor: '', required: false, checked: false, colSpan: 1, rows: 2, min: '', max: '', maxLength: -1, tabIndex: 0, label: '', title: '' };
for (const [name, value] of Object.entries({ ...plain, onclick: null, oninput: null, onchange: null, onkeydown: null, onfocus: null })) {
  Object.defineProperty(Element, name, { value, writable: true, configurable: true });
}
Object.defineProperty(Element, 'isConnected', { get() { return document.contains(this); } });
const dispatch = Element.dispatchEvent;
Element.dispatchEvent = function dispatchEvent(event) {
  event.currentTarget = this;
  this[`on${event.type}`]?.(event);
  return dispatch.call(this, event);
};
Element.focus = function focus() {
  document.activeElement = this;
  this.onfocus?.(fakeEvent('focus'));
};
Element.replaceWith = function replaceWith(node) {
  this.parentNode.insertBefore(node, this);
  this.remove();
};
Element.showPopover = function showPopover() { this.popoverOpen = true; };
Element.hidePopover = function hidePopover() { this.popoverOpen = false; };
Element.showModal = function showModal() { this.open = true; };
Element.close = function close() {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(fakeEvent('close'));
};
document.activeElement = document.body;
document.querySelector = (selector) => document.documentElement.querySelector(selector);
Object.assign(window, { scrollX: 0, scrollY: 0, scrollTo() {}, confirm: () => true, history: { replaceState: (_state, _title, hash) => { address = hash; } } });
let address = '';
window.location = {
  get hash() { return address; },
  set hash(value) { address = `#${value.replace(/^#/, '')}`; window.dispatchEvent(fakeEvent('hashchange')); },
};

const { startAdminPage } = await import('../js/admin-page.js');
console.warn = () => {}; // the panel logs every refusal these tests make

/** Lets the page finish its requests. */
export async function rest() {
  for (let turn = 0; turn < 5; turn += 1) await settle();
}

export { document };

export const refusal = (status, message) => Object.assign(new Error(message), { status, body: { message } });

/**
 * Opens the panel at `hash` for a teacher. `answer(method, path, body)` is what the backend says: a value, or an
 * Error to refuse with. Returns ways to use the page, and `calls`, every request as "METHOD /path".
 */
export async function openPanel({ hash, answer, person = { uid: 'niko', is_teacher: true }, onSignedOut = () => {} }) {
  window.listeners = [];
  address = hash;
  const calls = [];
  const bodies = [];
  const root = document.createElement('div');
  root.className = 'ocsvr-admin';
  document.body.replaceChildren(root);
  const flask = {
    async request(path, { method, body }) {
      calls.push(`${method} ${path}`);
      bodies.push(body);
      const said = path === '/api/id' ? person : await answer(method, path, body);
      if (said instanceof Error) throw said;
      return said;
    },
  };
  const page = { signedOut: 0 };
  await startAdminPage({ root, flask, baseurl: '', onSignedOut: () => { page.signedOut += 1; onSignedOut(); } });
  await rest();

  const all = (tag, within = document.body) => within.querySelectorAll(tag);
  Object.assign(page, {
    calls,
    text: () => document.body.textContent,
    toast: () => root.querySelector('.ocs__toasts')?.querySelector('.ocs__banner-text')?.textContent ?? '',
    alert: () => root.querySelector('[role="alert"]')?.querySelector('.ocs__banner-text')?.textContent ?? '',
    dialog: () => all('dialog')[0] ?? null,
    field: (name) => page.dialog().querySelector(`[id="admin-field-${name}"]`),
    headings: () => all('th').map((heading) => heading.textContent),
    search: (label) => document.body.querySelector(`[id="admin-search-${label}"]`),
    lastBody: () => bodies[bodies.length - 1],
    async go(to) { window.location.hash = to; await rest(); },
    async press(text, { within = document.body, wait = true } = {}) {
      const found = all('button', within).find((element) => (element.getAttribute('aria-label') ?? element.textContent) === text);
      if (!found) throw new Error(`no button "${text}" on the page: ${all('button', within).map((element) => element.textContent).join(', ')}`);
      if (!found.disabled) found.click();
      if (wait) await rest();
    },
    async submit({ wait = true } = {}) {
      all('form', page.dialog())[0].dispatchEvent(fakeEvent('submit'));
      if (wait) await rest();
    },
    async choose(uid) {
      page.dialog().querySelectorAll('.ocs__menu-item').find((row) => row.textContent.includes(uid)).click();
    },
  });
  return page;
}
