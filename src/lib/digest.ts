// The monthly fleet digest — one JSON per month under src/data/digest/, written by
// scripts/collect-digest.mjs (on a schedule by .github/workflows/digest.yml). This module
// loads them for /digest, /digest/<YYYY-MM> and /digest/rss.xml so the three agree.

export interface DigestHighlight {
  sha: string;
  date: string;
  pr: number | null;
  type: string;
  scope: string | null;
  breaking: boolean;
  subject: string;
}

export interface DigestRepo {
  repo: string;
  prs: number;
  botPrs: number;
  directCommits: number;
  types: Record<string, number>;
  highlights: DigestHighlight[];
}

export interface Digest {
  month: string;
  partial: boolean;
  window: { from: string; to: string };
  totals: {
    prs: number;
    botPrs: number;
    directCommits: number;
    reposTouched: number;
    features: number;
    fixes: number;
    releases: number;
  };
  releases: { repo: string; version: string; date: string }[];
  coverage: {
    htpx: { redAdded: number; redRemoved: number; blueAdded: number; blueRemoved: number };
    sigma: { added: number; removed: number };
    loopClosed: { start: number | null; end: number } | null;
  };
  writeups: { slug: string; title: string; date: string | null }[];
  repos: DigestRepo[];
}

const files = import.meta.glob<Digest>('../data/digest/*.json', { eager: true, import: 'default' });

/** Every committed month, newest first. A month-to-date preview is never listed. */
export const digests: Digest[] = Object.values(files)
  .filter((d) => !d.partial)
  .sort((a, b) => b.month.localeCompare(a.month));

export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export const prUrl = (repo: string, pr: number | null, sha: string, githubBase: string) =>
  pr ? `${githubBase}/${repo}/pull/${pr}` : `${githubBase}/${repo}/commit/${sha}`;

/** One-line summary for a card or an RSS item. */
export function headline(d: Digest): string {
  const t = d.totals;
  const parts = [
    `${t.prs} PR${t.prs === 1 ? '' : 's'} merged across ${t.reposTouched} repo${t.reposTouched === 1 ? '' : 's'}`,
    `${t.features} feature${t.features === 1 ? '' : 's'}, ${t.fixes} fix${t.fixes === 1 ? '' : 'es'}`,
  ];
  if (t.releases) parts.push(`${t.releases} release${t.releases === 1 ? '' : 's'}`);
  const red = d.coverage.htpx.redAdded;
  const blue = d.coverage.htpx.blueAdded;
  if (red || blue) parts.push(`+${red} red / +${blue} blue htpx entries`);
  if (d.coverage.sigma.added) parts.push(`+${d.coverage.sigma.added} Sigma rules`);
  return parts.join(' · ');
}

/** Conventional-commit type counts other than the highlighted ones, as "docs 4 · ci 2". */
export function otherTypes(r: DigestRepo): string {
  return Object.entries(r.types)
    .filter(([t]) => !['feat', 'fix', 'perf'].includes(t))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([t, n]) => `${t} ${n}`)
    .join(' · ');
}
