import * as T from 'three';
import {walkingEye} from './body-view.js';
import {doorNoise} from './door-audio.js';
import {fitLevers} from './latch.js';
import {leafAt,leafPoint,swingAngle,openSide,obstructed,hitPanel} from './hinge.js';
import {group,box,cyl,label,lit,bake,dispose,makeLights,sky,daylight,paint} from './kit.js';
import {dist,within,segmentBox,hitCircleBox,clamp,wrap} from './math.js';

export const RADIUS=.305, EYE=1.59;
const key=(x,z)=>x*65536+z;
export class Bins{
  constructor(size=6){this.size=size;this.map=new Map();this.tick=0;}
  insert(b,r){
    const s=this.size,x0=Math.floor((b.x-(r??b.w/2))/s),x1=Math.floor((b.x+(r??b.w/2))/s);
    const z0=Math.floor((b.z-(r??b.d/2))/s),z1=Math.floor((b.z+(r??b.d/2))/s);
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const k=key(x,z);
      if(!this.map.has(k))this.map.set(k,[]);
      this.map.get(k).push(b);
    }
    return b;
  }
  relocate(b,r){
    const s=this.size,x=Math.floor(b.x/s),z=Math.floor(b.z/s);
    if(b._bin===key(x,z))return;
    if(b._bins){
      for(const bin of b._bins){const i=bin.indexOf(b);if(i!==-1)bin.splice(i,1);}
    }else{
      for(const bin of this.map.values()){const i=bin.indexOf(b);if(i!==-1)bin.splice(i,1);}
    }
    b._bin=key(x,z);b._bins=[];
    const n=Math.ceil(r/s);
    for(let i=x-n;i<=x+n;i++)for(let j=z-n;j<=z+n;j++){
      const k=key(i,j);if(!this.map.has(k))this.map.set(k,[]);
      const bin=this.map.get(k);b._bins.push(bin);bin.push(b);
    }
  }
  query(x,z,r,out=[]){
    const s=this.size,x0=Math.floor((x-r)/s),x1=Math.floor((x+r)/s),z0=Math.floor((z-r)/s),z1=Math.floor((z+r)/s),tick=++this.tick;
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const bin=this.map.get(key(i,j));if(!bin)continue;
      for(const b of bin)if(b._tick!==tick&&!b.removed){b._tick=tick;out.push(b);}
    }
    return out;
  }
  sweep(){for(const list of this.map.values())if(list.some(b=>b.removed))list.splice(0,list.length,...list.filter(b=>!b.removed));}
}

export class Space{
  constructor(game,id){
    this.g=game;this.id=id;this.scene=new T.Scene();this.fixed=group(this.scene);this.dynamic=group(this.scene);
    this.lights=makeLights(this.scene,id);if(id==='town')this.dome=sky(this.scene);
    this.solids=new Bins();this.hot=new Bins();this.floors=new Bins();this.doors=[];this.portals=[];this.objects=new Map();
    this.update=[];this.cleanup=[];this.spawn={x:0,y:0,z:5,yaw:0,pitch:0};this.bounds=null;this.land=()=>0;
    this.groundCache=[];this.moving=[];this.ready=false;
  }
  finish(){bake(this.fixed,this.id==='town'?24:16);this.ready=true;return this;}
  free(){for(const fn of this.cleanup)fn();dispose(this.scene);this.objects.clear();}
  solid(x,y,z,w,h,d,opts={}){
    const b={x,y,z,w,h,d,...opts};
    if(opts.dynamic)this.moving.push(b);else this.solids.insert(b);
    return b;
  }
  block(x,y,z,w,h,d,c,opts={}){
    box(opts.root||this.fixed,x,y,z,w,h,d,c);
    return this.solid(x,y,z,w,h,d,opts);
  }
  floor(x,y,z,w,d,height,opts={}){
    return this.floors.insert({x,y,z,w,d,height,...opts});
  }
  focus(id,x,y,z,title,use,opts={}){
    const o={id,x,y,z,title,use,r:2.12,size:.43,...opts};
    this.objects.set(id,o);this.hot.insert(o,o.search??o.r);
    return o;
  }
  remove(id){
    const item=this.objects.get(id);if(item)item.removed=true;this.objects.delete(id);
  }
  ground(x,z,from=Infinity,max=.43){
    let y=this.land(x,z,from),high=from+max;
    this.groundCache.length=0;
    for(const b of this.floors.query(x,z,.01,this.groundCache)){
      if(!within({x,z},b,.002)||b.disabled)continue;
      const h=b.height?b.height(x,z):b.y;
      if(h<=high&&h>y)y=h;
    }
    return y;
  }
  nearby(x,z,r){
    const a=this.solids.query(x,z,r);
    for(const b of this.moving)if(!b.removed&&Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)a.push(b);
    return a;
  }
  sight(a,b,pad=0,ignore=null){
    let t=1;const r=Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z))*.5+pad;
    for(const ob of this.nearby((a.x+b.x)/2,(a.z+b.z)/2,r)){
      if(ob.disabled||ob.noSight||ob===ignore||ob.owner&&ob.owner===ignore)continue;
      t=Math.min(t,segmentBox(a,b,ob,pad));
    }
    return t;
  }
  safe(p,r=RADIUS,h=1.74,ignore=null){
    if(this.ground(p.x,p.z,p.y)<p.y-1.8)return false;
    for(const b of this.nearby(p.x,p.z,r))if(!b.disabled&&!b.pass&&b!==ignore&&(!b.owner||b.owner!==ignore)
      &&p.y+h>b.y-b.h*.5+.01&&p.y+.22<b.y+b.h*.5&&within(p,b,r))return false;
    return true;
  }
  move(p,dx,dz,r=RADIUS,h=1.74,ignore=null){
    const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/Math.max(.14,r*.62)));
    let collided=false;
    for(let i=0;i<count;i++){
      const oldX=p.x,oldZ=p.z;
      p.x+=dx/count;p.z+=dz/count;
      if(this.bounds){
        const [a,b,c,d]=this.bounds;p.x=clamp(p.x,a+r,b-r);p.z=clamp(p.z,c+r,d-r);
      }
      let base=this.ground(p.x,p.z,p.y);
      if(base>p.y+.46||base< -1.3&&p.y> -1){p.x=oldX;p.z=oldZ;collided=true;continue;}
      for(const b of this.nearby(p.x,p.z,r+.05)){
        if(b.pass||b.disabled||b===ignore||b.owner&&b.owner===ignore||p.y+h<=b.y-b.h/2+.012||Math.max(p.y,base)+.235>=b.y+b.h/2)continue;
        if(hitCircleBox(p,r,b))collided=true;
      }
      if(Math.abs(p.x-oldX)>r+Math.abs(dx/count)+.08||Math.abs(p.z-oldZ)>r+Math.abs(dz/count)+.08){
        p.x=oldX;p.z=oldZ;collided=true;
      }
      base=this.ground(p.x,p.z,p.y);
      if(base< -1.3&&p.y> -1){p.x=oldX;p.z=oldZ;collided=true;}
      else if(base>=p.y-.48&&base<=p.y+.45&&!p.air)p.y=base;
    }
    return collided;
  }
  target(p,last){
    const eye={x:p.x,y:p.y+(p.eye??EYE),z:p.z},cp=Math.cos(p.pitch||0);
    const ax=Math.sin(p.yaw)*cp,az=-Math.cos(p.yaw)*cp,ay=Math.sin(p.pitch||0);
    const g=this.g;
    let origin=p===g?.p&&!g.third&&!g.activity&&!g.seated&&!g.rising?walkingEye(p):eye;
    if(origin!==eye&&this.sight(eye,origin)<1)origin=eye;
    let nearest=null,best=Infinity;
    for(const o of this.hot.query(p.x,p.z,.02)){
      if(o.hidden?.()||o.removed||o.disabled)continue;
      const dx=o.x-eye.x,dy=o.y-eye.y,dz=o.z-eye.z;
      const d=Math.hypot(dx,dz);
      if(d>(o.search??o.r)||Math.abs(dy)>2.24||o.front&&o.front(p)===false)continue;
      if(o.trace){
        const hit=o.trace(origin,ax,ay,az,last);
        if(hit&&hit.at*.25-2<best&&this.sight(origin,hit,0,o.owner||o.id)>=.993){
          nearest=hit.o;best=hit.at*.25-2;
        }
        continue;
      }
      if(o.panel){
        const at=hitPanel(this,o,origin,ax,ay,az);
        if(at!=null){
          const score=at*.25-2;
          if(score<best){nearest=o;best=score;}
          continue;
        }
      }
      if(d>o.r)continue;
      // A precise hit can select an exposed edge of a table even if its
      // centre is hidden by a plant. Use the first visible surface under
      // the reticle, then fall back to the generous near-focus cone.
      if(o.hitbox){
        const far={x:origin.x+4*ax,y:origin.y+4*ay,z:origin.z+4*az};
        const at=segmentBox(origin,far,o.hitbox,.017);
        if(at<1){
          const score=at-2;
          if(score<best&&(o.through||this.sight(origin,far,0,o.owner||o.id)>=at-.009)){
            nearest=o;best=score;continue;
          }
        }
      }
      const y=dy*clamp(d/.95,.36,1),len=Math.hypot(dx,y,dz);
      const dot=(dx*ax+y*ay+dz*az)/(len||1);
      const margin=Math.asin(clamp(o.size/Math.max(.5,len),0,.78));
      const angle=Math.acos(clamp(dot,-1,1));
      if(angle>(o.cone??.39)+margin+(last===o?.08:0)&&!(d<.62&&dot>-.12))continue;
      const score=angle-.37*margin+.12*d-(last===o?.09:0)+(o.bias||0);
      if(score>=best)continue;
      if(!o.through&&this.sight(eye,o,0,o.owner||o.id)<1-(o.occlusion??.29)/Math.max(.4,len))continue;
      best=score;nearest=o;
    }
    return nearest;
  }
  door(id,x,y,z,dir=0,opts={}){
    const d=createDoor(this,id,x,y,z,dir,opts);this.doors.push(d);return d;
  }
  tick(dt,eye){
    for(const d of this.doors)if(d.moving||d.auto&&d.open||d.preview)d.tick(dt);
    for(const fn of this.update)fn(dt,eye);
  }
  lighting(eye,shadows){
    if(this.dome)daylight(this,this.g.clock(),eye,shadows);
  }
}
export function localToWorld(a,x,y,z){
  const c=Math.cos(a.dir),s=Math.sin(a.dir);
  return {x:a.x+x*c-z*s,y:a.y+y,z:a.z+x*s+z*c};
}
export function inFrame(a,p){
  const c=Math.cos(a.dir),s=Math.sin(a.dir),dx=p.x-a.x,dz=p.z-a.z;
  return {x:dx*c+dz*s,y:p.y-a.y,z:dz*c-dx*s};
}
export function transformFrame(src,dest,p){
  const rel=inFrame(src,p);
  return {...localToWorld(dest,rel.x,rel.y,rel.z),yaw:wrap(p.yaw+dest.dir-src.dir),pitch:p.pitch};
}
function createDoor(w,id,x,y,z,dir,opts){
  const width=opts.width||1.64,height=opts.height||2.44,half=width/2;
  const d={id,x,y,z,dir,width,height,open:false,t:0,sign:1,...opts};
  const parent=group(w.dynamic,x,y,z,-dir),hinge=group(parent,-half,0,0),leaf=group(hinge,half,0,0);
  const base=opts.color||'#396961',trim=opts.trim||'#ffe4ad',metal=opts.hardware||'#efb963';
  d.root=parent;d.leaf=leaf;
  if(!d.gate){
    const casing=group(parent);
    for(const s of [-1,1]){
      box(casing,s*(half+.065),height/2,0,.13,height+.06,.23,trim);
      box(casing,s*(half+.074),.155,0,.17,.31,.29,trim);
    }
    box(casing,0,height+.074,0,width+.34,.15,.25,trim);
    box(casing,0,.018,0,width,.036,.27,metal);
    bake(casing);
    if(opts.arch){
      for(let i=0;i<16;i++){
        const a=(i+.5)*Math.PI/16;
        box(parent,Math.cos(a)*(half+.05),height+.1+Math.sin(a)*(half+.05),0,.14,.21,.28,trim,0,a);
      }
    }
  }
  if(opts.draw)opts.draw(leaf,width,height);
  else{
    box(leaf,0,height/2,0,width-.03,height-.03,.092,base);
    for(const s of [-1,1]){
      for(let i=0;i<2;i++)for(const side of [-1,1]){
        const yy=(i?.715:.25)*height,xx=side*.223*width;
        box(leaf,xx,yy,s*.052,width*.381,height*(i?.475:.315),.028,paint(base,.64));
        box(leaf,xx,yy,s*.072,width*.332,height*(i?.44:.28),.038,paint(base,1.14));
      }
      cyl(leaf,half-.17,1.03,s*.086,.073,.075,metal,12,1,Math.PI/2);
    }
    d.press=fitLevers(leaf,width,metal);
    if(opts.badge){
      box(leaf,0,1.63,.106,width*.76,.36,.04,'#201f2a');
      label(leaf,opts.badge,0,1.63,.131,width*.74,.236,opts.ink||'#ffe5ae');
    }
  }
  bake(leaf);
  const colliders=[];
  for(let i=0;i<6;i++){
    const n=width/6;colliders.push(w.solid(x,y+height/2,z,n,height,n,{owner:id,dynamic:true}));
  }
  d.sync=()=>{
    const l=leafAt(d);hinge.rotation.y=swingAngle(d);
    if(d.focus&&!d.portal)d.focus.panel=d.t>.092?{...l,width,height}:null;
    for(const [i,b] of colliders.entries()){
      const p=leafPoint(l,width*(i+.5)/6,0,0);
      b.x=p.x;b.z=p.z;
      b.w=Math.abs(l.c)*width/6+.074;b.d=Math.abs(l.s)*width/6+.074;
      b.disabled=!!d.portal;
    }
  };
  if(d.portal){
    d.wall=w.solid(x,y+height/2,z,Math.abs(Math.cos(dir))*width+.1,height,Math.abs(Math.sin(dir))*width+.1,{owner:id,dynamic:true});
    d.back=d.leaf.clone();d.back.position.x=0;parent.add(d.back);
    d.sill=box(parent,0,height/2,-.009,width+.003,height+.003,.005,lit('#0a0a13'));
    d.back.visible=d.sill.visible=false;w.portals.push(d);
  }
  d.set=(open,sign=1,silent=false,byHand=false)=>{
    if(d.open===open)return;
    if(open){
      if(!d.t)d.sign=d.portal?1:sign;
      if(d.portal){
        d.preview=true;
        if(!w.g.net?.guest||w.g.world?.id===w.id&&dist(d,w.g.p)<5.2)w.g.prepareDoor?.(d);
      }
    }
    // A manual press begins immediately. Give the fingers time to meet
    // the lever before the leaf carries it away. An automatic opening,
    // a reversal or a returning passage has already cleared the latch.
    d.latchTime=byHand&&open&&d.t===0?(d.press?.094:.067):0;
    d.arriving=0;d.open=open;d.moving=true;d.autoTime=0;d.stalled=false;d.budget=.136;d.correction=0;
    if(!silent)doorNoise(w.g,d);
  };
  d.toggle=()=>{
    if(d.before&&d.before(d)===false)return;
    const a=inFrame(d,w.g.p);
    if(d.portal&&a.z<-.05)return;
    w.g.doorAction?.(d,!d.open,openSide(d,w.g.p));
  };
  d.hide=()=>{d.wall.disabled=false;d.rendered=d.preview=false;d.back.visible=d.sill.visible=false;d.leaf.visible=true;};
  d.tick=dt=>{
    const remote=w.g.net?.guest&&w.id!=='housePreview'&&d.budget!=null;
    const players=remote?null:w.g.people?.(w.id)||[w.g.p];
    if(!remote&&d.auto&&d.open&&!d.moving){
      const near=players.some(p=>dist(p,d)<half+1.22)||
        d.portal&&d.dest&&w.g.people?.(d.portal)?.some(p=>dist(p,d.exit)<half+1.22);
      d.autoTime=near?0:d.autoTime+dt;
      if(d.autoTime>d.auto)d.set(false,d.sign,w.id!==w.g.world?.id||dist(d,w.g.p)>14);
    }
    if(d.moving){
      if(d.latchTime>0){
        const press=Math.min(dt,d.latchTime);d.latchTime-=press;dt-=press;
      }
      let correction=0;
      if(remote){
        dt=Math.min(dt,d.budget);d.budget-=dt;
        correction=d.correction*(1-Math.exp(-16*dt));d.correction-=correction;
      }
      const next=clamp(d.t+(d.open?1:-1)*dt*1.9+correction);
      if(!remote){
        d.stalled=obstructed(w,d,next,players);
        if(d.stalled&&!d.open){d.set(true,d.sign);return;}
      }
      if(!d.stalled&&next!==d.t){d.t=next;d.sync();}
      if(d.t===(d.open?1:0)){
        d.moving=false;
        if(!d.open){
          if(w.g.world?.id===w.id)doorNoise(w.g,d,'bolt',.72);
          if(d.portal)d.hide();
        }
      }
    }
    if(d.portal){
      const loc=inFrame(d,w.g.p);
      d.wall.disabled=!!(d.open&&d.t>.8&&d.ready&&loc.z>=-.001&&!w.g.activity?.noPortal&&!w.g.seated);
    }
  };
  d.sync();
  const closing=d.portal?'Close passage':'Close '+(d.name||'door').replace(/^Open · /,'');
  d.focus=w.focus(id,x,y+height*.51,z,()=>d.open?closing:d.name||'Open door',d.toggle,
    {r:opts.reach||2.65,search:d.portal?undefined:3.234,size:.77,owner:id,latch:true,front:p=>!d.portal||inFrame(d,p).z>-.05,bias:opts.bias||0});
  d.focus.sub=()=>d.stalled?'Clear the swing of the door':'';
  if(opts.startOpen){d.t=1;d.autoTime=0;d.open=true;d.sync();}
  return d;
}
