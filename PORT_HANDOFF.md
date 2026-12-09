# PC v0.39.0 mobile / VR port handoff

## Read this first

The port already exists. **Do not restart it, copy the PC repository over the browser project, or reapply PR #10.** Continue from the latest `main` and inspect the current PR/deployment state before changing anything.

- Browser/mobile/WebXR repository: `jyuruki/Last-Vacancy`, release **0.30.0** for native Terminal Zero generation.
- Separate PC source repository: `jyuruki/Last-Vacancy-PC`, pinned to **v0.39.0**, commit `d46861c557ef88723b915b6ad84b325d40f01f7f`. The PC repository was not changed.
- Published baseline: browser **0.29.0**, PR **#10**, merged as `d2a7525aeea3b6e2a6c2ae1c51ed80ea254fd7a8`; Pages deployment run `47417303575` succeeded.
- Current continuation branch: **`fix/terminal-zero-v39-generator`**. Its PR and Pages Actions result record publication of 0.30.0. The earlier gallery follow-up and metro art PRs #12, #13 and #15 are already integrated; do not reapply them.
- Live game: `https://jyuruki.github.io/Last-Vacancy/`.

## User requirements

Keep the two repositories separate and bring missing PC v39 content into the mobile/VR project. Preserve iPhone Home Screen support, safe areas, touch joystick/aiming, suppressed long-press callouts, screen auto-fire, contextual actions, tracked WebXR controllers, trigger-only VR firing, headset menus/HUD, room-scale collision, startup compatibility fallbacks, browser profiles and older saved-layout replay.

User authorization in the continuation covers implementing the port, committing, opening the PR, merging after successful checks and deploying. Do not ask them to repeat it. Never send unrelated messages or change the PC repository.

## Native Terminal Zero generation: browser 0.30.0

Issue #14 identified the remaining generator mismatch: the browser used the older native capture and then replaced its Terminal Zero topology and geometry with a second JavaScript layout. New runs now use the pinned v39 C++ metro and city sources in `scripts/native-metro/` and the separate `terminal-zero-v39.wasm` command. `src/metro-native.js` derives train metadata from the capture. `src/metro-native-navigation.js` adds navigation regions from source city bounds and stairs; it does not draw replacement geometry. Native station rooms remain the unchanged prefix of the captured room list.

The permanent capture contains source station architecture, passages, platforms, underpasses, street/exit collision, far city geometry, model placements and lights. Source middle/full city detail is requested one block at a time with the same native seed and facility seed. `NativeCityArt` and `NativeLibraryArt` render those exact records and release obsolete detail. All 2,330 library models retain their original bytes and source-selected identity; source textures include the six murals, district ads, shop signs, menus and marks.

New Terminal Zero runs and previews use layout version 5. Saved versions 1–4 still select the unchanged legacy generator; all other venues keep their existing default version. Touch, screen auto-fire, WebXR controls, profiles, progression, gallery, range and PC repository separation remain intact. See [METRO_PARITY.md](METRO_PARITY.md) for source provenance and [VALIDATION.md](VALIDATION.md) for final checks. Do not restart the native port or reintroduce the JavaScript replacement layout for v5.

## Completed baseline: browser 0.29.0

- All **2,330** source GLBs in **79** categories, in **162** indexed packages totaling **88,194,225 bytes**, plus the **190,883-byte** catalog. The original 66 packages are unchanged; 96 missing packages were recovered.
- Every original model matches the pinned source Git blob. Catalog blob: `bd87357666d82e5faf34e7301ef2ceee1cf45dcc`; GLB tree: `df5195361c88ba3796688fa94358a354c85d6481`.
- All **131** original bestiary records, including eight bosses and clothing/appendages; **44** separately identified procedural uniform captures.
- Eight boss duels and dedicated Proving Hall, local populations, Terminal Zero metro/passenger trains/eight connected coaches/shop routes, twelve relics, v39 scenery, folding arches, glass lift, discovery, named layouts, wave buffs, chase-speed physics, optic preferences and saved-layout compatibility.
- Recovered fixes for older-browser trains, stacked shop stairs, actual traveled charge damage, low boss waves on stair treads, Fallen fallback, source body contacts, mutation hitboxes, tree origins, relic centres, ammunition reserves and VR interruption recovery.

Reproducible integrity checks: `scripts/pack-library.py`, `scripts/library-source-provenance.json`, `scripts/verify-bestiary.mjs` and `scripts/bestiary-provenance.json`. The atomic source-verified packer is retained. Do not regenerate from an incomplete source directory.

## Completed follow-up: browser 0.29.1

### Walkable Headquarters and range

`GalleryWorld` replaces the compact-map practice surrogate with the source three-room Ordnance Gallery, Ballistics Annex and Pursuit Court. It includes all **24** weapon stations, **9** Headquarters/exhibit controls, **3** swinging plates, **5** stationary specimen seats and **6** bounded pursuit residents. Both Motel and Ferry bestiary banks load before the fixed source specimens are spawned. Dead specimens return after 2.4 seconds when their seat is clear. Practice remains protected and grants no career rewards.

Original Gallery models and prints live in `public/assets/gallery/`; `source.json` records source identities and converted output hashes. `scripts/export-gallery.py` reproducibly converts the four original FBXs to Y-up metre GLBs; HarbourDial and LaneRegistry are exact source PNGs. `world.loadGalleryArt()` is awaited during startup, and disposal handles late completions.

The mobile Headquarters dashboard remains available, with a new Walk through Headquarters action. Curator offers three independent trophy/finish stands and the existing lighting choices. Display choices migrate safely into older saves. Salvaging a displayed finish clears its links in the same transaction. `ProfileStore.prestige()` implements the explicit native level-100 exchange: increment prestige, subtract 3,999,600 XP once and preserve overflow plus all other profile data. It never runs automatically. Career provides a reviewable confirmation, and the Prestige cup unlocks after a recorded prestige.

Gallery plates participate in screen auto-fire, with normal occlusion, ally obstruction, cadence, ammunition and input gates. VR remains manual trigger only. The real touch context button and headset A action reach all 33 stations; Curator selectors use the existing VRPanel machinery.

### Additional combat and integration fixes

- Keep the source body contact corrections while retaining original procedural-uniform hit volumes and excluding mutation ornaments from anatomical bounds.
- Source floating Cantor/Other, Widow scuttle and Conductor segment/appendage motion use restored bind poses, with conservative animation bounds to avoid culling long appendages.
- An active boss attack clock continues during generic stun. The Other validates a mirror-swap landing again and faces the target after a valid swap.
- Keep the incoming direct, straight Brakeman sweep; do not reintroduce sliding `_move()` steps into the charge.
- Magnified → Reflex → Magnified disposes the previous `WeaponScope` before `attachSight`, so a replacement lens belongs to the current optic. This preserves an active reload rather than rebuilding the gun.
- Keep the incoming async `requestedImmersive` capture and tracking/visibility/session checks for model exhibits and post-load startup. Loading an exhibit cannot resume a practice session after VR tracking is lost.
- Gallery practice must not create Inbetween folding arches, Vertigo lifts or map surveys based on the previously selected survival venue. Map, pause and HUD labels use the practice world.

## Validation and publishing procedure

The historical gallery release suite had **278 passed, 0 failed, 0 skipped**; the current 0.30.0 results are recorded at the top of `VALIDATION.md`. Root and Pages-base production builds succeed. Rendered software-WebGL checks cover gallery startup/art, Curator persistence, plate auto-fire, Conductor practice and range return, explicit prestige/cancellation, and all seven Compact survival launches with zero JavaScript errors. A landscape touch-emulated browser also loads/rotates a recovered library model, installs it in the Gallery, and persists the auto-fire preference. Separate tests cover all gallery touch/controller prompts, VRPanel selectors, real room-scale doorway movement, profile transactions and asset integrity. See `VALIDATION.md` for scope and hardware limits.

The follow-up integrates published `main` instead of overwriting the concurrently completed baseline. Before publication, verify checks against the exact PR head, merge that head, and confirm the Pages deployment and live version. After publication, record the merge SHA and deployment URL in the PR body; this avoids creating another deployment solely to update the handoff. Future chats should read that record before deciding work is pending.

## Remaining boundaries

Physical iPhone/Safari and Quest 3 performance remain unmeasured. The browser is single-player: native networking/co-op is not implemented. Three.js rendering, browser collision/steering, controller and menu adaptations, some ambient actors and effects, native customization details and exact Windows save/seed interoperability remain outside verified native parity. The walkable Headquarters and separate authored range are now implemented; do not repeat the former dashboard-only/compact-range limitation.

## Recovery history

The interrupted v39 work was first recovered as `21a578327d9d75cd900aa2d8c72ea9edd723fdc0` on `port/pc-038-mobile`, with only 66 library packages and no final catalog. Another continuation completed that baseline as `15e2c447501d8eb45bf7a4a6fdd0a6db5b96c273`, merged PR #10 and deployed 0.29.0 while this follow-up was being developed. This chat preserved that publication and combined it with the independent Gallery and combat work on `port/pc-039-gallery`.

Keep future meaningful changes committed to GitHub and update source pins, validation evidence and the publishing record. Do not rely on a transient workspace as the only handoff.
