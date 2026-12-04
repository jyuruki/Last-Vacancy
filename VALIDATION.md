# Browser build validation — 0.29.1

## PC v39 gallery follow-up, December 4, 2026

Reference: `jyuruki/Last-Vacancy-PC@d46861c557ef88723b915b6ad84b325d40f01f7f` (tag `v0.39.0`). Target: the separate `jyuruki/Last-Vacancy` browser/mobile/WebXR repository. This follows published browser 0.29.0, merged in PR #10 as `d2a7525aeea3b6e2a6c2ae1c51ed80ea254fd7a8`.

### Automated release checks

- Full regression suite: **278 passed, 0 failed, 0 skipped**.
- Production builds succeed at the root and `/Last-Vacancy/` GitHub Pages base paths.
- All **2,330** library GLBs in **79** categories remain present and byte-identical to their pinned PC Git blobs. All **131** original bestiary records match the shipped packages; **44** procedural uniform captures have separate provenance.
- Six gallery tests cover source room dimensions, all stations and specimens, real `VRRig.moveRoomScale` movement through both connecting doors, standing capsule clearance, target traces/occlusion/swinging, exhibit replacement and resource ownership, original GLB parsing and placement, case collision and late asynchronous cleanup.
- Auto-fire tests use real gallery geometry and plates. They exercise an ordinary shot hitting a plate, ammunition and swing feedback, walls, nearest-target ordering, converted allies, reload/melee/burst/cooldown gates, disabled/background input and unchanged survival targeting.
- Actual main-session callbacks launch all seven survival venues, preserve legacy layout versions and facility seeds, and switch between the gallery and Proving Hall. Checks include eleven specimens, loadout retention, no career rewards, exhibit lifecycle and tracking/session-loss pause guards.
- Optic integration tests use real `attachSight` and `WeaponScope` objects. Magnified → Reflex → Magnified releases the old lens, attaches the replacement to the current optic, retains both weapon preferences and preserves an active reload.
- Profile checks cover old saves, explicit level-100 prestige, exact 3,999,600 XP consumption with overflow, unchanged collection/mastery/history/layouts/settings, no automatic prestige, persistence and failed-write rollback. Salvaging a displayed finish clears its gallery links atomically.
- Creature checks cover legacy uniform hit volumes, core-only anatomical bounds, source float/scuttle/segment animation, stable bind poses, appendage culling bounds, active boss clocks during generic stun, valid mirror-swap destinations and practice patrol containment.
- The published 0.29.0 regressions remain passing: eight-coach metro traversal, older-headset train construction, stacked shop stairs, traveled charge-path damage, low waves on stair treads, Fallen fallback, relic target centres, Reserves ammunition and chase-speed physics. The seven-venue source-scenery audit still resolves **939** placement requests with no missing catalog matches.

### Rendered browser checks

Chromium with WebGL2 and software rendering launched the actual game, rather than a static menu-only fallback. The check used test-only access to the live game state for reproducible positions and venue selection; pointer-lock acquisition was suppressed in the harness to avoid synthetic headless mouse movement. No test hooks are shipped in production.

- The Headquarters menu opens the three-room gallery with original artwork, all **24** weapon stations, **3** lane plates and **11** specimen actors.
- Curator lighting and stand selections persist. The gallery map has the correct title and room labels.
- Default screen auto-fire hits a hanging plate and consumes ammunition; protected practice stays at full health.
- The boss menu launches the enraged Conductor with the selected Railstorm; Return to firing range retains that weapon.
- Career disables prestige below level 100. At the threshold, cancellation preserves XP, while explicit confirmation increments prestige once and retains excess XP.
- All seven Compact survival venues start and render with no load failure. This is startup coverage, not an extended playthrough of every seed or encounter.
- A landscape touch-emulated browser lists all **79** model collections, loads and rotates a recovered Waterfront model, installs it on the Gallery exhibit stand, and displays the touch controls. Disabling screen auto-fire persists in the browser save. This is Chromium touch emulation, not an iPhone/Safari hardware test.
- **Zero JavaScript errors** occurred during these checks.

Separate interaction checks exercise the real selection and prompt functions against every gallery station: **33/33** controls are reachable by the touch contextual button and **33/33** by the headset controller A prompt. A browser check with the actual `UI`, `ProfileStore` and `VRPanel` confirms that the four Curator selectors, locked awards, Clear and Walk actions, and Cases/Career return paths work. These are simulated controller/menu checks, not a physical headset session.

### Hardware and publication limits

Physical iPhone/Safari and Quest 3 performance, thermals, sustained frame rate, memory use and controller feel remain unmeasured. Software rendering and touch emulation cannot establish those properties. No Unreal executable was rebuilt or run; exact Unreal rendering/physics, native networking, Windows seed identity and Windows save interchange are outside verified parity.

Publication is recorded by the follow-up pull request and its GitHub Pages Actions run. A local build alone does not establish that browser 0.29.1 is live. The deployed game is `https://jyuruki.github.io/Last-Vacancy/`.

### Historical checks

The earlier release evidence below is retained as history. Its pending-PC-source notes and test counts do not describe the current v39 integration.

## Loading recovery, December 3, 2026

- All **208 regression checks passed**, with no failures or skips. Production builds succeeded for the hosted root and `/Last-Vacancy/` GitHub Pages base.
- The actual Three.js parser reproduced an out-of-bounds buffer error when the original Pistol GLB response was cut short. The new loader rejects incomplete headers, chunk overruns and missing binary tails before parsing, then makes at most one fresh request. Recovery tests compare all parsed geometry against the uninterrupted original.
- All **25 shipped model containers** passed validation. Their asset bytes are unchanged. Tests also cover interrupted requests/bodies, temporary server failures, permanent HTTP errors, cancellation, duplicate callers, failure cleanup and the native vehicle's shared retry limit.
- A bounded native-generator check completed two different Compact seeds for each of the seven venues, alternating facility seeds `0` and `4294967295`. All **14 generations passed**. The real-worker transfer, cancellation and error-cleanup regression also passed.
- Load diagnostics distinguish artwork, native generation and scene setup. This addresses the misleading generic map error when shared artwork has failed before generation begins.
- **The user's exact intermittent iPhone failure has not been captured on the physical device.** The incomplete-model failure is a verified reproduction path, not proof of that device's network state. The review browser displayed the updated lobby but had WebGL disabled, so rendered survival play was not verified in this environment.
- The latest mobile/VR source was retained, including screen auto-fire, trigger-only VR, contextual touch controls, tracked equipment, lighting and legacy-browser WASM compatibility. No native generator, model asset or saved-profile format changed. PC 0.34 content remains pending its editable source.

## VR release, December 2, 2026

- All 147 regression tests passed. The suite includes controller-directed combat, wall obstruction, pause and input transitions, room-scale collision, snap turning, and menu ray selection. The production Vite build succeeded at both the root and the GitHub project subpath.
- Chromium with WebGL2, software rendering and an emulated Quest 3 started Compact survival in all seven venues. Both eyes rendered the native geometry. A motel run verified controller movement, independent head tracking, snapping, jumping, firing, reloading, pausing and opening the map.
- The shooting range listed all 24 weapons and loaded its practice targets. Controller-operated UI checks covered location, map size, seed entry, settings, collection, a stereo model preview and in-game upgrade selection.
- A touch-emulated mobile browser without a headset started survival from the production build. Its VR help returned to the lobby and the pause menu. The WebGL-disabled fallback also remained usable.
- On-device headset frame rate, thermals, input feel and comfort are unmeasured. The immersive browser checks used Compact layouts. Higher map sizes share the generators and render path but have not been qualified on headset hardware.

## Prior validation, 0.27.0

Validated December 1, 2026. This release continues the original-source browser port from 0.26.0 and adds default crosshair auto-fire and GitHub delivery.

## Completed checks

- Automated regression suite: **133 passed; 0 failed; 0 skipped**.
- Production Vite build for `/Last-Vacancy/`: successful.
- Focused auto-fire regression cases: **14 passed**, using the actual enemy hit volumes and live combat functions, with audio and visual effects substituted for headless execution.
- Auto-fire cases cover exact crosshair targeting, head/body hits, walls and doors, corpses, converted allies, range, pause/death/background/input state, the saved preference, semi-automatic/automatic/burst cadence, normal damage and ammunition, reload timing, infinite ammunition, manual fire and interrupted bursts.
- Movement checks verify current-frame look and eye height, normal sprint suppression while firing, stable intent across cooldowns, release on target loss, and target revalidation after movement.
- Acquisition checks verify that empty or ally-blocked crosshairs do not trace world geometry and that visibility queries stop at the nearest candidate.
- Profile checks verify that existing saves enable the new feature by default and that an explicit disabled setting survives reload, export and import.
- Existing native-generator, geometry, collision, transit, quest, machine, enemy, cosmetic-profile and multitouch regression suites pass unchanged.
- Browser interface review confirms version 0.27.0, the default enabled Auto-fire switch, persistence after disabling and reloading, re-enabling the preference, and the Home Screen instructions.
- GitHub workflows parse correctly, use least-permission jobs and validate the repository subpath. Source export excludes local hosting identity, dependencies, build output and credential material. Supplied asset blobs are checked against their local Git hashes before constructing the repository tree.

## Preserved mobile behavior

The manifest, icons, relative app scope/start URL, standalone configuration, dynamic viewport and safe-area styling remain present. Game controls suppress selection, context menus and long-press callouts outside editable fields. Existing input tests cover releasing simultaneous touch captures when pausing or backgrounding.

The game requires an online launch. It does not register a service worker or claim offline play. Saves remain local to a browser and origin; moving from the existing hosted URL to GitHub Pages requires exporting and importing the browser backup.

## Verification limits

The browser used for the 0.27.0 interface review reported that 3D graphics were disabled and cannot create a WebGL context. Consequently, **a rendered 3D survival run was not verified in that browser**. The unsupported-graphics path keeps collection and backup controls available and refuses to start an unsupported match.

**Physical iPhone/Safari play testing remains outstanding.** The tests and desktop interface review do not establish actual phone frame rate, thermals, memory use, audio behavior or sustained touch responsiveness. Dense, large Nature maps retain the original geometry and have not been qualified on an iPhone.

No native Unreal build was compiled here. Browser validation does not certify complete 1:1 Unreal/browser equivalence. See [PORT_COVERAGE.md](PORT_COVERAGE.md) for the retained geometry and gameplay correspondence, remaining differences, and source provenance.

GitHub Pages is enabled. A successful local build or source upload alone does not establish that a new version is live; its workflow deployment result must confirm publication.
