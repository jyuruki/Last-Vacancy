// Choose a slot only when entering a race or changing the HUD. Keep space
// for three digits of speed, rank and six minutes of split times, even on
// the grid. The camera never has to measure DOM nodes in the draw loop.
export function mirrorSlot(plan,placed,timed){
  if(!plan)return null;
  const {width,height,bounds:{l,r,t}}=plan;
  const centre=width*.5;
  const controls=placed?[...placed.values()]:plan.slots;
  const blocks=[...controls,...plan.fixed,{x:l,y:t,w:151,h:39}];
  if(timed)blocks.push({x:centre-101,y:t,w:202,h:87});
  const max=Math.min(223,Math.round(height*.36),Math.floor(width*.238));
  const fits=(x,y,w,h)=>x>=l&&x+w<=r&&y+h<height*.322&&blocks.every(b=>
    x+w+5<=b.x||b.x+b.w+5<=x||y+h+5<=b.y||b.y+b.h+5<=y);
  const align=(x,y,w)=>{
    const h=w*56/192;
    if(fits(x,y,w,h))return {x,y,w,h};
  };
  for(let w=max;w>=92;w-=4){
    const slot=(!timed&&align(centre-w/2,t+5,w))||
      align(centre-109-w,t+5,w)||align(centre+109,t+5,w);
    if(slot)return slot;
  }
  // Compact displays and remapped buttons may have no room in the top row.
  for(let w=max;w>=84;w-=4){
    const slot=align(l,t+47,w)||align(r-w,t+53,w);
    if(slot)return slot;
  }
  return null;
}

export function placeMirror(screen,cam,slot,width,height){
  const half=Math.tan(cam.fov*Math.PI/360)*.51;
  const px=2*half/height;
  screen.quaternion.copy(cam.quaternion);
  screen.scale.set(px*slot.w,px*slot.h,1);
  screen.position.set((slot.x+slot.w/2-width/2)*px,(height/2-slot.y-slot.h/2)*px,-.51)
    .applyQuaternion(cam.quaternion).add(cam.position);
}
