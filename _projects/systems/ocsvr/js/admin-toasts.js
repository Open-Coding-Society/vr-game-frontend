// The admin panel's messages, in the shared ocs__toasts region: news in one list, errors in the other.
import { make } from './dom.js';

const STAYS_MS = 8000;

export class AdminToasts {
  #news = make('ol', { role: 'status' });
  #errors = make('ol', { role: 'alert' });
  #open = false;
  #clearing;

  constructor() {
    this.element = make('section', { className: 'ocs__toasts', popover: 'manual', 'aria-label': 'Notifications' }, this.#news, this.#errors);
  }

  /** Shows one message in place of the last one. An error stays, and so does news with `stays`. */
  say(text, { error = false, stays = error } = {}) {
    this.clear();
    if (!this.element.isConnected) return; // signed out meanwhile
    (error ? this.#errors : this.#news).append(
      make('li', { className: 'ocs__banner ocs__banner--toast' }, make('p', { className: 'ocs__banner-text' }, text)));
    this.element.showPopover();
    this.#open = true;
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
