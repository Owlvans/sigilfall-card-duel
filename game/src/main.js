// main.js — boots Sigilfall, wires mouse and keyboard, runs the round loop
// (stage -> clash -> next round), paints the drifting ember backdrop, and
// holds the deterministic ?shot= states the screenshots are taken from.

import { makeCard } from "./cards.js";
import { newDuel, toggleStage, resolveClash, nextRound } from "./state.js";
import { planVexRow, telegraphIntent } from "./ai.js";
import { render } from "./render.js";
import { sfx, setMuted } from "./audio.js";

const app = document.getElementById("app");
const status = document.getElementById("status");
const params = new URLSearchParams(location.search);
let state = newDuel(Number(params.get("seed") || 7));

function paint() {
  app.innerHTML = render(state);
  status.textContent = state.phase === "stage"
    ? `Round ${state.round}. Your life ${state.life}, Vex ${state.foeLife}. ${state.intent ? state.intent.label : ""}`
    : state.phase;
}

function beginRound() {
  state.foeStaged = planVexRow(state);
  state.intent = telegraphIntent(state.foeStaged);
  state.phase = "stage";
}

function startDuel() {
  const muted = state.muted;
  state = newDuel(7 + Math.floor(Math.random() * 100000));
  state.muted = muted;
  beginRound();
  sfx.flip();
  paint();
}

function doClash() {
  if (state.phase !== "stage" || state.staged.length === 0) return;
  state.foeRevealed = true;
  const clash = resolveClash(state);
  sfx.flip();
  setTimeout(() => { sfx.clash(); if (clash.myTotal < clash.foeTotal) sfx.hurt(); }, 260);
  if (clash.mine.bonuses.length) setTimeout(() => sfx.combo(), 520);
  paint();
}

function doNext() {
  nextRound(state);
  if (state.phase === "over") { state.winner === "you" ? sfx.win() : sfx.lose(); }
  else beginRound();
  paint();
}

app.addEventListener("click", (event) => {
  const actionBtn = event.target.closest("[data-action]");
  if (actionBtn) {
    const action = actionBtn.dataset.action;
    if (action === "start" || action === "restart") startDuel();
    else if (action === "clash") doClash();
    else if (action === "next") doNext();
    else if (action === "mute") { state.muted = !state.muted; setMuted(state.muted); paint(); }
    return;
  }
  const cardBtn = event.target.closest("[data-uid]");
  if (cardBtn && state.phase === "stage") {
    if (toggleStage(state, cardBtn.dataset.uid)) { sfx.stage(); paint(); }
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key >= "1" && event.key <= "5" && state.phase === "stage") {
    const card = state.hand[Number(event.key) - 1];
    if (card && toggleStage(state, card.uid)) { sfx.pick(); paint(); }
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (state.phase === "title" || state.phase === "over") startDuel();
    else if (state.phase === "stage") doClash();
    else if (state.phase === "clash") doNext();
  } else if (event.key === "r" || event.key === "R") {
    startDuel();
  }
});

// Drifting gold embers behind the table — pure canvas, no assets.
function paintEmbers() {
  const canvas = document.getElementById("embers");
  const ctx = canvas.getContext("2d");
  let w, h;
  const resize = () => { w = canvas.width = innerWidth; h = canvas.height = innerHeight; };
  resize(); addEventListener("resize", resize);
  const motes = Array.from({ length: 70 }, (_, i) => ({
    x: (i * 173) % 1280, y: (i * 269) % 720, r: 1 + (i % 3), v: 0.12 + (i % 5) * 0.05, sway: i,
  }));
  const still = params.has("shot");
  const frame = (t) => {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      const y = still ? m.y : (m.y - t * m.v * 0.06) % h;
      const x = m.x + Math.sin((t / 1600) + m.sway) * 14;
      ctx.beginPath();
      ctx.arc((x / 1280) * w, ((y + h) % h / 720) * h, m.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 205, 110, 0.55)";
      ctx.fill();
    }
    if (!still) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Deterministic screenshot states: real game states, staged by hand so the
// cover shows a complete duel — both hands, both rows, life, intent, combo.
function applyShot(shot) {
  const c = (court, tier) => makeCard(court, tier, tier * 7 + court.length);
  if (shot === "title") { state.phase = "title"; return; }
  state.round = 3; state.life = 16; state.foeLife = 13;
  state.crowns = 2; state.foeCrowns = 1;
  state.energy = 5; state.maxEnergy = 5;
  state.hand = [c("sun", 6), c("tide", 4), c("grove", 2), c("storm", 7)];
  state.foeHand = [c("ember", 1), c("tide", 2), c("grove", 3), c("storm", 1), c("sun", 2)];
  state.staged = [c("ember", 5), c("ember", 4), c("ember", 2)];       // Ember trio, cost 2+2+1
  state.foeStaged = [c("grove", 6), c("grove", 4)];                    // countered by Ember
  state.foeRevealed = true;
  state.intent = telegraphIntent(state.foeStaged);
  state.log = ["Round 2: 19 vs 14 — your sigils broke through for 5.",
               "Vex telegraphs GROVE. Ember counters it."];
  state.phase = "stage";
  if (shot === "win") {
    state.phase = "over"; state.winner = "you";
    state.life = 9; state.foeLife = 0; state.crowns = 5; state.foeCrowns = 3; state.round = 8;
  }
  if (shot === "loss") {
    state.phase = "over"; state.winner = "vex";
    state.life = 0; state.foeLife = 7; state.crowns = 3; state.foeCrowns = 5; state.round = 8;
  }
}

if (params.has("shot")) applyShot(params.get("shot"));
paintEmbers();
paint();
