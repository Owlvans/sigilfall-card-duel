// render.js — draws the whole table as DOM: title screen, both hands, the
// staged rows, life totals, the intent banner, combo callouts and the win
// and loss screens. Cards are real elements so they can slide, flip, lift
// on hover and snap into the staged row with CSS transitions.

import { COURTS, COURT_IDS, scoreRow } from "./cards.js";
import { MAX_LIFE, stagedCost } from "./state.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function cardHtml(card, opts = {}) {
  const court = COURTS[card.court];
  const classes = ["card", `court-${card.court}`];
  if (opts.staged) classes.push("is-staged");
  if (opts.dim) classes.push("is-dim");
  if (opts.small) classes.push("is-small");
  if (opts.flip) classes.push("flip-in");
  const gems = "◆".repeat(card.cost);
  return `<button type="button" class="${classes.join(" ")}" data-uid="${card.uid}"
      style="--court:${court.color};--deep:${court.deep}" ${opts.disabled ? "disabled" : ""}
      aria-label="${esc(card.name)}, ${court.name}, power ${card.power}, cost ${card.cost}">
    <span class="card-top"><span class="card-power">${card.power}</span>
      <span class="card-cost" title="energy cost">${gems}</span></span>
    <span class="card-sigil">${court.shape}</span>
    <span class="card-name">${esc(card.name)}</span>
    <span class="card-court">${court.shape} ${court.name}</span>
    <span class="card-gift">${esc(card.gift)}</span>
  </button>`;
}

export function cardBackHtml(small = false) {
  return `<div class="card card-back ${small ? "is-small" : ""}" aria-hidden="true">
    <span class="back-sigil">✦</span><span class="back-ring"></span></div>`;
}

function lifeHtml(label, life, crowns, who) {
  const pct = Math.max(0, Math.min(100, (life / MAX_LIFE) * 100));
  return `<div class="life life-${who}">
    <div class="life-head"><span class="life-name">${label}</span>
      <span class="life-num">♥ ${Math.max(0, life)}<small>/${MAX_LIFE}</small></span>
      <span class="crowns" title="rounds won">${"♛".repeat(crowns) || "·"}</span></div>
    <div class="life-bar"><i style="width:${pct}%"></i></div></div>`;
}

function courtLegendHtml() {
  const rows = COURT_IDS.map((id) => {
    const c = COURTS[id];
    const beats = c.beats === "all" ? "every court" : COURTS[c.beats].name;
    return `<li><span class="legend-sigil" style="color:${c.color}">${c.shape}</span>
      <b style="color:${c.color}">${c.name}</b><span>beats ${beats}</span></li>`;
  }).join("");
  return `<div class="panel legend"><h3>THE FIVE COURTS</h3><ul>${rows}</ul>
    <p class="legend-note">Counter sigils strike +2.<br>☀ SUN counters all.</p></div>`;
}

function comboPanelHtml(state) {
  const preview = state.staged.length
    ? scoreRow(state.staged, state.foeRevealed ? state.foeStaged : [])
    : null;
  const lines = preview && preview.bonuses.length
    ? preview.bonuses.map((b) => `<li class="combo-hit">✦ ${esc(b.label)}</li>`).join("")
    : `<li>Pair +4 · Court trio +7</li><li>Sigil stair +6 · Rainbow +3</li>`;
  return `<div class="panel combos"><h3>COMBOS</h3><ul>${lines}</ul>
    ${preview ? `<p class="combo-total">YOUR POWER <b>${preview.total}</b></p>` : ""}</div>`;
}

export function renderTitle(state) {
  const fan = COURT_IDS.map((id, i) => {
    const c = COURTS[id];
    return `<div class="title-card" style="--court:${c.color};--deep:${c.deep};--tilt:${(i - 2) * 9}deg;--lift:${Math.abs(i - 2) * 14}px">
      <span class="card-power">${5 + i}</span><span class="card-sigil">${c.shape}</span>
      <span class="card-court">${c.shape} ${c.name}</span></div>`;
  }).join("");
  return `<section class="screen title-screen">
    <p class="eyebrow">A CARD DUEL IN FIVE COURTS</p>
    <h1 class="game-title">SIGIL<span>FALL</span></h1>
    <p class="tagline">Read Warden Vex's intent. Counter his court.<br>
      Stage a combo he cannot answer, and take his twenty hearts.</p>
    <div class="title-fan">${fan}</div>
    <button type="button" class="big-btn" data-action="start">▶ &nbsp;DUEL VEX</button>
    <p class="howto">🖱 Click cards to stage them within your energy ◆ &nbsp;·&nbsp;
      ⌨ 1–5 stage, Enter clash, R restart<br>
      Pair +4 · Court trio +7 · Sigil stair +6 · Rainbow +3 · Counter sigils +2</p>
  </section>`;
}

export function renderTable(state) {
  const intent = state.intent;
  const foeRow = state.foeRevealed
    ? state.foeStaged.map((c) => cardHtml(c, { small: true, disabled: true, flip: true })).join("")
    : state.foeStaged.map(() => cardBackHtml(true)).join("");
  const myRow = state.staged.length
    ? state.staged.map((c) => cardHtml(c, { small: true, staged: true })).join("")
    : `<div class="row-hint">Stage cards from your hand —<br>watch Vex's intent above.</div>`;
  const clash = state.phase === "clash" && state.lastClash
    ? `<div class="clash-banner"><span class="clash-num you">${state.lastClash.myTotal}</span>
        <span class="clash-vs">⚔</span><span class="clash-num vex">${state.lastClash.foeTotal}</span>
        <p>${esc(state.lastClash.text)}</p></div>`
    : "";
  const spent = stagedCost(state);
  const orbs = Array.from({ length: state.maxEnergy }, (_, i) =>
    `<i class="orb ${i < state.energy - spent ? "on" : ""}"></i>`).join("");
  const hand = state.hand.map((card) => {
    const isStaged = state.staged.some((c) => c.uid === card.uid);
    const unaffordable = !isStaged && spent + card.cost > state.energy;
    return cardHtml(card, { staged: isStaged, dim: unaffordable, disabled: state.phase !== "stage" });
  }).join("");
  return `<section class="screen table-screen">
    ${courtLegendHtml()}
    <div class="table-center">
      <header class="foe-head">
        <div class="portrait vex-portrait" aria-hidden="true">🦉</div>
        ${lifeHtml("WARDEN VEX", state.foeLife, state.foeCrowns, "vex")}
        <div class="deck-count">🂠 ${state.foeDeck.length}</div>
      </header>
      <div class="intent-banner" ${intent && intent.court ? `style="--court:${COURTS[intent.court].color}"` : ""}>
        ${intent ? `${esc(intent.label)} <span class="intent-counter">counter with ${esc(intent.counterHint)}</span>` : "Vex is planning…"}
      </div>
      <div class="foe-hand">${state.foeHand.map(() => cardBackHtml(true)).join("")}
        <span class="hand-label">VEX'S HAND · ${state.foeHand.length}</span></div>
      <div class="staged-row foe-row">${foeRow}<span class="row-label">VEX STAGES ${state.foeStaged.length}</span></div>
      <div class="clash-zone">${clash || `<div class="round-badge">ROUND ${state.round}</div>`}</div>
      <div class="staged-row my-row">${myRow}<span class="row-label">YOU STAGE ${state.staged.length}</span></div>
      <div class="my-hand">${hand}</div>
      <footer class="my-head">
        <div class="portrait you-portrait" aria-hidden="true">✦</div>
        ${lifeHtml("YOU", state.life, state.crowns, "you")}
        <div class="deck-count">🂠 ${state.deck.length}</div>
      </footer>
    </div>
    <aside class="rail">
      ${comboPanelHtml(state)}
      <div class="panel energy-panel"><h3>ENERGY</h3>
        <div class="orbs">${orbs}</div>
        <p>${state.energy - spent} of ${state.energy} ◆ left</p></div>
      ${state.phase === "stage"
        ? `<button type="button" class="big-btn clash-btn" data-action="clash" ${state.staged.length ? "" : "disabled"}>⚔ CLASH</button>`
        : `<button type="button" class="big-btn clash-btn" data-action="next">NEXT ROUND ▶</button>`}
      <div class="panel log-panel"><h3>DUEL LOG</h3>
        <ul>${state.log.slice(0, 4).map((line) => `<li>${esc(line)}</li>`).join("")}</ul></div>
      <div class="rail-btns">
        <button type="button" class="small-btn" data-action="restart">↻ Restart</button>
        <button type="button" class="small-btn" data-action="mute">${state.muted ? "🔇 Muted" : "🔊 Sound"}</button>
      </div>
    </aside>
  </section>`;
}

export function renderOver(state) {
  const won = state.winner === "you";
  return `<section class="screen over-screen ${won ? "is-win" : "is-loss"}">
    <div class="over-card">
      <p class="eyebrow">${won ? "THE FIVE COURTS BOW" : "THE COURTS GO DARK"}</p>
      <h1 class="over-title">${won ? "♛ VICTORY" : "✦ DEFEAT"}</h1>
      <p class="over-line">${won
        ? "Warden Vex's last sigil shatters. The table is yours."
        : "Vex gathers your fallen sigils. Shuffle, and duel again."}</p>
      <div class="over-stats">
        <div><b>${Math.max(0, state.life)}</b><span>YOUR ♥ LEFT</span></div>
        <div><b>${Math.max(0, state.foeLife)}</b><span>VEX ♥ LEFT</span></div>
        <div><b>${state.crowns}–${state.foeCrowns}</b><span>CROWNS ♛</span></div>
        <div><b>${state.round}</b><span>ROUNDS</span></div>
      </div>
      <button type="button" class="big-btn" data-action="restart">▶ &nbsp;${won ? "DUEL AGAIN" : "REMATCH VEX"}</button>
      <p class="howto">Press R to restart · Enter to duel again</p>
    </div>
  </section>`;
}

export function render(state) {
  if (state.phase === "title") return renderTitle(state);
  if (state.phase === "over") return renderOver(state);
  return renderTable(state);
}
