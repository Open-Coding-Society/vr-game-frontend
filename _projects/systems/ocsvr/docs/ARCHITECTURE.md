---
layout: post
title: OCS VR Website Architecture
description: How the OCS VR game, its Flask backend and this website connect, which pages the site has, and the rules each repo follows.
categories: [Systems]
permalink: /systems/ocsvr/architecture/
show_reading_time: false
---

## View and data source

The site shows the OCS VR game, each learner's saved progress and the staff
admin panel. All of that data comes from the team's Flask backend, vr-backend.
The team runs no Spring server, so `spring` is `false` in `_config.yml`: signing
in, signing up and logging out use vr-backend alone, with the same accounts as
the game.

## The three repos

| Repo | What it is | Talks to |
|---|---|---|
| [vr-game](https://github.com/Open-Coding-Society/vr-game) | The Godot 4.7 game for the Meta Quest and the laptop | vr-backend, over HTTPS |
| [vr-backend](https://github.com/Open-Coding-Society/vr-backend) | Flask and SQLite: accounts, scores, saved games and the Create task APIs | Answers the game and the site |
| [vr-game-frontend](https://github.com/Open-Coding-Society/vr-game-frontend) | This site, built with Jekyll from the OCS pages template | vr-backend, from the browser |

The game and the site never talk to each other. They share one account and one
set of mission ids, and vr-backend is where they meet:

1. A learner signs in to the game: `POST /api/authenticate` returns a token,
   which the game sends as a Bearer header.
2. A mission starts and ends: `POST /api/sessions/start`, then
   `POST /api/sessions/complete` with the score, attempts and time. `played_at`
   and `sent_at` say how long ago it was played, for a score that waited while
   the headset was offline, and `mode` says story or free play.
3. The saved game is kept in step with `GET` and `PUT /api/vr/profile`.
4. The same learner signs in on the site. The browser keeps the token in a
   cookie, so every request uses `fetchOptions` with credentials included.
5. The progress page reads `GET /api/learners/<uid>/progress` and matches each
   row to a mission by its id, for example `build_network.switch`.
6. A teacher assigns a mission on the site, and the game asks
   `GET /api/vr/assignments` what the signed-in learner has. Nothing extra is
   sent when a mission ends: vr-backend works out who is done from the same
   sessions as in step 2. The game asks after signing in, when its menu opens,
   once a minute while the menu is open and after each saved result, but never
   during a mission. Offline it keeps the last list, and a finished mission says
   "Waiting to send" until vr-backend has the score.

Mission ids come from the game's `data/modules.json`. The site's copy is
`_projects/systems/capstone/data/ocsvr_infograph.yml`. An id has to be the
same in both, or a finished mission shows as not done. That copy has the 12
missions of the first two modules, for the capstone page. The game has 30. The
admin panel and My Progress ask vr-backend for all of them, with
`GET /api/vr/missions`. My Progress lists them only for someone who is signed in.

### Addresses

| | Local | Live |
|---|---|---|
| Site | `http://localhost:4500` | `https://open-coding-society.github.io/vr-game-frontend/` |
| Backend | `http://localhost:8587` | `https://vr-backend.opencodingsociety.com` |

Start the local site with `make dev systems/capstone`. The OCS VR pages belong to the
capstone project, which plain `make dev` leaves out.

Open the local site at `localhost`, not `127.0.0.1`: browsers treat them as
different sites and drop the sign-in cookie. vr-backend's allowed origins are
the list in its `__init__.py`.

## What the guide issue asks for

[vr-game #7](https://github.com/Open-Coding-Society/vr-game/issues/7) asks for
one thing: a student finishes a mission in the headset, and the score shows up
on the website under the same account. The game sends its scores, vr-backend
saves them, and the progress page shows them with a lookup for teachers. A run
on the headset itself is still to be tested.

The issue's table of mission ids is out of date. Use the ids in the game's
`data/modules.json`: `build_network.switch`, not `build_network.introduce_switch`.

## Page inventory

These are the OCS VR pages that were built on the pages site, plus the login
and admin panel they rely on.

| Page | Address | Needs from vr-backend |
|---|---|---|
| Capstone page | `/capstone/ocsvr/` | Nothing |
| My Progress | `/capstone/ocsvr/progress/` | `/api/id`, `/api/learners/<uid>/progress`, `/api/vr/missions`, `/api/vr/assignments` |
| PC Build Checker | `/capstone/ocsvr/pc-builder/` | `/api/pcbuild` |
| Route Finder | `/capstone/ocsvr/route-finder/` | `/api/route` |
| Personal Best | `/capstone/ocsvr/personal-best/` | `/api/personalbest` |
| Story Progress Map | `/capstone/ocsvr/story-progress/` | `/api/story_progress`, which vr-backend does not have yet |
| Unit 4 Resources | `/capstone/ocsvr/resources/` | `/api/resources` |
| Login, sign up, log out | `/login`, `/signup`, `/logout` | `/api/authenticate`, `/api/user` |
| Admin panel | `/admin/` | `/api/vr/classes`, `/api/vr/assignments/<id>`, `/api/vr/missions`, `/api/admin/accounts`, `/api/user/<uid>/...`, `/api/guest/...`, `/api/section`, `/api/persona` |

## Admin panel

`/admin/` is where teachers run their classes, and it does what Flask's own pages
do (`/users/table2`, `/sections/` and `/persona/`), with the site's sign-in.
Teachers and Admins find it in the account menu. Its tabs are Classes, Accounts,
Sections and Personas.

Classes is for Teachers and Admins only, and vr-backend refuses everyone else. A
teacher makes a class, adds learners, and assigns a mission to all of them or to
some, with a note, a score to reach and a due date. The class then shows each
learner's status, score and when it was played. A Teacher sees their own classes
and an Admin sees every class. A class has its own address, `/admin/#classes/3`.
vr-backend works out the status (`todo`, `started`, `below`, `done`, `late`, and
whether it is overdue), and `js/assignment-words.js` turns it into words, for this
tab and for My Progress. Times are kept in UTC and shown in the reader's own time
zone.

Accounts opens and closes the Guest Window, filters by status and role, and
changes a role, verifies, deactivates, deletes and resets the password of an
account. Which buttons a row gets depends on who is signed in:
`/api/admin/accounts` works that out by the same rules as Flask's page, and
every request is checked again when it is made. Someone who is not a Teacher or
Admin sees only their own row, as on Flask's page.

| File | What it does |
|---|---|
| `pages/admin.md` | The page and its starter |
| `js/admin-page.js` | Who is signed in, and the tabs |
| `js/admin-api.js` | The requests, through Login's `Backend` |
| `js/admin-table.js`, `js/admin-dialog.js`, `js/admin-toasts.js` | The table that searches and sorts, the dialogs, and the messages |
| `js/admin-people.js` | Choosing learners in a dialog |
| `js/classes-model.js` | The Classes tab's rules, with no DOM and no fetch |
| `js/dom.js` | Element builders, also used by My Progress |
| `js/admin-classes.js`, `js/admin-accounts.js`, `js/admin-sections.js`, `js/admin-personas.js` | One tab each |
| `js/assignment-words.js` | An assignment's status, times and score in words |
| `js/assigned.js`, `js/mission-cards.js` | "Assigned to you" and the list of missions on My Progress |

## Home page

`index.md` includes `_includes/home.html`, which reads its words, pictures and
links from `data/home.yml`. The pictures are captured from the running game.

## Tests

```bash
node --test _projects/systems/ocsvr/tests/*.test.mjs
bundle exec ruby _projects/systems/ocsvr/tests/test_home.rb
```

## Rules that apply

- **This repo:** `AGENTS.md`, `_projects/REGISTRATION.md` and the grammar in
  `_sass/open-coding/README.md`. Sources live in `_projects/`, published copies
  are never edited, styling uses the `ocs__` classes and theme variables, and
  the menu is `nav_pages` in `_config.yml`.
- **vr-backend:** a model in `model/`, a Blueprint in `api/`, one register line
  in `main.py`, an entry for every route in
  `model/dataconfigs/permissions.json`, and a script in `scripts/` that checks
  it. The shared OCS files (`api/user.py`, the Dockerfile) stay as they are.
- **vr-game:** missions are data in `data/modules.json`, menus are 3D panels,
  and all nine test suites and the menu run pass before a merge.
