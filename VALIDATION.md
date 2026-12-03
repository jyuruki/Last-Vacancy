# Browser build validation — 0.28.1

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
