# Last Vacancy — Browser Port

A single-player browser adaptation of the creator’s **Last Vacancy PC v0.39.0**, with its own **0.30.1** release number. Last Vacancy is a procedurally generated zombie survival game. The browser game uses Three.js, Vite, the original procedural map builders compiled to WebAssembly, and browser ports of the later PC gameplay and map additions. Playing does not require Unreal or a Windows streaming host.

The reference is [`jyuruki/Last-Vacancy-PC@d46861c`](https://github.com/jyuruki/Last-Vacancy-PC/tree/d46861c557ef88723b915b6ad84b325d40f01f7f). This repository remains the separate phone, desktop-browser and WebXR edition. Its touch controls, screen auto-fire, trigger-only VR firing, headset interfaces, iPhone Home Screen support and existing browser saves are retained.

This repository contains the editable browser source and runtime assets. See [PORT_COVERAGE.md](PORT_COVERAGE.md) for the boundaries of the port and [public/CREDITS.txt](public/CREDITS.txt) for asset attribution.

## PC v39 spawn/encounter audit — browser 0.30.1

The latest follow-up removes invented room-edge zombie spawn points from native map captures, aligns busy-spawn retries to 0.25 seconds and corrects seeded mutation-stage selection. Terminal Zero street and shop encounters use native collision-checked city candidate probes at the PC navigation field's spawn-distance bands, rather than arbitrarily selected room corners. **These are browser approximations of the original city's BFS field, not a full Unreal CitySpawn implementation.** The release also reduces per-spawn allocations. See [PARITY_AUDIT_2026-12-09.md](PARITY_AUDIT_2026-12-09.md) for the source comparison and open parity gaps.

## Play

**[Open Last Vacancy on GitHub Pages](https://jyuruki.github.io/Last-Vacancy/)** on a phone, computer, or WebXR headset. The workflow’s `github-pages` environment reports the deployed version from this repository.

Choose a location, map size and seed, then select **Check in**. Touch controls appear on touch devices. Landscape orientation gives the view and controls more room. The first interaction enables browser audio.

**On phone and desktop, point the crosshair at a zombie to fire automatically.** Auto-fire uses the equipped weapon’s ordinary ammunition, firing rate and reload behavior. It requires a living target within range and a clear shot; a zombie behind a wall does not trigger it. In the shooting range, it also acquires the three moving target plates when they are visible. Manual firing remains available, and **Settings → Auto-fire** can turn automatic shooting off. Auto-fire stops when the game is paused or backgrounded.

### VR headset

Open the game directly in a WebXR headset browser over HTTPS. Choose **Enter VR** in the lobby, then point at **Check in** and squeeze a trigger. You can also choose a venue, size and seed, visit your collection, walk through Headquarters or open the shooting range from inside the headset. **Play in VR** on a screen without immersive support opens connection instructions.

| Quest-style controller | Action |
| --- | --- |
| Left stick / click | Move relative to your head / toggle sprint |
| Right stick left or right / click | Snap-turn 30° / toggle crouch |
| Right trigger / grip | Fire / knife |
| Left trigger / grip | Aim / swap weapons |
| A / B | Use the indicated door or machine / reload |
| X / Y | Jump / pause |
| In menus | Point and pull either trigger to select. Move a stick up or down to turn a page. B goes back. Y or a stick click brings the panel back in front of you. |

Start with **Auto** in **Settings → Graphics quality**. Try **Low** if movement stutters or **High** for sharper detail. Leave VR and enter again to apply a new resolution. On supported headsets, Auto adjusts peripheral detail during play.

The right controller aims the weapon independently of your head. In VR, squeeze the trigger to fire. Hold it for automatic weapons. The screen auto-fire preference is saved for when you leave VR. The other controller aims the flashlight. Bring a magnified optic to your eye to use its lens. The pause menu includes the map and a way to leave VR. If tracking is interrupted during play, the run pauses. Desktop and phone controls are also available from the same URL.

### iPhone Home Screen

1. Open the game URL in **Safari**.
2. Open **Share**, then choose **Add to Home Screen**.
3. Keep **Open as Web App** enabled if shown, then tap **Add**.
4. Launch the Last Vacancy icon and turn the phone sideways.

The app includes a manifest, icons, standalone display and safe-area sizing. The lobby’s **Add to Home Screen** button also explains these steps. Buttons respond to a tap; text selection and long-press callouts are suppressed on the game surface while seed and backup inputs remain editable. Touch captures reset on pause and background changes.

A connection is needed to open the game and load its art and sound. **Offline play is not provided.** Your collection is stored in the current browser. Use **Settings → Export backup** before changing browsers, moving to another hosting URL or clearing site data; import the JSON backup in the destination browser. The browser version does not import the original Windows `.sav` format.

### Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move / look | WASD / mouse | Left stick / drag the right side |
| Auto-fire | Keep the crosshair on a visible zombie or range plate | Keep the crosshair on a visible zombie or range plate |
| Manual fire / aim | Left / right mouse button | Tap the look area with auto-fire off / AIM toggle |
| Sprint | Shift | SPRINT toggle; full forward stick also sprints |
| Crouch / jump | Left Ctrl / Space | JUMP; crouch is keyboard-only |
| Interact / reload | E / R | Bottom-center action when looking at a nearby object / RELOAD |
| Switch weapon | Q, mouse wheel, 1 or 2 | SWAP |
| Knife / inspect | 3 / I | KNIFE; cosmetic inspection through collection menus |
| Map / pause | M or Tab / Esc | On-screen map / pause buttons |
| Fullscreen | F | Browser/device support varies |

Standard gamepads use the sticks for movement/look, triggers for aim/fire, A for jump, X for reload, Y for interact, LB for weapon switch, RB for knife, left-stick click for sprint and Start for pause.

## Included

- Seven locations: The Inbetween, Vertigo, Terminal Zero, Sundown Motor Lodge, Blackwater Ferry, Palm Court Galleria and Timberline Reserve.
- Four map sizes, replayable map seeds, independently rerolled facility placement, purchasable rooms, power, perks, wall buys, the Mystery Box and Pack-a-Punch.
- All 24 original weapon definitions and converted weapon models, weapon evolution branches, quests, in-run pacts, pickups, normal and special zombies, mutations and boss encounters.
- Original map builders for walls, floors, interiors, scenery and navigation, with browser collision adapters. Motel walls are included in the captured geometry used for both drawing and collision.
- Cosmetic progression, mastery, cases, inventory, item inspection, favorites, equipment, scrap recycling, career history and save backup/import.
- Walkable Headquarters and a firing range that awards no progression, the collection dashboard, keyboard/mouse controls, touch controls and standard gamepad input.

### Terminal Zero generation in browser 0.30.0

New Terminal Zero runs use the original PC v39 C++ station and city generator, compiled into a separate portable WebAssembly module. The captured rooms, passages, platforms, themed halls, markets, street exits, shop interiors, stairs, lighting and exact library-model placements supply the browser world. Scheduled trains use the captured track coordinates and viaduct metadata.

The surrounding city retains permanent collision and its distant skyline. Nearby city blocks load their original middle or full detail as you approach, including the source shop signs, menus, posters, furnishings and upper floors. Leaving a district releases its detailed geometry and unused model instances. This avoids loading every shop interior at startup.

New runs record layout version **5**. Previously saved layouts retain versions **1–4** and their recorded generator and facility seed. Other venues, touch controls, WebXR controls, progression and Headquarters continue to use their existing paths. Source pins, capture details and the remaining rendering/device boundaries are documented in [METRO_PARITY.md](METRO_PARITY.md).

### Headquarters and practice in browser 0.29.1

From **Headquarters**, choose **Walk through Headquarters** to enter the authored Ordnance Gallery. **Visit the shooting range** opens the same connected practice space from its range entrance. The existing dashboard remains available for quick collection and career management on a phone.

- **Three connected rooms:** the Ordnance Gallery, Ballistics Annex and Pursuit Court retain the PC layout, 24 weapon stations, three swinging target plates, five stationary specimens and six specimens that patrol the court. Practice protects the player and earns no XP, mastery, cases or career rewards. Boss practice remains available in the separate Proving Hall.
- **Personal displays:** the Curator selects Amber, Cool or Red lighting and configures three stands with earned trophies and collected weapon or knife finishes. The gallery includes the source armillary, cup, lantern and service clock, both original framed prints, case storage and career plaques. The complete 2,330-model library added in 0.29.0 remains available for browsing and temporary exhibits.
- **Explicit prestige:** at level 100, **Career → Begin a prestige** offers a confirmation before advancing prestige. It subtracts the level-100 XP requirement, retains overflow XP and carries forward the collection, mastery, records, saved layouts and settings. Prestige unlocks the cosmetic cup and grants no combat advantage.
- **Creature and boss refinements:** creature poses and appendages follow their source motion rules; resident clothing and mutation growths retain the appropriate body hit regions. Generic stagger no longer cancels an attack already being cast, and the Other checks that its reflection destination is clear before moving there.

Touch auto-fire also works on the gallery plates. VR continues to use the right trigger for firing and the controller-mounted magnified scope. Gallery menus, loadout changes and model displays preserve pause and headset-interruption handling. See [PORT_COVERAGE.md](PORT_COVERAGE.md) for source correspondence and [VALIDATION.md](VALIDATION.md) for recorded checks and hardware limits.

### PC v39 additions in browser 0.29.0

- **Complete model library:** all **2,330 original GLB models in 79 collections**, with rotation controls and a temporary exhibit stand in the firing range. Packages load on demand; the full collection is not downloaded when a run starts.
- **Articulated enemies and eight boss duels:** original boss bodies, clothing and appendages, signature attacks, attack cues, weak points and enraged phases. The Proving Hall lets you practice every boss from full or half health, counts prevented hits/damage and preserves your practice loadout.
- **Terminal Zero metro:** named lines, shared stations, street districts, scheduled passenger trains, recorded departure chimes, eight connected coaches, boarding and walking between coaches while moving.
- **Map additions:** folding arches in The Inbetween, the glass lift in Vertigo, open Timberline exploration and crossings, expanded furnishing and scenery roles, and local ordinary-zombie casts for all seven venues.
- **Twelve survival relics:** the complete shuffled deck, kill/boss drops, collectible displays and timed effects. Permanent profile progression stays cosmetic.
- **Run options and records:** named saved layouts, standard/procedural routes, optional wave-buff drafts, chase-speed controls, optic preferences and per-venue best rounds. Earlier browser layout versions replay with their recorded generator and facility seed.

Model-library and creature provenance is recorded under `scripts/` and checked by the regression suite. See [PORT_HANDOFF.md](PORT_HANDOFF.md) for the continuation checkpoint and [VALIDATION.md](VALIDATION.md) for the release evidence.

Permanent progression is cosmetic. Account XP, mastery, inventory rarity, finish, pattern, wear and knife shape do not improve combat statistics. Each survival run begins with the same equipment and buys its own perks and upgrades. Cases are earned through play; there are no paid cases or keys.

## Current parity and testing limits

The original C++ map builders run in WebAssembly. New Terminal Zero layouts use the pinned PC v39 station and city sources; older saved layouts keep their earlier generator. JavaScript adapts navigation and scheduled trains to the captured geometry and supplies browser rendering, movement, combat, menus and saving. Other later venue scenery remains adapted in JavaScript. **Complete Unreal/browser 1:1 equivalence is not certified.** Browser materials, lighting, effects, collision tolerances and some ambient animation differ. Matching the same numeric seed against the Windows executable is not yet certified. The detailed feature matrix and adaptation notes are in [PORT_COVERAGE.md](PORT_COVERAGE.md).

Physical iPhone/Safari and Quest 3 testing remains outstanding for this follow-up. A desktop viewport set to phone dimensions does not establish real-device performance, multitouch behavior, headset comfort or memory limits. Start with **Compact** and **Auto** graphics on a phone. Dense Nature maps retain their source geometry and can require substantially more memory than indoor locations; larger Nature sizes have not been qualified for iPhone. Terminal Zero also preserves its source geometry: its largest city is substantially more demanding than Compact, even with nearby detail streaming.

Automated tests exercise the browser rules, original generator fixtures, collision, world geometry, enemies, input and cosmetic saves. Desktop smoke checks with software WebGL also exercise the seven compact venues, the gallery and Conductor practice. These checks do not run the original Unreal executable or establish sustained phone or headset performance. Headless integration checks execute the actual mode-start code, native generators, collision and actor setup; current results and device-testing limits are recorded in [VALIDATION.md](VALIDATION.md).

## Develop and build

Use **Node.js 22** and npm. Dependencies are pinned in `package-lock.json`.

```sh
npm ci
npm run dev
```

Vite prints the development URL. A phone on the same network can use the machine’s reachable address and that port if its firewall permits access. The development machine must remain running.

```sh
npm test
npm run build
```

Production files go to `dist/`. Serve that directory over HTTP or HTTPS; opening `index.html` with a `file:` URL is unsupported. The default build uses relative asset URLs. To build explicitly for this repository’s Pages path:

```sh
npm run build -- --base /Last-Vacancy/
```

### GitHub Pages deployment

The [Pages workflow](.github/workflows/pages.yml) installs pinned dependencies, runs the regression suite, builds with the hosting base path, uploads `dist/` and deploys it. It runs on a push to `main` or a manual workflow dispatch. The [pull-request workflow](.github/workflows/ci.yml) runs tests and a subpath build before merge, without deployment permissions.

1. In **[Settings → Pages](https://github.com/jyuruki/Last-Vacancy/settings/pages)**, set the publishing source to **GitHub Actions**.
2. Merge or push the source to `main`, or run **Deploy browser game to Pages** from Actions.
3. Wait for the build and deployment jobs to succeed, then open the environment URL.

The workflows use GitHub’s built-in token. No application secrets or separate game server are required. Adding the workflow alone does not enable Pages. For a fork, use that repository’s own Pages settings; the build resolves its base path from Pages metadata.

### Rebuild the map generator

Normal builds use two committed commands: `motel-world.wasm` for the existing venues and saved generations, and `terminal-zero-v39.wasm` for new Terminal Zero runs. To rebuild from the included portable C++ sources:

```sh
npm run build:native
npm run build:metro
npm test
npm run build
```

The pinned compiler runs in Node/WebAssembly and is a development dependency. This path needs no Unreal installation or system C++ compiler. Source checksums, output schema and adapter details are in [scripts/native-port/README.md](scripts/native-port/README.md) and [scripts/native-metro/README.md](scripts/native-metro/README.md). The metro build writes a source/artifact receipt; `node scripts/native-metro/verify-build.mjs` verifies that the committed module matches those source inputs.

## Source and assets

`src/` contains the game, renderer and browser adapters; `tests/` contains regression checks; `scripts/native-port/` and `scripts/native-metro/` contain the original procedural sources and their compatibility layers. `public/assets/` contains converted models, textures, audio and the compiled generator. Runtime asset paths resolve through `src/assets-manifest.js` against the hosting base path.

The gallery's four GLBs are converted from the pinned PC project's `ArtSource/Gallery` FBXs; `HarbourDial.png` and `LaneRegistry.png` retain their original bytes. [scripts/export-gallery.py](scripts/export-gallery.py) reproduces the conversion with Blender and the original source tree inventory. [public/assets/gallery/source.json](public/assets/gallery/source.json) records source identities, converted model hashes and bounds. The converter preserves the authored geometry and material slots, with gallery surface colours taken from `MotelGallery.cpp`.

Converted runtime assets are included, so the original handoff is not required to build or play. Re-running asset conversion requires the creator’s handoff plus Blender, FFmpeg and Pillow; `LAST_VACANCY_SOURCE` can point conversion helpers at that directory. Existing assets retain their ownership and license terms. This repository grants no additional rights to third-party models or recordings. See [public/CREDITS.txt](public/CREDITS.txt) and [public/THIRD_PARTY_NOTICES.txt](public/THIRD_PARTY_NOTICES.txt).
