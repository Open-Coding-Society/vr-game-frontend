// The admin panel's requests to vr-backend, made through Login's Backend. Each one resolves with the answer's
// JSON and rejects with an Error whose message is ready to show.
export class AdminApi {
  #flask;
  #onSignedOut;

  /**
   * @param {object} options
   * @param {object} options.flask Login's Backend for vr-backend
   * @param {Function} [options.onSignedOut] called when a request is refused because nobody is signed in any more
   */
  constructor({ flask, onSignedOut = () => {} }) {
    this.#flask = flask;
    this.#onSignedOut = onSignedOut;
  }

  async #request(method, path, body) {
    try {
      return await this.#flask.request(path, { method, body });
    } catch (error) {
      if (error.status === 401) this.#onSignedOut();
      const reason = error.status ? error.body?.message || `The backend answered ${error.status}.` : "Can't reach the OCS VR backend right now.";
      throw new Error(reason, { cause: error });
    }
  }

  #account(uid, action, body) {
    return this.#request('POST', `/api/user/${encodeURIComponent(uid)}/${action}`, body);
  }

  signedInPerson() { return this.#request('GET', '/api/id'); }

  accounts() { return this.#request('GET', '/api/admin/accounts'); }
  changeRole(uid, role) { return this.#account(uid, 'role', { role }); }
  /** days is left out for an account whose verification period is fixed. */
  verify(uid, days) { return this.#account(uid, 'verify', days === undefined ? undefined : { days }); }
  deactivate(uid) { return this.#account(uid, 'deactivate'); }
  deleteAccount(uid) { return this.#request('DELETE', '/api/user', { uid }); }
  resetPassword(uid) { return this.#request('POST', `/api/admin/accounts/${encodeURIComponent(uid)}/reset-password`); }
  pictureUrl({ uid, pfp }) {
    return pfp ? `${this.#flask.baseUrl}/uploads/${encodeURIComponent(uid)}/${encodeURIComponent(pfp)}` : null;
  }

  openGuestWindow(minutes) { return this.#request('POST', '/api/guest/window', { minutes }); }
  closeGuestWindow() { return this.#request('DELETE', '/api/guest/window'); }
  disableGuests() { return this.#request('POST', '/api/guest/disable'); }

  sections() { return this.#request('GET', '/api/section'); }
  addSection(section) { return this.#request('POST', '/api/section', section); }
  editSection(section) { return this.#request('PUT', '/api/section', section); }
  deleteSection(abbreviation) { return this.#request('DELETE', '/api/section', { abbreviation }); }

  personas() { return this.#request('GET', '/api/persona'); }
  addPersona(persona) { return this.#request('POST', '/api/persona/create', persona); }
  editPersona(id, persona) { return this.#request('PUT', `/api/persona/update/${id}`, persona); }
  deletePersona(id) { return this.#request('DELETE', `/api/persona/delete/${id}`); }
}
