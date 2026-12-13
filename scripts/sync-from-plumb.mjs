#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import GithubSlugger from 'github-slugger';
import {
  checkerExamples,
  fitsAndSolversExamples,
  leanExamples,
} from './doc-supplements.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const PLUMB_ROOT = process.env.PLUMB_REPO
  ? path.resolve(process.env.PLUMB_REPO)
  : path.resolve(SITE_ROOT, '..', 'plumb');

const versionsFile = path.join(SITE_ROOT, 'src/config/versions.json');
const versions = JSON.parse(fs.readFileSync(versionsFile, 'utf8'));
const git = (...args) => execFileSync('git', ['-C', PLUMB_ROOT, ...args], { encoding: 'utf8' });
const [, script, option, argument] = process.argv;

// Resolve both revisions before writing any generated files. All outputs for an
// edition, including the module index and grammar, come from the same commit.
if (option !== '--edition') {
  if (option && (option !== '--ref' || !argument)) throw new Error('Usage: npm run sync [-- --ref REV]');
  const source = argument ?? process.env.PLUMB_REF ?? versions.main;
  versions.main = git('rev-parse', '--verify', '--end-of-options', `${source}^{commit}`).trim();
  const published = `v${versions.release}`;
  git('rev-parse', '--verify', `${published}^{commit}`);
  for (const [id, ref] of [['latest', published], ['main', versions.main]]) {
    execFileSync(process.execPath, [script, '--edition', id, ref], { stdio: 'inherit' });
  }
  fs.writeFileSync(versionsFile, JSON.stringify(versions, null, 2) + '\n');
  process.exit(0);
}

const DOC_VERSION = argument;
const GIT_REF = process.argv[4];
if (!['latest', 'main'].includes(DOC_VERSION) || !GIT_REF) throw new Error('Unknown guide edition');
const main = DOC_VERSION === 'main';
const docsPath = main ? '/docs/main' : '/docs';
const assetBase = main ? docsPath : '';
const editionName = main ? `source build ${GIT_REF}` : `release ${versions.release}`;
const pinned = (text) => text.replace(
  /(https:\/\/github\.com\/plumblang\/plumb\/(?:tree|blob)\/)main\//g, `$1${GIT_REF}/`,
);
const SITE_URL = 'https://plumb-lang.sh';
const REPO_URL = 'https://github.com/plumblang/plumb';

if (!fs.existsSync(path.join(PLUMB_ROOT, 'guide'))) {
  console.error(`Cannot find Plumb repository at ${PLUMB_ROOT}. Set PLUMB_REPO=/path/to/plumb.`);
  process.exit(1);
}

const publicDir = path.join(SITE_ROOT, 'public');
const editionDir = path.join(publicDir, assetBase);
ensureDir(editionDir);
const brandDir = path.join(publicDir, 'brand');
const brandIcon = path.join(brandDir, 'plumb-icon.svg');
const brandFavicon = path.join(brandDir, 'favicon.ico');

for (const asset of [brandIcon, brandFavicon]) {
  if (!fs.statSync(asset, { throwIfNoEntry: false })?.isFile()) {
    console.error(`Missing required brand file: ${asset}`);
    process.exit(1);
  }
}

function readPlumbFile(relPath) {
  return git('show', `${GIT_REF}:${relPath}`);
}

function listPlumbStdFiles() {
  return git('ls-tree', '-r', '--name-only', GIT_REF, '--', 'std/')
    .split(/\r?\n/).filter((p) => p.endsWith('.plumb')).sort();
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function stripLeadingH1(md) {
  return md
    .replace(/^#\s+.+\r?\n+/, '')
    .replace(/^This is the complete syntax reference for `\.plumb` modules\.\r?\n+/, '');
}

function shiftHeadings(md, delta) {
  return md.replace(/^(#{1,6})(\s+)/gm, (_, hashes, space) => {
    const next = Math.max(2, Math.min(6, hashes.length + delta));
    return '#'.repeat(next) + space;
  });
}

function findHeadingIndex(md, headingLine, label) {
  const escaped = headingLine.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = md.match(new RegExp(`^${escaped}\\s*$`, 'm'));
  if (!match || match.index === undefined) {
    throw new Error(`Expected heading not found in ${label}: "${headingLine}"`);
  }
  return match.index;
}

function sliceBetween(md, startHeading, endHeading, label) {
  const start = startHeading ? findHeadingIndex(md, startHeading, label) : 0;
  const end = endHeading ? findHeadingIndex(md, endHeading, label) : md.length;
  if (end <= start) {
    throw new Error(`Invalid section slice in ${label}: "${startHeading}" -> "${endHeading}"`);
  }
  return md.slice(start, end).trim();
}

const GUIDE_FILES = [
  '01-mental-model.md',
  '02-quickstart.md',
  '03-language.md',
  '04-biases-and-errors.md',
  '05-composition-and-ladders.md',
  '06-verdicts-and-receipts.md',
  '07-checkers-and-diagnostics.md',
  '08-std-reference.md',
];

const rawGuide = Object.fromEntries(
  GUIDE_FILES.map((file) => [file, readPlumbFile(`guide/${file}`)]),
);
const rawEditors = readPlumbFile('editors/README.md');
// An installer published before these skills can use a separately tested revision.
const skillRef = versions.skills?.[GIT_REF] ?? GIT_REF;
function copySkill(name) {
  const skillPath = `skills/${name}/SKILL.md`;
  const skill = git('show', `${skillRef}:${skillPath}`);
  ensureDir(path.join(editionDir, path.dirname(skillPath)));
  fs.writeFileSync(path.join(editionDir, skillPath), skill, 'utf8');
  return `${SITE_URL}${assetBase}/${skillPath}`;
}
const skillUrl = copySkill('plumb');
const studyUrl = copySkill('plumb-study');

rawGuide['02-quickstart.md'] += `
## Use a coding agent

Give your agent the [Plumb skill](${skillUrl}) with your question and data.
For an existing locked study, give it the [study skill](${studyUrl}), your
project, the scope name and the prediction you want to test.
Ask it to run the check and return the source, evidence and any assumptions
that limit the conclusion. If your agent cannot load a skill, have it read
\`plumb doc quickstart\` from the installed CLI.

## Prepare the examples for offline use

The speed check uses only the numbers in \`demo.plumb\`. When you import a
standard observation, Plumb can fetch its data on first use and check each
file against the standard-library lock. To try the [solar neutrino and
expansion examples](/docs/std-reference) without a connection, run this
once while online.

\`\`\`sh
plumb data fetch std.astroparticle.solar_neutrinos std.cosmology.expansion
\`\`\`

Then use \`plumb check --offline sno_salt.plumb\` with the solar neutrino
example. For other modules, pass their names to \`plumb data fetch\`.

## Updating an existing study

Keep the original sources, lockfile, receipts and executable together. Work on
a copy. If you used Plumb 0.3.0, check these changes before running the study
with 0.4.0.

1. Change \`v: km/s\` to \`param v: km/s\` inside the theory. Keep the units and range.
2. Change \`StatisticalModel\` to \`statistical\` after the assumption name. Check
   the [six assumption kinds](/docs/declarations#assumption--typed-epistemic-premises)
   before updating other premises.
3. Use [\`benchmark\`](/docs/declarations#measurement-inference-and-benchmark) for
   a reference formerly declared with \`prediction\`. A theory still uses \`predict\`.
4. Write a variant as \`theory Child extends Parent\`. Mark replacements with
   \`override\` and move withdrawals into the child with \`relax\`. Review
   [the inherited predictions](/docs/composition-and-ladders#how-changes-to-a-theory-affect-inherited-predictions)
   and the premises that still apply.

Update imported modules together. Run \`plumb lock .\`, review the changed pins
and run \`plumb validate .\`. Check the units, premises and verdict of each
changed result. For scripts that read receipts, see
[numerical results in JSON](/docs/verdicts-and-receipts#reading-numerical-results-in-json).
`;

// Build structured std/ catalog directly from plumb/std/*.plumb + 08-std-reference.md descriptions
const STD_DOMAINS = [
  {
    id: 'cosmology',
    name: 'Cosmology',
    shortName: 'Cosmology',
    namespace: 'std.cosmology',
    blurb: 'CMB, BBN, expansion history, BAO, large-scale structure, time delays, and recombination.',
    match: (mod) => mod === 'std.cosmology' || mod.startsWith('std.cosmology.'),
  },
  {
    id: 'astronomy',
    name: 'Astronomy & Astrophysics',
    shortName: 'Astronomy',
    namespace: 'std.astronomy',
    blurb: 'Distance ladder anchors, Cepheids, TRGB, Type Ia supernovae, standard sirens, stars, and photometry.',
    match: (mod) => mod.startsWith('std.astronomy.'),
  },
  {
    id: 'gravity',
    name: 'Gravity, Orbits & Geophysics',
    shortName: 'Gravity & Orbits',
    namespace: 'std.gravity · std.orbital',
    blurb: 'Strong- and weak-field gravity, pulsar timing, screened fifth forces, binary orbits, and Earth models.',
    match: (mod) =>
      mod === 'std.gravity' ||
      mod.startsWith('std.gravity.') ||
      mod === 'std.orbital' ||
      mod.startsWith('std.orbital.') ||
      mod === 'std.relativity' ||
      mod.startsWith('std.geophysics.'),
  },
  {
    id: 'particle',
    name: 'Particle, Nuclear & Astroparticle',
    shortName: 'Particle & Nuclear',
    namespace: 'std.particle · std.nuclear',
    blurb: 'Electroweak, leptons, dark matter, reactor & solar neutrinos, nuclear rates, and collider bounds.',
    match: (mod) =>
      mod.startsWith('std.particle.') ||
      mod.startsWith('std.nuclear.') ||
      mod.startsWith('std.neutrino.') ||
      mod.startsWith('std.weak.') ||
      mod.startsWith('std.astroparticle.') ||
      mod === 'std.leptons' ||
      mod === 'std.gauge',
  },
  {
    id: 'atomic',
    name: 'Atomic, Molecular & Quantum',
    shortName: 'Atomic & Quantum',
    namespace: 'std.atomic · std.quantum',
    blurb: 'Spectroscopy, clocks, hydrogenic shifts, Bell tests, optics, and precision molecular measurements.',
    match: (mod) =>
      mod === 'std.atomic' ||
      mod.startsWith('std.atomic.') ||
      mod.startsWith('std.molecular.') ||
      mod.startsWith('std.optics.') ||
      mod === 'std.quantum' ||
      mod.startsWith('std.quantum.'),
  },
  {
    id: 'condensed',
    name: 'Condensed Matter, Materials & Metrology',
    shortName: 'Condensed Matter',
    namespace: 'std.condensed · std.materials',
    blurb: 'Transport, superconductivity, thermoelasticity, electrical standards, and precision metrology.',
    match: (mod) =>
      mod.startsWith('std.condensed.') ||
      mod === 'std.materials' ||
      mod.startsWith('std.materials.') ||
      mod.startsWith('std.metrology.'),
  },
  {
    id: 'thermo',
    name: 'Thermodynamics, Fluids & Plasma',
    shortName: 'Thermo & Fluids',
    namespace: 'std.thermo · std.fluids',
    blurb: 'Blackbody radiation, statistical physics, fluids, soft matter, acoustics, and space plasmas.',
    match: (mod) =>
      mod === 'std.thermo' ||
      mod.startsWith('std.thermo.') ||
      mod.startsWith('std.fluids.') ||
      mod.startsWith('std.plasma.') ||
      mod.startsWith('std.soft_matter.') ||
      mod.startsWith('std.statphys.') ||
      mod.startsWith('std.acoustics.'),
  },
  {
    id: 'core',
    name: 'Core, Math & Detectors',
    shortName: 'Core & Math',
    namespace: 'std.core · std.math',
    blurb: 'SI & CODATA constants, mathematical helpers, statistical utilities, detectors, and radiation metrology.',
    match: () => true,
  },
];

const SUBGROUP_LABELS = {
  bbn: 'Big Bang Nucleosynthesis',
  cmb: 'Cosmic Microwave Background',
  expansion: 'Expansion History',
  lss: 'Large-Scale Structure',
  time_delays: 'Strong-Lensing Time Delays',
  growth: 'Structure Growth',
  ladder: 'Distance Ladder',
  supernovae: 'Supernovae',
  sirens: 'Standard Sirens',
  stars: 'Stars & Clusters',
  solar: 'Solar Physics',
  dm: 'Dark Matter',
};

function parseRefDescriptions(md) {
  const map = new Map();
  for (const line of md.split(/\r?\n/)) {
    const m = line.match(/^\|\s*`(std\.[a-zA-Z0-9_.]+)`\s*\|\s*(.+?)\s*\|$/);
    if (m) map.set(m[1], m[2].replace(/`/g, '').trim());
  }
  return map;
}

function extractLeadingComment(src) {
  const lines = [];
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      if (lines.length) break;
      continue;
    }
    if (line.startsWith('--')) {
      const cleaned = line.replace(/^--+\s*/, '').trim();
      if (cleaned) lines.push(cleaned);
    } else {
      break;
    }
  }
  const joined = lines.join(' ').replace(/\s+/g, ' ').trim();
  if (!joined) return '';
  // Take up to two complete sentences (max ~240 chars) without cutting mid-phrase
  const sentences = joined.match(/[^.!?]+[.!?]+/g);
  if (sentences && sentences.length > 0) {
    let acc = sentences[0].trim();
    if (sentences.length > 1 && acc.length < 110 && (acc.length + sentences[1].length) <= 240) {
      acc += ' ' + sentences[1].trim();
    }
    return acc;
  }
  return joined.replace(/[,;:\s]+$/, '') + '.';
}

function extractScopes(src) {
  const scopes = [];
  for (const m of src.matchAll(/^scope\s+([A-Za-z_][A-Za-z0-9_.]*)\b/gm)) {
    scopes.push(m[1]);
  }
  return scopes;
}

function humanizeSubgroup(mod) {
  const parts = mod.split('.');
  if (parts.length <= 2) return 'General';
  if (parts.length === 3) {
    return SUBGROUP_LABELS[parts[1]] || parts[1].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const key = parts[2];
  return SUBGROUP_LABELS[key] || key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const refDescMap = parseRefDescriptions(rawGuide['08-std-reference.md']);
const stdFiles = listPlumbStdFiles();
const domainBuckets = new Map(STD_DOMAINS.map((d) => [d.id, []]));
let totalScopes = 0;

for (const filePath of stdFiles) {
  const mod = filePath.replace(/\.plumb$/, '').replace(/\//g, '.');
  const src = readPlumbFile(filePath);
  const scopes = extractScopes(src);
  totalScopes += scopes.length;
  const description =
    refDescMap.get(mod) ||
    extractLeadingComment(src) ||
    `Standard library module ${mod}.`;
  const domain = STD_DOMAINS.find((d) => d.match(mod)) || STD_DOMAINS[STD_DOMAINS.length - 1];
  domainBuckets.get(domain.id).push({
    module: mod,
    path: filePath,
    subgroup: humanizeSubgroup(mod),
    description,
    scopes,
  });
}

const stdCatalog = {
  totalModules: stdFiles.length,
  totalScopes,
  domains: STD_DOMAINS.map((d) => {
    const modules = domainBuckets.get(d.id) || [];
    return {
      id: d.id,
      name: d.name,
      shortName: d.shortName,
      namespace: d.namespace,
      blurb: d.blurb,
      moduleCount: modules.length,
      scopeCount: modules.reduce((acc, m) => acc + m.scopes.length, 0),
      modules,
    };
  }).filter((d) => d.moduleCount > 0),
};

// Split long upstream chapters at exact section headings so the docs site stays
// easy to scan and navigate without forking any source prose.
const langBody = stripLeadingH1(rawGuide['03-language.md']);
const langSyntaxPart = sliceBetween(langBody, null, '## Declarations', '03-language.md').replace(
  /^### Expressions, Built-In Functions & Control Forms$/m,
  '## Expressions, Built-In Functions & Control Forms',
);
const declBeforeArtifact = sliceBetween(
  langBody,
  '## Declarations',
  '### `artifact` — External Raw Data Files',
  '03-language.md',
).replace(/^## Declarations\r?\n+/, '');
const dataArtifactsRaw = sliceBetween(
  langBody,
  '### `artifact` — External Raw Data Files',
  '### `role` — What a Quantity Is',
  '03-language.md',
);
const declAfterTable = sliceBetween(
  langBody,
  '### `role` — What a Quantity Is',
  null,
  '03-language.md',
);

const declarationsBody =
  shiftHeadings(declBeforeArtifact, -1) +
  '\n\n## `artifact` and Inline `table`\n\n' +
  'External raw data files (`Axes`, `Table`, `Matrix`, `CSV`, `FITS`), finite table folds, and inline `table` declarations are documented in [Data Artifacts](/docs/data-artifacts).\n\n' +
  shiftHeadings(declAfterTable, -1);
const dataArtifactsBody = shiftHeadings(dataArtifactsRaw, -1);

const verdictsRaw = stripLeadingH1(rawGuide['06-verdicts-and-receipts.md']);
const verdictsMain = sliceBetween(
  verdictsRaw,
  null,
  '## CLI Reference & Exit Codes',
  '06-verdicts-and-receipts.md',
);
const cliAndTail = sliceBetween(
  verdictsRaw,
  '## CLI Reference & Exit Codes',
  null,
  '06-verdicts-and-receipts.md',
);
const cacheSplitMarker = 'Dense covariance checks can reuse an authenticated';
const cacheSplitIdx = cliAndTail.indexOf(cacheSplitMarker);
if (cacheSplitIdx === -1) {
  throw new Error('Expected cache/emitted tail marker not found in 06-verdicts-and-receipts.md');
}
const cliBody = cliAndTail
  .slice(0, cacheSplitIdx)
  .trim()
  .replace(/^## CLI Reference & Exit Codes\r?\n+/, '## Commands\n\n')
  .replace(/^### Exit Codes$/m, '## Exit Codes');
const emittedCacheTail = cliAndTail.slice(cacheSplitIdx).trim();
const verdictsBody = `${verdictsMain}\n\n## Caching and Emitted Factors\n\n${emittedCacheTail}`;

const checkersRaw = stripLeadingH1(rawGuide['07-checkers-and-diagnostics.md']);
const claimCheckersIntro = sliceBetween(
  checkersRaw,
  null,
  '### Check a proof with Lean 4',
  '07-checkers-and-diagnostics.md',
);
const leanRaw = sliceBetween(
  checkersRaw,
  '### Check a proof with Lean 4',
  '## Built-In Compare Checkers (`compare ... by <method>`)',
  '07-checkers-and-diagnostics.md',
);
const compareAndDiag = sliceBetween(
  checkersRaw,
  '## Built-In Compare Checkers (`compare ... by <method>`)',
  '## Linear fits and emitted factors',
  '07-checkers-and-diagnostics.md',
);
const fitsAndSolversRaw = sliceBetween(
  checkersRaw,
  '## Linear fits and emitted factors',
  null,
  '07-checkers-and-diagnostics.md',
);

const checkersBody =
  `${claimCheckersIntro}\n\nSee [Lean 4 Integration](/docs/lean) for external proofs, counterproofs, and Mathlib/Physlib reuse.\n\n${compareAndDiag}\n\n${checkerExamples(readPlumbFile)}`;

const leanBody =
  leanRaw
    .replace(/^### Check a proof with Lean 4\r?\n+/, '## Supported targets\n\n')
    .replace(
      /^Run `plumb lean goal /m,
      '## Sidecars, Lake projects & refutations\n\nRun `plumb lean goal ',
    )
    .replace(
      /^Plumb tries the project's declared Lean 4 toolchain/m,
      "## Toolchains, kernel replay & verdicts\n\nPlumb tries the project's declared Lean 4 toolchain",
    ) + `\n\n${leanExamples(readPlumbFile)}`;

const fitsAndSolversBody = `${fitsAndSolversRaw}\n\n${fitsAndSolversExamples(readPlumbFile)}`;

// For std-reference.md, keep the worked examples cleanly (the interactive domain browser
// on /docs/std-reference replaces the giant raw 199-row table).
const stdRaw = stripLeadingH1(rawGuide['08-std-reference.md']);
const stdWorkedBeforeIndex = sliceBetween(
  stdRaw,
  '## Comparisons using published data',
  '## Module index',
  '08-std-reference.md',
);
const stdWorkedAfterIndex = sliceBetween(
  stdRaw,
  '## The Astronomical & Cosmological Distance Ladder',
  null,
  '08-std-reference.md',
);
const stdBody = `${stdWorkedBeforeIndex}\n\n${stdWorkedAfterIndex}`;

const editorSetup = main
  ? `For the Study view and the syntax in this guide, build the extension from [the same checkout](${REPO_URL}/tree/${GIT_REF}/editors/vscode). In \`editors/vscode\` run \`npm ci\` and \`npm run package\`. In VS Code, choose **Extensions: Install from VSIX** and select the generated file. Set \`plumb.path\` to the absolute path of the [source build](02-quickstart.md#install).\n\n`
  : '';
const editorsBody = editorSetup + stripLeadingH1(rawEditors)
  .replace(/\]\(vscode\/README\.md\)/g, `](${REPO_URL}/blob/main/editors/vscode/README.md)`)
  .replace(/\]\(vscode\/\)/g, `](${REPO_URL}/tree/main/editors/vscode)`);

const PAGES = [
  {
    slug: 'quickstart',
    order: 1,
    chapter: 1,
    section: 'Getting Started',
    title: 'Quickstart & Everyday Workflow',
    shortTitle: 'Quickstart',
    description:
      'Check a theory, a CSV dataset, or an existing Lean 4 proof in 60 seconds, then run everyday audits and traces.',
    body: stripLeadingH1(rawGuide['02-quickstart.md']),
  },
  {
    slug: 'mental-model',
    order: 2,
    chapter: 2,
    section: 'Getting Started',
    title: 'What Plumb Checks',
    shortTitle: 'What Plumb Checks',
    description:
      'What a comparison can establish, how model assumptions stay separate from measurements, and where your inputs live.',
    body: stripLeadingH1(rawGuide['01-mental-model.md']),
  },
  {
    slug: 'editors',
    order: 3,
    chapter: 3,
    section: 'Getting Started',
    title: 'Editor & LSP Setup',
    shortTitle: 'Editor & LSP Setup',
    description:
      'Live diagnostics, go-to-definition, formatting, and syntax highlighting for VS Code, Neovim, Helix, and Zed.',
    body: editorsBody,
  },
  {
    slug: 'language',
    order: 4,
    chapter: 4,
    section: 'Language & Data',
    title: 'Syntax, Units & Expressions',
    shortTitle: 'Syntax & Units',
    description:
      'Lexical rules, module imports, the closed table of physical units, built-in functions, derivatives, and roots.',
    body: langSyntaxPart,
  },
  {
    slug: 'declarations',
    order: 5,
    chapter: 5,
    section: 'Language & Data',
    title: 'Declarations',
    shortTitle: 'Declarations',
    description:
      'Reference for conventions, assumptions, roles, measurements, inferences, theories, rules, claims, comparisons, and scopes.',
    body: declarationsBody,
  },
  {
    slug: 'data-artifacts',
    order: 6,
    chapter: 6,
    section: 'Language & Data',
    title: 'Data Artifacts & Tables',
    shortTitle: 'Data Artifacts',
    description:
      'Loading CSV, JSON, and FITS data files, covariance matrices, finite table folds, and inline tables.',
    body: dataArtifactsBody,
  },
  {
    slug: 'biases-and-errors',
    order: 7,
    chapter: 7,
    section: 'Physics & Modeling',
    title: 'Uncertainties, Biases & Selection',
    shortTitle: 'Uncertainties & Selection',
    description:
      'Separating statistical covariance from worst-case systematic bounds, pooling shared calibrations, and modelling selection.',
    body: stripLeadingH1(rawGuide['04-biases-and-errors.md']),
  },
  {
    slug: 'composition-and-ladders',
    order: 8,
    chapter: 8,
    section: 'Physics & Modeling',
    title: 'Stacking Modules, Lineage & Joint Conflicts',
    shortTitle: 'Composition & Ladders',
    description:
      'Stacking modules across rungs, connecting models via roles, refusing circular calibration, and certifying joint conflict cores.',
    body: stripLeadingH1(rawGuide['05-composition-and-ladders.md']),
  },
  {
    slug: 'verdicts-and-receipts',
    order: 9,
    chapter: 9,
    section: 'Verification & Tooling',
    title: 'Verdicts, Receipts & Audits',
    shortTitle: 'Verdicts & Audits',
    description:
      'Understanding verdicts, refusal reasons, reproducible receipts, candidate audits, tier routing, and external fitter parity.',
    body: verdictsBody,
  },
  {
    slug: 'checkers-and-diagnostics',
    order: 10,
    chapter: 10,
    section: 'Verification & Tooling',
    title: 'Checkers & Diagnostics',
    shortTitle: 'Checkers & Diagnostics',
    description:
      'Built-in claim and comparison checkers, published exclusion contours, and plain-English fixes for diagnostic codes.',
    body: checkersBody,
  },
  {
    slug: 'lean',
    order: 11,
    chapter: 11,
    section: 'Verification & Tooling',
    title: 'Lean 4 Integration',
    shortTitle: 'Lean 4 Integration',
    description:
      'Verifying proofs and counterproofs over rational, ordered-field, and real targets while reusing local Lake and Mathlib builds.',
    body: leanBody,
  },
  {
    slug: 'fits-and-solvers',
    order: 12,
    chapter: 12,
    section: 'Verification & Tooling',
    title: 'Linear Fits & Cosmology Solvers',
    shortTitle: 'Linear Fits & Solvers',
    description:
      'Projected linear fits, emitted affine factors, CLASS and CAMB point evaluations, and Python solver parity examples.',
    body: fitsAndSolversBody,
  },
  {
    slug: 'cli',
    order: 13,
    chapter: 13,
    section: 'Verification & Tooling',
    title: 'CLI Reference & Exit Codes',
    shortTitle: 'CLI Reference',
    description:
      'Every command, flag, and exit code for checking, auditing, formatting, tracing, and inspecting Plumb modules.',
    body: cliBody,
  },
  {
    slug: 'std-reference',
    order: 14,
    chapter: 14,
    section: 'Standard Library',
    title: 'Standard Library (std/)',
    shortTitle: 'Overview',
    description:
      'Published measurements, assumptions, and audit scopes across eight physics domains — ready to import or extend.',
    body: stdBody,
  },
];

const FILE_TO_SLUG = new Map([
  ['01-mental-model.md', 'mental-model'],
  ['02-quickstart.md', 'quickstart'],
  ['03-language.md', 'language'],
  ['04-biases-and-errors.md', 'biases-and-errors'],
  ['05-composition-and-ladders.md', 'composition-and-ladders'],
  ['06-verdicts-and-receipts.md', 'verdicts-and-receipts'],
  ['07-checkers-and-diagnostics.md', 'checkers-and-diagnostics'],
  ['08-std-reference.md', 'std-reference'],
]);

const ANCHOR_REDIRECTS = new Map([
  ['03-language.md#record-an-external-reduction', 'data-artifacts#record-an-external-reduction'],
  ['03-language.md#run-a-named-experiment', 'declarations#run-a-named-experiment'],
  ['03-language.md#strict-json-schemas-for-data-artifacts', 'data-artifacts#strict-json-schemas-for-data-artifacts'],
  ['03-language.md#scopes-and-audit-policies', 'declarations#scopes-and-audit-policies'],
  ['07-checkers-and-diagnostics.md#check-a-proof-with-lean-4', 'lean'],
  ['07-checkers-and-diagnostics.md#linear-fits-and-emitted-factors', 'fits-and-solvers#linear-fits-and-emitted-factors'],
]);

function docWebPath(slug) {
  return slug === 'quickstart' ? docsPath : `${docsPath}/${slug}`;
}

function rewriteGuideLinks(md) {
  return pinned(md)
    .replace(/\]\(#expressions-built-in-functions--control-forms\)/g, '](/docs/language#expressions-built-in-functions--control-forms)')
    .replace(/\]\(#a-long-lived-checker-for-agents-plumb-serve\)/g, '](/docs/verdicts-and-receipts#a-long-lived-checker-for-agents-plumb-serve)')
    .replace(/\]\(\/docs\//g, `](${docsPath}/`)
    .replace(/\]\((?:\.\/|guide\/)?(0[1-8]-[a-z0-9-]+\.md)(#[^)]+)?\)/g, (_, file, hash = '') => {
      const redirected = ANCHOR_REDIRECTS.get(`${file}${hash}`);
      if (redirected) {
        const [targetSlug, targetHash] = redirected.split('#');
        return `](${docWebPath(targetSlug)}${targetHash ? `#${targetHash}` : ''})`;
      }
      const slug = FILE_TO_SLUG.get(file);
      return slug ? `](${docWebPath(slug)}${hash})` : `](${file}${hash})`;
    })
    .replace(/\]\((?:\.\/|guide\/)?SUMMARY\.md\)/g, `](${docWebPath('quickstart')})`)
    .replace(/\]\(\.\.\/editors\/README\.md\)/g, `](${docWebPath('editors')})`)
    .replace(/\]\(\.\.\/examples\/([^)]+)\)/g, `](${REPO_URL}/blob/${GIT_REF}/examples/$1)`)
    .replace(/\]\(\.\.\/schemas\/([^)]+)\)/g, `](${REPO_URL}/tree/${GIT_REF}/schemas/$1)`)
    .replace(/\]\(\.\.\/llms\.txt\)/g, `](${assetBase}/llms.txt)`)
    .replace(/\]\(\.\.\/README\.md\)/g, '](/)');
}

function headingPlainText(rawHeading) {
  return rawHeading
    .replace(/^\d+(\.\d+)*\.?\s+/, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

function stripMarkdownForSearch(md) {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_~$|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// 1. Sync TextMate grammar (Plumb lexer)
const syntaxDir = path.join(SITE_ROOT, 'src', 'syntax');
ensureDir(syntaxDir);
fs.writeFileSync(
  path.join(syntaxDir, main ? 'main.tmLanguage.json' : 'plumb.tmLanguage.json'),
  readPlumbFile('editors/vscode/syntaxes/plumb.tmLanguage.json'),
  'utf8',
);

// 2. Sync public favicons from the site's brand assets
fs.copyFileSync(brandIcon, path.join(publicDir, 'favicon.svg'));
fs.copyFileSync(brandFavicon, path.join(publicDir, 'favicon.ico'));

// 3. Write structured std catalog JSON (used by the interactive /docs/std-reference browser)
{
  const dataDir = path.join(SITE_ROOT, 'src', 'data');
  ensureDir(dataDir);
  fs.writeFileSync(
    path.join(dataDir, main ? 'std-main.json' : 'std-catalog.json'),
    JSON.stringify(stdCatalog, null, 2) + '\n',
    'utf8',
  );
}

// 4. Sync split docs pages -> src/content/docs/ + search index
const docsOutDir =
  DOC_VERSION === 'latest'
    ? path.join(SITE_ROOT, 'src', 'content', 'docs')
    : path.join(SITE_ROOT, 'src', 'content', 'docs', DOC_VERSION);
ensureDir(docsOutDir);

for (const entry of fs.readdirSync(docsOutDir, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.md')) {
    fs.unlinkSync(path.join(docsOutDir, entry.name));
  }
}

const searchEntries = [];

for (const page of PAGES) {
  const rewritten = rewriteGuideLinks(page.body).trim() + '\n';

  const frontmatter = [
    '---',
    `title: ${JSON.stringify(page.title)}`,
    `shortTitle: ${JSON.stringify(page.shortTitle)}`,
    `chapter: ${page.chapter}`,
    `order: ${page.order}`,
    `section: ${JSON.stringify(page.section)}`,
    `description: ${JSON.stringify(page.description)}`,
    `version: ${JSON.stringify(DOC_VERSION)}`,
    '---',
    '',
  ].join('\n');

  fs.writeFileSync(path.join(docsOutDir, `${page.slug}.md`), frontmatter + rewritten, 'utf8');


  const pageHref = docWebPath(page.slug);
  searchEntries.push({
    title: page.title,
    chapter: page.shortTitle,
    section: page.section,
    href: pageHref,
    snippet: stripMarkdownForSearch(rewritten).slice(0, 800),
  });

  const slugger = new GithubSlugger();
  const allHeadings = [...rewritten.matchAll(/^(#{2,6})\s+(.+)$/gm)];
  for (let i = 0; i < allHeadings.length; i++) {
    const match = allHeadings[i];
    const depth = match[1].length;
    const plain = headingPlainText(match[2]);
    const id = slugger.slug(plain).replace(/-+$/, '');
    if (depth !== 2 && depth !== 3) continue;
    const start = match.index + match[0].length;
    const nextPeer = allHeadings.slice(i + 1).find((m) => m[1].length <= depth);
    const end = nextPeer ? nextPeer.index : rewritten.length;
    const bodySlice = stripMarkdownForSearch(rewritten.slice(start, end)).slice(0, 600);
    searchEntries.push({
      title: plain,
      chapter: page.shortTitle,
      section: `${page.section} · ${page.shortTitle}`,
      href: `${pageHref}#${id}`,
      snippet: bodySlice,
    });
  }
}

// Index every std/ domain and module in global docs search so `/` jumps straight to any module
{
  for (const domain of stdCatalog.domains) {
    searchEntries.push({
      title: domain.name,
      chapter: 'Standard Library',
      section: 'Standard Library',
      href: `${docsPath}/std/${domain.id}`,
      snippet: `${domain.namespace} ${domain.blurb}`.slice(0, 400),
    });
    for (const mod of domain.modules) {
      const modAnchor = mod.module.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
      searchEntries.push({
        title: mod.module,
        chapter: domain.shortName,
        section: `Standard Library · ${domain.shortName}`,
        href: `${docsPath}/std/${domain.id}#${modAnchor}`,
        snippet: `${mod.subgroup} ${mod.description} ${mod.scopes.join(' ')}`.slice(0, 400),
      });
    }
  }
}

// 5. Sync examples and the two agent entry points for this edition.
{
  const exampleDir = path.join(editionDir, 'examples');
  ensureDir(exampleDir);
  for (const source of [
    'examples/cosmology/hubble_tension.plumb',
    'examples/quantum/bell_chsh.plumb',
    'examples/particle/muon_g2.plumb',
    'std/orbital.plumb',
  ]) {
    fs.writeFileSync(path.join(exampleDir, path.basename(source)), readPlumbFile(source));
  }

  const rawLlms = pinned(readPlumbFile('llms.txt'));
  const webLlmsBody = rawLlms
    .replace(/\]\((?:\.\/|guide\/)?(0[1-8]-[a-z0-9-]+\.md)(#[^)]+)?\)/g, (_, file, hash = '') => {
      const redirected = ANCHOR_REDIRECTS.get(`${file}${hash}`);
      if (redirected) {
        const [targetSlug, targetHash] = redirected.split('#');
        return `](${SITE_URL}${docsPath}/${targetSlug}.md${targetHash ? `#${targetHash}` : ''})`;
      }
      const slug = FILE_TO_SLUG.get(file);
      return slug ? `](${SITE_URL}${docsPath}/${slug}.md${hash})` : `](${file}${hash})`;
    })
    .replace(/\]\((?:\.\/|guide\/)?SUMMARY\.md\)/g, `](${SITE_URL}${docsPath})`)
    .replace(/\]\(editors\/README\.md\)/g, `](${SITE_URL}${docsPath}/editors.md)`)
    .replace(/\]\(schemas\/([^)]+)\)/g, `](${REPO_URL}/tree/${GIT_REF}/schemas/$1)`)
    .replace(/\]\(\.\.\/llms\.txt\)/g, `](${SITE_URL}${assetBase}/llms.txt)`)
    .replace(/\]\(\.\.\/README\.md\)/g, `](${SITE_URL}/)`)
    .replace(/^## Guide$/m, `## Guide (Raw Markdown at \`${docsPath}/<slug>.md\`)`);

  const extraPages = [
    `- [Declarations](${SITE_URL}${docsPath}/declarations.md) — Conventions, assumptions, roles, measurements, theories, rules, claims, comparisons, and scopes.`,
    `- [Data artifacts](${SITE_URL}${docsPath}/data-artifacts.md) — CSV, JSON, and FITS data files, finite folds, and inline tables.`,
    `- [Lean 4 integration](${SITE_URL}${docsPath}/lean.md) — Proofs, counterproofs, lowering targets, and Lake/Mathlib reuse.`,
    `- [Linear fits and solvers](${SITE_URL}${docsPath}/fits-and-solvers.md) — Projected GLS fits, emitted factors, CLASS, CAMB, and Python parity examples.`,
    `- [CLI reference](${SITE_URL}${docsPath}/cli.md) — Full command table and exit codes.`,
    `- [Editor and LSP setup](${SITE_URL}${docsPath}/editors.md) — VS Code, Neovim, Helix, and Zed configuration.`,
  ].join('\n');

  const install = main ? [
    `- Install a separate copy with \`cargo install --locked --git ${REPO_URL}.git --rev ${GIT_REF} --root "$HOME/.plumb-main" plumb\`. Use the resulting \`.plumb-main/bin/plumb\` for every command below.`,
    `- Using a release installer? See ${SITE_URL}/llms.txt and run \`plumb doc quickstart\`.`,
  ] : [
    `- For the pinned source build see ${SITE_URL}/docs/main/llms.txt.`,
  ];
  const agentMeta = [
    '',
    `- This guide matches Plumb ${editionName}.`,
    `- [Plumb agent skill](${skillUrl})`,
    `- [Skill for a locked study](${studyUrl})`,
    ...install,
    `- Website: ${SITE_URL}`,
    `- Full single-file guide: ${SITE_URL}${assetBase}/llms-full.txt`,
    ...(!main ? [
      `- Install (macOS / Linux): \`curl -LsSf ${SITE_URL}/install.sh | sh\` or \`brew install plumblang/tap/plumb\``,
      `- Install (Windows): \`irm ${SITE_URL}/install.ps1 | iex\` or \`scoop bucket add plumblang https://github.com/plumblang/scoop-bucket && scoop install plumblang/plumb\``,
      `- Install (npm): \`npm install -g plumb-lang\` (\`npx plumb-lang\`)`,
    ] : []),
    `- Repository & Releases: ${REPO_URL}`,
  ].join('\n');

  const webLlms =
    webLlmsBody.replace(/(^> .+(?:\r?\n> .+)*)/m, `$1\n${agentMeta}`).trimEnd() +
    `\n\n### Additional Reference Pages\n\n${extraPages}\n`;

  const llmsFullChunks = [
    `# Plumb ${editionName}\n\n${SITE_URL}${assetBase}/llms.txt`,
    ...GUIDE_FILES.map((file) => rewriteGuideLinks(rawGuide[file]).trim()),
    rewriteGuideLinks(editorsBody).trim(),
  ];

  fs.writeFileSync(path.join(editionDir, 'llms.txt'), webLlms, 'utf8');
  fs.writeFileSync(
    path.join(editionDir, 'llms-full.txt'),
    llmsFullChunks.join('\n\n---\n\n').replaceAll('](/', `](${SITE_URL}/`) + '\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(editionDir, 'docs-search.json'),
    JSON.stringify(searchEntries, null, 2),
    'utf8',
  );
}

console.log(
  `Synced ${PAGES.length} docs pages (${DOC_VERSION}), ${stdCatalog.totalModules} std modules (${stdCatalog.totalScopes} scopes across ${stdCatalog.domains.length} domains), llms.txt, and TextMate grammar from Plumb${GIT_REF ? ` (${GIT_REF})` : ''}.`,
);
