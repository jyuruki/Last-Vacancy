import { loadNativeRuntime, generateNativeWorld, generateNativeCityBlock } from './native-generator.js';
import {packCity} from './bay/city-pack.js';
import {packTrails,packStand} from './bay/trail-pack.js';

let ready = null;
const transferBuffers = data => {
  const buffers = new Set();
  const collect = capture => {
    for (const mesh of capture.meshes || []) for (const name of ['positionArray', 'indexArray', 'uvArray', 'colorArray', 'normalArray', 'trailIndex', 'farIndex']) {
      const value = mesh[name]; if (value?.buffer?.byteLength) buffers.add(value.buffer);
    }
    for (const station of capture.stations || []) if (station.art) collect(station.art);
  };
  if (data.trailBins) { buffers.add(data.trailBins.ids.buffer); buffers.add(data.trailBins.cells.buffer); }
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
    const data = blockId===undefined?generateNativeWorld(options,options.bayTrails?packStand:undefined):generateNativeCityBlock(options,blockId,{tier});
    if(options.bayCity)packCity(data);
    if(options.bayTrails)packTrails(data);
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
