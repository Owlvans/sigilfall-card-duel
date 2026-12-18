// cards.js — the five courts, the deck, and combo scoring for Sigilfall.
// Every court is told apart by colour AND shape, never by text alone:
// Ember is a red triangle, Tide a blue disc, Grove a green diamond,
// Storm a violet star and Sun a gold sun. The counter cycle is
// Ember > Grove > Storm > Tide > Ember, and Sun counters every court.

export const COURTS = {
  ember: { id: "ember", name: "EMBER", shape: "▲", color: "#ff5a3c", deep: "#7a1e10", beats: "grove", gift: "Blaze +2 vs Grove" },
  tide:  { id: "tide",  name: "TIDE",  shape: "●", color: "#2fb7ff", deep: "#0d3d5c", beats: "ember", gift: "Surge: +1 energy" },
  grove: { id: "grove", name: "GROVE", shape: "◆", color: "#3ddc84", deep: "#0f4a2a", beats: "storm", gift: "Root: heal 1" },
  storm: { id: "storm", name: "STORM", shape: "✦", color: "#b388ff", deep: "#3a1e6e", beats: "tide",  gift: "Spark: foe −2" },
  sun:   { id: "sun",   name: "SUN",   shape: "☀", color: "#e0a100", deep: "#6e4d05", beats: "all",   gift: "Dawn: wild counter" },
};
export const COURT_IDS = Object.keys(COURTS);

const NAMES = {
  ember: ["Cinder Imp", "Ash Lancer", "Magma Hound", "Pyre Knight", "Ember Wyrm", "Coal Golem", "Flame Oracle", "Inferno Saint"],
  tide:  ["Reef Sprite", "Wave Runner", "Pearl Warden", "Deep Caller", "Tide Serpent", "Storm Fisher", "Moon Jelly", "Abyss Queen"],
  grove: ["Moss Pixie", "Thorn Archer", "Briar Bear", "Elder Dryad", "Grove Titan", "Fern Witch", "Root Dragon", "World Tree"],
  storm: ["Spark Moth", "Gale Dancer", "Volt Hound", "Cloud Reaper", "Thunder Roc", "Static Sage", "Cyclone Djinn", "Sky Tyrant"],
  sun:   ["Dawn Herald", "Solar Fox", "Gold Paladin", "Sun Falcon", "Radiant Muse", "Noon Giant", "Aurora Lion", "First Light"],
};

// A card's cost is its energy price (1–3 gems); its power is the big number.
export function makeCard(courtId, tier, serial) {
  const power = tier + 2;                       // tiers 0..7 -> power 2..9
  return {
    uid: `${courtId}-${tier}-${serial}`,
    court: courtId,
    name: NAMES[courtId][tier],
    power,
    cost: power <= 4 ? 1 : power <= 7 ? 2 : 3,
    gift: COURTS[courtId].gift,
  };
}

export function buildDeck(rng) {
  const deck = [];
  for (const courtId of COURT_IDS)
    for (let tier = 0; tier < 8; tier++) deck.push(makeCard(courtId, tier, deck.length));
  for (let i = deck.length - 1; i > 0; i--) {   // Fisher–Yates with the seeded rng
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function counters(attackerCourt, defenderCourt) {
  if (attackerCourt === defenderCourt) return false;
  return COURTS[attackerCourt].beats === "all" || COURTS[attackerCourt].beats === defenderCourt;
}

// Score one staged row against the opposing row. Returns the total power and
// the named bonuses that produced it, so the table can show its working.
export function scoreRow(row, foeRow) {
  const bonuses = [];
  let total = row.reduce((sum, card) => sum + card.power, 0);
  const byCourt = {};
  const byPower = {};
  for (const card of row) {
    byCourt[card.court] = (byCourt[card.court] || 0) + 1;
    byPower[card.power] = (byPower[card.power] || 0) + 1;
  }
  for (const [court, count] of Object.entries(byCourt))
    if (count >= 3) { total += 7; bonuses.push({ label: `${COURTS[court].name} COURT TRIO +7`, kind: "trio" }); }
  for (const count of Object.values(byPower))
    if (count >= 2) { total += 4; bonuses.push({ label: "MATCHED PAIR +4", kind: "pair" }); break; }
  const powers = [...new Set(row.map((c) => c.power))].sort((a, b) => a - b);
  let run = 1, bestRun = 1;
  for (let i = 1; i < powers.length; i++) {
    run = powers[i] === powers[i - 1] + 1 ? run + 1 : 1;
    bestRun = Math.max(bestRun, run);
  }
  if (bestRun >= 3) { total += 6; bonuses.push({ label: "SIGIL STAIR +6", kind: "stair" }); }
  const distinctCourts = Object.keys(byCourt).length;
  if (distinctCourts >= 3) { total += 3; bonuses.push({ label: "FIVE-COURT RAINBOW +3", kind: "rainbow" }); }
  // Counter gifts: a card whose court beats any foe court strikes harder.
  let counterBonus = 0;
  for (const card of row)
    if (foeRow.some((foe) => counters(card.court, foe.court))) counterBonus += 2;
  if (counterBonus > 0) {
    total += counterBonus;
    bonuses.push({ label: `COUNTER SIGILS +${counterBonus}`, kind: "counter" });
  }
  if (row.some((c) => c.court === "storm") && foeRow.length > 0)
    bonuses.push({ label: "SPARK: FOE −2", kind: "spark" });
  return { total, bonuses };
}

export function rowSideEffects(row) {
  return {
    heal: row.filter((c) => c.court === "grove").length,
    energyNext: row.some((c) => c.court === "tide") ? 1 : 0,
    foePenalty: row.some((c) => c.court === "storm") ? 2 : 0,
  };
}
