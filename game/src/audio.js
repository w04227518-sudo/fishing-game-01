// Lantern Tide — tiny WebAudio synth: splashes, plinks, reels, fanfares. No assets.
let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise(dur, vol = 0.2, freq = 900, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, (dur * c.sampleRate) | 0);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  cast() { noise(0.35, 0.1, 2400); tone(700, 0.3, 'sine', 0.05, 180); },
  plop() { tone(320, 0.18, 'sine', 0.2, 90); noise(0.25, 0.16, 700); },
  bite() { tone(1180, 0.12, 'triangle', 0.2); tone(1560, 0.16, 'triangle', 0.18, null, 0.09); noise(0.2, 0.14, 1200); },
  hook() { tone(520, 0.15, 'square', 0.08, 880); noise(0.3, 0.2, 900); },
  perfect() { [880, 1174, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, null, i * 0.07)); },
  reelTick() { tone(1900 + Math.random() * 500, 0.03, 'square', 0.03); },
  strain() { tone(140, 0.2, 'sawtooth', 0.05, 110); },
  snap() { noise(0.15, 0.25, 3000); tone(900, 0.3, 'sawtooth', 0.1, 120); },
  splash() { noise(0.45, 0.22, 650); },
  catch(rarity = 0) {
    const base = [523, 659, 784, 1046];
    base.forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, null, i * 0.09));
    if (rarity >= 2) [1318, 1568].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, 0.38 + i * 0.1));
    if (rarity >= 4) [2093, 2637].forEach((f, i) => tone(f, 0.55, 'sine', 0.14, null, 0.6 + i * 0.12));
    noise(0.5, 0.18, 800);
  },
  coin() { tone(1568, 0.1, 'square', 0.07); tone(2093, 0.18, 'square', 0.07, null, 0.07); },
  buy() { tone(784, 0.12, 'triangle', 0.14); tone(1174, 0.2, 'triangle', 0.14, null, 0.09); },
  deny() { tone(220, 0.2, 'square', 0.08, 180); },
  click() { tone(900, 0.05, 'triangle', 0.06); },
  gull() { tone(1400, 0.25, 'sine', 0.04, 900); },
  achievement() { [659, 880, 1108, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, null, i * 0.08)); },
};
