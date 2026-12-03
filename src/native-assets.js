import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl, TEXTURES } from './assets-manifest.js';
import { loadBinaryModel } from './binary-model.js';

const SEDAN = '/Game/Motel/Service/ServiceSedan.ServiceSedan';
const models = new Map(), skies = new Map();
const loading = new Map();
const SKY = Object.freeze({
  Motel: { texture: 'SundownNight', luminance: 5.2 },
  Ferry: { texture: 'BlackwaterNight', luminance: 4.4 },
  Mall: { texture: 'PalmCourtNoon', luminance: 2.5 },
  Nature: { texture: 'TimberlineSky', luminance: 1.9, radius: 1400, full: true },
  Vertigo: { texture: 'BlackwaterNight', luminance: 3.6, radius: 720, full: true },
});

async function fetchNativeAsset(key) {
  if (key === SEDAN) {
    const gltf = await loadBinaryModel(new GLTFLoader(), assetUrl('assets/models/ServiceSedan.glb'));
    models.set(key, gltf.scene);
    return;
  }
  const texture = await new THREE.TextureLoader().loadAsync(TEXTURES[key]);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Native procedural meshes use image-space V, with 0 at the top.
  texture.flipY = false;
  texture.wrapS = THREE.RepeatWrapping;
  skies.set(key, texture);
}

function loadNativeAsset(key) {
  if (!loading.has(key)) {
    // Binary models already have their own bounded, cache-refreshing retry.
    const request = fetchNativeAsset(key).catch(error => {
      if (key === SEDAN) throw error;
      return fetchNativeAsset(key);
    }).catch(error => {
      loading.delete(key);
      if (key === SEDAN) throw error;
      throw new Error(`Could not load the original ${key} art.`, { cause: error });
    });
    loading.set(key, request);
  }
  return loading.get(key);
}

/** Enclosed maps have no panorama. Only the motel workshop references the
 * external sedan. When a capture is supplied, use its actual mesh placements. */
export function loadNativeAssetsForVenue(venue, capturedWorld) {
  const keys = [];
  if (SKY[venue]) keys.push(SKY[venue].texture);
  const needsSedan = capturedWorld ? capturedWorld.externalMeshes?.some(mesh => mesh.path === SEDAN) : venue === 'Motel';
  if (needsSedan) keys.push(SEDAN);
  return Promise.all(keys.map(loadNativeAsset));
}

export function preloadNativeAssets(onProgress = () => {}) {
  const keys = [SEDAN, ...new Set(Object.values(SKY).map(s => s.texture))];
  let done = 0;
  return Promise.all(keys.map(key => loadNativeAsset(key).then(() => onProgress(++done / keys.length))));
}

/** B * R(Unreal) * B^-1, with B(X,Y,Z)=(X,Z,Y). The GLB is already baked
 * into this basis and measured in metres; captured scale is dimensionless. */
export function nativeComponentMatrix(data) {
  const [pitch, yaw, roll] = (data.rotation || [0, 0, 0]).map(THREE.MathUtils.degToRad);
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
  const [sx, syScale, sz] = data.scale || [1, 1, 1];
  const [x, y, z] = data.position || [0, 0, 0];
  return new THREE.Matrix4().set(
    cp * cy * sx, (-cr * sp * cy - sr * sy) * sz, (sr * sp * cy - cr * sy) * syScale, x / 100,
    sp * sx, cr * cp * sz, -sr * cp * syScale, z / 100,
    cp * sy * sx, (cy * sr - cr * sp * sy) * sz, (sr * sp * sy + cr * cy) * syScale, y / 100,
    0, 0, 0, 1,
  );
}

export function buildNativeExternal(data) {
  const prototype = models.get(data.path);
  if (!prototype) throw new Error(`Native art has not loaded: ${data.path}`);
  const model = prototype.clone(true);
  model.name = `Native external: ${data.path}`;
  const geometries = new Set(), materials = new Set();
  model.traverse(object => {
    if (!object.isMesh) return;
    object.geometry = object.geometry.clone();
    geometries.add(object.geometry);
    const copy = material => { const result = material.clone(); materials.add(result); return result; };
    object.material = Array.isArray(object.material) ? object.material.map(copy) : copy(object.material);
  });
  const root = new THREE.Group();
  root.name = 'Captured external mesh';
  root.add(model);
  root.matrix.copy(nativeComponentMatrix(data));
  root.matrixAutoUpdate = false;
  root.userData.nativeRoom = data.room;
  root.userData.nativeBounds = data.nativeBounds;
  let disposed = false;
  root.userData.dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    root.removeFromParent();
  };
  return root;
}

/** The source sky uses a 72×10 mesh and cropped vertical panorama mapping,
 * rather than a generic equirectangular sphere. Bounds are browser metres. */
export function createNativeSky(venue, bounds) {
  const spec = SKY[venue];
  if (!spec) return null; // Inbetween and Terminal Zero have enclosed source worlds.
  const texture = skies.get(spec.texture);
  if (!texture) throw new Error(`Native sky has not loaded: ${spec.texture}`);
  const centre = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(new THREE.Vector3());
  const radius = spec.radius || Math.hypot(size.x, size.z) * 1.9 + 110;
  const positions = [], uvs = [], indices = [], segments = 72, rows = 10;
  for (let row = 0; row <= rows; row++) {
    const pitch = THREE.MathUtils.degToRad(spec.full ? -90 + 180 * row / rows : -24 + 114 * row / rows);
    for (let i = 0; i <= segments; i++) {
      const angle = 2 * Math.PI * i / segments;
      positions.push(centre.x + Math.cos(angle) * Math.cos(pitch) * radius, Math.sin(pitch) * radius, centre.z + Math.sin(angle) * Math.cos(pitch) * radius);
      uvs.push(i / segments, 1 - row / rows);
    }
  }
  for (let row = 0; row < rows; row++) for (let i = 0; i < segments; i++) {
    const a = row * (segments + 1) + i, b = a + 1, c = a + segments + 1, d = c + 1;
    indices.push(a, c, b, b, c, d); // Flip source winding for the Y/Z reflection.
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({ map: texture, color: new THREE.Color().setRGB(spec.luminance, spec.luminance, spec.luminance), side: THREE.DoubleSide, depthWrite: false, fog: false });
  const sky = new THREE.Mesh(geometry, material);
  sky.name = `Native ${spec.texture} sky`;
  sky.renderOrder = 100000;
  sky.userData.radius = radius;
  sky.userData.dispose = () => { geometry.dispose(); material.dispose(); sky.removeFromParent(); };
  return sky;
}

/** Use the captured C++ sky vertices and UVs with the original panorama. */
export function nativeSkyMaterial(textureName,venue) {
  const spec=SKY[venue]?.texture===textureName?SKY[venue]:Object.values(SKY).find(value=>value.texture===textureName);
  const texture=skies.get(textureName);
  if(!spec||!texture)return null;
  return new THREE.MeshBasicMaterial({map:texture,color:new THREE.Color().setRGB(spec.luminance,spec.luminance,spec.luminance),side:THREE.DoubleSide,depthWrite:false,fog:false});
}
