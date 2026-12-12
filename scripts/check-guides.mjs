// Check the actual static output, including search and raw Markdown.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parse } from 'parse5';

const read = (file) => fs.readFileSync(file, 'utf8');
const builds = JSON.parse(read('src/config/versions.json'));
const root = new URL('https://plumb-lang.sh');
const pages = new Map();
const errors = new Set();

function walk(node, visit) {
  if (node.tagName) visit(node.tagName, Object.fromEntries(node.attrs.map((a) => [a.name, a.value])));
  for (const child of node.childNodes ?? []) walk(child, visit);
}

for (const filename of fs.readdirSync('dist', { recursive: true })) {
  if (!filename.endsWith('/index.html') && filename !== 'index.html') continue;
  const url = '/' + filename.replace(/\/?index\.html$/, '');
  const ids = new Set();
  const links = [];
  const main = url.startsWith('/docs/main');
  walk(parse(read('dist/' + filename)), (tag, attrs) => {
    if (attrs.id) {
      if (ids.has(attrs.id)) errors.add(`${url}: duplicate ID ${attrs.id}`);
      ids.add(attrs.id);
    }
    if (attrs.href && ['a', 'link'].includes(tag)) links.push(attrs.href);
    if (attrs.id === 'docs-search') {
      assert.equal(attrs['data-index'], main ? '/docs/main/docs-search.json' : '/docs-search.json', url);
    }
    if (tag === 'pre' && attrs['data-language']?.startsWith('plumb')) {
      assert.equal(attrs['data-language'], main ? 'plumb-main' : 'plumb', url);
    }
  });
  pages.set(url, { ids, links });
}

function checkLink(from, href) {
  const url = new URL(href, new URL(from, root));
  if (url.origin !== root.origin) return;
  const name = url.pathname.replace(/\/$/, '') || '/';
  if (['/install.sh', '/install.ps1'].includes(name)) return;
  const page = pages.get(name);
  if (!page && !fs.statSync('dist' + name, { throwIfNoEntry: false })?.isFile()) {
    errors.add(`${from}: missing ${href}`);
  } else if (page && url.hash && !page.ids.has(decodeURIComponent(url.hash.slice(1)))) {
    errors.add(`${from}: missing anchor ${href}`);
  }
}

for (const [url, { links }] of pages) {
  for (const href of links) checkLink(url, href);
  if (url.startsWith('/docs')) {
    const suffix = url.replace(/^\/docs(?:\/main)?/, '');
    assert(links.includes('/docs' + suffix) && links.includes('/docs/main' + suffix), url);
  }
}

function run(binary, examples) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'plumb-guide-'));
  const env = { ...process.env, PLUMB_OFFLINE: '1', PLUMB_RESULT_CACHE_DIR: path.join(cwd, 'cache') };
  delete env.PLUMB_STD_DATA_DIR;
  try {
    for (const { code, file } of examples) {
      fs.writeFileSync(path.join(cwd, 'example.plumb'), code);
      const run = spawnSync(binary, ['check', 'example.plumb', '--json'], {
        cwd, env, encoding: 'utf8',
      });
      if (run.error) throw run.error;
      assert.equal(run.status, 0, `${file}: ${run.stderr || run.stdout}`);
      const result = JSON.parse(run.stdout);
      const outcomes = Object.values(result.expectations ?? {});
      if (file.endsWith('.plumb')) assert(outcomes.length > 0, file);
      assert(outcomes.every((passed) => passed === true), file);
      if (file === 'quickstart.md') {
        assert.equal(result.findings.check_consistent.measures.chi2, '1/4');
        assert.equal(result.findings.check_conflict.measures.chi2, '25');
      }
    }
  } finally {
    fs.rmSync(cwd, { force: true, recursive: true });
  }
}

for (const [name, prefix, binary] of [
  ['release', '', process.env.PLUMB_RELEASE_BIN],
  ['main', '/docs/main', process.env.PLUMB_SOURCE_BIN],
]) {
  const folder = prefix || '/docs';
  const index = JSON.parse(read(`dist${prefix}/docs-search.json`));
  for (const { href } of index) {
    assert.equal(href.startsWith('/docs/main'), name === 'main', href);
    checkLink(name + ' search', href);
  }
  const ref = name === 'main' ? builds.main : 'v' + builds.release;
  const raw = read(`dist${prefix}/llms.txt`);
  assert(raw.includes(builds[name]), name);
  assert(read(`dist${prefix}/llms-full.txt`).split('\n')[0].includes(builds[name]), name);
  for (const [, href] of raw.matchAll(/\]\((https:\/\/plumb-lang\.sh\/[^)]+)\)/g)) {
    checkLink(name + ' index', href);
  }
  const examples = [];
  for (const file of fs.readdirSync('dist' + folder).filter((path) => path.endsWith('.md'))) {
    const text = read(`dist${folder}/${file}`);
    assert(text.includes(`[Plumb ${ref}]`), file);
    for (const [, code] of text.matchAll(/<!-- plumb:check -->\s*```plumb\n([\s\S]*?)\n```/g)) {
      examples.push({ code: code + '\n', file });
    }
  }
  assert(examples.some(({ file }) => file === 'quickstart.md'));
  const directory = `dist${prefix}/examples`;
  for (const file of fs.readdirSync(directory).filter((file) => file.endsWith('.plumb'))) {
    examples.push({ code: read(`${directory}/${file}`), file });
  }
  if (binary) run(binary, examples);
  console.log(`${name}: ${index.length} search entries, ${examples.length} examples ${binary ? 'checked' : 'found'}`);
}

for (const error of errors) console.error(error);
assert.equal(errors.size, 0, 'Unusable documentation targets');
console.log(`Verified links on ${pages.size} pages.`);
