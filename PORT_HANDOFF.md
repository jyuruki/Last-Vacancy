# PC v0.39.0 port handoff

## Scope and source of truth

- Target: `jyuruki/Last-Vacancy`, the separate browser/mobile/WebXR game.
- PC source: `jyuruki/Last-Vacancy-PC` at `d46861c557ef88723b915b6ad84b325d40f01f7f` (v0.39.0).
- Continue pull request #10 and branch `port/pc-038-mobile`; its historical name does not limit the target to v0.38.
- Preserve all mobile/VR-specific features: iPhone Home Screen support, touch joystick and aiming, suppressed long-press callouts, screen auto-fire, contextual action controls, tracked WebXR controllers, trigger-only VR firing, headset menus/HUD, compatibility fallbacks, and browser save/replay support.
- Keep the PC repository separate. Do not overwrite the browser project with Unreal source or change the PC release.

## Recovery checkpoint — December 4, 2026

The previous chat's uncommitted work was recovered from its workspace, on top of `525257b674ee938643ee0332e92d40a4e71b7206`. This checkpoint preserves that work before finishing validation. It is not a claim that the port is release-ready.

Recovered implementations include articulated venue casts; boss practice, poses, attack indicators and hit regions; the Terminal Zero metro and passenger trains; the PC model-library loader and partial packages; map-local resident casts; scenery roles and twelve survival relics; map discovery, layout saves, wave buffs, chase-speed and optic preferences; and associated screen/VR menus.

## Remaining work at this checkpoint

1. Finish the model library. The recovered output has 66 packages from 36 of 79 categories, but is missing its final catalog. The source catalog contains 2,330 models. Recover and verify every original GLB, then complete the catalog and packages; do not silently reduce the collection.
2. Audit the recovered implementations against the pinned PC source, including boss hit regions and clothing, map-specific casts, train boarding and walking through coaches, scenery placement and relic effects.
3. Exercise menu-to-game integration for survival, boss practice, model exhibits, saved layouts, and both screen and headset interfaces. Preserve all platform controls and old save/layout behavior.
4. Run the regression suite and production build, correct concrete failures, and record the results and hardware limitations here and in `VALIDATION.md`.
5. Update release/coverage documentation, finish PR #10, merge only the validated result, and verify the GitHub Pages deployment.

## Validation evidence before recovery

The previous workspace's last full test log reported 238 checks, with 236 passing and two failing because `public/assets/library/catalog.json` did not exist. Its production build succeeded. These are historical results; rerun after completing the assets and fixes. Physical iPhone and Quest 3 performance remains unverified.

## Checkpoint discipline

Commit each completed integration stage to the port branch and update this file with the exact remaining work. Keep incomplete changes on the pull request branch until validation is complete. GitHub commits and this handoff are the durable continuation record; progress messages alone are not checkpoints.
