#!/usr/bin/env node
// collect-coverage.mjs — derive the ATT&CK detection-coverage snapshot from the sibling
// dotfiles-Defense repo and write it to src/data/coverage.json, which the /purple page
// renders beneath the corpus.
//
// Why: dotfiles-Defense's Sigma rules (detections/sigma/**/*.yml) are the source of truth
// for what the blue side actually detects. Each rule carries ATT&CK tactic tags
// (attack.<tactic>) and technique tags (attack.tXXXX[.YYY]) and a logsource. This is the
// same roll-up dotfiles-Defense ships as detections/navigator/COVERAGE.md (via
// gen-coverage.sh) — mirrored here in JS so the site shows live coverage without
// hand-retyping it. Three views: by ATT&CK tactic, by technique, by logsource.
//
//   node scripts/collect-coverage.mjs            # dotfiles-Defense is a sibling of this repo
//   DOTFILES_ROOT=/path/to/repos node scripts/collect-coverage.mjs
//
// Defensive, exactly like collect-corpus.mjs: if dotfiles-Defense isn't checked out (e.g.
// the Pages CI runner only clones dotfiles-web), leave the committed coverage.json
// untouched and exit 0 rather than zeroing it. Pass --strict (or STRICT=1) to make a
// missing sibling a HARD ERROR instead, so an "about to publish" run can't ship stale data.

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveFleetRoot } from './lib/fleet-root.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRepo = resolve(__dirname, '..');


const { root, via: rootVia } = resolveFleetRoot(webRepo, 'dotfiles-Defense');
if (rootVia === 'main worktree') {
  // Say so. Silently reaching outside this checkout for inputs is the kind of thing
  // that should appear in a build log, not be inferred later from a surprising diff.
  console.log(`[collect-coverage] running from a linked worktree — reading the fleet at ${root}`);
}
const strict = process.argv.includes('--strict') || process.env.STRICT === '1';
const out = join(webRepo, 'src', 'data', 'coverage.json');

const sigma = join(root, 'dotfiles-Defense', 'detections', 'sigma');
if (!existsSync(sigma) || !statSync(sigma).isDirectory()) {
  const msg = `collect-coverage: dotfiles-Defense detections/sigma not found under ${sigma}`;
  if (strict) {
    console.error(`${msg} — refusing to ship stale coverage (--strict).`);
    process.exit(1);
  }
  console.warn(`${msg} — leaving committed coverage.json untouched.`);
  process.exit(0);
}

// ATT&CK enterprise tactics: tag slug -> [display name, TA id], in kill-chain order.
// Matching against this fixed set (not any attack.\w+) keeps reference URLs
// (attack.mitre.org) and technique tags (attack.tNNNN) out of the tactic tally —
// the same guard gen-coverage.sh uses.
const TACTICS = [
  ['reconnaissance', 'Reconnaissance', 'TA0043'],
  ['resource_development', 'Resource Development', 'TA0042'],
  ['initial_access', 'Initial Access', 'TA0001'],
  ['execution', 'Execution', 'TA0002'],
  ['persistence', 'Persistence', 'TA0003'],
  ['privilege_escalation', 'Privilege Escalation', 'TA0004'],
  ['defense_evasion', 'Defense Evasion', 'TA0005'],
  ['credential_access', 'Credential Access', 'TA0006'],
  ['discovery', 'Discovery', 'TA0007'],
  ['lateral_movement', 'Lateral Movement', 'TA0008'],
  ['collection', 'Collection', 'TA0009'],
  ['command_and_control', 'Command and Control', 'TA0011'],
  ['exfiltration', 'Exfiltration', 'TA0010'],
  ['impact', 'Impact', 'TA0040'],
];

// Walk detections/sigma/<dir>/*.yml (two levels, matching gen-coverage.sh's */*.yml glob).
function ruleFiles() {
  const files = [];
  for (const d of readdirSync(sigma)) {
    const dir = join(sigma, d);
    if (!statSync(dir).isDirectory()) continue;
    for (const f of readdirSync(dir)) {
      if (f.endsWith('.yml')) files.push({ dir: d, path: join(dir, f), stem: f.replace(/\.yml$/, '') });
    }
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

const techRe = /attack\.(t\d+(?:\.\d+)?)/gi;
const prodRe = /^\s*product:\s*(\S+)\s*$/gm;
const titleRe = /^title:/gm;

const tacTech = new Map(); // slug -> Set(technique)
const tacRules = new Map(); // slug -> Set(stem)
const techRules = new Map(); // technique -> Set(stem)
const dirRules = new Map(); // dir -> Set(stem)
const dirProd = new Map(); // dir -> Set(product)
let ruleCount = 0;
let documentCount = 0;

for (const { dir, path, stem } of ruleFiles()) {
  const text = readFileSync(path, 'utf8');
  ruleCount += 1;
  documentCount += (text.match(titleRe) || []).length;

  const techs = new Set([...text.matchAll(techRe)].map((m) => 'T' + m[1].slice(1).toUpperCase()));
  const tactics = TACTICS.map(([slug]) => slug).filter((slug) =>
    new RegExp(`attack\\.${slug}\\b`).test(text),
  );

  for (const t of techs) (techRules.get(t) ?? techRules.set(t, new Set()).get(t)).add(stem);
  for (const slug of tactics) {
    const ts = tacTech.get(slug) ?? tacTech.set(slug, new Set()).get(slug);
    for (const t of techs) ts.add(t);
    (tacRules.get(slug) ?? tacRules.set(slug, new Set()).get(slug)).add(stem);
  }
  (dirRules.get(dir) ?? dirRules.set(dir, new Set()).get(dir)).add(stem);
  for (const m of text.matchAll(prodRe)) (dirProd.get(dir) ?? dirProd.set(dir, new Set()).get(dir)).add(m[1]);
}

// Sort T1098 before T1098.001 before T1136.003: numeric on the base id, then the sub.
const techKey = (t) => {
  const [base, sub] = t.slice(1).split('.');
  return [Number(base), sub ? Number(sub) : -1];
};
const techSort = (a, b) => {
  const [ab, as] = techKey(a);
  const [bb, bs] = techKey(b);
  return ab - bb || as - bs;
};

const tactics = TACTICS.filter(([slug]) => tacRules.has(slug)).map(([slug, name, id]) => ({
  id,
  name,
  techniques: tacTech.get(slug).size,
  rules: tacRules.get(slug).size,
}));

const techniques = [...techRules.keys()].sort(techSort).map((t) => ({
  id: t,
  rules: techRules.get(t).size,
  ruleNames: [...techRules.get(t)].sort(),
}));

const logsources = [...dirRules.keys()].sort().map((d) => ({
  dir: d,
  products: [...(dirProd.get(d) ?? new Set())].sort(),
  rules: dirRules.get(d).size,
}));

// ── The purple loop ─────────────────────────────────────────────────────────────
// The roll-up above answers "what does the blue side detect". The /scoreboard page asks
// the harder question a purple team actually asks of each ATTACK: is there a rule here,
// and has a replay fixture shown it fires? dotfiles-Defense already answers that in
// detections/PURPLE-LOOP.md — generated by purple-loop.sh and drift-gated in its CI with
// --check — so this parses that committed report rather than re-deriving the join. Same
// repo, same commit as the Sigma walk above, so one provenance stamp covers both, and no
// new source is added to data-stamps.jq. A fourth definition of "what counts as proven"
// is exactly what Defense's header warns against; reading its own output keeps it at one.
//
// Running `purple-loop.sh --list` instead would need the pinned htpx corpus fetched over
// the network; the committed report is already that function of the pin, offline.
//
// Section heading → state. Matched on the heading's leading words so a reworded
// explanation under it does not change the classification; an unknown `## ` section is
// a hard error, because silently dropping a class of attacks would overstate closure.
const LOOP_SECTIONS = [
  [/^closed loops/i, 'closed'],
  [/^claimed but not yet proven/i, 'unproven'],
  [/^no detection here/i, 'undetected'],
  [/^declared unpaired/i, 'unpaired'],
];

function parseLoop(path) {
  const text = readFileSync(path, 'utf8');
  const pin = text.match(/^Corpus: `([^`]+)` at `([0-9a-f]+)` \(([^)]+)\)/m);
  const attacks = [];
  let state = null;
  let header = null;
  for (const line of text.split('\n')) {
    const h = line.match(/^## (.+)$/);
    if (h) {
      const hit = LOOP_SECTIONS.find(([re]) => re.test(h[1]));
      if (!hit) throw new Error(`collect-coverage: unknown PURPLE-LOOP.md section "${h[1]}"`);
      state = hit[1];
      header = null;
      continue;
    }
    if (!state || !line.startsWith('|')) continue;
    const cells = line.replace(/^\|\s*|\s*\|\s*$/g, '').split(/\s+\|\s+/);
    if (!header) {
      header = cells.map((c) => c.toLowerCase());
      continue;
    }
    if (/^-+$/.test(cells[0])) continue;
    const ticks = (c) => [...(c ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    const col = (name) => cells[header.findIndex((h) => h.startsWith(name))];
    const id = ticks(cells[0])[0];
    if (!id) continue;
    const row = { id, state, techniques: ticks(col('att&ck')) };
    if (state !== 'unpaired') row.detection = ticks(col('paired detection'))[0] ?? null;
    if (state === 'closed' || state === 'unproven') row.rules = ticks(col('rule'));
    if (state === 'closed') {
      // "sigma · `row`, cloud · `row`" → [{ plane, fixture }]
      row.proof = [...(col('proven by') ?? '').matchAll(/(\w+) · `([^`]+)`/g)].map((m) => ({
        plane: m[1],
        fixture: m[2],
      }));
    }
    if (state === 'unproven') row.why = col('why unproven') ?? null;
    if (state === 'unpaired') row.why = col('reason') ?? null;
    attacks.push(row);
  }
  if (attacks.length === 0) throw new Error(`collect-coverage: no attack rows parsed from ${path}`);
  const counts = Object.fromEntries(LOOP_SECTIONS.map(([, s]) => [s, 0]));
  for (const a of attacks) counts[a.state] += 1;
  const detectable = counts.closed + counts.unproven;
  return {
    path: 'detections/PURPLE-LOOP.md',
    corpus: pin ? { repo: pin[1], commit: pin[2], version: pin[3] } : null,
    attackCount: attacks.length,
    counts,
    // The headline: of the attacks with a rule in this repo, how many are PROVEN to fire.
    // The same ratio PURPLE-LOOP.md prints, recomputed so the two cannot disagree silently.
    provenPct: detectable ? Math.round((counts.closed / detectable) * 100) : 0,
    attacks: attacks.sort((a, b) => a.id.localeCompare(b.id)),
  };
}

const loopPath = join(root, 'dotfiles-Defense', 'detections', 'PURPLE-LOOP.md');
let loop = null;
if (existsSync(loopPath)) {
  loop = parseLoop(loopPath);
} else if (strict) {
  console.error(`collect-coverage: ${loopPath} not found — refusing to ship coverage without the purple loop (--strict).`);
  process.exit(1);
} else {
  console.warn(`collect-coverage: ${loopPath} not found — writing coverage without the purple loop.`);
}

// Provenance stamp — same rationale as collect-corpus.mjs: without a date and a source
// reference, a stale coverage.json is indistinguishable from a fresh one. Defensive by
// design, so a non-git source directory stamps a null commit instead of failing.
function sourceCommit(dir) {
  try {
    return execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

const coverage = {
  generatedAt: new Date().toISOString().slice(0, 10),
  generatedFrom: {
    repo: 'dotfiles-Defense',
    path: 'detections/sigma',
    commit: sourceCommit(join(root, 'dotfiles-Defense')),
  },
  ruleCount,
  documentCount,
  techniqueCount: techniques.length,
  tacticCount: tactics.length,
  logsourceCount: logsources.length,
  tactics,
  techniques,
  logsources,
  loop,
};

writeFileSync(out, JSON.stringify(coverage, null, 2) + '\n');
console.log(
  `collect-coverage: wrote ${out} — ${ruleCount} rules, ${techniques.length} techniques, ${tactics.length} tactics, ${logsources.length} logsources` +
    (loop ? `, purple loop ${loop.counts.closed}/${loop.attackCount} closed` : ''),
);
