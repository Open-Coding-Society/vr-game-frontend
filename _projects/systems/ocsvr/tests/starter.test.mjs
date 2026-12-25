// The starters are where the modules meet the site: a browser refuses a whole script when one name isn't exported
// where it looks. Node can't load the published copies, so this checks each import against the source that is
// published there. Run: node --test _projects/systems/ocsvr/tests/starter.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const MODULES = '_projects/systems/ocsvr/js/';
const STARTERS = [
  '_projects/systems/ocsvr/pages/admin.md',
  '_projects/systems/ocsvr/_includes/home.html',
  '_projects/systems/capstone/posts/2026-2027/2026-12-03-ocsvr-progress.md',
];

// Published path -> source file, from each system's distribution.json.
function publishedSources() {
  const sources = new Map();
  for (const system of ['login', 'capstone', 'ocsvr']) {
    const base = `_projects/systems/${system}/`;
    const manifest = JSON.parse(read(`${base}distribution.json`));
    if (manifest.standard) for (const file of readdirSync(new URL(`${base}js/`, root))) sources.set(`assets/js/projects/${system}/${file}`, `${base}js/${file}`);
    for (const { source, destination } of manifest.files) {
      const path = `${base}${source}`;
      if (!statSync(new URL(path, root)).isDirectory()) sources.set(destination, path);
      else for (const file of readdirSync(new URL(`${path}/`, root))) sources.set(`${destination}/${file}`, `${path}/${file}`);
    }
  }
  return sources;
}

const exportsOf = (code) => new Set([...code.matchAll(/^export (?:async )?(?:function|class|const|var|let) (\w+)/gm)].map((match) => match[1]));

for (const page of STARTERS) {
  test(`${page.split('/').pop()} imports each name from a file published there that exports it`, () => {
    const imports = [...read(page).matchAll(/import \{([^}]*)\} from '\{\{ ?site\.baseurl ?\}\}\/([^']+)'/g)];
    assert.ok(imports.length > 0, 'the starter imports nothing');
    const sources = publishedSources();
    for (const [, list, path] of imports) {
      const source = sources.get(path) ?? (existsSync(new URL(path, root)) ? path : null); // config.js is tracked at its own path
      assert.ok(source, `it imports ${path}, which neither the site nor a system has`);
      const exported = exportsOf(read(source));
      for (const name of list.split(',').map((part) => part.trim()).filter(Boolean)) assert.ok(exported.has(name), `it imports ${name} from ${path}, which doesn't export it`);
    }
  });
}

// Two starters import it as a namespace and call it with ?., which would hide that it was renamed.
test("Login's navbar-login.js exports showSignedOut", () => {
  const callers = STARTERS.filter((page) => read(page).includes('navbarLogin.showSignedOut?.('));
  assert.equal(callers.length, 2);
  for (const page of callers) assert.match(read(page), /import \* as navbarLogin from '\{\{ ?site\.baseurl ?\}\}\/assets\/js\/login\/navbar-login\.js'/);
  assert.ok(exportsOf(read('_projects/systems/login/js/navbar-login.js')).has('showSignedOut'));
});

test('the modules import only ./ paths to files in the same folder', () => {
  for (const file of readdirSync(new URL(MODULES, root)).filter((name) => name.endsWith('.js'))) {
    for (const [, specifier] of read(`${MODULES}${file}`).matchAll(/\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      assert.match(specifier, /^\.\/[\w-]+\.js$/, `${file} imports ${specifier}`);
      assert.ok(existsSync(new URL(`${MODULES}${specifier.slice(2)}`, root)), `${file} imports ${specifier}, which isn't there`);
    }
  }
});
