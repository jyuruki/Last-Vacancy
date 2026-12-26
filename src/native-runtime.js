import { loadNativeRuntime, generateNativeWorld, generateNativeCityBlock, nativeWasmFor } from './native-generator.js';

export { NATIVE_VENUES, nativeSeedFor, nativeWasmFor, decodeNativeMeshes, decodeLz4Block, loadNativeRuntime, generateNativeWorld, generateNativeCityBlock } from './native-generator.js';
export { remapNativeCityChunk } from './metro-native-navigation.js';

let serial = 0;

function freshFacilitySeed() {
  if (globalThis.crypto?.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0];
  return Math.floor(Math.random() * 0x100000000) >>> 0;
}

function mapWorker() {
  if (typeof Worker === 'undefined') return null;
  try { return new Worker(new URL('./native-worker.js', import.meta.url), { type: 'module', name: 'last-vacancy-map' }); }
  catch { return null; }
}
const abortError = () => new DOMException('Native map generation was cancelled.', 'AbortError');

/** Compile, run the original generator, and decode meshes without freezing touch
 * input/loading animation. Explicit facility seeds support deterministic QA;
 * ordinary matches retain the native behavior of rerolling facility placement.
 */
export async function generateNativeWorldAsync(options = {}, { signal } = {}) {
  const requestOptions = { ...options, facilitySeed: options.facilitySeed ?? freshFacilitySeed() };
  return nativeRequest(requestOptions,{signal});
}

export async function generateNativeCityBlockAsync(options, blockId, { signal, tier=2 } = {}) {
  if(!Number.isSafeInteger(blockId)||blockId<0)throw new Error('The native city block must be a non-negative integer.');
  if(tier!==1&&tier!==2)throw new Error('The native city detail tier must be 1 or 2.');
  if(!Number.isSafeInteger(Number(options?.facilitySeed)))throw new Error('City detail requires the original facility seed.');
  return nativeRequest({...options,venue:'TerminalZero',worldVersion:5},{signal,blockId,tier});
}

async function nativeRequest(requestOptions,{signal,blockId,tier}) {
  if (signal?.aborted) throw abortError();
  const target = mapWorker();
  if (!target) {
    await loadNativeRuntime(undefined,requestOptions); if (signal?.aborted) throw abortError();
    const trail=requestOptions.bayTrails?await import('./bay/trail-pack.js'):null;
    const data = blockId===undefined?generateNativeWorld(requestOptions,trail?.packStand):generateNativeCityBlock(requestOptions,blockId,{tier});
    if(requestOptions.bayCity)(await import('./bay/city-pack.js')).packCity(data);
    trail?.packTrails(data);
    if (signal?.aborted) throw abortError();
    return data;
  }
  const id = ++serial;
  const wasmUrl = new URL(nativeWasmFor(requestOptions), globalThis.document?.baseURI || globalThis.location?.href || import.meta.url).href;
  return new Promise((resolve, reject) => {
    let finished = false;
    const finish = (error, data) => {
      if (finished) return; finished = true;
      clearTimeout(timeout); signal?.removeEventListener('abort', abort);
      // Release the C++ heap, JSON decoder temporaries and compiled instance as
      // soon as ownership of the finished mesh buffers reaches the main thread.
      target.terminate(); target.onmessage = target.onerror = null;
      if (error) reject(error); else resolve(data);
    };
    const abort = () => finish(abortError());
    const timeout = setTimeout(() => finish(new Error('Native map generation timed out. Try a smaller map.')), 90000);
    target.onmessage = event => {
      const message = event.data;
      if (message?.id !== id) return;
      let error = null;
      if (message.error) {
        error = new Error(message.error);
        if (typeof message.errorName === 'string') error.name = message.errorName.slice(0, 80);
        if (typeof message.errorStack === 'string') error.stack = message.errorStack.slice(0, 4000);
      }
      finish(error, message.data);
    };
    target.onerror = event => finish(new Error(event.message || 'The native map worker could not complete generation.'));
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) { abort(); return; }
    try { target.postMessage({ id, options: requestOptions, wasmUrl, blockId, tier }); }
    catch (error) { finish(error); }
  });
}
