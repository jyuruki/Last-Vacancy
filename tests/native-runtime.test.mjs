import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadNativeRuntime, generateNativeWorld, nativeSeedFor, decodeNativeMeshes, decodeLz4Block, NATIVE_VENUES } from '../src/native-runtime.js';
import { validatePortableWasm } from '../scripts/portable-wasm.mjs';
import { NativeCollision, nativePosition } from '../src/native-collision.js';
import { nativeReferenceFields, digest } from './native-reference.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reference = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/native-reference.json')));
const wasmPath = process.env.LV_NATIVE_WASM_PATH || path.join(root, 'public/assets/native/motel-world.wasm');

test('the shipped map module validates without SIMD or reference-type table encodings', () => {
  validatePortableWasm(fs.readFileSync(wasmPath));
});

test('native seed namespaces retain replayable numeric seeds and encode venue plus size for text seeds', () => {
  for (const snapshot of reference.snapshots) {
    assert.equal(nativeSeedFor(snapshot.venue, snapshot.size, String(snapshot.seed)), snapshot.seed);
    const seed = nativeSeedFor(snapshot.venue, 2, 'last-vacancy-test');
    assert.equal((seed >>> 22) & 3, 2);
    assert.equal(nativeSeedFor(snapshot.venue, 2, seed), seed);
  }
  assert.equal(new Set(NATIVE_VENUES.map(venue => nativeSeedFor(venue, 1, 'same seed'))).size, 7);
  assert.throws(() => nativeSeedFor('Unknown', 1, 1), /Unknown native venue/);
});

test('packed terrain and station meshes decode into shared typed arrays without expanding their vertices', () => {
  const base64 = values => Buffer.from(values.buffer, values.byteOffset, values.byteLength).toString('base64');
  const make = () => ({ vertexCount: 3, indexCount: 3, buffers: {
    positions: base64(new Float32Array([0, 0, 0, 100, 0, 20, 0, 100, 40])), indices: base64(new Uint32Array([0, 1, 2])),
    uv: base64(new Float32Array([0, 0, 1, 0, 0, 1])), colors: base64(new Float32Array([1.5, 0, .25, 1, 0, 1, 0, 1, 0, 0, 1, 1])),
  } });
  const data = { meshes: [make()], stations: [{ art: { meshes: [make()] } }] };
  assert.equal(decodeNativeMeshes(data), data);
  for (const mesh of [data.meshes[0], data.stations[0].art.meshes[0]]) {
    assert.ok(mesh.positionArray instanceof Float32Array); assert.ok(mesh.indexArray instanceof Uint32Array);
    assert.equal(mesh.positionArray[8], 40); assert.equal(mesh.colorArray[0], 1.5);
    assert.equal(mesh.buffers, undefined); assert.equal(mesh.vertices, undefined);
  }
  assert.throws(() => decodeNativeMeshes({ meshes: [{ ...make(), vertexCount: 4 }] }), /counts do not match/);
});

test('lossless LZ4 buffers support overlapping matches and reject malformed lengths and references', () => {
  assert.equal(new TextDecoder().decode(decodeLz4Block(Uint8Array.from([0x50, 104, 101, 108, 108, 111]), 5)), 'hello');
  assert.equal(new TextDecoder().decode(decodeLz4Block(Uint8Array.from([0x44, 97, 98, 99, 100, 4, 0, 0x10, 33]), 13)), 'abcdabcdabcd!');
  assert.deepEqual(decodeLz4Block(Uint8Array.from([0x1f, 65, 1, 0, 255, 25, 0]), 300), new Uint8Array(300).fill(65));
  const literal = Uint8Array.from({ length: 260 }, (_, i) => i & 255);
  assert.deepEqual(decodeLz4Block(Uint8Array.from([0xf0, 245, ...literal]), 260), literal);
  for (const [bytes, length] of [[[0x50, 65], 5], [[0x10, 65, 0, 0], 5], [[0x10, 65, 1], 5], [[0x10, 65, 1, 0], 3], [[0xf0], 15], [[], -1], [[], 2 ** 32], [[0], 1]]) assert.throws(() => decodeLz4Block(Uint8Array.from(bytes), length), /native LZ4/i);
  const encoded = { codec: 'lz4', byteLength: 4, data: Buffer.from([0x40, 0, 0, 0, 0]).toString('base64') };
  assert.throws(() => decodeNativeMeshes({ meshes: [{ vertexCount: 1, indexCount: 0, buffers: { positions: encoded } }] }), /descriptor/);
});

test('index byte-lane compression is lossless and geometry allocations are checked before decoding', () => {
  const indices = new Uint32Array([0, 1, 256, 65536, 0x12345678, 0xffffffff]);
  const bytes = new Uint8Array(indices.buffer), shuffled = new Uint8Array(bytes.length);
  for (let i = 0; i < indices.length; i++) for (let lane = 0; lane < 4; lane++) shuffled[lane * indices.length + i] = bytes[i * 4 + lane];
  const descriptor = { codec: 'lz4', shuffle: 4, byteLength: bytes.length, data: Buffer.from([0xf0, bytes.length - 15, ...shuffled]).toString('base64') };
  const data = { meshes: [{ vertexCount: 0, indexCount: indices.length, buffers: { indices: descriptor } }] };
  decodeNativeMeshes(data);
  assert.deepEqual(data.meshes[0].indexArray, indices);
  assert.throws(() => decodeNativeMeshes({ meshes: [{ vertexCount: 0, indexCount: indices.length, buffers: { indices: { ...descriptor, shuffle: 8 } } }] }), /descriptor/);
  assert.throws(() => decodeNativeMeshes({ meshes: [{ vertexCount: 2, indexCount: 0, buffers: { positions: descriptor } }] }), /descriptor/);
  const oversized = () => ({ vertexCount: 8_000_000, indexCount: 8_000_000, buffers: Object.fromEntries([
    ['positions', 96_000_000], ['indices', 32_000_000], ['uv', 64_000_000], ['colors', 128_000_000],
  ].map(([key, byteLength]) => [key, { codec: 'lz4', byteLength, data: '' }])) });
  assert.throws(() => decodeNativeMeshes({ meshes: [oversized()], stations: [{ art: { meshes: [oversized()] } }] }), /exceeds this browser buffer limit/);
});

test('the original-source WASM generator replays all seven venues and keeps every required facility physically accessible', async () => {
  await loadNativeRuntime(fs.readFileSync(wasmPath));
  for (const snapshot of reference.snapshots) {
    const options = { venue: snapshot.venue, size: snapshot.size, seed: snapshot.seed, facilitySeed: snapshot.facilitySeed };
    const data = generateNativeWorld(options), replay = generateNativeWorld(options);
    assert.equal(data.seed, snapshot.seed); assert.equal(data.facilitySeed, snapshot.facilitySeed);
    assert.equal(digest(nativeReferenceFields(data)), digest(nativeReferenceFields(replay)), `${snapshot.venue} replays the same layout, collision and station placement`);
    const projected = nativeReferenceFields(data);
    for (const [field, expected] of Object.entries(snapshot.reference)) assert.equal(digest(projected[field]), expected, `${snapshot.venue} original C++ ${field} capture`);
    assert.ok(data.rooms.length > 0 && data.rooms[data.startingRoom], `${snapshot.venue} has an opening room`);
    for (const kind of [2, 4, 6]) assert.ok(data.stations.some(station => station.kind === kind), `${snapshot.venue} retains facility kind ${kind}`);
    for (const perk of ['Jug', 'Speed', 'DoubleTap', 'Revive']) assert.ok(data.stations.some(station => station.kind === 5 && station.item === perk), `${snapshot.venue} retains ${perk}`);
    const world = { venue: snapshot.venue, rooms: data.rooms.map(room => ({ ...room, center: nativePosition(room.center), opened: true })),
      colliders: [], doors: data.passages.map((passage, id) => ({ ...passage, id, opened: true, collider: { enabled: false } })) };
    const collision = new NativeCollision(data, world), spawn = nativePosition(data.spawn.feet);
    assert.ok(Number.isFinite(collision.groundY(spawn.x, spawn.z, spawn.y)), `${snapshot.venue} spawn has a floor`);
    assert.equal(collision.canMove(spawn.x, spawn.z, spawn.y), true, `${snapshot.venue} spawn is not inside a wall`);
    for (const station of data.stations.filter(station => station.kind !== 1)) {
      const p = nativePosition(station.approach); p.y -= 1;
      const candidates = [p];
      for (const distance of [.9, 1.1, 1.3, 1.5, 1.7, 2.05]) {
        const point = nativePosition(station.position); point.x += station.forward[0] * distance; point.z += station.forward[1] * distance; candidates.push(point);
      }
      // Shop shutters expose a side control on either face. Their generic
      // straight-ahead station helper can point into a concourse floor opening.
      if (station.item === 'ShopShutter') for (const side of [-1, 1]) {
        const point = nativePosition(station.use); point.y = nativePosition(station.position).y;
        point.x += station.forward[0] * side * .8; point.z += station.forward[1] * side * .8; candidates.push(point);
      }
      assert.ok(candidates.some(point => { point.y = collision.groundY(point.x, point.z, point.y); return Number.isFinite(point.y) && collision.canMove(point.x, point.z, point.y); }), `${snapshot.venue} ${station.id} native control approach is capsule clear`);
    }
  }
});
