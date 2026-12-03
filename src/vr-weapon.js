import * as THREE from 'three';

/** The headset and hand can be on opposite sides of a wall even while the body
 * capsule is clear. Cache that short trace across aim, fire and use this tick. */
export class WeaponPointer {
  constructor() {
    this.head = new THREE.Vector3();
    this.toHand = new THREE.Vector3();
    this.lastHead = new THREE.Vector3();
    this.lastHand = new THREE.Vector3();
  }

  read(vr, camera, world, time, ray) {
    if (!vr?.active) {
      camera.getWorldPosition(ray.origin);
      camera.getWorldDirection(ray.direction);
      return true;
    }
    if (!vr.aim(ray.origin, ray.direction)) return false;
    // The tracked mount has already swept the same segment for this pose.
    const clear = vr.aimClear?.(world);
    if (clear !== undefined) return clear;

    vr.head.getWorldPosition(this.head);
    if (this.world === world && this.time === time && this.lastHead.equals(this.head) &&
        this.lastHand.equals(ray.origin)) return this.clear;

    this.world = world;
    this.time = time;
    this.lastHead.copy(this.head);
    this.lastHand.copy(ray.origin);
    this.toHand.subVectors(ray.origin, this.head);
    const distance = this.toHand.length();
    this.clear = distance < .005 ||
      world.raycastDistance(this.head, this.toHand.divideScalar(distance), distance) >= distance - .004;
    return this.clear;
  }
}

/** An optical view through the equipped scope, rendered into its rear lens.
 * Headset projections remain under the XR runtime's control. */
export class WeaponScope {
  constructor(model) {
    const optic = model.userData.optic;
    const radius = this.radius = .018;
    const sightHeight = model.userData.sightHeight;
    this.target = new THREE.WebGLRenderTarget(192, 192, {
      generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter
    });
    this.lens = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 32),
      new THREE.MeshBasicMaterial({map: this.target.texture})
    );
    this.lens.position.set(0, sightHeight, model.name === 'Pistol' ? .008 : -.052);
    this.lens.visible = false;
    optic.add(this.lens);

    const cross = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-radius, 0, .0004), new THREE.Vector3(radius, 0, .0004),
      new THREE.Vector3(0, -radius, .0004), new THREE.Vector3(0, radius, .0004)
    ]);
    this.reticle = new THREE.LineSegments(cross, new THREE.LineBasicMaterial({color: 0x521d11}));
    this.lens.add(this.reticle);
    this.camera = new THREE.PerspectiveCamera(5, 1, .1, 5000);
    this.eye = new THREE.Vector3();
    this.axis = new THREE.Vector3();
    this.lastDraw = -Infinity;
  }

  update(renderer, scene, vr, time, visible) {
    this.lens.visible = false;
    if (!visible || vr.gunMount?.visible === false || (vr.pointerRay && !vr.pointerRay(vr.primaryHand))) return;
    this.lens.getWorldPosition(this.camera.position);
    this.lens.getWorldQuaternion(this.camera.quaternion);
    this.axis.set(0, 0, 1).applyQuaternion(this.camera.quaternion);
    vr.head.getWorldPosition(this.eye);
    this.eye.sub(this.camera.position);
    const distance = this.eye.length();
    // The reference is the midpoint between the eyes; permit either eye at
    // the eyepiece, while withholding the extra render when aiming elsewhere.
    if (distance < .035 || distance > .7 || this.eye.dot(this.axis) <= 0 ||
        this.eye.cross(this.axis).length() > .11) return;
    if (time < this.lastDraw || time - this.lastDraw >= 1 / 24 - 1e-6) {
      this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(this.radius / (distance * 3)));
      this.camera.updateProjectionMatrix();
      const previousTarget = renderer.getRenderTarget(), xrEnabled = renderer.xr.enabled;
      // Omit the tracked model from its own lens, including the near end of
      // the optic. The shared headset view still renders the full model.
      if (vr.gunMount) vr.gunMount.visible = false;
      try {
        renderer.xr.enabled = false;
        renderer.setRenderTarget(this.target);
        renderer.clear();
        renderer.render(scene, this.camera);
      } finally {
        if (vr.gunMount) vr.gunMount.visible = true;
        renderer.setRenderTarget(previousTarget);
        renderer.xr.enabled = xrEnabled;
      }
      this.lastDraw = time;
    }
    this.lens.visible = true;
  }

  dispose() {
    this.lens.removeFromParent();
    this.lens.geometry.dispose();
    this.lens.material.dispose();
    this.reticle.geometry.dispose();
    this.reticle.material.dispose();
    this.target.dispose();
  }
}
