#!/usr/bin/env node
// collect-digest.mjs — build one month's fleet digest: src/data/digest/<YYYY-MM>.json.
//
//   node scripts/collect-digest.mjs                  # the previous calendar month (UTC)
//   node scripts/collect-digest.mjs --month 2026-11  # a named month
//   node scripts/collect-digest.mjs --strict         # a missing or too-shallow repo is an error
//
// The /digest page renders these files; .github/workflows/digest.yml runs this on the 1st of
// each month and opens a PR with the result, so a month is published only once a human merges it.
//
// WHERE THE FACTS COME FROM. Git history only — the same sibling clones every other collector
// reads — so the digest is a pure, offline function of the fleet and re-running it for a past
// month gives the same answer. No GitHub API, no token, no rate limit:
//
//   merged PRs   first-parent commits on each default branch whose committer date falls in the
//                month. Every dotgibson repo squash-merges, so one PR is one first-parent commit
//                whose subject ends "(#N)"; a commit without that suffix is a direct push.
//   highlights   the human-authored feat / fix / perf / breaking (`!`) subjects among them. Bot
//                authors (`…[bot]`: renovate, the fleet-sync App) are counted, not listed.
//   releases     dated `## [vX.Y.Z] - YYYY-MM-DD` headings in each repo's CHANGELOG.md.
//   coverage     a diff of the tree at the month's start against its end: htpx entries/red|blue
//                added/removed, dotfiles-Defense detections/sigma rules added/removed, and the
//                purple loop's "Closed loops" row count read from detections/PURPLE-LOOP.md at
//                both ends (the same report collect-coverage.mjs reads for /scoreboard).
//   write-ups    src/content/writeups/*.md files added to THIS repo in the month.
//
// "The month's start" is the last first-parent commit before 00:00 UTC on the 1st, which is why
// the history has to reach past the month: a shallow clone without that commit is refused under
// --strict rather than silently diffing from the wrong base (digest.yml unshallows first).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFleetRepos } from './lib/fleet-repos.mjs';
import { resolveFleetRoot } from './lib/fleet-root.mjs';

const webRepo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const strict = args.includes('--strict');
const monthArg = args[args.indexOf('--month') + 1];

// ── The window ─────────────────────────────────────────────────────────────────
function previousMonth(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 7);
}
const month = args.includes('--month') ? monthArg : previousMonth();
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? '')) {
  console.error(`collect-digest: --month wants YYYY-MM, got "${month}"`);
  process.exit(2);
}
const [yy, mm] = month.split('-').map(Number);
const start = new Date(Date.UTC(yy, mm - 1, 1));
const end = new Date(Date.UTC(yy, mm, 1));
if (start > new Date()) {
  console.error(`collect-digest: ${month} has not started yet`);
  process.exit(2);
}
const partial = end > new Date(); // a month-to-date preview, never committed by the workflow

// ── Repos ──────────────────────────────────────────────────────────────────────
// fleet-repos.txt is the one list; this repo reads itself in place (it is not in that list,
// since no collector clones the site), and dotfiles-nvim is read when present — it owns the
// editor but no other collector reads it, so adding it to fleet-repos.txt would make every
// workflow clone it for nothing. digest.yml clones it beside the fleet.
const { root } = resolveFleetRoot(webRepo);
const OPTIONAL = ['dotfiles-nvim'];
const repos = [
  ...readFleetRepos().all.map((r) => ({ name: r, dir: join(root, r), required: true })),
  ...OPTIONAL.map((r) => ({ name: r, dir: join(root, r), required: false })),
  { name: 'dotfiles-web', dir: webRepo, required: true },
];

const problems = [];
const git = (dir, ...a) =>
  execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
const tryGit = (dir, ...a) => {
  try {
    return git(dir, ...a);
  } catch {
    return null;
  }
};
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

/** Last first-parent commit strictly before `when`, or null. */
function commitBefore(dir, when) {
  return tryGit(dir, 'rev-list', '-1', '--first-parent', `--before=${when.toISOString()}`, 'HEAD')?.trim() || null;
}

/** Name-status diff between two commits under `paths`, as [{status, path}]. */
function diffPaths(dir, from, to, paths) {
  if (!to) return [];
  const out = git(dir, 'diff', '--no-renames', '--name-status', from ?? EMPTY_TREE, to, '--', ...paths);
  return out
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      const [status, path] = l.split('\t');
      return { status: status[0], path };
    });
}

const showFile = (dir, rev, path) => (rev ? tryGit(dir, 'show', `${rev}:${path}`) : null);

// ── Commits → PRs ──────────────────────────────────────────────────────────────
const CC = /^(\w+)(?:\(([^)]*)\))?(!)?:\s*(.+)$/;
const HIGHLIGHT = new Set(['feat', 'fix', 'perf']);
const US = '\x1f';

function monthCommits(dir) {
  const fmt = ['%H', '%an', '%cI', '%s'].join(US);
  const out = git(
    dir,
    'log',
    '--first-parent',
    `--since=${start.toISOString()}`,
    `--until=${end.toISOString()}`,
    `--format=${fmt}`,
    'HEAD',
  );
  return out
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      const [sha, author, date, subject] = l.split(US);
      return { sha, author, date, subject };
    })
    .filter((c) => {
      const t = new Date(c.date);
      return t >= start && t < end;
    });
}

function classify(c) {
  const prMatch = c.subject.match(/\s*\(#(\d+)\)$/);
  const pr = prMatch ? Number(prMatch[1]) : null;
  const subject = prMatch ? c.subject.slice(0, prMatch.index) : c.subject;
  const m = subject.match(CC);
  return {
    sha: c.sha.slice(0, 12),
    date: c.date.slice(0, 10),
    pr,
    bot: /\[bot\]$/.test(c.author),
    type: m ? m[1].toLowerCase() : 'other',
    scope: m?.[2] || null,
    breaking: Boolean(m?.[3]),
    subject: m ? m[4] : subject,
  };
}

// ── Releases ───────────────────────────────────────────────────────────────────
const RELEASE = /^## \[(v?\d+\.\d+\.\d+[^\]]*)\]\s*[-–—]\s*(\d{4}-\d{2}-\d{2})/gm;
function monthReleases(dir) {
  const path = join(dir, 'CHANGELOG.md');
  if (!existsSync(path)) return [];
  const text = readFileSync(path, 'utf8');
  return [...text.matchAll(RELEASE)]
    .map((m) => ({ version: m[1].startsWith('v') ? m[1] : `v${m[1]}`, date: m[2] }))
    .filter((r) => r.date.startsWith(month));
}

// ── Coverage ───────────────────────────────────────────────────────────────────
function closedLoops(text) {
  if (!text) return null;
  let inClosed = false;
  let rows = 0;
  for (const line of text.split('\n')) {
    const h = line.match(/^## (.+)$/);
    if (h) {
      inClosed = /^closed loops/i.test(h[1]);
      continue;
    }
    // A data row: starts with a backticked id (header and |---| rows do not).
    if (inClosed && /^\|\s*`[^`]+`/.test(line)) rows += 1;
  }
  return rows;
}

// ── Walk the fleet ─────────────────────────────────────────────────────────────
const out = {
  month,
  partial,
  window: { from: start.toISOString(), to: end.toISOString() },
  totals: { prs: 0, botPrs: 0, directCommits: 0, reposTouched: 0, features: 0, fixes: 0, releases: 0 },
  releases: [],
  coverage: {
    htpx: { redAdded: 0, redRemoved: 0, blueAdded: 0, blueRemoved: 0 },
    sigma: { added: 0, removed: 0 },
    loopClosed: null,
  },
  writeups: [],
  repos: [],
};

for (const repo of repos) {
  if (!existsSync(join(repo.dir, '.git'))) {
    const msg = `${repo.name}: no clone at ${repo.dir}`;
    if (repo.required) problems.push(msg);
    else console.warn(`collect-digest: ${msg} (optional, skipped)`);
    continue;
  }
  const shallow = tryGit(repo.dir, 'rev-parse', '--is-shallow-repository')?.trim() === 'true';
  const base = commitBefore(repo.dir, start);
  const tip = commitBefore(repo.dir, end);
  if (!base && shallow) {
    problems.push(`${repo.name}: shallow clone does not reach before ${month} (git fetch --unshallow)`);
  }

  const commits = monthCommits(repo.dir).map(classify);
  const human = commits.filter((c) => !c.bot);
  const prs = commits.filter((c) => c.pr !== null);
  const types = {};
  for (const c of human) types[c.type] = (types[c.type] ?? 0) + 1;
  const highlights = human
    .filter((c) => HIGHLIGHT.has(c.type) || c.breaking)
    .map(({ sha, date, pr, type, scope, breaking, subject }) => ({ sha, date, pr, type, scope, breaking, subject }));
  const releases = monthReleases(repo.dir);

  if (commits.length || releases.length) {
    out.repos.push({
      repo: repo.name,
      prs: prs.filter((c) => !c.bot).length,
      botPrs: prs.filter((c) => c.bot).length,
      directCommits: commits.filter((c) => c.pr === null).length,
      types,
      highlights,
    });
  }
  out.totals.prs += prs.filter((c) => !c.bot).length;
  out.totals.botPrs += prs.filter((c) => c.bot).length;
  out.totals.directCommits += commits.filter((c) => c.pr === null).length;
  out.totals.features += highlights.filter((h) => h.type === 'feat').length;
  out.totals.fixes += highlights.filter((h) => h.type === 'fix').length;
  for (const r of releases) out.releases.push({ repo: repo.name, ...r });

  if (repo.name === 'htpx') {
    for (const d of diffPaths(repo.dir, base, tip, ['entries/red', 'entries/blue'])) {
      if (!d.path.endsWith('.md')) continue;
      const side = d.path.startsWith('entries/red/') ? 'red' : 'blue';
      if (d.status === 'A') out.coverage.htpx[`${side}Added`] += 1;
      if (d.status === 'D') out.coverage.htpx[`${side}Removed`] += 1;
    }
  }
  if (repo.name === 'dotfiles-Defense') {
    for (const d of diffPaths(repo.dir, base, tip, ['detections/sigma'])) {
      if (!/\.ya?ml$/.test(d.path)) continue;
      if (d.status === 'A') out.coverage.sigma.added += 1;
      if (d.status === 'D') out.coverage.sigma.removed += 1;
    }
    const loopPath = 'detections/PURPLE-LOOP.md';
    const before = closedLoops(showFile(repo.dir, base, loopPath));
    const after = closedLoops(showFile(repo.dir, tip, loopPath));
    if (after !== null) out.coverage.loopClosed = { start: before, end: after }; // start null = the report did not exist yet
  }
  if (repo.name === 'dotfiles-web') {
    for (const d of diffPaths(repo.dir, base, tip, ['src/content/writeups'])) {
      if (d.status !== 'A' || !d.path.endsWith('.md')) continue;
      const text = showFile(repo.dir, tip, d.path) ?? '';
      const fm = (key) => text.match(new RegExp(`^${key}:\\s*["']?(.+?)["']?\\s*$`, 'm'))?.[1] ?? null;
      const slug = d.path.replace(/^src\/content\/writeups\//, '').replace(/\.md$/, '');
      out.writeups.push({ slug, title: fm('title') ?? slug, date: fm('date') });
    }
  }
}

if (problems.length) {
  const say = strict ? console.error : console.warn;
  say(`collect-digest: ${problems.length} problem(s):\n  • ${problems.join('\n  • ')}`);
  if (strict) process.exit(1);
}

out.totals.reposTouched = out.repos.length;
out.totals.releases = out.releases.length;
out.releases.sort((a, b) => a.date.localeCompare(b.date) || a.repo.localeCompare(b.repo));
// Busiest repo first, so the page leads with where the month's work went.
out.repos.sort((a, b) => b.prs - a.prs || b.highlights.length - a.highlights.length || a.repo.localeCompare(b.repo));

const dest = join(webRepo, 'src', 'data', 'digest', `${month}.json`);
mkdirSync(dirname(dest), { recursive: true });
writeFileSync(dest, `${JSON.stringify(out, null, 2)}\n`);
const t = out.totals;
console.log(
  `collect-digest: ${month}${partial ? ' (month to date)' : ''} → ${t.prs} PRs (+${t.botPrs} bot) across ` +
    `${t.reposTouched} repos, ${t.features} feat / ${t.fixes} fix, ${t.releases} release(s) → ${dest}`,
);
