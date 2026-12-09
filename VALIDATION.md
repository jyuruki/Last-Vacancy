# Browser build validation — 0.30.0

## Native Terminal Zero generation, December 8, 2026

Reference: `jyuruki/Last-Vacancy-PC@d46861c557ef88723b915b6ad84b325d40f01f7f` (v0.39.0). This release updates only the separate browser/mobile/WebXR repository. The PC repository is unchanged.

### Release checks

- **306 automated tests passed; 0 failed; 0 skipped.** `npm test` also verifies all original metro/city texture bytes and the native build receipt before running the suite.
- The production build succeeds with the `/Last-Vacancy/` GitHub Pages base path. Both the worker and assets load from that packaged subpath.
- Final `terminal-zero-v39.wasm`: **2,460,673 bytes**, SHA-256 `b378a8a5781d0bf5bc655637959f4ca9b55411bcbc8f2240b7486b4d7d9f8d3b`. Its build receipt matches all **66 compiled translation units and 52 headers**, plus the source manifest and binary.
- The shipped WASM compact fixture (`989863237`, facility seed `54`) has signature `11-06-d91f8c24`, **11 source station rooms**, **170 city blocks** and **247 connected navigation regions** after source city footprints and upper floors are appended. Native room IDs, geometry, spawn and buffers remain authoritative.
- More than **5,000 floor and capsule-clearance probes** cover every compact city seam, street exit, shop stair and platform underpass flight. Both boarding faces connect through the source gallery 4.72 m below the platform. Rotated stairs and targets halfway along a stair retain the correct elevation.
- Real `MetroService` integration checks board, ride and alight on **both native rail axes and both track faces**. These check the underlying captured platform floor independently of the train floor and verify the player moves with a departing train.
- A captured library furnishing supports feet and blocks weapon rays through its original ordinary collision hull. A separate native shim check covers invisible ordinary hulls, genuine pawn-only guards, disabled collision, and parent transforms with scale and rotation.
- Source middle/full city chunks differ in original geometry detail, preserve vertex buffers while remapping ownership, and do not duplicate permanent collision or lights. Cancellation, queue reuse, abandoned-preload retirement, live-material ownership and distant-skyline visibility have regressions.
- Repeated raw WASM generation with identical native and facility seeds is byte-identical. The original city chunk compression was independently decoded with system LZ4 and compared byte-for-byte with raw buffers.
- All **2,330 model records in 79 categories** match the pinned catalog, original model Git blobs, member ordering and asset paths. An independent bounds calculation checks all **2,225 static models** against the generated native table within 0.000003 cm. The exact selected model is loaded; there is no random browser replacement.
- All **34 original metro/city texture images** are verified against pinned Git blobs. Nine large originals are restored losslessly from committed chunks during npm preparation.
- The full suite retains all seven venue startups, legacy Terminal Zero layout versions 1–4, gallery/range behavior, profile transactions, screen auto-fire, touch input, and simulated WebXR controller/tracking lifecycle coverage.

### Four-size native capture checks

The host C++ source capture and navigation adapter were exercised across all four sized seed namespaces. Every resulting station, city block and upper floor region was connected; finite coordinates, source rail metadata, original underpasses and the decoder allocation budget were checked.

| Size | Passenger lines | Source rooms | City blocks | Host navigation regions | Decoded mesh buffers |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compact | 2 | 11 | 170 | 248 | 52.4 MB |
| Standard | 3 | 23 | 268 | 429 | 75.5 MB |
| Large | 4 | 40 | 393 | 640 | 119.8 MB |
| Massive | 5 | 81 | 911 | 1,438 | 245.8 MB |

These rows are **host/GCC measurements**, not phone memory use. The shipped Clang/WASM compact fixture has 247 navigation regions. Some original C++ random expressions have unspecified argument evaluation order, so GCC and Clang can produce different dressing. Browser desktop and phone use the same committed WASM artifact. Independent Windows Unreal seed equivalence is not certified.

A raw final WASM compact capture took 2.702 seconds in this execution environment and used 159.7 MB of WASM linear memory. Its startup JSON was 25.8 MB. Source block 0 took 0.056 seconds for middle detail and 0.172 seconds for full detail. These figures describe generation on this host; they are not iPhone/Quest timing, total browser memory, or rendering frame-rate measurements. Full all-city detail would exceed 300 MB of JSON even for the initial compact experiment, so the release uses the source city streaming lifecycle.

### Rendered browser checks

Software-WebGL Chromium rendered the actual new native layout, including the starting retail gallery, three themed halls, platforms and station signs, the daylight sky, street districts, source storefront textures and original props. Approaching the street loaded successive source city detail blocks; leaving/disposal removed their geometry and model instances. The rendered tour had **zero JavaScript or graphics errors**.

The final packaged Pages-base build was then launched with ordinary desktop input and a landscape touch-emulated viewport. Both reported browser version **0.30.0**, geometry source `pc-0.39-native-metro`, a successful survival start, working movement and a working pause menu. The phone viewport displayed touch controls, and native emulated touch events moved the player through the new source hall. Both production checks had **zero JavaScript errors**. The rendered tour's inspection hooks were injected only into the test browser response; no gameplay hooks are shipped.

### Boundaries and publication

Physical iPhone/Safari and Quest 3 performance, thermals, sustained frame rate, memory pressure and controller feel remain unmeasured. Larger source cities require substantially more memory and geometry than Compact. The software-rendered checks and touch/controller emulation do not establish hardware performance.

The native source capture replaces the JavaScript-reconstructed v5 station/city scene. Three.js materials, lighting, text, browser collision tolerances and ambient animation remain adaptations. No Windows Unreal executable was run for same-position screenshot or same-seed comparison. See `METRO_PARITY.md` for precise retained source behavior and rendering limits.

Publication is established by the release PR's exact-head CI result, merge commit, Pages deployment and live-version check. The PR body records those results after publication; a local build alone does not prove the update is live.

---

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
