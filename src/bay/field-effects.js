import {group,box,cyl,ring,lit,blob,dispose,bake,v3} from './kit.js';
import {clamp,range,bearing} from './math.js';
import {WEAPON_BY_ID} from '../data.js';

const palette={Plasma:0x73ef9b,Blade:0x81e8ff,Relay:0x63c5ff,Singularity:0xb88cff,Rewind:0xb69cfa,Hijacker:0x69e9d4,Horizon:0xf2b1f2,Architect:0x8addec,Harvester:0xbdde6a,Fracture:0xd1a6fa,RealityFracture:0xd49ae6,GravityBreaker:0x9acbe5,Railstorm:0x7cdde4,PatientZero:0xb7d16b,Trap:0xf6b040};
export const rgb=key=>palette[key]||0xffc675;
const round=x=>Math.round(x*1000)/1000;
const stamp=p=>[round(p.x),round(p.y),round(p.z)];

function areaArt(parent,p,r,kind,key){
  const obj=group(parent,p.x,p.y,p.z),c=lit(rgb(key));
  const barrier=kind==='barrier',lift=kind==='lift',gas=kind==='spore';
  for(let j=0;j<12;j++){
    const ang=j*Math.PI/6,x=Math.cos(ang)*r,z=Math.sin(ang)*r;
    if(gas){
      for(let k=0;k<2;k++)blob(obj,x*.79,.121+.217*k+Math.sin(ang*4)*.1,z*.79,.049,.058,.055,c,true);
    }else if(lift){
      for(const s of [-1,1])box(obj,x,.226,z,.036,.314,.03,c,-ang,0,s*.65);
    }else if(kind==='gravity'||kind==='rewind'){
      box(obj,x,.067,z,.035,.076,r*.279,c,-ang,0,j%2?.221:-.221);
      box(obj,x*.483,.073,z*.483,.041,.044,r*.146,c,-ang);
    }else{
      const h=barrier?1.428:.126;
      box(obj,x,h*.5,z,.047,h,.227,c,-ang);
      box(obj,x,.06,z,.096,.046,.397,c,-ang);
    }
  }
  if(barrier||kind==='trap')ring(obj,0,.058,0,r,.026,c);
  return bake(obj);
}
export function fragArt(parent,free=true){
  const a=group(parent),olive='#596948',edge='#313a29';
  cyl(a,0,0,0,.039,.083,olive,10,.91);
  cyl(a,0,.049,0,.022,.019,edge,10);
  for(const i of [-1,0,1])cyl(a,0,i*.026,0,.041,.006,i===1?'#ebb95a':edge,10);
  if(free){
    box(a,0,.059,0,.034,.015,.036,lit('#ff631b'));
    ring(a,0,0,0,.044,.004,lit('#ffb751'),Math.PI*.5,0,0,12);
  }else{
    box(a,0,.063,0,.023,.009,.072,'#9b9e9c');
    box(a,.034,.029,.026,.014,.093,.022,'#989a94',0,.36);
    ring(a,-.018,.079,.008,.016,.003,'#e0d499',0);
  }
  return bake(a);
}

// Shared audiovisual cues run off the remaining host fuse time. A late
// observer starts at the current tick and never hears a backlog of beeps.
const beeps=[2.272,1.733,1.264,.887,.57,.316,.121];
export function markFlight(o,p,dt,fx){
  if(o.ttl<=0)return;
  const {g}=fx.run,d=range(p,g.p);
  const step=beeps.findIndex(limit=>o.ttl>limit);
  const index=step===-1?beeps.length:step;
  if(o.mark!==index){
    const play=o.mark!=null||index&&beeps[index-1]-o.ttl<.08;
    o.mark=index;
    if(play&&d<26){
      const side=Math.sin(bearing(g.p,p)-g.p.yaw);
      g.sound.play('fuse',.59*clamp(5.3/Math.max(1,d)),.82+.073*index,side);
      fx.ring(p,index<5?0xffc354:0xff7346,index<5?.28:.47,.154);
    }
  }
  if(d>38)return;
  if(!o.tail){o.tail=p.clone();o.lag=0;return;}
  o.lag+=dt;
  if(o.lag<(g.opt.power?.063:.031))return;
  const len=o.tail.distanceToSquared(p);
  if(len>.0025&&len<2.72)fx.beam(o.tail,p,0xffbd54,.088,.032);
  o.tail.copy(p);o.lag=0;
}

export class FieldEffects{
  constructor(parent){this.root=parent;this.next=0;this.remote=new Map();}
  area(kind,p,r,key){
    return {id:++this.next,kind,obj:areaArt(this.root,p,r,kind,key),p:p.clone(),r,key};
  }
  grenade(src){
    const a=fragArt(this.root);
    a.position.copy(src);
    return {id:++this.next,a};
  }
  write({zones,thrown}){
    if(!zones.length&&!thrown.length)return;
    return [
      zones.map(z=>[z.id,z.kind,z.key,...stamp(z.p),round(z.r),round(z.obj.rotation.y)]),
      thrown.map(o=>[o.id,...stamp(o.a.position),round(o.a.rotation.x),round(o.ttl)])
    ];
  }
  // Observers never integrate gravity, bounce, apply damage or charge a supply.
  // They also receive flights already under way when entering a trip late.
  read(data){
    if(!data&&!this.remote.size)return;
    const [areas=[],grenades=[]]=data||[],seen=new Set();
    for(const [id,kind,key,x,y,z,r,angle] of areas){
      seen.add(id);
      let o=this.remote.get(id);
      if(!o){
        const p=v3(x,y,z);
        this.remote.set(id,o={node:areaArt(this.root,p,r,kind,key),type:'area',r,key,p,next:0});
      }
      o.node.rotation.y=angle;
    }
    for(const [id,x,y,z,roll,ttl] of grenades){
      seen.add(id);
      let o=this.remote.get(id);
      if(!o){
        const node=fragArt(this.root);node.position.set(x,y,z);
        node.rotation.x=roll;
        this.remote.set(id,o={node,type:'frag',p:v3(x,y,z),from:v3(x,y,z),roll,turn:roll,age:0,duration:0,ttl});
      }else if(ttl<o.ttl){
        // Interpolate the host's samples at display speed, including spin. A
        // repeated paused packet must never interrupt a segment in progress.
        o.from.copy(o.node.position);o.turn=o.node.rotation.x;
        o.age=0;o.duration=clamp(o.ttl-ttl,.02,.115);
        o.p.set(x,y,z);o.ttl=ttl;o.roll=roll;
      }
    }
    for(const [id,o] of this.remote)if(!seen.has(id)){this.remote.delete(id);dispose(o.node);}
  }
  tick(dt,fx){
    for(const o of this.remote.values()){
      if(o.type==='frag'){
        if(o.age<o.duration){
          o.age=Math.min(o.duration,o.age+dt);
          const f=o.age/o.duration;
          o.node.position.lerpVectors(o.from,o.p,f);
          o.node.rotation.x=o.turn+(o.roll-o.turn)*f;
        }
        markFlight(o,o.node.position,dt,fx);
      }else{
        o.node.rotation.y+=dt*.915;
        o.next-=dt;
        if(o.next<=0){o.next=.335;fx.ring(o.p,rgb(o.key),o.r,.375);}
      }
    }
  }
}

export function contactFX(fx,key,p,pulse=false){
  if(key==='Blade')fx.ring(p,0x9ff2ff,.55,.186);
  if(key==='Plasma'||key==='Horizon'){
    const big=key==='Horizon';
    fx.burst(p,rgb(key),big?1.398:.688);
    if(big)fx.ring(p,0xffb2da,2.1,.375);
  }
  if(key==='Harvester'&&pulse){
    fx.burst(p,rgb(key),1.6);
    fx.ring(p,rgb(key),4,.359);
  }
}

export function trace(fx,key,a,b,low=false){
  const c=rgb(key),ordinary=WEAPON_BY_ID[key]?.kind==='bullet';
  if(ordinary){
    fx.beam(a,b,c,.056,.013);
    return;
  }
  const bolt=key==='Relay'||key==='Railstorm';
  if(bolt){
    const dir=v3().subVectors(b,a);
    const side=dir.clone().cross(v3(0,1,0)).normalize();
    const n=low?3:6;
    for(const sign of key==='Railstorm'&&!low?[1,-1]:[1]){
      let last=a;
      for(let i=1;i<=n;i++){
        const next=v3().lerpVectors(a,b,i/n);
        if(i<n)next.addScaledVector(side,Math.sin(i*6.184+1.27)*sign*.211*(i%2?1:-1));
        fx.beam(last,next,c,.132,.039);
        last=next;
      }
    }
    return;
  }
  if(fx.active?.length>44||!fx.borrow||range(a,b)<.034)return fx.beam(a,b,c,.135,.038);
  const blade=key==='Blade'||key==='Fracture'||key==='RealityFracture';
  const parts=blade&&!low?3:1;
  for(let i=0;i<parts;i++){
    const o=fx.borrow(blade?'beam':'ball',c,.137,blade?.346:.103);
    o.travel=key;o.start=v3().copy(a);o.end=v3().copy(b);o.twist=i*Math.PI/parts;
    o.root.position.copy(a);o.root.lookAt(b.x,b.y,b.z);o.root.scale.setScalar(.012);
    if(blade)o.axis=o.root.quaternion.clone();
  }
  if(!blade)fx.beam(a,b,c,.069,.024);
}
export function advanceTrace(o,k){
  if(o.travel==='chip'){
    // Animate both ends. A long streak lasts long enough to read on a phone
    // yet the leading edge cannot extend through the sampled cover.
    const front=1-k*k*k,back=1-Math.min(1,k*1.86)**2;
    o.root.position.lerpVectors(o.start,o.end,(front+back)*.5);
    o.root.scale.set(o.w*(.35+.65*k),.036,o.length*(front-back));
    o.root.quaternion.copy(o.axis);o.root.rotateZ(4.1*k+o.twist);
    return;
  }
  o.root.position.lerpVectors(o.start,o.end,1-k*k);
  if(o.shape==='beam'){
    o.root.scale.set(o.w,.021,.041);
    o.root.quaternion.copy(o.axis);o.root.rotateZ(5.3*k+o.twist);
  }else{
    const width=o.w*(1+.41*k);
    o.root.scale.set(width,width,width*2.43);
  }
}
