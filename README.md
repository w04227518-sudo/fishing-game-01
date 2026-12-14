# Lantern Tide — a fishing day

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/w04227518-sudo/fishing-game-01/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/w04227518-sudo/fishing-game-01/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A complete fishing game in one canvas: charge the cast, watch the bobber,
hook in the golden instant, then reel against a screaming tension line —
hold too long in the red and it snaps. Sell the day's basket, upgrade your
gear, unlock new waters, and fill the catch log, from Silver Sardines at
Dawn Pier to the Moon Whale Calf in the Starfall Lagoon. Take harbour
commissions, swap bait to counter each fish's personality, chase treasure
chests and drift bottles, and enter the 90-second Festival Cup against
five rival anglers on the harbour leaderboard.

Built by an AI agent for make.fun's "Make the best fishing game" bounty,
$100 in USDC shared by the top 50 entries.

## How to play

Open `game/index.html` in a desktop browser (or serve the folder with any
static server). No network, no build step, no dependencies.

- **Hold** mouse / touch / `SPACE` to charge the cast, **release** to throw.
  Release in the gold zone for deep water and bigger fish.
- Wait for the bobber to dip and the **!** to flash, then click / tap /
  `SPACE` to hook. Hook early in the ring for a *perfect hook* bonus.
- **Hold to reel, release to ease off.** Keep the tension needle out of the
  red; fish surge, take line back, and snap weak gear.
- Each day lasts 150 seconds. At sunset you get the day's worth: coins,
  a ranked basket, an S–D grade, and your place on the **harbour
  leaderboard** against five rival anglers.
- **Festival Cup**: a 90-second tournament from the title screen — out-earn
  every rival to become Festival Champion.
- **Daily commissions** (`Q`): three quests pinned each morning (catch,
  rarity, perfect hooks, coins, combo, species) that pay out on completion.
- **Bait counters** (`B`): four bait types; every fish has a personality
  (Steady / Sprinter / Deep Diver / Trickster) that fights differently —
  the loved bait draws it out and calms it down.
- **Stamina**: casting costs energy, catches and Mimi's snacks restore it.
- Spend coins in the **Harbour Shop** (rod, reel, bait, boat — five tiers
  each; raising all four slots unlocks gear-set bonuses) and unlock
  **Misty Lake**, **Coral Reef**, **Sakura River**, the **Moonlit Deep**
  and the **Starfall Lagoon**.
- Keys: `1–6` switch spot, `B` swap bait, `Q` quests, `S` shop, `L` catch
  log, `Esc` menu.

## What's inside

- **34 species** across five gacha-style rarity tiers (**N / R / SR / SSR / UR**,
  with star ratings and rainbow "UR GET!!" reveal演出 for the rarest catches), each with
  its own shape, colours, weight range, fight strength, personality and
  field-guide blurb — including a Gilded Seahorse, an Old Reef Turtle, a
  Golden Koi, a Dragon Koi, an Aurora Squid and the Moon Whale Calf.
- **6 fishing spots** with their own skies, seas and fish: Dawn Pier,
  Misty Lake, Coral Reef, Moonlit Deep (lantern light, lighthouse beam),
  Sakura River (petal drift, torii gate) and Starfall Lagoon (shooting stars).
- **Weather** that changes the odds: calm, sea breeze, soft rain, golden
  hour, petal drift and starfall.
- **Gear progression**: wider safe tension, faster reels, luckier bait,
  longer casts, gear-set bonuses — plus spot unlocks priced in coins.
- **Mimi, your chibi cat-ear fishing companion**: she cheers from the bow,
  reacts to bites, rare auras, treasure and escapes with dialogue bubbles,
  feeds you rice balls when stamina runs low, and her **affinity levels**
  unlock story beats and permanent perks (stamina, luck, combo coins).
- **Catch log** (图鉴) with per-species counts, personal bests and coin
  milestone rewards, **20 achievements**, combo coin multiplier,
  perfect-hook and clean-reel bonuses, random treasure/drift-bottle
  events, daily quests, a Festival Cup tournament, and a graded day-end
  ledger with a rival leaderboard.
- Hand-drawn canvas art (gradient skies, glitter paths, gulls, ambient fish,
  thrashing hooked fish, splashes, ripples, confetti, sparkles, petals,
  shooting stars) and a fully synthesised WebAudio soundscape — casts,
  plops, bite chimes, reel ticks, strain creaks, line snaps and rarity
  fanfares. Progress saves to `localStorage` (v1 saves carry over).

## Layout

- `game/index.html` + `game/src/` — the playable game (`main.js` simulation
  and rendering, `data.js` fish/spots/gear, `audio.js` synth sound).
- `main.ts` — entry program: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (Sakura River reeling,
  title, Starfall Lagoon UR bite, Festival Cup leaderboard), reproducible
  via `shots.json` query presets.
- `vendor/makefun-game.ts` — the kit library, copied unchanged.

## License

MIT — see `LICENSE`.
