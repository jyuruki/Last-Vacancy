// First contact between a finite segment and an upright cylinder.
export function contactTime(m,dx,dy,dz,e,r,low,h){
  const x=m.x-e.x,z=m.z-e.z,y=m.y-e.y;
  const a=dx*dx+dz*dz,b=x*dx+z*dz,c=x*x+z*z-r*r;
  let enter=0,exit=1;
  if(a>1e-12){
    const delta=b*b-a*c;
    if(delta<0)return Infinity;
    const d=Math.sqrt(delta);
    enter=Math.max(0,(-b-d)/a);exit=Math.min(1,(-b+d)/a);
  }else if(c>0)return Infinity;
  if(Math.abs(dy)>1e-9){
    const bottom=(low-y)/dy,top=(h-y)/dy;
    enter=Math.max(enter,Math.min(bottom,top));exit=Math.min(exit,Math.max(bottom,top));
  }else if(y<low||y>h)return Infinity;
  return enter<=exit?enter:Infinity;
}
