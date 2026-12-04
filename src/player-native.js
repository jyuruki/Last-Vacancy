// Native release 0.24.0: MotelPlayer.cpp, MotelPlayer.h and MotelWaves.h.
// Values are in metres and seconds; Unreal camera FOV is horizontal.
export const SURVIVOR=Object.freeze({
  radius:.32,height:1.76,crouchHeight:1.04,eye:1.54,crouchEye:.91,downEye:.76,
  walk:4.095,sprint:6.37,aim:2.795,crouch:2.015,
  acceleration:27.3,braking:22.75,jump:4.68,gravity:16.562,
  worldFov:86,weaponFov:75,magazineInsert:.76,
  knifeDamage:114,knifeReach:1.4,knifeRadius:.15,knifeDuration:.34,
  knifeContact:.095,knifeLock:.46,autoReloadDelay:.16,
});

export function verticalFieldOfView(horizontal,aspect){
  return 2*Math.atan(Math.tan(horizontal*Math.PI/360)/Math.max(.1,aspect))*180/Math.PI;
}

// Seat the magazine at the original animation event. Cancelling after that
// event preserves transferred ammunition; cancelling before it transfers none.
export function advanceReload(state,now,gun,capacity){
  if(!state.reloadUntil)return false;
  const phase=(now-state.reloadStart)/(state.reloadUntil-state.reloadStart);
  if(!state.magazineSeated&&phase>=SURVIVOR.magazineInsert){
    const transfer=Math.max(0,Math.min(capacity-gun.mag,gun.reserve));
    gun.mag+=transfer;gun.reserve-=transfer;state.magazineSeated=true;
  }
  if(phase>=1){state.reloadUntil=0;return true;}
  return false;
}

export function refillNativeAmmo(guns,getStats,reserveStacks=0){
  for(const gun of guns.filter(Boolean)){
    const capacity=getStats(gun).magazine;
    gun.mag=capacity;
    gun.reserve=Math.max(gun.reserve,capacity*(gun.id==='Pistol'?8:5)+10*reserveStacks);
  }
}
