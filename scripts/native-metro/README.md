# Terminal Zero generation 39

This target compiles the original Terminal Zero station, transfer, rail and city
algorithms from **Last Vacancy PC 0.39.0**, pinned at
`jyuruki/Last-Vacancy-PC@d46861c557ef88723b915b6ad84b325d40f01f7f`.
The browser uses its output for new Terminal Zero worlds (`worldVersion: 5`).
The existing `scripts/native-port` target and `motel-world.wasm` remain the
replay path for saved versions 1–4 and the other venues.

The Unreal runtime is not included. `shim/` captures its geometry, transforms,
lights and procedural mesh calls into a portable command. Browser code owns
rendering, movement, combat, station interaction and the moving train fleet.
This is a source generation port; it does not claim complete Unreal/browser
runtime equivalence or certified Windows same-seed identity.

## Source coverage

The new target preserves the original `BuildAtlas` random-draw prelude and calls
the original `BuildMetro`. It captures source concourses, both platform axes,
platform underpasses, transfer passages, escalator initial geometry, station
markets, retail districts, direction signs, rail directories, express portals,
wayside track meshes, city exits and the daylight panorama.

`native-rail.cpp` extracts the static part of `BuildStationTrains`, including
service ordering, daylight spans and tunnel caps. It leaves moving rolling stock
to browser `MetroService`, so a parked native train cannot overlap the simulated
fleet. The generated platform and city bridge metadata define its route.

`native-city.cpp` preserves the source city render lifecycle. Base capture emits
all collision hulls, navigation metadata, shop lights and the permanent distant
skyline. Separate requests emit one original city block at tier 1 (middle
distance) or tier 2 (full detail). This is the native engine's streaming split;
it does not replace a source building with a generic browser recipe. The
browser uses the source distance hysteresis: full detail at 6,200 cm, retained
until 8,000 cm; middle detail at 14,600 cm, retained until 17,400 cm.

`native-library.cpp` preserves original model filtering, weighted selection and
placement formulas. `generated/native-library-data.h` contains the original
catalog order and bounds derived from byte-verified original GLBs. Captures
name the selected `/Game/Library/...` model and its transform. The browser loads
that exact model instead of selecting another member of its category.

Shared portable layout utilities, fixture art and compatibility functions are
retained from the earlier target where needed. `source-provenance.json` labels
these inherited files with their earlier version instead of assigning them an
unverified generation-39 provenance. Unreachable support for other venues is
linked only to satisfy extracted common methods; this command explicitly
rejects nonmetro seeds.

## Build and inspect

From the repository root:

```sh
npm ci
node scripts/compile-metro.mjs
python3 scripts/native-metro/build-host.py --output /tmp/last-vacancy-metro-capture
/tmp/last-vacancy-metro-capture 989863237 54 > /tmp/terminal-zero.json
/tmp/last-vacancy-metro-capture 989863237 54 --city-block=0 --city-tier=2 > /tmp/city-block.json
```

The WebAssembly output is `public/assets/native/terminal-zero-v39.wasm`.
The portable compiler is a development dependency. The phone downloads only
the resulting command and the existing WASI host.

The CLI is `seed [facilitySeed [options]]`. Supply the original facility seed
when requesting a city block. Metro seed namespaces are `0x3a`
(standard) and `0x3b` (procedural), with size in bits 22–23. Options are
`--city-block=N`, `--city-tier=1|2`, `--unpacked`, and `--raw-buffers`. A city
request reconstructs the source layout and city plan, then draws only that
block; it does not rebuild station art, facilities or other city details.

Native facilities reroll independently of the floor plan. The optional
unsigned `facilitySeed` makes that entropy explicit and replayable. Omitting
it uses `uint32(seed) ^ 0xa41f83d5` for development. The adapter's integer entropy
stream avoids host `rand()` differences.

## Provenance

The original repository is read only. To refresh the provenance after a
reviewed source extraction change:

```sh
python3 scripts/native-metro/record-provenance.py /path/to/work/MotelNight/Source/MotelNight
```

The record includes original SHA-256/Git blob hashes, generated hashes, the
pinned PC commit, extracted-function origins, the model catalog and explicit
compatibility adaptations. `source-map.json` maps renamed translation units to
the original filename. No build downloads a moving `main` branch or rewrites
the PC project.

C++ argument evaluation order is not specified for several original random
expressions. GCC and Clang can consequently choose different dressing or
geometry for the same numeric seed. The original expressions remain intact;
phone and browser PC use the same compiled WASM ordering. A Windows UE capture
would be required to establish byte-for-byte Windows replay. Unreal collision,
material and text implementations also differ from this portable adapter.

## Capture contract

Coordinates and dimensions are centimetres, with Z up, X forward and Y right.
The browser basis is `[X/100, Z/100, Y/100]`, including the corresponding winding
and rotation conversion.

Base format is `last-vacancy-native-geometry-v1`, with
`nativeVersion: "0.39.0"`. Rooms include original station name, station group,
rail line, native axis (`0=X`, `1=Y`), level, ordinal, theme and district. Interior
plans include original stair paths and `islandUnderpass`. The `city` object
contains `streamed: true`, blocks, bridges, exits, lot outlines, source stair
landings, upper floor masks and navigation shafts.

City chunk format is `last-vacancy-native-city-v1`. It returns `seed`,
`facilitySeed`, `blockId`, `tier`, `palette`, `shapes`, `meshes`, `texts`, `lights`
and `externalMeshes`. Owner `room=-(blockId+2)` identifies the source city block;
`room=-1` means global artwork. The browser maps these sentinels to its appended
navigation regions. Base skyline mesh tags end in `/Distant`; the browser hides
them when the corresponding original detail tier is installed.

Shape arrays are:

```
[mesh, finish, X, Y, Z, sizeX, sizeY, sizeZ,
 pitch, yaw, roll, solid, room, visible, group]
```

Mesh kinds are cube `0`, cylinder `1`, sphere `2`, and pawn-only guard `3`.
The cylinder's long axis is local Z. City structural collision uses ordinary
cube kind `0` with `visible:false`, so floors and stairs participate in ground
and ray traces. `finish` indexes the capture's `palette`. The first 24 entries
are source `EFinish` colors; dynamic component colors follow them.

Procedural meshes contain `vertexCount`, `indexCount`, `buffers`, `color`,
`texture`, `material`, `tag`, `solid`, `visible`, and `room`. The buffers contain
little-endian Float32 positions (XYZ), Float32 UVs, Float32 linear RGBA colors,
and Uint32 triangle indices. Packed buffers are lossless LZ4 blocks represented
as `{codec:"lz4", byteLength, data:<base64>}`. Index buffers additionally use
`shuffle:4`; after decompression byte `lane*count+i` becomes byte `i*4+lane`.
No vertices or color values are discarded. `--raw-buffers` emits raw base64;
`--unpacked` emits nested arrays for small diagnostic captures.

`externalMeshes` carries the exact model path, native component position,
rotation, scale and original bounds. `texts` carries full rotation, height,
owner, color and optional `maxWidth`. City fascia widths come directly from
source label metadata. `station.art` contains the same primitive/text/light/mesh
structures in station-local coordinates, retaining `moving` and `prize` groups.

The browser consumes base collision once and streams visual city chunks
separately. Chunk replacement cannot remove street or shop stair collision.
Source city lights remain resident across art tiers.

## Validation

`validation-metrics.json` records executable captures and artifact information
for this target. `node scripts/native-metro/verify-build.mjs` checks the shipped
WASM against every compiled source/header hash and the translation-unit manifest.
`verify-shim.cpp` exercises invisible furnishing hulls, pawn-only guards and
parent transform/scale composition. The shared buffer verifier can compare a compressed capture
with a raw reference using the independent system LZ4 decoder:

```sh
python3 scripts/native-metro/verify-buffers.py compressed.json raw-reference.json
```

Browser adapter tests cover line/station metadata, both platform axes, source
underpass routes, city connectivity, shop stair landings and native city chunk
requests. The native target must fail explicitly for old venue seed namespaces;
it must never silently replace the saved-generation binary.
