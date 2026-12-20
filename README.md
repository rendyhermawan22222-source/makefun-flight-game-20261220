# EMBERLINE AIRLIFT

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200) [![rank](https://make.fun/badge/best-flight-game-20261220-1200/rendyhermawan22222-source/makefun-flight-game-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200) [![reward](https://make.fun/badge/best-flight-game-20261220-1200/rendyhermawan22222-source/makefun-flight-game-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

**18 sorties, 5 weather systems, 24 refits, 28 feats, 9 islands — a wildfire-and-medevac
bush-pilot career over the Cinderfall Archipelago.**

Entry for the make.fun best-flight-game bounty (2026-12-20). Static, offline, no build step:
open `game/index.html` in desktop Chrome and fly. `main.ts` (Node 22+) deterministically
copies `game/` + `screenshots/` to `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json`
via the official `vendor/makefun-game.ts`.

## The job

You fly the Kestrel K-9 "Ember Moth" for the Emberline Airlift Cooperative out of Port Sable.
Eighteen counted sorties — medevac, water-drop, mail, rescue, cargo, survey — each with a named
dispatcher and a named human waiting at the far strip: Dr. Ines Halvorsen's feverish patient at
Fernspire, Bram Okafor's birthday cake at Gullrest, Widow Marta Kline's appendix on the Tooth,
and finally the Ember Isle observatory evacuation as the mountain clears its throat.

Five weather systems patrol the archipelago — the Banshee squall front, katabatic crosswind,
sea fog ("The Blanket"), the Ember Isle ash plume, and a rime-icing layer. Mid-sortie each one
forces a **land-or-divert decision**: press on for full pay and real damage risk, divert for 70%
and the "Wise Divert" feat, or turn back with no pay and no shame. The black-box recorder
timestamps every call.

## Systems, all on screen

- **9 named islands/strips** with a to-scale route map (bearings, distances, strip data, weather glyphs)
- **18 contracts** on the board with briefs, urgency, pay, and the forecast that will test you
- **Forecast panel** in flight: wind, ceiling/visibility, freezing level, next system (with uplink refit)
- **Cockpit view** with six lit gauges + annunciators, and a **chase view** with the Moth in frame,
  target ring and lit runway ahead; HUD altitude/speed/heading/fuel, compass tape, patient stability
- **Per-part damage** — engine, wing, gear, floats, prop — with symptoms and repair costs in the hangar
- **24 refits** in the shop (de-ice boots, stormscope, belly tank, golden propeller…), **28 feats**,
  career ranks from Ramp Rat to Emberline Legend, season log and flight-recorder log
- **Score formula printed on every screen** — no hidden maths
- **Procedural WebAudio**: engine drone tied to throttle, wind, rain, radio blips, warning horn

## Controls

| Key | Action |
|---|---|
| ↑/↓ + ENTER | Choose and fly a contract (or click, double-click to fly) |
| W / S | Throttle up / down |
| ↑ / ↓ | Pitch (rotate at 65 kt) |
| ← / → or A / D | Bank and turn (mouse drag also steers) |
| C | Cockpit / chase view |
| SPACE | Drop water over the ring |
| 1 / 2 / 3 | Press on / divert / turn back at the weather decision |
| S / L / H | Hangar shop / season log / handbook |
| P / M | Pause / mute |

Land under 95 kt with sink under 520 fpm inside the target ring. Water drops want 200–1,600 ft
AGL over the ring. Rescue targets must be spotted (within 3 nm) before you land.

## Layout

- `game/index.html` + `game/src/{data,engine,render,audio,main}.js` — the whole game, vanilla JS + canvas
- `screenshots/` — four real 1280×720 renders (cockpit storm decision, contract board + route map,
  chase ring/runway approach, season log + damage + feats)
- `main.ts` + `vendor/makefun-game.ts` — deterministic dossier builder

MIT licensed. Written fresh for this bounty; no code or text copied from other entries.
