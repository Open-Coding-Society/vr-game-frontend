// The admin panel's Sections tab: the course sections an account can belong to. An Admin adds, edits and
// deletes them; everyone else sees the list.
import { AdminTable } from './admin-table.js';
import { button, make } from './dom.js';

const fieldsFor = (section = {}) => [
  { name: 'name', label: 'Name', value: section.name, required: true },
  { name: 'abbreviation', label: 'Abbreviation', value: section.abbreviation, required: true },
];

export class SectionsTab {
  #api;
  #run;
  #dialogs;
  #isAdmin;
  #table;

  constructor({ api, run, dialogs, isAdmin }) {
    this.#api = api;
    this.#run = run;
    this.#dialogs = dialogs;
    this.#isAdmin = isAdmin;
    const columns = [
      { title: 'ID', text: (section) => section.id },
      { title: 'Abbreviation', text: (section) => section.abbreviation },
      { title: 'Name', text: (section) => section.name },
    ];
    if (isAdmin) columns.push({ title: 'Actions', show: (section) => this.#buttons(section) });
    this.#table = new AdminTable({ label: 'sections', empty: 'No section matches.', columns });
    this.element = make('div', { className: 'ocs__stack' }, this.#table.element);
    if (isAdmin) {
      this.element.append(make('div', { className: 'ocs__links' }, button('Add new section', 'alert-green fill', () => this.#add())));
    }
  }

  async load() {
    this.#table.show(await this.#api.sections());
  }

  #add() {
    return this.#dialogs.open({
      title: 'Add new section',
      fields: fieldsFor(),
      save: (values) => this.#api.addSection(values),
      saved: (values) => this.#run(() => {}, `${values.abbreviation} is added.`),
    });
  }

  #edit(section) {
    return this.#dialogs.open({
      title: `Edit ${section.abbreviation}`,
      fields: fieldsFor(section),
      save: (values) => this.#api.editSection({ id: section.id, ...values }),
      saved: (values) => this.#run(() => {}, `${values.abbreviation} is saved.`),
    });
  }

  #buttons(section) {
    return make('div', { className: 'ocs__links' },
      button('Edit', 'accent', () => this.#edit(section), section.abbreviation),
      button('Delete', 'alert-red', () => {
        if (!window.confirm(`Delete the section ${section.name}?`)) return;
        this.#run(() => this.#api.deleteSection(section.abbreviation), `${section.abbreviation} is deleted.`);
      }, section.abbreviation));
  }
}
