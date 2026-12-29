import {sitMotion} from './chair-pose.js';
import {dist,offset} from './math.js';

export function seatTarget(g,w,key,x,y,z,name,[sx,sy,sz,yaw,pitch=-.087],opts={}){
  const seat={x:sx,y:sy,z:sz,yaw,pitch};
  return w.focus(key,x,y,z,name,()=>g.sit(key),{...opts,seat});
}

export function reachableSeat(w,a,key){
  const f=w?.objects.get(key),s=f?.seat;
  if(!s||f.disabled||f.removed||f.hidden?.()||Math.abs(a.y-s.y)>.72||dist(a,f)>f.r+.146)return null;
  const from={x:a.x,y:a.y+1.59,z:a.z};
  const d=Math.hypot(from.x-f.x,from.y-f.y,from.z-f.z);
  if(w.sight(from,f,0,f.owner||key)<1-(f.occlusion??.29)/Math.max(.4,d))return null;
  return s;
}

function sameSeat(a,b){
  return a&&b&&dist(a,b)<.006&&Math.abs(a.y-b.y)<.006&&a.yaw===b.yaw;
}

// A claim can come back after the player has walked away, opened a menu,
// entered another world, or after the host has moved the chair.
export function sitDown(g,key){
  const w=g.world,net=g.net,initial=reachableSeat(w,g.p,key);
  if(g.seated||g.sittingDown)return;
  if(!initial||g.p.air)return g.tell('Move closer to the seat');
  if(g.people().some(p=>p.seat===key))return g.tell('This seat is taken');
  const request=g.sittingDown={world:w,session:net?.session};
  const accept=()=>{
    const current=reachableSeat(w,g.p,key);
    const ok=g.sittingDown===request&&request.session===net?.session&&g.world===w&&
      !net?.sleeping&&!g.seated&&!g.p.air&&!g.activity&&!g.panel&&sameSeat(current,initial);
    if(g.sittingDown===request)g.sittingDown=null;
    if(!ok){
      if(net?.active&&request.session===net.session)net.release('seat:'+key);
      return;
    }
    if(net?.guest)net.ownership.take('seat:'+key,g.s.id);
    const {x,y,z}=g.p;
    const motion=sitMotion(g.p,current,g.elapsed);
    g.rising=null;
    g.seated={key,home:{x,y,z},anchor:{...current},yaw:current.yaw,started:g.elapsed,motion};
    Object.assign(g.p,current,{eye:1.244,vx:0,vz:0,vy:0,walk:0,seat:key,reach:0,wave:0});
    g.sound.stop('step');g.sound.play('slap',.36);g.focus=null;
    net?.announce();
  };
  if(!net?.active)return accept();
  const reject=reason=>{
    if(g.sittingDown!==request)return;
    g.sittingDown=null;g.tell(reason||'Seat unavailable');
  };
  if(net.sleeping||net.waiting||net.guest&&!net.shared)return reject('Waiting for the host');
  net.request('claim',{key:'seat:'+key},accept,reject);
}

// The host keeps a claim during the short gap between approval and the
// first seated pose. A lost reply must not occupy furniture indefinitely.
export class Seats{
  constructor(net){this.net=net;this.byPlayer=new Map();}
  take(a,key,at=performance.now()){
    const {g,ownership}=this.net;
    if(typeof key!=='string'||!key.startsWith('seat:'))return 'Unavailable';
    const name=key.slice(5),w=g.travel.spaces.get(a.space);
    const anchor=reachableSeat(w,a,name);
    if(!anchor)return 'Move closer to the seat';
    if(a.seat||this.byPlayer.has(a.id))return 'Stand up first';
    if(g.world===w&&g.p.seat===name||!ownership.take(key,a.id))return 'Seat in use';
    this.byPlayer.set(a.id,{space:a.space,name,anchor,home:{x:a.x,y:a.y,z:a.z},
      until:a.id===g.s.id?Infinity:at+4500});
    return '';
  }
  free(id,key){
    const q=this.byPlayer.get(id);
    if(!q||key&&key!=='seat:'+q.name)return;
    this.net.ownership.release('seat:'+q.name,id);this.byPlayer.delete(id);
  }
  tick(now){
    for(const [id,q] of this.byPlayer)if(now>q.until)this.free(id);
  }
  anchor(a,next){
    const q=this.byPlayer.get(a.id);
    if(!q){next.seat='';return false;}
    const w=this.net.g.travel.spaces.get(q.space);
    if(next.space!==q.space||!sameSeat(w?.objects.get(q.name)?.seat,q.anchor)){
      this.free(a.id);next.seat='';return false;
    }
    if(next.seat===q.name){
      q.until=Infinity;
      const {x,y,z}=q.anchor;
      Object.assign(next,{x,y,z,vx:0,vz:0,walk:0});
      return true;
    }
    next.seat='';
    if(a.seat!==q.name)return false;
    this.free(a.id);
    // Standing back at the approach can be farther than a walking packet.
    return Math.abs(next.y-q.anchor.y)<.72&&dist(next,q.anchor)<3.12;
  }
}

// Include approved cushions even before the next pose packet arrives.
// A visitor continues to own the chair while the homeowner reviews a plan.
export function houseOccupants(g){
  const out=g.people('town').slice();
  const book=g.net?.seats?.byPlayer;
  if(book)for(const q of book.values())if(q.space==='town'){
    out.push({...q.anchor,seat:q.name,returnTo:q.home});
  }
  if(g.seated&&g.world.id==='town'&&!book?.has(g.s.id)){
    out.push({...g.p,seat:g.seated.key,yaw:g.seated.yaw,returnTo:g.seated.home});
  }
  return out;
}
export function standPoints(p,home,yaw){
  const spots=[home];
  for(const d of [1.11,.85,1.54])for(let i=0;i<12;i++)spots.push(offset(p,yaw+i*Math.PI/6,0,d));
  return spots;
}
export const aboveSeat=p=>({x:p.x,y:p.y+1.244,z:p.z});
export function stepOff(world,p,seated){
  const from=aboveSeat(p);
  for(const spot of standPoints(p,seated.home,seated.yaw)){
    if(!world.safe(spot)||Math.abs(world.ground(spot.x,spot.z,p.y)-spot.y)>.45)continue;
    if(world.sight(from,aboveSeat(spot),.016,seated.key)>.995)return spot;
  }
}
