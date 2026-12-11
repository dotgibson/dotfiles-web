// writeups.ts — the data model behind /writeups. A write-up's frontmatter names the htpx
// attacks the box exercised; this joins each one to the two generated datasets the site
// already ships, so the technique panel is derived, never hand-typed:
//   • corpus.json `pairs`  — the attack's title, ATT&CK tactic/phase and paired detection
//   • coverage.json `loop` — whether dotfiles-Defense has a rule and a fixture that fires it
// Unknown ids never reach here: the collection schema (src/content.config.ts) fails the build.
import type { CollectionEntry } from 'astro:content';
import corpus from '../data/corpus.json';
import { loop, stateMeta, STATE_RANK, attackUrl, htpxUrl, type LoopState } from './scoreboard';

type Pair = {
  id: string;
  attack: string;
  detection: string;
  group: string;
  phase: string | null;
  tactic: string | null;
  techniques: string[];
};

const pairs = new Map((corpus as { pairs: Pair[] }).pairs.map((p) => [p.id, p]));
const loopById = new Map((loop?.attacks ?? []).map((a) => [a.id, a]));

export type WriteupRow = {
  id: string;
  title: string;
  phase: string;
  tactic: string | null;
  techniques: string[];
  detection: string;
  blueId: string | null;
  state: LoopState | null;
  stateLabel: string;
  rules: string[];
  url: string;
};

/** One row per htpx id, in the order the write-up lists them (the order of the box). */
export function rows(entry: CollectionEntry<'writeups'>): WriteupRow[] {
  return entry.data.htpx.flatMap((id) => {
    const p = pairs.get(id);
    if (!p) return [];
    const l = loopById.get(id);
    return [
      {
        id,
        title: p.attack,
        phase: p.phase ?? 'Unmapped',
        tactic: p.tactic,
        techniques: p.techniques,
        detection: p.detection,
        blueId: l?.detection ?? null,
        state: l?.state ?? null,
        stateLabel: l ? stateMeta[l.state].label : 'Not in the loop yet',
        rules: l?.rules ?? [],
        url: htpxUrl(id),
      },
    ];
  });
}

/** Every technique the page cites: the htpx-derived ones plus any listed by hand. */
export function techniques(entry: CollectionEntry<'writeups'>): string[] {
  const fromPairs = rows(entry).flatMap((r) => r.techniques);
  return [...new Set([...entry.data.attack, ...fromPairs])].sort((a, b) =>
    a.localeCompare(b, 'en', { numeric: true }),
  );
}

/** Proven / total across the box's attacks — "would the blue side have caught me?" */
export function provenCount(entry: CollectionEntry<'writeups'>): { proven: number; total: number } {
  const r = rows(entry);
  return { proven: r.filter((x) => x.state === 'closed').length, total: r.length };
}

export const byDateDesc = (a: CollectionEntry<'writeups'>, b: CollectionEntry<'writeups'>) =>
  b.data.date.getTime() - a.data.date.getTime() || a.data.title.localeCompare(b.data.title);

export const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

export { attackUrl, STATE_RANK };
