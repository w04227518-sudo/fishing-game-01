# Lantern Tide — a fishing day

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/w04227518-sudo/fishing-game-01/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/w04227518-sudo/fishing-game-01/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A complete fishing game in one canvas: charge the cast, watch the bobber,
hook in the golden instant, then reel against a screaming tension line —
hold too long in the red and it snaps. Sell the day's basket, upgrade your
gear, unlock new waters, and fill the catch log, from Silver Sardines at
Dawn Pier to the Lantern Kraken in the Moonlit Deep.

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
  a ranked basket, and an S–D grade.
- Spend coins in the **Harbour Shop** (rod, reel, bait, boat — five tiers
  each) and unlock **Misty Lake**, **Coral Reef** and the **Moonlit Deep**.
- Keys: `1–4` switch spot, `S` shop, `L` catch log, `Esc` menu.

## What's inside

- **18 species** across five gacha-style rarity tiers (**N / R / SR / SSR / UR**,
  with star ratings and rainbow "UR GET!!" reveal演出 for the rarest catches), each with
  its own shape, colours, weight range, fight strength and field-guide blurb —
  including a Gilded Seahorse, an Old Reef Turtle, a Golden Koi and two
  deep-water legends.
- **4 fishing spots** with their own skies, seas and fish: Dawn Pier,
  Misty Lake, Coral Reef, Moonlit Deep (lantern light, stars, lighthouse beam).
- **Weather** that changes the odds: calm, sea breeze, soft rain, golden hour.
- **Gear progression**: wider safe tension, faster reels, luckier bait,
  longer casts — plus spot unlocks priced in coins.
- **Mimi, your chibi cat-ear fishing companion**: she cheers from the bow,
  reacts to bites, rare auras and escapes with dialogue bubbles, and her
  **affinity level** grows with every catch (faster for rare fish).
- **Catch log** (图鉴) with per-species counts and personal bests, **10 achievements**,
  combo counter, perfect-hook bonuses, and a graded day-end ledger.
- Hand-drawn canvas art (gradient skies, glitter paths, gulls, ambient fish,
  thrashing hooked fish, splashes, ripples, confetti) and a fully synthesised
  WebAudio soundscape — casts, plops, bite chimes, reel ticks, strain creaks,
  line snaps and rarity fanfares. Progress saves to `localStorage`.

## Layout

- `game/index.html` + `game/src/` — the playable game (`main.js` simulation
  and rendering, `data.js` fish/spots/gear, `audio.js` synth sound).
- `main.ts` — entry program: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (reeling, title, deep-water
  bite, day-end ledger), reproducible via `shots.json` query presets.
- `vendor/makefun-game.ts` — the kit library, copied unchanged.

## License

MIT — see `LICENSE`.
