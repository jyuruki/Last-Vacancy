# Terminal Zero — native PC v0.39 generation

New Terminal Zero runs use **world version 5**: the portable C++ capture of the PC v0.39 station, rail and city generators. The browser consumes that capture for geometry, collision, source props and station metadata. Saved versions 1–4 keep their existing generation paths.

The source reference is [`jyuruki/Last-Vacancy-PC@d46861c557ef88723b915b6ad84b325d40f01f7f`](https://github.com/jyuruki/Last-Vacancy-PC/tree/d46861c557ef88723b915b6ad84b325d40f01f7f), **PC v0.39.0**. The PC repository is read only. Browser world version 5 is a replay-format version; it is separate from the PC release number.

This replaces the earlier architectural-art follow-up described in this document. Source generation is now connected to the game, including the original city. Complete Windows Unreal/browser identity and physical iPhone/Quest performance remain unverified.

## Generation authority

The dedicated target lives in [`scripts/native-metro/`](scripts/native-metro/README.md) and builds `public/assets/native/terminal-zero-v39.wasm`. Its source map, provenance record and compiler receipt describe the original files, extracted functions and compatibility adaptations. The earlier `scripts/native-port` target and `motel-world.wasm` remain available for existing runs and other venues.

The new capture preserves the original `BuildAtlas` random-draw prelude and calls the source `BuildMetro`. Source functions generate concourses, the six architectural themes, both platform axes, underpasses, transfer passages, station markets, retail districts, signs, directories, express portals, wayside tracks, viaducts, exits and city buildings. The full source wayside mesh is captured; the earlier browser's sampled-sleeper reconstruction is confined to its saved-version path.

The compatibility layer records Unreal-style primitive transforms, procedural vertices and indices, UVs, vertex colors, labels, lights, collision and external model placements. It replaces engine services needed to run those functions outside Unreal. Shared portable helpers inherited from the earlier target are identified as inherited in the provenance record; they are not assigned an unsupported v39 origin.

Captured coordinates remain centimetres with Z up. Rendering and collision apply the same browser conversion, `[X/100, Z/100, Y/100]`, with matching rotation and winding handling. Procedural buffers use lossless encoding. Rendering shares the decoded source position/index arrays with collision rather than producing a second set of room meshes.

[`src/metro-native.js`](src/metro-native.js) derives the browser train plan from captured station IDs, names, platform centers, rail axes, service order and viaduct spans. It preserves the source scheduled-track offset, rather than assuming a platform's room center is its track center. `MetroService` continues to own moving trains and boarding. The native rail bridge captures static track and station infrastructure without also drawing a parked fleet over the simulated one.

## Source city streaming

Building every detailed city block at startup exceeds a reasonable phone memory budget. The capture therefore exposes the original PC city detail tiers as separate requests. Each request reconstructs the same source plan and draws only its requested block with the source tier flags.

| Layer | Activation | Retirement | Captured content |
| --- | --- | --- | --- |
| Base | World load | World disposal | Station and rail geometry, all city structural collision, navigation metadata, source shop lights and distant skyline |
| Middle city detail | Within 146 m of block bounds | Beyond 174 m | Original street/building geometry with source middle-distance detail flags |
| Full city detail | Within 62 m of block bounds | Beyond 80 m | Original detailed buildings, shop dressing, labels and selected external models |

These distances come from the PC renderer: 6,200/8,000 cm for full detail and 14,600/17,400 cm for middle detail. The browser schedules one source block at a time, prioritizes nearby blocks and cancels requests that are no longer needed. It hides that block's distant representation only after the replacement is ready. Permanent skyline meshes retain world coordinates independently of the ordinary underground room-distance cull.

The base retains city floors, walls and stair collision when visual detail changes. City collision hulls are ordinary solid boxes (`mesh: 0`, `visible: false`), so they support ground traces and standing capsules. They are not encoded as pawn-only glass guards. All source shop fixture lights remain in the base capture; changing a detail tier does not rebuild the lighting table or make those lights appear only on approach.

[`src/native-city-art.js`](src/native-city-art.js) owns detail installation and retirement. [`src/native-library-art.js`](src/native-library-art.js) loads the exact model paths selected by C++, batches their captured instances and bounds its model cache. Obsolete capture/preload work can release the city queue, unclaimed prepared models participate in cache retirement, and retiring one block does not remove another live block's material ownership.

External prop visibility also has browser budgets: up to 1,400 nearest placements, size-dependent ranges of 34/85/185 m, and a cache target of 100 model types with delayed retirement. These budgets affect which captured props are visible at a distance; they do not change the source choice or transform. They are separate from the PC city tier distances above.

## Navigation is derived from the capture

[`src/metro-native-navigation.js`](src/metro-native-navigation.js) appends navigation regions for source city blocks and upper shop floors. These records connect pursuit, location names and the map to the captured city. They do not emit visual floors, walls, stairs or replacement buildings.

Connections use source block bounds, pedestrian lanes, exit doors and landings, lot outlines and floor elevations. Diagonal neighbor entries do not become pedestrian shortcuts through touching corners. Shop stair paths retain separate lower landing, flight and upper landing segments; source shafts and wall/fixture masks keep route searches out of open stairwells. Ground support and movement remain governed by captured geometry.

Original native room IDs retain their prefix. City ownership sentinels are remapped to appended navigation rooms without moving geometry, changing source arrays or rerolling the city.

## Original art and materials

The existing original `MetroMurals.png` and `T_KasumiRail.png` remain in use. The six mural materials use the original importer's integer pixel crop, including the two-pixel gutters. They are not six equal texture fractions.

An additional **34 original PNGs** are recorded in [`scripts/source-art/metro-v39.json`](scripts/source-art/metro-v39.json): `T_CityPosters`, `T_DistrictAds0`–`3`, `T_UjiTea`, `T_Ekiben`, `T_AoiBooks`, `T_NoodleMenu`, `T_LinePrint`, twelve shop signs and twelve shop marks. The manifest records the pinned PC path, byte length, Git blob hash and destination of each image. Small originals are committed directly; larger originals are stored as lossless base64 parts.

[`scripts/restore-metro-art.mjs`](scripts/restore-metro-art.mjs) restores the mural and larger images and verifies both restored and direct PNG bytes. Build, development and test hooks run it without a network fetch. The original mural Git blob is `1a1e9520f41748dc92a730aeb7d16518b65ac49c`; the railway poster is `0636e0cb4962f6e964e4f884ec60e9d0889fbd6f`. The 34 additional images total 22,873,403 original bytes.

City poster and district-ad UVs come from the source label atlas selection. Source labels also retain their maximum fascia width. The library bridge uses the original model catalog order, filtering, weighted choice and fit formulas, with original GLB bounds. Captures name the selected `/Game/Library/...` asset and its transform; the renderer loads that asset instead of making a second category choice.

The browser material adapters preserve the small source graphs used here: wayside unlit color gain 2.8, city neon gain 12, city street grain range 0.85–1.15 with roughness/emissive fill 0.86, and the source city print gains. They do not reproduce Unreal's complete renderer. Lighting integration, tone mapping, text rasterization, font availability and postprocessing can still produce visible differences.

## Saved runs and mobile/WebXR behavior

| Stored world version | Retained generation path |
| --- | --- |
| 1 | Original browser `LegacyWorld` |
| 2 | Earlier native capture path |
| 3–4 | Existing metro upgrade/reconstruction and version-specific scenery path |
| 5 | Dedicated PC v0.39 native Terminal Zero capture |

New Terminal Zero sessions select version 5; other venues retain their current default. Stored replay versions and facility seeds are respected. New v39 metro seeds use the source `0x3a`/`0x3b` namespaces and size bits. A city detail request receives the base world's native seed and facility seed, ensuring it draws the corresponding source block.

The generation change feeds the existing game systems. Touch movement, touch aiming, WebXR tracking and controllers, combat, station interactions, train riding and saved-run handling continue through their existing browser implementations. This is not a replacement of those systems with an Unreal runtime.

## Verification and remaining limits

The checked-in tests exercise captured rail metadata on both axes, viaduct heights, navigation-only city adaptation, source stair landing segments, exact texture bytes, mural crops, original model identity/placement, source streaming distances and cancellation/disposal behavior. The streaming lifecycle regressions include skyline visibility after room culling and live material ownership after another block retires.

Useful repository checks are:

```sh
node scripts/restore-metro-art.mjs
node --test tests/metro-native.test.mjs tests/native-city-art.test.mjs tests/native-library-art.test.mjs tests/native-streaming-lifecycle.test.mjs
npm test
npm run build
```

Native rebuild, host-capture and independent compressed-buffer verification instructions are in [`scripts/native-metro/README.md`](scripts/native-metro/README.md). Executable capture measurements must be read with their recorded seed, facility seed, compiler and artifact; host runtime or memory measurements do not establish browser frame rate or phone memory usage.

The remaining verification boundaries are explicit:

- **Independent Windows comparison:** a PC Unreal capture and browser capture of the same source seed and facility state are still needed to establish Windows coordinate, dressing and image equivalence. Some original C++ expressions contain multiple random draws whose argument evaluation order is compiler-dependent. Preserving those expressions and using one WASM artifact gives browser platforms a common ordering; it does not prove MSVC uses that ordering.
- **Physical devices:** physical iPhone/Safari and Quest 3 checks are still needed for touch, immersive controls, sustained frame rate, thermal behavior and peak memory on all map sizes. Automated JavaScript or headless browser results do not substitute for those checks.
- **Engine behavior:** Unreal collision, font rendering, material execution and dynamic actors are adapted to existing browser systems. Source geometry/metadata authority does not establish complete engine-runtime equivalence.

The supported description is **native PC v0.39 generation with source city streaming and original art**. A claim of complete 1:1 Unreal parity requires the independent checks above.
