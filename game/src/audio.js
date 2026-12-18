// audio.js — tiny WebAudio synth: card snaps, flips, combo chimes and the
// clash thud. No audio files, everything is oscillator and noise shaped live.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  pick()  { tone(520, 0.09, "triangle", 0.10, 780); },
  stage() { tone(300, 0.12, "triangle", 0.14, 180); tone(900, 0.06, "sine", 0.06, null, 0.03); },
  flip()  { tone(700, 0.14, "sawtooth", 0.04, 240); },
  combo() { [660, 880, 1320].forEach((f, i) => tone(f, 0.22, "sine", 0.10, null, i * 0.07)); },
  clash() { tone(110, 0.35, "sine", 0.28, 45); tone(1600, 0.10, "square", 0.05, 700, 0.02); },
  hurt()  { tone(220, 0.25, "sawtooth", 0.10, 90); },
  win()   { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, "triangle", 0.14, null, i * 0.13)); },
  lose()  { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, "triangle", 0.12, null, i * 0.15)); },
};
