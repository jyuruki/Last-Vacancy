# Last Vacancy — PC v0.39 / mobile & VR parity audit

Audit date: 2026-12-09. Reference PC commit: `jyuruki/Last-Vacancy-PC@d46861c557ef88723b915b6ad84b325d40f01f7f`. Target: `jyuruki/Last-Vacancy` browser/mobile/WebXR. **The PC repository was not edited.**

## Verdict and evidence boundary

**Not fully 1:1.** The browser version runs source procedural geometry captures but uses Three.js and JavaScript for enemy spawning, live combat, navigation, encounters, animation, UI, profiles and transport. Earlier native builders cover six venues; Terminal Zero new-run world version 5 has a dedicated original-v39 metro/city WASM capture. Some scenery was manually adapted. A complete game-engine-level equivalence claim would require comparing actual Windows Unreal traces to browser traces for the same input, seed and configuration; this audit cannot supply that Windows execution.

Do not conflate a passing browser test suite with matching a Windows game. Likewise, the browser's source generators and exact GLB/PNG inventories are significant verified reuse, but not proof that all dynamically spawned actors, collision responses, materials, network features or event sequencing match.

## Source comparison matrix

| Subsystem | PC source | Browser module / state | Audit finding |
| --- | --- | --- | --- |
| All venue layouts, passages, terrain | `MotelLayout`, `MotelDestination`, `MotelFerryLayout`, `MotelMallLayout`, `MotelNatureLayout`, `MotelAtlasLayout` | `motel-world.wasm`, `native-world.js` | Native geometry reused; some post-capture scenery/furnishing adaptations. PC-v39 same-seed equivalence unverified. |
| Terminal Zero v39 station/city/rails | `MotelMetro*`, `MotelCity*`, `MotelRail*` | `terminal-zero-v39.wasm`, `metro-native.js`, `native-city-art.js` | Dedicated v39 source capture; city detail is streamed and browser render/collision adapters remain distinct. Saved layouts 1–4 intentionally retain prior generators. |
| Room-opening facilities and placement | `MotelFacilities`, `MotelStation`, `MotelRoom`, native layout placement | `native-world.js`, `machines.js` | Source transforms/fees are represented. Collision/approach and facility-choice parity requires Windows traces. |
| Player spawn & zombie entrance selection | `MotelGameMode::SpawnEnemy`, `NearbyEntrances`, `CitySpawn` | `native-world.js::_refreshSpawns`, `enemies.js::_spawnPoint` | **Confirmed mismatch fixed in this PR:** native captures' authored entrance exits were being supplemented by invented room-edge positions. The director now uses authored native entrances and native collision-filtered city probes. Legacy non-native maps keep fallback. Terminal Zero surface/shop areas now use collision-checked probes within the PC city's authored distance bands (17.5–37 m street, 6.4–37 m upstairs); those probes are a browser approximation of the PC's BFS city field. Busy entrance retry now 0.25 s, matching PC source. |
| Spawning presentation | `BeginEntry` and authored hidden/threshold/exit | Browser wake/emergence effects | **Unresolved:** browser selects the source exit position, not the full PC hidden-to-threshold breach animation. City probes use PC distances/geometry but not the complete PC BFS spawn field. Browser visible-spawn warnings remain an anti-stall fallback; not source-equivalent. |
| Wave counts, cap, health, gait, interval | `MotelWaves.h` | `enemies.js` | Compared source formulas: solo wave budget, active cap, health, four gaits and interval correspond. Multiplayer scaling is intentionally absent. |
| Special zombie cap and mutation strains | `MotelPopulation.cpp` | `enemies.js` | One-stalker/two-carrier caps and wave gates correspond. **Confirmed mismatch fixed:** C++ reconstructs its seeded mutation pool for each strain stage; browser previously used a single shuffled deck. Source-stage selection is now restored within the portable PRNG approximation. |
| Encounter director | `MotelEncounter.cpp`, `MotelGameMode.cpp` | `enemies.js` | Pressure, wave-phase recovery, pacing constants and boss cycle follow source formulas. Browser collision/navigation, random-stream implementation and entry scheduling remain independent. |
| Ordinary resident artwork | `MotelResidents.cpp`, `MotelPopulation.cpp` | `resident-roster.js`, `bestiary.js` | Seven local venue casts and 38% library-body mix on legacy locales are represented. Exact native draw order not certified. |
| Bosses and combat | `MotelDuel*`, `MotelEncounter.cpp`, `MotelZombie*`, `MotelArsenal*` | `boss-duels.js`, `duel-director.js`, `enemies.js`, `rules.js` | Eight bosses and 24 weapons are represented. Several specialist effects, movement, poses, hit detection and Unreal physics are browser-specific; no complete Windows event trace. |
| Powers, relics, quests | `MotelPowerup*`, `MotelRelic*`, `MotelExpedition*` | `powerup-art.js`, `relics.js`, `quests.js`, `expeditions.js` | Core rules and original catalog ported. Random draws, live event ordering, VFX and all interactions require cross-runtime traces. |
| Travel and dynamic actors | `MotelAtlasTransit`, `MotelLocalTrain`, `MotelVertigoLift`, `MotelZipRider` | `metro-service.js`, `transit.js`, `panorama-lift.js`, `zipline.js` | Geometric reference retained, browser timing/physics and dynamic actor lifecycles distinct. |
| Models, UI, profiles, multiplayer | native library, gallery, career & network sources | `model-library.js`, `gallery-world.js`, `profile.js`, mobile & WebXR UI | Full source model library available and asset hashes checked. Materials, HUD, Windows save interchange and native co-op are not 1:1. |

## Changes in this audit

1. Stop constructing synthetic perimeter zombie spawn pads for `NativeWorld` captures. Native candidates come from `NativeWorld._refreshSpawns`, which already validates authored entrance exits against open rooms, ground and collision. Older `World` replay fallback is preserved.
2. Use the native director's 250-millisecond failed/busy-spawn retry rather than the earlier 320-millisecond timer.
3. Replace two per-spawn full-array allocations in the special-zombie cap check with one loop.
4. Reproduce `MotelPopulation.cpp::StrainIndex(Seed,Stage)`'s **fresh seeded stream per stage** instead of treating all stages as a single shuffle. The browser's UE random/hash approximation is retained; this does not certify MSVC-level identity.
5. Add native city collision-checked spawn probes for street and upstairs shop areas, without arbitrary city room-edge spawns.\n6. Add source-specific regression tests for mutation-stage sequences, native-only candidate selection, city distances and legacy spawn behavior.

## Verification

Use `npm test` and `npm run build -- --base /Last-Vacancy/`. GitHub Actions CI verifies the PR before merge; GitHub Pages deployment after merge must succeed before publication is claimed.

Additional qualification needed for literal PC parity: a Windows Unreal reference harness emitting same-seed room/door/entrance/spawn/actor/combat traces, numerical comparison to browser across four sizes and seven venues, longer-run simulated encounters, rendered screenshots, and physical iPhone/Quest 3 tests for sustained frame rate/memory/control reliability. Large-map memory and WebXR remain hardware-specific risks.

**Preserved by scope:** desktop-browser and phone screen auto-fire, VR trigger-only firing, iPhone no-long-press controls and Home Screen PWA, the separate browser save format, old layout replays, other venue generators, gallery, range, profiles, train riding, and the PC repository's read-only reference.
