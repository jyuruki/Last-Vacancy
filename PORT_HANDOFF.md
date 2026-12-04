# PC v0.39.0 port handoff

## Scope and source of truth

- Target: `jyuruki/Last-Vacancy`, the separate browser/mobile/WebXR game, release **0.29.0**.
- PC reference: `jyuruki/Last-Vacancy-PC` at `d46861c557ef88723b915b6ad84b325d40f01f7f` (tag `v0.39.0`). The PC repository was not changed.
- Continue PR **#10**, branch `port/pc-038-mobile`; its historical name does not limit the target to v0.38.
- Preserve iPhone Home Screen support, touch joystick/aiming, suppressed long-press callouts, screen auto-fire, contextual actions, tracked WebXR controllers, trigger-only VR firing, headset menus/HUD, startup compatibility fallbacks and browser save/replay support.

## Completed integration — December 4, 2026

The recovered checkpoint `21a578327d9d75cd900aa2d8c72ea9edd723fdc0` has now been completed and locally validated. The next chat recovered the finished local asset/integration commit `3d0fe9793d7699cee45b8969fa0752a37861ecc1` before it had reached GitHub, then integrated the separately recovered metro and boss fixes below. Do not restart the port or overwrite the mobile project with PC source.

### Asset completion

- All **2,330 original GLBs** from all **79 categories** are now packaged, indexed and verified against their pinned PC Git blob identities.
- Full library: **162 packages**, **88,194,225 package bytes**, **190,883-byte catalog**. The original 66 packages reproduced unchanged; 96 missing packages were added.
- Original catalog blob: `bd87357666d82e5faf34e7301ef2ceee1cf45dcc`; GLB tree: `df5195361c88ba3796688fa94358a354c85d6481`.
- All **131 original bestiary records** are byte-identical to PC `Content/Motel/Bestiary.lvb`, including eight bosses and clothing/appendages; **44** extra procedural uniform captures are identified separately.
- Reproducible inventories/checks are in `scripts/library-source-provenance.json`, `scripts/pack-library.py`, `scripts/bestiary-provenance.json` and `scripts/verify-bestiary.mjs`. They are exercised by `npm test`.

### Gameplay and integration

Retained the recovered articulated cast, eight boss duels and Proving Hall, metro passenger service, all local casts, twelve relics, v39 scenery, folding arches, glass lift, map discovery, layout saves, wave buffs, chase speed, optic preferences and screen/headset menus.

The source audit corrected wrist/pelvis hit contacts, mutation overlays enlarging body hitboxes, asymmetric tree roots, giant-boss relic range checks, omitted Reserves ammunition bonuses, chase-speed jump/acceleration physics and current/spare optic changes. Exhibit installation now preserves a pause when headset tracking/visibility is lost or its session ends during loading.

The final recovery also corrected five reproduced defects: older headset browsers no longer need `Array.prototype.at` to build trains; stacked department-store stairs preserve capsule clearance; a blocked Brakeman charge cannot damage a player along its untraveled planned path; low boss waves measure jump height from the nearby stair tread; and the Fallen's blocked-dive fallback uses the source's two-centimetre offset. These changes preserve the recorded legacy layouts and all screen/VR input behavior.

### Validation

- **256 tests passed, 0 failed, 0 skipped.** The old two missing-catalog failures are resolved. Each of the five final recovery defects was reproduced before its correction.
- Production builds pass at both root and `/Last-Vacancy/` base paths.
- Actual main-session startup, generators, worlds and actors are exercised for all seven current venues, older saved layouts, practice/boss transitions and exhibit lifecycle.
- Seven compact source-scenery captures resolve **939 placements** with zero missing catalog matches.
- Menu review confirms all eight boss selections, weapon/enraged choices and the complete model-library collections, including all twelve Wonder relics. Current review browser has WebGL disabled: this is not a rendered gameplay check.

## Release status and next action

The source and assets are ready for PR #10 validation and release. Check the PR and its latest Actions run before doing anything else: if it is already merged and the Pages job succeeded, this work is published and must not be re-applied. If still open, await successful checks on the exact head, merge the validated PR and verify the Pages deployment at `https://jyuruki.github.io/Last-Vacancy/`.

The publishing record is the PR merge state and its Actions deployment; no local-success message alone establishes publication.

## Remaining verification limits

Physical iPhone/Safari and Quest 3 performance, thermals and memory use remain unmeasured. Current automated checks do not certify a literal Unreal/browser 1:1 rendering or physics match, Windows seed identity or Windows save interoperability. The existing browser boundaries remain: single-player only, headquarters as a dashboard, ordinary firing range in a compact venue, and browser adaptations for native rendering/physics/ambient details. See `PORT_COVERAGE.md` and `VALIDATION.md`.

## Prior recovery record

The interrupted work was recovered on top of `525257b674ee938643ee0332e92d40a4e71b7206` and saved as `21a5783`. That checkpoint had only 66 model-library packages from 36 categories and no final catalog; its historical run was 236/238 tests passing. Those asset gaps are now closed.

## Checkpoint discipline

Keep changes committed to GitHub and update this handoff after meaningful follow-up work. Keep unrelated or incomplete changes off the live branch. GitHub commits, source pins, test evidence and the PR/deployment state are the durable continuation record.
