// state.js — the duel state machine: title, staging, clash, round end,
// victory and defeat. Pure data and transitions; rendering lives elsewhere.

import { buildDeck, scoreRow, rowSideEffects } from "./cards.js";

export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const MAX_LIFE = 20;
export const HAND_SIZE = 5;

export function newDuel(seed = 7) {
  const rng = seededRng(seed);
  const deck = buildDeck(rng);
  const foeDeck = buildDeck(seededRng(seed * 31 + 5));
  return {
    phase: "title",            // title | stage | clash | over
    seed, rng,
    round: 1,
    life: MAX_LIFE, foeLife: MAX_LIFE,
    crowns: 0, foeCrowns: 0,
    energy: 3, maxEnergy: 3, bonusEnergy: 0,
    deck, foeDeck,
    hand: deck.splice(0, HAND_SIZE),
    foeHand: foeDeck.splice(0, HAND_SIZE),
    staged: [], foeStaged: [], foeRevealed: false,
    intent: null,              // what Vex telegraphs before you commit
    lastClash: null,
    log: ["Warden Vex shuffles the five courts."],
    winner: null,
    muted: false,
  };
}

export function energyForRound(round, bonus) {
  return 3 + Math.min(round - 1, 3) + bonus;
}

export function stagedCost(state) {
  return state.staged.reduce((sum, card) => sum + card.cost, 0);
}

export function toggleStage(state, uid) {
  if (state.phase !== "stage") return false;
  const at = state.staged.findIndex((c) => c.uid === uid);
  if (at >= 0) { state.staged.splice(at, 1); return true; }
  const card = state.hand.find((c) => c.uid === uid);
  if (!card || stagedCost(state) + card.cost > state.energy) return false;
  state.staged.push(card);
  return true;
}

function drawUpTo(state) {
  while (state.hand.length < HAND_SIZE && state.deck.length > 0) state.hand.push(state.deck.pop());
  while (state.foeHand.length < HAND_SIZE && state.foeDeck.length > 0) state.foeHand.push(state.foeDeck.pop());
  if (state.deck.length === 0) state.deck = buildDeck(state.rng);
  if (state.foeDeck.length === 0) state.foeDeck = buildDeck(state.rng);
}

// Resolve the clash: both rows score, court gifts apply, the loser of the
// exchange takes the power difference as damage and the winner a crown.
export function resolveClash(state) {
  const mine = scoreRow(state.staged, state.foeStaged);
  const theirs = scoreRow(state.foeStaged, state.staged);
  const myFx = rowSideEffects(state.staged);
  const foeFx = rowSideEffects(state.foeStaged);
  const myTotal = Math.max(0, mine.total - foeFx.foePenalty);
  const foeTotal = Math.max(0, theirs.total - myFx.foePenalty);
  const damage = Math.min(7, Math.abs(myTotal - foeTotal));  // capped: one bad read never ends the duel
  let text;
  if (myTotal > foeTotal) {
    state.foeLife -= damage; state.crowns += 1;
    text = `Your sigils break through for ${damage}.`;
  } else if (foeTotal > myTotal) {
    state.life -= damage; state.foeCrowns += 1;
    text = `Vex's sigils break through for ${damage}.`;
  } else {
    text = "The sigils cancel out. No damage.";
  }
  state.life = Math.min(MAX_LIFE, state.life + myFx.heal);
  state.foeLife = Math.min(MAX_LIFE, state.foeLife + foeFx.heal);
  state.bonusEnergy = myFx.energyNext;
  state.lastClash = { myTotal, foeTotal, mine, theirs, damage, text };
  state.log.unshift(`Round ${state.round}: ${myTotal} vs ${foeTotal} — ${text}`);
  state.phase = "clash";
  return state.lastClash;
}

export function nextRound(state) {
  const played = new Set(state.staged.map((c) => c.uid));
  const foePlayed = new Set(state.foeStaged.map((c) => c.uid));
  state.hand = state.hand.filter((c) => !played.has(c.uid));
  state.foeHand = state.foeHand.filter((c) => !foePlayed.has(c.uid));
  state.staged = []; state.foeStaged = []; state.foeRevealed = false;
  if (state.foeLife <= 0 || state.life <= 0) {
    state.phase = "over";
    state.winner = state.foeLife <= 0 && state.life > 0 ? "you" : state.life <= 0 && state.foeLife > 0 ? "vex"
      : state.crowns >= state.foeCrowns ? "you" : "vex";
    return state;
  }
  state.round += 1;
  state.energy = energyForRound(state.round, state.bonusEnergy);
  state.maxEnergy = state.energy;
  drawUpTo(state);
  state.phase = "stage";
  return state;
}
