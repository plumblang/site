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
  if (node.tagName) visit(node.tagName, Object.fromEntries(node.attrs.map((a) => [a.name, a.value])), node);
  for (const child of node.childNodes ?? []) walk(child, visit);
}

function content(node) {
  return node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(content).join('');
}

function checkAgentLogos(details) {
  const sequences = [];
  const directory = [];
  walk(details, (tag, attrs, node) => {
    if (attrs.class === 'window') assert.equal(attrs['aria-hidden'], 'true');
    if (attrs.class === 'sequence') sequences.push([]);
    if (tag !== 'img') return;
    const name = content(node.parentNode).trim();
    assert.equal(attrs.alt, '', 'The adjacent name already labels ' + name);
    if (node.parentNode.tagName === 'li') {
      assert.match(attrs.src, /^\/brand\/agents\/[a-z0-9-]+\.svg$/);
      assert.match(read('dist' + attrs.src), /<svg\b[^>]*fill="currentColor"/, name);
      directory.push([name, attrs.src]);
    } else {
      sequences.at(-1).push([name, attrs.src]);
    }
  });
  const names = new Set(directory.map(([name]) => name));
  for (const name of ['Antigravity', 'Codex', 'Claude Code', 'OpenCode', 'Pi']) assert(names.has(name), name);
  assert.equal(directory.length, names.size, 'Duplicate agent in the directory');
  assert.equal(sequences.length, 2);
  assert.deepEqual(sequences[1], sequences[0], 'Both halves of the loop must match');
  assert.deepEqual(directory, sequences[0].sort(([a], [b]) => a.localeCompare(b, 'en')));
}

function checkHandoff(home) {
  const messages = new Map();
  const buttons = new Set();
  const downloads = new Set();
  let logos;
  let link;
  let title;
  let excerpt;
  walk(home, (tag, attrs, node) => {
    if (tag === 'button' && attrs['data-message']) buttons.add(attrs['data-message']);
    if (attrs.id?.endsWith('-message') || attrs.id === 'question') messages.set(attrs.id, content(node));
    if (attrs.id === 'agent-excerpt') excerpt = content(node).replace(/^“|”$/g, '');
    if (tag === 'a' && attrs.download === 'SKILL.md') downloads.add(attrs.href);
    if (tag === 'a' && attrs.href === '#agents') link = content(node).trim();
    if (attrs.id === 'agents-title') title = content(node).trim();
    if (tag === 'details' && attrs.class === 'agent-logos') logos = node;
  });
  assert.match(link, /Onboard your agent/);
  assert.match(title, /Copy this into your own agent/);
  assert(excerpt && messages.get('skill-message').includes(excerpt), 'The preview must quote the copied instructions');
  assert(buttons.has('question'), 'Missing example copy button');
  assert.match(messages.get('question'), /350 km\/s.*300 ± 10 km\/s.*χ² ≤ 4/);
  assert(logos, 'Missing agent list');
  checkAgentLogos(logos);
  assert.deepEqual(downloads, new Set(['/skills/plumb/SKILL.md', '/skills/plumb-study/SKILL.md']));
  for (const [id, skill] of [['skill-message', 'plumb'], ['study-message', 'plumb-study']]) {
    assert(buttons.has(id), 'Missing copy button for ' + id);
    const label = skill === 'plumb' ? 'Plumb' : 'Plumb study';
    assert(messages.get(id).startsWith(`Install the ${label} skill from ${root.origin}/skills/${skill}/SKILL.md`), id);
    assert.match(messages.get(id), /plumb --version/);
  }
  assert.match(messages.get('study-message'), /plumb audit/);
  assert.match(messages.get('study-message'), /lock unchanged/);
  for (const id of ['skill-message', 'plain-message']) {
    assert(buttons.has(id), 'Missing copy button for ' + id);
    assert.match(messages.get(id), /plumb doc quickstart/);
  }
  assert.match(messages.get('plain-message'), /plumb check main\.plumb --out result/);
}

for (const filename of fs.readdirSync('dist', { recursive: true })) {
  if (!filename.endsWith('/index.html') && filename !== 'index.html') continue;
  const url = '/' + filename.replace(/\/?index\.html$/, '');
  const ids = new Set();
  const links = [];
  const main = url.startsWith('/docs/main');
  const page = parse(read('dist/' + filename));
  if (url === '/') checkHandoff(page);
  walk(page, (tag, attrs) => {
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
  if (url === '/download') {
    const repo = 'https://github.com/plumblang/plumb';
    assert(links.includes(`${repo}/releases/tag/v${builds.release}`), 'Download page has the wrong release');
    assert(links.includes(`${repo}/blob/v${builds.release}/CHANGELOG.md`), 'Changelog must match the installer');
  }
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
    for (const { code, file, expected, referee, scope } of examples) {
      if (referee) {
        const study = fs.mkdtempSync(path.join(cwd, 'study-'));
        const command = (...args) => {
          const out = spawnSync(binary, args, { cwd: study, env, encoding: 'utf8' });
          if (out.error) throw out.error;
          assert.equal(out.status, 0, `${file}: ${out.stderr || out.stdout}`);
        };
        fs.writeFileSync(path.join(study, 'observations.plumb'), referee);
        command('lock', '.');
        const lock = read(path.join(study, 'plumb.lock'));
        fs.writeFileSync(path.join(study, 'candidate.plumb'), code);
        command('audit', 'candidate.plumb', '--scope', scope, '--theory', 'proposal', '--out', 'result');
        const { body } = JSON.parse(read(path.join(study, 'result/receipt.json')));
        assert.equal(body.audit_summary.status, expected, file);
        if (scope === 'weighing') assert.equal(body.findings['weighing::joint'].measures.chi2, '2', file);
        assert.equal(read(path.join(study, 'observations.plumb')), referee, file);
        assert.equal(read(path.join(study, 'plumb.lock')), lock, file);
        continue;
      }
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
      if (expected) {
        const [name, score] = expected;
        assert.deepEqual(Object.keys(result.findings), [name], file);
        assert.equal(result.findings[name].measures.chi2, score, file);
        assert.equal(result.findings[name].disposition.outcome.outcome, 'compared', file);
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
  if (binary && name === 'release') {
    const version = spawnSync(binary, ['--version'], { encoding: 'utf8' });
    assert.equal(version.status, 0, version.stderr);
    assert.equal(version.stdout.trim(), `plumb ${builds.release}`, 'Wrong release binary for this guide');
  }
  const raw = read(`dist${prefix}/llms.txt`);
  assert(raw.includes(builds[name]), name);
  assert(read(`dist${prefix}/llms-full.txt`).split('\n')[0].includes(builds[name]), name);
  for (const [, href] of raw.matchAll(/\]\((https:\/\/plumb-lang\.sh\/[^)]+)\)/g)) {
    checkLink(name + ' index', href);
  }
  const examples = [];
  function skillExamples(skillName, option) {
    const skillPath = `${prefix}/skills/${skillName}/SKILL.md`;
    const skill = read('dist' + skillPath);
    assert(skill.startsWith(`---\nname: ${skillName}\n`));
    assert.match(skill, /^---\nname: .+\ndescription: .+\n---\n/);
    assert(raw.includes(`(${root.origin}${skillPath})`), name);
    assert(read(`dist${folder}/quickstart.md`).includes(`(${root.origin}${skillPath})`), name);
    if (binary) {
      const embedded = spawnSync(binary, ['doc', '--offline', '--skill', ...option], { encoding: 'utf8' });
      assert.equal(embedded.status, 0, embedded.stderr);
      assert.equal(embedded.stdout, skill, skillPath + ' differs from the CLI');
    }
    return [...skill.matchAll(/```plumb\n([\s\S]*?)\n```/g)];
  }
  const snippets = skillExamples('plumb', []);
  const scores = [['test', '9/4'], ['joint', '2']];
  assert.equal(snippets.length, scores.length + 1, 'Check every skill example');
  const [[, candidate], ...standalone] = snippets;
  const observations = standalone[1][1].split('theory scale')[0];
  const referee = observations + 'scope weighing {\n  check joint: fit_a, fit_b accept chi2 <= 6\n}\n';
  examples.push({ code: candidate + '\n', file: 'SKILL.md', referee, scope: 'weighing', expected: 'consistent' });
  for (const [i, [, code]] of standalone.entries()) {
    examples.push({ code: code + '\n', file: 'SKILL.md', expected: scores[i] });
  }
  const studies = skillExamples('plumb-study', ['study']);
  assert.equal(studies.length, 2, 'Check every locked study example');
  for (const [bright, dim, expected] of [
    [18, 11, ['consistent', 'consistent']],
    [22, 11, ['consistent', 'contradicted']],
    [24, 10, ['contradicted', 'contradicted']],
  ]) {
    const lamps = `role lamp.bright: W
role lamp.dim: W
measurement a: lamp.bright = ${bright} +- 1 W
measurement b: lamp.dim = ${dim} +- 1 W
scope lights {
  check light: a accept chi2 <= 4
  check faint: b accept chi2 <= 4
}
`;
    for (const [i, [, code]] of studies.entries()) {
      examples.push({
        code: code + '\n', file: 'plumb-study/SKILL.md', referee: lamps, scope: 'lights', expected: expected[i],
      });
    }
  }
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
