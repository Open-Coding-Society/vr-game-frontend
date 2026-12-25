// The admin panel's Personas tab: the personas students choose from. Anyone signed in can view one; an
// Admin adds, edits and deletes them.
import { AdminTable } from './admin-table.js';
import { button, make } from './dom.js';

const CATEGORIES = Object.freeze([
  { value: 'student', label: 'Student' }, { value: 'social', label: 'Social' },
  { value: 'achievement', label: 'Achievement' }, { value: 'fantasy', label: 'Fantasy' },
]);
const SHORT_DESCRIPTION = 100;

const list = (text, separator) => text.split(separator).map((item) => item.trim()).filter(Boolean);
const joined = (items, separator) => (items ?? []).join(separator);

/** A persona as the dialog's fields show it: lists become text, one per comma or line. */
export function personaFields(persona = {}) {
  const { bio_map: bio = {}, empathy_map: empathy } = persona;
  const feelings = empathy ?? {};
  return [
    { name: 'alias', label: 'Alias', value: persona.alias, required: true },
    { name: 'category', label: 'Category', value: persona.category, options: CATEGORIES },
    { name: 'title', label: 'Title', value: bio.title, required: true },
    { name: 'description', label: 'Description', value: bio.description, lines: 4, required: true },
    { name: 'archetype', label: 'Archetype (separated by commas)', value: joined(bio.archetype, ', ') },
    { name: 'personality_type', label: 'Personality type (separated by commas)', value: joined(bio.personality_type, ', ') },
    { name: 'says', label: 'Says (one per line)', value: joined(feelings.says, '\n'), lines: 3 },
    { name: 'thinks', label: 'Thinks (one per line)', value: joined(feelings.thinks, '\n'), lines: 3 },
    { name: 'feels', label: 'Feels (one per line)', value: joined(feelings.feels, '\n'), lines: 3 },
    { name: 'does', label: 'Does (one per line)', value: joined(feelings.does, '\n'), lines: 3 },
  ];
}

/** What the dialog's values are saved as. */
export function personaFrom(values) {
  return {
    alias: values.alias,
    category: values.category,
    bio_map: {
      title: values.title,
      description: values.description,
      archetype: list(values.archetype, ','),
      personality_type: list(values.personality_type, ','),
    },
    empathy_map: {
      says: list(values.says, '\n'), thinks: list(values.thinks, '\n'), feels: list(values.feels, '\n'), does: list(values.does, '\n'),
    },
  };
}

function shortened(text = '') {
  return text.length > SHORT_DESCRIPTION ? `${text.slice(0, SHORT_DESCRIPTION)}…` : text;
}

export class PersonasTab {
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
    this.#table = new AdminTable({
      label: 'personas',
      empty: 'No persona matches.',
      columns: [
        { title: 'ID', text: (persona) => persona.id },
        { title: 'Alias', text: (persona) => persona.alias },
        { title: 'Category', text: (persona) => persona.category },
        { title: 'Title', text: (persona) => persona.bio_map?.title },
        { title: 'Description', text: (persona) => shortened(persona.bio_map?.description) },
        { title: 'Archetype', text: (persona) => joined(persona.bio_map?.archetype, ', ') },
        { title: 'Personality type', text: (persona) => joined(persona.bio_map?.personality_type, ', ') },
        { title: 'Actions', show: (persona) => this.#buttons(persona) },
      ],
    });
    this.element = make('div', { className: 'ocs__stack' }, this.#table.element);
    if (isAdmin) {
      this.element.append(make('div', { className: 'ocs__links' }, button('Add new persona', 'alert-green fill', () => this.#add())));
    }
  }

  async load() {
    this.#table.show(await this.#api.personas());
  }

  #add() {
    return this.#dialogs.open({
      title: 'Add new persona',
      fields: personaFields(),
      save: (values) => this.#api.addPersona(personaFrom(values)),
      saved: (values) => this.#run(() => {}, `${values.alias} is added.`),
    });
  }

  #edit(persona) {
    return this.#dialogs.open({
      title: `Edit ${persona.alias}`,
      fields: personaFields(persona),
      save: (values) => this.#api.editPersona(persona.id, personaFrom(values)),
      saved: (values) => this.#run(() => {}, `${values.alias} is saved.`),
    });
  }

  #buttons(persona) {
    const buttons = make('div', { className: 'ocs__links' },
      button('View', '', () => this.#dialogs.open({ title: persona.alias, fields: personaFields(persona) }), persona.alias));
    if (this.#isAdmin) {
      buttons.append(
        button('Edit', 'accent', () => this.#edit(persona), persona.alias),
        button('Delete', 'alert-red', () => {
          if (!window.confirm(`Delete the persona ${persona.alias}?`)) return;
          this.#run(() => this.#api.deletePersona(persona.id), `${persona.alias} is deleted.`);
        }, persona.alias));
    }
    return buttons;
  }
}
