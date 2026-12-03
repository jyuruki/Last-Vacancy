import * as THREE from 'three';

// MotelAtlasTransit.cpp: TickAtlasTransit, MoveAtlasCabin and UseAtlasTransit.
// Native coordinates are centimetres, Z-up. Here positions are metres, Y-up;
// player.position is feet, rather than the native capsule centre (88 cm high).
const UP = new THREE.Vector3(0, 1, 0);
const IDENTITY = new THREE.Quaternion();
const clamp = THREE.MathUtils.clamp;
const smoothstep = t => t * t * (3 - 2 * t);
export const TRANSIT_DURATIONS = Object.freeze({ Inbetween: .66, Vertigo: 2.75, TerminalZero: 3.85 });

/** Explicit stationPosition/forward support native imports. Existing browser
 * fixtures point their model's +Z into the room and expose pos as an approach. */
export function transitStationTransform(item) {
  const position = item.stationPosition ? new THREE.Vector3().copy(item.stationPosition) : new THREE.Vector3();
  const forward = item.forward ? new THREE.Vector3().copy(item.forward) : new THREE.Vector3(0, 0, 1);
  if (!item.stationPosition) {
    if (item.model?.getWorldPosition) item.model.getWorldPosition(position);
    else position.copy(item.pos);
  }
  if (!item.forward && item.model?.getWorldDirection) item.model.getWorldDirection(forward);
  forward.y = 0;
  if (forward.lengthSq() < 1e-8) forward.set(0, 0, 1);
  forward.normalize();
  const right = new THREE.Vector3(-forward.z, 0, forward.x);
  return { position, forward, right, yaw: Math.atan2(-forward.x, -forward.z) };
}

function clearLanding(world, player, candidate, roomId, avoidEnemies = true) {
  const room = world.rooms[roomId];
  if (!room || !room.opened || world.roomAt(candidate)?.id !== roomId) return false;
  if (Math.abs(candidate.y - .06 - room.center.y) > .05) return false;
  if (!world.canMove(candidate.x, candidate.z, candidate.y, .41)) return false;
  return !avoidEnemies || !(player.director?.enemies || []).some(enemy => enemy.alive && enemy.position.distanceToSquared(candidate) < 3.15 ** 2);
}

/** Try the source's twelve landing positions, in the source's order. No
 * invulnerability or collision bypass is granted when a platform is occupied. */
export function findTransitLanding(world, destination, player) {
  const { position, forward, right } = transitStationTransform(destination);
  for (const ahead of [1.55, 2.8, 4.2, 5.6]) for (const side of [0, -1.4, 1.4]) {
    const candidate = position.clone().addScaledVector(forward, ahead).addScaledVector(right, side);
    candidate.y += .06;
    if (clearLanding(world, player, candidate, destination.roomId)) return candidate;
  }
  return null;
}

/**
 * new TransitRide(scene, world, item, game, game.time)
 *
 * Call update(dt,time,game) after applying the player's local walking delta.
 * While riding, bypass world floor/collider movement: this cabin supplies its
 * own moving floor and bounds. Keep look input, enemy updates and damage live.
 * update returns true at the original ride duration; then call dispose().
 * Fade the HUD from finishFadeFrom to zero over finishFadeDuration separately,
 * so that the end fade does not delay gameplay after the original arrival.
 */
export class TransitRide {
  constructor(scene, world, item, player, time) {
    if (!item?.destination) throw new Error('Open a second stop to connect this route.');
    this.scene = scene;
    this.world = world;
    this.item = item;
    this.destination = item.destination;
    this.venue = world.venue;
    this.duration = TRANSIT_DURATIONS[this.venue];
    if (!this.duration) throw new Error('This location has no passenger transit.');
    this.born = time;
    this.age = 0;
    this.source = transitStationTransform(item);
    this.target = transitStationTransform(this.destination);
    this.label = item.destinationLabel || world.rooms[this.destination.roomId]?.address || this.destination.label || 'Arrived';
    this.riding = false;
    this.finished = false;
    this.delivered = false;
    this.failed = false;
    this.disposed = false;
    this.fadeOpacity = 0;
    this.fadeColor = this.venue === 'Inbetween' ? 'rgb(121,112,151)' : 'rgb(15,24,31)';
    this.finishFadeFrom = .88;
    this.finishFadeDuration = .45;
    this.departureSound = this.venue === 'TerminalZero' ? 'RailChime' : this.venue === 'Vertigo' ? 'Door' : 'ServiceRing';
    this.arrivalSound = this.venue === 'TerminalZero' ? 'RailBrake' : 'Door';
    this.materials = new Map();
    this.cabin = null;
    this.previousCabin = new THREE.Vector3();
    this.start = this.source.position.clone();
    this.end = this.target.position.clone();
    if (this.venue === 'TerminalZero') {
      this.start.y -= 6.7;
      this.end.y -= 6.7;
      this.cabinYaw = -Math.atan2(this.end.z - this.start.z, this.end.x - this.start.x);
    } else {
      this.start.x = this.end.x = world.transitBankX ?? 109;
      this.start.y += .04;
      this.end.y += .04;
      this.cabinYaw = -Math.PI;
    }
    this.cabinRotation = new THREE.Quaternion().setFromAxisAngle(UP, this.cabinYaw);
    this.inverseRotation = this.cabinRotation.clone().invert();
    this.pathLength = this.start.distanceTo(this.end);
    this.position = this.start.clone();
    item.active = true;
    item.readyAt = time + 8;
  }

  _canBoard(player) {
    if (player.health <= 0) return false;
    const use = this.source.position.clone(); use.y += 1.12;
    const centre = player.position.clone(); centre.y += .88;
    return centre.distanceToSquared(use) < 3.2 ** 2;
  }

  _makeCabin() {
    this.cabin = new THREE.Group();
    this.cabin.name = this.venue === 'TerminalZero' ? 'Atlas train cabin' : 'Atlas passenger lift';
    this.cabin.quaternion.copy(this.cabinRotation);
    this.boxGeometry = new THREE.BoxGeometry(1, 1, 1);
    const panels = new Map();
    const colors = { steel: 0x576871, ink: 0x1c2b35, cream: 0xdcd6ba, lamp: 0xf8e0a0, seat: 0x226f6c };
    const panel = (p, size, color) => {
      if (!panels.has(color)) panels.set(color, []);
      panels.get(color).push({ position: new THREE.Vector3(p[0] / 100, p[2] / 100, p[1] / 100), scale: new THREE.Vector3(size[0] / 100, size[2] / 100, size[1] / 100) });
    };
    const train = this.venue === 'TerminalZero', L = train ? 228 : 116, W = 108;
    panel([0, 0, -8], [2 * L, 2 * W, 16], 'steel');
    panel([0, 0, 215], [2 * L, 2 * W, 15], 'cream');
    for (const side of [-1, 1]) {
      panel([side * L, 0, 106], [10, 2 * W, 216], 'ink');
      panel([side * (L - 6), 0, 125], [3, 90, 155], 'steel');
      panel([side * (L - 9), 0, 144], [2, 63, 52], 'ink');
      panel([0, W * side, 41], [2 * L, 9, 83], train ? 'seat' : 'steel');
      panel([0, W * side, 191], [2 * L, 9, 33], 'cream');
      panel([0, W * side, 89], [2 * L, 9, 5], 'lamp');
      for (let x = -L + 20; x < L; x += 83) panel([x, W * side, 135], [6, 9, 104], 'steel');
      if (train) {
        panel([0, side * (W - 18), 44], [L * 1.6, 31, 10], 'seat');
        panel([0, side * (W - 5), 64], [L * 1.6, 8, 36], 'seat');
      }
    }
    panel([0, 0, 204], [L * 1.4, 16, 4], 'lamp');
    const matrix = new THREE.Matrix4();
    for (const [color, parts] of panels) {
      const material = new THREE.MeshStandardMaterial({ color: colors[color], roughness: .72, metalness: .05 });
      this.materials.set(color, material);
      const mesh = new THREE.InstancedMesh(this.boxGeometry, material, parts.length);
      mesh.name = `Cabin ${color}`;
      parts.forEach((part, index) => mesh.setMatrixAt(index, matrix.compose(part.position, IDENTITY, part.scale)));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.cabin.add(mesh);
    }
    if (train) {
      this.tunnelBars = new THREE.InstancedMesh(this.boxGeometry, this.materials.get('lamp'), 10);
      this.tunnelBars.name = 'Passing tunnel lights';
      this.tunnelBars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Their compact positions change every frame; keep the ten ribs visible.
      this.tunnelBars.frustumCulled = false;
      this.cabin.add(this.tunnelBars);
    }
    const light = new THREE.PointLight(0xede2c9, 44, 6.1, 2);
    light.position.set(0, 1.8, 0);
    light.castShadow = false;
    this.cabin.add(light);
    this.scene.add(this.cabin);
  }

  _moveCabin(player) {
    if (!this.cabin) this._makeCabin();
    const phase = smoothstep(clamp((this.age - .42) / (this.duration - .80), 0, 1));
    this.position.lerpVectors(this.start, this.end, phase);
    this.cabin.position.copy(this.position);
    if (this.tunnelBars) {
      const matrix = new THREE.Matrix4(), size = new THREE.Vector3(.08, .59, .07);
      for (let i = 0; i < 10; i++) {
        const along = (.75 * (i % 5) + this.pathLength * (1 - phase)) % 3.75 - 1.875;
        matrix.compose(new THREE.Vector3(along, 1.34, i < 5 ? -1.46 : 1.46), IDENTITY, size);
        this.tunnelBars.setMatrixAt(i, matrix);
      }
      this.tunnelBars.instanceMatrix.needsUpdate = true;
    }
    if (!this.riding) {
      if (!this._canBoard(player)) return;
      this.riding = true;
      this.boardedAt = this.age;
      player.position.copy(this.position); player.position.y += .06;
      player.yaw = this.cabinYaw - Math.PI / 2;
      player.pitch = 0;
      player.velocity?.set(0, 0, 0);
    } else {
      const local = player.position.clone().sub(this.previousCabin).applyQuaternion(this.inverseRotation);
      const length = this.venue === 'TerminalZero' ? 1.7 : .65;
      local.x = clamp(local.x, -length, length);
      local.z = clamp(local.z, -.48, .48);
      local.y = clamp(local.y, .02, .35);
      player.position.copy(local.applyQuaternion(this.cabinRotation).add(this.position));
    }
    player.vertical = 0;
    player.grounded = true;
    this.previousCabin.copy(this.position);
  }

  _finish(player, time) {
    const landing = player.health > 0 && (this.riding || this._canBoard(player)) ? findTransitLanding(this.world, this.destination, player) : null;
    if (landing) {
      player.position.copy(landing);
      player.yaw = this.target.yaw;
      player.pitch = 0;
      this.delivered = true;
      if (this.venue === 'Inbetween') {
        this.world.mirrorTransit = { source: this.item, destination: this.destination, usedAt: time, nextFollowerAt: time + 1.45 };
      }
    } else if (this.riding) {
      const approach = this.source.position.clone().addScaledVector(this.source.forward, 1.66);
      approach.y += .12; // GetApproachLocation's centre is 100 cm, minus 88.
      if (this.world.canMove(approach.x, approach.z, approach.y, .32)) player.position.copy(approach);
      else if (this.world.spawn) player.position.copy(this.world.spawn);
      player.yaw = this.source.yaw;
      player.pitch = 0;
    }
    if (this.riding || this.delivered) {
      player.velocity?.set(0, 0, 0);
      player.vertical = 0;
      player.grounded = true;
    }
    this.failed = !this.delivered;
    this.finished = true;
    this.riding = false;
    this.item.active = false;
    this.fadeOpacity = this.finishFadeFrom;
    if (this.cabin) this.cabin.visible = false;
  }

  update(dt, time, player) {
    if (this.finished || this.disposed) return true;
    this.age = Math.max(this.age, Number.isFinite(time) ? time - this.born : this.age + Math.max(0, dt));
    const fadeIn = this.venue === 'Inbetween' ? .52 : .35;
    this.fadeOpacity = .88 * clamp(this.age / fadeIn, 0, 1);
    if (this.age >= this.duration) {
      this._finish(player, time);
      return true;
    }
    if (this.venue !== 'Inbetween' && this.age >= .40) this._moveCabin(player);
    if (this.riding) this.fadeOpacity = .88 * (1 - clamp((this.age - this.boardedAt) / .28, 0, 1));
    return false;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.item.active = false;
    this.riding = false;
    this.cabin?.removeFromParent();
    this.cabin?.traverse(object => { if (object.isInstancedMesh) object.dispose(); });
    this.boxGeometry?.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
  }
}
