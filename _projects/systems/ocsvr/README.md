# OCS VR

The OCS VR website's own system: what the site adds on top of the shared OCS
systems for the OCS VR game. See [OCS VR architecture](docs/ARCHITECTURE.md) for how
the game, the Flask backend and this site connect, and for every OCS VR page.

- `_includes/home.html` and `data/home.yml`: the home page
- `pages/admin.md` and `js/`: the admin panel at `/admin/`, with a teacher's classes and assignments
- `js/assigned.js` and `js/mission-cards.js`: a learner's assignments and the list of
  missions, shown on My Progress
- `js/assignment-words.js`: an assignment's status, times and score in words, for both

The OCS VR project pages (progress, PC Build Checker, Route Finder and the
rest) are capstone posts and stay in `_projects/systems/capstone/`.

`make build-registered-docs` publishes the architecture document at
`/systems/ocsvr/architecture/`.

## Tests

```bash
node --test _projects/systems/ocsvr/tests/*.test.mjs
bundle exec ruby _projects/systems/ocsvr/tests/test_home.rb
```

The one-line `tests/ocsvr_*.test.mjs` wrappers at the repo root run the Node tests with the rest of
`node --test tests/*.test.mjs`.
