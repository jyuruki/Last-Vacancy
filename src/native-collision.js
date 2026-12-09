import * as THREE from 'three';

// Native snapshots use centimetres and Z up. The browser uses metres and Y up.
// The same helpers are shared by drawing and collision so rotated walls agree.
export function nativePosition(value, target = new THREE.Vector3()) {
  return target.set(value?.[0] / 100 || 0, value?.[2] / 100 || 0, value?.[1] / 100 || 0);
}
export function nativeQuaternion(pitch = 0, yaw = 0, roll = 0) {
  const p = pitch * Math.PI / 180, y = yaw * Math.PI / 180, r = roll * Math.PI / 180;
  const cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y), cr = Math.cos(r), sr = Math.sin(r);
  const x = new THREE.Vector3(cp * cy, sp, cp * sy);
  const z = new THREE.Vector3(sr * sp * cy - cr * sy, -sr * cp, sr * sp * sy + cr * cy);
  const up = new THREE.Vector3(-(cr * sp * cy + sr * sy), cr * cp, cy * sr - cr * sp * sy);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z));
}
const axes = ['x', 'y', 'z'];
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const HORIZONTAL = [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1)];
const planar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const copy = p => p?.clone ? p.clone() : new THREE.Vector3(p.x, p.y, p.z);
const clamp = THREE.MathUtils.clamp;
const append = (out, point) => { if (!out.length || out[out.length - 1].distanceToSquared(point) > .0004) out.push(point.clone()); };

function withinNativeFootprint(points,position) {
  let inside=false;
  const x=position.x*100,y=position.z*100;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}

function primitive(type, position, half, quaternion, reference = null) {
  const rotation = new THREE.Matrix4().makeRotationFromQuaternion(quaternion), e = rotation.elements;
  const extent = new THREE.Vector3(Math.abs(e[0]) * half.x + Math.abs(e[4]) * half.y + Math.abs(e[8]) * half.z,
    Math.abs(e[1]) * half.x + Math.abs(e[5]) * half.y + Math.abs(e[9]) * half.z,
    Math.abs(e[2]) * half.x + Math.abs(e[6]) * half.y + Math.abs(e[10]) * half.z);
  return { type, position, half, quaternion, inverse: quaternion.clone().invert(), reference,
    min: position.clone().sub(extent), max: position.clone().add(extent) };
}
function segmentBoxDistanceSq(a, b, half) {
  const delta = b.clone().sub(a), cuts = [0, 1];
  for (const axis of axes) if (Math.abs(delta[axis]) > 1e-10) for (const side of [-1, 1]) {
    const t = (side * half[axis] - a[axis]) / delta[axis];
    if (t > 0 && t < 1) cuts.push(t);
  }
  cuts.sort((x, y) => x - y);
  const distance = t => axes.reduce((sum, axis) => sum + Math.max(0, Math.abs(a[axis] + delta[axis] * t) - half[axis]) ** 2, 0);
  let best = Math.min(distance(0), distance(1));
  for (let i = 1; i < cuts.length && best > 1e-12; i++) {
    const lo = cuts[i - 1], hi = cuts[i], mid = (lo + hi) / 2;
    let aa = 0, bb = 0;
    for (const axis of axes) {
      const value = a[axis] + delta[axis] * mid;
      if (Math.abs(value) <= half[axis]) continue;
      const offset = a[axis] - Math.sign(value) * half[axis];
      aa += delta[axis] ** 2; bb += delta[axis] * offset;
    }
    best = Math.min(best, distance(aa > 0 ? clamp(-bb / aa, lo, hi) : mid));
  }
  return best;
}
function ellipsoidDistanceSq(point, radii, selected = axes) {
  if (selected.reduce((s, axis) => s + (point[axis] / radii[axis]) ** 2, 0) <= 1) return 0;
  let lo = 0, hi = Math.max(...selected.map(axis => Math.abs(point[axis]) * radii[axis])) * 2 + 1;
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    const value = selected.reduce((s, axis) => s + (radii[axis] * point[axis] / (mid + radii[axis] ** 2)) ** 2, 0);
    if (value > 1) lo = mid; else hi = mid;
  }
  const lambda = (lo + hi) / 2;
  return selected.reduce((s, axis) => s + (point[axis] - radii[axis] ** 2 * point[axis] / (lambda + radii[axis] ** 2)) ** 2, 0);
}
function capsulePrimitiveDistanceSq(shape, a, b) {
  const start = a.clone().sub(shape.position).applyQuaternion(shape.inverse), end = b.clone().sub(shape.position).applyQuaternion(shape.inverse);
  if (shape.type === 0 || shape.type === 3) return segmentBoxDistanceSq(start, end, shape.half);
  const evaluate = t => {
    const point = start.clone().lerp(end, t);
    return shape.type === 1 ? ellipsoidDistanceSq(point, shape.half, ['x', 'z']) + Math.max(0, Math.abs(point.y) - shape.half.y) ** 2 : ellipsoidDistanceSq(point, shape.half);
  };
  let lo = 0, hi = 1;
  for (let i = 0; i < 22; i++) {
    const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
    if (evaluate(a) < evaluate(b)) hi = b; else lo = a;
  }
  return Math.min(evaluate(0), evaluate(1), evaluate((lo + hi) / 2));
}
function rayPrimitive(shape, origin, direction, limit) {
  const p = origin.clone().sub(shape.position).applyQuaternion(shape.inverse), d = direction.clone().applyQuaternion(shape.inverse), h = shape.half;
  let distance = Infinity, normal = new THREE.Vector3();
  if (shape.type === 0 || shape.type === 3) {
    let lo = -Infinity, hi = Infinity, nearAxis = 'x', farAxis = 'x', nearSign = 1, farSign = -1;
    for (const axis of axes) {
      if (Math.abs(d[axis]) < 1e-10) { if (Math.abs(p[axis]) > h[axis] + 1e-8) return null; continue; }
      const a = (-h[axis] - p[axis]) / d[axis], b = (h[axis] - p[axis]) / d[axis];
      if (Math.min(a, b) > lo) { lo = Math.min(a, b); nearAxis = axis; nearSign = d[axis] > 0 ? -1 : 1; }
      if (Math.max(a, b) < hi) { hi = Math.max(a, b); farAxis = axis; farSign = d[axis] > 0 ? 1 : -1; }
      if (lo > hi || hi < 0) return null;
    }
    distance = lo >= 0 ? lo : hi;
    normal[lo >= 0 ? nearAxis : farAxis] = lo >= 0 ? nearSign : farSign;
  } else {
    const selected = shape.type === 1 ? ['x', 'z'] : axes;
    const a = selected.reduce((sum, axis) => sum + (d[axis] / h[axis]) ** 2, 0);
    const b = selected.reduce((sum, axis) => sum + 2 * p[axis] * d[axis] / h[axis] ** 2, 0);
    const c = selected.reduce((sum, axis) => sum + (p[axis] / h[axis]) ** 2, 0) - 1;
    const discriminant = b * b - 4 * a * c;
    if (a > 1e-12 && discriminant >= 0) for (const t of [(-b - Math.sqrt(discriminant)) / (2 * a), (-b + Math.sqrt(discriminant)) / (2 * a)]) {
      if (t < 0 || t >= distance || (shape.type === 1 && Math.abs(p.y + d.y * t) > h.y)) continue;
      distance = t; normal.set(0, 0, 0);
      for (const axis of selected) normal[axis] = (p[axis] + d[axis] * t) / h[axis] ** 2;
    }
    if (shape.type === 1 && Math.abs(d.y) > 1e-10) for (const side of [-1, 1]) {
      const t = (side * h.y - p.y) / d.y;
      if (t >= 0 && t < distance && ((p.x + d.x * t) / h.x) ** 2 + ((p.z + d.z * t) / h.z) ** 2 <= 1) { distance = t; normal.set(0, side, 0); }
    }
  }
  return distance >= 0 && distance <= limit ? { distance, normal: normal.normalize().applyQuaternion(shape.quaternion) } : null;
}
function segmentDistanceSq(p1, q1, p2, q2) {
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2);
  const a = d1.lengthSq(), e = d2.lengthSq(), f = d2.dot(r);
  let s = 0, t = 0;
  if (a <= 1e-12 && e <= 1e-12) return r.lengthSq();
  if (a <= 1e-12) t = clamp(f / e, 0, 1);
  else {
    const c = d1.dot(r);
    if (e <= 1e-12) s = clamp(-c / a, 0, 1);
    else {
      const b = d1.dot(d2), denominator = a * e - b * b;
      if (denominator !== 0) s = clamp((b * f - c * e) / denominator, 0, 1);
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  return p1.clone().addScaledVector(d1, s).distanceToSquared(p2.clone().addScaledVector(d2, t));
}
function capsuleTriangleDistanceSq(triangle, a, b) {
  const direction = b.clone().sub(a), length = direction.length(), hit = new THREE.Vector3();
  if (length > 0 && new THREE.Ray(a, direction.divideScalar(length)).intersectTriangle(triangle.a, triangle.b, triangle.c, false, hit) && hit.distanceTo(a) <= length) return 0;
  const tri = triangle.triangle;
  let best = Math.min(tri.closestPointToPoint(a, new THREE.Vector3()).distanceToSquared(a), tri.closestPointToPoint(b, new THREE.Vector3()).distanceToSquared(b));
  for (const edge of [[triangle.a, triangle.b], [triangle.b, triangle.c], [triangle.c, triangle.a]]) best = Math.min(best, segmentDistanceSq(a, b, ...edge));
  return best;
}

function rectangleBlocks(a, b, low, high, margin) {
  let enter = 0, exit = 1;
  for (const axis of ['x', 'z']) {
    const delta = b[axis] - a[axis], min = low[axis] - margin, max = high[axis] + margin;
    if (Math.abs(delta) < 1e-9) { if (a[axis] < min || a[axis] > max) return false; continue; }
    const t = (min - a[axis]) / delta, u = (max - a[axis]) / delta;
    enter = Math.max(enter, Math.min(t, u)); exit = Math.min(exit, Math.max(t, u));
    if (enter > exit) return false;
  }
  return true;
}
function massBlocks(a, b, polygon, margin) {
  let enter = 0, exit = 1;
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i], q = polygon[(i + 1) % polygon.length], dx = q.x - p.x, dz = q.z - p.z, length = Math.hypot(dx, dz);
    if (length < 1e-8) continue;
    const nx = dz / length, nz = -dx / length;
    const offset = nx * (a.x - p.x) + nz * (a.z - p.z) - margin, travel = nx * (b.x - a.x) + nz * (b.z - a.z);
    if (Math.abs(travel) < 1e-9) { if (offset > 0) return false; continue; }
    const cut = -offset / travel;
    if (travel < 0) enter = Math.max(enter, cut); else exit = Math.min(exit, cut);
    if (enter > exit) return false;
  }
  return true;
}

export class NativeCollision {
  constructor(data, world) {
    this.data = data; this.world = world; this.cell = 5.12; this.shapes = []; this.bins = new Map(); this.grids = new Map(); this.gateShapes = new WeakMap(); this.bounds = new THREE.Box3(); this.dynamicCount = 0;
    this.meshes = []; this.meshBins = new Map(); this.triangleCount = 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    this.triangleScratch = { type: 'triangle', a, b, c, triangle: new THREE.Triangle(a, b, c), min: new THREE.Vector3(), max: new THREE.Vector3() };
    this.rooms = (data.rooms || []).map(room => ({ ...room, center: nativePosition(room.center), half: [room.half[0] / 100, room.half[1] / 100], height: room.height / 100 }));
    this.passages = (data.passages || []).map((passage, id) => {
      const path=passage.path.map(p=>nativePosition(p));
      const normal=passage.navigationOnly?path[path.length-1].clone().sub(path[0]).setY(0).normalize():HORIZONTAL[passage.side].clone();
      return {...passage,id,path,width:passage.width/100,widths:passage.widths.map(w=>w/100),gateDepth:passage.gateDepth/100,normal};
    });
    if (data.metroPlan) {
      this.passageBins = new Map();
      this.roomLinks = this.rooms.map(() => []);
    }
    for (const passage of this.passages) {
      if (this.passageBins) {
        const bounds = new THREE.Box3().setFromPoints(passage.path).expandByScalar(passage.width + .13);
        for (let x = Math.floor(bounds.min.x / 32); x <= Math.floor(bounds.max.x / 32); x++) {
          for (let z = Math.floor(bounds.min.z / 32); z <= Math.floor(bounds.max.z / 32); z++) {
            const key = x + ',' + z;
            if (!this.passageBins.has(key)) this.passageBins.set(key, []);
            this.passageBins.get(key).push(passage);
          }
        }
        this.roomLinks[passage.a].push(passage);
        this.roomLinks[passage.b].push(passage);
      }
      const start = passage.path[0];
      passage.depths = passage.path.map(point => point.clone().sub(start).dot(passage.normal));
    }
    this.interiors = new Map((data.interiors || []).map(interior => {
      const value = { ...interior, origin: nativePosition(interior.origin), nodes: interior.nodes.map(p => nativePosition(p)), distances: interior.distances.map(d => d / 100),
        platforms: interior.platforms.map(([a, b]) => ({ min: nativePosition(a), max: nativePosition(b) })),
        masses: interior.masses.map(mass => (mass.footprint || mass).map(([x, z]) => new THREE.Vector3(x / 100, 0, z / 100))),
        obstacles: interior.obstacles.map(([a, b]) => ({ min: new THREE.Vector3(a[0] / 100, 0, a[1] / 100), max: new THREE.Vector3(b[0] / 100, 0, b[1] / 100) })),
        stairs: interior.stairs.map(stair => {
          const path = stair.path.map(p => nativePosition(p));
          const end = path[path.length - 1];
          const entry = path[1].clone().sub(path[0]).setY(0).normalize();
          const exit = end.clone().sub(path[path.length - 2]).setY(0).normalize();
          return { ...stair, path, width: stair.width / 100, footWidth: stair.footWidth / 100,
            approach: path[0].clone().addScaledVector(entry, -.8), access: end.clone().addScaledVector(exit, .76), entry, exit };
        }) };
      return [interior.room, value];
    }));
    for (const value of data.shapes || []) if (value[11] && value[5] > 0 && value[6] > 0 && value[7] > 0) {
      const shape = primitive(value[0], nativePosition(value.slice(2, 5)), new THREE.Vector3(value[5], value[7], value[6]).multiplyScalar(.005), nativeQuaternion(value[8], value[9], value[10]));
      shape.roomId = value[12]; this._add(shape);
    }
    const trailMeshes = new Map();
    for (const closure of data.trailClosures || []) {
      const reference = { get enabled() { return !(world.rooms?.[closure.a]?.opened && world.rooms?.[closure.b]?.opened); } };
      for (const index of closure.meshes || []) trailMeshes.set(index, reference);
    }
    for (const [meshIndex, mesh] of (data.meshes || []).entries()) if (mesh.solid) this._addMesh(mesh, trailMeshes.get(meshIndex));
    for (const [key, ids] of this.meshBins) this.meshBins.set(key, Uint32Array.from(ids));
    this._syncDynamic();
  }
  _add(shape) {
    const id = this.shapes.push(shape) - 1;
    this.bounds.expandByPoint(shape.min); this.bounds.expandByPoint(shape.max);
    for (let x = Math.floor(shape.min.x / this.cell); x <= Math.floor(shape.max.x / this.cell); x++) for (let z = Math.floor(shape.min.z / this.cell); z <= Math.floor(shape.max.z / this.cell); z++) {
      const key = `${x},${z}`; if (!this.bins.has(key)) this.bins.set(key, []); this.bins.get(key).push(id);
    }
  }
  _addMesh(raw, closureReference) {
    const positions = raw.positionArray || Float64Array.from((raw.vertices || []).flat());
    const indices = raw.indexArray || Uint32Array.from(raw.indices || []);
    const reference = { get enabled() { return raw.enabled !== false && closureReference?.enabled !== false; } };
    const mesh = { positions, indices, roomId: raw.room, reference, pawnOnly: raw.visible === false, terrain: raw.tag === 'TimberlineWildSnow', start: this.triangleCount, end: this.triangleCount + Math.floor(indices.length / 3) };
    if (!positions.length || !indices.length) return;
    this.triangleCount = mesh.end; this.meshes.push(mesh); this.hasTerrain ||= mesh.terrain;
    for (let i = 0; i + 2 < indices.length; i += 3) {
      const ia = indices[i] * 3, ib = indices[i + 1] * 3, ic = indices[i + 2] * 3;
      if (Math.max(ia, ib, ic) + 2 >= positions.length) continue;
      const minX = Math.min(positions[ia], positions[ib], positions[ic]) / 100, maxX = Math.max(positions[ia], positions[ib], positions[ic]) / 100;
      const minZ = Math.min(positions[ia + 1], positions[ib + 1], positions[ic + 1]) / 100, maxZ = Math.max(positions[ia + 1], positions[ib + 1], positions[ic + 1]) / 100;
      const minY = Math.min(positions[ia + 2], positions[ib + 2], positions[ic + 2]) / 100, maxY = Math.max(positions[ia + 2], positions[ib + 2], positions[ic + 2]) / 100;
      this.bounds.expandByPoint(this.triangleScratch.min.set(minX, minY, minZ)); this.bounds.expandByPoint(this.triangleScratch.max.set(maxX, maxY, maxZ));
      const id = mesh.start + i / 3;
      for (let x = Math.floor(minX / this.cell); x <= Math.floor(maxX / this.cell); x++) for (let z = Math.floor(minZ / this.cell); z <= Math.floor(maxZ / this.cell); z++) {
        const key = `${x},${z}`; if (!this.meshBins.has(key)) this.meshBins.set(key, []); this.meshBins.get(key).push(id);
      }
    }
  }
  _resolve(candidate) {
    if (typeof candidate !== 'number') return candidate;
    let mesh = this.lastTriangleMesh;
    if (!mesh || candidate < mesh.start || candidate >= mesh.end) {
      let lo = 0, hi = this.meshes.length - 1;
      while (lo < hi) { const mid = (lo + hi) >>> 1; if (candidate >= this.meshes[mid].end) lo = mid + 1; else hi = mid; }
      mesh = this.lastTriangleMesh = this.meshes[lo];
    }
    const shape = this.triangleScratch, offset = (candidate - mesh.start) * 3;
    for (let i = 0; i < 3; i++) {
      const vertex = mesh.indices[offset + i] * 3, point = i === 0 ? shape.a : i === 1 ? shape.b : shape.c;
      point.set(mesh.positions[vertex] / 100, mesh.positions[vertex + 2] / 100, mesh.positions[vertex + 1] / 100);
    }
    shape.min.copy(shape.a).min(shape.b).min(shape.c); shape.max.copy(shape.a).max(shape.b).max(shape.c);
    shape.roomId = mesh.roomId; shape.reference = mesh.reference; shape.pawnOnly = mesh.pawnOnly; shape.terrain = mesh.terrain;
    return shape;
  }
  _syncDynamic() {
    const colliders = this.world.colliders || [];
    for (; this.dynamicCount < colliders.length; this.dynamicCount++) {
      const collider = colliders[this.dynamicCount]; if (!collider.min || !collider.max) continue;
      const position = collider.position?.clone() || collider.min.clone().add(collider.max).multiplyScalar(.5);
      const half = collider.half?.clone() || collider.max.clone().sub(collider.min).multiplyScalar(.5);
      this._add(primitive(collider.nativeShape ?? 0, position, half, collider.quaternion?.clone() || new THREE.Quaternion(), collider));
    }
  }
  *_near(x, z, radius = 0, includeGates = false) {
    this._syncDynamic();
    // Floor and capsule tests only need the best height or the first blocker.
    // A boundary shape can be visited twice without building sets every step.
    for (let ix = Math.floor((x - radius) / this.cell); ix <= Math.floor((x + radius) / this.cell); ix++) {
      for (let iz = Math.floor((z - radius) / this.cell); iz <= Math.floor((z + radius) / this.cell); iz++) {
        const key = `${ix},${iz}`;
        const shapes = this.bins.get(key), triangles = this.meshBins.get(key);
        if (shapes) for (const id of shapes) yield this.shapes[id];
        if (triangles) yield* triangles;
      }
    }
    if (includeGates) yield* this._gates();
  }
  _gates() {
    const out = [];
    for (const door of this.world.doors || []) if (door.collider ? door.collider.enabled !== false : !door.opened) {
      let shape = this.gateShapes.get(door);
      const moved = shape && door.collider?.position && (shape.position.distanceToSquared(door.collider.position) > 1e-12 || door.collider.quaternion && !shape.quaternion.equals(door.collider.quaternion) || door.collider.half && !shape.half.equals(door.collider.half));
      if (!shape || shape.reference !== door.collider || moved) {
        const source = door.collider;
        const height = door.height || 2.8, position = source?.position?.clone() || door.pos.clone().add(new THREE.Vector3(0, height / 2, 0));
        const quaternion = source?.quaternion || door.quaternion || new THREE.Quaternion().setFromAxisAngle(UP, door.axis === 'x' ? Math.PI / 2 : 0);
        const half = source?.half?.clone() || new THREE.Vector3((door.width || 2.2) / 2, height / 2, .09);
        shape = primitive(source?.nativeShape ?? 0, position, half, quaternion, source);
        this.gateShapes.set(door, shape);
      }
      out.push(shape);
    }
    for (const gate of this.world.expeditionGates || []) if (gate.collider?.enabled !== false && gate.height > .001) {
      const position = gate.pos.clone().add(new THREE.Vector3(0, (gate.bottom || 0) + gate.height / 2, 0));
      out.push(primitive(0, position, new THREE.Vector3((gate.width || 2.08) / 2, gate.height / 2, .045), gate.quaternion || new THREE.Quaternion(), gate.collider));
    }
    return out;
  }
  _ray(shape, origin, direction, max) {
    if (shape.type !== 'triangle') return rayPrimitive(shape, origin, direction, max);
    const hit = new THREE.Ray(origin, direction).intersectTriangle(shape.a, shape.b, shape.c, false, new THREE.Vector3());
    if (!hit || hit.distanceTo(origin) > max) return null;
    const normal = shape.triangle.getNormal(new THREE.Vector3()); if (normal.dot(direction) > 0) normal.negate();
    return { distance: hit.distanceTo(origin), normal };
  }
  groundY(x, z, nearY = 0, maxStep = .45) {
    const origin = new THREE.Vector3(x, nearY + maxStep + .006, z);
    let best = -Infinity;
    for (const candidate of this._near(x, z)) {
      const shape = this._resolve(candidate);
      if (shape.type === 3 || shape.pawnOnly || shape.reference?.enabled === false || shape.min.y > origin.y || shape.max.y < nearY - 40) continue;
      if (x < shape.min.x - 1e-8 || x > shape.max.x + 1e-8 || z < shape.min.z - 1e-8 || z > shape.max.z + 1e-8) continue;
      const hit = this._ray(shape, origin, DOWN, 40 + maxStep);
      if (hit && hit.normal.y >= .69) best = Math.max(best, origin.y - hit.distance);
    }
    return best;
  }
  _navigationY(point, fallback = point.y) {
    if (!this.hasTerrain) return fallback;
    const origin = new THREE.Vector3(point.x, this.bounds.max.y + 1, point.z), limit = this.bounds.max.y - this.bounds.min.y + 2;
    let y = -Infinity;
    for (const candidate of this._near(point.x, point.z)) {
      if (typeof candidate !== 'number') continue;
      const shape = this._resolve(candidate); if (!shape.terrain) continue;
      const hit = this._ray(shape, origin, DOWN, limit);
      if (hit) y = Math.max(y, origin.y - hit.distance);
    }
    return Number.isFinite(y) ? y : fallback;
  }
  _blocked(x, z, feet, radius, height, includeGates = true) {
    const a = new THREE.Vector3(x, feet + radius, z), b = new THREE.Vector3(x, feet + Math.max(radius, height - radius), z);
    // CharacterMovement steps over low risers and treats a walkable ramp as
    // floor support. A centre-line floor ray otherwise makes the lower capsule
    // overlap every incline. Keep the body/ceiling test while allowing only the
    // native step region (24 cm for residents, the player default of 45 cm).
    const step = radius <= .29 ? .24 : .45;
    const stepA = new THREE.Vector3(x, feet + step + radius, z);
    const stepB = new THREE.Vector3(x, Math.max(stepA.y, b.y), z);
    const threshold = Math.max(0, radius - .004) ** 2;
    for (const candidate of this._near(x, z, radius, includeGates)) {
      const shape = this._resolve(candidate);
      if (shape.reference?.enabled === false) continue;
      if (shape.max.y < feet + .003 || shape.min.y > feet + height || shape.max.x < x - radius || shape.min.x > x + radius || shape.max.z < z - radius || shape.min.z > z + radius) continue;
      const distance = (low, high) => shape.type === 'triangle' ? capsuleTriangleDistanceSq(shape, low, high) : capsulePrimitiveDistanceSq(shape, low, high);
      if (distance(a, b) >= threshold) continue;
      if (shape.type !== 3 && !shape.pawnOnly && distance(stepA, stepB) >= threshold) continue;
      return true;
    }
    return false;
  }
  canMove(x, z, feet, radius = .32, height = 1.76) {
    if (![x, z, feet, radius, height].every(Number.isFinite)) return false;
    const position = new THREE.Vector3(x, feet, z), room = this.roomAt(position);
    if (!room || room.opened === false) return false;
    return !this._blocked(x, z, feet, radius, height);
  }
  raycastDistance(origin, direction, maxDist = 100, ignoreReferences = null, hitNormal = null) {
    this._syncDynamic();
    if (!Number.isFinite(maxDist)) maxDist = this.bounds.isEmpty() ? 100 : origin.distanceTo(this.bounds.getCenter(new THREE.Vector3())) + this.bounds.getSize(new THREE.Vector3()).length() + 1;
    if (!(maxDist > 0)) return 0;
    const dir = direction.clone().normalize(), ray = new THREE.Ray(origin, dir);
    let best = maxDist;
    const test = shape => {
      if (shape.type === 3 || shape.pawnOnly || shape.reference?.enabled === false || ignoreReferences?.has(shape.reference)) return;
      // Each collision shape already exposes the min/max bounds Three needs.
      if (!ray.intersectsBox(shape)) return;
      const hit = this._ray(shape, origin, dir, best);
      if (hit && hit.distance < best) { best=hit.distance; hitNormal?.copy(hit.normal); }
    };
    for (const gate of this._gates()) test(gate);

    // Walk only cells crossed by the ray, nearest first. Most headset traces
    // run just from eye to hand and finish inside their starting cell.
    let x = Math.floor(origin.x / this.cell), z = Math.floor(origin.z / this.cell);
    const stepX = Math.sign(dir.x), stepZ = Math.sign(dir.z);
    const dx = this.cell / Math.abs(dir.x), dz = this.cell / Math.abs(dir.z);
    let nextX = stepX ? ((x + (stepX > 0 ? 1 : 0)) * this.cell - origin.x) / dir.x : Infinity;
    let nextZ = stepZ ? ((z + (stepZ > 0 ? 1 : 0)) * this.cell - origin.z) / dir.z : Infinity;
    const visit = (ix, iz) => {
      const key = `${ix},${iz}`;
      const shapes = this.bins.get(key), triangles = this.meshBins.get(key);
      if (shapes) for (const id of shapes) test(this.shapes[id]);
      if (triangles) for (const id of triangles) test(this._resolve(id));
    };
    while (true) {
      visit(x, z);
      if (!(Math.min(nextX, nextZ) < best)) break;
      // At a corner, include both touching cells for thin walls on the edge.
      if (Math.abs(nextX - nextZ) < 1e-9) {
        visit(x + stepX, z);
        visit(x, z + stepZ);
        x += stepX; z += stepZ; nextX += dx; nextZ += dz;
        continue;
      }
      if (nextX <= nextZ) { x += stepX; nextX += dx; }
      else { z += stepZ; nextZ += dz; }
    }
    return best;
  }
  _passageAt(position) {
    const passages = this.passageBins ? this.passageBins.get(Math.floor(position.x / 32) + ',' + Math.floor(position.z / 32)) || [] : this.passages;
    for (const passage of passages) {
      const start = passage.path[0], normal = passage.normal, depths = passage.depths;
      const depth = (position.x - start.x) * normal.x + (position.z - start.z) * normal.z;
      const total = depths[depths.length - 1];
      if (depth < -.01 || depth > total + .01) continue;
      for (let i = 1; i < passage.path.length; i++) {
        const end = depths[i];
        if (depth > end && i + 1 < passage.path.length) continue;
        const begin = depths[i - 1], t = clamp((depth - begin) / Math.max(.01, end - begin), 0, 1);
        const center = passage.path[i - 1].clone().lerp(passage.path[i], t), width = THREE.MathUtils.lerp(passage.widths[i - 1] ?? passage.width, passage.widths[i] ?? passage.width, t);
        const side = passage.navigationOnly?Math.abs((position.x-center.x)*-normal.z+(position.z-center.z)*normal.x):
          passage.side < 2 ? Math.abs(position.z - center.z) : Math.abs(position.x - center.x);
        if (side <= width + .12 && position.y >= center.y - .45 && position.y <= center.y + 3.15) return { passage, depth, segment: i - 1, t, center };
        break;
      }
    }
    return null;
  }
  roomAt(position) {
    const passage = this._passageAt(position);
    if (passage) return this.world.rooms?.[passage.depth < passage.passage.gateDepth ? passage.passage.a : passage.passage.b];
    let best = Infinity, selected = 0;
    for (const room of this.rooms) {
      // A recessed or angled native shop has a non-rectangular upper floor.
      // Its enclosing bounds must not claim the street beyond that footprint.
      if(room.navigationFootprint&&!withinNativeFootprint(room.navigationFootprint,position))continue;
      const x = Math.max(0, Math.abs(position.x - room.center.x) - room.half[0]), z = Math.max(0, Math.abs(position.z - room.center.z) - room.half[1]);
      const y = Math.max(0, room.center.y - position.y - .25, position.y - room.center.y - room.height - .5);
      const distance = x * x + z * z + y * y + (this.data.metroPlan ? .0001 * (position.y-room.center.y)**2 : 0);
      if (distance < best) { best = distance; selected = room.id; }
    }
    return this.world.rooms?.[selected] || null;
  }
  _open(passage) { return this.world.doors?.[passage.id]?.opened ?? (this.world.rooms?.[passage.a]?.opened !== false && this.world.rooms?.[passage.b]?.opened !== false); }
  _roomChain(from, to) {
    const queue = [from], parent = new Map([[from, null]]);
    for (let head = 0; head < queue.length; head++) {
      if (queue[head] === to) break;
      for (const passage of this.roomLinks?.[queue[head]] || this.passages) if (this._open(passage)) {
        const next = passage.a === queue[head] ? passage.b : passage.b === queue[head] ? passage.a : -1;
        if (next < 0 || parent.has(next)) continue;
        parent.set(next, { previous: queue[head], passage }); queue.push(next);
      }
    }
    if (!parent.has(to)) return null;
    const chain = [];
    for (let id = to; id !== from;) { const step = parent.get(id); chain.unshift(step.passage); id = step.previous; }
    return chain;
  }
  pursuitDistance(from, to) {
    let room = this.roomAt(from), cursor = from;
    const target = this.roomAt(to); if (!room || !target) return Infinity;
    const chain = this._roomChain(room.id, target.id); if (!chain) return Infinity;
    let distance = 0;
    // MotelMapRoutes.cpp uses the purchased room sequence and passage length,
    // then a direct final-room distance; it does not run the interior graph.
    for (const passage of chain) {
      const points = room.id === passage.a ? passage.path : [...passage.path].reverse();
      distance += planar(cursor, points[0]);
      for (let i = 1; i < points.length; i++) distance += points[i - 1].distanceTo(points[i]);
      cursor = points[points.length - 1]; room = this.world.rooms[room.id === passage.a ? passage.b : passage.a];
    }
    return distance + cursor.distanceTo(to);
  }
  path(from, to, skipDestinationPassage=false) {
    const target = this.roomAt(to); let current = this.roomAt(from), cursor = from.clone();
    if (!current || !target || target.opened === false) return [];
    const result = [], passageStart = this._passageAt(from);
    const passageEnd=this._passageAt(to);
    if(!skipDestinationPassage&&passageEnd?.passage.navigationOnly){
      const {passage,segment,t}=passageEnd,progress=segment+t,last=passage.path.length-1;
      if(!this._open(passage))return [];
      if(passageStart?.passage===passage){
        const route=this._stairBetween(passage,passageStart.segment+passageStart.t,progress);
        append(route,to);return route;
      }
      // A destination on a native shop or street stair retains its exact
      // height. Projecting it onto either room floor loses the flight halfway
      // through a pursuit and repeatedly sends the resident to its landing.
      const choices=[];
      for(const [roomId,end] of [[passage.a,0],[passage.b,last]]){
        const chain=this._roomChain(current.id,roomId);if(!chain)continue;
        let room=current.id,point=from,cost=0;
        for(const link of chain){
          const path=room===link.a?link.path:[...link.path].reverse();
          for(const next of path){cost+=point.distanceTo(next);point=next;}
          room=room===link.a?link.b:link.a;
        }
        const endpoint=passage.path[end],direction=endpoint.clone().sub(passage.path[end?last-1:1]).setY(0).normalize();
        const anchor=endpoint.clone().addScaledVector(direction,.65);
        choices.push({end,anchor,cost:cost+point.distanceTo(anchor)+anchor.distanceTo(to)});
      }
      choices.sort((a,b)=>a.cost-b.cost);
      for(const choice of choices){
        const route=this.path(from,choice.anchor,true);if(!route.length)continue;
        append(route,passage.path[choice.end]);
        for(const point of this._stairBetween(passage,choice.end,progress))append(route,point);
        append(route,to);return route;
      }
      return [];
    }
    if (passageStart && this._open(passageStart.passage)) {
      const { passage, segment, t } = passageStart;
      const a = this._roomChain(passage.a, target.id), b = this._roomChain(passage.b, target.id);
      const towardB = b && (!a || b.length < a.length || b.length === a.length && passageStart.depth > passage.gateDepth);
      const points = towardB ? passage.path.slice(segment + 1) : passage.path.slice(0, segment + (t > .01 ? 1 : 0)).reverse();
      for (const p of points) append(result, p);
      current = this.world.rooms[towardB ? passage.b : passage.a]; cursor = passage.path[towardB ? passage.path.length - 1 : 0].clone();
    }
    const chain = this._roomChain(current.id, target.id); if (!chain) return [];
    for (const passage of chain) {
      const points = current.id === passage.a ? passage.path : [...passage.path].reverse(), nextRoom = current.id === passage.a ? passage.b : passage.a;
      const approach = points[0].clone().addScaledVector(points[0].clone().sub(points[1]).setY(0).normalize(), .65);
      const local = this._interiorRoute(current.id, cursor, approach); if (!local) return [];
      for (const p of local) append(result, p); for (const p of points) append(result, p);
      const end = points[points.length - 1];
      const exit = end.clone().sub(points[points.length - 2]).setY(0).normalize();
      cursor = end.clone().addScaledVector(exit, .65);
      append(result, cursor); current = this.world.rooms[nextRoom];
    }
    const final = this._interiorRoute(current.id, cursor, to); if (!final) return [];
    for (const p of final) append(result, p);
    if (this.hasTerrain) for (const point of result) point.y = this._navigationY(point);
    return result;
  }
  _nativeClear(interior, a, b) {
    return !interior.masses.some(polygon => massBlocks(a, b, polygon, interior.navigationMargin??.43)) &&
      !interior.obstacles.some(box => rectangleBlocks(a, b, box.min, box.max, interior.navigationMargin??.42));
  }
  _walkClear(a, b, radius = .34) {
    const count = Math.max(1, Math.ceil(planar(a, b) / .32)); let previous = this._navigationY(a);
    for (let i = 0; i <= count; i++) {
      const p = a.clone().lerp(b, i / count), floor = this.groundY(p.x, p.z, previous);
      if (!Number.isFinite(floor) || floor < previous - .5 || !this.hasTerrain && Math.abs(floor - p.y) > .52 || this._blocked(p.x, p.z, floor, radius, 1.74, false)) return false;
      previous = floor;
    }
    return true;
  }
  _walkableEdge(interior, point) {
    const p = point.clone(); p.y = interior.origin.y;
    if (this._nativeClear(interior, p, p)) return p;
    let best = p, distance = Infinity;
    const accept = candidate => { const d = planar(p, candidate); if (d < distance && this._nativeClear(interior, candidate, candidate)) { best = candidate; distance = d; } };
    for (const polygon of interior.masses) if (massBlocks(p, p, polygon, .45)) for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i], b = polygon[(i + 1) % polygon.length], delta = b.clone().sub(a), length = Math.hypot(delta.x, delta.z);
      if (!length) continue;
      const t = clamp(p.clone().sub(a).dot(delta) / delta.lengthSq(), 0, 1);
      const candidate = a.clone().addScaledVector(delta, t).add(new THREE.Vector3(delta.z / length * .49, 0, -delta.x / length * .49)); candidate.y = interior.origin.y; accept(candidate);
    }
    for (const box of interior.obstacles) if (rectangleBlocks(p, p, box.min, box.max, .47)) {
      for (const x of [box.min.x - .47, box.max.x + .47]) accept(new THREE.Vector3(x, p.y, p.z));
      for (const z of [box.min.z - .47, box.max.z + .47]) accept(new THREE.Vector3(p.x, p.y, z));
    }
    return best;
  }
  _groundRoute(roomId, from, to) {
    const interior = this.interiors.get(roomId), floor = interior?.origin.y ?? this.rooms[roomId]?.center.y ?? 0;
    let a = from.clone(), b = to.clone(); a.y = this._navigationY(a, floor); b.y = this._navigationY(b, floor);
    if (interior?.unobstructed) return [b];
    if (!interior?.nodes.length) return this._gridRoute(roomId, a, b);
    const start = this._walkableEdge(interior, a), end = this._walkableEdge(interior, b), result = [];
    start.y = this._navigationY(start, floor); end.y = this._navigationY(end, floor);
    if (start.distanceTo(a) > .02) append(result, start); a = start; b = end;
    if (this._nativeClear(interior, a, b) && this._walkClear(a, b)) { append(result, b); return result; }
    const nodes = interior.nodes, n = nodes.length;
    const nearby = point => nodes.map((node, id) => ({ id, distance: planar(point, node) })).sort((u, v) => u.distance - v.distance).filter(item => this._nativeClear(interior, point, nodes[item.id])).slice(0, 5);
    const left = nearby(a), right = nearby(b); let best = Infinity, first = -1, last = -1;
    for (const l of left) for (const r of right) {
      const routeDistance = interior.distances[l.id * n + r.id];
      if (!Number.isFinite(routeDistance) || routeDistance > 1e20) continue;
      const distance = l.distance + routeDistance + r.distance;
      if (distance < best) { best = distance; first = l.id; last = r.id; }
    }
    if (first < 0) return this._gridRoute(roomId, a, b);
    const hops = [nodes[first]]; let current = first;
    for (let count = 0; current !== last && count < n; count++) {
      current = interior.next[current * n + last];
      if (current < 0 || current >= n) return null;
      hops.push(nodes[current]);
    }
    if (current !== last) return null;
    hops.push(b);
    for (let head = 0; head < hops.length;) {
      let tail = hops.length - 1;
      while (tail > head && (!this._nativeClear(interior, a, hops[tail]) || !this._walkClear(a, hops[tail]))) tail--;
      a = hops[tail]; append(result, a); head = tail + 1;
    }
    return result;
  }
  _gridRoute(roomId, from, to) {
    // Legacy front-office rooms have no native interior graph. Their collision
    // shapes supply a bounded fallback; expansion wings use their authored graph.
    const interior=this.interiors.get(roomId);
    const clear=(a,b,radius)=>this._walkClear(a,b,radius)&&(!interior?.nativeCity||this._nativeClear(interior,a,b));
    if (clear(from, to)) return [to.clone()];
    let grid = this.grids.get(roomId);
    if (!grid) {
      const room = this.rooms[roomId], step = .58;
      if (!room) return null;
      const minX = room.center.x - room.half[0] + .42, minZ = room.center.z - room.half[1] + .42;
      const columns = Math.min(180, Math.max(1, Math.floor((room.half[0] * 2 - .84) / step) + 1)), rows = Math.min(180, Math.max(1, Math.floor((room.half[1] * 2 - .84) / step) + 1));
      const cells = new Map();
      for (let z = 0; z < rows; z++) for (let x = 0; x < columns; x++) {
        const px = minX + x * step, pz = minZ + z * step, probe = new THREE.Vector3(px, room.center.y, pz), y = this.hasTerrain ? this._navigationY(probe) : this.groundY(px, pz, room.center.y);
        if (Number.isFinite(y) && (this.hasTerrain || Math.abs(y - room.center.y) < .4) &&
          (!room.navigationFootprint||withinNativeFootprint(room.navigationFootprint,probe)) &&
          (!interior?.nativeCity||this._nativeClear(interior,probe,probe)) &&
          !this._blocked(px, pz, y, .4, 1.74, false)) cells.set(z * columns + x, new THREE.Vector3(px, y, pz));
      }
      grid = { step, minX, minZ, columns, rows, cells, edges: new Map() }; this.grids.set(roomId, grid);
    }
    const nearest = p => [...grid.cells].map(([id, position]) => ({ id, position, distance: planar(position, p) })).sort((a, b) => a.distance - b.distance).slice(0, 20).find(candidate => clear(p, candidate.position));
    const start = nearest(from), end = nearest(to); if (!start || !end) return null;
    const open = [start.id], previous = new Map(), cost = new Map([[start.id, 0]]), visited = new Set();
    let found = false;
    for (let count = 0; open.length && count < grid.cells.size; count++) {
      open.sort((a, b) => cost.get(a) + planar(grid.cells.get(a), end.position) - cost.get(b) - planar(grid.cells.get(b), end.position));
      const id = open.shift(); if (visited.has(id)) continue; visited.add(id);
      if (id === end.id) { found = true; break; }
      const x = id % grid.columns, z = Math.floor(id / grid.columns);
      if (!grid.edges.has(id)) {
        const edges = [];
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz || x + dx < 0 || x + dx >= grid.columns || z + dz < 0 || z + dz >= grid.rows) continue;
          const next = (z + dz) * grid.columns + x + dx;
          if (grid.cells.has(next) && clear(grid.cells.get(id), grid.cells.get(next), .36)) edges.push(next);
        }
        grid.edges.set(id, edges);
      }
      for (const next of grid.edges.get(id)) {
        const nextCost = cost.get(id) + planar(grid.cells.get(id), grid.cells.get(next));
        if (nextCost >= (cost.get(next) ?? Infinity)) continue;
        cost.set(next, nextCost); previous.set(next, id); open.push(next);
      }
    }
    if (!found) return null;
    const hops = [to.clone()];
    for (let id = end.id; id !== start.id; id = previous.get(id)) { if (id === undefined) return null; hops.unshift(grid.cells.get(id)); }
    hops.unshift(start.position);
    const result = []; let cursor = from;
    for (let first = 0; first < hops.length;) {
      let last = hops.length - 1; while (last > first && !clear(cursor, hops[last])) last--;
      cursor = hops[last]; append(result, cursor); first = last + 1;
    }
    return result;
  }
  _stairLocation(stair, position) {
    let best = Infinity, result = null;
    for (let i = 1; i < stair.path.length; i++) {
      const a = stair.path[i - 1], b = stair.path[i], span = planar(a, b); if (!span) continue;
      const direction = b.clone().sub(a).setY(0).normalize(), along = position.clone().sub(a).dot(direction);
      if (along < (i === 1 ? -.85 : -.03) || along > span + .03) continue;
      const t = clamp(along / span, 0, 1), surface = a.clone().lerp(b, t), side = Math.abs((position.x - surface.x) * -direction.z + (position.z - surface.z) * direction.x);
      const width = THREE.MathUtils.lerp(stair.footWidth, stair.width, clamp(planar(surface, stair.path[0]) / 1.8, 0, 1));
      if (side > width / 2 - (along < 0 ? .29 : .07) || Math.abs(position.y - surface.y) > .47) continue;
      const score = side + Math.abs(position.y - surface.y) * .7;
      if (score < best) { best = score; result = { progress: i - 1 + t, surface }; }
    }
    return result;
  }
  _stairBetween(stair, from, to) {
    const out = [], last = stair.path.length - 1;
    if (from < to) for (let i = 0; i <= last; i++) if (i > from + .004 && i < to - .004) append(out, stair.path[i]);
    if (from > to) for (let i = last; i >= 0; i--) if (i < from - .004 && i > to + .004) append(out, stair.path[i]);
    const final = clamp(to, 0, last), index = Math.min(Math.floor(final), last - 1);
    append(out, stair.path[index].clone().lerp(stair.path[index + 1], final - index));
    return out;
  }
  _upperRoute(interior, from, to) {
    const platforms = interior.platforms, contains = (platform, p, margin = .26) => p.x >= platform.min.x - margin && p.x <= platform.max.x + margin && p.z >= platform.min.z - margin && p.z <= platform.max.z + margin;
    const queue = [], parent = new Map(), ports = new Map();
    for (let i = 0; i < platforms.length; i++) if (contains(platforms[i], from)) { parent.set(i, i); queue.push(i); }
    for (let head = 0; head < queue.length; head++) {
      const id = queue[head], area = platforms[id];
      if (contains(area, to)) {
        const result = [new THREE.Vector3(to.x, area.min.y, to.z)];
        for (let current = id; parent.get(current) !== current; current = parent.get(current)) {
          const gate = ports.get(current); result.unshift(gate.after.clone()); result.unshift(gate.before.clone());
        }
        return result;
      }
      for (let j = 0; j < platforms.length; j++) if (!parent.has(j)) {
        const other = platforms[j], lo = area.min.clone().max(other.min), hi = area.max.clone().min(other.max);
        if (lo.x > hi.x || lo.z > hi.z || Math.max(hi.x - lo.x, hi.z - lo.z) < .95 || Math.abs(area.min.y - other.min.y) > .3) continue;
        const gate = lo.clone().add(hi).multiplyScalar(.5), crossX = hi.x - lo.x < hi.z - lo.z;
        const normal = crossX ? new THREE.Vector3(Math.sign(other.min.x + other.max.x - area.min.x - area.max.x), 0, 0) : new THREE.Vector3(0, 0, Math.sign(other.min.z + other.max.z - area.min.z - area.max.z));
        parent.set(j, id); ports.set(j, { before: gate.clone().addScaledVector(normal, -.64), after: gate.clone().addScaledVector(normal, .64) }); queue.push(j);
      }
    }
    return null;
  }
  _interiorRoute(roomId, from, to) {
    const interior = this.interiors.get(roomId);
    if(interior?.islandUnderpass)return this._underpassRoute(roomId,interior,from,to);
    if (!interior?.stairs.length) return this._groundRoute(roomId, from, to);
    const classify = point => {
      for (let i = 0; i < interior.stairs.length; i++) { const flight = this._stairLocation(interior.stairs[i], point); if (flight) return { flight: i, ...flight }; }
      const upper = interior.platforms.some(platform => point.y >= platform.min.y - .3 && point.x >= platform.min.x - .18 && point.x <= platform.max.x + .18 && point.z >= platform.min.z - .18 && point.z <= platform.max.z + .18);
      return { flight: -1, upper };
    };
    const a = classify(from), b = classify(to);
    if (a.flight >= 0 && a.flight === b.flight) { const out = this._stairBetween(interior.stairs[a.flight], a.progress, b.progress); append(out, to); return out; }
    const attachments = (point, classification) => {
      if (classification.flight < 0) return [{ upper: classification.upper, point, path: [] }];
      const stair = interior.stairs[classification.flight], down = this._stairBetween(stair, classification.progress, 0), up = this._stairBetween(stair, classification.progress, stair.path.length - 1);
      append(down, stair.approach); append(up, stair.access);
      return [{ upper: false, point: stair.approach, path: down }, { upper: true, point: stair.access, path: up }];
    };
    const starts = attachments(from, a), ends = attachments(to, b);
    let best = null, bestCost = Infinity;
    const accept = path => { if (!path) return; let cost = 0, previous = from; for (const p of path) { cost += previous.distanceTo(p); previous = p; } if (cost < bestCost) { best = path; bestCost = cost; } };
    for (const start of starts) for (const end of ends) {
      const suffix = [...end.path].reverse(); append(suffix, to);
      if (start.upper === end.upper) {
        const middle = start.upper ? this._upperRoute(interior, start.point, end.point) : this._groundRoute(roomId, start.point, end.point);
        if (middle) accept([...start.path, ...middle, ...suffix]);
      } else for (const stair of interior.stairs) {
        const lower = this._groundRoute(roomId, start.upper ? stair.approach : start.point, start.upper ? end.point : stair.approach);
        const upper = this._upperRoute(interior, start.upper ? start.point : stair.access, start.upper ? stair.access : end.point);
        if (!lower || !upper) continue;
        const flight = this._stairBetween(stair, start.upper ? stair.path.length - 1 : 0, start.upper ? 0 : stair.path.length - 1);
        if (start.upper) accept([...start.path, ...upper, ...flight, stair.approach, ...lower, ...suffix]);
        else accept([...start.path, ...lower, ...flight, stair.access, ...upper, ...suffix]);
      }
    }
    return best;
  }
  _underpassRoute(roomId,interior,from,to) {
    // MotelInteriorRoutes::IslandUnderpass uses both source flights and their
    // shared lower gallery. Generic upper-platform routing cannot represent
    // this: both boarding faces are at the same height above the gallery.
    if(interior.stairs.length!==2)return null;
    const axis=nativePosition(interior.axis).normalize(),out=nativePosition(interior.out).normalize();
    const stairs=interior.stairs,first=stairs[0].path[0],second=stairs[1].path[0];
    const split=second.clone().sub(first).dot(out)/2;
    const locate=point=>{
      const side=point.clone().sub(first).dot(out)>split?1:0,stair=stairs[side],foot=stair.path[0];
      const lateral=point.clone().sub(foot).dot(out),local=point.clone().sub(interior.origin).dot(axis);
      const below=point.y<interior.origin.y-3.24&&local>=4.20;
      const lane=Math.abs(lateral)<.88?0:Math.sign(lateral)*1.62;
      const flight=!below&&Math.abs(lateral)<2.36?this._stairLocation(stair,point.clone().addScaledVector(out,-lane)):null;
      return {side,below,lane,flight,progress:flight?.progress};
    };
    const a=locate(from),b=locate(to),result=[];
    const flight=(side,begin,end,lane)=>{
      for(const point of this._stairBetween(stairs[side],begin,end))append(result,point.addScaledVector(out,lane));
    };
    const ground=(start,end)=>{
      const route=this._groundRoute(roomId,start,end);
      if(!route)return false;
      for(const point of route)append(result,point);
      return true;
    };
    const gallery=position=>stairs[position.side].path[0].clone().addScaledVector(axis,1.90)
      .addScaledVector(out,position.flight?position.lane:0);
    if(a.flight&&b.flight&&a.side===b.side&&a.lane===b.lane){flight(a.side,a.progress,b.progress,b.lane);append(result,to);return result;}
    if(a.side===b.side&&!a.below&&!b.below){
      const stair=stairs[a.side],end=stair.path.length-1;
      const entry=stair.access.clone().addScaledVector(out,a.lane),exit=stair.access.clone().addScaledVector(out,b.lane);
      if(a.flight){flight(a.side,a.progress,end,a.lane);append(result,entry);}
      if(!ground(a.flight?entry:from,b.flight?exit:to))return null;
      if(b.flight)flight(b.side,end,b.progress,b.lane);
      append(result,to);return result;
    }
    if(!a.below){
      const stair=stairs[a.side],end=stair.path.length-1;
      if(!a.flight){if(!ground(from,stair.access))return null;append(result,stair.path[end]);}
      flight(a.side,a.flight?a.progress:end,0,a.flight?a.lane:0);append(result,gallery(a));
    }
    if(b.below){append(result,new THREE.Vector3(to.x,interior.origin.y-4.72,to.z));return result;}
    append(result,gallery(b));
    const stair=stairs[b.side],end=stair.path.length-1,lane=b.flight?b.lane:0;
    append(result,stair.path[0].clone().addScaledVector(out,lane));
    flight(b.side,0,b.flight?b.progress:end,lane);
    if(b.flight){append(result,to);return result;}
    append(result,stair.access);
    if(!ground(stair.access,to))return null;
    return result;
  }
  invalidate() { this.grids.clear(); this._syncDynamic(); }
}
