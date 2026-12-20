# Plumb Website (`site`)

Static documentation and landing website for [Plumb](https://github.com/plumblang/plumb), built with Astro, Shiki (loading Plumb's official TextMate grammar), and KaTeX, ready for zero-config deployment on Vercel.

## Development

```sh
npm ci
npm run dev
```

## Syncing from `../plumb`

The installer guide at [`/docs`](https://plumb-lang.sh/docs) uses the release tag. The [source guide](https://plumb-lang.sh/docs/main) uses a pinned commit. Both revisions live in [`src/config/versions.json`](src/config/versions.json).

To rebuild the current guides, fetch the two Git objects in `../plumb` and run `npm run sync`. Set `PLUMB_REPO` to use a different local Plumb checkout. Sync reads committed files from each revision and leaves the compiler checkout untouched.

Sync publishes both agent skills from the same Git revision as each guide.
The installer copies live under `/skills/` and the source copies under
`/docs/main/skills/`. Run `check:docs` with both binaries to verify the
release version, exercise the examples and compare each skill with the
copy bundled in its CLI.

To advance the source guide, use the following commands.

```sh
git -C ../plumb fetch origin --tags
npm run sync -- --ref origin/main
```

When a new installer is published, update `release` in `src/config/versions.json` to the published number and run `npm run sync`. Review any syntax differences in `scripts/doc-supplements.mjs` and the Quickstart migration instructions. Commit the generated Markdown, standard-library catalogs, TextMate grammars, examples, search indexes and agent guides so Vercel can build from this repository alone.

The site's brand assets live in `public/brand/`. Sync copies `plumb-icon.svg` and `favicon.ico` from that directory to `public/favicon.svg` and `public/favicon.ico`, respectively.

## Configuration

Update domain, release status, and project contact details in [`src/config/site.ts`](src/config/site.ts) (and `site` in [`astro.config.mjs`](astro.config.mjs)) once your Vercel domain is connected.

## Build & Preview

```sh
npm run check
npm run build
npm run check:docs
npm run preview
```

`npm run check:docs` verifies links, anchors, search targets and edition-specific assets in `dist/`. To run the marked examples and downloads offline, supply the absolute executable paths. The source build fetches the data it needs while online.

```sh
export PLUMB_RELEASE_BIN=/path/to/release/plumb
export PLUMB_SOURCE_BIN=/path/to/source/plumb
"$PLUMB_SOURCE_BIN" data fetch std.astroparticle.solar_neutrinos std.cosmology.expansion
npm run check:docs
```
