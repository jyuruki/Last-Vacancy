import * as THREE from 'three';

// Native sources: MotelSights.cpp, MotelScopeCanvas.cpp and GetScopeBlend /
// sight alignment in MotelPlayer.cpp. Optics belong to the acquired gun build.
export const SIGHTS = Object.freeze(['Iron', 'Reflex', 'Holographic', 'Magnified']);
export const SIGHT_NAMES = Object.freeze({ Iron: 'Iron sights', Reflex: 'Reflex dot', Holographic: 'Holographic', Magnified: '3x scope' });
export const SCOPE_SEGMENTS = 96;
const normalize = sight => typeof sight === 'number' ? SIGHTS[Math.max(0, Math.min(3, sight))] : SIGHTS.includes(sight) ? sight : 'Iron';
const gunPosition = (x, y, z) => new THREE.Vector3(y / 100, z / 100, -x / 100);

function localBounds(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert(), result = new THREE.Box3();
  root.traverse(node => {
    if (!node.isMesh || !node.geometry || node.userData.nativeOptic) return;
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    if (node.geometry.boundingBox) result.union(node.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, node.matrixWorld)));
  });
  return result;
}

/** Adds the original visible optic parts to a GLB gun (+X right,+Y up,-Z forward).
 * Returns a Group with userData.dispose(). The gun's existing disposal hook is
 * extended once, and userData.sightHeight gives the original aiming rail height
 * in metres. Calling this again replaces the previous optic safely.
 */
export function attachSight(gunModel, id, sight = 'Iron') {
  sight = normalize(sight);
  gunModel.userData.optic?.userData.dispose();
  const bounds = localBounds(gunModel), rail = bounds.isEmpty() ? 0 : bounds.max.y;
  const group = new THREE.Group(); group.name = `Native ${sight} optic`; group.userData.nativeOptic = true;
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const body = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(.048, .064, .064), roughness: .6, metalness: .15 });
  const dot = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1, .08, .02), toneMapped: false });
  const base = rail * 100 + .18, holo = sight === 'Holographic', scope = sight === 'Magnified';
  const x = id === 'Pistol' ? 4 : 10, width = holo ? 2.6 : 2.1, depth = scope ? 9 : holo ? 3.2 : 1.35;
  const part = (index, position, size, roll = 0) => {
    const mesh = new THREE.Mesh(geometry, index === 6 ? dot : body);
    mesh.name = `Optic part ${index}`; mesh.userData.nativeOptic = true;
    mesh.position.copy(gunPosition(...position)); mesh.scale.set(size[1] / 100, size[2] / 100, size[0] / 100);
    // Native roll is around forward +X; in the viewmodel this is -Z.
    mesh.rotation.z = -roll * Math.PI / 180; mesh.castShadow = false; mesh.receiveShadow = false; group.add(mesh);
  };
  if (sight !== 'Iron') {
    part(0, [x, 0, base], [depth + 1, width * 2 + 1, .42]);
    part(1, [x, -width, base + 2.15], [depth, .36, 4.3], holo ? 0 : 6);
    part(2, [x, width, base + 2.15], [depth, .36, 4.3], holo ? 0 : -6);
    part(3, [x, 0, base + 4.15], [depth, width * 2, .42]);
    if (holo) { part(4, [x, -width - .46, base + 1.2], [3.7, .86, 2]); part(5, [x - 1.1, 0, base + .55], [.55, 2.5, .55]); }
    if (!scope) part(6, [x + .24, 0, base + 2.15], [.07, .09, .09]);
  }
  const sightHeight = sight === 'Iron' ? rail + (id === 'Carbine' ? -.0155 : .0038) : (base + 2.15) / 100;
  let disposed = false;
  group.userData = { nativeOptic: true, sight, rail, sightHeight, dispose: () => {
    if (disposed) return; disposed = true; group.removeFromParent(); geometry.dispose(); body.dispose(); dot.dispose();
    if (gunModel.userData.optic === group) gunModel.userData.optic = null;
  } };
  gunModel.add(group); gunModel.userData.optic = group; gunModel.userData.sightHeight = sightHeight;
  if (!gunModel.userData.nativeSightDisposalInstalled) {
    const disposeModel = gunModel.userData.dispose;
    gunModel.userData.dispose = () => { gunModel.userData.optic?.userData.dispose(); disposeModel?.(); };
    gunModel.userData.nativeSightDisposalInstalled = true;
  }
  return group;
}

/** Source rig positions before recoil, sway, sprint and reload animation. */
export function sightPose(id, sight, sightHeight) {
  const long = !['Pistol', 'Magnum', 'MachinePistol'].includes(id), scope = normalize(sight) === 'Magnified';
  const hip = gunPosition(long ? 40 : 47, long ? 15.5 : 17, long ? -18.9 : -17);
  if (scope) hip.add(gunPosition(-3, 0, .5));
  const aim = scope ? gunPosition(23, 0, -8.6) : new THREE.Vector3(0, -sightHeight, long ? -.48 : -.55);
  return { hip, aim };
}

export function scopeBlend(sight, aimBlend) {
  if (normalize(sight) !== 'Magnified') return 0;
  const t = THREE.MathUtils.clamp((aimBlend - .64) / .32, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Original four concentric ring strips, two triangles per segment. Each
 * vertex stores x,y,opacity; the canvas renderer interpolates the same alpha.
 */
export function scopeGeometry(width, height, alpha) {
  const cx = width * .5, cy = height * .5, radius = Math.min(width, height) * (.405 + .045 * alpha), edge = Math.hypot(cx, cy) + 4;
  const radii = [radius * .88, radius * .965, radius, radius * 1.035, edge], opacity = [0, .13, .63, .995, 1];
  const vertices = new Float32Array(SCOPE_SEGMENTS * 8 * 3 * 3); let cursor = 0;
  const vertex = (angle, ring) => { vertices[cursor++] = cx + Math.cos(angle) * radii[ring]; vertices[cursor++] = cy + Math.sin(angle) * radii[ring]; vertices[cursor++] = opacity[ring] * alpha; };
  for (let i = 0; i < SCOPE_SEGMENTS; i++) {
    const a = Math.PI * 2 * i / SCOPE_SEGMENTS, b = Math.PI * 2 * (i + 1) / SCOPE_SEGMENTS;
    for (let k = 0; k < 4; k++) { vertex(a, k); vertex(b, k); vertex(a, k + 1); vertex(b, k); vertex(b, k + 1); vertex(a, k + 1); }
  }
  return { center: [cx, cy], radius, radii, hair: Math.max(1, height / 760), vertices };
}

const canvases = new WeakMap();
const srgb = c => Math.round((c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055) * 255);
const rgb = values => values.map(srgb).join(',');
const MASK = rgb([.004, .007, .008]), ETCH = rgb([.012, .017, .016]), DOT = rgb([.91, .54, .20]);

/** Draw into a dedicated, viewport-sized canvas. Returns native scope alpha;
 * hide the first-person gun/arms when it exceeds .97, as in MotelPlayer.cpp.
 * Unchanged frames reuse the existing pixels. Alpha is cached at display-byte
 * precision so an exponentially settling aim blend does not redraw forever.
 */
export function drawSight(canvas, sight, aimBlend) {
  const exactAlpha = scopeBlend(sight, aimBlend), alpha = Math.round(exactAlpha * 255) / 255;
  const width = canvas.width, height = canvas.height, key = `${width}:${height}:${alpha}`;
  if (canvases.get(canvas) === key) return exactAlpha;
  const ctx = canvas.getContext('2d'); if (!ctx) return exactAlpha;
  canvases.set(canvas, key); ctx.clearRect(0, 0, width, height);
  if (exactAlpha <= .002 || !width || !height) return exactAlpha;
  const { center: [cx, cy], radius, hair, vertices } = scopeGeometry(width, height, alpha);
  ctx.save();
  // The source submits one triangle mesh. Canvas antialiases each path on its
  // own; additive coverage joins adjacent triangle edges without dark seams.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < vertices.length; i += 9) {
    const p = [vertices[i], vertices[i + 1]], q = [vertices[i + 3], vertices[i + 4]], s = [vertices[i + 6], vertices[i + 7]], a = vertices[i + 2], b = vertices[i + 5], c = vertices[i + 8];
    // A vertex alpha is affine over a triangle. The gradient is perpendicular
    // to its equal-alpha edge, giving the native vertex interpolation exactly.
    const start = a === b ? p : q, end = a === b ? q : s, apex = a === b ? s : p, outer = a === b ? c : a, inner = a === b ? a : b;
    const dx = end[0] - start[0], dy = end[1] - start[1], projection = ((apex[0] - start[0]) * dx + (apex[1] - start[1]) * dy) / Math.max(1e-10, dx * dx + dy * dy);
    const gradient = ctx.createLinearGradient(start[0] + projection * dx, start[1] + projection * dy, apex[0], apex[1]);
    gradient.addColorStop(0, `rgba(${MASK},${inner})`); gradient.addColorStop(1, `rgba(${MASK},${outer})`);
    ctx.fillStyle = gradient; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.lineTo(...s); ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = `rgba(${ETCH},${.92 * alpha})`; ctx.lineCap = 'butt';
  const line = (dx, dy, start, end, thickness) => { ctx.lineWidth = thickness; ctx.beginPath(); ctx.moveTo(cx + dx * start, cy + dy * start); ctx.lineTo(cx + dx * end, cy + dy * end); ctx.stroke(); };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { line(dx, dy, 4, radius * .96, hair); line(dx, dy, radius * .42, radius * .96, hair * 3); }
  ctx.strokeStyle = `rgba(${DOT},${alpha})`; line(1, 0, -hair, hair, hair * 2); ctx.restore();
  return exactAlpha;
}
