import * as THREE from 'three';
import { nativePosition, nativeQuaternion } from './native-collision.js';
import { createGun } from './models.js';
import { WEAPONS, WEAPON_BY_ID } from './data.js';

const ZERO = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const CONCOURSE = new Set(['CourtService', 'MarketDelivery', 'EventQueue']);
const clamp = THREE.MathUtils.clamp;
const smooth = (a, b, value) => { const t = clamp((value - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const interp = (from, to, dt, speed) => from + (to - from) * clamp(dt * speed, 0, 1);
const matrixFor = shape => new THREE.Matrix4().compose(nativePosition(shape.slice(2, 5)), nativeQuaternion(shape[8], shape[9], shape[10]), nativePosition(shape.slice(5, 8)));
const color = rgb => new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);

function primitives(world) {
  if (!world._nativeStationGeometries) {
    world._nativeStationGeometries = [new THREE.BoxGeometry(1, 1, 1), new THREE.CylinderGeometry(.5, .5, 1, 16), new THREE.SphereGeometry(.5, 16, 12)];
    for (const geometry of world._nativeStationGeometries) world._geometries?.add(geometry);
  }
  return world._nativeStationGeometries;
}

/** Render captured DrawStation source output, then run its original animation.
 * Captured part positions are in station-local cm with their initial mechanism
 * transforms already included. Only the mechanism transform is inverted when
 * attaching those parts, so hinges and moving text retain the native pivots.
 */
export function buildNativeStationArt(world, raw, item) {
  if (!raw.art) return null;
  const art = raw.art, room = world.rooms[raw.room], parent = room?.group || world.group;
  const root = new THREE.Group(); root.name = `Source station: ${raw.id}`;
  root.position.copy(nativePosition(raw.position)).sub(room?.center || ZERO); root.quaternion.copy(nativeQuaternion(0, raw.yaw || 0, 0)); parent.add(root);
  const moving = new THREE.Group(); moving.name = 'Original mechanism';
  moving.position.copy(nativePosition(art.moving?.position || [0, 0, 0])); moving.quaternion.copy(nativeQuaternion(...(art.moving?.rotation || [0, 0, 0]))); root.add(moving);
  moving.updateMatrix(); const movingInitialInverse = moving.matrix.clone().invert();
  const prize = new THREE.Group(); prize.name = 'Original reward display'; prize.position.copy(nativePosition(art.weaponMount || [0, 0, 0])); root.add(prize);
  const geometry = primitives(world), buckets = new Map(), belts = [], ownedGeometry = new Set(), colliders = [], lightRecords = [];
  let gateRecord = null, display = null, lastCaption = null, lastAnim = 0, rewardId = '', rewardTuned = false, reward = null, disposed = false;
  item.colliders ||= [];

  function parentFor(group) { return group === 'moving' ? moving : group === 'prize' ? prize : root; }
  function localMatrix(shape) { const matrix = matrixFor(shape); return shape[14] === 'moving' ? movingInitialInverse.clone().multiply(matrix) : matrix; }
  function putCollider(record, matrix) {
    const position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3(); matrix.decompose(position, rotation, scale);
    const half = new THREE.Vector3(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z)).multiplyScalar(.5);
    const bounds = new THREE.Box3(new THREE.Vector3(-.5, -.5, -.5), new THREE.Vector3(.5, .5, .5)).applyMatrix4(matrix);
    record.position = position; record.half = half; record.quaternion = rotation; record.min = bounds.min; record.max = bounds.max;
  }
  root.updateWorldMatrix(true, true);
  for (const shape of art.shapes || []) {
    const [type, finish] = shape, group = shape[14] || '', target = parentFor(group), matrix = localMatrix(shape), visible = type !== 3 && shape[13] !== false;
    if (shape[11]) {
      // A door has one moving (or pawn-only root) gate, plus any fixed jambs.
      // The shared door collider is updated below; do not add a second slab.
      const isGate = raw.kind === 1 && !gateRecord && (group === 'moving' || !visible);
      if (isGate) {
        const collider = item.door.collider; collider.nativeShape = type; collider.roomId = raw.room;
        gateRecord = { collider, target, local: matrix.clone() };
        putCollider(collider, new THREE.Matrix4().multiplyMatrices(target.matrixWorld, matrix));
      } else {
        const collider = { enabled: true, nativeShape: type, roomId: raw.room };
        putCollider(collider, new THREE.Matrix4().multiplyMatrices(target.matrixWorld, matrix));
        world.colliders.push(collider); colliders.push(collider); item.colliders.push(collider);
      }
    }
    if (!visible || !geometry[type]) continue;
    const belt = raw.kind === 1 && CONCOURSE.has(raw.item) && group === 'moving' && type === 0 && Math.abs(shape[5] - 1.5) < .001 && Math.abs(shape[7] - 5.7) < .001;
    if (belt) {
      const mesh = new THREE.Mesh(geometry[type], world.nativePalette[finish]); matrix.decompose(mesh.position, mesh.quaternion, mesh.scale); target.add(mesh); belts.push(mesh); continue;
    }
    const material = world._batchPalette?.[finish] || world.nativePalette[finish];
    const key = `${group}:${type}:${material.id}`;
    if (!buckets.has(key)) buckets.set(key, { target, type, material, parts: [] });
    buckets.get(key).parts.push({ matrix, finish });
  }
  for (const { target, type, material, parts } of buckets.values()) {
    const mesh = new THREE.InstancedMesh(geometry[type], material, parts.length);
    parts.forEach(({matrix, finish}, index) => {
      mesh.setMatrixAt(index, matrix);
      if (world._batchPalette) mesh.setColorAt(index, world.nativePalette[finish].color);
    });
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); target.add(mesh);
  }
  for (const source of art.meshes || []) {
    const mesh = world._nativeMesh(source, root, ZERO); if (!mesh) continue;
    ownedGeometry.add(mesh.geometry);
    if (source.group === 'moving') { moving.attach(mesh); mesh.matrixAutoUpdate = false; }
    else if (source.group === 'prize') { prize.attach(mesh); mesh.matrixAutoUpdate = false; }
  }
  for (const source of art.texts || []) {
    const mesh = world._nativeText(source, root, ZERO); if (!mesh) continue;
    ownedGeometry.add(mesh.geometry);
    if (source.group === 'moving') moving.attach(mesh); else if (source.group === 'prize') prize.attach(mesh);
    const isDisplay = raw.kind === 2 && source.text === 'OFFLINE' || raw.kind === 4 && source.text === '950 PTS' || (raw.kind === 5 || raw.kind === 6) && source.text === '';
    if (isDisplay) { mesh.userData.dynamicCaption = true; display = { mesh, source }; }
  }
  root.updateWorldMatrix(true, true);
  for (const source of art.lights || []) {
    const record = { ...source, position: nativePosition(source.position).applyMatrix4(root.matrixWorld), rgb: color(source.color), room: raw.room };
    (world._sourceLights ||= []).push(record); lightRecords.push(record);
  }

  function caption(text) {
    if (!display || text === lastCaption) return; lastCaption = text;
    const { mesh, source } = display, canvas = mesh.material.map.image, context = canvas.getContext('2d'), lines = String(text).split('\n');
    context.font = '600 72px Arial,sans-serif'; const width = Math.min(4096, Math.max(64, ...lines.map(line => context.measureText(line).width + 12)));
    canvas.width = Math.ceil(width); canvas.height = lines.length * 86;
    context.font = '600 72px Arial,sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = `rgb(${source.color.join(',')})`;
    lines.forEach((line, index) => context.fillText(line, canvas.width / 2, 86 * (index + .5)));
    const height = source.height / 100 * lines.length, next = new THREE.PlaneGeometry(height * canvas.width / canvas.height, height);
    ownedGeometry.delete(mesh.geometry); world._geometries?.delete(mesh.geometry); mesh.geometry.dispose(); mesh.geometry = next; ownedGeometry.add(next); world._geometries?.add(next); mesh.material.map.needsUpdate = true;
  }
  function setReward(id, tuned = false) {
    if (id === rewardId && tuned === rewardTuned) return;
    rewardId = id; rewardTuned = tuned; prize.userData.weaponId = id; prize.userData.tuned = tuned;
    if (reward) { reward.removeFromParent(); reward.userData.dispose?.(); reward = null; }
    if (typeof document === 'undefined' || !WEAPON_BY_ID[id]) return;
    reward = createGun(id, 'default', { packed: tuned });
    // Every converted GLB faces -Z. Source display models face native +Y,
    // across the mounting board, after the original per-model facing correction.
    reward.rotation.y = Math.PI;
    reward.scale.setScalar(id === 'Pistol' || id === 'Magnum' ? 1.45 : 1);
    const bounds = new THREE.Box3().setFromObject(reward), center = bounds.getCenter(new THREE.Vector3());
    reward.position.copy(center).negate().add(new THREE.Vector3(0, .05, 0)); prize.add(reward);
    world.fixtureLighting?.apply(reward);
  }
  if (raw.kind === 3) setReward(raw.item);
  if (raw.kind === 4 || raw.kind === 6) prize.visible = false;

  const tape=world.mobileView?.belts(world,moving,belts);
  let gatePose;
  function updateDoor(time) {
    const door = item.door, age = Math.max(0, time - (door.openedAt ?? (door.opened ? -Infinity : -100))), t = door.opened ? smooth(0, .9, age) : 0;
    if (world.mobileView && t === gatePose) return;
    gatePose=t;
    let cutoff = .88;
    moving.scale.copy(ONE); moving.quaternion.identity();
    if (belts.length) {
      const end = Math.max(.45, raw.apertureHalfWidth / 100 - .1), span = end * 2 / belts.length, spool = 1 - smooth(0, .56, t);
      belts.sort((a, b) => a.userData.sourceY - b.userData.sourceY);
      belts.forEach((belt, index) => { belt.scale.set(.015, .057, Math.max(.0005, span * spool)); belt.position.set(0, .85, -end + span * (index + spool * .5)); });
      tape?.update();
      moving.position.set(0, -1.32 * smooth(.52, 1, t), 0); moving.visible = t < 1; cutoff = .83;
    } else if (raw.item === 'TrailGate') {
      moving.scale.set(1, 1 - .78 * t, 1 - .995 * t); moving.position.copy(nativePosition([0, 190 * t, (raw.trailFootHeights?.[2] || 0) * t])); moving.visible = t < 1; cutoff = .83;
    } else if (raw.apertureHalfWidth > 0) {
      const rope = raw.item === 'MallEscalator'; if (rope) moving.scale.set(1, 1, 1 - .995 * t);
      moving.position.copy(nativePosition([0, raw.apertureHalfWidth * t * (rope ? .99 : 1.12), 0])); moving.visible = t < 1; cutoff = .86;
    } else if (raw.item === 'Swing') {
      const hinge = new THREE.Vector3(0, 0, 1.01), rotation = nativeQuaternion(0, -94 * t, 0);
      moving.quaternion.copy(rotation); moving.position.copy(hinge).sub(hinge.clone().applyQuaternion(rotation)); moving.visible = true;
    } else {
      moving.position.copy(nativePosition(raw.item === 'Lattice' || raw.item === 'Chain' ? [0, 214 * t, 0] : [0, 0, 246 * t])); moving.visible = t < 1;
    }
    door.collider.enabled = t <= cutoff; root.updateWorldMatrix(true, true);
    if (gateRecord) putCollider(gateRecord.collider, new THREE.Matrix4().multiplyMatrices(gateRecord.target.matrixWorld, gateRecord.local));
    lastAnim = t;
  }
  for (const belt of belts) belt.userData.sourceY = belt.position.z;

  function update(dt, time) {
    if (disposed) return;
    if (raw.kind === 1) { updateDoor(time); return; }
    const active = !!item.active, started = item.machineState?.started ?? item.started ?? -100, age = Math.max(0, time - started);
    if (raw.kind === 2) {
      moving.quaternion.copy(nativeQuaternion(active ? THREE.MathUtils.lerp(-38, 46, smooth(0, .5, age)) : -38, 0, 0)); caption(world.powered ? 'ONLINE' : 'OFFLINE');
    } else if (raw.kind === 4) {
      lastAnim = interp(Math.max(0, lastAnim), active ? 1 : 0, dt, 7); moving.quaternion.copy(nativeQuaternion(93 * lastAnim, 0, 0)); prize.visible = active;
      let text = '950 PTS';
      if (active) {
        const rolling = age < 1.85, id = rolling ? WEAPONS[Math.floor(14 * age - 2.2 * age * age) % WEAPONS.length].id : item.machineState?.reward;
        if (id) setReward(id);
        prize.position.copy(nativePosition([5, 0, 81 + 40 * smooth(0, .44, age) + 2.5 * Math.sin(age * 3)])); prize.quaternion.copy(nativeQuaternion(0, rolling ? Math.sin(age * 11) * 18 : 11 + 3 * Math.sin(age * 1.4), 5));
        text = rolling ? 'DRAWING...' : (WEAPON_BY_ID[id]?.name || '').toUpperCase();
      }
      caption(text); for (const lamp of lightRecords) lamp.intensity = active ? 19 + 1.5 * Math.sin(age * 3) : 3;
    } else if (raw.kind === 6) {
      const ready = active && age >= 2.5, hatch = active && (age < .8 || age > 2.02) ? 1 : 0;
      lastAnim = interp(Math.max(0, lastAnim), hatch, dt, 9); moving.position.copy(nativePosition([62, 0, 112 + 52 * lastAnim]));
      prize.visible = active && (age < .7 || age > 2.15);
      if (prize.visible) {
        if (item.machineState?.reward) setReward(item.machineState.reward, ready);
        const out = age < .7 ? 1 - smooth(0, .7, age) : smooth(2.15, 2.5, age); prize.position.copy(nativePosition([42 + 49 * out, 0, 92]));
      }
      caption(active ? ready ? 'COLLECT' : 'WORKING' : world.powered ? 'READY' : 'NO POWER');
      for (const lamp of lightRecords) lamp.intensity = active ? 45 + 9 * Math.sin(age * 9) : world.powered ? 27 : 3;
    } else if (raw.kind === 5) {
      const dispense = started > 0 && age < 1.25 ? Math.sin(Math.PI * age / 1.25) : 0;
      moving.position.copy(nativePosition([49 + 15 * dispense, -13, 73 - 9 * dispense]));
      const powered = world.powered || (!world.mobileView && raw.item === 'Revive'); caption(powered ? world.mobileView ? 'READY' : `${raw.price} PTS` : 'NO POWER'); for (const lamp of lightRecords) lamp.intensity = powered ? 11 : 1.5;
    } else if (raw.kind === 3) prize.position.copy(nativePosition([13 + (started > 0 && age < .45 ? 12 * Math.sin(Math.PI * age / .45) : 0), 0, 108]));
  }
  update(0, world._time || 0);

  return {
    root, moving, prize, colliders, belts, update,
    dispose() {
      if (disposed) return; disposed = true; root.removeFromParent(); reward?.userData.dispose?.();tape?.dispose();
      for (const collider of colliders) collider.enabled = false;
      if (gateRecord) gateRecord.collider.enabled = false;
      for (const owned of ownedGeometry) { world._geometries?.delete(owned); owned.dispose(); }
      const lights = new Set(lightRecords); world._sourceLights = (world._sourceLights || []).filter(light => !lights.has(light));
    },
  };
}
