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
The team runs no Spring server. While `spring` is `true` in `_config.yml`,
sign-in, sign-up and logout also call the shared OCS Spring server.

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
   `POST /api/sessions/complete` with the score, attempts and time.
3. The saved game is kept in step with `GET` and `PUT /api/vr/profile`.
4. The same learner signs in on the site. The browser keeps the token in a
   cookie, so every request uses `fetchOptions` with credentials included.
5. The progress page reads `GET /api/learners/<uid>/progress` and matches each
   row to a mission by its id, for example `build_network.switch`.

Mission ids come from the game's `data/modules.json`. The site's copy is
`_projects/systems/capstone/data/ocsvr_infograph.yml`. An id has to be the
same in both, or a finished mission shows as not done. The site lists the 12
missions of the first two modules. The game saves 29, and the other 17 (such as
`setup_pc`, `build_challenges` and the cloud modules) are saved but not listed.

### Addresses

| | Local | Live |
|---|---|---|
| Site | `http://localhost:4500` | GitHub Pages, not turned on yet |
| Backend | `http://localhost:8587` | `https://vr-backend.opencodingsociety.com` |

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
| My Progress | `/capstone/ocsvr/progress/` | `/api/id`, `/api/learners/<uid>/progress` |
| PC Build Checker | `/capstone/ocsvr/pc-builder/` | `/api/pcbuild` |
| Route Finder | `/capstone/ocsvr/route-finder/` | `/api/route` |
| Personal Best | `/capstone/ocsvr/personal-best/` | `/api/personalbest` |
| Story Progress Map | `/capstone/ocsvr/story-progress/` | `/api/story_progress`, which vr-backend does not have yet |
| Unit 4 Resources | `/capstone/ocsvr/resources/` | `/api/resources`; only ocs_frontend had this page |
| Login, sign up, log out | `/login`, `/signup`, `/logout` | `/api/authenticate`, `/api/user` |
| Admin panel | Flask's `/users/table2`, `/sections/` and `/persona/` | Flask's own session sign-in |

The admin panel is a set of Flask templates with their own sign-in, separate
from the site's. User Management opens and closes the Guest Window, filters
accounts by status and role, and changes a role, verifies, deactivates,
deletes and resets the password of an account. Which buttons a row gets
depends on who is signed in. Sections and Personas list, add, edit and delete.
On Sections, the add, edit and delete buttons call addresses that vr-backend
does not have.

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
