// The admin panel's dialogs: they ask for values, save them and say what went wrong.
import { make } from './dom.js';

function control(field) {
  const shared = { id: `admin-field-${field.name}`, name: field.name, required: Boolean(field.required), className: 'ocs__input' };
  const choice = (option) => (option.options
    ? make('optgroup', { label: option.label }, ...option.options.map(choice))
    : make('option', { value: option.value ?? option }, option.label ?? option));
  if (field.options) {
    const select = make('select', { ...shared, onchange: () => field.onChange?.(select.value) }, ...field.options.map(choice));
    select.value = field.value ?? select.value;
    return select;
  }
  if (field.lines) return make('textarea', { ...shared, rows: field.lines, maxLength: field.maxLength, value: field.value ?? '' });
  return make('input', {
    ...shared, type: field.type ?? 'text', min: field.min, max: field.max, maxLength: field.maxLength, value: field.value ?? '',
  });
}

/** The panel's dialogs. `host` is the element they open in, and `run` is the panel's run(). */
export class AdminDialogs {
  #host;
  #run;
  #open = new Set();

  constructor({ host, run }) {
    this.#host = host;
    this.#run = run;
  }

  /** Closes every open dialog: what it asked about is no longer on screen. */
  closeAll() {
    [...this.#open].forEach((dialog) => dialog.close());
  }

  /**
   * Opens a dialog with one field for each of `fields` ({name, label, value, required, type, min, max, maxLength,
   * lines, options, onChange}) and resolves when it closes. An option can be a group of them: {label, options}. A
   * field can bring its own `control` instead, with an `element` and a `value`. `save(values)` runs on submit: the
   * dialog stays open and shows the reason when that fails. `saved(values)` runs once it has closed. When the backend
   * refused a save and the dialog is then left, the panel loads the tab again, because what is on screen may be out
   * of date. Without `save`, the fields are only shown.
   */
  open({ title, text, fields = [], saveLabel = 'Save', save, saved, wide = false }) {
    const problem = make('p', { className: 'ocs__text', role: 'alert' });
    const controls = fields.map((field) => field.control ?? control(field));
    if (!save) controls.forEach((element) => { element.disabled = true; });
    const submit = save ? make('button', { type: 'submit', className: 'ocs__btn medium accent fill' }, saveLabel) : null;
    const close = make('button', { type: 'button', className: 'ocs__btn medium' }, save ? 'Cancel' : 'Close');
    const form = make('form', { className: 'ocs__stack' },
      text ? make('p', { className: 'ocs__text' }, text) : null,
      ...fields.map((field, index) => (field.control
        ? field.control.element
        : make('div', { className: 'ocs__field' },
          make('label', { className: 'ocs__label', htmlFor: controls[index].id }, field.label), controls[index]))),
      problem,
      make('div', { className: 'ocs__modal-actions' }, close, submit));
    const dialog = make('dialog', { className: `ocs__modal-card${wide ? ' ocs__modal-card--wide' : ''}`, 'aria-labelledby': 'admin-dialog-title' },
      make('div', { className: 'ocs__modal-header' }, make('h3', { className: 'ocs__modal-title ocs__truncate', id: 'admin-dialog-title', title }, title)),
      form);

    let saving = false;
    let refusal = null; // the backend's last refusal, until the panel has been told
    const tellPanel = () => {
      const error = refusal;
      refusal = null;
      if (error) this.#run(() => { throw error; });
    };

    return new Promise((resolve) => {
      close.addEventListener('click', () => dialog.close());
      // Here, before a shortcut of the whole site can take the key.
      dialog.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || event.isComposing) return; // while composing, Escape belongs to the keyboard
        event.preventDefault();
        event.stopPropagation();
        const { target } = event;
        if (target?.type === 'search' && target.value) { // first the search, and what was chosen stays
          target.value = '';
          target.oninput?.();
        } else dialog.close();
      }, { capture: true });
      dialog.addEventListener('close', () => {
        this.#open.delete(dialog);
        dialog.remove();
        if (!saving) tellPanel();
        resolve();
      });
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        submit.disabled = true;
        problem.textContent = '';
        saving = true;
        try {
          const values = Object.fromEntries(controls.map((element, index) => [fields[index].name, element.value]));
          await save(values);
          refusal = null; // saving loads the tab again anyway
          dialog.close();
          saved?.(values);
        } catch (error) {
          console.warn(`Admin panel: "${title}" was not saved`, error);
          problem.textContent = error.message;
          if (error.cause) refusal = error; // it came from a request, not from a check in the dialog
          if (!dialog.isConnected) tellPanel(); // left while it was saving
        } finally {
          saving = false;
          submit.disabled = false;
        }
      });
      this.#host.append(dialog);
      this.#open.add(dialog);
      dialog.showModal();
    });
  }
}
