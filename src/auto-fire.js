/** Target intent stays held between shots, so cooldowns cannot flicker sprint. */
export function autoFireIntent(game, origin, direction, { enabled = true, inputActive = false, hidden = false } = {}) {
  if (!enabled || !inputActive || hidden || game?.state !== 'playing' || game.health <= 0) return null;
  if (game.weaponInMachine || game.time < game.knifeUntil || game.reloadUntil > game.time) return null;

  const gun = game.weapons[game.slot];
  if (!gun) return null;
  if (gun.mag <= 0 && gun.reserve <= 0 && game.time >= game.infiniteUntil) return null;

  // First test the inexpensive enemy volumes. Survival's empty aim never
  // traces world geometry. The gallery also has three physical lane plates;
  // acquire one only before the nearest body, including a converted ally.
  const hit = game.director.raycast(origin, direction, 120, true)[0];
  const world = game.director.world;
  if (game.gallery) {
    const plate = world.hitTarget?.(origin, direction, hit?.distance ?? 120);
    if (plate && (!hit || plate.distance < hit.distance)) return plate;
  }
  if (!hit?.enemy.alive || game.time < (hit.enemy.convertedUntil || 0)) return null;
  const wall = world.raycastDistance?.(origin, direction, hit.distance) ?? hit.distance;
  return wall < hit.distance ? null : hit;
}

/** Request the ordinary trigger only when ready; firing still owns all clocks. */
export function autoFireTarget(game, origin, direction, options) {
  if (!game || game.time < game.nextShot || game.burstLeft > 0) return null;
  // Preserve the normal empty-magazine delay and do not repeatedly dry-fire.
  const gun = game.weapons[game.slot];
  if (gun?.mag <= 0 && game.time >= game.infiniteUntil && game.autoReloadAt > game.time) return null;
  return autoFireIntent(game, origin, direction, options);
}
