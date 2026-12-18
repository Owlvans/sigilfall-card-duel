// ai.js — Warden Vex, the opponent. Vex plans a row each round by trying
// every affordable combination of his hand and keeping the strongest, then
// telegraphs an honest intent — his dominant court and a power range — so
// the player can read the threat and counter it before committing.

import { COURTS, scoreRow } from "./cards.js";

function combinations(hand) {
  const rows = [[]];
  for (const card of hand) {
    const grown = rows.map((row) => [...row, card]);
    rows.push(...grown);
  }
  return rows.filter((row) => row.length > 0 && row.length <= 4);
}

export function planVexRow(state) {
  const budget = state.energy;
  let best = null;
  for (const row of combinations(state.foeHand)) {
    const cost = row.reduce((sum, c) => sum + c.cost, 0);
    if (cost > budget) continue;
    const { total } = scoreRow(row, state.staged);
    const score = total - cost * 0.4 + state.rng() * 1.5;  // a little human wobble
    if (!best || score > best.score) best = { row, score, total };
  }
  return best ? best.row : [state.foeHand[0]].filter(Boolean);
}

export function telegraphIntent(row) {
  if (!row.length) return { court: null, label: "Vex hesitates…", low: 0, high: 0 };
  const counts = {};
  for (const card of row) counts[card.court] = (counts[card.court] || 0) + 1;
  const dominant = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  const raw = row.reduce((sum, c) => sum + c.power, 0);
  const court = COURTS[dominant];
  return {
    court: dominant,
    low: Math.max(0, raw - 2),
    high: raw + 8,
    label: `VEX INTENDS ${court.shape} ${court.name} — power ${Math.max(0, raw - 2)}–${raw + 8}`,
    counterHint: counterHintFor(dominant),
  };
}

export function counterHintFor(courtId) {
  const counters = Object.values(COURTS).filter((c) => c.beats === courtId || c.beats === "all");
  return counters.map((c) => `${c.shape} ${c.name}`).join(" or ");
}
