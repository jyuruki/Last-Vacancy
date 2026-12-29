import {bearing,clamp,dist,offset,wrap} from './math.js';

// The centre may be several metres from the reticle or slightly off-grid.
// Preserve that offset on pickup. Walking translates the whole segment,
// turning sweeps it around the player and looking down draws it closer.
export function gripWall(a,p){
  return {original:{...a},bearing:wrap(bearing(p,a)-p.yaw),distance:dist(a,p),pitch:p.pitch};
}
export function dragWall(grip,p,snap){
  const a=grip.original,r=grip.distance;
  const d=clamp(r+(p.pitch-grip.pitch)*clamp(r*1.4,3,7),0,Math.max(12,r));
  const v=offset(p,p.yaw+grip.bearing,0,d);
  if(dist(a,v)<.038)return a;
  const at=snap(v);
  return {...a,x:at.x,z:at.z};
}
export function gripHeight(p){
  // Keep the measuring tool in the hand while sighting along the floor.
  const pitch=clamp(p.pitch,-1,.5),walk=p.walk*Math.sin(p.phase);
  return [-.274,1.414+.481*Math.sin(pitch)+walk*.014,.11+.49*Math.cos(pitch)];
}
