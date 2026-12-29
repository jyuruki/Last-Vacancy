// Each note describes a stock shot. The numbers next to it come from the
// weapon record shared with the simulation. Trials never grant ownership.
export const handling={
  Pistol:'Tap for each shot. Line up a second walker behind the first.',
  Carbine:'Hold fire through a line of three. Short bursts make the muzzle easier to keep level.',
  Scattergun:'Seven pellets spread out. Get close and aim at the upper chest.',
  SMG:'Hold for a fast stream of rounds. Fire in short runs while moving.',
  Magnum:'Give the barrel time to settle. A single round can pass through three targets.',
  Burst:'Tap once for three rounds. Keep tracking through the last shot.',
  Drum:'A long burst holds a lane. Start moving before the reload.',
  Marksman:'Take a measured shot through a line of up to four residents.',
  Coach:'Two quick shells fire ten pellets each. Stay close and leave space to reload.',
  MachinePistol:'Hold for rapid close fire. Watch the magazine and release between targets.',
  Plasma:'Strike a target or nearby surface to splash the group. Cover stops the burst.',
  Blade:'The spinning blade has a wide edge. It can stun the first walker and cut a second.',
  Relay:'A bolt jumps to two nearby residents. Aim at the edge of a group.',
  Singularity:'Place a gravity well in the path of a crowd. Clear sight pulls them inward.',
  Rewind:'Let a resident advance, then send it back along its path. A new arrival staggers instead.',
  Hijacker:'Turn a surviving resident against its neighbors for five seconds. Watch the mint diamond.',
  Horizon:'Strike the floor between pursuers for a broad plasma burst.',
  Architect:'A circle staggers residents that enter it. Set one across a narrow approach.',
  Harvester:'Every third round restores up to 10 health and bursts on impact. Watch the three bars.',
  Fracture:'Seven shards scatter on impact. Aim down to send them upward through a crowd.',
  RealityFracture:'Nine shards split on impact. The opening pulse also rewinds nearby residents.',
  GravityBreaker:'Fire between targets to lift them and push them apart.',
  Railstorm:'A long electrical chain can reach four neighbors around the impact.',
  PatientZero:'Burn a single target and leave a cloud that slows and damages nearby residents.'
};
export const burstGap=.075;
export const triggerTime=(w,boost=false)=>w.interval/(boost?1.123:1)+((w.burst||1)-1)*burstGap;
export function stockStats(w){
  const n=w.burst||1;
  const fire=w.automatic?'Automatic':n>1?n+'-round burst':'Single';
  const damage=w.pellets>1?w.pellets+' × '+w.damage+' per shell':n>1?n+' × '+w.damage+' per burst':w.damage+' per round';
  return {fire,damage,rate:Math.round(60*n/triggerTime(w))+' rpm'};
}
