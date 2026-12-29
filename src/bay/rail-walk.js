import {BufferGeometry,BufferAttribute,DoubleSide,DynamicDrawUsage,Mesh,MeshBasicMaterial,Vector3} from 'three';
import {RAIL,along,across,carAt,carCenter,doorDistance,scheduledArrival} from '../metro-rail.js';
import {clamp,dist} from './math.js';

// Stand clear of the platform screen. The doors and the car gangways have
// different spacing. Only the former are accessible from a platform.
export function gatePoint(line,stop,face,car,side,offset=4.72){
  const u=carCenter(car)+side*RAIL.doorCenter,v=offset*face;
  return new Vector3(stop.x+(line.axis==='z'?-v:u),stop.y,stop.z+(line.axis==='z'?u:v));
}
export function platformGate(world,leg,p){
  const {line,from,face}=leg,s=line.stops[from];
  const u=along(line,p)-along(line,s);
  const car=carAt(u),side=carCenter(car)<u?1:-1;
  // The same island is approached from both ends. Prefer a door near the
  // rider, with a little more room to wait if a column is in the way.
  for(const sign of [side,-side])for(const gap of [4.72,4.25,5.25]){
    const q=gatePoint(line,s,face,car,sign,gap);
    if(world.physics.canMove(q.x,q.z,q.y,.32,1.76))return q;
  }
  return null;
}
export function boarding(svc,leg,p){
  const {line,face,from}=leg,s=line.stops[from];
  const lateral=face*(across(line,p)-across(line,s)),u=along(line,p)-along(line,s);
  if(Math.abs(p.y-s.y)>.75||Math.abs(u)>58||lateral<3.02||lateral>6.1)return null;
  const train=svc.near.find(t=>t.line===line&&t.pose.face===face&&t.pose.docked&&t.pose.here===from);
  const eta=scheduledArrival(line,from,face,svc.clock);
  const beside=doorDistance(u)<.74;
  if(!train)return {beside,text:eta?'Train in '+eta+'s':'Stand clear'};
  const {pose:t}=train;
  if(t.age>7.96)return {beside,text:'Closing'};
  if(t.open<.93)return {beside,text:'Opening'};
  if(!beside)return {beside,text:'Find a door'};
  return {beside,text:'Walk aboard',train};
}

const count=12,stride=1.48;
function markers(root){
  const geo=new BufferGeometry(),vertices=new Float32Array(count*12*3),colors=new Uint8Array(vertices.length);
  for(let i=0;i<colors.length;i+=36)for(let j=0;j<36;j+=3)colors.set(j<18?[16,10,7]:[255,173,35],i+j);
  geo.setAttribute('position',new BufferAttribute(vertices,3).setUsage(DynamicDrawUsage));
  geo.setAttribute('color',new BufferAttribute(colors,3,true));
  const obj=new Mesh(geo,new MeshBasicMaterial({vertexColors:true,side:DoubleSide}));
  obj.frustumCulled=false;obj.visible=false;root.add(obj);return obj;
}
function chevron(a,index,p,dx,dz,rise){
  let k=index*36;
  function point(x,z,y){
    a[k++]=p.x+dz*x+dx*z;
    a[k++]=p.y+rise*z+y;
    a[k++]=p.z-dx*x+dz*z;
  }
  for(const [size,tip,base,height] of [[.308,.266,-.218,.034],[.247,.185,-.117,.043]]){
    for(const sign of [-1,1]){
      point(0,tip,height);point(sign*size,base,height);point(0,base+.158,height);
    }
  }
}

// The public timetable can cover kilometres. Request only the local walking
// leg from collision geometry. Never visit a room or mark a floor as explored.
export class RailWalk{
  constructor(site){
    this.site=site;this.drawn=-1;this.next=0;
    this.closest=new Vector3();this.sample=new Vector3();this.delta=new Vector3();
  }
  reset(){
    this.path=this.key=this.goal=null;this.next=0;this.drawn=-1;
    if(this.paint)this.paint.visible=false;
  }
  plan(p,goal,now){
    this.next=now+.85;
    const steps=this.site.n.physics.path(p,goal);
    if(!steps.length||steps.at(-1).distanceToSquared(goal)>.09)return;
    const path=this.path=[p.clone(),...steps],at=this.at=[0];
    for(let i=1;i<path.length;i++)at.push(at[i-1]+path[i-1].distanceTo(path[i]));
    this.length=at.at(-1);this.along=0;this.index=1;this.drawn=-1;
  }
  locate(p){
    const {path,at,delta,closest}=this;
    let best=Infinity,index=this.index,distance=this.along;
    for(let i=Math.max(1,this.index-2);i<path.length&&at[i-1]<this.along+5;i++){
      const a=path[i-1],b=path[i];
      delta.subVectors(b,a);
      const t=clamp(closest.subVectors(p,a).dot(delta)/(delta.lengthSq()||1));
      const d=closest.copy(a).lerp(b,t).distanceToSquared(p);
      if(d<best){best=d;distance=at[i-1]+t*(at[i]-at[i-1]);index=i;}
    }
    this.along=distance;this.index=index;return best;
  }
  update(key,goal,p,now){
    if(!goal){this.reset();return;}
    if(key!==this.key){this.reset();this.key=key;this.goal=goal;}
    if(!this.path&&now>=this.next)this.plan(p,this.goal,now);
    if(!this.path)return;
    if(this.locate(p)>2.56){
      if(this.paint)this.paint.visible=false;
      this.drawn=-1;
      if(now<this.next)return;
      this.path=null;this.plan(p,this.goal,now);if(!this.path)return;
    }
    const remain=this.length-this.along;
    const first=Math.floor((remain-.68)/stride);
    if(first!==this.drawn){this.drawn=first;this.render(first);}
    let i=this.index;
    while(i<this.path.length-1&&this.at[i]<this.along+1.42)i++;
    const target=this.path[i],elevation=target.y-p.y;
    const level=elevation>1.15?'Up':elevation< -1.15?'Down':'';
    return {pos:target,level,remain,goal:this.goal};
  }
  render(first){
    if(this.paint)this.paint.visible=false;
    if(first<0||!this.site.root)return;
    const paint=this.paint??=markers(this.site.root);
    const v=paint.geometry.attributes.position;
    let i=this.index,used=0;
    for(let j=first;j>=0&&j>first-count;j--){
      const u=this.length-j*stride;
      while(i<this.at.length-1&&this.at[i]<u)i++;
      const a=this.path[i-1],b=this.path[i],d=dist(a,b);
      if(d<.05)continue;
      const t=clamp((u-this.at[i-1])/(this.at[i]-this.at[i-1]));
      const p=this.sample.copy(a).lerp(b,t);
      const y=this.site.n.groundY(p.x,p.z,p.y);
      if(!(Math.abs(p.y-y)<.32))continue;
      p.y=y;
      chevron(v.array,used++,p,(b.x-a.x)/d,(b.z-a.z)/d,(b.y-a.y)/d);
    }
    paint.geometry.setDrawRange(0,used*12);paint.visible=used>0;
    v.needsUpdate=true;
  }
}
