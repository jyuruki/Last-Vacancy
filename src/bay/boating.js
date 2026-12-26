import {clamp,damp,dist,hitCircleBox,offset,wrap,bearing,approach} from './math.js';
import {roadAt,segments,coast} from './geography.js';
import {rocks,SEA} from './fish-data.js';

export const berth={x:134.636,y:SEA,z:42.126,yaw:Math.PI/2};
export const wharf={x:134.62,y:.049,z:39.364,yaw:Math.PI};
export const pierDecks=[{x:129.38,z:37,w:23.41,d:6.25},{x:126.02,z:-10,w:16.16,d:6.215}];
const supports=segments.filter(s=>s.bridge&&s.i%6===0).flatMap(s=>[-1,1].map(k=>({
  x:s.a.x+k*s.dz*6.45,z:s.a.z-k*s.dx*6.45,r:1.826
})));
const bridge=segments.filter(s=>s.bridge);
for(const t of [.21,.79])for(const side of [-1,1]){
  const p=bridge[Math.floor(bridge.length*t)].a;supports.push({x:p.x,z:p.z+side*7.687,r:1.187});
}
// A navigable channel goes all the way out under Bellwater. Everything
// follows the actual road samples, piers and stone positions used for art.
const bounds=p=>p.x>=87&&p.x<=357&&p.z>=-90&&p.z<=515;
const coastWall=(p,pad)=>{
  const q=roadAt(p,undefined);
  if(!q||q.d>=19.53+pad)return false;
  if(q.seg.bridge&&q.seg.i>bridge[0].i+2&&q.seg.i<bridge.at(-1).i-2)return false;
  if(q.seg.name==='start'&&q.seg.i<10)return q.d<11.86+pad;
  return true;
};
function circleAt(p,ob,r){
  const x=p.x-ob.x,z=p.z-ob.z,d2=x*x+z*z;
  return d2<(r+ob.r)**2;
}
export function fishWater(p,pad=.21){
  if(p.x<=124.24+pad&&p.x>=-132-pad&&p.z<=123+pad&&p.z>=-95-pad)return false;
  for(const pier of pierDecks)if(Math.abs(p.x-pier.x)<pier.w/2+pad&&Math.abs(p.z-pier.z)<pier.d/2+pad)return false;
  if(rocks.some(s=>circleAt(p,s,pad)))return false;
  return !coastWall(p,pad*.9);
}
export function boatPoint(p,r=1.37){
  if(!bounds(p)||p.x<125.667+r&&p.z<124.7+r)return false;
  if(pierDecks.some(b=>hitCircleBox({...p},r,b)))return false;
  if(rocks.some(s=>circleAt(p,s,r))||supports.some(s=>circleAt(p,s,r)))return false;
  return !coastWall(p,r);
}
export function fitsBoat(p){
  for(const ahead of [-1.813,0,1.813])if(!boatPoint(offset(p,p.yaw,0,ahead),ahead>0?1.28:1.357))return false;
  return true;
}
export const atPier=p=>dist(p,berth)<.224&&Math.abs(wrap(p.yaw-berth.yaw))<.135&&Math.abs(p.v)<.047;
export function launch(){
  return {...berth,id:'puffin',v:0,turn:0,steer:0,pilot:'',seats:['','','',''],anchor:true,serial:0,roll:0,pitch:0,bump:0};
}
export function moor(b){
  Object.assign(b,berth,{v:0,steer:0,turn:0,anchor:true,roll:0,pitch:0,serial:b.serial+1,bump:0});
  return b;
}
export const handrails=[[-.529,.536],[.619,1.334],[-.824,-1.421],[.824,-1.421]];
export function aboard(b,seat,helm=false){
  const [side,fore]=handrails[seat];
  const yaw=helm?b.yaw:wrap(b.yaw+Math.sign(side)*(seat<2?1.199:1.954));
  return {...offset(b,b.yaw,side,fore,.642),yaw};
}
export function rodOrigin(b,seat){
  const [x,z]=handrails[seat];
  const p=aboard(b,seat);
  const yaw=atPier(b)&&x<0?wrap(b.yaw+(seat===0?-.143:-Math.PI)):wrap(b.yaw+Math.sign(x)*(z>0?1.042:2.068));
  return {...p,y:p.y+.019,yaw,reach:1.172,boat:true,index:seat};
}
export function hullOverlap(b,p,pad=0){
  const dx=p.x-b.x,dz=p.z-b.z,x=dx*Math.cos(b.yaw)+dz*Math.sin(b.yaw),z=dx*Math.sin(b.yaw)-dz*Math.cos(b.yaw);
  return Math.abs(x)<1.277+pad&&Math.abs(z)<3.057+pad;
}
export function stepBoat(b,u,dt){
  b.bump=0;
  const locked=b.anchor||!b.pilot;
  const steer=locked?0:clamp(u.x||0,-1,1),gas=locked?0:clamp(u.y||0,-1,1);
  b.steer=damp(b.steer,steer,5.567,dt);
  const target=gas*(gas<0?3.748:10.68);
  b.v=approach(b.v,target,(locked?5.246:Math.abs(gas)<.1?1.379:gas*b.v<0?4.791:2.97)*dt);
  const rate=(.552+clamp(Math.abs(b.v)/5)*.339)*(b.v<-.228?-1:1);
  b.turn=damp(b.turn,b.steer*rate,4.3,dt);
  b.roll=damp(b.roll,clamp(b.turn*b.v*.018,-.133,.133),3.417,dt);
  b.pitch=damp(b.pitch,clamp(b.v*.0041+Math.max(0,target-b.v)*.005,-.052,.122),3.183,dt);
  if(Math.abs(b.v)<.003&&Math.abs(b.turn)<.001)return b;
  const n=Math.max(1,Math.ceil((Math.abs(b.v)+Math.abs(b.turn)*3.1)*dt/.116));
  for(let i=0;i<n;i++){
    const yaw=wrap(b.yaw+b.turn*dt/n),move=b.v*dt/n;
    const next=offset(b,yaw,0,move);next.yaw=yaw;
    if(fitsBoat(next)){Object.assign(b,next);continue;}
    // Scrape tangentially along a pier. Try rotating in place before
    // sacrificing the turn, so reversing free never requires a reset.
    b.bump=Math.abs(b.v);
    if(fitsBoat({...b,yaw}))b.yaw=yaw;
    else b.turn=0;
    let adjusted=false;
    for(const key of ['x','z']){
      if(Math.abs(next[key]-b[key])<.0003)continue;
      if(fitsBoat({...b,[key]:next[key]})){b[key]=next[key];adjusted=true;}
    }
    if(!adjusted){b.v=0;break;}
    b.v*=.938;
  }
  return b;
}
