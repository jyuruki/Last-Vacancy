import * as THREE from 'three';
import { SURVIVOR } from './player-native.js';

const HANDS = ['right', 'left'];
const FORWARD = new THREE.Vector3(0, 0, -1);
const UP = new THREE.Vector3(0, 1, 0);
const SNAP_ANGLE = Math.PI / 6;
// These factors multiply each headset's own recommended render size. Only
// peripheral shading can change in-place once the XR layer has been created.
const QUALITY = {
  low:    {scale:.80, foveation:.65},
  medium: {scale:.95, foveation:.35},
  high:   {scale:1.10, foveation:.10},
  auto:   {scale:.95, foveation:.35}
};
const axis = value => Number.isFinite(value) && Math.abs(value) > .16 ? THREE.MathUtils.clamp(value, -1, 1) : 0;
const pressed = (hand,index) => !!(hand?.edges & (1 << index));
const neutral = () => ({x: 0, y: 0, dx: 0, dy: 0, fire: false, aim: false, sprint: false, crouch: false});

function readTransform(object, pose) {
  if (!pose) return false;
  const {position: p, orientation: q} = pose.transform;
  if (!(p && q && [p.x,p.y,p.z,q.x,q.y,q.z,q.w].every(Number.isFinite))) return false;
  object.position.set(p.x,p.y,p.z);
  object.quaternion.set(q.x,q.y,q.z,q.w).normalize();
  return true;
}

function heading(quat, direction, fallback) {
  direction.copy(FORWARD).applyQuaternion(quat);
  return Math.hypot(direction.x, direction.z) > .001 ? Math.atan2(-direction.x, -direction.z) : fallback;
}

function menuBeam() {
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,-.04), new THREE.Vector3(0,0,-1.8)]),
    new THREE.LineBasicMaterial({color:0xbce1d1, transparent:true, opacity:.64, toneMapped:false})
  );
  line.frustumCulled = false;
  return line;
}

function createFlashlight() {
  const lamp = new THREE.Group();
  lamp.name = 'Handheld service flashlight';
  const housing = new THREE.Color(0x444e45), rubber = new THREE.Color(0x252a27), trim = new THREE.Color(0xa38c56);
  const glass = new THREE.MeshBasicMaterial({color:0xffedc0, toneMapped:false});
  // A single revolved shell keeps its trim, rubber grip and lit lens cheap to draw.
  const profile = [
    [.001,.115], [.020,.115], [.023,.107], [.022,.089],
    [.023,.084], [.020,.080], [.020,.006], [.024,.003],
    [.024,-.009], [.033,-.032], [.034,-.047], [.031,-.052],
    [.028,-.052], [.026,-.049], [.0001,-.049]
  ];
  const geometry = new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,-z)),16);
  geometry.rotateX(-Math.PI/2);
  // LatheGeometry indexes each angular sector before the next. The rings are
  // assigned per-vertex colors and one housing material on the main body.
  const colors = [];
  const palette = [rubber, rubber, housing, housing, trim, rubber,
    rubber, housing, trim, housing, rubber, trim, rubber, glass.color, glass.color];
  for (let i=0; i<=16; i++) for (const tint of palette) colors.push(tint.r,tint.g,tint.b);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  const bodyMaterial = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.49, metalness:.34});
  const body = new THREE.Mesh(geometry,bodyMaterial);
  lamp.add(body);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(.025,16),glass);
  lens.rotation.y = Math.PI;
  lens.position.z = -.05;
  lamp.add(lens);
  return lamp;
}

function newHand() {
  return {source:null, pose:new THREE.Object3D(), missingFor:Infinity, buttons:0, blocked:0, edges:0, x:0, y:0, trigger:false, ray:new THREE.Ray(), beam:menuBeam()};
}

// Reference-space transforms and the gameplay capsule use metres. The rig
// follows the capsule at the physical head's X/Z, including after a snap turn.
// The regular game camera can consequently remain a world-space head proxy.
export class VRRig {
  constructor({renderer, scene, onAction = () => {}, onStart = () => {}, onEnd = () => {}, onPause = () => {}}) {
    this.renderer = renderer;
    this.onAction = onAction;
    this.onStart = onStart;
    this.onEnd = onEnd;
    this.onPause = onPause;
    this.active = false;
    this.tracked = false;
    this.pending = false;
    this.session = null;
    this.reference = null;
    this.spaceType = 'local-floor';
    this.trackingRoot = new THREE.Group();
    this.trackingRoot.name = 'VR tracking origin';
    this.camera = new THREE.PerspectiveCamera(70, 1, .045, 5000);
    this.trackingRoot.add(this.camera);
    this.trackingRoot.visible = false;
    scene.add(this.trackingRoot);

    this.head = new THREE.Object3D();
    this.localHead = new THREE.Object3D();
    this.rays = {right:new THREE.Object3D(), left:new THREE.Object3D()};
    this.hands = {right:newHand(), left:newHand()};
    this.gunMount = new THREE.Group();
    this.offhandMount = new THREE.Group();
    this.offhandMount.add(createFlashlight());
    scene.add(this.gunMount, this.offhandMount);
    this.mountClips = new Map([this.gunMount,this.offhandMount].map(mount=>[mount,{
      world:null, head:new THREE.Vector3(), hand:new THREE.Vector3(), position:new THREE.Vector3()
    }]));
    this.handOffset = new THREE.Vector3();
    for (const hand of HANDS) {
      const ray = this.rays[hand];
      ray.visible = false;
      ray.add(this.hands[hand].beam);
      scene.add(ray);
    }
    this.gunMount.visible = this.offhandMount.visible = false;

    this.floor = new THREE.Vector3();
    this.previousLocal = new THREE.Vector3();
    this.displacement = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.rotatedOffset = new THREE.Vector3();
    this.lastFloorOffset = 0;
    this.physicalCrouch = false;
    this.crouchDrop = 0;
    this.stepOffset = 0;
    this.frameSeconds = 1/72;
    this.quality = 'auto';
    this.foveation = QUALITY.auto.foveation;
    this.foveationSupported = false;
    this.resetTiming();
    this.primaryHand = 'right';
    this.heading = 0;
    this.wantedYaw = 0;
    this.recenter = true;
    this.baseline = null;
    this.heightOffset = 0;
    this.previousGameYaw = null;
    this.inputs = neutral();
    this.nativePress = new Set();
    this.nativeDown = new Set();
    this.events = [];
    this.snapLatched = false;
    this.menuLatched = false;
    this.crouchToggle = false;
    this.sprintToggle = false;
    this.lastPlaying = null;
    this.hasSessionPose = false;
    this.recenterMenu = false;
    this.invalidPaused = false;
    this.handleReset = () => {
      this.recenter = true;
      this.wantedYaw = heading(this.head.quaternion, this.direction, this.heading);
      this.recenterMenu = true;
    };
    this.handleVisibility = () => {
      if (this.session?.visibilityState && this.session.visibilityState !== 'visible') this.interrupt(true);
    };
    this.handleSelectStart = e => {
      if (!this.tracked) return;
      this.nativeDown.add(e.inputSource);
      this.nativePress.add(e.inputSource);
    };
    this.handleSelectEnd = e => this.nativeDown.delete(e.inputSource);
    this.handleSources = e => {
      for (const removed of e.removed) {
        this.nativePress.delete(removed);
        this.nativeDown.delete(removed);
      }
    };
    this.handleEnd = () => this.finishSession();
    if (renderer.xr) renderer.xr.enabled = true;
  }

  async supported() {
    if (!this.renderer.xr || !globalThis.navigator?.xr) return false;
    try { return await navigator.xr.isSessionSupported('immersive-vr'); }
    catch { return false; }
  }

  resetTiming() {
    this.sampleSeconds = this.sampleFrames = this.lateFrames = this.smoothWindows = 0;
  }

  setFoveation(value) {
    if (!this.foveationSupported) return;
    try {
      this.renderer.xr.setFoveation(value);
      this.foveation = value;
    } catch {
      // Some older runtimes expose the setter but reject writes on the layer.
      this.foveationSupported = false;
    }
  }

  observeFrame(elapsed) {
    if (!Number.isFinite(elapsed) || elapsed <= 0) return;
    this.frameSeconds = Math.min(elapsed,.05);
    if (this.quality !== 'auto' || !this.foveationSupported) return;
    if (!this.tracked || elapsed > .15) { this.resetTiming(); return; }
    const refresh = this.session?.frameRate || 60;
    this.sampleSeconds += elapsed;
    this.sampleFrames++;
    if (elapsed > 1.4/refresh) this.lateFrames++;
    if (this.sampleSeconds < 2) return;

    // Turn shading down after sustained misses. Recovery takes longer so the
    // edge detail does not oscillate during short bursts of activity.
    const late = this.lateFrames / this.sampleFrames;
    this.smoothWindows = late < .03 ? this.smoothWindows+1 : 0;
    const change = late > .15 ? .10 : this.smoothWindows >= 3 ? -.05 : 0;
    const next = THREE.MathUtils.clamp(this.foveation+change,.20,.65);
    if (next !== this.foveation) this.setFoveation(next);
    if (change) this.smoothWindows = 0;
    this.sampleSeconds = this.sampleFrames = this.lateFrames = 0;
  }

  async enter(quality = 'auto') {
    if (this.session || this.pending) return;
    if (!this.renderer.xr || !globalThis.navigator?.xr) throw new Error('Open the game in a WebXR headset browser to enter VR.');
    this.pending = true;
    let session;
    try {
      // requestSession must be the first asynchronous operation in the click.
      session = await navigator.xr.requestSession('immersive-vr', {optionalFeatures:['local-floor']});
      this.session = session;
      this.spaceType = 'local-floor';
      try { await session.requestReferenceSpace('local-floor'); }
      catch { this.spaceType = 'local'; }
      this.renderer.xr.setReferenceSpaceType(this.spaceType);
      this.quality = Object.prototype.hasOwnProperty.call(QUALITY,quality) ? quality : 'auto';
      const preset = QUALITY[this.quality];
      this.renderer.xr.setFramebufferScaleFactor(preset.scale);
      await this.renderer.xr.setSession(session);
      this.foveationSupported = typeof this.renderer.xr.setFoveation === 'function';
      this.setFoveation(preset.foveation);
      this.resetTiming();
      this.reference = this.renderer.xr.getReferenceSpace();
      this.reference?.addEventListener?.('reset', this.handleReset);
      for (const [event, cb] of this.listeners()) session.addEventListener(event, cb);
      this.active = true;
      this.hasSessionPose = this.invalidPaused = this.tracked = this.recenterMenu = false;
      this.recenter = true;
      this.baseline = null;
      this.lastPlaying = null;
      this.trackingRoot.visible = true;
      this.onStart();
    } catch (error) {
      if (session) {
        try { await session.end(); } catch { /* Session may already have ended. */ }
        if (this.session === session) this.finishSession();
      }
      throw error;
    } finally {
      this.pending = false;
    }
  }

  listeners() {
    return [['end',this.handleEnd], ['visibilitychange',this.handleVisibility], ['inputsourceschange',this.handleSources],
      ['selectstart',this.handleSelectStart], ['selectend',this.handleSelectEnd]];
  }

  async exit() { if (this.session) await this.session.end(); }

  finishSession() {
    const notify = this.active;
    for (const [event, cb] of this.listeners()) this.session?.removeEventListener(event, cb);
    this.reference?.removeEventListener?.('reset', this.handleReset);
    this.session = this.reference = null;
    this.active = this.tracked = this.hasSessionPose = false;
    this.trackingRoot.visible = false;
    this.hideHands();
    this.clearControls();
    this.previousGameYaw = null;
    if (notify) this.onEnd();
  }

  hideHands() {
    for (const hand of HANDS) this.rays[hand].visible = false;
    this.gunMount.visible = this.offhandMount.visible = false;
  }

  clearControls() {
    this.inputs = neutral();
    this.nativePress.clear();
    this.nativeDown.clear();
    this.events.length = 0;
    this.sprintToggle = this.crouchToggle = false;
    this.snapLatched = this.menuLatched = true;
    for (const hand of HANDS) {
      this.hands[hand].source = null;
      this.hands[hand].missingFor = Infinity;
      this.hands[hand].buttons = this.hands[hand].blocked = 0;
    }
  }

  interrupt(forcePause = false) {
    this.tracked = false;
    this.hideHands();
    this.clearControls();
    if ((this.hasSessionPose || forcePause) && !this.invalidPaused) {
      this.invalidPaused = true;
      this.handleReset();
      this.onPause();
    }
  }

  // Re-anchor on run start, lobby change or entering VR in a running game.
  place(position, yaw = 0) {
    this.floor.copy(position);
    this.wantedYaw = yaw;
    this.previousGameYaw = null;
    this.stepOffset = this.crouchDrop = 0;
    this.physicalCrouch = false;
    this.recenter = true;
  }

  updateFrame(frame, {game = null, world = null, playing = false} = {}) {
    if (!this.active) return;
    if (!frame || !this.reference || (this.session.visibilityState && this.session.visibilityState !== 'visible')) {
      this.interrupt();
      return;
    }
    const pose = frame.getViewerPose(this.reference);
    if (!readTransform(this.localHead,pose)) {
      // Drop a single invalid sample without applying stale aim or resetting
      // the room origin. Persistent loss and system overlays still pause.
      if (this.tracked) {
        this.tracked = false;
        this.inputs = neutral();
        this.nativePress.clear();
      } else this.interrupt();
      return;
    }
    this.tracked = this.hasSessionPose = true;
    this.invalidPaused = false;
    this.world = world;
    this.frameTime = (this.frameTime || 0) + 1;
    const body = game?.position || this.floor;
    if (this.recenter) {
      this.heading = this.wantedYaw - heading(this.localHead.quaternion, this.direction, 0);
      this.previousLocal.copy(this.localHead.position);
      this.recenter = false;
    }
    if (this.baseline === null) {
      const y = this.localHead.position.y;
      this.heightOffset = this.spaceType === 'local' || y < 1.2 ? SURVIVOR.eye - y : 0;
      this.baseline = y + this.heightOffset;
    }
    const physicalHeight = this.localHead.position.y + this.heightOffset;
    // Separate enter/exit thresholds keep tracking noise from toggling gait.
    this.physicalCrouch = physicalHeight < this.baseline - (this.physicalCrouch ? .29 : .36);
    const modeChanged = this.lastPlaying !== playing;
    if (modeChanged) { this.clearControls(); this.lastPlaying = playing; }
    if (this.recenterMenu && !playing) this.events.push(['recenterMenu']);
    this.recenterMenu = false;
    this.readHands(frame, playing, modeChanged);
    this.inputs.crouch = this.physicalCrouch || this.crouchToggle;
    // Preserve physical head tracking 1:1. Smooth only artificial offsets.
    // The previous simulation tick's crouch state cannot distinguish standing
    // up from being blocked by a ceiling, so check clearance when releasing.
    const blocked = game?.crouching && !this.inputs.crouch && world?.canMove &&
      !world.canMove(body.x,body.z,body.y,SURVIVOR.radius,SURVIVOR.height);
    const lower = this.crouchToggle || blocked;
    const targetDrop = lower ? Math.max(0,this.baseline-SURVIVOR.crouchEye) : 0;
    this.crouchDrop = THREE.MathUtils.damp(this.crouchDrop,targetDrop,18,this.frameSeconds);
    const drop = Math.min(this.crouchDrop,Math.max(0,physicalHeight-.45));
    this.stepOffset *= Math.exp(-18*this.frameSeconds);
    this.lastFloorOffset = this.heightOffset - drop;
    this.displacement.copy(this.localHead.position).sub(this.previousLocal);
    this.displacement.y = 0;
    this.previousLocal.copy(this.localHead.position);
    this.displacement.applyAxisAngle(UP, this.heading);
    if (this.displacement.lengthSq() < 1 && (!game || (playing && game.health > 0 && !game.transit?.riding))) {
      this.moveRoomScale(body, world, game);
    }
    this.followFloor(body,game);
    this.updateTransforms();
    // Invoke commands only after both hands and the viewer have current poses.
    // Allow simultaneous gameplay inputs, e.g. jumping while firing a
    // semi-automatic. Menu transitions accept only the first activation.
    const count = playing ? this.events.length : Math.min(1,this.events.length);
    for (let i = 0; i < count; i++) this.onAction(...this.events[i]);
    this.events.length = 0;
  }

  followFloor(position,game) {
    const rise = position.y-this.floor.y;
    if (!game?.grounded || game.transit?.riding || Math.abs(rise)>.45) this.stepOffset = 0;
    else if (Math.abs(rise)>.035) this.stepOffset = THREE.MathUtils.clamp(this.stepOffset-rise,-.35,.35);
    this.floor.copy(position);
  }

  moveRoomScale(body, world, game) {
    const delta = this.displacement;
    const distance = Math.hypot(delta.x, delta.z);
    if (distance < .0001) return;
    if (!game || !world) { body.add(delta); return; }
    const steps = Math.ceil(distance / .1);
    const height = this.inputs.crouch ? SURVIVOR.crouchHeight : SURVIVOR.height;
    const move = (x, z) => {
      const floor = world.groundY(x, z, body.y);
      const step = game.grounded && Number.isFinite(floor) && Math.abs(floor - body.y) <= .45;
      const y = step ? floor : body.y;
      if (!world.canMove(x, z, y, SURVIVOR.radius, height)) return;
      body.set(x, y, z);
      if (game.grounded && !step) { game.grounded = false; game.vertical = 0; }
    };
    for (let i = 0; i < steps; i++) {
      if (delta.x) move(body.x + delta.x / steps, body.z);
      if (delta.z) move(body.x, body.z + delta.z / steps);
    }
  }

  readHands(frame, playing, modeChanged) {
    let rightSource, leftSource;
    const sources = this.session.inputSources || [];
    for (let i=0; i<sources.length; i++) {
      const source = sources[i];
      if (source.handedness === 'left') leftSource = source;
      else if (source.handedness === 'right' || !rightSource) rightSource = source;
    }
    for (const hand of HANDS) {
      const entry = this.hands[hand];
      const source = hand === 'right' ? rightSource : leftSource;
      const changed = entry.source !== source;
      if (changed) { entry.buttons = entry.blocked = 0; entry.missingFor = Infinity; }
      entry.source = source;
      const pose = source?.targetRaySpace && frame.getPose(source.targetRaySpace, this.reference);
      const tracked = readTransform(entry.pose, pose);
      this.rays[hand].visible = tracked;
      if (!tracked) { entry.missingFor += this.frameSeconds; continue; }
      const pad = source.gamepad;
      // Six xr-standard buttons fit in one mask. Keep the old mask through a
      // brief pose loss so an already-held button cannot create a second edge.
      let buttons = this.nativeDown.has(source) ? 1 : 0;
      for (let i=0; i<6; i++) if (pad?.buttons?.[i]?.pressed) buttons |= 1 << i;
      if (changed || modeChanged || entry.missingFor > .055) entry.blocked = buttons;
      else if (entry.missingFor > 0) entry.blocked |= buttons & ~entry.buttons;
      entry.blocked &= buttons;
      entry.edges = buttons & ~entry.buttons & ~entry.blocked;
      if (!entry.missingFor && !(entry.buttons & 1) && this.nativePress.has(source)) entry.edges |= 1;
      entry.missingFor = 0;
      entry.buttons = buttons;
      const axes = pad?.axes;
      const stick = axes?.length >= 4 ? 2 : 0;
      entry.x = axis(axes?.[stick]);
      entry.y = axis(axes?.[stick+1]);
      entry.trigger = !!(buttons & ~entry.blocked & 1);
    }
    this.nativePress.clear();
    const right = this.rays.right.visible ? this.hands.right : null;
    const left = this.rays.left.visible ? this.hands.left : null;
    // A temporarily occluded right controller must never transfer firing to
    // the flashlight hand. The other hand is a fallback on a one-hand system.
    const primary = rightSource ? 'right' : 'left';
    if (this.primaryHand !== primary && this.hands[primary].trigger) {
      const switched = this.hands[primary];
      switched.blocked |= 1;
      switched.edges &= ~1;
      switched.trigger = false;
    }
    this.primaryHand = primary;
    const x = left?.x || 0, y = -(left?.y || 0), len = Math.max(1,Math.hypot(x,y));
    this.inputs = neutral();
    if (playing) {
      const dominant = this.primaryHand === 'right' ? right : left;
      this.inputs.x = x / len;
      this.inputs.y = y / len;
      this.inputs.fire = !!dominant?.trigger;
      this.inputs.aim = !!(right && left?.trigger);
      if (pressed(left,3)) this.sprintToggle = !this.sprintToggle;
      if (pressed(right,3)) this.crouchToggle = !this.crouchToggle;
      this.inputs.sprint = this.sprintToggle;
      const stickX = right?.x || 0;
      if (Math.abs(stickX) < .35) this.snapLatched = false;
      if (Math.abs(stickX) > .7 && !this.snapLatched) {
        this.heading -= Math.sign(stickX) * SNAP_ANGLE;
        this.snapLatched = true;
      }
      if (pressed(left,5)) this.events.push(['pause']);
      if (pressed(right,4)) this.events.push(['interact']);
      if (pressed(right,5)) this.events.push(['reload']);
      if (pressed(left,4)) this.events.push(['jump']);
      if (pressed(right,1)) this.events.push(['knife']);
      if (pressed(left,1)) this.events.push(['switch']);
      if (pressed(dominant,0)) this.events.push(['trigger']);
    } else {
      if (pressed(left,5) || pressed(left,3) || pressed(right,3)) this.events.push(['recenterMenu']);
      if (pressed(right,5)) this.events.push(['back']);
      for (const hand of HANDS) if (this.rays[hand].visible && pressed(this.hands[hand],0)) this.events.push(['select',hand]);
      const scroll = Math.abs(right?.y || 0) > .35 ? right.y : left?.y || 0;
      if (Math.abs(scroll) < .35) this.menuLatched = false;
      if (Math.abs(scroll) > .7 && !this.menuLatched) {
        this.events.push([scroll < 0 ? 'menuUp' : 'menuDown']);
        this.menuLatched = true;
      }
    }
    for (const hand of HANDS) this.hands[hand].beam.visible = !playing;
  }

  updateTransforms() {
    const rig = this.trackingRoot;
    rig.rotation.set(0,this.heading,0);
    this.rotatedOffset.copy(this.localHead.position).applyQuaternion(rig.quaternion);
    rig.position.set(this.floor.x - this.rotatedOffset.x, this.floor.y + this.lastFloorOffset + this.stepOffset, this.floor.z - this.rotatedOffset.z);
    rig.updateWorldMatrix(true,false);
    this.worldPose(this.localHead,this.head);
    for (const hand of HANDS) {
      const target = this.rays[hand];
      if (this.hands[hand].missingFor > .055) continue;
      this.worldPose(this.hands[hand].pose,target);
      const ray = this.hands[hand].ray;
      ray.origin.copy(target.position);
      ray.direction.copy(FORWARD).applyQuaternion(target.quaternion);
    }
    // Briefly hold only the visual pose on a dropped controller sample.
    // pointerRay()/aim() still require a fresh tracked sample for actions.
    this.copyMount(this.primaryHand,this.gunMount);
    this.copyMount(this.primaryHand === 'right' ? 'left' : null,this.offhandMount);
  }

  worldPose(local, target) {
    target.position.copy(local.position).applyQuaternion(this.trackingRoot.quaternion).add(this.trackingRoot.position);
    target.quaternion.copy(this.trackingRoot.quaternion).multiply(local.quaternion);
    target.updateWorldMatrix(false,false);
  }

  copyMount(hand, target) {
    const pose = this.rays[hand];
    target.visible = !!pose && this.hands[hand].missingFor <= .055;
    if (!target.visible) return;
    target.position.copy(pose.position);
    if (this.world?.raycastDistance) {
      // Keep the visible equipment and torch emitter on the near side of
      // walls. Preserve raw tracking for menus and the combat obstruction test.
      const cache = this.mountClips.get(target);
      if (cache.world === this.world && cache.time === this.frameTime && cache.head.equals(this.head.position) && cache.hand.equals(pose.position)) {
        target.position.copy(cache.position);
      } else {
        this.handOffset.subVectors(pose.position, this.head.position);
        const length = this.handOffset.length();
        cache.clear = true;
        if (length > .005) {
          const hit = this.world.raycastDistance(this.head.position, this.handOffset.divideScalar(length), length + .075);
          cache.clear = hit >= length - .004;
          if (hit < length + .075) target.position.copy(this.head.position).addScaledVector(this.handOffset,Math.max(0,hit-.075));
        }
        cache.head.copy(this.head.position); cache.hand.copy(pose.position);
        cache.world = this.world; cache.time = this.frameTime;
        cache.position.copy(target.position);
      }
    }
    target.quaternion.copy(pose.quaternion);
    // The render pass traverses equipped models once. A scope that needs a
    // world-space pose earlier updates its own ancestor chain on demand.
    target.updateWorldMatrix(false,false);
  }

  syncPlayer(game, camera) {
    if (!game || !this.tracked) return;
    // Transit cabins and station arrivals may explicitly turn the player.
    const turned = this.previousGameYaw !== null && Math.abs(game.yaw - this.previousGameYaw) > 1e-5;
    if (turned) this.heading += game.yaw - this.previousGameYaw;
    if (turned || !this.floor.equals(game.position)) {
      this.followFloor(game.position,game);
      this.updateTransforms();
    }
    game.yaw = heading(this.head.quaternion, this.direction, game.yaw);
    game.pitch = Math.asin(THREE.MathUtils.clamp(this.direction.y,-1,1));
    this.previousGameYaw = game.yaw;
    camera.position.copy(this.head.position);
    camera.quaternion.copy(this.head.quaternion);
    camera.updateMatrixWorld(true);
  }

  poll() { return {...this.inputs}; }

  pointerRay(hand) {
    if (!this.tracked) return null;
    const wanted = hand || (this.rays.right.visible ? 'right' : 'left');
    return this.rays[wanted]?.visible ? this.hands[wanted].ray : null;
  }

  aimClear(world) {
    const cache = this.mountClips.get(this.gunMount);
    if (world === cache.world && this.frameTime === cache.time) return cache.clear;
    return undefined;
  }

  aim(origin, direction) {
    const ray = this.pointerRay(this.primaryHand);
    if (!ray) return false;
    origin.copy(ray.origin);
    direction.copy(ray.direction);
    return true;
  }
}
