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
// change with rarity, combo and time of day.
export const MIMI_LINES = {
  idle: ['The lanterns say today is lucky~', 'Cast far, senpai! Deep water, big fish!', 'I packed extra bait. And snacks. Mostly snacks.', 'Nya~ the tide smells like SSR today!'],
  bite: ['BITE BITE BITE! Now, now, now!', 'It\'s on! Golden instant, go!'],
  rare: ['Waaah, it\'s glowing! Don\'t let go!', 'That aura… that\'s no ordinary fish!'],
  caught: ['We did it! Basket is getting heavy~', 'Hehe, another one for the logbook!'],
  escaped: ['Aw… it got away. Next cast, revenge!', 'The line… my heart… both snapped.'],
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
];

export const SPOTS = [
  { id: 'pier', name: 'Dawn Pier', unlock: 0, desc: 'Gulls, crates and easy water.', sky: ['#ffd9a0', '#ff9e7d', '#7ec8e3'], sea: ['#2e8fb8', '#14557e'], sun: 0.82 },
  { id: 'lake', name: 'Misty Lake', unlock: 120, desc: 'Reeds, pine shade, patient fish.', sky: ['#cfe8d8', '#8fc7b0', '#5d9db8'], sea: ['#2f7d74', '#14453f'], sun: 0.55 },
  { id: 'reef', name: 'Coral Reef', unlock: 450, desc: 'Warm shallows, jewel-bright fish.', sky: ['#aee7ff', '#5ec8e8', '#2f8fd0'], sea: ['#1fb6c9', '#0b5e8c'], sun: 0.3 },
  { id: 'deep', name: 'Moonlit Deep', unlock: 1100, desc: 'Lanterns, legends, thin line.', sky: ['#1b2a52', '#2c3e70', '#101c3a'], sea: ['#14335e', '#081a33'], sun: 0.12 },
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
];

export const WEATHERS = [
  { id: 'calm', name: 'Calm', bite: 1, rare: 1 },
  { id: 'breeze', name: 'Sea Breeze', bite: 1.15, rare: 1.1 },
  { id: 'rain', name: 'Soft Rain', bite: 1.35, rare: 1.25 },
  { id: 'golden', name: 'Golden Hour', bite: 1.2, rare: 1.6 },
];
