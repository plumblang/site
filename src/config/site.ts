import versions from './versions.json';

const releaseTag = `v${versions.release}`;

export const SITE = {
  name: 'Plumb',
  tagline: 'Test your theory against real data',
  description:
    'Write a physics model in Plumb, by hand or with an AI agent. Check it against published measurements and trace each result to its assumptions.',
  url: 'https://plumb-lang.sh',
  version: versions.release,
  releaseTag,
  sourceCommit: versions.main,
  license: 'BSD-3-Clause',
  licenseUrl: 'https://opensource.org/licenses/BSD-3-Clause',
  author: {
    name: 'Szymon Prajs',
    url: 'https://github.com/sprajs',
  },
  project: {
    githubUrl: 'https://github.com/plumblang/plumb',
    discussionsUrl: 'https://github.com/plumblang/plumb/discussions',
    issuesUrl: 'https://github.com/plumblang/plumb/issues',
    releasesUrl: 'https://github.com/plumblang/plumb/releases',
    latestReleaseUrl: `https://github.com/plumblang/plumb/releases/tag/${releaseTag}`,
    changelogUrl: `https://github.com/plumblang/plumb/blob/${releaseTag}/CHANGELOG.md`,
    contactEmail: 'contact@plumb-lang.sh',
  },
} as const;
