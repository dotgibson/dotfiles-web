// scoreboard.ts — the purple-loop coverage scoreboard's data model, shared by the
// /scoreboard page and the ATT&CK Navigator layer it publishes, so the picture and the
// downloadable layer cannot disagree about a single technique.
//
// Inputs are both committed, generated data — nothing here is hand-typed:
//   • coverage.json `loop`  — parsed from dotfiles-Defense's drift-gated PURPLE-LOOP.md
//                             (attack → paired detection → rule here → fixture that fires it)
//   • corpus.json `pairs`   — the htpx entries, which carry each attack's ATT&CK tactic
// The join is on the htpx attack id. An attack the corpus does not carry (today only the
// deliberately unpaired one, which corpus.json omits because it has no pair) lands in an
// "Unmapped" column rather than being guessed into a tactic.
import coverage from '../data/coverage.json';
import corpus from '../data/corpus.json';
import palette from '../data/palette.json';

export type LoopState = 'closed' | 'unproven' | 'undetected' | 'unpaired';

export type LoopAttack = {
  id: string;
  state: LoopState;
  techniques: string[];
  detection?: string | null;
  rules?: string[];
  proof?: { plane: string; fixture: string }[];
  why?: string | null;
};

export type Loop = {
  path: string;
  corpus: { repo: string; commit: string; version: string } | null;
  attackCount: number;
  counts: Record<LoopState, number>;
  provenPct: number;
  attacks: LoopAttack[];
};

type Pair = {
  id: string;
  attack: string;
  detection: string;
  phase: string | null;
  tactic: string | null;
  certs?: string[];
};
type CertTrack = { slug: string; name: string; vendor: string };

export const loop = (coverage as { loop?: Loop | null }).loop ?? null;
export const defenseCommit = (coverage as { generatedFrom: { commit: string | null } }).generatedFrom.commit;

const pairs = new Map((corpus as { pairs: Pair[] }).pairs.map((p) => [p.id, p]));
const certTrackMeta = ((corpus as { certTracks?: CertTrack[] }).certTracks ?? []);

// Enterprise ATT&CK v18 tactics in kill-chain order. v18 split Defense Evasion into
// Stealth (TA0005 keeps its id) and Defense Impairment (TA0112); the corpus already
// speaks v18, so the columns do too. The display name is the corpus's own `phase`
// where it has one, so the two pages never name a tactic differently.
const TACTIC_ORDER = [
  'TA0043', 'TA0042', 'TA0001', 'TA0002', 'TA0003', 'TA0004', 'TA0005', 'TA0112',
  'TA0006', 'TA0007', 'TA0008', 'TA0009', 'TA0011', 'TA0010', 'TA0040',
];

// Rank for the conservative per-technique roll-up: a technique is only as proven as its
// least-proven attack. Optimistic aggregation is how a coverage map overclaims.
export const STATE_RANK: Record<LoopState, number> = { closed: 3, unproven: 2, undetected: 1, unpaired: 0 };

export const STATES: { state: LoopState; label: string; blurb: string; token: string }[] = [
  {
    state: 'closed',
    label: 'Proven',
    blurb: 'A rule here, and a committed replay fixture shows it fires.',
    token: 'green',
  },
  {
    state: 'unproven',
    label: 'Claimed, unproven',
    blurb: 'A rule here, but no fixture fires it yet (mostly SIEM analytics with no replay plane).',
    token: 'yellow',
  },
  {
    state: 'undetected',
    label: 'No rule here',
    blurb: 'Paired upstream, deliberately out of scope for this repo.',
    token: 'red',
  },
  {
    state: 'unpaired',
    label: 'Unpaired by design',
    blurb: 'htpx ships it without a detection, with a written reason.',
    token: 'comment',
  },
];

export const stateMeta = Object.fromEntries(STATES.map((s) => [s.state, s])) as Record<
  LoopState,
  (typeof STATES)[number]
>;

/** Hex for a state, from the generated fleet palette — never typed here. */
export function stateHex(state: LoopState): string {
  const colors = (palette as { colors: Record<string, string> }).colors;
  return colors[stateMeta[state].token];
}

export type Cell = LoopAttack & { title: string | null; blue: string | null };
export type Column = { id: string; name: string; cells: Cell[] };

/** Attacks grouped into ATT&CK tactic columns, kill-chain order, empty tactics dropped. */
export function columns(l: Loop): Column[] {
  const byTactic = new Map<string, Column>();
  for (const a of l.attacks) {
    const p = pairs.get(a.id);
    const id = p?.tactic ?? 'unmapped';
    const name = p?.phase ?? 'Unmapped';
    const col = byTactic.get(id) ?? byTactic.set(id, { id, name, cells: [] }).get(id)!;
    col.cells.push({ ...a, title: p?.attack ?? null, blue: p?.detection ?? null });
  }
  const order = (id: string) => {
    const i = TACTIC_ORDER.indexOf(id);
    return i === -1 ? TACTIC_ORDER.length : i;
  };
  const cols = [...byTactic.values()].sort((a, b) => order(a.id) - order(b.id));
  // Proven first inside a column, then by id, so the eye reads green → gaps top to bottom.
  for (const c of cols) {
    c.cells.sort((a, b) => STATE_RANK[b.state] - STATE_RANK[a.state] || a.id.localeCompare(b.id));
  }
  return cols;
}

export type TechniqueRow = { id: string; state: LoopState; attacks: LoopAttack[]; closed: number };

/** One row per ATT&CK technique, at the state of its least-proven attack. */
export function techniques(l: Loop): TechniqueRow[] {
  const m = new Map<string, LoopAttack[]>();
  for (const a of l.attacks) for (const t of a.techniques) (m.get(t) ?? m.set(t, []).get(t)!).push(a);
  return [...m.entries()]
    .map(([id, attacks]) => ({
      id,
      attacks,
      closed: attacks.filter((a) => a.state === 'closed').length,
      state: attacks.reduce<LoopState>(
        (lo, a) => (STATE_RANK[a.state] < STATE_RANK[lo] ? a.state : lo),
        'closed',
      ),
    }))
    .sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

export type CertRow = {
  slug: string;
  name: string;
  vendor: string;
  total: number;
  closed: number;
  counts: Record<LoopState, number>;
  attacks: Cell[];
};

/**
 * One row per certification track, rolled up over the loop attacks whose htpx entry
 * carries that track's slug in `certs:`. Tracks keep their declared order from htpx's
 * cert-tracks.txt; a track no loop attack carries is dropped (collect-corpus already
 * filters the list to used slugs). `closed/total` is the honest headline: how many of a
 * track's attacks are proven end-to-end, same bar the rest of the page uses.
 */
export function certTracks(l: Loop): CertRow[] {
  const rows = certTrackMeta.map((t) => ({
    ...t,
    total: 0,
    closed: 0,
    counts: { closed: 0, unproven: 0, undetected: 0, unpaired: 0 } as Record<LoopState, number>,
    attacks: [] as Cell[],
  }));
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  for (const a of l.attacks) {
    const p = pairs.get(a.id);
    for (const slug of p?.certs ?? []) {
      const row = bySlug.get(slug);
      if (!row) continue;
      row.total += 1;
      row.counts[a.state] += 1;
      if (a.state === 'closed') row.closed += 1;
      row.attacks.push({ ...a, title: p?.attack ?? null, blue: p?.detection ?? null });
    }
  }
  for (const r of rows) {
    r.attacks.sort((a, b) => STATE_RANK[b.state] - STATE_RANK[a.state] || a.id.localeCompare(b.id));
  }
  return rows.filter((r) => r.total > 0);
}

export const attackUrl = (t: string) => `https://attack.mitre.org/techniques/${t.replace('.', '/')}/`;
export const htpxUrl = (id: string) => `https://github.com/dotgibson/htpx/blob/main/entries/red/${id}.md`;
