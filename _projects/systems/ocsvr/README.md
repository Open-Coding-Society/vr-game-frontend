# OCS VR

The OCS VR website's own system: what the site adds on top of the shared OCS
systems for the OCS VR game. `docs/ARCHITECTURE.md` says how the game, the Flask
backend and this site connect, and lists every OCS VR page.

- `_includes/home.html` and `data/home.yml`: the home page
- `pages/admin.md` and `js/`: the admin panel at `/admin/`

The OCS VR project pages (progress, PC Build Checker, Route Finder and the
rest) are capstone posts and stay in `_projects/systems/capstone/`.

`make build-registered-docs` publishes the architecture document at
`/systems/ocsvr/architecture/`.
