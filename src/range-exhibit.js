import * as THREE from 'three';
import { fitForDisplay } from './model-library.js';

function standLocation(world, feet, yaw) {
  const eye = feet.clone().add(new THREE.Vector3(0, 1.35, 0));
  for (const radius of [2.6, 1.7, 1.05]) {
    for (const angle of [0, .48, -.48, .9, -.9, 1.6, -1.6, Math.PI]) {
      const x = feet.x - Math.sin(yaw + angle) * radius;
      const z = feet.z - Math.cos(yaw + angle) * radius;
      const y = world.groundY(x, z, feet.y);
      if (!Number.isFinite(y) || Math.abs(y - feet.y) > .55 || !world.canMove(x, z, y, .46, 1.7)) continue;
      const target = new THREE.Vector3(x, y + .85, z);
      const ray = target.clone().sub(eye);
      const distance = ray.length();
      if (world.raycastDistance(eye, ray.normalize(), distance) >= distance - .03) return target.setY(y);
    }
  }
  return null;
}

export function installRangeExhibit(scene, world, player, model, label) {
  const position = standLocation(world, player.position, player.yaw);
  if (!position) throw new Error('Move into open floor space in the shooting range to place the exhibit.');
  const group = new THREE.Group();
  group.name = label;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.52, .58, .6, 24),
    new THREE.MeshStandardMaterial({color: 0x564f42, metalness: .48, roughness: .43}));
  base.position.y = .30;
  const display = fitForDisplay(model, [.98, 1.12, .98]);
  display.position.y = .60;
  group.add(base, display);
  group.position.copy(position);
  scene.add(group);
  return {
    dispose() {
      group.removeFromParent();
      base.geometry.dispose();
      base.material.dispose();
      model.userData.dispose?.();
    }
  };
}
