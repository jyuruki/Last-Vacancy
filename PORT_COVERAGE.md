# Source port coverage — browser 0.29.1 / PC v0.39.0

The current reference is **Last Vacancy PC v0.39.0**, commit `d46861c557ef88723b915b6ad84b325d40f01f7f` in the separate `jyuruki/Last-Vacancy-PC` repository. Browser 0.29.1 continues the PC v39 integration published in browser 0.29.0, adding the authored headquarters/range and further creature behavior. The original browser foundation remains the 0.24.0 / Unreal Engine 5.7.4 source port. The PC repository is unchanged. This document distinguishes original asset reuse, behavior ports and remaining browser differences; **literal Unreal/browser 1:1 equivalence is not certified**.

## Headquarters and creature follow-up — browser 0.29.1

| Area | Implementation | Boundary |
| --- | --- | --- |
| Walkable headquarters and ordinary range | Source Ordnance Gallery, Ballistics Annex and Pursuit Court, with their connected rooms, weapon racks, consoles, range lanes and collision. All 24 weapon stations, three swinging plates and eleven source specimens are present. Five specimens are stationary; six patrol the court and pursue the player within it. | Geometry and collision are adapted to the browser runtime. Lighting, labels, material response and low-level physics differ from Unreal. |
| Collection displays | Three Curator stands combine earned trophy styles with collected weapon/knife finishes. Source career plaques, case stacks, themed panels, clock and prints accompany the displays. The existing dashboard and model-library exhibit remain available. | Profile data stays in browser storage. Surface grain and rendering use browser materials. |
| Original gallery art | Four source FBXs converted to GLB without geometry simplification; the armillary, cup, lantern and service clock retain their material-slot assignments. Both gallery PNG prints retain their original bytes. | The conversion uses the source gallery's linear surface palette; Unreal material graphs are not carried into glTF. |
| Prestige | An explicit action at level 100 advances prestige, subtracts the level-100 XP threshold and retains overflow XP. Inventory, mastery, records, settings and saved layouts carry forward. The Prestige cup is cosmetic. | Browser confirmation/menu and save format; no Windows save interchange. |
| Creature motion and damage regions | Source-specific body and appendage motion, pose reset between frames, legacy resident hit shapes and mutation body bounds independent of cosmetic growths. | Three.js skeleton playback and browser damage queries remain separate implementations. |
| Active boss attacks | Generic stagger blocks a new attack without cancelling an existing cast; weak-point pressure retains its interruption behavior. The Other checks reflection-destination clearance and turns toward its target after moving. | Browser movement and collision tolerances can differ from native behavior. |

Headquarters and range practice protect the player and award no career progression. Boss practice uses the dedicated Proving Hall. Touch and desktop auto-fire acquire visible range plates as well as eligible enemies; VR remains trigger-only, including in the gallery, with its controller-mounted scope. Opening or completing a gallery menu, loadout change or model exhibit does not override a pause caused by lost headset tracking or visibility. Release checks and device observations are recorded separately in [VALIDATION.md](VALIDATION.md).

## PC v39 integration — December 4, 2026

| Area | Delivered and verified | Boundary |
| --- | --- | --- |
| Range model library | All **2,330** original GLBs in all **79** source categories; complete metadata, rotation controls and range exhibits. Each decompressed GLB matches its pinned PC Git blob. | Browser turntable, stand, materials and lighting; not Unreal rendering. |
| Creature art | All **131** original bestiary records match PC bytes, including eight bosses and their clothing/appendages. Another **44** procedural uniform captures are included and separately identified. | Skeleton playback and rendering run in Three.js. |
| Local populations | Each venue has its local ordinary cast; the three Atlas venues no longer draw motel uniforms. Special enemies and mutation variants remain shared. | Browser random streams; Windows encounter-seed equivalence is not certified. |
| Boss combat and practice | Eight solo duel types, two attacks each, source attack clocks, telegraphs, weak points, stun windows and enraged phases. Dedicated Proving Hall, normal/enraged starts, prevented-hit counters, practice-loadout retention and no career rewards. | Browser steering, physics, pose sampling and audiovisual presentation. |
| Terminal Zero | Metro lines, transfers, street districts, shop routes, scheduled passenger trains, line chimes, eight connected coaches, boarding, on-train movement and alighting. | New layout version 5 consumes the pinned PC v39 C++ station/city capture. JavaScript derives navigation and service metadata; old saved layouts retain their original generators. Independent Windows seed/render equivalence remains unverified; see METRO_PARITY.md. |
| Other map additions | Inbetween folding arches and destination crests, Vertigo glass lift, open Timberline routes and crossings, and location-specific library furnishings. | Placement is adapted around the retained captured map geometry and navigation. |
| v39 survival roles | Twelve Wonder relics plus furnishings drawn from the source survival-role catalog; seven compact captures resolve **939** placement requests with no absent model matches. | A sampled set of seeds does not establish every possible placement; nearby models stream within browser memory budgets. |
| Relics | Complete twelve-item shuffled deck, sixth-kill first drop, later 32-kill/boss drops, separate 30-second ground/buff clocks, pickup checks and source effects/target exclusions. | Browser effects and simulation scheduling. |
| Options and progression | Standard/procedural runs, wave drafts, all six wave buffs, source Reserves ammunition grants, chase-speed physics, explicit active/spare optic preferences and per-venue bests. | Browser profile format and screen/headset menus. |
| Layout replay | Named layouts retain map size, generator version and facility seed, including seed zero. Existing versions 1–3 still launch; new layouts use version 4. | Browser save/replay compatibility, not Windows `.sav` interchange. |

### Preserved phone and VR behavior

The iPhone manifest/Home Screen support, safe areas, touch joystick and aim controls, suppressed long-press selection, contextual action button and screen auto-fire remain present. VR keeps tracked controllers and equipment, trigger-only firing, the controller-mounted magnified scope, headset menus/HUD, snap turning, room-scale collision and startup compatibility fallbacks. Finishing a library exhibit cannot override a pause caused by lost headset tracking or visibility. Existing browser profiles retain their saved auto-fire preference.

The final integration also verifies train construction without `Array.prototype.at`, capsule clearance through stacked Terminal Zero shop stairs, charge damage along the boss's actual traveled path, low-wave jumping from nearby stair treads and the Fallen's source-scale fallback in cramped passages.

### Asset delivery and reproducibility

The model library uses **162** indexed gzip packages totaling **88,194,225 bytes**, with a **190,883-byte** catalog. It loads models on demand rather than loading all 488 MB of original GLBs at startup. HTTP Range responses and servers returning a whole package are both supported. The complete original model inventory is retained; there are no substituted or removed library entries.

`scripts/library-source-provenance.json` pins the original catalog and every GLB; `scripts/pack-library.py` verifies those identities before publishing a complete index. `scripts/bestiary-provenance.json` and `scripts/verify-bestiary.mjs` distinguish exact original records from captured uniforms and check the full creature inventory. Both integrity checks run in `npm test`.

Gallery art comes from the same pinned source's `work/MotelNight/ArtSource/Gallery`. `scripts/export-gallery.py` verifies the original FBX/PNG Git blob identities, combines source meshes as the PC import does and exports four uncompressed GLBs in metres. `public/assets/gallery/source.json` records original identities, output SHA-256 hashes and model bounds. The two PNGs are copied unchanged. At runtime, the gallery adapter reconciles glTF's axis convention with the native-world coordinate mapping before applying the source placement and display size. These four gallery meshes are separate from the unchanged 2,330-model library.

## Historical browser foundation

The sections below describe the retained 0.24.0 source foundation and prior browser releases. The v39 table above supersedes their older pending-PC-content statements.


## Loading recovery in 0.28.1

Original weapon and vehicle model downloads are validated before parsing. An incomplete response or transient failure gets one fresh download that bypasses the suspect cached response. Repeated failures identify the asset, and load diagnostics distinguish artwork, native generation and scene construction. The source models and procedural generator are unchanged. A truncated-model reproduction is covered by regression tests; the user's intermittent iPhone failure has not been captured on the physical device. The later PC content is now covered by the v39 integration above.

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

Prestige is optional and explicit. Once level 100 is reached, the Career screen asks for confirmation before advancing it. The source XP threshold is deducted while overflow XP and all other progression are retained; prestige itself adds no cases, items, achievements or combat bonuses. Its gallery trophy unlock and the selected stand finishes are stored with the browser profile and included in backup/import.

The collection includes nine source case families, six knife silhouettes, item inspection, favorites, equipped finishes, cosmetic scrap recycling and milestone awards. Case debit and item are saved before the reveal, so reopening an interrupted reveal does not reroll it. Rarity odds remain 55%, 25%, 12%, 5.5%, 2% and 0.5%. There are no paid keys, trades, marketplace, authoritative server inventory or cross-device account synchronization.

Profiles use browser local storage with JSON export/import. Windows `.sav` files are separate. Recovery banks the last stored run record; it does not recreate a live world simulation. Export before changing browsers or moving an existing collection between Safari and a Home Screen web app.

## iPhone and browser delivery

The manifest, app icons, standalone launch configuration, safe-area layout and dynamic viewport sizing are included. Safari’s Share → Add to Home Screen installs the icon; the lobby provides the same help. The game uses an online launch and does not register a service worker or promise offline play.

Tap controls fire immediately through pointer events. Non-editable game UI disables selection, drag selection, context menus and iOS long-press callouts. Seed and backup fields remain editable. Pausing, losing focus and backgrounding release touch captures and clear firing/movement state.

Generation, JSON decoding and mesh unpacking run in a disposable worker. Mesh buffers transfer ownership, the worker is terminated after completion, and rendering/collision share the decoded position/index arrays. The transfer codec is lossless; geometry is not reduced to make a selected map fit. Large forests remain a concrete memory risk on older phones, even with these changes. Hardware sustained frame rate, thermals and memory pressure require actual iPhone testing.

## Remaining native features

This release is single player. Native networking, co-op lobbies and replication are not implemented. Headquarters and the ordinary range now use the authored three-room gallery adaptation, while the collection dashboard remains available; boss practice uses the dedicated Proving Hall. Full native UI/controller customization, all ambient actors, every weapon effect combination, Chaos physics, Unreal shaders/post-processing, exact native animation playback and Windows save interoperability remain outside verified parity. Physical iPhone/Safari and Quest 3 performance, memory use and comfort require device testing; the source layouts and asset counts do not establish those limits.

## Verification and practical limits

Run:

```sh
npm ci
npm test
npm run build
```

Rebuild the committed generator with `npm run build:native` when its portable C++ changes. A normal production build uses the committed artifact.

Regression checks cover all seven generator namespaces, deterministic browser replay, declared source-reference fields, required facilities, standable control positions, source collision and slopes/stairs, delayed gate opening, moving transit, zipline locks and landing, machine custody, quest states, enemy rules, cosmetic save boundaries and multitouch capture. Full NativeWorld integration also checks original visible primitive counts, shared mesh buffers, clear spawns and retained geometry in every venue.

CPU inspection of the captured Motel geometry shows continuous full-height source walls and the authored spawn room. The historical 0.26–0.27 interface review used a browser with WebGL disabled. The 0.29.1 follow-up also has desktop smoke checks with software WebGL for the seven compact venues, the gallery and Conductor practice; their results are recorded in [VALIDATION.md](VALIDATION.md). **Physical iPhone/Safari and Quest 3 performance testing remains outstanding.** Software rendering, build success and source-capture checks do not establish literal 1:1 equivalence, headset comfort or a guaranteed device frame rate.

## Main source correspondence

| Native source | Browser implementation |
| --- | --- |
| Layout, destination, interior, Atlas, Mall, Nature and placement C++ | `scripts/native-port/generated/` → `public/assets/native/motel-world.wasm` |
| Native transforms, shapes and procedural mesh capture | `src/native-world.js`, `src/native-collision.js`, `src/native-assets.js` |
| `MotelStation.cpp` | Captured base art, `src/native-station-art.js`, `src/machines.js` |
| Player/weapon/sight/scope source | `src/main.js`, `src/rules.js`, `src/player-native.js`, `src/sights.js` |
| Wave/population/resident/mutation source | `src/enemies.js` |
| `MotelGallery.cpp`, `MotelGalleryTargets.cpp`, gallery controls and PC gallery art | `src/gallery-world.js`, `src/gallery-assets.js`, `src/gallery-menu.js`, `src/gallery-state.js`, `src/main.js`, `public/assets/gallery/` |
| Career prestige and gallery display state | `src/profile.js`, `src/gallery-state.js`, `src/ui.js` |
| Quest and expedition sources | `src/quests.js`, `src/expeditions.js`, `src/native-expedition-art.js` |
| Atlas transit and zip-rider sources | `src/transit.js`, `src/zipline.js` |
| Arsenal, collection metadata and supplied art/audio | `src/data.js`, `src/models.js`, `public/assets/` |
| Attribution and runtime notices | `public/CREDITS.txt`, `public/THIRD_PARTY_NOTICES.txt` |
