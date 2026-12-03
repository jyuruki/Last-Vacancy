import { loadNativeRuntime, generateNativeWorld, nativeWasmUrl } from './native-generator.js';

export { NATIVE_VENUES, nativeSeedFor, decodeNativeMeshes, decodeLz4Block, loadNativeRuntime, generateNativeWorld } from './native-generator.js';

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
  if (signal?.aborted) throw abortError();
  const requestOptions = { ...options, facilitySeed: options.facilitySeed ?? freshFacilitySeed() };
  const target = mapWorker();
  if (!target) {
    await loadNativeRuntime(); if (signal?.aborted) throw abortError();
    const data = generateNativeWorld(requestOptions); if (signal?.aborted) throw abortError();
    return data;
  }
  const id = ++serial;
  const wasmUrl = new URL(nativeWasmUrl, globalThis.document?.baseURI || globalThis.location?.href || import.meta.url).href;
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
    try { target.postMessage({ id, options: requestOptions, wasmUrl }); }
    catch (error) { finish(error); }
  });
}
