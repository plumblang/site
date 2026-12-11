#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import GithubSlugger from 'github-slugger';
import {
  CHECKER_EXAMPLES,
  FITS_AND_SOLVERS_EXAMPLES,
  LEAN_EXAMPLES,
} from './doc-supplements.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const PLUMB_ROOT = process.env.PLUMB_REPO
  ? path.resolve(process.env.PLUMB_REPO)
  : path.resolve(SITE_ROOT, '..', 'plumb');

const refIdx = process.argv.indexOf('--ref');
const GIT_REF = refIdx !== -1 ? process.argv[refIdx + 1] : process.env.PLUMB_REF || null;

const verIdx = process.argv.indexOf('--version');
const DOC_VERSION = verIdx !== -1 ? process.argv[verIdx + 1] : 'latest';

const SITE_URL = 'https://plumb-lang.sh';
const REPO_URL = 'https://github.com/plumblang/plumb';

if (!fs.existsSync(path.join(PLUMB_ROOT, 'guide'))) {
  console.error(`Cannot find Plumb repository at ${PLUMB_ROOT}. Set PLUMB_REPO=/path/to/plumb.`);
  process.exit(1);
}

const publicDir = path.join(SITE_ROOT, 'public');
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
  if (GIT_REF) {
    return execFileSync('git', ['-C', PLUMB_ROOT, 'show', `${GIT_REF}:${relPath}`], {
      encoding: 'utf8',
    });
  }
  return fs.readFileSync(path.join(PLUMB_ROOT, relPath), 'utf8');
}

function listPlumbStdFiles() {
  if (GIT_REF) {
    return execFileSync(
      'git',
      ['-C', PLUMB_ROOT, 'ls-tree', '-r', '--name-only', GIT_REF, '--', 'std/'],
      { encoding: 'utf8' },
    )
      .split(/\r?\n/)
      .filter((p) => p.endsWith('.plumb'))
      .sort();
  }
  const results = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.plumb')) {
        results.push(path.relative(PLUMB_ROOT, full).replace(/\\/g, '/'));
      }
    }
  };
  walk(path.join(PLUMB_ROOT, 'std'));
  return results.sort();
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
  `${claimCheckersIntro}\n\nSee [Lean 4 Integration](/docs/lean) for external proofs, counterproofs, and Mathlib/Physlib reuse.\n\n${compareAndDiag}\n\n${CHECKER_EXAMPLES}`;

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
    ) + `\n\n${LEAN_EXAMPLES}`;

const fitsAndSolversBody = `${fitsAndSolversRaw}\n\n${FITS_AND_SOLVERS_EXAMPLES}`;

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

const editorsBody = stripLeadingH1(rawEditors).replace(
  /\]\(vscode\/\)/g,
  `](${REPO_URL}/tree/main/editors/vscode)`,
);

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
  ['03-language.md#strict-json-schemas-for-data-artifacts', 'data-artifacts#strict-json-schemas-for-data-artifacts'],
  ['03-language.md#scopes-and-audit-policies', 'declarations#scopes-and-audit-policies'],
  ['07-checkers-and-diagnostics.md#check-a-proof-with-lean-4', 'lean'],
  ['07-checkers-and-diagnostics.md#linear-fits-and-emitted-factors', 'fits-and-solvers#linear-fits-and-emitted-factors'],
]);

function docWebPath(slug) {
  const prefix = DOC_VERSION === 'latest' ? '/docs' : `/docs/${DOC_VERSION}`;
  return slug === 'quickstart' ? prefix : `${prefix}/${slug}`;
}

function rewriteGuideLinks(md) {
  return md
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
    .replace(/\]\(\.\.\/examples\/([^)]+)\)/g, `](${REPO_URL}/blob/main/examples/$1)`)
    .replace(/\]\(\.\.\/schemas\/([^)]+)\)/g, `](${REPO_URL}/tree/main/schemas/$1)`)
    .replace(/\]\(\.\.\/llms\.txt\)/g, '](/llms.txt)')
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
  path.join(syntaxDir, 'plumb.tmLanguage.json'),
  readPlumbFile('editors/vscode/syntaxes/plumb.tmLanguage.json'),
  'utf8',
);

// 2. Sync public favicons from the site's brand assets
fs.copyFileSync(brandIcon, path.join(publicDir, 'favicon.svg'));
fs.copyFileSync(brandFavicon, path.join(publicDir, 'favicon.ico'));

// 3. Write structured std catalog JSON (used by the interactive /docs/std-reference browser)
if (DOC_VERSION === 'latest') {
  const dataDir = path.join(SITE_ROOT, 'src', 'data');
  ensureDir(dataDir);
  fs.writeFileSync(
    path.join(dataDir, 'std-catalog.json'),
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

  if (DOC_VERSION !== 'latest') continue;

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
    const id = slugger.slug(plain);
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
if (DOC_VERSION === 'latest') {
  for (const domain of stdCatalog.domains) {
    searchEntries.push({
      title: domain.name,
      chapter: 'Standard Library',
      section: 'Standard Library',
      href: `/docs/std/${domain.id}`,
      snippet: `${domain.namespace} ${domain.blurb}`.slice(0, 400),
    });
    for (const mod of domain.modules) {
      const modAnchor = mod.module.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
      searchEntries.push({
        title: mod.module,
        chapter: domain.shortName,
        section: `Standard Library · ${domain.shortName}`,
        href: `/docs/std/${domain.id}#${modAnchor}`,
        snippet: `${mod.subgroup} ${mod.description} ${mod.scopes.join(' ')}`.slice(0, 400),
      });
    }
  }
}

// 5. Sync llms.txt & generate llms-full.txt + search index (latest only)
if (DOC_VERSION === 'latest') {
  const exampleDir = path.join(publicDir, 'examples');
  ensureDir(exampleDir);
  for (const source of [
    'examples/cosmology/hubble_tension.plumb',
    'examples/quantum/bell_chsh.plumb',
    'examples/particle/muon_g2.plumb',
    'std/orbital.plumb',
  ]) {
    fs.writeFileSync(path.join(exampleDir, path.basename(source)), readPlumbFile(source));
  }

  const rawLlms = readPlumbFile('llms.txt');
  const webLlmsBody = rawLlms
    .replace(/\]\((?:\.\/|guide\/)?(0[1-8]-[a-z0-9-]+\.md)(#[^)]+)?\)/g, (_, file, hash = '') => {
      const redirected = ANCHOR_REDIRECTS.get(`${file}${hash}`);
      if (redirected) {
        const [targetSlug, targetHash] = redirected.split('#');
        return `](${SITE_URL}/docs/${targetSlug}.md${targetHash ? `#${targetHash}` : ''})`;
      }
      const slug = FILE_TO_SLUG.get(file);
      return slug ? `](${SITE_URL}/docs/${slug}.md${hash})` : `](${file}${hash})`;
    })
    .replace(/\]\((?:\.\/|guide\/)?SUMMARY\.md\)/g, `](${SITE_URL}/docs)`)
    .replace(/\]\(editors\/README\.md\)/g, `](${SITE_URL}/docs/editors.md)`)
    .replace(/\]\(schemas\/([^)]+)\)/g, `](${REPO_URL}/tree/main/schemas/$1)`)
    .replace(/\]\(\.\.\/llms\.txt\)/g, `](${SITE_URL}/llms.txt)`)
    .replace(/\]\(\.\.\/README\.md\)/g, `](${SITE_URL}/)`)
    .replace(/^## Guide$/m, '## Guide (Raw Markdown at `/docs/<slug>.md`)');

  const extraPages = [
    `- [Declarations](${SITE_URL}/docs/declarations.md) — Conventions, assumptions, roles, measurements, theories, rules, claims, comparisons, and scopes.`,
    `- [Data artifacts](${SITE_URL}/docs/data-artifacts.md) — CSV, JSON, and FITS data files, finite folds, and inline tables.`,
    `- [Lean 4 integration](${SITE_URL}/docs/lean.md) — Proofs, counterproofs, lowering targets, and Lake/Mathlib reuse.`,
    `- [Linear fits and solvers](${SITE_URL}/docs/fits-and-solvers.md) — Projected GLS fits, emitted factors, CLASS, CAMB, and Python parity examples.`,
    `- [CLI reference](${SITE_URL}/docs/cli.md) — Full command table and exit codes.`,
    `- [Editor and LSP setup](${SITE_URL}/docs/editors.md) — VS Code, Neovim, Helix, and Zed configuration.`,
  ].join('\n');

  const agentMeta = [
    '',
    `- Website: ${SITE_URL}`,
    `- Full single-file guide: ${SITE_URL}/llms-full.txt`,
    `- Install (macOS / Linux): \`curl -LsSf ${SITE_URL}/install.sh | sh\` or \`brew install plumblang/tap/plumb\``,
    `- Install (Windows): \`irm ${SITE_URL}/install.ps1 | iex\` or \`scoop bucket add plumblang https://github.com/plumblang/scoop-bucket && scoop install plumblang/plumb\``,
    `- Install (npm): \`npm install -g plumb-lang\` (\`npx plumb-lang\`)`,
    `- Repository & Releases: ${REPO_URL}`,
  ].join('\n');

  const webLlms =
    webLlmsBody.replace(/(^> .+(?:\r?\n> .+)*)/m, `$1\n${agentMeta}`).trimEnd() +
    `\n\n### Additional Reference Pages\n\n${extraPages}\n`;

  const llmsFullChunks = [
    ...GUIDE_FILES.map((file) => rawGuide[file].trim()),
    rawEditors.trim(),
  ];

  fs.writeFileSync(path.join(publicDir, 'llms.txt'), webLlms, 'utf8');
  fs.writeFileSync(
    path.join(publicDir, 'llms-full.txt'),
    llmsFullChunks.join('\n\n---\n\n') + '\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(publicDir, 'docs-search.json'),
    JSON.stringify(searchEntries, null, 2),
    'utf8',
  );
}

console.log(
  `Synced ${PAGES.length} docs pages (${DOC_VERSION}), ${stdCatalog.totalModules} std modules (${stdCatalog.totalScopes} scopes across ${stdCatalog.domains.length} domains), llms.txt, and TextMate grammar from Plumb${GIT_REF ? ` (${GIT_REF})` : ''}.`,
);
