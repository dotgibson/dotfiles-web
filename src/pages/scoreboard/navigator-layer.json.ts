// /scoreboard/navigator-layer.json — the purple-loop scoreboard as an ATT&CK Navigator
// layer (format 4.5), built at the same time as the page from the same model
// (src/lib/scoreboard.ts), so "Open in ATT&CK Navigator" shows exactly what the page does.
//
// Each technique is coloured at the state of its LEAST-proven attack; its score is the
// share of its attacks that are proven (0–100), and its comment names every attack and
// its state, so the layer still carries the detail the colour rolls up.
import type { APIRoute } from 'astro';
import { loop, techniques, stateHex, stateMeta, STATES, defenseCommit } from '../../lib/scoreboard';

export const GET: APIRoute = () => {
  if (!loop) return new Response('null', { headers: { 'Content-Type': 'application/json' } });

  const layer = {
    name: 'dotgibson purple loop — attack → rule → proof',
    versions: { attack: '18', navigator: '5.0.1', layer: '4.5' },
    domain: 'enterprise-attack',
    description:
      `Every htpx attack traced to the dotfiles-Defense rule that detects it and the replay ` +
      `fixture that proves the rule fires. ${loop.counts.closed} of ${loop.attackCount} attacks ` +
      `closed end-to-end; ${loop.provenPct}% of attacks with a rule are proven. ` +
      `Generated from dotfiles-Defense ${loop.path}` +
      (defenseCommit ? ` @ ${defenseCommit.slice(0, 12)}` : '') +
      (loop.corpus ? `, htpx ${loop.corpus.version}.` : '.'),
    sorting: 3,
    hideDisabled: false,
    layout: { layout: 'side', showID: true, showName: true, aggregateFunction: 'min' },
    techniques: techniques(loop).map((t) => ({
      techniqueID: t.id,
      score: Math.round((t.closed / t.attacks.length) * 100),
      color: stateHex(t.state),
      comment: t.attacks.map((a) => `${a.id}: ${stateMeta[a.state].label.toLowerCase()}`).join('; '),
      enabled: true,
      showSubtechniques: true,
      metadata: [
        { name: 'state', value: stateMeta[t.state].label },
        { name: 'attacks proven', value: `${t.closed}/${t.attacks.length}` },
      ],
    })),
    gradient: { colors: [stateHex('undetected'), stateHex('unproven'), stateHex('closed')], minValue: 0, maxValue: 100 },
    legendItems: STATES.map((s) => ({ label: s.label, color: stateHex(s.state) })),
    showTacticRowBackground: false,
    selectTechniquesAcrossTactics: true,
    selectSubtechniquesWithParent: false,
  };

  return new Response(JSON.stringify(layer, null, 2) + '\n', {
    headers: { 'Content-Type': 'application/json' },
  });
};
