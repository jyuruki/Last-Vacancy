// Coordinates are metres. North is –Z. Compass yaw increases clockwise.
export const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp = (x, lo=0, hi=1) => Math.max(lo, Math.min(hi, x));
export const mix = (a,b,t) => a+(b-a)*t;
export const damp = (x,y,rate,dt) => mix(x,y,1-Math.exp(-rate*dt));
export const wrap = x => Math.atan2(Math.sin(x),Math.cos(x));
export const approach = (x,y,d) => x+clamp(y-x,-d,d);
export const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
export const range = (a,b) => Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z);
export const bearing = (a,b) => Math.atan2(b.x-a.x,a.z-b.z);
export const forward = yaw => ({x:Math.sin(yaw),z:-Math.cos(yaw)});
export function offset(p,yaw,side=0,ahead=0,up=0){
  const s=Math.sin(yaw), c=Math.cos(yaw);
  return {x:p.x+c*side+s*ahead, y:(p.y||0)+up, z:p.z+s*side-c*ahead};
}
export function project(p,a,b){
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1));
  const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t),y=mix(a.y||0,b.y||0,t);
  return {x,y,z,t,d:Math.hypot(p.x-x,p.z-z)};
}
export function hash(str) {
  let v=2166136261;
  for(const c of String(str))v=Math.imul(v^c.charCodeAt(0),16777619);
  return v>>>0;
}
export function rng(seed){
  let a=hash(seed);
  return () => {
    let t=a+=0x6d2b79f5;
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
export const pick = (a,r=Math.random) => a[Math.floor(r()*a.length)];
export function shuffled(a,r=Math.random){
  const b=[...a];
  for(let i=b.length-1;i>0;i--){const k=Math.floor(r()*(i+1));[b[i],b[k]]=[b[k],b[i]];}
  return b;
}
export const id = () => globalThis.crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(36)).join('-');
export const clock = sec => String(Math.floor(sec/90)%24).padStart(2,'0')+':'+String(Math.floor(sec/1.5)%60).padStart(2,'0');
export const duration = sec => Math.floor(sec/60)+':'+(sec%60).toFixed(2).padStart(5,'0');
export const esc = str => String(str??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const money = n => '$'+Math.round(n).toLocaleString('en-US');
export const clone = a => typeof structuredClone==='function'?structuredClone(a):JSON.parse(JSON.stringify(a));
export function within(p,b,pad=0){
  return Math.abs(p.x-b.x)<b.w/2+pad && Math.abs(p.z-b.z)<b.d/2+pad;
}
// A conservative intersection time, used for sight tests and swept camera motion.
export function segmentBox(a,b,box,pad=0){
  let lo=0,hi=1;
  for(const [axis,size] of [['x','w'],['y','h'],['z','d']]){
    const e=box[size]/2+pad,o=a[axis]-box[axis],v=b[axis]-a[axis];
    if(Math.abs(v)<1e-7){if(Math.abs(o)>e)return Infinity;continue;}
    let t=(-e-o)/v,u=(e-o)/v;
    if(t>u)[t,u]=[u,t];
    lo=Math.max(t,lo);hi=Math.min(u,hi);
    if(lo>hi)return Infinity;
  }
  return lo;
}
export function hitCircleBox(p,r,b){
  const cx=clamp(p.x,b.x-b.w/2,b.x+b.w/2),cz=clamp(p.z,b.z-b.d/2,b.z+b.d/2);
  const dx=p.x-cx,dz=p.z-cz,d2=dx*dx+dz*dz;
  if(d2>=r*r)return false;
  if(d2>1e-10){
    const k=r/Math.sqrt(d2)-1;
    p.x+=dx*k;p.z+=dz*k;
  } else {
    const px=p.x-b.x,pz=p.z-b.z;
    if(b.w/2-Math.abs(px)<b.d/2-Math.abs(pz))p.x=b.x+(px<0?-1:1)*(b.w/2+r);
    else p.z=b.z+(pz<0?-1:1)*(b.d/2+r);
  }
  return true;
}
