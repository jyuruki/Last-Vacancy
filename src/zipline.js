import * as THREE from 'three';
import { nativePosition, nativeQuaternion } from './native-collision.js';

// Source: AMotelRoom::BoardZipline and UMotelZipRider. Input line records keep
// native centimetres/Z-up; the ride exposes browser metres/Y-up feet positions.
export function ziplineDefinition(world, item) {
  const socket = item.socket ?? item.ziplineSocket;
  if (!Number.isInteger(socket) || socket < 0) return null;
  const line = item.zipline || world.nativeData?.ziplines?.[Math.floor(socket / 2)];
  if (!line || line.feet?.length !== 2 || line.cable?.length < 2) return null;
  return { line, socket, end: socket % 2 };
}

export function ziplineConnected(world, item) {
  const definition = ziplineDefinition(world, item);
  return !!definition && definition.line.areas.every(id => world.rooms[id]?.opened);
}

export function ziplinePrompt(world, item) {
  const definition = ziplineDefinition(world, item);
  if (!definition) return 'Rescue line unavailable';
  const name = definition.line.names[1 - definition.end];
  return ziplineConnected(world, item) ? `Ride zipline to ${name}` : `Open the trail to ${name} to use this zipline`;
}

export function canBoardZipline(world, item, actor) {
  const definition = ziplineDefinition(world, item);
  if (!definition || !ziplineConnected(world, item) || !(actor.health > 0) || actor.transit?.riding || actor.zipRide?.riding) return false;
  const foot = nativePosition(definition.line.feet[definition.end]), delta = actor.position.clone().sub(foot);
  const halfHeight = actor.capsuleHalfHeight ?? (actor.type ? .87 : .88);
  return delta.x * delta.x + delta.z * delta.z <= 2.46 ** 2 && Math.abs(delta.y + halfHeight) <= 2.05;
}

export class NativeZiplineRide {
  constructor(scene, world, item, actor, time) {
    const definition = ziplineDefinition(world, item);
    if (!definition || !canBoardZipline(world, item, actor)) throw new Error(ziplinePrompt(world, item));
    const { line, end } = definition;
    this.started = time; this.finished = false; this.failed = false; this.delivered = false;
    this.riding = true; this.locksMovement = true; this.kind = 'zipline'; this.disposed = false;
    this.label = `Rescue line · ${line.names[1 - end]}`;
    this.departureSound = 'Pump'; this.departureVolume = .34; this.departurePitch = .87;
    this.arrivalSound = 'Empty'; this.arrivalVolume = .29; this.arrivalPitch = .72;
    this.fadeOpacity = 0; this.finishFadeFrom = 0; this.finishFadeDuration = 0;
    const cable = line.cable.map(point => nativePosition(point).add(new THREE.Vector3(0, -2.06, 0)));
    if (end) cable.reverse();
    this.route = [actor.position.clone(), ...cable, nativePosition(line.feet[1 - end]).add(new THREE.Vector3(0, .03, 0))];
    this.distances = [0];
    for (let i = 1; i < this.route.length; i++) this.distances.push(this.distances[i - 1] + this.route[i].distanceTo(this.route[i - 1]));
    this.length = this.distances[this.distances.length - 1]; this.duration = Math.max(1, this.length / 23.5);
    this.position = actor.position.clone(); actor.velocity?.set(0, 0, 0); actor.vertical = 0;
    this.trolley = scene ? this._trolley(scene) : null;
    this.update(0, time, actor);
  }

  _trolley(scene) {
    const group = new THREE.Group(); group.name = 'Source rescue-line trolley'; scene.add(group);
    this.geometry = { box: new THREE.BoxGeometry(1, 1, 1), cylinder: new THREE.CylinderGeometry(.5, .5, 1, 16) };
    this.material = new THREE.MeshStandardMaterial({ color: 0xd3d3d3, roughness: .6, metalness: .3 });
    const piece = (kind, position, size, rotation = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(this.geometry[kind], this.material); mesh.position.copy(nativePosition(position)); mesh.scale.copy(nativePosition(size)); mesh.quaternion.copy(nativeQuaternion(...rotation)); group.add(mesh);
    };
    for (const x of [-10, 10]) piece('cylinder', [x, 0, 6], [15, 15, 7], [0, 0, 90]);
    for (const y of [-6, 6]) piece('box', [0, y, 0], [31, 3, 17]);
    piece('box', [0, 0, -16], [4, 4, 26]); piece('cylinder', [0, 0, -29], [4, 4, 41], [0, 0, 90]);
    return group;
  }

  update(_dt, time, actor) {
    if (this.finished) return true;
    const t = THREE.MathUtils.clamp((time - this.started) / this.duration, 0, 1), ramp = .10;
    const unit = t < ramp ? t * t / (2 * ramp) : t > 1 - ramp ? (1 - ramp) - (1 - t) ** 2 / (2 * ramp) : t - .5 * ramp;
    const travel = this.length * unit / (1 - ramp);
    let index = 1; while (index < this.distances.length - 1 && this.distances[index] < travel) index++;
    const alpha = THREE.MathUtils.clamp((travel - this.distances[index - 1]) / Math.max(.0001, this.distances[index] - this.distances[index - 1]), 0, 1);
    this.position.copy(this.route[index - 1]).lerp(this.route[index], alpha);
    actor.position.copy(this.position); actor.velocity?.set(0, 0, 0); actor.vertical = 0;
    const along = this.route[index].clone().sub(this.route[index - 1]);
    if (along.x * along.x + along.z * along.z > .0005) {
      if (this.trolley) this.trolley.rotation.y = Math.atan2(-along.z, along.x);
      if (actor.type && actor.alive !== false && actor.group) actor.group.rotation.y = Math.atan2(along.x, along.z);
    }
    if (this.trolley) this.trolley.position.copy(this.position).add(new THREE.Vector3(0, 2.06, 0));
    if (t >= 1) { this.finished = this.delivered = true; this.riding = false; actor.grounded = false; if (this.trolley) this.trolley.visible = false; }
    return this.finished;
  }

  dispose() {
    if (this.disposed) return; this.disposed = true;
    this.trolley?.removeFromParent(); this.geometry?.box.dispose(); this.geometry?.cylinder.dispose(); this.material?.dispose();
  }
}
