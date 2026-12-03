import * as THREE from 'three';

// Each cell references the fixtures that can illuminate its surfaces. Neither
// the indices nor their relative strengths depend on the viewer or headset eye.
const PER_CELL = 8;
const ROW = 256;
const MAX_CELLS = 131072;

function texture(array, texels, format, type) {
  const width = Math.min(ROW, texels);
  const height = Math.ceil(texels / width);
  const data = new array.constructor(width * height * 4);
  data.set(array);
  const result = new THREE.DataTexture(data, width, height, format, type);
  result.needsUpdate = true;
  return result;
}

const vertex = `
vec4 fixtureVertex = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  fixtureVertex = batchingMatrix * fixtureVertex;
#endif
#ifdef USE_INSTANCING
  fixtureVertex = instanceMatrix * fixtureVertex;
#endif
vFixturePosition = (modelMatrix * fixtureVertex).xyz;
`;

const fragmentUniforms = `
varying vec3 vFixturePosition;
uniform highp usampler2D fixtureCells;
uniform highp sampler2D fixtureSources;
uniform vec3 fixtureOrigin;
uniform vec3 fixtureGridSize;
uniform float fixtureCellSize;
ivec2 fixtureTexel(int index, int width) {
  return ivec2(index % width, index / width);
}
`;

const fragmentLight = `
ivec3 fixtureCell = ivec3(floor((vFixturePosition - fixtureOrigin) / fixtureCellSize));
ivec3 fixtureDims = ivec3(fixtureGridSize);
if (all(greaterThanEqual(fixtureCell, ivec3(0))) && all(lessThan(fixtureCell, fixtureDims))) {
  int cellAddress = 2 * (fixtureCell.x + fixtureDims.x * (fixtureCell.y + fixtureDims.y * fixtureCell.z));
  int cellWidth = textureSize(fixtureCells, 0).x;
  int sourceWidth = textureSize(fixtureSources, 0).x;
  for (int group = 0; group < 2; group++) {
    uvec4 ids = texelFetch(fixtureCells, fixtureTexel(cellAddress + group, cellWidth), 0);
    if (ids.x == 0u) break;
    for (int j = 0; j < 4; j++) {
      if (ids[j] == 0u) break;
      int address = 2 * (int(ids[j]) - 1);
      vec4 lamp = texelFetch(fixtureSources, fixtureTexel(address, sourceWidth), 0);
      vec3 delta = lamp.xyz - vFixturePosition;
      float d2 = dot(delta, delta);
      if (d2 >= lamp.w * lamp.w) continue;
      vec3 lightDir = mat3(viewMatrix) * delta * inversesqrt(max(d2, 0.0001));
      if (dot(geometryNormal, lightDir) <= 0.0) continue;
      vec4 emission = texelFetch(fixtureSources, fixtureTexel(address + 1, sourceWidth), 0);
      float dRatio = d2 / (lamp.w * lamp.w);
      float window = 1.0 - dRatio * dRatio;
      directLight.direction = lightDir;
      float falloff = emission.a == 2.0 ? d2 : pow(d2, 0.5 * emission.a);
      directLight.color = emission.rgb * (window * window / max(falloff, 0.01));
      directLight.visible = true;
      RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
  }
}
`;

export class FixtureLighting {
  constructor(sources) {
    this.sources = sources;
    this.materials = new Map();
    // Massive maps retain every fixture. Increase cell size only when the index
    // texture would exceed its 2 MiB budget for ordinary 16-bit fixture IDs.
    const bounds = new THREE.Box3(), lower = new THREE.Vector3(), upper = new THREE.Vector3();
    for (const {position, reach} of sources) {
      bounds.expandByPoint(lower.copy(position).addScalar(-reach / 100));
      bounds.expandByPoint(upper.copy(position).addScalar(reach / 100));
    }
    if (bounds.isEmpty()) bounds.set(new THREE.Vector3(), new THREE.Vector3(1, 1, 1));
    const extent = bounds.getSize(new THREE.Vector3());
    this.origin = bounds.min;
    this.cellSize = 3;
    const dims = this.dims = new THREE.Vector3();
    do {
      dims.copy(extent).divideScalar(this.cellSize).ceil().max(new THREE.Vector3(1, 1, 1));
      if (dims.x * dims.y * dims.z <= MAX_CELLS) break;
      this.cellSize *= 1.25;
    } while (true);
    const count = dims.x * dims.y * dims.z;
    const ids = sources.length > 65535 ? new Uint32Array(count * PER_CELL) : new Uint16Array(count * PER_CELL);
    const strengths = new Float32Array(ids.length);
    const data = new Float32Array(Math.max(1, sources.length) * 8);
    this.lastIntensities = new Float32Array(sources.length);
    for (let index = 0; index < sources.length; index++) {
      const light = sources[index], p = light.position, reach = light.reach / 100;
      data.set([p.x, p.y, p.z, reach], index * 8);
      data[index * 8 + 7] = light.decay ?? 2;
      const energy = Math.max(1, light.intensity) * Math.max(light.rgb.r, light.rgb.g, light.rgb.b);
      lower.copy(p).addScalar(-reach).sub(this.origin).divideScalar(this.cellSize).floor().clampScalar(0, Infinity);
      upper.copy(p).addScalar(reach).sub(this.origin).divideScalar(this.cellSize).floor().min(dims);
      for (let z = lower.z; z <= upper.z && z < dims.z; z++) {
        for (let y = lower.y; y <= upper.y && y < dims.y; y++) {
          for (let x = lower.x; x <= upper.x && x < dims.x; x++) {
            const dx = Math.abs(this.origin.x + (x + .5) * this.cellSize - p.x);
            const dy = Math.abs(this.origin.y + (y + .5) * this.cellSize - p.y);
            const dz = Math.abs(this.origin.z + (z + .5) * this.cellSize - p.z);
            const nearest2 = Math.max(0, dx - this.cellSize / 2) ** 2 + Math.max(0, dy - this.cellSize / 2) ** 2 + Math.max(0, dz - this.cellSize / 2) ** 2;
            if (nearest2 >= reach * reach) continue;
            const strength = energy / (1 + dx * dx + dy * dy + dz * dz);
            const first = (x + dims.x * (y + dims.y * z)) * PER_CELL;
            let slot = first + PER_CELL - 1;
            if (strength <= strengths[slot]) continue;
            while (slot > first && strength > strengths[slot - 1]) {
              strengths[slot] = strengths[slot - 1]; ids[slot] = ids[slot - 1]; slot--;
            }
            strengths[slot] = strength; ids[slot] = index + 1;
          }
        }
      }
    }
    this.cells = texture(ids, count * 2, THREE.RGBAIntegerFormat, ids instanceof Uint16Array ? THREE.UnsignedShortType : THREE.UnsignedIntType);
    this.emitters = texture(data, data.length / 4, THREE.RGBAFormat, THREE.FloatType);
    this.uniforms = {
      fixtureCells: {value: this.cells}, fixtureSources: {value: this.emitters},
      fixtureOrigin: {value: this.origin}, fixtureGridSize: {value: dims}, fixtureCellSize: {value: this.cellSize}
    };
    this.update(0);
  }

  update(firstDynamic) {
    const pixels = this.emitters.image.data;
    let changed = false;
    for (let i = firstDynamic; i < this.sources.length; i++) {
      const {rgb, intensity} = this.sources[i], value = Math.fround(intensity);
      if (value === this.lastIntensities[i]) continue;
      this.lastIntensities[i] = value;
      const k = i * 8 + 4;
      pixels[k] = rgb.r * value; pixels[k + 1] = rgb.g * value; pixels[k + 2] = rgb.b * value;
      changed = true;
    }
    if (changed) this.emitters.needsUpdate = true;
  }

  apply(object) {
    object.traverse(node => {
      if (!node.isMesh) return;
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        if (!material.isMeshStandardMaterial || this.materials.has(material)) continue;
        const compile = material.onBeforeCompile, cacheKey = material.customProgramCacheKey;
        const originalKey = cacheKey.call(material);
        const release = () => {
          material.removeEventListener('dispose', release);
          material.onBeforeCompile = compile;
          material.customProgramCacheKey = cacheKey;
          this.materials.delete(material);
        };
        this.materials.set(material, release);
        material.addEventListener('dispose', release);
        material.onBeforeCompile = (shader, renderer) => {
          compile.call(material, shader, renderer);
          Object.assign(shader.uniforms, this.uniforms);
          shader.vertexShader = 'varying vec3 vFixturePosition;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + vertex);
          shader.fragmentShader = fragmentUniforms + shader.fragmentShader.replace('#include <lights_fragment_end>', fragmentLight + '\n#include <lights_fragment_end>');
        };
        material.customProgramCacheKey = () => originalKey + '/native-fixtures-1';
        material.needsUpdate = true;
      }
    });
  }

  dispose() {
    for (const [material, release] of this.materials) { release(); material.needsUpdate = true; }
    this.cells.dispose();
    this.emitters.dispose();
  }
}
