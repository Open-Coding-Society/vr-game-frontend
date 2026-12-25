// The admin panel's Classes tab, for Teachers and Admins: the caller's classes, and one class with its assignments
// and what each learner has done. vr-backend works out every status (api/vr_class_api.py) and checks who is asking
// on every request. A class has its own address, #classes/3.
import { PeoplePicker } from './admin-people.js';
import { AdminTable } from './admin-table.js';
import { scoreText, showTime, statusOf, toField } from './assignment-words.js';
import { addedText, assignmentFrom, canJoin, columnTitles, finishedCount, missionGroups } from './classes-model.js';
import { button, lines, make, problem } from './dom.js';

const UIDS_AT_ONCE = 100; // the most learners vr-backend adds in one request

const nameFields = (vrClass = {}) => [{ name: 'name', label: 'Class name', value: vrClass.name, required: true, maxLength: 80 }];

const pill = (result) => {
  const { text, pill: tone } = statusOf(result);
  return make('b', { className: `ocs__status-pill ocs__status-pill--${tone}` }, text);
};

export class ClassesTab {
  #api;
  #run;
  #dialogs;
  #isAdmin;
  #baseurl;
  #classId = null;
  #shown = null;      // what the element holds now: 'list', or a class's id
  #classes;
  #class = null;      // the open class's last results
  #assignments;       // the open class's tables, each kept for as long as it can be, with its search and order
  #table = null;
  #tableKey = '';
  #tablesOf = null;   // the id of the class they are for
  #fetching = false;  // while a dialog waits for what it needs first

  constructor({ api, run, dialogs, isAdmin, baseurl }) {
    this.#api = api;
    this.#run = run;
    this.#dialogs = dialogs;
    this.#isAdmin = isAdmin;
    this.#baseurl = baseurl;
    this.element = make('div', { className: 'ocs__stack ocs__stack--wide' });
    const columns = [
      { title: 'Class', text: (vrClass) => vrClass.name, show: (vrClass) => make('a', { href: `#classes/${vrClass.id}` }, vrClass.name) },
      { title: 'Learners', text: (vrClass) => vrClass.learners },
      { title: 'Assignments', text: (vrClass) => vrClass.assignments },
    ];
    if (isAdmin) columns.push({ title: 'Teacher', text: (vrClass) => vrClass.owner?.name ?? 'Nobody' });
    columns.push({ title: 'Actions', show: (vrClass) => this.#classButtons(vrClass) });
    this.#classes = new AdminTable({ label: 'classes', empty: 'No class matches.', columns });
  }

  /** Called with the rest of the tab's address before each load: a class's id, or nothing for the list. */
  open(rest) {
    this.#classId = /^\d+$/.test(rest ?? '') ? Number(rest) : null;
  }

  /** False when it couldn't be loaded, which the tab then says itself. */
  async load() {
    const wanted = this.#classId ?? 'list';
    if (this.#shown !== wanted) this.#showLoading();
    try {
      const answer = this.#classId === null ? await this.#api.classes() : await this.#api.classResults(this.#classId);
      if ((this.#classId ?? 'list') !== wanted) return true; // another class was opened meanwhile
      if (this.#classId === null) this.#showList(answer.classes);
      else this.#showClass(answer);
      this.#shown = wanted;
      return true;
    } catch (error) {
      console.warn('Admin panel: could not load the classes', error);
      if ((this.#classId ?? 'list') === wanted) this.#showProblem(error);
      return false;
    }
  }

  #showLoading() {
    this.element.replaceChildren(make('div', { className: 'ocs__loading', role: 'status', 'aria-label': 'Loading' }, make('div', { className: 'ocs__spinner' })));
  }

  // A class that is gone, or someone else's, is answered with a 404.
  #showProblem(error) {
    this.#shown = null;
    const gone = this.#classId !== null && error.status === 404;
    this.element.replaceChildren(gone
      ? make('div', { className: 'ocs__banner ocs__banner--bad', role: 'status' },
        make('p', { className: 'ocs__banner-text' }, "This class doesn't exist, or it isn't one of yours."),
        make('a', { className: 'ocs__btn ocs__banner-action', href: '#classes' }, 'All classes'))
      : problem(error.message, () => { this.#showLoading(); this.#run(() => {}); }));
  }

  // Something a dialog needs first. The button that asked is off meanwhile, so a second click can't open it twice.
  // Null when it failed, or when the class was left before it came.
  async #fetch(event, get) {
    if (this.#fetching) return null; // a refresh draws the button again, and the new one isn't off
    const asked = event.currentTarget;
    const askedIn = this.#classId;
    const stillHere = () => this.#classId === askedIn && this.element.isConnected;
    this.#fetching = true;
    asked.disabled = true;
    try {
      const answer = await get();
      return stillHere() ? answer : null;
    } catch (error) {
      if (stillHere()) this.#run(() => { throw error; });
      return null;
    } finally {
      this.#fetching = false;
      asked.disabled = false;
      if (stillHere()) asked.focus();
    }
  }

  // ── The list of classes ─────────────────────────────────────────────────────────────────

  #showList(classes) {
    const newClass = button('New class', 'accent fill', () => this.#newClass());
    if (!classes.length) {
      this.element.replaceChildren(make('div', { className: 'ocs__card ocs__stack' },
        make('h2', { className: 'ocs__section-title' }, 'No classes yet'),
        make('p', { className: 'ocs__text' }, 'Make a class, add your learners, then assign missions. Learners see them in the game, and their scores show up here.'),
        make('div', { className: 'ocs__links' }, newClass)));
      return;
    }
    this.#classes.show(classes);
    this.element.replaceChildren(make('div', { className: 'ocs__links' }, newClass), this.#classes.element);
  }

  #classButtons(vrClass) {
    return make('div', { className: 'ocs__links' },
      button('Rename', 'accent', () => this.#rename(vrClass), vrClass.name),
      button('Delete', 'alert-red', () => this.#deleteClass(vrClass), vrClass.name));
  }

  #newClass() {
    let made;
    return this.#dialogs.open({
      title: 'New class',
      fields: nameFields(),
      saveLabel: 'Make the class',
      save: async (values) => { made = (await this.#api.addClass(values.name)).class; },
      saved: () => { window.location.hash = `classes/${made.id}`; },
    });
  }

  #rename(vrClass) {
    return this.#dialogs.open({
      title: `Rename ${vrClass.name}`,
      fields: nameFields(vrClass),
      save: (values) => this.#api.renameClass(vrClass.id, values.name),
      saved: (values) => this.#run(() => {}, `The class is now ${values.name.trim()}.`),
    });
  }

  #deleteClass(vrClass) {
    if (!window.confirm(`Delete ${vrClass.name} and its assignments? Learners stop seeing them. Their scores stay in their own progress, but you can't bring the class back.`)) return;
    this.#run(async () => {
      await this.#api.deleteClass(vrClass.id);
      if (this.#classId !== vrClass.id) return;
      this.#classId = null;
      window.history.replaceState(null, '', '#classes'); // Back doesn't lead to a class that is gone
    }, `${vrClass.name} is deleted.`);
  }

  // ── One class ───────────────────────────────────────────────────────────────────────────

  #showClass(answer) {
    this.#class = answer;
    const { class: vrClass, assignments, rows } = answer;
    const add = (look) => button('Add learners', look, (event) => this.#addLearners(event));
    const assign = (look) => button('Assign a mission', look, (event) => this.#assign(event));
    const card = (title, action, ...body) => make('section', { className: 'ocs__card ocs__stack' },
      make('div', { className: 'ocs__card-header' }, make('h3', { className: 'ocs__section-title' }, title), action), ...body);
    const hint = (text) => make('p', { className: 'ocs__text' }, text);

    if (this.#tablesOf !== vrClass.id) {
      this.#tablesOf = vrClass.id;
      this.#assignments = this.#assignmentTable();
      this.#table = null;
    }
    this.#assignments.show(assignments);
    this.element.replaceChildren(
      make('div', { className: 'ocs__links' },
        make('a', { className: 'ocs__btn small', href: '#classes' }, 'All classes'),
        button('Refresh', '', () => this.#run(() => {}, 'Up to date.', { needsLoad: true })),
        button('Rename', '', () => this.#rename(vrClass), vrClass.name),
        button('Delete', 'alert-red', () => this.#deleteClass(vrClass), vrClass.name)),
      make('h2', { className: 'ocs__section-title', title: vrClass.name }, make('span', { className: 'ocs__truncate' }, vrClass.name)),
      card('Assignments', rows.length ? assign('accent fill') : null, assignments.length
        ? this.#assignments.element
        : hint(rows.length ? 'Nothing is assigned yet. Assign a mission and it shows up in the game for your learners.' : 'Add learners first, then assign a mission.')),
      card('Learners and results', add(rows.length ? 'accent' : 'accent fill'), rows.length
        ? this.#learnerTable(assignments, rows)
        : hint('Nobody is in this class yet. Learners need an OCS VR account, the same one they use in the game.')),
    );
  }

  #assignmentTable() {
    return new AdminTable({
      label: 'assignments',
      empty: 'No assignment matches.',
      columns: [
        { title: 'Mission', text: (assignment) => assignment.title, show: (assignment) => this.#mission(assignment) },
        { title: 'For', text: (assignment) => this.#forWhom(assignment) },
        { title: 'Score needed', text: (assignment) => assignment.min_score, show: (assignment) => String(assignment.min_score || 'Any') },
        { title: 'Due', text: (assignment) => assignment.due_at ?? '', show: (assignment) => showTime(assignment.due_at, 'No due date') },
        { title: 'Finished', text: (assignment) => this.#finished(assignment).finished, show: (assignment) => this.#finishedText(assignment) },
        { title: 'Actions', show: (assignment) => this.#assignmentButtons(assignment) },
      ],
    });
  }

  // One column for each assignment. The table is kept while they are the same, so a refresh keeps the search and the order.
  #learnerTable(assignments, rows) {
    const key = JSON.stringify(assignments.map(({ id, title, due_at: due }) => [id, title, due]));
    if (!this.#table || key !== this.#tableKey) {
      this.#tableKey = key;
      const titles = columnTitles(assignments);
      this.#table = new AdminTable({
        label: 'learners',
        empty: 'No learner matches.',
        columns: [
          { title: 'Learner', text: (row) => `${row.name} ${row.uid}`, show: (row) => this.#learner(row) },
          ...assignments.map(({ id }, index) => ({
            title: titles[index], text: (row) => this.#resultText(row, id), show: (row) => this.#result(row, id),
          })),
          { title: 'Actions', show: (row) => this.#learnerButtons(row) },
        ],
      });
    }
    this.#table.show(rows);
    return this.#table.element;
  }

  #resultOf(row, assignmentId) {
    return row.results.find((result) => result.assignment_id === assignmentId);
  }

  #resultText(row, assignmentId) {
    const result = this.#resultOf(row, assignmentId);
    return result ? `${statusOf(result).text} ${scoreText(result)}` : 'Not assigned';
  }

  #result(row, assignmentId) {
    const result = this.#resultOf(row, assignmentId);
    if (!result) return 'Not assigned';
    const cell = make('div', {}, pill(result));
    if (result.runs) {
      cell.append(make('br'), `Score ${scoreText(result)}`, make('br'), make('small', {}, showTime(result.played_at)));
      const due = this.#class.assignments.find(({ id }) => id === assignmentId)?.due_at;
      // Played in time, but the headset was offline until after the due date.
      if (result.status === 'done' && due && result.saved_at > due) cell.append(make('br'), make('small', {}, `Sent ${showTime(result.saved_at)}`));
    }
    return cell;
  }

  #learner(row) {
    const cell = make('div', {}, make('strong', {}, row.name), make('br'), make('small', {}, row.uid));
    if (!row.active) cell.append(' ', make('b', { className: 'ocs__status-pill ocs__status-pill--neutral' }, 'Inactive'));
    return cell;
  }

  #learnerButtons(row) {
    const classId = this.#class.class.id;
    return make('div', { className: 'ocs__links' },
      make('a', {
        className: 'ocs__btn small accent', 'aria-label': `Progress of ${row.name}`,
        href: `${this.#baseurl}/capstone/ocsvr/progress/?learner=${encodeURIComponent(row.uid)}`,
      }, 'Progress'),
      button('Remove', 'alert-red', () => {
        if (!window.confirm(`Take ${row.name} out of the class? Their scores stay, and adding them again brings their results back.`)) return;
        this.#run(() => this.#api.removeLearner(classId, row.uid), `${row.name} is no longer in the class.`);
      }, row.name));
  }

  async #addLearners(event) {
    const answered = await this.#fetch(event, () => this.#api.accounts());
    if (!answered) return;
    const { class: vrClass, rows } = this.#class; // the class the dialog is about, whatever is opened later
    const picker = new PeoplePicker({
      name: 'admin-learners',
      people: canJoin(answered.accounts, rows.map((row) => row.uid)).sort((a, b) => a.name.localeCompare(b.name)),
      empty: 'Every learner with an active account is already in this class.',
    });
    const answer = { added: [], already: [], refused: [] };
    const sent = new Set(); // so that trying again after a part failed sends only the rest
    await this.#dialogs.open({
      title: `Add learners to ${vrClass.name}`,
      wide: true,
      fields: [{ name: 'uids', control: picker }],
      saveLabel: 'Add',
      save: async ({ uids }) => {
        if (!uids.length) throw new Error('Choose at least one learner.');
        const left = uids.filter((uid) => !sent.has(uid));
        while (left.length) {
          const some = left.splice(0, UIDS_AT_ONCE);
          const part = await this.#api.addLearners(vrClass.id, some);
          some.forEach((uid) => sent.add(uid));
          Object.keys(answer).forEach((key) => answer[key].push(...part[key]));
        }
      },
      // Who was left out, and why, stays until it has been read.
      saved: () => this.#run(() => {}, addedText(answer), { stays: answer.refused.length > 0 }),
    });
  }

  // ── Assignments ─────────────────────────────────────────────────────────────────────────

  #mission(assignment) {
    const cell = make('div', {}, make('strong', {}, assignment.title));
    if (assignment.note) cell.append(make('br'), make('small', {}, ...lines(assignment.note)));
    return cell;
  }

  #forWhom(assignment) {
    if (assignment.whole_class) return 'Whole class';
    const names = this.#class.rows.filter((row) => assignment.learners.includes(row.uid)).map((row) => row.name);
    if (!names.length) return 'Nobody now';
    return names.length > 3 ? `${names.length} learners` : names.join(', ');
  }

  #finished(assignment) {
    return finishedCount(assignment.id, this.#class.rows);
  }

  #finishedText(assignment) {
    const { finished, given } = this.#finished(assignment);
    return `${finished} of ${given}`;
  }

  #assignmentButtons(assignment) {
    // The same mission can be assigned twice, so a button says which one, as the results' columns do.
    const { assignments } = this.#class;
    const title = columnTitles(assignments)[assignments.indexOf(assignment)];
    return make('div', { className: 'ocs__links' },
      button('Edit', 'accent', () => this.#edit(assignment, title), title),
      button('Delete', 'alert-red', () => {
        if (!window.confirm(`Delete the assignment ${title}? Learners stop seeing it. Their scores stay in their own progress.`)) return;
        this.#run(() => this.#api.deleteAssignment(assignment.id), `${title} is no longer assigned.`);
      }, title));
  }

  // The fields a new and an edited assignment share.
  #assignmentFields(assignment = {}) {
    const some = assignment.whole_class === false;
    const picker = new PeoplePicker({
      name: 'admin-assigned', people: this.#class.rows, chosen: assignment.learners, empty: 'Nobody is in this class.',
    });
    picker.element.hidden = !some;
    return [
      { name: 'note', label: 'Note for the learners (optional)', value: assignment.note, lines: 2, maxLength: 280 },
      { name: 'minScore', label: 'Score needed, 0 to 100', type: 'number', min: 0, max: 100, value: assignment.min_score ?? 0 },
      { name: 'due', label: 'Due (optional, in your time zone)', type: 'datetime-local', value: toField(assignment.due_at) },
      {
        name: 'who', label: 'For', value: some ? 'some' : 'all', options: [{ value: 'all', label: 'The whole class' }, { value: 'some', label: 'Only some learners' }],
        onChange: (value) => { picker.element.hidden = value !== 'some'; },
      },
      { name: 'learners', control: picker },
    ];
  }

  async #assign(event) {
    const answered = await this.#fetch(event, () => this.#api.missions());
    if (!answered) return;
    const { missions } = answered;
    const classId = this.#class.class.id; // the class the dialog is about, whatever is opened later
    const titles = new Map(missions.map(({ id, title }) => [id, title]));
    await this.#dialogs.open({
      title: 'Assign a mission',
      wide: true,
      fields: [{ name: 'mission', label: 'Mission', options: missionGroups(missions) }, ...this.#assignmentFields()],
      saveLabel: 'Assign',
      save: (values) => this.#api.addAssignment(classId, { mission_id: values.mission, ...assignmentFrom(values) }),
      saved: (values) => this.#run(() => {}, `${titles.get(values.mission)} is assigned.`),
    });
  }

  #edit(assignment, title) {
    return this.#dialogs.open({
      title: `Edit ${title}`,
      wide: true,
      fields: this.#assignmentFields(assignment),
      save: (values) => this.#api.editAssignment(assignment.id, assignmentFrom(values, { was: assignment })),
      saved: () => this.#run(() => {}, `${title} is saved.`),
    });
  }
}
