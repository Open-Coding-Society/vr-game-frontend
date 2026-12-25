// The pieces every tab of the admin panel is built from: an element maker, a table that searches and
// sorts, and a dialog that asks for values. Text always goes in as text, never as HTML.

/**
 * An element with its properties and children set. A property the element doesn't have as a plain
 * property (data-*, aria-*, for) is set as an attribute.
 */
export function make(tag, properties = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(properties)) {
    if (value === undefined || value === null) continue;
    if (name in element) element[name] = value;
    else element.setAttribute(name, value);
  }
  element.append(...children.filter((child) => child !== null && child !== undefined));
  return element;
}

/** Text with its line breaks kept, as children for make(). */
export function lines(text) {
  return text.split('\n').flatMap((line, index) => (index ? [document.createElement('br'), line] : [line]));
}

/** `about` names what a repeated button acts on, for a screen reader: "Edit" is read as "Edit hop". */
export function button(text, look, onClick, about) {
  return make('button', {
    type: 'button', className: `ocs__btn small ${look}`.trim(), onclick: onClick, 'aria-label': about ? `${text} ${about}` : null,
  }, text);
}

/** Something that couldn't be loaded, in its place on the page, with a button to try again. */
export function problem(text, tryAgain) {
  return make('div', { className: 'ocs__banner ocs__banner--bad', role: 'status' },
    make('p', { className: 'ocs__banner-text' }, text),
    make('button', {
      type: 'button',
      className: 'ocs__btn ocs__banner-action',
      onclick: (event) => { event.currentTarget.disabled = true; tryAgain(); }, // one click, one try
    }, 'Try again'));
}

/** Rows whose text has every word searched for, in any column. */
export function matchingRows(rows, columns, search) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return rows;
  return rows.filter((row) => {
    const text = columns.map((column) => (column.text ? String(column.text(row) ?? '') : '')).join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** Rows in the order of one column: numbers by size, anything else by its letters, with numbers in it by size. */
export function sortedRows(rows, column, descending = false) {
  const order = (a, b) => {
    const [first, second] = [column.text(a), column.text(b)];
    if (typeof first === 'number' && typeof second === 'number') return first - second;
    return String(first ?? '').localeCompare(String(second ?? ''), undefined, { sensitivity: 'base', numeric: true });
  };
  return [...rows].sort((a, b) => (descending ? -order(a, b) : order(a, b)));
}

/**
 * A table with a search box and headings that sort.
 *
 * Each column is {title, text, show}: `text(row)` is what searching and sorting read, and `show(row)` makes
 * the cell when it is more than that text. A column with no `text`, like the buttons, doesn't sort.
 */
export class AdminTable {
  #columns;
  #empty;
  #rows = [];
  #sort = { index: 0, descending: false };
  #search;
  #headings;
  #body = make('tbody');
  #count = make('p', { className: 'ocs__text', role: 'status' });

  constructor({ label, columns, empty }) {
    this.#columns = columns;
    this.#empty = empty;
    this.#search = make('input', { className: 'ocs__input', type: 'search', id: `admin-search-${label}`, oninput: () => this.#draw() });
    this.#headings = columns.map((column, index) => this.#heading(column, index));
    this.element = make('div', { className: 'ocs__stack' },
      make('div', { className: 'ocs__field' },
        make('label', { className: 'ocs__label', htmlFor: this.#search.id }, `Search ${label}`), this.#search),
      make('div', { className: 'ocs__table-wrap' },
        make('table', { className: 'ocs__table' },
          make('thead', {}, make('tr', {}, ...this.#headings)), this.#body)),
      this.#count);
  }

  show(rows) {
    this.#rows = rows;
    this.#draw();
  }

  #heading(column, index) {
    if (!column.text) return make('th', { scope: 'col' }, column.title);
    return make('th', { scope: 'col' }, make('button', {
      type: 'button',
      className: 'ocsvr-admin__sort',
      onclick: () => {
        this.#sort = { index, descending: this.#sort.index === index && !this.#sort.descending };
        this.#draw();
      },
    }, column.title));
  }

  #draw() {
    const { index, descending } = this.#sort;
    this.#headings.forEach((heading, position) => {
      if (position === index) heading.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
      else heading.removeAttribute('aria-sort');
    });
    const found = sortedRows(matchingRows(this.#rows, this.#columns, this.#search.value), this.#columns[index], descending);
    // The table is empty for a moment while its rows change, which would move a page scrolled down past it.
    const { scrollX, scrollY } = window;
    this.#body.replaceChildren(...found.map((row) => make('tr', {}, ...this.#columns.map((column) => (
      make('td', {}, column.show ? column.show(row) : String(column.text(row) ?? ''))
    )))));
    if (!found.length) this.#body.append(make('tr', {}, make('td', { colSpan: this.#columns.length }, this.#empty)));
    this.#count.textContent = `Showing ${found.length} of ${this.#rows.length}`;
    window.scrollTo(scrollX, scrollY);
  }
}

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

const openDialogs = new Set();

/** Closes every open dialog: what it asked about is no longer on screen. */
export function closeDialogs() {
  [...openDialogs].forEach((dialog) => dialog.close());
}

/**
 * Opens a dialog with one field for each of `fields` ({name, label, value, required, type, min, max, maxLength,
 * lines, options, onChange}) and resolves when it closes. An option can be a group of them: {label, options}. A field
 * can bring its own `control` instead, with an `element` and a `value`. `save(values)` runs on submit: the dialog
 * stays open and shows the reason when that fails. `saved(values)` runs once it has closed. `run` is the panel's
 * run(): when the backend refused a save and the dialog is then left, it loads the tab again, because what is on
 * screen may be out of date. Without `save`, the fields are only shown.
 */
export function openDialog({ title, text, fields = [], saveLabel = 'Save', save, saved, run, wide = false }) {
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
  function tellPanel() {
    const error = refusal;
    refusal = null;
    if (error) run?.(() => { throw error; });
  }

  return new Promise((resolve) => {
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      openDialogs.delete(dialog);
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
        problem.textContent = error.message;
        if (error.cause) refusal = error;
        if (!dialog.isConnected) tellPanel(); // left while it was saving
      } finally {
        saving = false;
        submit.disabled = false;
      }
    });
    // Inside the panel, so the dialog has the panel's font.
    (document.querySelector('.ocsvr-admin') ?? document.body).append(dialog);
    openDialogs.add(dialog);
    dialog.showModal();
  });
}
