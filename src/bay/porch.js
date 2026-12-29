// The front leaf pivots at x = .85, z = 6. At every point on its arc
// leave room for a .305 m player and the edge of the 1.7 m panel. Prefer
// the centre of the path and fan out before anyone stands side by side.
const marks=[0,-1.078,1.078,-2.156,2.156];
export function porch(index=0){
 const x=Number.isInteger(index)?marks[index]||0:0,z=8.213;
 return {x,z,y:.04,yaw:Math.atan2(-x,z-6),pitch:-.112};
}
export function clearPorch(players){
 let best=0,largest=0;
 for(let n=0;n<marks.length;n++){
   const p=porch(n);
   let d=Infinity;
   for(const a of players){
     if(!a||a.away||a.space!=='town'||a.y>1.91)continue;
     d=Math.min(d,Math.hypot(p.x-a.x,p.z-a.z));
   }
   if(d>=.844)return n;
   if(d>largest){largest=d;best=n;}
 }
 return best;
}
