// This code was generated using Claude (Anthropic).
/**
 * Sign-in for the OCS VR pages. The game signs students in to vr-backend, and so does this site:
 * config.js's pythonURI is vr-backend, so the website uses the same accounts as the game.
 *
 * - vrURI: that same address, under the name the pages use.
 * - mountVrSignIn(container, onSignedIn): fills an empty container with a small sign-in form
 *   (ocs__field, ocs__label, ocs__input, ocs__btn), posts to vr-backend's /api/authenticate,
 *   and calls onSignedIn() once the sign-in cookie is set.
 */
import { pythonURI, fetchOptions } from '../../api/config.js';

export const vrURI = pythonURI;
export { fetchOptions };

export async function vrSignIn(uid, password) {
  const res = await fetch(`${vrURI}/api/authenticate`, {
    ...fetchOptions,
    method: 'POST',
    headers: { ...(fetchOptions.headers || {}), 'Content-Type': 'application/json' },
    body: JSON.stringify({ uid, password }),
  });
  if (res.ok) return { ok: true, message: '' };
  let message = 'Sign-in failed. Check your user id and password.';
  try {
    const data = await res.json();
    if (data && typeof data.message === 'string') message = data.message;
  } catch (_) { /* keep the default message */ }
  return { ok: false, message };
}

export function mountVrSignIn(container, onSignedIn, lead = 'Sign in with your OCS VR account, the same one you use in the game.') {
  container.replaceChildren();
  const form = document.createElement('form');
  form.className = 'ocs__stack';

  const intro = document.createElement('p');
  intro.className = 'ocs__description';
  intro.textContent = lead;

  const field = (id, label, type, autocomplete) => {
    const wrap = document.createElement('div');
    wrap.className = 'ocs__field';
    const lab = document.createElement('label');
    lab.className = 'ocs__label';
    lab.htmlFor = id;
    lab.textContent = label;
    const input = document.createElement('input');
    input.className = 'ocs__input';
    input.id = id;
    input.type = type;
    input.autocomplete = autocomplete;
    input.required = true;
    wrap.append(lab, input);
    return { wrap, input };
  };
  const uid = field(`${container.id}-uid`, 'User id', 'text', 'username');
  const password = field(`${container.id}-password`, 'Password', 'password', 'current-password');

  const button = document.createElement('button');
  button.type = 'submit';
  button.className = 'ocs__btn pill accent fill';
  button.textContent = 'Sign in';

  const status = document.createElement('p');
  status.className = 'ocs__description';
  status.setAttribute('role', 'status');

  form.append(intro, uid.wrap, password.wrap, button, status);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Signing in...';
    try {
      const result = await vrSignIn(uid.input.value.trim(), password.input.value);
      if (result.ok) {
        password.input.value = '';
        container.hidden = true;
        onSignedIn();
      } else {
        status.textContent = result.message;
      }
    } catch (_) {
      status.textContent = 'Could not reach the OCS VR backend. Try again in a moment.';
    } finally {
      button.disabled = false;
    }
  });
  container.append(form);
  container.hidden = false;
  uid.input.focus();
}
