import { getCollection } from 'astro:content';
import { SITE } from './site';
import releaseCatalog from '../data/std-catalog.json';
import sourceCatalog from '../data/std-main.json';

export interface DocSection {
  key: string;
  label: string;
}

export const DOC_SECTIONS: readonly DocSection[] = [
  { key: 'Getting Started', label: 'Getting Started' },
  { key: 'Language & Data', label: 'Language & Data' },
  { key: 'Physics & Modeling', label: 'Physics & Modeling' },
  { key: 'Verification & Tooling', label: 'Verification & Tooling' },
  { key: 'Standard Library', label: 'Standard Library' },
] as const;

export const editions = {
  latest: {
    label: SITE.version,
    prefix: '/docs',
    ref: SITE.releaseTag,
    catalog: releaseCatalog,
    assets: '',
  },
  main: {
    label: 'main',
    prefix: '/docs/main',
    ref: SITE.sourceCommit,
    catalog: sourceCatalog,
    assets: '/docs/main',
  },
} as const;

export type Edition = keyof typeof editions;
export const editionIds = Object.keys(editions) as Edition[];

export function docSlug(id: string) {
  return id.replace(/^main\//, '');
}

export function docHref(id: string, version: Edition) {
  const slug = docSlug(id);
  const base = editions[version].prefix;
  return slug === 'quickstart' ? base : `${base}/${slug}`;
}

export async function guides() {
  const all = await getCollection('docs');
  return editionIds.map((version) => {
    const docs = all.filter((d) => d.data.version === version)
      .sort((a, b) => a.data.order - b.data.order);
    return {
      version, docs, ...editions[version],
      params: { edition: version === 'main' ? 'main' : undefined },
    };
  });
}
