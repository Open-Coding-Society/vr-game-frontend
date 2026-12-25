// Choosing people in a dialog: a search box over a list of tick boxes. The admin panel's Classes tab uses it to
// add learners to a class and to give an assignment to some of them.
import { make, matchingRows } from './admin-elements.js';

const COLUMNS = Object.freeze([{ text: (person) => person.name }, { text: (person) => person.uid }]);
const SHOWN = 100; // a longer list is narrowed with the search box

/** Everyone the search and the chosen course section leave. */
export function matchingPeople(people, search, section = '') {
  return matchingRows(people, COLUMNS, search).filter((person) => !section || person.sections?.includes(section));
}

export class PeoplePicker {
  #people;
  #chosen;
  #search;
  #section = null;
  #list;
  #count = make('p', { className: 'ocs__text', role: 'status' });

  /**
   * @param {object} options
   * @param {string} options.name makes the ids of its fields
   * @param {object[]} options.people {uid, name, sections}, in the order to show them
   * @param {string[]} [options.chosen] the uids ticked at first
   * @param {string} options.empty what to say when there is nobody to choose
   */
  constructor({ name, people, chosen = [], empty }) {
    this.#people = people;
    this.#chosen = new Set(chosen);
    this.#search = make('input', {
      className: 'ocs__input',
      type: 'search',
      id: `${name}-search`,
      oninput: () => this.#draw(),
      // Enter in a form's field sends the form, and here it is only the end of a search.
      onkeydown: (event) => { if (event.key === 'Enter') event.preventDefault(); },
    });
    this.#list = make('div', { className: 'ocs__menu', role: 'group', 'aria-label': 'People' });
    this.element = make('div', { className: 'ocs__stack' });
    if (!people.length) {
      this.element.append(make('p', { className: 'ocs__text' }, empty));
      return;
    }
    const fields = make('div', { className: 'ocsvr-admin__row' },
      make('div', { className: 'ocs__field' }, make('label', { className: 'ocs__label', htmlFor: this.#search.id }, 'Search by name or user ID'), this.#search));
    const sections = [...new Set(people.flatMap((person) => person.sections ?? []))].sort();
    if (sections.length) {
      this.#section = make('select', { className: 'ocs__input', id: `${name}-section`, onchange: () => this.#draw() },
        make('option', { value: '' }, 'All'), ...sections.map((section) => make('option', { value: section }, section)));
      fields.append(make('div', { className: 'ocs__field' },
        make('label', { className: 'ocs__label', htmlFor: this.#section.id }, 'Course section'), this.#section));
    }
    this.element.append(fields, this.#list, make('div', { className: 'ocs__links' },
      make('button', { type: 'button', className: 'ocs__btn small', onclick: () => this.#tickMatches(true) }, 'Select all that match'),
      make('button', { type: 'button', className: 'ocs__btn small', onclick: () => this.#tickMatches(false) }, 'Clear')), this.#count);
    this.#draw();
  }

  /** The ticked uids, in the list's order. */
  get value() {
    return this.#people.map((person) => person.uid).filter((uid) => this.#chosen.has(uid));
  }

  #matches() {
    return matchingPeople(this.#people, this.#search.value, this.#section?.value);
  }

  #tickMatches(ticked) {
    if (ticked) this.#matches().forEach((person) => this.#chosen.add(person.uid));
    else this.#chosen.clear();
    this.#draw();
  }

  #draw() {
    const found = this.#matches();
    this.#list.replaceChildren(...found.slice(0, SHOWN).map((person) => make('label', { className: 'ocs__menu-item' },
      make('input', {
        type: 'checkbox',
        checked: this.#chosen.has(person.uid),
        onchange: (event) => {
          if (event.target.checked) this.#chosen.add(person.uid);
          else this.#chosen.delete(person.uid);
          this.#showCount();
        },
      }),
      make('strong', { className: 'ocs__menu-name' }, person.name),
      make('em', { className: 'ocs__menu-hint' }, person.uid))));
    if (!found.length) this.#list.append(make('em', { className: 'ocs__menu-foot' }, 'Nobody matches.'));
    else if (found.length > SHOWN) this.#list.append(make('em', { className: 'ocs__menu-foot' }, `${found.length - SHOWN} more. Search to narrow the list.`));
    this.#showCount();
  }

  #showCount() {
    this.#count.textContent = `${this.#chosen.size} selected`;
  }
}
