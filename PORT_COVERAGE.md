# Source port coverage — 0.28.1

This release is built from the creator’s supplied **Last Vacancy 0.24.0 / Unreal Engine 5.7.4** handoff. Its purpose is to preserve the authored game while making it launchable in a browser. This document separates direct source reuse, tested behavior ports, and remaining differences; **a literal, complete Unreal/browser 1:1 equivalence is not certified**.

## Loading recovery in 0.28.1

Original weapon and vehicle model downloads are validated before parsing. An incomplete response or transient failure gets one fresh download that bypasses the suspect cached response. Repeated failures identify the asset, and load diagnostics distinguish artwork, native generation and scene construction. The source models and procedural generator are unchanged. A truncated-model reproduction is covered by regression tests; the user's intermittent iPhone failure has not been captured on the physical device. The PC 0.34 content merge remains separate and awaits its editable source.

## VR in 0.28.0

WebXR uses the same seven venue builders, layouts, encounters, economy, quests and profile as screen play. Headset sessions use independent eye projections, tracked controller aiming and a floor-relative player rig. The right hand operates the equipped weapon and the other holds the flashlight. World-space panels present menus, controls, HUD, map and results. Browser-to-Unreal differences documented below also apply to VR. Physical headset comfort, sustained frame rate and memory limits on larger maps require hardware testing.

## What changed in 0.27.0

Crosshair auto-fire is enabled by default for touch, mouse and controller play. The player still aims: the trigger activates only on a visible living hostile in weapon range, using the normal ammunition, reload and firing cadence. Walls, dead enemies and converted allies do not activate it. Manual firing remains available, and Settings contains a persisted Auto-fire switch. Existing browser saves default to enabled unless they explicitly saved it off.

The source and supplied assets are prepared for the GitHub repository, with pull-request tests and a Pages build using the repository subpath. GitHub Pages must be enabled before its deployment can succeed.

## Geometry port introduced in 0.26.0

New runs execute the original procedural layout and geometry C++ in WebAssembly. All seven current venue builders, destination catalogs, interior plans, placement rules and base station models are included. The earlier JavaScript room recipes are retained only to replay saved 0.25 history records. The Motel’s source wall geometry is now rendered and collided against; its room footprints, corridors, furnishing and landmarks are no longer substitutes made by that earlier generator.

The game still uses Three.js for rendering and JavaScript for live movement, combat, UI and saving. It does not run the packaged Windows executable or include the Unreal Engine. The original project and Windows releases are not modified.

## Geometry and seed fidelity

| Area | Current implementation | Qualification |
| --- | --- | --- |
| Motel | Original room and destination builders, full-height interior/exterior walls, passages, entrances, floors, source furnishings, multi-level interiors, signs, landmarks and vehicle art. | Primitive surfaces are tessellated by the browser; materials, lighting and visual effects use browser equivalents. |
| Ferry | Original terminal, waterfront, ferry areas, decks, interiors, platforms, stairs and gates. | Unreal physics and ambient simulation are not included. |
| Mall | Original open-concourse layout, tenant catalog, retail footprints, interiors, terraces, shops, landscaping and initial exterior traffic. | Source traffic is captured at its initial pose; not every native ambient actor is animated. |
| Nature | Original current WildReserve/WildCountry layout, continuous triangulated terrain, creeks, foliage, ground cover, rocks, distant terrain, boundary ridges, trail closures and ziplines. | Full detail can consume substantial phone memory. This is no longer the former clearing-and-trail approximation. |
| Inbetween / Vertigo / Terminal Zero | Original Atlas layouts, room geometry, passages, exteriors, elevation, navigation plans and equipment placement. | Exact Unreal rendering, post processing and physics remain separate. |
| Base stations | Source power breaker, wall rack, Box, Pack, perk cabinets, door frames, shutters, lattice/swing gates, Mall closures and Nature trail gates; source pivots, prices, labels and opening clocks. | Source point lights are drawn through a nearby-light pool; fonts and material graphs differ. |
| Collision | The captured rotated boxes, cylinders, ellipsoids and solid procedural triangles; source gate slabs, pawn-only channels, ramps, stairs and floors. | Browser capsule/triangle queries and navigation are not Chaos or Unreal CharacterMovement. Edge tolerances can differ. |
| Placement | Original required facilities, authored candidate pads, opening transform, room-open flags and public routes. | Placement-query adapters can produce different choices near tight geometry. Generic native approach helpers are not always standable; controls are checked at reachable source-facing positions too. |
| Seed replay | The same browser WASM artifact and explicit map/facility seed pair replay on PC and phone. Normal runs reroll facility placement independently; history saves both seeds. | The same numeric Windows UE seed is not guaranteed identical. Original C++ expressions can evaluate random arguments in different orders across compilers, and the missing engine hash/noise implementations are explicitly adapted. |

`source-provenance.json` under `scripts/native-port/` records the original input hashes and the extracted/adapted outputs. The portable source preserves original RNG call expressions rather than inventing a compiler evaluation order to force host test equality. Host GCC/WASM reference comparisons are exact only for the declared, compiler-stable fields. A captured Windows reference run is needed to establish native seed identity.

### Source map sizes

| Selection | Target spaces | Vertigo | Terminal Zero |
| --- | ---: | --- | --- |
| Compact | 8–12 | 2 floors | 2 stations |
| Standard | 18–25 | 4–5 floors | 3–4 stations |
| Large | 35–50 | 7–10 floors | 5–7 stations |
| Massive | 60–100 | 12–18 floors | 9–12 stations |

These are the source generator’s target ranges, not frame-rate or memory promises. All choices remain available; the browser does not silently remove geometry or replace a selected large map with a smaller one.

## Live gameplay correspondence

| System | Source behavior ported and checked | Remaining boundary |
| --- | --- | --- |
| Player | Source walk/sprint/crouch speeds, acceleration/braking, jump/gravity, eye heights, horizontal FOV interpretation, standing clearance, delayed melee contact and expanded melee trace. | Camera sway, procedural hands, recoil presentation and collision edge handling are browser implementations. |
| Arsenal | All 24 source definitions, authored gun meshes and texture atlases, weapon names, upgrade names, magazine/damage/fire/reload/pellet/burst/aim/penetration data. | Specialist weapon effects and some upgrade interactions still use browser approximations. |
| Optics | Source Iron/Reflex/Holographic/Magnified selection on acquired builds, visible optic parts, aiming rail alignment, 39° magnified horizontal FOV and 96-segment scope mask/reticle. | Canvas antialiasing, browser field-of-view projection and procedural viewmodel animation differ from Unreal rendering. |
| Ammunition | Source initial pistol reserve, acquired weapon reserves, owned-weapon ammo grants, wall-ammo prices, magazine seating at 76% of reload and delayed automatic reload. | Browser input/event scheduling is independent of Unreal. |
| Pack-a-Punch | Three tiers, five evolution choices, source prices, 2.5-second weapon custody, live danger after branch choice, collection and automatic return, reserved weapon slot and source hatch/prize clocks. | Per-weapon wonder/prototype VFX combinations are not all visually or mechanically identical. |
| Mystery Box | Source pool exclusions, venue weapons, 7.5% prototype draw, 1.85-second rolling reveal, 12-second prize window, collection and source lid/prize animation. | Random streams are browser-side; no claim of the same native draw sequence. |
| Waves and bosses | Source wave totals and timing, boss schedules and boss-only rounds, species attack windups, health/damage/ranges and resident population behavior. | Boss visuals/poses, procedural creature animation and some encounter effects remain browser adaptations. |
| Stalker / carrier | Source caps, targeting, phases, recovery and infection-field behavior; variant telegraphs and attack clocks. | Path following uses captured navigation with browser steering and collision. |
| Mutations / drops | Independent mutation entropy, source staged traits, mutation effects, shuffled five-drop bag, kill thresholds and 30-second timed buffs. Nuke removes bosses without kill XP/quest/drop credit. | Rendering and low-level event timing remain independent. |
| Quests | Original seeded quest families, relay progression, source soul/kill counting, map rewards and completion. | Interaction text/HUD use the browser UI. |
| Expedition devices | Source pacts, vaults, laboratory, market, anomaly, traps, phones, washdown, shutters and reality anchor, with costs, timing, regions and reward handling. | Source art is re-created/captured in browser primitives and recorded sounds; not a native actor runtime. |
| Transit | Original moving lift/train/mirror travel timing, boarding, position changes, destination ordering and mirror follower behavior. Damage and firing remain live. | Browser transit colliders/pose sampling differ from Unreal movement components. |
| Nature ziplines | Original sockets, area locks, cable route, travel speed, acceleration/deceleration, trolley and landing. No teleport/fade or granted invulnerability. | Browser route sampling and camera response are separate. |

## Permanent progression remains cosmetic

XP, account level, weapon mastery, skins, rarity, knife silhouette, pattern, wear, equipped finishes and cosmetic cases do not change damage, health, speed, ammunition, reload time or starting equipment. Combat statistics take only current-run equipment, purchased perks and the current pact. Survival begins with the standard pistol, 100 health and 500 points. Practice does not bank XP, mastery, cases or career rewards.

The collection includes nine source case families, six knife silhouettes, item inspection, favorites, equipped finishes, cosmetic scrap recycling and milestone awards. Case debit and item are saved before the reveal, so reopening an interrupted reveal does not reroll it. Rarity odds remain 55%, 25%, 12%, 5.5%, 2% and 0.5%. There are no paid keys, trades, marketplace, authoritative server inventory or cross-device account synchronization.

Profiles use browser local storage with JSON export/import. Windows `.sav` files are separate. Recovery banks the last stored run record; it does not recreate a live world simulation. Export before changing browsers or moving an existing collection between Safari and a Home Screen web app.

## iPhone and browser delivery

The manifest, app icons, standalone launch configuration, safe-area layout and dynamic viewport sizing are included. Safari’s Share → Add to Home Screen installs the icon; the lobby provides the same help. The game uses an online launch and does not register a service worker or promise offline play.

Tap controls fire immediately through pointer events. Non-editable game UI disables selection, drag selection, context menus and iOS long-press callouts. Seed and backup fields remain editable. Pausing, losing focus and backgrounding release touch captures and clear firing/movement state.

Generation, JSON decoding and mesh unpacking run in a disposable worker. Mesh buffers transfer ownership, the worker is terminated after completion, and rendering/collision share the decoded position/index arrays. The transfer codec is lossless; geometry is not reduced to make a selected map fit. Large forests remain a concrete memory risk on older phones, even with these changes. Hardware sustained frame rate, thermals and memory pressure require actual iPhone testing.

## Remaining native features

This release is single player. Native networking, co-op lobbies and replication are not implemented. The headquarters is still a collection/statistics dashboard, not the complete walkable native headquarters. The practice mode uses a native compact venue rather than the separate authored native shooting-range level. Full native UI/controller customization, all ambient actors, every weapon effect combination, Chaos physics, Unreal shaders/post-processing, native animation and exact Windows save interoperability remain outside verified parity.

## Verification and practical limits

Run:

```sh
npm ci
npm test
npm run build
```

Rebuild the committed generator with `npm run build:native` when its portable C++ changes. A normal production build uses the committed artifact.

Regression checks cover all seven generator namespaces, deterministic browser replay, declared source-reference fields, required facilities, standable control positions, source collision and slopes/stairs, delayed gate opening, moving transit, zipline locks and landing, machine custody, quest states, enemy rules, cosmetic save boundaries and multitouch capture. Full NativeWorld integration also checks original visible primitive counts, shared mesh buffers, clear spawns and retained geometry in every venue.

CPU inspection of the captured Motel geometry shows continuous full-height source walls and the authored spawn room. That is not a Safari play recording. The browser used for the 0.26–0.27 interface review had WebGL disabled: the lobby, Home Screen help, editable fields and selection suppression can be reviewed there, but the browser cannot validate 3D gameplay. **Actual iPhone/Safari and GPU-enabled desktop play testing remain outstanding.** Build success and source-capture tests do not establish literal 1:1 equivalence or a guaranteed phone frame rate.

## Main source correspondence

| Native source | Browser implementation |
| --- | --- |
| Layout, destination, interior, Atlas, Mall, Nature and placement C++ | `scripts/native-port/generated/` → `public/assets/native/motel-world.wasm` |
| Native transforms, shapes and procedural mesh capture | `src/native-world.js`, `src/native-collision.js`, `src/native-assets.js` |
| `MotelStation.cpp` | Captured base art, `src/native-station-art.js`, `src/machines.js` |
| Player/weapon/sight/scope source | `src/main.js`, `src/rules.js`, `src/player-native.js`, `src/sights.js` |
| Wave/population/resident/mutation source | `src/enemies.js` |
| Quest and expedition sources | `src/quests.js`, `src/expeditions.js`, `src/native-expedition-art.js` |
| Atlas transit and zip-rider sources | `src/transit.js`, `src/zipline.js` |
| Arsenal, collection metadata and supplied art/audio | `src/data.js`, `src/models.js`, `public/assets/` |
| Attribution and runtime notices | `public/CREDITS.txt`, `public/THIRD_PARTY_NOTICES.txt` |
