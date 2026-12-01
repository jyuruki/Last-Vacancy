import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker as NodeWorker } from 'node:worker_threads';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateNativeWorldAsync } from '../src/native-runtime.js';

const wasm = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/native/motel-world.wasm');
const bootstrap = `
  import { parentPort, workerData } from 'node:worker_threads';
  import { readFile } from 'node:fs/promises';
  globalThis.self = globalThis;
  globalThis.fetch = async () => new Response(await readFile(workerData.wasm));
  globalThis.postMessage = (message, transfer = []) => parentPort.postMessage({ ...message, transferBytes: transfer.reduce((sum, buffer) => sum + buffer.byteLength, 0) }, transfer);
  await import(workerData.entry);
  parentPort.on('message', data => self.onmessage({ data }));
`;

test('native generation executes in a real worker, transfers packed mesh buffers and releases the worker', async t => {
  const previous = globalThis.Worker, workers = [];
  class BrowserWorkerBridge {
    constructor(url) {
      this.thread = new NodeWorker(new URL(`data:text/javascript,${encodeURIComponent(bootstrap)}`), { workerData: { entry: url.href, wasm } });
      this.thread.on('message', data => { this.transferBytes = data.transferBytes; this.onmessage?.({ data }); });
      this.thread.on('error', error => this.onerror?.(error));
      workers.push(this);
    }
    postMessage(data) { this.thread.postMessage(data); }
    terminate() { this.terminated = true; this.termination ||= this.thread.terminate(); }
  }
  globalThis.Worker = BrowserWorkerBridge;
  t.after(async () => { globalThis.Worker = previous; await Promise.all(workers.map(worker => { worker.terminate(); return worker.termination; })); });
  const options = { venue: 'Inbetween', size: 0, seed: 'worker-verification', facilitySeed: 16417 };
  const data = await generateNativeWorldAsync(options);
  assert.equal(data.facilitySeed, 16417); assert.ok(data.rooms.length > 0);
  assert.ok(data.meshes.some(mesh => mesh.positionArray instanceof Float32Array));
  assert.ok(workers[0].transferBytes > 0, 'typed mesh buffers are transferred, rather than cloned');
  assert.equal(workers[0].terminated, true, 'the C++ instance and temporary JSON heap are released before resolving');
  const controller = new AbortController(), pending = generateNativeWorldAsync(options, { signal: controller.signal });
  controller.abort(); await assert.rejects(pending, error => error.name === 'AbortError');
  assert.equal(workers[1].terminated, true);
  await assert.rejects(generateNativeWorldAsync({ ...options, venue: 'Not a venue' }), /unavailable/);
  assert.equal(workers[2].terminated, true, 'generation errors release the worker too');
});
