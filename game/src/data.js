// Lantern Tide — game data: fish, spots, gear, achievements.
// Gacha-style rarity tiers, anime fishing-game flavour: N / R / SR / SSR / UR.
export const RARITY = [
  { name: 'N', label: 'N · Common', stars: 1, color: '#b8c7d9', glow: 'rgba(184,199,217,.0)' },
  { name: 'R', label: 'R · Uncommon', stars: 2, color: '#7fe0a8', glow: 'rgba(127,224,168,.35)' },
  { name: 'SR', label: 'SR · Rare', stars: 3, color: '#57b8ff', glow: 'rgba(87,184,255,.45)' },
  { name: 'SSR', label: 'SSR · Epic', stars: 4, color: '#c792ff', glow: 'rgba(199,146,255,.55)' },
  { name: 'UR', label: 'UR · Legendary', stars: 5, color: '#ffd257', glow: 'rgba(255,210,87,.7)' },
];

// Mimi, your fishing companion. Affinity grows with every catch; her lines
// change with rarity, combo and time of day. Affinity levels unlock little
// story beats and permanent luck / stamina perks (see AFFINITY_REWARDS).
export const MIMI_LINES = {
  idle: ['The lanterns say today is lucky~', 'Cast far, senpai! Deep water, big fish!', 'I packed extra bait. And snacks. Mostly snacks.', 'Nya~ the tide smells like SSR today!', 'Press B to swap bait — fish have favourites!', 'A quest board day is a rich day. Check Q~'],
  bite: ['BITE BITE BITE! Now, now, now!', 'It\'s on! Golden instant, go!', 'That dip! That splash! Strike!'],
  rare: ['Waaah, it\'s glowing! Don\'t let go!', 'That aura… that\'s no ordinary fish!', 'My ears are tingling — SSR aura!!'],
  caught: ['We did it! Basket is getting heavy~', 'Hehe, another one for the logbook!', 'Combo up! The harbour is watching~'],
  escaped: ['Aw… it got away. Next cast, revenge!', 'The line… my heart… both snapped.', 'It was THIS big. I saw it. Probably.'],
  treasure: ['A treasure chest?! Senpai, open it open it!', 'A drift bottle! Someone left us luck~'],
  tired: ['Senpai, breathe. Snack break — on me~', 'Stamina low! Let me feed you a rice ball.'],
  quest: ['Quest complete! The guild pays well~', 'Commission done! Extra coins, extra sparkle!'],
};

export const AFFINITY_REWARDS = [
  { level: 2, name: 'Shared Lunch', desc: '+20 max stamina', line: 'Mimi shares her lunchbox. It is mostly fish-shaped rice balls.' },
  { level: 3, name: 'Lucky Ribbon', desc: '+15% rare-fish luck', line: 'Mimi ties her spare ribbon to your rod. It smells faintly of strawberries.' },
  { level: 4, name: 'Harbour Duet', desc: 'Combo coins +5% per combo', line: 'You hum the harbour song together. The gulls approve.' },
  { level: 5, name: 'Starlight Promise', desc: '+30 max stamina, +15% luck', line: 'Under the lanterns, Mimi promises: one day, the Tide Leviathan, together.' },
];

// Selectable bait types (press B / tap the bait chip). Each fish has a
// personality; the right bait bites faster and calms that personality.
//   sprinter — sudden lunges      diver — pulls for the deep
//   actor    — fake calm, then bursts   steady — honest, even fight
export const BAITS = [
  { id: 'sweet', name: 'Sweet Dough', icon: '🍡', loves: 'steady', desc: 'Steady fish bite sooner' },
  { id: 'shiny', name: 'Shiny Lure', icon: '✨', loves: 'sprinter', desc: 'Sprinters chase the flash' },
  { id: 'meaty', name: 'Meaty Chunk', icon: '🍖', loves: 'diver', desc: 'Divers rise for a feast' },
  { id: 'glow', name: 'Glow Moth', icon: '🦋', loves: 'actor', desc: 'Actors cannot resist the glow' },
];
export const PERSONALITIES = ['steady', 'sprinter', 'diver', 'actor'];
export const PERSONALITY_LABEL = {
  steady: 'Steady', sprinter: 'Sprinter ⚡', diver: 'Deep Diver 🌊', actor: 'Trickster 🎭',
};

// spot: 0 pier, 1 lake, 2 reef, 3 deep. minCast = cast power 0..1 needed for a chance.
export const FISH = [
  { id: 'sardine', name: 'Silver Sardine', spot: 0, rarity: 0, w: [0.08, 0.3], price: 4, fight: 0.25, hue: 205, shape: 'slim', blurb: 'A flash of tin in the shallows.' },
  { id: 'mullet', name: 'Harbor Mullet', spot: 0, rarity: 0, w: [0.4, 1.4], price: 7, fight: 0.4, hue: 160, shape: 'round', blurb: 'Bold, brassy, always first to the bait.' },
  { id: 'seabream', name: 'Rosy Seabream', spot: 0, rarity: 1, w: [0.6, 2.2], price: 16, fight: 0.55, hue: 350, shape: 'round', blurb: 'Pink as first light on the pier.' },
  { id: 'mackerel', name: 'Striped Mackerel', spot: 0, rarity: 1, w: [0.5, 1.8], price: 18, fight: 0.7, hue: 190, shape: 'slim', blurb: 'Runs like a thrown knife.' },
  { id: 'lanternfish', name: 'Pier Lanternfish', spot: 0, rarity: 3, w: [0.3, 0.9], price: 90, fight: 0.8, hue: 45, shape: 'round', glow: true, blurb: 'Carries its own little harbour light.' },
  { id: 'perch', name: 'Mist Perch', spot: 1, rarity: 0, w: [0.3, 1.1], price: 8, fight: 0.45, hue: 95, shape: 'round', blurb: 'Wears the lake mist like a coat.' },
  { id: 'trout', name: 'Rainbow Trout', spot: 1, rarity: 1, w: [0.8, 3.0], price: 24, fight: 0.85, hue: 320, shape: 'slim', blurb: 'A ribbon of river colours.' },
  { id: 'pike', name: 'Reed Pike', spot: 1, rarity: 2, w: [2.0, 6.5], price: 48, fight: 1.15, hue: 120, shape: 'long', blurb: 'Ambush artist of the reed beds.' },
  { id: 'koi', name: 'Golden Koi', spot: 1, rarity: 4, w: [1.5, 4.0], price: 220, fight: 1.0, hue: 38, shape: 'round', glow: true, blurb: 'Luck, scaled and swimming.' },
  { id: 'clown', name: 'Ember Clownfish', spot: 2, rarity: 1, w: [0.1, 0.4], price: 20, fight: 0.35, hue: 22, shape: 'round', blurb: 'A coal that learned to swim.' },
  { id: 'tang', name: 'Sapphire Tang', spot: 2, rarity: 2, w: [0.4, 1.2], price: 42, fight: 0.75, hue: 222, shape: 'round', blurb: 'Cut from deep blue glass.' },
  { id: 'grouper', name: 'Coral Grouper', spot: 2, rarity: 2, w: [3.0, 9.0], price: 65, fight: 1.3, hue: 18, shape: 'round', blurb: 'The reef landlord. Rent is due.' },
  { id: 'seahorse', name: 'Gilded Seahorse', spot: 2, rarity: 3, w: [0.05, 0.2], price: 120, fight: 0.5, hue: 48, shape: 'horse', glow: true, blurb: 'A chess knight of the coral court.' },
  { id: 'turtle', name: 'Old Reef Turtle', spot: 2, rarity: 3, w: [8, 18], price: 140, fight: 1.1, hue: 140, shape: 'turtle', blurb: 'Older than the harbour. Release with respect — it pays in stories.' },
  { id: 'angler', name: 'Abyss Angler', spot: 3, rarity: 2, w: [1.0, 4.5], price: 80, fight: 1.2, hue: 265, shape: 'round', glow: true, blurb: 'Fishes the fisher, usually.' },
  { id: 'oarfish', name: 'Moon Oarfish', spot: 3, rarity: 3, w: [6, 16], price: 180, fight: 1.45, hue: 200, shape: 'long', glow: true, blurb: 'A silver banner from the deep.' },
  { id: 'kraken', name: 'Lantern Kraken', spot: 3, rarity: 4, w: [20, 45], price: 420, fight: 1.9, hue: 285, shape: 'kraken', glow: true, blurb: 'Every lantern on the coast flickers when it rises.' },
  { id: 'leviathan', name: 'Tide Leviathan', spot: 3, rarity: 4, w: [30, 70], price: 650, fight: 2.2, hue: 175, shape: 'long', glow: true, blurb: 'The tide itself, briefly, on your line.' },
  // --- v2 additions: Sakura River (spot 4) and Starfall Lagoon (spot 5),
  // plus fresh faces for the old waters. 32 species in total. ---
  { id: 'anchovy', name: 'Moon Anchovy', spot: 0, rarity: 0, w: [0.05, 0.2], price: 5, fight: 0.3, hue: 230, shape: 'slim', blurb: 'A silver comma in the harbour sentence.' },
  { id: 'puffer', name: 'Blush Puffer', spot: 0, rarity: 2, w: [0.4, 1.1], price: 44, fight: 0.65, hue: 330, shape: 'round', blurb: 'Inflates when embarrassed. Often embarrassed.' },
  { id: 'catfish', name: 'Whisker Catfish', spot: 1, rarity: 2, w: [2.5, 7.5], price: 55, fight: 1.05, hue: 255, shape: 'long', blurb: 'Mimi insists it is a distant cousin.' },
  { id: 'axolotl', name: 'Petal Axolotl', spot: 1, rarity: 3, w: [0.2, 0.6], price: 135, fight: 0.55, hue: 335, shape: 'round', glow: true, blurb: 'Smiles at the hook like it knows a secret.' },
  { id: 'lionfish', name: 'Crimson Lionfish', spot: 2, rarity: 3, w: [0.6, 1.6], price: 125, fight: 1.0, hue: 5, shape: 'round', glow: true, blurb: 'A sunset with spines. Handle with awe.' },
  { id: 'manta', name: 'Velvet Manta', spot: 2, rarity: 4, w: [14, 32], price: 380, fight: 1.6, hue: 250, shape: 'long', glow: true, blurb: 'A flying carpet that chose the sea.' },
  { id: 'ghostshark', name: 'Ghost Shark', spot: 3, rarity: 3, w: [4, 11], price: 210, fight: 1.55, hue: 210, shape: 'long', glow: true, blurb: 'You see it only in the corner of your eye.' },
  { id: 'squid', name: 'Aurora Squid', spot: 3, rarity: 4, w: [3, 8], price: 460, fight: 1.8, hue: 150, shape: 'kraken', glow: true, blurb: 'Paints the deep in shifting northern lights.' },
  { id: 'sakurafish', name: 'Sakura Dace', spot: 4, rarity: 1, w: [0.2, 0.7], price: 26, fight: 0.6, hue: 340, shape: 'slim', blurb: 'Drifts with the petals, pink on pink.' },
  { id: 'koiwhite', name: 'Snow Koi', spot: 4, rarity: 2, w: [1.2, 3.4], price: 78, fight: 0.9, hue: 200, shape: 'round', glow: true, blurb: 'White as the first blossom on still water.' },
  { id: 'eel', name: 'River Lantern Eel', spot: 4, rarity: 3, w: [1.8, 4.6], price: 150, fight: 1.35, hue: 55, shape: 'long', glow: true, blurb: 'Lights the bridge shadows from below.' },
  { id: 'dragonkoi', name: 'Dragon Koi', spot: 4, rarity: 4, w: [5, 12], price: 520, fight: 1.95, hue: 12, shape: 'long', glow: true, blurb: 'One waterfall away from becoming a legend.' },
  { id: 'starfish', name: 'Comet Starfish', spot: 5, rarity: 2, w: [0.3, 0.9], price: 88, fight: 0.7, hue: 42, shape: 'round', glow: true, blurb: 'Fell from the sky and decided to stay.' },
  { id: 'nebula', name: 'Nebula Jelly', spot: 5, rarity: 3, w: [0.8, 2.4], price: 190, fight: 0.85, hue: 285, shape: 'round', glow: true, blurb: 'A small galaxy, pulsing gently.' },
  { id: 'moonwhale', name: 'Moon Whale Calf', spot: 5, rarity: 4, w: [40, 90], price: 800, fight: 2.3, hue: 225, shape: 'long', glow: true, blurb: 'It sings, and every lantern answers.' },
  { id: 'voidray', name: 'Void Ray', spot: 5, rarity: 4, w: [10, 24], price: 610, fight: 2.05, hue: 270, shape: 'long', glow: true, blurb: 'A hole in the starlight, swimming.' },
];

export const SPOTS = [
  { id: 'pier', name: 'Dawn Pier', unlock: 0, desc: 'Gulls, crates and easy water.', sky: ['#ffd9a0', '#ff9e7d', '#7ec8e3'], sea: ['#2e8fb8', '#14557e'], sun: 0.82 },
  { id: 'lake', name: 'Misty Lake', unlock: 120, desc: 'Reeds, pine shade, patient fish.', sky: ['#cfe8d8', '#8fc7b0', '#5d9db8'], sea: ['#2f7d74', '#14453f'], sun: 0.55 },
  { id: 'reef', name: 'Coral Reef', unlock: 450, desc: 'Warm shallows, jewel-bright fish.', sky: ['#aee7ff', '#5ec8e8', '#2f8fd0'], sea: ['#1fb6c9', '#0b5e8c'], sun: 0.3 },
  { id: 'deep', name: 'Moonlit Deep', unlock: 1100, desc: 'Lanterns, legends, thin line.', sky: ['#1b2a52', '#2c3e70', '#101c3a'], sea: ['#14335e', '#081a33'], sun: 0.12 },
  { id: 'sakura', name: 'Sakura River', unlock: 700, desc: 'Petal drift, shrine bells, dragon koi.', sky: ['#ffe3ee', '#ffb7d5', '#8ec9e8'], sea: ['#3d9db8', '#1c5d80'], sun: 0.62 },
  { id: 'starfall', name: 'Starfall Lagoon', unlock: 1800, desc: 'Where comets come to drink.', sky: ['#241a4e', '#43307e', '#120e33'], sea: ['#1d2f66', '#0a1233'], sun: 0.08 },
];

export const GEAR = [
  { id: 'rod', name: 'Rod', icon: '🎣', tiers: ['Bamboo Rod', 'Glass Rod', 'Carbon Rod', 'Lanternwood Rod', 'Tidecaller Rod'], base: 60, desc: 'Wider safe tension zone.' },
  { id: 'reel', name: 'Reel', icon: '🧵', tiers: ['Wooden Reel', 'Brass Reel', 'Ball-Bearing Reel', 'Storm Reel', 'Moonphase Reel'], base: 55, desc: 'Reel fish in faster.' },
  { id: 'bait', name: 'Bait', icon: '🪱', tiers: ['Bread Crumbs', 'Worms', 'Shrimp', 'Glow Lure', 'Starlight Bait'], base: 45, desc: 'Bites sooner, rarer fish.' },
  { id: 'boat', name: 'Boat', icon: '⛵', tiers: ['Rowboat', 'Sail Dinghy', 'Lantern Skiff', 'Wave Runner', 'Moon Schooner'], base: 80, desc: 'Longer casts, bigger fish.' },
];

export const ACHIEVEMENTS = [
  { id: 'first', name: 'First Splash', desc: 'Catch your first fish', test: s => s.totalCaught >= 1 },
  { id: 'ten', name: 'Full Basket', desc: 'Catch 10 fish in total', test: s => s.totalCaught >= 10 },
  { id: 'fifty', name: 'Harbour Legend', desc: 'Catch 50 fish in total', test: s => s.totalCaught >= 50 },
  { id: 'rare', name: 'Blue Hour', desc: 'Catch a Rare or better fish', test: s => s.bestRarity >= 2 },
  { id: 'epic', name: 'Purple Tide', desc: 'Catch an Epic or better fish', test: s => s.bestRarity >= 3 },
  { id: 'legend', name: 'Golden Hour', desc: 'Catch a Legendary fish', test: s => s.bestRarity >= 4 },
  { id: 'rich', name: 'Coin Counter', desc: 'Earn 1,000 coins in total', test: s => s.totalEarned >= 1000 },
  { id: 'perfect', name: 'Perfect Hook', desc: 'Hook 5 fish in the golden instant', test: s => s.perfectHooks >= 5 },
  { id: 'collector', name: 'Field Guide', desc: 'Log 10 different species', test: s => Object.keys(s.collection).length >= 10 },
  { id: 'deep', name: 'Into the Deep', desc: 'Fish the Moonlit Deep', test: s => s.visitedDeep },
  { id: 'hundred', name: 'Century Angler', desc: 'Catch 100 fish in total', test: s => s.totalCaught >= 100 },
  { id: 'combo8', name: 'Unbroken Rhythm', desc: 'Reach a ×8 catch combo', test: s => (s.bestCombo || 0) >= 8 },
  { id: 'treasure', name: 'Driftwood Luck', desc: 'Find 3 treasures or drift bottles', test: s => (s.treasures || 0) >= 3 },
  { id: 'quests', name: 'Guild Favourite', desc: 'Complete 9 harbour commissions', test: s => (s.questsDone || 0) >= 9 },
  { id: 'cup', name: 'Festival Champion', desc: 'Win the Festival Cup tournament', test: s => !!s.cupWon },
  { id: 'sakura', name: 'Petal Season', desc: 'Fish the Sakura River', test: s => !!s.visitedSakura },
  { id: 'starfall', name: 'Comet Chaser', desc: 'Fish the Starfall Lagoon', test: s => !!s.visitedStarfall },
  { id: 'halfguide', name: 'Half the Tide', desc: 'Log 17 different species', test: s => Object.keys(s.collection).length >= 17 },
  { id: 'fullguide', name: 'Complete Tide Atlas', desc: 'Log every one of the 34 species', test: s => Object.keys(s.collection).length >= 34 },
  { id: 'bond', name: 'Starlight Promise', desc: 'Reach affinity Lv.5 with Mimi', test: s => Math.floor(Math.sqrt((s.affinity || 0) / 6)) + 1 >= 5 },
];

export const WEATHERS = [
  { id: 'calm', name: 'Calm', bite: 1, rare: 1 },
  { id: 'breeze', name: 'Sea Breeze', bite: 1.15, rare: 1.1 },
  { id: 'rain', name: 'Soft Rain', bite: 1.35, rare: 1.25 },
  { id: 'golden', name: 'Golden Hour', bite: 1.2, rare: 1.6 },
  { id: 'petal', name: 'Petal Drift 🌸', bite: 1.25, rare: 1.45 },
  { id: 'starfall', name: 'Starfall ✨', bite: 1.1, rare: 2.1 },
];

// Rival anglers for the day-end leaderboard and the Festival Cup.
// Their daily scores are rolled deterministically from the day number.
export const RIVALS = [
  { name: 'Captain Bram', emoji: '🧔', skill: 0.82 },
  { name: 'Sister Wren', emoji: '🕊️', skill: 0.95 },
  { name: 'Old Man Tiko', emoji: '👴', skill: 1.05 },
  { name: 'Princess Lulu', emoji: '👑', skill: 1.18 },
  { name: 'Mimi (guest judge)', emoji: '🐱', skill: 0.6 },
];

// Harbour commission templates; three are pinned to the board each day.
export const QUEST_TEMPLATES = [
  { id: 'catchN', icon: '🎣', text: n => `Catch ${n} fish today`, target: [4, 6, 8], reward: n => 30 + n * 12 },
  { id: 'rareN', icon: '💎', text: n => `Catch ${n} SR-or-better fish`, target: [1, 2, 3], reward: n => 70 + n * 45 },
  { id: 'perfectN', icon: '✨', text: n => `Land ${n} perfect hooks`, target: [2, 3, 4], reward: n => 45 + n * 25 },
  { id: 'coinsN', icon: '🪙', text: n => `Earn ${n} coins from fish`, target: [150, 300, 500], reward: n => Math.round(n * 0.35) },
  { id: 'comboN', icon: '🔥', text: n => `Reach a ×${n} combo`, target: [3, 5, 7], reward: n => 40 + n * 18 },
  { id: 'speciesN', icon: '📖', text: n => `Catch ${n} different species`, target: [3, 4, 5], reward: n => 50 + n * 30 },
];
