import * as THREE from 'three';
import { nativeQuaternion } from './native-collision.js';
import { transitStationTransform } from './transit.js';

// Dimensions/colors follow DrawExpedition, DrawVenueDevice and BuildShopShutter.
// Arguments to the small part builder stay in original UE centimetres/Z-up.
const V = p => new THREE.Vector3(p[0], p[2], p[1]).multiplyScalar(.01);
const UP = new THREE.Vector3(0, 1, 0);
const C = { enamel: 0x374642, ink: 0x1c2020, brass: 0xb98f4b, ivory: 0xd9d7b5, steel: 0x617272, mint: 0x4b9389, white: 0xe7dfc2, red: 0xa53726 };

export class NativeExpeditionArt {
  constructor(scene, world) {
    this.scene = scene; this.world = world;
    this.group = new THREE.Group(); this.group.name = 'Original expedition and venue devices'; scene.add(this.group);
    this.box = new THREE.BoxGeometry(1, 1, 1); this.cylinder = new THREE.CylinderGeometry(.5, .5, 1, 16);
    this.materials = new Map(); this.textures = []; this.labels = []; this.effects = []; this.disabled = []; this.replacements = [];
  }
  _material(color) {
    if (!this.materials.has(color)) this.materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .63, metalness: .12 }));
    return this.materials.get(color);
  }
  _builder(parent) {
    const buckets = new Map();
    const part = (type, pos, size, color, rot = [0, 0, 0]) => {
      const key = `${type}:${color}`;
      if (!buckets.has(key)) buckets.set(key, { type, color, records: [] });
      buckets.get(key).records.push(new THREE.Matrix4().compose(V(pos), nativeQuaternion(...rot), V(size)));
    };
    return {
      box: (p, s, c, r) => part(0, p, s, c, r),
      cylinder: (p, s, c, r) => part(1, p, s, c, r),
      tube: (a, b, diameter, color) => {
        const A = V(a), B = V(b), axis = B.clone().sub(A), key = `1:${color}`;
        if (!buckets.has(key)) buckets.set(key, { type: 1, color, records: [] });
        buckets.get(key).records.push(new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, axis.clone().normalize()), new THREE.Vector3(diameter / 100, axis.length(), diameter / 100)));
      },
      finish: () => {
        for (const { type, color, records } of buckets.values()) {
          const mesh = new THREE.InstancedMesh(type ? this.cylinder : this.box, this._material(color), records.length);
          records.forEach((matrix, i) => mesh.setMatrixAt(i, matrix)); mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); parent.add(mesh);
        }
      },
    };
  }
  _label(parent, text, position, height, color = C.ivory, yaw = 0) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 96;
    const context = canvas.getContext('2d'), texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; this.textures.push(texture);
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const geometry = new THREE.PlaneGeometry(height * .012 * canvas.width / canvas.height, height * .012);
    const mesh = new THREE.Mesh(geometry, material); mesh.position.copy(V(position)); mesh.rotation.y = Math.PI / 2 - yaw * Math.PI / 180; parent.add(mesh);
    const label = { text: '', mesh, set: value => {
      if (label.text === value) return; label.text = value;
      context.clearRect(0, 0, canvas.width, canvas.height); context.font = 'bold 80px monospace'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
      context.fillText(value, 512, 48, 1000); texture.needsUpdate = true;
    } };
    label.set(text); this.labels.push(label); return label;
  }
  _solid(root, position, size, roomId, type = 0) {
    root.updateMatrixWorld(true);
    const matrix = new THREE.Matrix4().compose(V(position), new THREE.Quaternion(), V(size)).premultiply(root.matrixWorld);
    const bounds = new THREE.Box3(new THREE.Vector3(-.5, -.5, -.5), new THREE.Vector3(.5, .5, .5)).applyMatrix4(matrix);
    const collider = { min: bounds.min, max: bounds.max, enabled: true, roomId, nativeShape: type };
    this.world.colliders.push(collider); this.replacements.push(collider);
  }
  add(item, state) {
    const t = transitStationTransform(item), root = new THREE.Group(); root.position.copy(t.position); root.rotation.y = Math.atan2(-t.forward.z, t.forward.x); this.group.add(root);
    state.art = { root };
    if (item.model) { this.disabled.push({ model: item.model, visible: item.model.visible }); item.model.visible = false; }
    for (const collider of item.colliders || []) { this.disabled.push({ collider, enabled: collider.enabled }); collider.enabled = false; }
    const kind = item.nativeItem || item.deviceKind;
    if (kind === 'ServicePhone') this._phone(item, state);
    else if (kind === 'Washdown') this._valve(item, state);
    else if (kind === 'ShopShutter') this._shutter(item, state);
    else this._panel(item, state);
    this.world.fixtureLighting?.apply(root);
    if (state.art.prize && state.art.prize.parent !== root) this.world.fixtureLighting?.apply(state.art.prize);
  }
  _panel(item, state) {
    const { root } = state.art, b = this._builder(root), k = item.panelKind;
    const accent = k === 6 ? 0x70cbcf : k === 5 ? 0xe17940 : k >= 8 ? 0xac6bb7 : 0x6ebc9a;
    b.box([0, 0, 105], [15, 94, 67], C.enamel); b.box([8, 0, 109], [3, 84, 51], C.brass); b.box([10, 0, 109], [3, 81, 48], C.ink);
    for (const side of [-1, 1]) for (const i of [-1, 1]) b.cylinder([10, side * 44, 105 + i * 29], [3, 3, 2], C.ivory, [90, 0, 0]);
    this._label(root, (item.label || '').toUpperCase(), [12, 0, 125], 5);
    state.art.display = this._label(root, 'READY', [13, 13, 106], 6, accent);
    for (let i = 0; i < 7; i++) b.box([12, -35 + i * 4, 93], [2, 2, 8 + i * .55], accent);
    const dial = new THREE.Group(); dial.position.copy(V([14, -21, 108])); root.add(dial); state.art.dial = dial;
    const d = this._builder(dial); d.cylinder([0, 0, 0], [21, 21, 5], C.brass, [90, 0, 0]); d.box([4, 0, 3], [3, 3, 13], C.ivory); d.finish();
    const prize = new THREE.Group(); root.add(prize); state.art.prize = prize; const p = this._builder(prize);
    if (k === 5) {
      b.box([6, 0, 184], [11, 31, 73], C.enamel); b.box([91, 0, 218], [180, 26, 13], C.enamel);
      for (const side of [-1, 1]) { b.box([71, side * 13, 205], [128, 5, 8], C.brass, [11, 0, 0]); for (let i = 0; i < 7; i++) b.box([40 + i * 23, side * 60, 1.1], [16, 6, 1.2], accent); }
      prize.position.copy(V([109, 0, 194])); p.cylinder([0, 0, 10], [21, 21, 29], C.brass); p.box([0, 0, -3], [130, 95, 11], C.ink); p.box([0, 0, -10], [128, 94, 4], accent);
    } else if (k === 4) {
      for (const side of [-1, 1]) { b.cylinder([14, side * 28, 149], [12, 12, 44], C.brass); for (let i = 0; i < 4; i++) b.cylinder([14, side * 28, 138 + i * 6], [20, 20, 3], C.ivory); b.cylinder([14, side * 28, 169], [16, 16, 5], C.brass); }
    } else if (k === 3 || k === 6) {
      b.box([3, 0, 160], [14, 83, 35], C.enamel); for (let i = -3; i <= 3; i++) b.box([12, i * 10, 160], [5, 4, 27], k === 6 ? accent : C.ivory, [0, 0, 14]);
    } else if (k === 12) {
      for (let i = 0; i < 3; i++) { b.cylinder([5, -32 + i * 32, 158], [19, 19, 11], C.ink, [90, 0, 0]); b.cylinder([12, -32 + i * 32, 158], [11, 11, 5], i === 0 ? 0xd7523c : C.ivory, [90, 0, 0]); }
      this.group.add(prize); prize.visible = false;
      p.box([0, 0, 58], [310, 83, 111], 0xd2d3c7); p.box([0, 0, 117], [318, 89, 13], C.enamel);
      for (const side of [-1, 1]) {
        p.box([0, side * 43, 44], [309, 4, 11], 0x1f8b7a);
        for (let j = -2; j <= 2; j++) p.box([j * 57, side * 43, 84], [41, 3, 35], C.ink);
        p.box([side * 154, 0, 82], [5, 71, 39], C.ink);
        for (const lamp of [-1, 1]) p.box([side * 159, lamp * 26, 56], [3, 13, 9], C.ivory);
      }
    } else if ([9, 11, 13].includes(k)) {
      const mineral = k === 9 ? 0x753935 : 0x6a73ab;
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; p.box([15, 27 * Math.cos(a), 27 * Math.sin(a)], [4, 12, 3], i % 3 ? C.brass : mineral, [0, 0, -i * 30]); }
      p.box([16, 0, 0], [14, 15, 15], mineral, [44, 23, 45]); prize.position.copy(V([0, 0, 171]));
    } else if (k === 8) {
      for (let i = -2; i <= 2; i++) { b.cylinder([7, i * 14, 157], [9, 9, 32], i % 2 ? accent : C.ivory); for (const z of [140, 174]) b.cylinder([7, i * 14, z], [13, 13, 4], C.brass); }
    } else if (k === 7 || k === 10) {
      b.box([9, 0, 143], [15, 91, 5], C.brass);
      for (let i = -2; i <= 2; i++) { b.box([8, i * 16, 151], [11, 13, 12 + (i + 2) * 1.4], k === 7 ? C.brass : C.enamel); b.box([15, i * 16, 150], [1, 7, 3], C.ivory); }
    }
    b.finish(); p.finish();
  }
  _phone(item, state) {
    const { root } = state.art, b = this._builder(root), ink = 0x1d282e;
    b.box([0, 0, 3], [48, 59, 6], C.steel); b.box([0, 0, 61], [19, 30, 117], C.mint); b.box([0, 0, 127], [29, 55, 69], C.mint);
    b.box([11, 0, 133], [12, 49, 54], ink); b.box([9, 0, 171], [43, 70, 6], C.mint); b.box([18, -13, 139], [8, 7, 22], ink);
    b.box([21, -13, 149], [14, 11, 9], C.steel); b.box([21, -13, 128], [14, 11, 9], C.steel);
    b.tube([20, -16, 124], [18, -18, 107], 2, ink); b.tube([18, -18, 107], [12, -8, 110], 2, ink); b.box([18, 9, 137], [4, 17, 22], C.steel);
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) b.box([21, 4 + x * 5, 131 + y * 5], [2, 3, 3], C.white);
    b.box([17, 0, 156], [6, 45, 9], ink); this._label(root, 'SERVICE', [21, 0, 156], 6.3, C.white); this._label(root, item.label || '', [16, 0, 110], 4.5, C.white);
    const lamp = new THREE.Mesh(this.box, this._material(0xd2a449)); lamp.position.copy(V([15, 0, 162])); lamp.scale.copy(V([7, 24, 4])); root.add(lamp); state.art.lamp = lamp;
    b.finish(); this._solid(root, [0, 0, 61], [19, 30, 117], item.roomId); this._solid(root, [0, 0, 127], [29, 55, 69], item.roomId);
  }
  _valve(item, state) {
    const { root } = state.art, b = this._builder(root), ink = 0x1d282e, brass = 0xd2a449;
    b.cylinder([0, 0, 46.5], [18, 18, 89], C.red); b.tube([0, 0, 4], [0, 0, 10], 34, C.steel); b.tube([0, 0, 76], [27, 0, 76], 23, C.red);
    b.tube([23, 0, 76], [32, 0, 76], 31, brass); b.tube([32, 0, 76], [34, 0, 76], 18, ink); b.tube([0, 0, 89], [0, 0, 112], 7, C.steel);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, end = (i + 1) * Math.PI / 4, p = [19 * Math.cos(a), 19 * Math.sin(a), 112]; b.tube(p, [19 * Math.cos(end), 19 * Math.sin(end), 112], 3.9, C.red); if (!(i % 2)) b.tube([0, 0, 112], p, 2.8, C.steel); }
    b.tube([-7, 0, 84], [-7, 0, 131], 5, C.steel); b.box([-5, 0, 131], [5, 60, 17], ink); this._label(root, 'WASHDOWN', [0, 0, 132], 7, C.white); b.finish();
    const jets = new THREE.InstancedMesh(this.cylinder, this._material(0x94e3eb), 13); jets.frustumCulled = false; jets.visible = false; root.add(jets); state.art.jets = jets;
    this._solid(root, [0, 0, 46.5], [18, 18, 89], item.roomId, 1);
  }
  _shutter(item, state) {
    const { root } = state.art, b = this._builder(root), frame = 0x4a605e, steel = 0x7e9193, shadow = 0x304245, apron = 0xc0c6b2, rubber = 0x242c2b, ochre = 0xd8a84a;
    b.box([0, 0, 231], [23, 227, 31], frame); b.box([0, 0, 219], [27, 225, 5], steel);
    for (const side of [-1, 1]) {
      b.box([0, side * 106, 111], [12, 8, 214], frame); b.box([0, side * 103, 111], [7, 3, 214], shadow);
      b.box([side * 13, 107, 111], [8, 20, 32], rubber); b.box([side * 18, 107, 112], [2, 15, 26], apron); b.box([side * 19.5, 107, 117], [2.4, 7, 5], 0x539a78); b.box([side * 19.5, 107, 108], [2.4, 7, 5], ochre);
      this._label(root, 'SECURITY', [side * 13, 0, 231], 8.5, 0xe9e2c6, side === 1 ? 0 : 180);
    }
    b.finish(); state.art.slats = [];
    // Seventeen courses retain independent source motion, but share five draw
    // calls instead of creating thirty-four individual meshes per storefront.
    const groups = new Map();
    const entry = color => {
      if (!groups.has(color)) groups.set(color, { color, count: 0, mesh: null });
      const group = groups.get(color); return { group, index: group.count++ };
    };
    for (let i = 0; i < 17; i++) state.art.slats.push({ slat: entry(i === 16 ? rubber : i % 3 ? steel : apron), lip: entry(i === 16 ? ochre : frame) });
    for (const group of groups.values()) {
      group.mesh = new THREE.InstancedMesh(this.box, this._material(group.color), group.count);
      group.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.6); root.add(group.mesh);
    }
    this.shutter(state, 0);
  }
  shutter(state, fraction) {
    if (!state.art?.slats) return;
    const bottom = 2.16 - 2.13 * fraction, pitch = 2.13 / 17;
    const matrix = new THREE.Matrix4(), identity = new THREE.Quaternion(), dirty = new Set();
    state.art.slats.forEach(({ slat, lip }, i) => {
      const lower = bottom + (16 - i) * pitch, visible = THREE.MathUtils.clamp(2.16 - lower, 0, pitch);
      matrix.compose(new THREE.Vector3(0, lower + visible / 2, 0), identity, visible > .001 ? new THREE.Vector3(.078, visible, 2.08) : new THREE.Vector3()); slat.group.mesh.setMatrixAt(slat.index, matrix);
      matrix.compose(new THREE.Vector3(0, lower + .0125, 0), identity, visible > .025 ? new THREE.Vector3(.109, .025, 2.07) : new THREE.Vector3()); lip.group.mesh.setMatrixAt(lip.index, matrix);
      dirty.add(slat.group.mesh); dirty.add(lip.group.mesh);
    });
    for (const mesh of dirty) { mesh.instanceMatrix.needsUpdate = true; mesh.visible = fraction > .0001; }
  }
  train(state, position, length = 1) {
    const prize = state.art?.prize; if (!prize) return;
    prize.visible = !!position; if (position) { prize.position.copy(position); prize.scale.set(length, 1, 1); }
  }
  update(item, state, age) {
    const art = state.art; if (!art) return;
    if (art.lamp) art.lamp.visible = !state.active || age % .59 < .36;
    if (art.jets) {
      art.jets.visible = state.active;
      if (state.active) for (let i = 0; i < 13; i++) {
        const t = (age * (1.8 + .03 * i) + i / 13) % 1, angle = i * 2.399 + age * .8, length = Math.min(145, t * 600 + 4), x = 34 + t * 706, spread = t * 43;
        const matrix = new THREE.Matrix4().compose(V([x - length / 2, spread * Math.sin(angle), 78 + spread * Math.cos(angle) - 27 * t * t]), nativeQuaternion(90, 0, 0), new THREE.Vector3(.023 + t * .047, length / 100, .023 + t * .047));
        art.jets.setMatrixAt(i, matrix); art.jets.instanceMatrix.needsUpdate = true;
      }
    }
    const k = item.panelKind, running = [3, 4, 5, 6, 12].includes(k) && state.active, phase = k === 11 && state.setting && !state.active, aligned = phase && age % 3 >= 1.75;
    if (art.dial) art.dial.quaternion.copy(nativeQuaternion(0, 0, running ? 40 + 34 * Math.sin(age * 9) : phase ? aligned ? 0 : 90 * Math.sin(age * 4) : state.setting * 90));
    if (k === 5 && art.prize) { const stroke = running ? age % 1.5 : .75, lift = THREE.MathUtils.clamp(Math.min(stroke / .42, (1.5 - stroke) / .14), 0, 1); art.prize.position.copy(V([109, 0, 194 - 151 * (1 - lift)])); }
    if (k === 11 && art.prize && phase) art.prize.quaternion.copy(nativeQuaternion(0, 0, aligned ? 0 : age * 126));
    if (art.display) {
      const cooldown = { 3: 37, 4: 46, 5: 39, 6: 43, 12: 43.3 }[k];
      const caption = k === 12 ? state.active ? age >= 1.55 ? 'EXPRESS' : 'STAND CLEAR' : age < 43.3 ? 'SIGNAL RED' : 'SIGNAL READY' : running ? 'ACTIVE' : phase ? aligned ? 'LOCK' : 'SCAN' : age < cooldown ? 'COOLING' : state.active ? 'CLAIMED' : state.setting ? `CH ${state.setting}` : 'READY';
      art.display.set(caption);
    }
  }
  arc(a, b) {
    const geometry = new THREE.BufferGeometry().setFromPoints([a, b]), material = new THREE.LineBasicMaterial({ color: 0xaeeaff, transparent: true });
    const mesh = new THREE.Line(geometry, material); this.group.add(mesh); this.effects.push({ mesh, age: 0, duration: .22 });
  }
  cue(kind, point) {
    const geometry = new THREE.IcosahedronGeometry(.42, 0), material = new THREE.MeshBasicMaterial({ color: kind === 'frost' ? 0xc6f5fc : 0xffddad, wireframe: true, transparent: true });
    const mesh = new THREE.Mesh(geometry, material); mesh.position.copy(point); this.group.add(mesh); this.effects.push({ mesh, age: 0, duration: .35 });
  }
  tick(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) { const e = this.effects[i]; e.age += dt; e.mesh.material.opacity = Math.max(0, 1 - e.age / e.duration); if (e.age >= e.duration) { e.mesh.removeFromParent(); e.mesh.geometry.dispose(); e.mesh.material.dispose(); this.effects.splice(i, 1); } }
  }
  dispose() {
    this.group.removeFromParent(); this.box.dispose(); this.cylinder.dispose();
    for (const material of this.materials.values()) material.dispose();
    for (const texture of this.textures) texture.dispose();
    for (const label of this.labels) { label.mesh.geometry.dispose(); label.mesh.material.dispose(); }
    for (const effect of this.effects) { effect.mesh.geometry.dispose(); effect.mesh.material.dispose(); }
    for (const entry of this.disabled) { if (entry.model) entry.model.visible = entry.visible; else entry.collider.enabled = entry.enabled; }
    for (const collider of this.replacements) collider.enabled = false;
  }
}
