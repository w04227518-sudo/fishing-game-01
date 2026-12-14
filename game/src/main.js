// Lantern Tide — a complete fishing day in one canvas.
// Loop: charge a cast -> wait for the bite -> hook in the golden instant ->
// reel against tension without snapping -> sell, upgrade, log the catch.
// Simulation state lives here; rendering reads it. DOM only carries the canvas.
import {
  FISH, SPOTS, GEAR, ACHIEVEMENTS, RARITY, WEATHERS, MIMI_LINES,
  BAITS, PERSONALITIES, PERSONALITY_LABEL, AFFINITY_REWARDS, RIVALS, QUEST_TEMPLATES,
} from './data.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = (parseInt(params.get('seed') || '7', 10) >>> 0) || 7;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function pick(arr) { return arr[(rnd() * arr.length) | 0]; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

let W = 1280, H = 720, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize); resize();

// ---------- persistent progress ----------
const SAVE_KEY = 'lantern-tide-save-v1';
function freshSave() {
  return {
    coins: 30, totalCaught: 0, totalEarned: 0, bestRarity: -1, perfectHooks: 0,
    collection: {}, gear: { rod: 0, reel: 0, bait: 0, boat: 0 },
    unlockedSpots: [true, false, false, false, false, false], achievements: [], visitedDeep: false,
    visitedSakura: false, visitedStarfall: false,
    day: 1, bestDayCoins: 0, muted: false, affinity: 0,
    // v2 additions (old v1 saves merge over these defaults)
    bestCombo: 0, treasures: 0, questsDone: 0, cupWon: false, cupBest: 0,
    baitType: 0, guideMilestones: [], affinitySeen: [],
  };
}
let save = freshSave();
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = Object.assign(freshSave(), JSON.parse(raw));
} catch { /* private mode */ }
// migrate v1 saves: pad the spot list to six waters, fill any missing fields
while (save.unlockedSpots.length < SPOTS.length) save.unlockedSpots.push(false);
save.gear = Object.assign({ rod: 0, reel: 0, bait: 0, boat: 0 }, save.gear);
save.collection = save.collection || {};
save.achievements = save.achievements || [];
save.guideMilestones = save.guideMilestones || [];
save.affinitySeen = save.affinitySeen || [];
setMuted(!!save.muted);
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ } }

// ---------- day / session state ----------
const DAY_SECONDS = 150;
const G = {
  screen: 'title', // title | play | shop | log | quests | dayend
  spot: 0, weather: WEATHERS[0], timeLeft: DAY_SECONDS, dayCoins: 0, dayCaught: [],
  phase: 'idle', // idle | charging | flying | waiting | bite | reeling | caught | escaped
  power: 0, powerDir: 1, bobber: null, castDist: 0, biteTimer: 0, biteWindow: 0,
  fish: null, fishWeight: 0, fishDist: 0, tension: 0, strain: 0, holding: false,
  catchCard: null, message: '', messageT: 0, combo: 0, perfect: false,
  particles: [], ripples: [], floaters: [], gulls: [], ambientFish: [],
  t: 0, shake: 0, toast: null, shopScroll: 0, logScroll: 0, hover: null,
  // v2: stamina, quests, tournament, events
  stamina: 100, mode: 'day', quests: [], dayPerfect: 0, dayRare: 0,
  maxTension: 0, fishPersonality: 'steady', eventNote: '',
};
let buttons = [];

function say(msg) { G.message = msg; G.messageT = 3.2; statusEl.textContent = msg; }
function toast(title, sub) { G.toast = { title, sub, t: 3.4 }; sfx.achievement(); }

function checkAchievements() {
  for (const a of ACHIEVEMENTS) {
    if (!save.achievements.includes(a.id) && a.test(save)) {
      save.achievements.push(a.id);
      toast('🏆 ' + a.name, a.desc);
    }
  }
  persist();
}

function gearCost(g) {
  const lvl = save.gear[g.id];
  if (lvl >= g.tiers.length - 1) return null;
  return Math.round(g.base * Math.pow(2.1, lvl));
}
const affinityLevel = () => Math.floor(Math.sqrt(save.affinity / 6)) + 1;
const setBonus = () => { // gear set effect: every slot at tier N
  const m = Math.min(save.gear.rod, save.gear.reel, save.gear.bait, save.gear.boat);
  return m >= 3 ? { name: 'Moonlit Set', luck: 1.5, safe: 0.08 }
    : m >= 2 ? { name: 'Harbour Set', luck: 1.3, safe: 0.05 }
    : m >= 1 ? { name: 'Lantern Set', luck: 1.15, safe: 0.02 }
    : { name: '', luck: 1, safe: 0 };
};
const affinityLuck = () => (affinityLevel() >= 5 ? 1.3 : affinityLevel() >= 3 ? 1.15 : 1);
const maxStamina = () => 100 + (affinityLevel() >= 2 ? 20 : 0) + (affinityLevel() >= 5 ? 30 : 0);
const rodSafe = () => 0.62 + save.gear.rod * 0.07 + setBonus().safe; // tension danger threshold
const reelSpeed = () => 1 + save.gear.reel * 0.28;
const baitLuck = () => (1 + save.gear.bait * 0.45) * setBonus().luck * affinityLuck();
const boatReach = () => 1 + save.gear.boat * 0.16;
const comboMult = () => 1 + Math.min(G.combo, 12) * (affinityLevel() >= 4 ? 0.09 : 0.04);

// deterministic per-fish personality (stable across saves and sessions)
function personalityOf(f) {
  let h = 0;
  for (const ch of f.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PERSONALITIES[h % PERSONALITIES.length];
}
const currentBait = () => BAITS[save.baitType % BAITS.length];
const baitMatches = f => currentBait().loves === personalityOf(f);

// three harbour commissions per day, rolled from the day number alone
function rollQuests(day) {
  let s = (day * 2654435761) >>> 0;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const pool = [...QUEST_TEMPLATES];
  const out = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const tpl = pool.splice((next() * pool.length) | 0, 1)[0];
    const target = tpl.target[Math.min(tpl.target.length - 1, (next() * tpl.target.length) | 0 + (day > 6 ? 1 : 0))];
    out.push({ id: tpl.id, icon: tpl.icon, text: tpl.text(target), target, reward: tpl.reward(target), done: false });
  }
  return out;
}
function questProgress(q) {
  switch (q.id) {
    case 'catchN': return G.dayCaught.length;
    case 'rareN': return G.dayRare;
    case 'perfectN': return G.dayPerfect;
    case 'coinsN': return G.dayCoins;
    case 'comboN': return G.combo;
    case 'speciesN': return new Set(G.dayCaught.map(c => c.fish.id)).size;
    default: return 0;
  }
}
function checkQuests() {
  for (const q of G.quests) {
    if (!q.done && questProgress(q) >= q.target) {
      q.done = true;
      save.coins += q.reward; save.questsDone += 1;
      toast(`📜 Quest complete! +${q.reward}🪙`, q.text);
      G.mimiLine = pick(MIMI_LINES.quest); G.mimiT = 3.2;
      confetti(W / 2, H * 0.3, 50);
      persist();
    }
  }
}
// rival scores for the leaderboard, deterministic from the day number
function rivalScores(day, cup = false) {
  let s = ((day + (cup ? 977 : 0)) * 2246822519) >>> 0;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return RIVALS.map(r => ({
    name: r.name, emoji: r.emoji,
    score: Math.round((cup ? 330 : 260) * r.skill * (0.72 + next() * 0.62)),
  }));
}

function markVisited() {
  if (G.spot === 3) save.visitedDeep = true;
  if (G.spot === 4) save.visitedSakura = true;
  if (G.spot === 5) save.visitedStarfall = true;
}
function startDay(mode = 'day') {
  G.screen = 'play';
  G.mode = mode;
  G.timeLeft = mode === 'cup' ? 90 : DAY_SECONDS;
  G.dayCoins = 0; G.dayCaught = []; G.combo = 0;
  G.dayPerfect = 0; G.dayRare = 0; G.eventNote = '';
  G.stamina = maxStamina();
  G.quests = rollQuests(save.day);
  G.phase = 'idle'; G.bobber = null; G.fish = null; G.catchCard = null;
  // starfall weather loves the lagoon; petal drift loves the river
  G.weather = G.spot === 5 && rnd() < 0.55 ? WEATHERS[5]
    : G.spot === 4 && rnd() < 0.5 ? WEATHERS[4] : pick(WEATHERS);
  markVisited();
  say(mode === 'cup'
    ? `🏆 Festival Cup at ${SPOTS[G.spot].name} — 90 seconds, beat the rivals!`
    : `Day ${save.day} at ${SPOTS[G.spot].name} — ${G.weather.name}. Hold to charge your cast!`);
  checkAchievements();
}

function endDay() {
  G.screen = 'dayend';
  save.bestDayCoins = Math.max(save.bestDayCoins, G.dayCoins);
  if (G.mode === 'cup') {
    save.cupBest = Math.max(save.cupBest, G.dayCoins);
    const top = Math.max(...rivalScores(save.day, true).map(r => r.score));
    if (G.dayCoins > top && !save.cupWon) {
      save.cupWon = true;
      toast('🏆 FESTIVAL CHAMPION!', 'Mimi is doing a victory dance on the bow');
      confetti(W / 2, H * 0.3, 140);
    }
  }
  save.day += 1;
  persist();
  checkAchievements();
  sfx.catch(2);
}

// ---------- fishing simulation ----------
function beginCharge() {
  if (G.phase !== 'idle') return;
  if (G.stamina < 6) { // Mimi's emergency rice ball — never a hard lock
    G.stamina = Math.min(maxStamina(), G.stamina + 35);
    G.mimiLine = pick(MIMI_LINES.tired); G.mimiT = 3;
    floater(W * 0.3, H * 0.42, '🍙 +35 stamina', '#ffd9ec');
    sfx.coin();
  }
  G.phase = 'charging'; G.power = 0; G.powerDir = 1;
}
function releaseCast() {
  if (G.phase !== 'charging') return;
  const p = G.power;
  G.stamina = Math.max(0, G.stamina - (4 + p * 7));
  G.castDist = clamp(p, 0.08, 1) * boatReach();
  const waterY = H * 0.62;
  const fromX = W * 0.30, fromY = H * 0.40;
  const toX = W * (0.42 + 0.48 * clamp(G.castDist, 0, 1.15));
  G.bobber = { x: fromX, y: fromY, fromX, fromY, toX, toY: waterY + 26 + G.castDist * H * 0.16, t: 0, landed: false };
  G.phase = 'flying';
  sfx.cast();
  if (p > 0.92) say('A mighty cast! Deep water, big dreams.');
  else if (p < 0.25) say('A gentle lob into the shallows.');
}
function rollFish() {
  const pool = FISH.filter(f => f.spot === G.spot);
  const luck = baitLuck() * G.weather.rare * (0.7 + G.castDist * 0.7);
  const weights = pool.map(f => {
    const base = [100, 42, 15, 5, 1.6][f.rarity];
    // bait counter: the loved personality shows up far more often
    const baitBoost = baitMatches(f) ? 2.1 : 0.82;
    return base * Math.pow(luck, f.rarity * 0.9) * baitBoost;
  });
  let sum = weights.reduce((a, b) => a + b, 0), roll = rnd() * sum;
  for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll <= 0) return pool[i]; }
  return pool[0];
}
function scheduleBite() {
  const base = rr(1.6, 4.6);
  G.biteTimer = base / (G.weather.bite * (1 + save.gear.bait * 0.18));
  G.phase = 'waiting';
}
function hookAttempt() {
  if (G.phase === 'bite') {
    const golden = G.biteWindow > 0.55; // clicked early in the window
    G.perfect = golden;
    if (golden) { save.perfectHooks += 1; sfx.perfect(); say('✨ Perfect hook! The fish is stunned.'); }
    else { sfx.hook(); say('Hooked! Hold to reel — ease off when the line screams.'); }
    G.phase = 'reeling';
    G.fishDist = 0.55 + G.castDist * 0.45; // 0 = at the boat
    G.tension = 0.25; G.strain = 0; G.maxTension = 0.25;
    G.fishPersonality = personalityOf(G.fish);
    G.fishStamina = golden ? 0.75 : 1;
    splash(G.bobber.x, G.bobber.y, 26);
    G.shake = 5;
  } else if (G.phase === 'waiting') {
    say('Too soon — you scared it off. Cast again.');
    G.phase = 'idle'; G.bobber = null; G.combo = 0; sfx.splash();
  }
}
function landFish() {
  const f = G.fish, w = G.fishWeight;
  const cleanReel = G.maxTension < rodSafe(); // never touched the red
  const mult = comboMult() * (G.mode === 'cup' ? 1.15 : 1);
  const value = Math.round(f.price * (0.7 + w / f.w[1]) * (G.perfect ? 1.25 : 1) * (cleanReel ? 1.15 : 1) * mult);
  save.coins += value; save.totalEarned += value; save.totalCaught += 1;
  save.bestRarity = Math.max(save.bestRarity, f.rarity);
  const rec = save.collection[f.id] || { count: 0, best: 0 };
  rec.count += 1; rec.best = Math.max(rec.best, w);
  save.collection[f.id] = rec;
  G.dayCoins += value;
  G.dayCaught.push({ fish: f, weight: w, value });
  G.combo += 1;
  save.bestCombo = Math.max(save.bestCombo, G.combo);
  if (f.rarity >= 2) G.dayRare += 1;
  if (G.perfect) G.dayPerfect += 1;
  G.stamina = Math.min(maxStamina(), G.stamina + 5 + f.rarity * 2);
  const levelBefore = affinityLevel();
  save.affinity += 1 + f.rarity * 2;
  const levelAfter = affinityLevel();
  // random harbour events: treasure chest / drift bottle / snack gift
  G.eventNote = '';
  const eventRoll = rnd();
  if (eventRoll < 0.07) {
    const loot = Math.round(rr(40, 120) * (1 + f.rarity * 0.4));
    save.coins += loot; save.treasures += 1;
    G.eventNote = `🧰 Treasure chest! +${loot} coins`;
    G.mimiLine = pick(MIMI_LINES.treasure);
  } else if (eventRoll < 0.13) {
    save.affinity += 4; save.treasures += 1;
    G.eventNote = '🍾 Drift bottle: a kind note (+affinity)';
    G.mimiLine = pick(MIMI_LINES.treasure);
  } else if (eventRoll < 0.18) {
    G.stamina = maxStamina();
    G.eventNote = '🍙 Mimi\'s snack: stamina fully restored';
  }
  // catch-log milestone rewards
  const species = Object.keys(save.collection).length;
  for (const milestone of [8, 16, 24, 34]) {
    if (species >= milestone && !save.guideMilestones.includes(milestone)) {
      save.guideMilestones.push(milestone);
      const prize = milestone * 18;
      save.coins += prize;
      G.eventNote = (G.eventNote ? G.eventNote + ' · ' : '') + `📖 Guide ${milestone} species: +${prize} coins`;
    }
  }
  if (!G.mimiLine || G.eventNote === '') {
    G.mimiLine = pick(f.rarity >= 2 ? MIMI_LINES.rare : MIMI_LINES.caught);
  }
  G.mimiT = 3.4;
  G.catchCard = {
    fish: f, weight: w, value, t: 0, isNew: rec.count === 1,
    cleanReel, combo: G.combo, eventNote: G.eventNote,
    personality: personalityOf(f),
  };
  G.phase = 'caught';
  splash(W * 0.34, H * 0.60, 60);
  confetti(W * 0.34, H * 0.42, f.rarity >= 4 ? 150 : f.rarity >= 3 ? 90 : 36);
  if (f.rarity >= 3) { G.shake = 6; for (let i = 0; i < 5; i++) confetti(rr(W * 0.2, W * 0.8), rr(H * 0.2, H * 0.45), 26); }
  sfx.catch(f.rarity); setTimeout(() => sfx.coin(), 350);
  say(`Caught a ${f.name}! ${w.toFixed(2)} kg · +${value} coins`);
  checkQuests();
  checkAchievements();
  if (levelAfter > levelBefore) {
    const reward = AFFINITY_REWARDS.find(r => r.level === levelAfter);
    if (reward && !save.affinitySeen.includes(levelAfter)) {
      save.affinitySeen.push(levelAfter);
      setTimeout(() => toast(`💗 Affinity Lv.${levelAfter} — ${reward.name}`, reward.desc), 900);
      G.mimiLine = reward.line; G.mimiT = 5;
      persist();
    }
  }
}
function loseFish(why) {
  G.phase = 'escaped'; G.escapeT = 0; G.combo = 0;
  G.mimiLine = pick(MIMI_LINES.escaped); G.mimiT = 3;
  say(why); sfx.snap(); G.shake = 7;
  if (G.bobber) splash(G.bobber.x, G.bobber.y, 30);
}

// ---------- particles ----------
function splash(x, y, n) {
  for (let i = 0; i < n; i++) {
    G.particles.push({ x, y, vx: rr(-130, 130), vy: rr(-260, -60), g: 620, life: rr(0.4, 0.9), t: 0, r: rr(1.5, 4), color: 'rgba(210,240,255,', kind: 'drop' });
  }
  G.ripples.push({ x, y: y + 4, r: 6, t: 0 });
}
function confetti(x, y, n) {
  const colors = ['#ffd257', '#7fe0a8', '#57b8ff', '#ff9ecb', '#c792ff'];
  for (let i = 0; i < n; i++) {
    G.particles.push({ x, y, vx: rr(-240, 240), vy: rr(-380, -80), g: 520, life: rr(0.8, 1.6), t: 0, r: rr(2.5, 5), color: pick(colors), kind: 'confetti', rot: rr(0, 6.3) });
  }
}
function floater(x, y, text, color = '#fff') { G.floaters.push({ x, y, text, color, t: 0 }); }

function update(dt) {
  G.t += dt;
  if (G.messageT > 0) G.messageT -= dt;
  if (G.toast) { G.toast.t -= dt; if (G.toast.t <= 0) G.toast = null; }
  if (G.mimiT > 0) G.mimiT -= dt;
  G.shake = Math.max(0, G.shake - dt * 22);
  // ambient life
  if (rnd() < dt * 0.25 && G.gulls.length < 5) G.gulls.push({ x: -40, y: rr(H * 0.08, H * 0.3), vx: rr(28, 55), ph: rr(0, 6.3) });
  G.gulls = G.gulls.filter(g => (g.x += g.vx * dt) < W + 60);
  if (G.ambientFish.length < 9 && rnd() < dt * 2) {
    G.ambientFish.push({ x: rr(W * 0.35, W * 0.98), y: rr(H * 0.68, H * 0.94), vx: rr(-26, 26) || 18, s: rr(0.5, 1.3), hue: pick([200, 170, 350, 45, 260]), ph: rr(0, 6.3) });
  }
  for (const a of G.ambientFish) { a.x += a.vx * dt; if (a.x < W * 0.3 || a.x > W + 40) a.vx *= -1; }
  G.particles = G.particles.filter(p => {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
    if (p.rot !== undefined) p.rot += dt * 7;
    return p.t < p.life;
  });
  G.ripples = G.ripples.filter(r => (r.t += dt) < 1.4 && (r.r += dt * 55) > 0);
  G.floaters = G.floaters.filter(f => (f.t += dt) < 1.6 && (f.y -= dt * 42) > -50);

  // drifting sparkles for the anime shimmer (denser under starfall)
  if (rnd() < dt * (G.weather.id === 'starfall' ? 9 : 2.2)) {
    G.particles.push({
      x: rr(0, W), y: rr(H * 0.08, H * 0.66), vx: rr(-14, 14), vy: rr(8, 30),
      g: -6, life: rr(1.2, 2.4), t: 0, r: rr(1.4, 3.2),
      color: G.weather.id === 'petal' ? '#ffb7d5' : '#ffe9a8', kind: 'sparkle', rot: rr(0, 6.3),
    });
  }
  if (G.screen !== 'play') return;
  G.stamina = Math.min(maxStamina(), G.stamina + dt * 1.6);
  if (!SHOT) {
    G.timeLeft -= dt;
    if (G.timeLeft <= 0 && (G.phase === 'idle' || G.phase === 'caught' || G.phase === 'escaped')) { endDay(); return; }
    if (G.timeLeft <= -20) { endDay(); return; }
  }
  const waterY = H * 0.62;
  switch (G.phase) {
    case 'charging':
      G.power += G.powerDir * dt * 1.15;
      if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
      if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
      break;
    case 'flying': {
      const b = G.bobber; b.t += dt * 1.7;
      const t = Math.min(1, b.t);
      b.x = lerp(b.fromX, b.toX, t);
      b.y = lerp(b.fromY, b.toY, t) - Math.sin(t * Math.PI) * H * 0.22;
      if (t >= 1) {
        b.landed = true; sfx.plop(); splash(b.x, b.y, 18);
        scheduleBite();
      }
      break;
    }
    case 'waiting': {
      const b = G.bobber;
      b.y += Math.sin(G.t * 2.4) * dt * 5;
      if (rnd() < dt * 0.8) G.ripples.push({ x: b.x + rr(-14, 14), y: b.y + 3, r: 4, t: 0 });
      G.biteTimer -= dt;
      if (G.biteTimer <= 0) {
        G.fish = rollFish();
        G.fishWeight = rr(G.fish.w[0], G.fish.w[1]) * (0.85 + G.castDist * 0.35);
        G.phase = 'bite'; G.biteWindow = 1;
        sfx.bite(); splash(b.x, b.y, 22); G.shake = 3;
        say('❗ A bite! Click / tap / SPACE — now!');
        G.mimiLine = pick(MIMI_LINES.bite); G.mimiT = 2.2;
      }
      break;
    }
    case 'bite':
      if (!SHOT) G.biteWindow -= dt * 1.15;
      G.bobber.y += dt * 26; // dragged under
      if (rnd() < dt * 14) splash(G.bobber.x + rr(-16, 16), waterY + 30, 3);
      if (G.biteWindow <= 0) loseFish('It slipped the hook… cast again.');
      break;
    case 'reeling': {
      const f = G.fish;
      // personality shapes the fight; the loved bait calms it down
      const calm = baitMatches(f) ? 0.78 : 1;
      const wave = Math.sin(G.t * (1.6 + f.fight));
      let surge = wave > 0.55 ? 1.7 : 1;                    // base lunge
      let pullBack = 0.035;                                 // line taken when easing
      if (G.fishPersonality === 'sprinter') surge = wave > 0.72 ? 2.3 : 0.92;
      else if (G.fishPersonality === 'diver') { surge = 1.18; pullBack = 0.062; }
      else if (G.fishPersonality === 'actor') {
        const cycle = (G.t * 0.45) % 1;                     // fake calm, then burst
        surge = cycle > 0.78 ? 2.5 : 0.72;
      }
      surge = 1 + (surge - 1) * calm;
      if (G.holding) {
        G.tension += dt * (0.40 + f.fight * 0.24) * surge;
        G.fishDist -= dt * 0.20 * reelSpeed() * (G.tension > rodSafe() ? 0.45 : 1);
        if (rnd() < dt * 22) sfx.reelTick();
        if (G.tension > rodSafe() + 0.18 && rnd() < dt * 6) sfx.strain();
      } else {
        G.tension -= dt * 1.05;
        G.fishDist += dt * pullBack * f.fight * surge * calm; // it takes line back
      }
      G.maxTension = Math.max(G.maxTension, G.tension);
      G.tension = clamp(G.tension, 0, 1.15);
      G.fishDist = clamp(G.fishDist, 0, 1.05);
      const b = G.bobber;
      b.x = lerp(W * 0.36, W * 0.94, G.fishDist);
      b.y = waterY + 30 + G.fishDist * H * 0.14 + Math.sin(G.t * 7) * 5;
      if (rnd() < dt * 10) splash(b.x + rr(-20, 20), b.y, 4);
      if (G.tension >= 1.12) { loseFish('💥 The line snapped! Ease off in the red.'); break; }
      if (G.fishDist >= 1.04) { loseFish('It ran for the deep and shook free…'); break; }
      if (G.fishDist <= 0.02) landFish();
      break;
    }
    case 'caught':
      if (G.catchCard) G.catchCard.t += dt;
      break;
    case 'escaped':
      G.escapeT = (G.escapeT || 0) + dt;
      if (G.escapeT > 1.1) { G.phase = 'idle'; G.bobber = null; G.fish = null; }
      break;
  }
}

// ---------- drawing helpers ----------
function rrPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(x, y, w, h, fill = 'rgba(10,24,42,.82)', stroke = 'rgba(255,210,120,.35)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  rrPath(x, y, w, h, 18); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rrPath(x, y, w, h, 18); ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(str, x, y, size, color = '#fff', align = 'left', weight = 700, font = 'Georgia, serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function button(id, x, y, w, h, label, opts = {}) {
  const hover = G.hover === id;
  ctx.save();
  if (opts.glow || hover) { ctx.shadowColor = 'rgba(255,190,80,.8)'; ctx.shadowBlur = hover ? 26 : 16; }
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (opts.disabled) { grad.addColorStop(0, '#3a4656'); grad.addColorStop(1, '#28313f'); }
  else if (opts.alt) { grad.addColorStop(0, '#2e6f8e'); grad.addColorStop(1, '#1c4d66'); }
  else { grad.addColorStop(0, hover ? '#ffc65e' : '#f5a83d'); grad.addColorStop(1, hover ? '#f08c2e' : '#dd7c22'); }
  rrPath(x, y, w, h, h / 2); ctx.fillStyle = grad; ctx.fill();
  ctx.restore();
  rrPath(x, y, w, h, h / 2); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 19, opts.disabled ? '#8fa0b5' : '#fff8ec', 'center', 800, 'system-ui, sans-serif');
  if (!opts.disabled) buttons.push({ id, x, y, w, h });
}

function drawFishShape(x, y, s, hue, shape, flip = 1, glow = false, alpha = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(flip * s, s); ctx.globalAlpha = alpha;
  if (glow) { ctx.shadowColor = `hsla(${hue},95%,70%,.95)`; ctx.shadowBlur = 26; }
  const body = `hsl(${hue},72%,58%)`, dark = `hsl(${hue},70%,38%)`, light = `hsl(${hue},85%,78%)`;
  if (shape === 'kraken') {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -6, 30, 26, 0, 0, 6.3); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 11, 14);
      ctx.quadraticCurveTo(i * 16 + Math.sin(G.t * 3 + i) * 6, 34, i * 20, 48 + Math.abs(i) * -4); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-11, -10, 6, 0, 6.3); ctx.arc(11, -10, 6, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#1a1030'; ctx.beginPath(); ctx.arc(-11, -10, 3, 0, 6.3); ctx.arc(11, -10, 3, 0, 6.3); ctx.fill();
    ctx.fillStyle = light;
    for (const [lx, ly] of [[-20, -24], [0, -32], [20, -24]]) { ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, 6.3); ctx.fill(); }
  } else if (shape === 'turtle') {
    ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(0, 0, 38, 24, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -3, 30, 18, 0, 0, 6.3); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * 15, -3, 9, 12, 0, 0, 6.3); ctx.stroke(); }
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(42, -4, 10, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#10231a'; ctx.beginPath(); ctx.arc(45, -7, 2.4, 0, 6.3); ctx.fill();
    ctx.fillStyle = dark;
    for (const [fx, fy] of [[-24, 18], [22, 18]]) { ctx.beginPath(); ctx.ellipse(fx, fy, 13, 6, 0.6, 0, 6.3); ctx.fill(); }
  } else if (shape === 'horse') {
    ctx.strokeStyle = body; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(6, -34); ctx.quadraticCurveTo(-16, -6, 2, 16); ctx.quadraticCurveTo(14, 30, 2, 40); ctx.stroke();
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(12, -36, 15, 9, 0.3, 0, 6.3); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-4, -30); ctx.lineTo(-22, -42); ctx.lineTo(-14, -18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#20160a'; ctx.beginPath(); ctx.arc(14, -39, 2.6, 0, 6.3); ctx.fill();
  } else {
    const L = shape === 'long' ? 62 : shape === 'slim' ? 48 : 40;
    const D = shape === 'long' ? 13 : shape === 'slim' ? 15 : 21;
    const wag = Math.sin(G.t * 6 + x * 0.01) * 0.16;
    ctx.fillStyle = dark;
    ctx.save(); ctx.translate(-L * 0.82, 0); ctx.rotate(wag);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-L * 0.42, -D * 0.95); ctx.lineTo(-L * 0.34, 0); ctx.lineTo(-L * 0.42, D * 0.95); ctx.closePath(); ctx.fill();
    ctx.restore();
    const grad = ctx.createLinearGradient(0, -D, 0, D);
    grad.addColorStop(0, light); grad.addColorStop(0.45, body); grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(0, 0, L, D, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-6, -D * 0.8); ctx.quadraticCurveTo(8, -D * 1.7, 20, -D * 0.7); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = alpha * 0.55; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(4, D * 0.38, L * 0.72, D * 0.42, 0, 0, 6.3); ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = `hsla(${hue},70%,30%,.5)`; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(L * 0.32 - i * L * 0.24, 0, D * 0.78, -1.1, 1.1); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.62, -D * 0.28, D * 0.3, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#101c28'; ctx.beginPath(); ctx.arc(L * 0.66, -D * 0.28, D * 0.16, 0, 6.3); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(L * 0.86, D * 0.14, D * 0.3, 0.4, 2.2); ctx.stroke();
  }
  ctx.restore();
}

function drawScene() {
  const spot = SPOTS[G.spot];
  const waterY = H * 0.62;
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, waterY);
  sky.addColorStop(0, spot.sky[2]); sky.addColorStop(0.55, spot.sky[1]); sky.addColorStop(1, spot.sky[0]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, waterY + 2);
  const night = G.spot === 3 || G.spot === 5;
  // stars / sun / moon
  if (night) {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3) % W), sy = ((i * 97.7) % (waterY * 0.8));
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(G.t * 1.4 + i));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    const mx = W * 0.8, my = H * 0.16;
    ctx.save(); ctx.shadowColor = 'rgba(220,235,255,.9)'; ctx.shadowBlur = 50;
    ctx.fillStyle = '#eef4ff'; ctx.beginPath(); ctx.arc(mx, my, 34, 0, 6.3); ctx.fill(); ctx.restore();
    ctx.fillStyle = 'rgba(180,200,230,.5)';
    ctx.beginPath(); ctx.arc(mx - 10, my - 6, 7, 0, 6.3); ctx.arc(mx + 12, my + 10, 5, 0, 6.3); ctx.fill();
  } else {
    const sx = W * 0.8, sy = H * (0.34 - spot.sun * 0.2);
    ctx.save(); ctx.shadowColor = 'rgba(255,205,110,.95)'; ctx.shadowBlur = 70;
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 52);
    sg.addColorStop(0, '#fff6d8'); sg.addColorStop(0.6, '#ffd97a'); sg.addColorStop(1, 'rgba(255,180,90,.15)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 52, 0, 6.3); ctx.fill(); ctx.restore();
    // clouds
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 311 + G.t * (6 + i * 2)) % (W + 260)) - 130;
      const cy = H * (0.09 + (i % 3) * 0.07);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 58, 17, 0, 0, 6.3); ctx.ellipse(cx + 38, cy + 5, 42, 13, 0, 0, 6.3); ctx.ellipse(cx - 40, cy + 6, 38, 12, 0, 0, 6.3);
      ctx.fill();
    }
  }
  // distant hills / lighthouse silhouette
  ctx.fillStyle = night ? 'rgba(10,20,44,.85)' : 'rgba(46,90,110,.45)';
  ctx.beginPath(); ctx.moveTo(0, waterY);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, waterY - 26 - Math.sin(x * 0.004 + 2) * 30 - Math.sin(x * 0.011) * 12);
  ctx.lineTo(W, waterY); ctx.closePath(); ctx.fill();
  // lighthouse
  const lx = W * 0.93, ly = waterY - 58;
  ctx.fillStyle = night ? '#16264a' : '#7d4a3a';
  ctx.fillRect(lx - 9, ly - 66, 18, 66);
  ctx.fillStyle = night ? '#ffd97a' : '#fff2cf';
  ctx.save(); if (night) { ctx.shadowColor = '#ffd97a'; ctx.shadowBlur = 34; }
  ctx.fillRect(lx - 6, ly - 78, 12, 12); ctx.restore();
  if (night) {
    ctx.save(); ctx.globalAlpha = 0.13 + 0.05 * Math.sin(G.t * 0.9);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.moveTo(lx, ly - 72); ctx.lineTo(lx - W * 0.34, waterY + 30); ctx.lineTo(lx - W * 0.1, waterY + 44); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // sea
  const sea = ctx.createLinearGradient(0, waterY, 0, H);
  sea.addColorStop(0, spot.sea[0]); sea.addColorStop(1, spot.sea[1]);
  ctx.fillStyle = sea; ctx.fillRect(0, waterY, W, H - waterY);
  // sun/moon glitter path
  ctx.save(); ctx.globalAlpha = night ? 0.35 : 0.4;
  for (let i = 0; i < 46; i++) {
    const gy = waterY + 8 + i * (H - waterY) / 46;
    const gw = 14 + i * 3.4 + Math.sin(G.t * 2.6 + i * 1.7) * 16;
    ctx.fillStyle = night ? '#cfe2ff' : '#ffe3a1';
    ctx.fillRect(W * 0.8 - gw / 2 + Math.sin(i * 12.9) * 22, gy, gw, 2.4);
  }
  ctx.restore();
  // wave lines
  ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 2;
  for (let row = 0; row < 5; row++) {
    ctx.beginPath();
    const wy = waterY + 16 + row * (H - waterY) / 5.2;
    for (let x = 0; x <= W; x += 26) {
      const y = wy + Math.sin(x * 0.02 + G.t * (1.4 + row * 0.22) + row * 2) * 3.4;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // sakura petals over the river (and whenever petal drift blows in)
  if (G.spot === 4 || G.weather.id === 'petal') {
    ctx.fillStyle = 'rgba(255,183,213,.85)';
    for (let i = 0; i < 42; i++) {
      const px = (i * 173.9 + G.t * (26 + (i % 5) * 7)) % (W + 60) - 30;
      const py = (i * 97.3 + G.t * (18 + (i % 4) * 6)) % (H * 0.72);
      ctx.save(); ctx.translate(px + Math.sin(G.t * 2 + i) * 14, py); ctx.rotate(G.t * 1.6 + i);
      ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 3.6, 0, 0, 6.3); ctx.fill(); ctx.restore();
    }
    // shrine torii silhouette on the far bank
    const tx = W * 0.865, ty = waterY - 8;
    ctx.fillStyle = 'rgba(176,58,72,.92)';
    ctx.fillRect(tx - 52, ty - 96, 104, 10);
    ctx.fillRect(tx - 40, ty - 76, 80, 7);
    ctx.fillRect(tx - 38, ty - 96, 9, 96); ctx.fillRect(tx + 29, ty - 96, 9, 96);
    ctx.fillRect(tx - 4, ty - 86, 8, 22);
  }
  // shooting stars over the lagoon / during starfall weather
  if (G.spot === 5 || G.weather.id === 'starfall') {
    for (let i = 0; i < 3; i++) {
      const cycle = (G.t * 0.16 + i * 0.37) % 1;
      if (cycle > 0.32) continue;
      const p = cycle / 0.32;
      const sx = W * (0.18 + i * 0.3) + p * W * 0.22, sy = H * 0.07 + p * H * 0.2;
      const grad = ctx.createLinearGradient(sx, sy, sx - 110, sy - 52);
      grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(1, 'rgba(255,233,168,0)');
      ctx.strokeStyle = grad; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 110, sy - 52); ctx.stroke();
    }
  }
  // rain
  if (G.weather.id === 'rain' && G.screen === 'play') {
    ctx.strokeStyle = 'rgba(200,228,255,.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = (i * 149.3 + G.t * 320) % W, ry = (i * 211.7 + G.t * 620) % H;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 15);
    }
    ctx.stroke();
  }
  // ambient fish silhouettes
  for (const a of G.ambientFish) {
    drawFishShape(a.x, a.y + Math.sin(G.t * 2 + a.ph) * 5, a.s * 0.55, a.hue, 'slim', a.vx > 0 ? 1 : -1, false, 0.34);
  }
  // gulls
  ctx.strokeStyle = night ? 'rgba(200,220,255,.7)' : 'rgba(40,60,80,.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const g of G.gulls) {
    const flap = Math.sin(G.t * 9 + g.ph) * 6;
    ctx.beginPath();
    ctx.moveTo(g.x - 13, g.y + flap); ctx.quadraticCurveTo(g.x - 4, g.y - 5, g.x, g.y);
    ctx.quadraticCurveTo(g.x + 4, g.y - 5, g.x + 13, g.y + flap);
    ctx.stroke();
  }
  drawBoatAndAngler(waterY);
}

// Mimi — original chibi cat-ear fishing companion, drawn from primitives.
function drawMimi(x, y, s, mood = 'idle') {
  const bob = Math.sin(G.t * 3.2) * 3;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(s, s);
  // tail
  ctx.strokeStyle = '#f2a7c3'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, 26);
  ctx.quadraticCurveTo(-34, 18 + Math.sin(G.t * 4) * 5, -30, -2); ctx.stroke();
  // dress
  const dress = ctx.createLinearGradient(0, -6, 0, 44);
  dress.addColorStop(0, '#ff9ecb'); dress.addColorStop(1, '#f06ba8');
  ctx.fillStyle = dress;
  ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(11, -8);
  ctx.quadraticCurveTo(24, 30, 27, 42); ctx.lineTo(-25, 42);
  ctx.quadraticCurveTo(-20, 24, -9, -8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(1, 40, 26, 6, 0, 0, 6.3); ctx.fill();
  // sailor collar + bow
  ctx.fillStyle = '#4a6fd4';
  ctx.beginPath(); ctx.moveTo(-13, -12); ctx.lineTo(15, -12); ctx.lineTo(1, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5a7a';
  ctx.beginPath(); ctx.ellipse(-7, -4, 8, 5, -0.5, 0, 6.3); ctx.ellipse(9, -4, 8, 5, 0.5, 0, 6.3); ctx.fill();
  ctx.beginPath(); ctx.arc(1, -4, 4, 0, 6.3); ctx.fill();
  // arms (one waving when excited)
  ctx.strokeStyle = '#ffd9c2'; ctx.lineWidth = 8;
  const wave = mood === 'excited' ? Math.sin(G.t * 10) * 0.5 : 0.15;
  ctx.beginPath(); ctx.moveTo(11, -2); ctx.lineTo(26, -22 - wave * 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-9, -2); ctx.lineTo(-22, 14); ctx.stroke();
  // head
  ctx.fillStyle = '#ffe3cf'; ctx.beginPath(); ctx.arc(1, -34, 27, 0, 6.3); ctx.fill();
  // hair
  const hair = ctx.createLinearGradient(0, -64, 0, -16);
  hair.addColorStop(0, '#ffb7d5'); hair.addColorStop(1, '#f27fb0');
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(1, -38, 29, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-26, -26, 8, 22, 0.15, 0, 6.3); ctx.ellipse(28, -26, 8, 22, -0.15, 0, 6.3); ctx.fill();
  // fringe scallops
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(1 + i * 11, -52 + Math.abs(i) * 2, 8, 0, 6.3); ctx.fill(); }
  // cat ears
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#f27fb0';
    ctx.beginPath(); ctx.moveTo(side * 10, -58); ctx.lineTo(side * 26, -82); ctx.lineTo(side * 30, -52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd3e4';
    ctx.beginPath(); ctx.moveTo(side * 16, -58); ctx.lineTo(side * 25, -73); ctx.lineTo(side * 27, -55); ctx.closePath(); ctx.fill();
  }
  // star hairpin
  ctx.save(); ctx.translate(20, -50); ctx.rotate(0.4);
  ctx.fillStyle = '#ffd257'; ctx.shadowColor = '#ffd257'; ctx.shadowBlur = 8;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 3.4 : 8, a = i * Math.PI / 5 - Math.PI / 2;
    i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
  // eyes: big sparkly anime eyes, happy arcs when excited
  if (mood === 'excited') {
    ctx.strokeStyle = '#5a2a3a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (const ex of [-11, 13]) { ctx.beginPath(); ctx.arc(ex, -32, 6, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); }
  } else {
    for (const ex of [-11, 13]) {
      const eg = ctx.createLinearGradient(0, -42, 0, -24);
      eg.addColorStop(0, '#7a3a6e'); eg.addColorStop(1, '#e86aa8');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.ellipse(ex, -33, 5.4, 8.4, 0, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex - 1.6, -37, 2.2, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + 1.8, -29, 1.3, 0, 6.3); ctx.fill();
    }
  }
  // blush + mouth
  ctx.fillStyle = 'rgba(255,140,170,.55)';
  ctx.beginPath(); ctx.ellipse(-19, -24, 6.5, 3.6, 0, 0, 6.3); ctx.ellipse(21, -24, 6.5, 3.6, 0, 0, 6.3); ctx.fill();
  ctx.strokeStyle = '#b04a5e'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'excited') ctx.arc(1, -23, 5, 0.15, Math.PI - 0.15);
  else ctx.arc(1, -25, 4, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.restore();
}
function mimiBubble(x, y) {
  if (!G.mimiLine || !(G.mimiT > 0)) return;
  const w = Math.min(430, 56 + G.mimiLine.length * 8.8);
  ctx.save(); ctx.globalAlpha = clamp(G.mimiT, 0, 1);
  panel(x, y, w, 44, 'rgba(255,248,252,.94)', 'rgba(240,140,180,.7)');
  ctx.fillStyle = 'rgba(255,248,252,.94)';
  ctx.beginPath(); ctx.moveTo(x + 26, y + 44); ctx.lineTo(x + 40, y + 58); ctx.lineTo(x + 52, y + 44); ctx.closePath(); ctx.fill();
  text('Mimi: ' + G.mimiLine, x + w / 2, y + 23, 15, '#7a2a4a', 'center', 700, 'system-ui, sans-serif');
  ctx.restore();
}
function drawBoatAndAngler(waterY) {
  const bx = W * 0.20, by = waterY + 34 + Math.sin(G.t * 1.6) * 4;
  const night = G.spot === 3 || G.spot === 5;
  // reflection
  ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(bx + 30, by + 42, 150, 13, 0, 0, 6.3); ctx.fill(); ctx.restore();
  // hull
  const hull = ctx.createLinearGradient(0, by, 0, by + 52);
  hull.addColorStop(0, '#a9713f'); hull.addColorStop(1, '#6e4525');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(bx - 118, by); ctx.lineTo(bx + 150, by);
  ctx.quadraticCurveTo(bx + 118, by + 48, bx + 52, by + 54);
  ctx.lineTo(bx - 62, by + 54); ctx.quadraticCurveTo(bx - 104, by + 44, bx - 118, by);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c98d52'; ctx.fillRect(bx - 118, by - 7, 268, 10);
  ctx.strokeStyle = 'rgba(70,40,18,.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(bx - 104 + i * 8, by + 14 + i * 13); ctx.lineTo(bx + 132 - i * 14, by + 14 + i * 13); ctx.stroke(); }
  // lantern on a pole
  ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(bx - 96, by); ctx.lineTo(bx - 96, by - 92); ctx.stroke();
  ctx.save(); ctx.shadowColor = '#ffbe55'; ctx.shadowBlur = night ? 46 : 24;
  const lg = ctx.createRadialGradient(bx - 96, by - 104, 2, bx - 96, by - 104, 20);
  lg.addColorStop(0, '#fff3c4'); lg.addColorStop(1, '#f59b2e');
  ctx.fillStyle = lg; rrPath(bx - 108, by - 120, 24, 32, 7); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#4a2f16'; ctx.lineWidth = 2.4; rrPath(bx - 108, by - 120, 24, 32, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx - 96, by - 92); ctx.lineTo(bx - 96, by - 120); ctx.stroke();
  // crate + basket of catches
  ctx.fillStyle = '#8a5c33'; ctx.fillRect(bx - 62, by - 30, 44, 30);
  ctx.strokeStyle = '#5f3d1f'; ctx.lineWidth = 2; ctx.strokeRect(bx - 62, by - 30, 44, 30);
  ctx.beginPath(); ctx.moveTo(bx - 62, by - 30); ctx.lineTo(bx - 18, by); ctx.moveTo(bx - 18, by - 30); ctx.lineTo(bx - 62, by); ctx.stroke();
  if (G.dayCaught.length) {
    const last = G.dayCaught[G.dayCaught.length - 1].fish;
    drawFishShape(bx - 40, by - 36, 0.42, last.hue, last.shape === 'kraken' || last.shape === 'turtle' ? 'round' : last.shape, 1, last.glow);
  }
  // Mimi the companion, cheering from the bow
  drawMimi(bx - 30, by - 52, 0.78, (G.phase === 'bite' || G.phase === 'caught' || G.phase === 'reeling') ? 'excited' : 'idle');
  if (G.screen === 'play') mimiBubble(bx - 66, by - 196);
  // angler
  const ax = bx + 62, ay = by - 6;
  const lean = G.phase === 'charging' ? -G.power * 0.22 : G.phase === 'reeling' ? 0.16 + G.tension * 0.12 : Math.sin(G.t * 1.6) * 0.03;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(lean);
  // legs
  ctx.strokeStyle = '#33475e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(-13, -2); ctx.moveTo(0, -44); ctx.lineTo(15, -2); ctx.stroke();
  // coat
  const coat = ctx.createLinearGradient(0, -108, 0, -40);
  coat.addColorStop(0, '#e8b13c'); coat.addColorStop(1, '#c47f1e');
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.moveTo(-17, -42); ctx.quadraticCurveTo(-20, -96, -8, -106);
  ctx.lineTo(13, -106); ctx.quadraticCurveTo(22, -88, 18, -42); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a14'; ctx.fillRect(-17, -58, 36, 6);
  // head + hat
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(3, -120, 15, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath(); ctx.ellipse(3, -131, 24, 6, 0, 0, 6.3); ctx.fill();
  ctx.beginPath(); ctx.arc(3, -132, 13, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#20303f'; ctx.beginPath(); ctx.arc(10, -120, 2.2, 0, 6.3); ctx.fill();
  ctx.strokeStyle = '#b57a4e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(9, -113, 5, 0.2, 1.7); ctx.stroke();
  // arms to rod grip
  const gripX = 34, gripY = -86;
  ctx.strokeStyle = '#d99a2b'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(10, -98); ctx.lineTo(gripX, gripY); ctx.stroke();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(gripX, gripY, 6, 0, 6.3); ctx.fill();
  ctx.restore();
  // rod + line
  const rodGripX = ax + 34, rodGripY = ay - 86;
  const bend = G.phase === 'charging' ? G.power * 46 : G.phase === 'reeling' ? 26 + G.tension * 58 : 10;
  const tipX = rodGripX + 138 - bend * 0.5, tipY = rodGripY - 118 + bend;
  ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(rodGripX - 16, rodGripY + 14);
  ctx.quadraticCurveTo(rodGripX + 74, rodGripY - 96 + bend * 0.4, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(rodGripX + 4, rodGripY + 10, 8, 0, 6.3); ctx.stroke();
  G.rodTip = { x: tipX, y: tipY };
  if (G.bobber && G.phase !== 'idle') {
    const b = G.bobber;
    ctx.strokeStyle = G.phase === 'reeling' && G.tension > rodSafe() ? 'rgba(255,90,80,.95)' : 'rgba(240,248,255,.85)';
    ctx.lineWidth = G.phase === 'reeling' ? 2.2 : 1.5;
    ctx.beginPath(); ctx.moveTo(tipX, tipY);
    const sag = G.phase === 'reeling' ? 6 : 42;
    ctx.quadraticCurveTo((tipX + b.x) / 2, Math.max(tipY, b.y) + sag, b.x, b.y);
    ctx.stroke();
    // bobber
    ctx.save(); ctx.shadowColor = 'rgba(255,120,90,.8)'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff5a4e'; ctx.beginPath(); ctx.arc(b.x, b.y, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(b.x, b.y - 8); ctx.lineTo(b.x, b.y - 17); ctx.stroke();
    ctx.fillStyle = '#ffd257'; ctx.beginPath(); ctx.arc(b.x, b.y - 19, 3.4, 0, 6.3); ctx.fill();
  }
  // hooked fish thrashing at the bobber
  if ((G.phase === 'reeling' || G.phase === 'bite') && G.fish && G.bobber) {
    const f = G.fish;
    const s = clamp(0.5 + G.fishWeight * 0.09, 0.55, 1.7);
    const leap = G.phase === 'reeling' ? Math.abs(Math.sin(G.t * 5.2)) * 26 : 8;
    drawFishShape(G.bobber.x + 26, G.bobber.y - 6 - leap, s, f.hue, f.shape, -1, f.glow);
  }
}

function drawParticles() {
  for (const r of G.ripples) {
    ctx.save(); ctx.globalAlpha = 0.5 * (1 - r.t / 1.4);
    ctx.strokeStyle = '#dff4ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, 6.3); ctx.stroke(); ctx.restore();
  }
  for (const p of G.particles) {
    const a = 1 - p.t / p.life;
    ctx.save(); ctx.globalAlpha = a;
    if (p.kind === 'confetti') {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
      ctx.fillStyle = p.color; ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
    } else if (p.kind === 'sparkle') {
      ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
      ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 9;
      const r = p.r * (1 + Math.sin(G.t * 6 + p.x) * 0.35);
      ctx.beginPath();
      ctx.moveTo(0, -r * 2.1); ctx.quadraticCurveTo(0, 0, r * 2.1, 0);
      ctx.quadraticCurveTo(0, 0, 0, r * 2.1); ctx.quadraticCurveTo(0, 0, -r * 2.1, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r * 2.1);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color + (a * 0.9) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill();
    }
    ctx.restore();
  }
  for (const f of G.floaters) {
    ctx.save(); ctx.globalAlpha = 1 - f.t / 1.6;
    text(f.text, f.x, f.y, 22, f.color, 'center', 800, 'system-ui, sans-serif');
    ctx.restore();
  }
}

function drawHUD() {
  const spot = SPOTS[G.spot];
  panel(16, 14, 392, 64);
  text(`🪙 ${save.coins}`, 34, 36, 24, '#ffd97a', 'left', 800, 'system-ui, sans-serif');
  text(`Day ${save.day} · ${spot.name}`, 34, 62, 16, '#cfe4f5', 'left', 600, 'system-ui, sans-serif');
  text(`${G.weather.name}`, 208, 36, 15, '#9fd8c9', 'left', 600, 'system-ui, sans-serif');
  text(`basket ${G.dayCaught.length} · +${G.dayCoins} · 💗 Lv.${affinityLevel()}`, 208, 62, 15, '#ff9ecb', 'left', 700, 'system-ui, sans-serif');
  if (G.combo >= 2) {
    rrPath(16, 192, 252, 34, 17); ctx.fillStyle = 'rgba(52,26,8,.82)'; ctx.fill();
    rrPath(16, 192, 252, 34, 17); ctx.strokeStyle = 'rgba(255,178,122,.6)'; ctx.stroke();
    text(`🔥 combo ×${G.combo} · coins ×${comboMult().toFixed(2)}`, 142, 210, 16, '#ffb27a', 'center', 800, 'system-ui, sans-serif');
  }
  // stamina bar + bait chip (tap / B to swap bait)
  panel(16, 140, 252, 46);
  text('⚡', 34, 163, 16, '#ffd97a', 'center');
  rrPath(50, 155, 150, 15, 8); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
  const stFrac = clamp(G.stamina / maxStamina(), 0, 1);
  const stGrad = ctx.createLinearGradient(50, 0, 200, 0);
  stGrad.addColorStop(0, '#7fe0a8'); stGrad.addColorStop(1, stFrac < 0.25 ? '#ff7d5e' : '#ffd257');
  rrPath(50, 155, 150 * stFrac, 15, 8); ctx.fillStyle = stGrad; ctx.fill();
  text(`${Math.round(G.stamina)}/${maxStamina()}`, 232, 163, 14.5, '#fff', 'center', 700, 'system-ui, sans-serif');
  const bait = currentBait();
  button('bait', 278, 140, 216, 46, `${bait.icon} ${bait.name} (B)`, { alt: true, size: 15.5 });
  // day clock
  const frac = clamp(G.timeLeft / (G.mode === 'cup' ? 90 : DAY_SECONDS), 0, 1);
  panel(W / 2 - 150, 14, 300, 40);
  text('☀', W / 2 - 128, 34, 18, '#ffd97a', 'center');
  rrPath(W / 2 - 104, 27, 190, 13, 7); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
  const cg = ctx.createLinearGradient(W / 2 - 104, 0, W / 2 + 86, 0);
  cg.addColorStop(0, '#ffb257'); cg.addColorStop(1, '#ff7d5e');
  rrPath(W / 2 - 104, 27, 190 * frac, 13, 7); ctx.fillStyle = cg; ctx.fill();
  text(`${Math.max(0, Math.ceil(G.timeLeft))}s`, W / 2 + 118, 34, 16, '#fff', 'center', 700, 'system-ui, sans-serif');
  // top-right buttons
  button('shop', W - 472, 14, 104, 44, '🛒 Shop', { alt: true, size: 17 });
  button('log', W - 356, 14, 104, 44, '📖 Log', { alt: true, size: 17 });
  const questsDoneToday = G.quests.filter(q => q.done).length;
  button('quests', W - 240, 14, 116, 44, `📜 Quests ${questsDoneToday}/3`, { alt: true, size: 15.5 });
  button('mute', W - 112, 14, 48, 44, isMuted() ? '🔇' : '🔊', { alt: true, size: 18 });
  button('menu', W - 56, 14, 44, 44, '☰', { alt: true, size: 18 });
  if (G.mode === 'cup') {
    const top = Math.max(...rivalScores(save.day, true).map(r => r.score));
    text(`🏆 CUP · you ${G.dayCoins} vs best rival ${top}`, W / 2, 76, 17, G.dayCoins > top ? '#7fe0a8' : '#ffd97a', 'center', 800, 'system-ui, sans-serif');
  }
  // spot tabs (six waters)
  SPOTS.forEach((s, i) => {
    const unlocked = save.unlockedSpots[i];
    const x = 16 + i * 132, y = 90;
    const active = G.spot === i;
    ctx.save();
    if (active) { ctx.shadowColor = 'rgba(255,190,80,.8)'; ctx.shadowBlur = 16; }
    rrPath(x, y, 124, 42, 21);
    ctx.fillStyle = active ? 'rgba(245,168,61,.92)' : unlocked ? 'rgba(16,42,66,.78)' : 'rgba(16,28,44,.6)';
    ctx.fill(); ctx.restore();
    rrPath(x, y, 124, 42, 21); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.stroke();
    text(unlocked ? s.name : `🔒 ${s.unlock}🪙`, x + 62, y + 22, 13.5, active ? '#3a2205' : unlocked ? '#eaf4ff' : '#7e93ab', 'center', 700, 'system-ui, sans-serif');
    buttons.push({ id: 'spot' + i, x, y, w: 124, h: 42 });
  });
  // message
  if (G.message && G.messageT > 0 && G.phase !== 'reeling' && G.phase !== 'charging') {
    ctx.save(); ctx.globalAlpha = clamp(G.messageT, 0, 1);
    const w = Math.min(W - 80, 24 + G.message.length * 9.2);
    panel(W / 2 - w / 2, H - 118, w, 46, 'rgba(8,20,36,.78)');
    text(G.message, W / 2, H - 94, 18.5, '#fff6e0', 'center', 700, 'system-ui, sans-serif');
    ctx.restore();
  }
  // phase prompts + meters
  if (G.phase === 'idle') {
    const pulse = 1 + Math.sin(G.t * 4) * 0.04;
    ctx.save(); ctx.translate(W / 2, H - 56); ctx.scale(pulse, pulse);
    text('HOLD  mouse / SPACE  to charge your cast', 0, 0, 21, '#ffffff', 'center', 800, 'system-ui, sans-serif');
    ctx.restore();
  }
  if (G.phase === 'charging') {
    const bw = 460, bx = W / 2 - bw / 2, by = H - 84;
    panel(bx - 18, by - 34, bw + 36, 84);
    text('CAST POWER — release in the gold!', W / 2, by - 14, 16, '#ffd97a', 'center', 800, 'system-ui, sans-serif');
    rrPath(bx, by + 4, bw, 22, 11); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fill();
    const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    pg.addColorStop(0, '#57b8ff'); pg.addColorStop(0.65, '#7fe0a8'); pg.addColorStop(0.88, '#ffd257'); pg.addColorStop(1, '#ff7d5e');
    rrPath(bx, by + 4, bw * G.power, 22, 11); ctx.fillStyle = pg; ctx.fill();
    ctx.fillStyle = 'rgba(255,210,87,.85)';
    ctx.fillRect(bx + bw * 0.84, by + 1, 3, 28); ctx.fillRect(bx + bw * 0.97, by + 1, 3, 28);
  }
  if (G.phase === 'waiting') {
    text('…waiting for a bite…', W / 2, H - 56, 19, 'rgba(255,255,255,.85)', 'center', 600, 'system-ui, sans-serif');
  }
  if (G.phase === 'bite' && G.bobber) {
    const b = G.bobber;
    const s = 1 + Math.sin(G.t * 16) * 0.18;
    ctx.save(); ctx.translate(b.x, b.y - 74); ctx.scale(s, s);
    ctx.shadowColor = '#ffd257'; ctx.shadowBlur = 26;
    ctx.fillStyle = '#ffd257'; ctx.beginPath(); ctx.arc(0, 0, 27, 0, 6.3); ctx.fill();
    text('!', 0, 2, 38, '#7a3c05', 'center', 900, 'system-ui, sans-serif');
    ctx.restore();
    // shrinking golden ring
    ctx.strokeStyle = G.biteWindow > 0.55 ? '#ffd257' : '#ff7d5e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(b.x, b.y - 74, 27 + (1 - G.biteWindow) * 46, 0, 6.3); ctx.stroke();
  }
  if (G.phase === 'reeling' && G.fish) {
    const bw = 520, bx = W / 2 - bw / 2, by = H - 92;
    panel(bx - 18, by - 40, bw + 36, 96);
    const rar = RARITY[G.fish.rarity];
    const pers = PERSONALITY_LABEL[G.fishPersonality];
    const matchNote = baitMatches(G.fish) ? ` · ${currentBait().icon} bait match!` : '';
    text(`${G.fish.name} · ${G.fishWeight.toFixed(2)} kg · ${pers}${matchNote} — ${G.holding ? 'REELING…' : 'HOLD to reel, release in the red!'}`, W / 2, by - 18, 16.5, rar.color, 'center', 800, 'system-ui, sans-serif');
    // tension bar with safe zone
    rrPath(bx, by + 2, bw, 20, 10); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
    ctx.fillStyle = 'rgba(127,224,168,.5)';
    rrPath(bx, by + 2, bw * rodSafe(), 20, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,90,80,.55)';
    ctx.fillRect(bx + bw * rodSafe(), by + 2, bw * (1 - rodSafe()), 20);
    const tx = bx + bw * clamp(G.tension, 0, 1);
    ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8;
    rrPath(tx - 4, by - 3, 8, 30, 4); ctx.fill(); ctx.shadowBlur = 0;
    // distance bar
    rrPath(bx, by + 32, bw, 12, 6); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
    const dg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    dg.addColorStop(0, '#7fe0a8'); dg.addColorStop(1, '#57b8ff');
    rrPath(bx, by + 32, bw * (1 - G.fishDist), 12, 6); ctx.fillStyle = dg; ctx.fill();
    text('🎣', bx + bw * (1 - G.fishDist), by + 38, 15, '#fff', 'center');
  }
  if (G.phase === 'caught' && G.catchCard) drawCatchCard();
  if (G.toast) {
    const a = clamp(G.toast.t, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    panel(W / 2 - 210, 140, 420, 72, 'rgba(52,38,8,.9)', 'rgba(255,210,87,.8)');
    text(G.toast.title, W / 2, 166, 23, '#ffd97a', 'center', 800, 'system-ui, sans-serif');
    text(G.toast.sub, W / 2, 194, 16, '#fff3d6', 'center', 600, 'system-ui, sans-serif');
    ctx.restore();
  }
}

function drawCatchCard() {
  const c = G.catchCard, f = c.fish, rar = RARITY[f.rarity];
  const pop = clamp(c.t * 3.2, 0, 1);
  const ease = 1 - Math.pow(1 - pop, 3);
  const w = 470, h = 330, x = W / 2 - w / 2, y = H * 0.16 + (1 - ease) * 60;
  ctx.save(); ctx.globalAlpha = ease;
  ctx.shadowColor = rar.glow; ctx.shadowBlur = 44;
  panel(x, y, w, h, 'rgba(10,26,46,.93)', rar.color);
  ctx.restore();
  if (f.rarity >= 2) {
    ctx.save(); ctx.globalAlpha = 0.16 + 0.08 * Math.sin(G.t * 5);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? rar.color : '#ffffff';
      ctx.beginPath(); ctx.moveTo(W / 2, y + 132);
      const a1 = i * Math.PI / 6 + G.t * 0.35, a2 = a1 + Math.PI / 12;
      ctx.lineTo(W / 2 + Math.cos(a1) * 340, y + 132 + Math.sin(a1) * 340);
      ctx.lineTo(W / 2 + Math.cos(a2) * 340, y + 132 + Math.sin(a2) * 340);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  const banner = f.rarity >= 4 ? '🌈 UR GET!! 🌈' : f.rarity >= 3 ? '✨ SSR GET! ✨' : f.rarity >= 2 ? '★ SR GET! ★' : c.isNew ? '★ NEW SPECIES ★' : 'CAUGHT!';
  text(banner, W / 2, y + 36, f.rarity >= 3 ? 27 : 19, rar.color, 'center', 900, 'system-ui, sans-serif');
  text('★'.repeat(rar.stars) + '☆'.repeat(5 - rar.stars), W / 2, y + 62, 20, '#ffd257', 'center', 800, 'system-ui, sans-serif');
  // halo behind fish
  const hg = ctx.createRadialGradient(W / 2, y + 132, 8, W / 2, y + 132, 128);
  hg.addColorStop(0, rar.glow); hg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(W / 2, y + 132, 128, 0, 6.3); ctx.fill();
  drawFishShape(W / 2, y + 132 + Math.sin(G.t * 3) * 6, clamp(0.9 + c.weight * 0.06, 0.95, 1.9), f.hue, f.shape, 1, f.glow);
  text(f.name, W / 2, y + 218, 32, '#ffffff', 'center', 800);
  const bonuses = [
    G.perfect ? 'perfect hook' : '',
    c.cleanReel ? 'clean reel +15%' : '',
    c.combo >= 2 ? `combo ×${c.combo}` : '',
    PERSONALITY_LABEL[c.personality || personalityOf(f)],
  ].filter(Boolean).join(' · ');
  text(`${rar.label} · ${c.weight.toFixed(2)} kg · +${c.value} coins`, W / 2, y + 248, 17.5, rar.color, 'center', 700, 'system-ui, sans-serif');
  text(bonuses, W / 2, y + 272, 14.5, '#ffd9ec', 'center', 700, 'system-ui, sans-serif');
  text(c.eventNote || `“${f.blurb}”`, W / 2, y + 296, 15, c.eventNote ? '#ffd97a' : '#b9d2e8', 'center', c.eventNote ? 800 : 500, 'system-ui, sans-serif');
  button('keep', W / 2 - 110, y + h - 6, 220, 48, 'Keep fishing →', { glow: true });
}

function drawTitle() {
  // poster title over the live scene
  const cx = W / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(255,170,60,.75)'; ctx.shadowBlur = 38;
  const tg = ctx.createLinearGradient(0, H * 0.1, 0, H * 0.34);
  tg.addColorStop(0, '#fff6d8'); tg.addColorStop(0.55, '#ffd97a'); tg.addColorStop(1, '#f08c2e');
  ctx.font = `900 ${Math.min(118, W * 0.105)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = tg;
  ctx.fillText('LANTERN TIDE', cx, H * 0.2);
  ctx.restore();
  ctx.font = `900 ${Math.min(118, W * 0.105)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(90,45,5,.55)'; ctx.lineWidth = 2;
  ctx.strokeText('LANTERN TIDE', cx, H * 0.2);
  text('— cast · hook · reel · sell · upgrade —', cx, H * 0.2 + Math.min(118, W * 0.105) * 0.62, 21, '#eaf6ff', 'center', 600, 'Georgia, serif');
  // feature chips
  const chips = ['🎣 Tension reeling', '✨ N→UR gacha fish', '💗 Companion Mimi', '🌸 6 fishing spots', '📜 Daily quests', '🏆 Festival Cup'];
  const cw = 196, total = chips.length * cw;
  chips.forEach((chip, i) => {
    const x = cx - total / 2 + i * cw + 6, y = H * 0.44;
    rrPath(x, y, cw - 12, 40, 20); ctx.fillStyle = 'rgba(8,22,40,.72)'; ctx.fill();
    rrPath(x, y, cw - 12, 40, 20); ctx.strokeStyle = 'rgba(255,210,120,.4)'; ctx.stroke();
    text(chip, x + (cw - 12) / 2, y + 21, 15.5, '#ffe9bf', 'center', 700, 'system-ui, sans-serif');
  });
  // Mimi poster mascot, waving beside the title
  drawMimi(W * 0.105, H * 0.36, 1.35, 'excited');
  G.mimiLine = 'Senpai, the UR fish are waiting~!';
  G.mimiT = 99;
  mimiBubble(W * 0.105 + 52, H * 0.36 - 150);
  // hero fish parade
  const heroes = [FISH[16], FISH[8], FISH[13]];
  heroes.forEach((f, i) => {
    const fx = cx + 90 + (i - 1) * Math.min(270, W * 0.23);
    const fy = H * 0.585 + Math.sin(G.t * 2.2 + i * 2.1) * 9;
    drawFishShape(fx, fy, i === 1 ? 1.25 : 1.0, f.hue, f.shape, i === 0 ? 1 : -1, true);
    text(f.name, fx, fy + 62, 15, RARITY[f.rarity].color, 'center', 700, 'system-ui, sans-serif');
  });
  button('start', cx - 262, H * 0.705, 340, 62, save.totalCaught ? `▶  Fish Day ${save.day}` : '▶  Start Fishing', { glow: true, size: 25 });
  button('cup', cx + 92, H * 0.705, 170, 62, '🏆 Cup 90s', { size: 20 });
  button('shop', cx - 262, H * 0.705 + 76, 162, 48, '🛒 Shop', { alt: true });
  button('log', cx - 92, H * 0.705 + 76, 162, 48, '📖 Catch Log', { alt: true });
  button('quests', cx + 78, H * 0.705 + 76, 184, 48, '📜 Quest Board', { alt: true });
  text(`🪙 ${save.coins} · caught ${save.totalCaught} · species ${Object.keys(save.collection).length}/${FISH.length} · best day +${save.bestDayCoins}${save.cupBest ? ` · cup best ${save.cupBest}` : ''}${setBonus().name ? ` · ${setBonus().name} active` : ''}`, cx, H - 62, 16.5, '#d7ecff', 'center', 600, 'system-ui, sans-serif');
  text('Hold to charge · release to cast · click on the bite · hold & release to reel · B swaps bait', cx, H - 32, 16, 'rgba(255,255,255,.8)', 'center', 600, 'system-ui, sans-serif');
}

function drawShop() {
  ctx.fillStyle = 'rgba(5,14,26,.72)'; ctx.fillRect(0, 0, W, H);
  const w = Math.min(880, W - 60), h = Math.min(600, H - 70);
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(x, y, w, h, 'rgba(10,26,46,.96)');
  text('🛒  Harbour Shop', x + 36, y + 40, 32, '#ffd97a', 'left', 800);
  text(`🪙 ${save.coins} coins`, x + w - 36, y + 40, 24, '#ffd97a', 'right', 800, 'system-ui, sans-serif');
  text(setBonus().name
    ? `✨ ${setBonus().name} set active — luck ×${setBonus().luck}, safer line. Raise every slot for the next set!`
    : '✨ Gear sets: raise ALL four slots to tier 2+ for luck and a safer line.',
  x + 36, y + 68, 15, '#ffd9ec', 'left', 600, 'system-ui, sans-serif');
  GEAR.forEach((g, i) => {
    const gy = y + 84 + i * 102;
    const lvl = save.gear[g.id], cost = gearCost(g);
    rrPath(x + 28, gy, w - 56, 92, 16); ctx.fillStyle = 'rgba(255,255,255,.055)'; ctx.fill();
    rrPath(x + 28, gy, w - 56, 92, 16); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.stroke();
    text(g.icon, x + 74, gy + 46, 40, '#fff', 'center');
    text(g.tiers[lvl], x + 118, gy + 30, 21, '#ffffff', 'left', 800, 'system-ui, sans-serif');
    text(`${g.name} · ${g.desc}`, x + 118, gy + 58, 15.5, '#a9c6de', 'left', 500, 'system-ui, sans-serif');
    for (let p = 0; p < g.tiers.length; p++) {
      ctx.fillStyle = p <= lvl ? '#ffd257' : 'rgba(255,255,255,.18)';
      ctx.beginPath(); ctx.arc(x + 128 + p * 24, gy + 78, 6, 0, 6.3); ctx.fill();
    }
    if (cost === null) text('MAX', x + w - 118, gy + 46, 20, '#7fe0a8', 'center', 800, 'system-ui, sans-serif');
    else button('buy-' + g.id, x + w - 208, gy + 22, 152, 48, `Upgrade 🪙${cost}`, { disabled: save.coins < cost, size: 16.5 });
  });
  button('close', W / 2 - 110, y + h - 64, 220, 48, 'Back to the water', { glow: true, size: 17 });
}

function drawLog() {
  ctx.fillStyle = 'rgba(5,14,26,.72)'; ctx.fillRect(0, 0, W, H);
  const w = Math.min(980, W - 60), h = Math.min(620, H - 70);
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(x, y, w, h, 'rgba(10,26,46,.96)');
  const found = Object.keys(save.collection).length;
  text('📖  Catch Log', x + 36, y + 40, 32, '#ffd97a', 'left', 800);
  text(`${found}/${FISH.length} species · ${save.totalCaught} caught · 🪙${save.totalEarned} earned · milestones 8/16/24/34 pay coins`, x + w - 36, y + 40, 16.5, '#cfe4f5', 'right', 600, 'system-ui, sans-serif');
  const cols = 3, cw = (w - 72) / cols, ch = 42;
  const sortedFish = [...FISH].sort((a, b) => a.spot - b.spot || a.rarity - b.rarity);
  sortedFish.forEach((f, i) => {
    const cx0 = x + 28 + (i % cols) * cw, cy0 = y + 62 + ((i / cols) | 0) * ch;
    const rec = save.collection[f.id];
    rrPath(cx0 + 3, cy0 + 2, cw - 6, ch - 5, 10);
    ctx.fillStyle = rec ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.03)'; ctx.fill();
    rrPath(cx0 + 3, cy0 + 2, cw - 6, ch - 5, 10);
    ctx.strokeStyle = rec ? RARITY[f.rarity].color + '88' : 'rgba(255,255,255,.1)'; ctx.stroke();
    if (rec) {
      drawFishShape(cx0 + 34, cy0 + 20, 0.34, f.hue, f.shape, 1, f.glow);
      text(f.name, cx0 + 66, cy0 + 14, 13.5, '#fff', 'left', 800, 'system-ui, sans-serif');
      text(`${'★'.repeat(RARITY[f.rarity].stars)} ${SPOTS[f.spot].name} · ×${rec.count} · best ${rec.best.toFixed(2)}kg`, cx0 + 66, cy0 + 30, 11.5, RARITY[f.rarity].color, 'left', 600, 'system-ui, sans-serif');
    } else {
      drawFishShape(cx0 + 34, cy0 + 20, 0.34, 220, 'slim', 1, false, 0.22);
      text('???', cx0 + 66, cy0 + 14, 13.5, '#6d8299', 'left', 800, 'system-ui, sans-serif');
      text(`${RARITY[f.rarity].label} · ${SPOTS[f.spot].name} · ${PERSONALITY_LABEL[personalityOf(f)]}`, cx0 + 66, cy0 + 30, 11.5, '#5d7189', 'left', 600, 'system-ui, sans-serif');
    }
  });
  button('close', W / 2 - 110, y + h - 60, 220, 46, 'Back to the water', { glow: true, size: 17 });
}

function drawQuests() {
  ctx.fillStyle = 'rgba(5,14,26,.72)'; ctx.fillRect(0, 0, W, H);
  const w = Math.min(820, W - 60), h = Math.min(560, H - 70);
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(x, y, w, h, 'rgba(16,30,52,.97)', 'rgba(255,183,213,.55)');
  text('📜  Harbour Commissions', x + 36, y + 48, 33, '#ffd9ec', 'left', 800);
  text(`Day ${save.day} · ${save.questsDone} completed all-time`, x + w - 36, y + 48, 17, '#cfe4f5', 'right', 600, 'system-ui, sans-serif');
  text('Three commissions are pinned each morning. Rewards pay out the moment you finish one.', x + 36, y + 80, 15.5, '#a9c6de', 'left', 500, 'system-ui, sans-serif');
  const quests = G.quests.length ? G.quests : rollQuests(save.day);
  quests.forEach((q, i) => {
    const qy = y + 104 + i * 104;
    const prog = Math.min(questProgress(q), q.target);
    rrPath(x + 28, qy, w - 56, 92, 16);
    ctx.fillStyle = q.done ? 'rgba(127,224,168,.14)' : 'rgba(255,255,255,.055)'; ctx.fill();
    rrPath(x + 28, qy, w - 56, 92, 16);
    ctx.strokeStyle = q.done ? 'rgba(127,224,168,.7)' : 'rgba(255,255,255,.14)'; ctx.stroke();
    text(q.icon, x + 76, qy + 46, 38, '#fff', 'center');
    text(q.text, x + 122, qy + 30, 21, q.done ? '#7fe0a8' : '#ffffff', 'left', 800, 'system-ui, sans-serif');
    rrPath(x + 122, qy + 52, w - 330, 15, 8); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fill();
    const pg = ctx.createLinearGradient(x + 122, 0, x + w - 208, 0);
    pg.addColorStop(0, '#ff9ecb'); pg.addColorStop(1, '#ffd257');
    rrPath(x + 122, qy + 52, (w - 330) * (q.target ? prog / q.target : 0), 15, 8);
    ctx.fillStyle = pg; ctx.fill();
    text(`${prog}/${q.target}`, x + w - 196, qy + 60, 16, '#fff', 'left', 700, 'system-ui, sans-serif');
    text(q.done ? '✅ PAID' : `🪙 ${q.reward}`, x + w - 92, qy + 34, 20, q.done ? '#7fe0a8' : '#ffd97a', 'center', 800, 'system-ui, sans-serif');
  });
  // bait counter guide
  const by = y + 424;
  text('🎯 Bait counters (press B in game):', x + 36, by, 17, '#ffd97a', 'left', 800, 'system-ui, sans-serif');
  BAITS.forEach((b, i) => {
    const bx = x + 36 + i * ((w - 72) / 4);
    rrPath(bx, by + 16, (w - 72) / 4 - 10, 58, 13);
    ctx.fillStyle = save.baitType === i ? 'rgba(245,168,61,.25)' : 'rgba(255,255,255,.05)'; ctx.fill();
    rrPath(bx, by + 16, (w - 72) / 4 - 10, 58, 13);
    ctx.strokeStyle = save.baitType === i ? '#ffd257' : 'rgba(255,255,255,.14)'; ctx.stroke();
    text(`${b.icon} ${b.name}`, bx + ((w - 72) / 4 - 10) / 2, by + 36, 14.5, '#fff', 'center', 800, 'system-ui, sans-serif');
    text(`loves ${PERSONALITY_LABEL[b.loves]}`, bx + ((w - 72) / 4 - 10) / 2, by + 57, 12.5, '#a9c6de', 'center', 600, 'system-ui, sans-serif');
  });
  button('close', W / 2 - 110, y + h - 58, 220, 46, 'Back to the water', { glow: true, size: 17 });
}

function drawDayEnd() {
  ctx.fillStyle = 'rgba(5,14,26,.66)'; ctx.fillRect(0, 0, W, H);
  const w = Math.min(1020, W - 60), h = Math.min(620, H - 70);
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(x, y, w, h, 'rgba(10,26,46,.96)', 'rgba(255,210,87,.55)');
  text(G.mode === 'cup' ? '🏆  Festival Cup Results' : '🌅  The Day\'s Worth', W / 2, y + 48, 38, '#ffd97a', 'center', 800);
  const grade = G.dayCoins >= 600 ? 'S' : G.dayCoins >= 380 ? 'A' : G.dayCoins >= 220 ? 'B' : G.dayCoins >= 110 ? 'C' : 'D';
  ctx.save(); ctx.shadowColor = '#ffd257'; ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffd257'; ctx.beginPath(); ctx.arc(x + 566, y + 108, 42, 0, 6.3); ctx.fill(); ctx.restore();
  text(grade, x + 566, y + 110, 44, '#6b3d05', 'center', 900, 'Georgia, serif');
  text(`+${G.dayCoins} coins`, x + 44, y + 100, 34, '#ffffff', 'left', 800, 'system-ui, sans-serif');
  const questsDone = G.quests.filter(q => q.done).length;
  text(`${G.dayCaught.length} fish · quests ${questsDone}/3 · best day +${save.bestDayCoins} · 🪙 ${save.coins} total`, x + 44, y + 136, 16.5, '#a9c6de', 'left', 600, 'system-ui, sans-serif');
  // left: top of the basket
  const sorted = [...G.dayCaught].sort((a, b) => b.value - a.value).slice(0, 6);
  if (!sorted.length) text('An empty basket… the fish win today. Tomorrow!', x + 320, y + 230, 18, '#cfe4f5', 'center', 600, 'system-ui, sans-serif');
  sorted.forEach((c, i) => {
    const ry = y + 168 + i * 52;
    rrPath(x + 36, ry, 560, 44, 12); ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fill();
    text(`${i + 1}.`, x + 58, ry + 23, 17, '#ffd97a', 'left', 800, 'system-ui, sans-serif');
    drawFishShape(x + 118, ry + 22, 0.4, c.fish.hue, c.fish.shape === 'kraken' ? 'round' : c.fish.shape, 1, c.fish.glow);
    text(c.fish.name, x + 168, ry + 23, 17.5, '#fff', 'left', 700, 'system-ui, sans-serif');
    text(`${c.weight.toFixed(2)} kg`, x + 486, ry + 23, 16, '#a9c6de', 'right', 600, 'system-ui, sans-serif');
    text(`+${c.value} 🪙`, x + 576, ry + 23, 17, '#ffd97a', 'right', 800, 'system-ui, sans-serif');
  });
  // right: harbour leaderboard vs the rivals
  const lx = x + 624, lw = w - 660;
  rrPath(lx, y + 84, lw, 396, 16); ctx.fillStyle = 'rgba(255,210,87,.07)'; ctx.fill();
  rrPath(lx, y + 84, lw, 396, 16); ctx.strokeStyle = 'rgba(255,210,87,.4)'; ctx.stroke();
  text('🏮 Harbour Leaderboard', lx + lw / 2, y + 112, 19, '#ffd97a', 'center', 800, 'system-ui, sans-serif');
  const board = [...rivalScores(save.day - 1, G.mode === 'cup'),
    { name: 'You + Mimi', emoji: '🎣', score: G.dayCoins, you: true }]
    .sort((a, b) => b.score - a.score);
  board.forEach((r, i) => {
    const ry = y + 140 + i * 54;
    if (r.you) {
      rrPath(lx + 12, ry, lw - 24, 46, 12);
      ctx.fillStyle = 'rgba(245,168,61,.3)'; ctx.fill();
      rrPath(lx + 12, ry, lw - 24, 46, 12); ctx.strokeStyle = '#ffd257'; ctx.stroke();
    }
    const medal = ['🥇', '🥈', '🥉'][i] || `${i + 1}.`;
    text(medal, lx + 36, ry + 24, 19, '#fff', 'center');
    text(`${r.emoji} ${r.name}`, lx + 64, ry + 24, 16.5, r.you ? '#ffe9bf' : '#eaf4ff', 'left', r.you ? 800 : 600, 'system-ui, sans-serif');
    text(`${r.score}`, lx + lw - 24, ry + 24, 17, '#ffd97a', 'right', 800, 'system-ui, sans-serif');
  });
  const myRank = board.findIndex(r => r.you) + 1;
  text(myRank === 1 ? '👑 Top of the harbour! Mimi is insufferable now.'
    : `Rank #${myRank} — ${board[0].score - G.dayCoins} coins behind ${board[0].name}`,
  lx + lw / 2, y + 462, 14.5, '#ffd9ec', 'center', 700, 'system-ui, sans-serif');
  drawMimi(x + 70, y + h - 108, 0.72, myRank === 1 ? 'excited' : 'idle');
  button('nextday', W / 2 - 250, y + h - 70, 240, 54, `▶  Fish Day ${save.day}`, { glow: true, size: 19 });
  button('shop', W / 2 + 10, y + h - 70, 240, 54, '🛒 Upgrade gear', { alt: true, size: 19 });
}

function render() {
  buttons = [];
  ctx.save();
  if (G.shake > 0) ctx.translate(rr(-G.shake, G.shake), rr(-G.shake, G.shake));
  drawScene();
  drawParticles();
  ctx.restore();
  if (G.screen === 'title') drawTitle();
  else if (G.screen === 'play') drawHUD();
  else if (G.screen === 'shop') { if (G.returnTo === 'play') drawHUD(); drawShop(); }
  else if (G.screen === 'log') { if (G.returnTo === 'play') drawHUD(); drawLog(); }
  else if (G.screen === 'quests') { if (G.returnTo === 'play') drawHUD(); drawQuests(); }
  else if (G.screen === 'dayend') drawDayEnd();
}

// ---------- input ----------
function press(x, y) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { activate(b.id); return true; }
  }
  return false;
}
function activate(id) {
  sfx.click();
  if (id === 'start' || id === 'nextday') startDay('day');
  else if (id === 'cup') startDay('cup');
  else if (id === 'bait') {
    save.baitType = (save.baitType + 1) % BAITS.length; persist();
    const b = currentBait();
    say(`${b.icon} ${b.name} — ${b.desc}.`);
    floater(W * 0.42, H * 0.3, `${b.icon} ${b.name}`, '#ffd9ec');
  }
  else if (id === 'shop') { G.returnTo = G.screen === 'dayend' ? 'dayend' : G.screen; G.screen = 'shop'; }
  else if (id === 'log') { G.returnTo = G.screen; G.screen = 'log'; }
  else if (id === 'quests') { if (!G.quests.length) G.quests = rollQuests(save.day); G.returnTo = G.screen; G.screen = 'quests'; }
  else if (id === 'close') G.screen = G.returnTo === 'play' ? 'play' : G.returnTo === 'dayend' ? 'dayend' : 'title';
  else if (id === 'menu') { G.screen = 'title'; G.phase = 'idle'; G.bobber = null; }
  else if (id === 'mute') { setMuted(!isMuted()); save.muted = isMuted(); persist(); }
  else if (id === 'keep') { G.phase = 'idle'; G.bobber = null; G.fish = null; G.catchCard = null; }
  else if (id.startsWith('spot')) {
    const i = +id.slice(4), s = SPOTS[i];
    if (save.unlockedSpots[i]) {
      if (G.phase === 'idle' || G.phase === 'caught') { G.spot = i; G.phase = 'idle'; G.bobber = null; G.catchCard = null; say(`${s.name} — ${s.desc}`); markVisited(); checkAchievements(); }
      else say('Finish this cast first!');
    } else if (save.coins >= s.unlock) {
      save.coins -= s.unlock; save.unlockedSpots[i] = true; G.spot = i; persist();
      sfx.buy(); say(`Unlocked ${s.name}! ${s.desc}`);
      markVisited(); checkAchievements();
    } else { sfx.deny(); say(`${s.name} needs ${s.unlock} coins to unlock.`); }
  }
  else if (id.startsWith('buy-')) {
    const g = GEAR.find(v => v.id === id.slice(4));
    const cost = gearCost(g);
    if (cost !== null && save.coins >= cost) {
      save.coins -= cost; save.gear[g.id] += 1; persist(); sfx.buy();
      floater(W / 2, H * 0.3, `${g.tiers[save.gear[g.id]]}!`, '#ffd97a');
    } else sfx.deny();
  }
}
let pointerDown = false;
canvas.addEventListener('pointerdown', e => {
  pointerDown = true;
  if (press(e.clientX, e.clientY)) return;
  if (G.screen !== 'play') return;
  if (G.phase === 'idle') beginCharge();
  else if (G.phase === 'bite' || G.phase === 'waiting') hookAttempt();
  else if (G.phase === 'reeling') G.holding = true;
  else if (G.phase === 'caught') activate('keep');
});
window.addEventListener('pointerup', () => {
  pointerDown = false; G.holding = false;
  if (G.screen === 'play' && G.phase === 'charging') releaseCast();
});
canvas.addEventListener('pointermove', e => {
  G.hover = null;
  for (const b of buttons) if (e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) G.hover = b.id;
});
const keys = {};
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Space') {
    e.preventDefault();
    if (G.screen === 'title') startDay();
    else if (G.screen === 'play') {
      if (G.phase === 'idle') beginCharge();
      else if (G.phase === 'bite' || G.phase === 'waiting') hookAttempt();
      else if (G.phase === 'reeling') G.holding = true;
      else if (G.phase === 'caught') activate('keep');
    } else if (G.screen === 'dayend') startDay();
  }
  if (e.code === 'KeyS' && G.screen === 'play') activate('shop');
  if (e.code === 'KeyL' && G.screen === 'play') activate('log');
  if (e.code === 'KeyQ' && (G.screen === 'play' || G.screen === 'title')) activate('quests');
  if (e.code === 'KeyB' && G.screen === 'play') activate('bait');
  if (e.code === 'Escape') {
    if (G.screen === 'shop' || G.screen === 'log' || G.screen === 'quests') activate('close');
    else if (G.screen === 'play') activate('menu');
  }
  if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].includes(e.code) && G.screen === 'play') {
    activate('spot' + (parseInt(e.code.slice(5), 10) - 1));
  }
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'Space') {
    G.holding = false;
    if (G.screen === 'play' && G.phase === 'charging') releaseCast();
  }
});

// ---------- screenshot presets (deterministic states for the dossier) ----------
function setupShot() {
  if (!SHOT) return;
  save.coins = 1240; save.totalCaught = 58; save.affinity = 96; save.day = 7; save.bestDayCoins = 512;
  save.gear = { rod: 2, reel: 2, bait: 2, boat: 2 };
  save.unlockedSpots = [true, true, true, true, true, true];
  save.baitType = 3; save.questsDone = 11; save.bestCombo = 7; save.treasures = 4;
  save.collection = {
    sardine: { count: 6, best: 0.28 }, seabream: { count: 3, best: 1.9 }, trout: { count: 2, best: 2.6 },
    tang: { count: 1, best: 0.9 }, angler: { count: 1, best: 3.4 }, sakurafish: { count: 4, best: 0.6 },
    koiwhite: { count: 2, best: 2.8 }, starfish: { count: 1, best: 0.7 },
  };
  G.quests = rollQuests(save.day);
  G.quests[0].done = true;
  if (SHOT === 'start') { G.screen = 'title'; G.spot = 4; G.weather = WEATHERS[4]; }
  if (SHOT === 'play') {
    // Sakura River, reeling an SSR River Lantern Eel under petal drift
    G.screen = 'play'; G.spot = 4; G.weather = WEATHERS[4]; G.timeLeft = 104;
    G.dayCoins = 264; G.combo = 5; G.stamina = 78;
    G.dayCaught = [
      { fish: FISH[26], weight: 0.55, value: 34 }, { fish: FISH[27], weight: 2.8, value: 96 },
      { fish: FISH[26], weight: 0.4, value: 28 },
    ];
    G.phase = 'reeling'; G.fish = FISH[28]; G.fishWeight = 3.92; G.fishDist = 0.4; G.tension = 0.5;
    G.maxTension = 0.5; G.fishPersonality = personalityOf(FISH[28]); G.holding = false;
    G.mimiLine = 'SSR aura in the petals! Ease off in the red, senpai!'; G.mimiT = 99;
    G.bobber = { x: W * 0.66, y: H * 0.68, landed: true };
    say('River Lantern Eel on the line — ease off in the red!');
    for (let i = 0; i < 26; i++) splash(W * 0.66 + rr(-30, 30), H * 0.68, 2);
  }
  if (SHOT === 'deep') {
    // Starfall Lagoon, a Moon Whale Calf takes the bait under shooting stars
    G.screen = 'play'; G.spot = 5; G.weather = WEATHERS[5]; G.timeLeft = 58;
    G.dayCoins = 431; G.combo = 7; G.stamina = 64;
    G.dayCaught = [{ fish: FISH[30], weight: 0.7, value: 112 }, { fish: FISH[31], weight: 1.8, value: 238 }];
    G.phase = 'bite'; G.fish = FISH[32]; G.fishWeight = 64.2; G.biteWindow = 0.85;
    G.bobber = { x: W * 0.72, y: H * 0.70, landed: true };
    G.mimiLine = 'UR aura!! The Moon Whale is singing, senpai!!'; G.mimiT = 99;
    say('❗ Something enormous is rising through the starlight…');
    for (let i = 0; i < 24; i++) splash(W * 0.72 + rr(-40, 40), H * 0.70, 2);
  }
  if (SHOT === 'end') {
    G.screen = 'dayend'; G.spot = 4; G.mode = 'cup'; G.dayCoins = 642;
    save.day = 8; // endDay already advanced the counter
    G.dayCaught = [
      { fish: FISH[29], weight: 9.6, value: 388 }, { fish: FISH[28], weight: 3.92, value: 196 },
      { fish: FISH[27], weight: 2.8, value: 96 }, { fish: FISH[13], weight: 12.4, value: 168 },
      { fish: FISH[26], weight: 0.55, value: 34 }, { fish: FISH[12], weight: 0.16, value: 132 },
    ];
    G.quests.forEach(q => { q.done = true; });
  }
}
setupShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
