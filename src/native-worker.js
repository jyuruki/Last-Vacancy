import { loadNativeRuntime, generateNativeWorld, generateNativeCityBlock } from './native-generator.js';

let ready = null;
const transferBuffers = data => {
  const buffers = new Set();
  const collect = capture => {
    for (const mesh of capture.meshes || []) for (const name of ['positionArray', 'indexArray', 'uvArray', 'colorArray']) {
      const value = mesh[name]; if (value?.buffer?.byteLength) buffers.add(value.buffer);
    }
    for (const station of capture.stations || []) if (station.art) collect(station.art);
  };
  collect(data); return [...buffers];
};

self.onmessage = async event => {
  const { id, options, wasmUrl, blockId, tier } = event.data;
  try {
    if (!ready) ready = (async () => {
      const response = await fetch(wasmUrl);
      if (!response.ok) throw new Error(`Native map generator could not load (${response.status}).`);
      return loadNativeRuntime(await response.arrayBuffer(),options);
    })().catch(error => { ready = null; throw error; });
    await ready;
    const data = blockId===undefined?generateNativeWorld(options):generateNativeCityBlock(options,blockId,{tier});
    self.postMessage({ id, data }, transferBuffers(data));
  } catch (error) {
    // Keep the original worker location for loading diagnostics. The message
    // stays a string for callers using the existing worker response contract.
    self.postMessage({
      id, error: error?.message || String(error),
      errorName: typeof error?.name === 'string' ? error.name.slice(0, 80) : 'Error',
      errorStack: typeof error?.stack === 'string' ? error.stack.slice(0, 4000) : undefined,
    });
  }
};
