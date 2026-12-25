// The admin panel's messages, in the shared ocs__toasts region: news in one list, errors in the other.
import { button, make } from './dom.js';

const STAYS_MS = 8000;

export class AdminToasts {
  #news = make('ol', { role: 'status' });
  #errors = make('ol', { role: 'alert' });
  #open = false;
  #clearing;
  #onClose;

  /** `onClose` runs after the close button, which had the focus, is gone. */
  constructor({ onClose }) {
    this.#onClose = onClose;
    this.element = make('section', { className: 'ocs__toasts', popover: 'manual', 'aria-label': 'Notifications' }, this.#news, this.#errors);
  }

  /** Shows one message in place of the last one. An error stays, and so does news with `stays`. */
  say(text, { error = false, stays = error } = {}) {
    this.clear();
    if (!this.element.isConnected) return; // signed out meanwhile
    // Open first: a screen reader announces only what is added to a list that is already on the page.
    this.element.showPopover();
    this.#open = true;
    const close = button('Close', '', () => { this.clear(); this.#onClose(); }, 'this message');
    close.classList.add('ocs__banner-close');
    (error ? this.#errors : this.#news).append(
      make('li', { className: 'ocs__banner ocs__banner--toast' }, make('p', { className: 'ocs__banner-text' }, text), close));
    if (!stays) this.#clearing = setTimeout(() => this.clear(), STAYS_MS);
  }

  clear() {
    clearTimeout(this.#clearing);
    this.#news.replaceChildren();
    this.#errors.replaceChildren();
    if (this.#open && this.element.isConnected) this.element.hidePopover();
    this.#open = false;
  }
}
