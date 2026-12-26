import { addSurvivalScenery } from './survival-layout.js';
import { upgradeMetroCapture } from './metro-layout.js';
import { adaptNativeMetroCapture, metroSeedFor } from './metro-native.js';
import { WASI, File, OpenFile, ConsoleStdout } from '@bjorn3/browser_wasi_shim';
import { assetUrl } from './assets-manifest.js';
import { hashSeed } from './world-data.js';

// Give installed browsers a fresh URL for the scalar, legacy-compatible module.
export const nativeWasmUrl=assetUrl('assets/native/motel-world.wasm?v=2');
export const nativeMetroWasmUrl=assetUrl('assets/native/terminal-zero-v39.wasm?v=1');
const generatorModules=new Map(), pendingModules=new Map();
const nativeModuleKey=options=>options?.venue==='TerminalZero'&&options.worldVersion>=5?'metro39':'legacy';
export const nativeWasmFor=options=>nativeModuleKey(options)==='metro39'?nativeMetroWasmUrl:nativeWasmUrl;
export const NATIVE_VENUES=['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'];
const VENUE_CODES={Motel:0,Ferry:1,Mall:2,Nature:3,Inbetween:4,Vertigo:5,TerminalZero:6};

// Shared by the main-thread fallback and the map worker. Keep Worker creation
// out of this module so the production worker bundle has no recursive imports.

const MAX_NATIVE_BUFFER = 512 * 1024 * 1024;

export function decodeLz4Block(source, byteLength) {
  if (!Number.isSafeInteger(byteLength) || byteLength < 0 || byteLength > MAX_NATIVE_BUFFER) throw new Error('Invalid native LZ4 decoded buffer length.');
  const output = new Uint8Array(byteLength); let read = 0, written = 0;
  const length = base => {
    let value = base;
    if (base === 15) { let byte; do { if (read >= source.length) throw new Error('Truncated native LZ4 length.'); byte = source[read++]; value += byte; } while (byte === 255); }
    if (value > byteLength) throw new Error('Native LZ4 run exceeds its decoded buffer.');
    return value;
  };
  while (read < source.length) {
    const token = source[read++], literals = length(token >>> 4);
    if (read + literals > source.length || written + literals > byteLength) throw new Error('Native LZ4 literals exceed their buffer.');
    output.set(source.subarray(read, read + literals), written); read += literals; written += literals;
    if (read === source.length) break;
    if (read + 2 > source.length) throw new Error('Truncated native LZ4 offset.');
    const offset = source[read] | source[read + 1] << 8; read += 2;
    if (!offset || offset > written) throw new Error('Invalid native LZ4 back reference.');
    let remaining = length(token & 15) + 4;
    if (written + remaining > byteLength) throw new Error('Native LZ4 match exceeds its decoded buffer.');
    // Copy the initial pattern, then double it. This preserves overlapping LZ4
    // matches without millions of per-byte allocations for repeated colors.
    let copied = Math.min(offset, remaining);
    output.copyWithin(written, written - offset, written - offset + copied); written += copied; remaining -= copied;
    while (remaining) { const count = Math.min(copied, remaining); output.copyWithin(written, written - copied, written - copied + count); written += count; remaining -= count; copied += count; }
  }
  if (written !== byteLength) throw new Error('Native LZ4 decoded length does not match its header.');
  return output;
}

function packedByteLength(encoded, Type, label, allowedLengths) {
  if (!encoded) {
    if (!allowedLengths.includes(0)) throw new Error(`The native ${label} buffer counts do not match.`);
    return 0;
  }
  const compressed = typeof encoded === 'object';
  if (compressed && (encoded.codec !== 'lz4' || !Number.isSafeInteger(encoded.byteLength) || encoded.byteLength < 0 || encoded.byteLength > MAX_NATIVE_BUFFER || !allowedLengths.includes(encoded.byteLength / Type.BYTES_PER_ELEMENT) || (encoded.shuffle !== undefined && (encoded.shuffle !== 4 || Type !== Uint32Array)))) throw new Error(`Invalid native ${label} compressed buffer descriptor.`);
  const payload = compressed ? encoded.data : encoded;
  if (typeof payload !== 'string' || payload.length % 4 || payload.length > Math.ceil(MAX_NATIVE_BUFFER / 3) * 4) throw new Error(`Invalid native ${label} encoded buffer length.`);
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
  const byteLength = compressed ? encoded.byteLength : payload.length / 4 * 3 - padding;
  if (!allowedLengths.includes(byteLength / Type.BYTES_PER_ELEMENT)) throw new Error(`The native ${label} buffer counts do not match.`);
  return byteLength;
}

function unpackArray(encoded, Type, label, allowedLengths) {
  if (!encoded) return new Type();
  packedByteLength(encoded, Type, label, allowedLengths);
  const compressed = typeof encoded === 'object', payload = compressed ? encoded.data : encoded;
  let bytes;
  if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(payload);
  else {
    // TypedArray.from(string, callback) first collects the string's iterable;
    // a direct byte loop avoids a large intermediate JS array on older Safari.
    const binary = atob(payload); bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  }
  if (compressed) bytes = decodeLz4Block(bytes, encoded.byteLength);
  if (encoded.shuffle === 4) {
    // The capture groups the four little-endian index-byte lanes before LZ4.
    // Reassemble directly into the final Uint32 buffer, without per-index JS
    // objects or an additional interleaved byte copy.
    const count = bytes.length / 4, values = new Uint32Array(count);
    for (let i = 0; i < count; i++) values[i] = bytes[i] | bytes[count + i] << 8 | bytes[count * 2 + i] << 16 | bytes[count * 3 + i] << 24;
    return values;
  }
  if (bytes.byteLength % Type.BYTES_PER_ELEMENT) throw new Error(`Invalid native ${label} buffer length.`);
  if (!allowedLengths.includes(bytes.byteLength / Type.BYTES_PER_ELEMENT)) throw new Error(`The native ${label} buffer counts do not match.`);
  return new Type(bytes.buffer, bytes.byteOffset, bytes.byteLength / Type.BYTES_PER_ELEMENT);
}

/** Retain flat typed buffers instead of expanding terrain into nested JS arrays.
 * Positions stay in native centimetres; drawing and collision share conversion.
 */
export function decodeNativeMeshes(data, budget = { bytes: 0 }, afterMesh) {
  const pendingMeshes = [], visit = object => {
    for (const mesh of object.meshes || []) if (mesh.buffers) pendingMeshes.push(mesh);
    for (const station of object.stations || []) if (station.art) visit(station.art);
  };
  visit(data);
  // Validate the complete allocation before decoding the first buffer. A bad
  // descriptor cannot ask the phone to allocate an oversized intermediate map.
  let total = budget.bytes;
  if (!Number.isSafeInteger(total) || total < 0) throw new Error('Invalid native geometry buffer budget.');
  for (const mesh of pendingMeshes) {
    if (!Number.isSafeInteger(mesh.vertexCount) || mesh.vertexCount < 0 || mesh.vertexCount > MAX_NATIVE_BUFFER / 16 || !Number.isSafeInteger(mesh.indexCount) || mesh.indexCount < 0 || mesh.indexCount > MAX_NATIVE_BUFFER / 4) throw new Error('Invalid native mesh vertex or index count.');
    total += packedByteLength(mesh.buffers.positions, Float32Array, 'position', [mesh.vertexCount * 3]);
    total += packedByteLength(mesh.buffers.indices, Uint32Array, 'index', [mesh.indexCount]);
    total += packedByteLength(mesh.buffers.uv, Float32Array, 'UV', [0, mesh.vertexCount * 2]);
    total += packedByteLength(mesh.buffers.colors, Float32Array, 'color', [0, mesh.vertexCount * 4]);
    if (total > MAX_NATIVE_BUFFER) throw new Error('The native geometry exceeds this browser buffer limit.');
  }
  for (const mesh of pendingMeshes) {
    mesh.positionArray = unpackArray(mesh.buffers.positions, Float32Array, 'position', [mesh.vertexCount * 3]);
    mesh.indexArray = unpackArray(mesh.buffers.indices, Uint32Array, 'index', [mesh.indexCount]);
    mesh.uvArray = unpackArray(mesh.buffers.uv, Float32Array, 'UV', [0, mesh.vertexCount * 2]);
    mesh.colorArray = unpackArray(mesh.buffers.colors, Float32Array, 'color', [0, mesh.vertexCount * 4]);
    if (mesh.positionArray.length !== mesh.vertexCount * 3 || mesh.indexArray.length !== mesh.indexCount) throw new Error('The native mesh buffer counts do not match.');
    delete mesh.buffers;
    afterMesh?.(mesh);
  }
  budget.bytes = total;
  return data;
}

/** Keep a valid native seed unchanged when the selected venue and size match.
 * Text/browser seeds use the original generation-24 procedural seed namespace.
 */
export function nativeSeedFor(venue,size,seed){
  const code=VENUE_CODES[venue];
  if(code===undefined)throw new Error(`Unknown native venue: ${venue}`);
  size=Math.max(0,Math.min(3,Math.floor(Number(size)||0)));
  const text=String(seed),numeric=/^-?\d+$/.test(text)?Number(text):NaN;
  const bits=Number.isSafeInteger(numeric)?numeric>>>0:hashSeed(text);
  const tag=bits>>>24;
  if(tag>=0x20&&tag<=0x2d&&((tag-0x20)>>1)===code&&((bits>>>22)&3)===size)return bits|0;
  return (((0x21+code*2)<<24)|(size<<22)|(bits&0x3fffff))|0;
}

export async function loadNativeRuntime(bytes,options){
  const key=nativeModuleKey(options);
  if(bytes){const module=await WebAssembly.compile(bytes);generatorModules.set(key,module);return module;}
  if(generatorModules.has(key))return generatorModules.get(key);
  if(!pendingModules.has(key))pendingModules.set(key,(async()=>{
    const response=await fetch(nativeWasmFor(options));
    if(!response.ok)throw new Error(`Native map generator could not load (${response.status}).`);
    const module=await WebAssembly.compile(await response.arrayBuffer());
    generatorModules.set(key,module);return module;
  })().catch(error=>{pendingModules.delete(key);throw error;}));
  return pendingModules.get(key);
}

function runNativeJSON(generatorModule,args){
  const chunks=[],errors=[],decode=new TextDecoder(),errorDecode=new TextDecoder();
  const wasi=new WASI(args,[],[
    new OpenFile(new File([])),
    new ConsoleStdout(bytes=>chunks.push(decode.decode(bytes,{stream:true}))),
    new ConsoleStdout(bytes=>errors.push(errorDecode.decode(bytes,{stream:true}))),
  ],{debug:false});
  const instance=new WebAssembly.Instance(generatorModule,{wasi_snapshot_preview1:wasi.wasiImport});
  const status=wasi.start(instance);
  if(status!==0)throw new Error(`Native map generation failed: ${errors.join('').trim()||`exit ${status}`}`);
  return JSON.parse(chunks.join('')+decode.decode());
}

// The WASM instance and its stdout buffers can be collected as soon as
// parsing is complete, before the larger mesh collections are decoded.
function captureNativeJSON(generatorModule,args,afterMesh){
  return decodeNativeMeshes(runNativeJSON(generatorModule,args),undefined,afterMesh);
}

export function generateNativeWorld({venue='Motel',size=1,seed,facilitySeed,worldVersion},afterMesh){
  const nativeMetro=venue==='TerminalZero'&&worldVersion>=5;
  const generatorModule=generatorModules.get(nativeModuleKey({venue,worldVersion}));
  if(!generatorModule)throw new Error('The native map generator is not ready.');
  if(!NATIVE_VENUES.includes(venue))throw new Error(`Native generation is unavailable for ${venue}.`);
  const nativeSeed=nativeMetro?metroSeedFor(size,seed):nativeSeedFor(venue,size,seed);
  if(facilitySeed!==undefined&&!Number.isSafeInteger(Number(facilitySeed)))throw new Error('The facility seed must be an integer.');
  const args=['last-vacancy-native',String(nativeSeed)];
  if(facilitySeed!==undefined)args.push(String(Number(facilitySeed)>>>0));
  const data=captureNativeJSON(generatorModule,args,afterMesh);
  if(!data.rooms?.length||!Array.isArray(data.shapes))throw new Error('The native generator returned incomplete map geometry.');
  const capture={...data,venue,size,requestedSeed:String(seed),nativeSeed};
  if(nativeMetro)return adaptNativeMetroCapture(capture);
  const result=worldVersion>=3&&venue==='TerminalZero'?upgradeMetroCapture(capture,worldVersion):capture;
  return worldVersion===4?addSurvivalScenery(result):result;
}

/** Request one original City render tier after the base map has captured its
 * permanent skyline and collision. Keeping detail out of the base JSON avoids
 * expanding the whole native city into a phone's heap at once.
 */
export function generateNativeCityBlock({size=1,seed,facilitySeed},blockId,{tier=2}={}){
  if(!Number.isSafeInteger(blockId)||blockId<0)throw new Error('The native city block must be a non-negative integer.');
  if(tier!==1&&tier!==2)throw new Error('The native city detail tier must be 1 or 2.');
  if(!Number.isSafeInteger(Number(facilitySeed)))throw new Error('City detail requires the original facility seed.');
  const module=generatorModules.get('metro39');
  if(!module)throw new Error('The native Terminal Zero generator is not ready.');
  const nativeSeed=metroSeedFor(size,seed),args=['last-vacancy-native',String(nativeSeed),String(Number(facilitySeed)>>>0),
    `--city-block=${blockId}`,`--city-tier=${tier}`];
  const data=captureNativeJSON(module,args);
  if(data.format!=='last-vacancy-native-city-v1'||data.blockId!==blockId||data.tier!==tier||!Array.isArray(data.meshes))
    throw new Error('The native generator returned a mismatched city detail block.');
  return data;
}
