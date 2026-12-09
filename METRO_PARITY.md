# Terminal Zero — PC v0.39.0 fidelity audit

Reference: `jyuruki/Last-Vacancy-PC@d46861c557ef88723b915b6ad84b325d40f01f7f`.

## Corrected in this branch

- The six themed station hall roof profiles, beams and overhead installations follow the PC `MotelMetroArchitecture.cpp` formulas, rather than the browser's generic center landmark.
- Both boarding faces receive source-guided overhead trusses and fixtures.
- Native finish indices are retained for the additional artwork. Geometry is draw-only and does not change the navigation/collision graph.
- Automated shape-integrity checks cover both axes, all six themes and four map sizes.

## Not yet at 1:1 parity

The browser has a portable WebAssembly capture of **older v0.24 C++ map generation**, but `src/metro-layout.js` currently discards that output for Terminal Zero and substitutes `src/metro-plan.js`, `src/metro-city.js`, and `src/metro-stations.js`. The actual PC v39 metro layout is assembled in `MotelMetroLayout.cpp` and related `MotelStationConcourse.cpp`, `MotelStationMarket.cpp`, `MotelAtlasArt.cpp`, `MotelMetroWayside.cpp`, and `MotelStationTrains.cpp`.

To claim true geometry/layout parity, the v39 native generation sources and their dependencies need to be compiled into the portable capture, using its original room, passage, shape, lighting, texture and station output. The browser must then consume that output as authoritative rather than synthesizing a second scene. The MetroPlan still needs to be adapted or derived from captured v39 rail metadata so the train simulation and context navigation agree with the native layout. Independent Windows UE and browser captures of the **same seed** are necessary to verify coordinates, room adjacencies, geometry and decorations; screenshot comparisons and physical iPhone/Quest 3 performance checks remain outstanding.

This branch should be described as **themed architectural fidelity work**, not a finished 1:1 native v39 map. Do not overwrite the existing mobile/WebXR features or touch/VR controls, and do not modify the separate PC repository.
