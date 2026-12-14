# KAHAYAN FERRY LEDGER: 5 Maps, 6 Crew Classes, 14 River Hazards, 9 Cargo Upgrades, 1 Rising Flood

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Halimcuk/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Halimcuk/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game set at dawn on the Kahayan River in Kalimantan. Swamp
pirates raid the floating market while the flood drowns the dock one row at a
time. Your ferry crew must choose, every round, between fighting the pirates and
carrying the market cargo to the ferry before it sinks.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). It plays fully offline: no network requests, no external assets, all
art drawn on canvas and all sound synthesized with WebAudio.

- **Mouse:** click a blue tile to move, click a red-ringed pirate to attack,
  hover a pirate for the hit/damage preview (cover and fog change the odds),
  click **Ability (Q)** or **END TURN (Space)**.
- **Keyboard:** WASD/arrows move the cursor, Enter confirms, Esc cancels,
  Q uses the class ability, Space ends the turn, M mutes, 1-3 pick an upgrade.

## The systems

- **Grid & turn order:** 12x9 river/dock/market/swamp board; every unit acts in
  initiative order (fastest first), shown in the turn order bar.
- **6 crew classes:** Nakhoda (Rally aura), Pendayung Tombak (Spear Shove),
  Penembak Sumpit (range-4 poison darts), Dukun Sungai (healer), Tukang Mesin
  (builds crate cover), Penjaga Kargo (Shield Wall, carries cargo unslowed) —
  each with its own move, range, HP, damage and ability.
- **4 pirate types with AI:** Perompak Parang, Pemanah Rawa, Pembakar Perahu
  (fire splash) and the Kepala Perompak, who hunts whoever carries cargo.
  Pirates use cover, smash loose cargo, and focus wounded crew.
- **Cover & preview:** crates, dock posts and mangroves cut ranged hit chance
  by 25%; every shot previews hit %, damage and why, and misses are explained
  in the river log.
- **The rising flood:** every two rounds the water rises one level — swamp
  drowns in round 3, docks and market boats in round 5. Orange dashed tiles
  flood next. Cargo left on a drowned tile sinks; lose two loads and the
  ledger is ruined.
- **Cargo rescue:** pick up rattan bales, bajakah roots and rice sacks and
  carry them to the ferry deck. Save 2 of 3 (or all 3 to depart early), or
  defeat every pirate, before the round limit.
- **5 campaign maps:** Pasar Terapung Flamboyan (Palangka Raya), Dermaga
  Kasongan, Muara Rungan, Tumbang Samba and Kuala Kahayan Hilir.
- **14 named river hazards:** Arus Deras, Buaya Muara, Lumpur Hisap, Pusaran
  Air, Kabut Pagi, Akar Bakau, Kayu Hanyut, Lebah Hutan, Pasang Naik, Ombak
  Kapal, Sarang Tawon, Duri Rotan, Minyak Tumpah and Petir Rawa.
- **9 cargo upgrades:** pick 1 of 3 between maps — Ironwood Hull, Long Dayung
  Oars, Ipoh Poison Darts, Bajakah Herbs, Cargo Boots, Crate Plate Armor,
  Brass Ferry Horn, Steel-Tip Tombak and Sandbag Bund (delays the flood).

## Repository layout

- `game/` — the playable game (`index.html` + `src/data.js`, `src/engine.js`,
  `src/render.js`, `src/audio.js`, `src/main.js`)
- `screenshots/` — four real renders of the game (`?shot=cover|play|flood|upgrade`)
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`
- `shots.json` — how each screenshot was taken
- `LICENSE` — MIT

Run the hand-in locally with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entered in make.fun's best turn-based tactics game competition:
https://make.fun/c/best-turn-based-tactics-game-20261213-1600?ref=jcrs26fr
