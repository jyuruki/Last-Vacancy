import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FixtureLighting} from '../src/fixture-lighting.js';

const lamp = (x, y = 0, intensity = 75) => ({
  position: new THREE.Vector3(x, y, 0), reach: 550, rgb: new THREE.Color(1, .5, .25), intensity
});
function fixturesAt(field, x, y, z) {
  const p = new THREE.Vector3(x, y, z).sub(field.origin).divideScalar(field.cellSize).floor();
  const cell = p.x + field.dims.x * (p.y + field.dims.y * p.z);
  return [...field.cells.image.data.slice(8 * cell, 8 * cell + 8)].filter(Boolean);
}

test('distant rooms and tower floors retain their own authored light fixtures', () => {
  const sources = [lamp(0), lamp(55), lamp(55, 16)];
  const field = new FixtureLighting(sources);
  assert.deepEqual(fixturesAt(field, 0, 0, 0), [1]);
  assert.deepEqual(fixturesAt(field, 55, 0, 0), [2]);
  assert.deepEqual(fixturesAt(field, 55, 16, 0), [3]);
  const version = field.emitters.version;
  field.update(2);
  assert.equal(field.emitters.version, version);
  sources[2].intensity = 12;
  field.update(2);
  assert.equal(field.emitters.version, version + 1);
  assert.deepEqual([...field.emitters.image.data.slice(20, 23)], [12, 6, 3]);
  assert.deepEqual(fixturesAt(field, 55, 16, 0), [3]);
  field.dispose();
});

test('crowded and wide layouts bound per-surface work and world texture memory', () => {
  const lamps = Array.from({length: 40}, (_, i) => lamp(0, 0, i + 1));
  lamps.push(lamp(750, 100));
  const field = new FixtureLighting(lamps);
  assert.deepEqual(fixturesAt(field, 0, 0, 0), [40, 39, 38, 37, 36, 35, 34, 33]);
  assert.deepEqual(fixturesAt(field, 750, 100, 0), [41]);
  assert.ok(field.cells.image.data.byteLength <= 2 * 1024 * 1024 + 2048);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  const original = mesh.material.onBeforeCompile;
  field.apply(mesh);
  const key = mesh.material.customProgramCacheKey();
  field.apply(mesh);
  assert.equal(mesh.material.customProgramCacheKey(), key);
  mesh.material.dispose();
  assert.equal(mesh.material.onBeforeCompile, original);
  assert.equal(field.materials.size, 0);
  field.dispose();
  mesh.geometry.dispose();
});

test('equipment can move between tracked and flat views without retaining fixture uniforms', () => {
  const field = new FixtureLighting([lamp(0)]);
  const mount = new THREE.Group();
  const material = new THREE.MeshStandardMaterial();
  const model = new THREE.Mesh(new THREE.BoxGeometry(), material);
  mount.add(model);
  const original = material.onBeforeCompile, key = material.customProgramCacheKey();
  field.apply(mount);
  assert.notEqual(material.onBeforeCompile, original);
  const appliedVersion = material.version;
  field.remove(mount);
  assert.equal(material.onBeforeCompile, original);
  assert.equal(material.customProgramCacheKey(), key);
  assert.ok(material.version > appliedVersion);
  assert.equal(field.materials.size, 0);
  field.apply(mount);
  field.dispose();
  assert.equal(material.onBeforeCompile, original);
  material.dispose();
  model.geometry.dispose();
});

test('mobile characters keep readable highlights without changing the room or original headset shaders',()=>{
  for(const softActors of [true,false]){
    const field=new FixtureLighting([lamp(0)],{softActors});
    for(const Model of [THREE.SkinnedMesh,THREE.Mesh]){
      const node=new Model(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());
      const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <lights_fragment_end>'};
      field.apply(node);node.material.onBeforeCompile(shader);
      const soft=!!(node.isSkinnedMesh&&softActors);
      assert.equal(shader.fragmentShader.includes('#define LV_SOFT_ACTORS'),soft);
      assert.equal(node.material.customProgramCacheKey().endsWith('/actor-1'),soft);
      node.material.dispose();node.geometry.dispose();
    }
    assert.equal(field.materials.size,0);field.dispose();
  }
});
