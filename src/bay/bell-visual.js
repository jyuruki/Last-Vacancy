import * as T from 'three';
import {group,box,blob,cyl,ring,rod,lit,glass,bake,dispose,glow,v3,face} from './kit.js';
import {dist,TAU,clamp,mix,esc} from './math.js';
import {H,pearl,honey,fire,blue,rose} from './bell-stone.js';
import {clockAngle,waveRadius,rushReach} from './bell-foes.js';
import {impactPan} from './bell-impact.js';
import {BladeTrails} from './bell-trails.js';
import {enemyRig} from './bell-enemies.js';
import {arrowModel} from './bell-arms.js';
import {shaft} from './bell-arrows.js';
import {el} from './interface.js';

const edge='#ff7054',sun='#ffdc7f',frost='#71dfff';
function mountDanger(parent,a){
  const p=group(parent),tone=['cast','choir','wave'].includes(a.type)?frost:a.type==='peal'?sun:edge;
  const outline=group(p);
  const disk=group(p);
  const span=a.type==='arc'||a.type==='cast'?a.w:Math.PI;
  const rad=a.type==='cast'?2.953:a.r;
  const n=span<2?18:32;
  if(['circle','arc','cast'].includes(a.type)){
    const pts=[[0,0,0]],idx=[];
    for(let j=0;j<=n;j++){
      const angle=-span+j*span*2/n;
      const next=[Math.sin(angle)*rad,0,-Math.cos(angle)*rad];
      if(j){
        rod(outline,pts[j],next,.033,lit(tone),5);
        idx.push(0,j,j+1);
      }
      pts.push(next);
    }
    face(disk,pts,glass(tone),idx);
    if(span<Math.PI)for(const pt of [pts[1],pts[n+1]])rod(outline,pts[0],pt,.028,lit(tone),5);
  }else if(a.type==='line'){
    for(const s of [-1,1])box(outline,s*a.w,0,-rad/2,.047,.053,rad,lit(tone));
    box(outline,0,0,-rad,a.w*2,.053,.046,lit(tone));
    box(disk,0,0,-rad*.5,a.w*2,.053,rad,glass(tone));
  }else if(a.type==='hands'){
    box(outline,0,.072,0,a.w*2,.172,rad*2,lit(honey));
    box(outline,0,.283,0,.13,.239,rad*2,lit(pearl));
    box(disk,0,.469,0,.421,.238,rad*2,glass(honey));
    // Mark the leading edge on both halves. Positive yaw turns clockwise.
    for(const sign of [-1,1])for(const j of [3.63,6.861,9.853]){
      const hand=sign*(a.phase===2?-1:1);
      for(const side of [-1,1])rod(outline,[hand*.708,.317,sign*j+side*.292],[hand*1.087,.317,sign*j],.082,lit(sun),5);
    }
    if(a.phase>1){
      box(outline,0,.519,0,rad*1.245,.161,1.172,lit(edge));
      box(disk,0,.831,0,rad*1.245,.349,.214,glass(edge));
    }
  }else if(a.type==='wave'){
    ring(outline,0,.184,0,1,.071,lit(tone),H,0,0,44);
    ring(outline,0,.727,0,1,.018,lit('#fff0d4'),H,0,0,44);
    ring(disk,0,.324,0,1,.089,glass(tone),H,0,0,44);
  }else{
    for(let k=0;k<3;k++)ring(outline,0,.223+k*.153,0,8.409+k*1.24,.054,lit(tone),H,0,0,32);
  }
  bake(outline);
  const lead=rushReach(a);
  const bar=lead?box(p,0,.028,0,a.w*2,.083,.117,lit(sun)):null;
  const tracer=ring(p,0,.036,0,.51,.057,lit(sun),H,0,0,19);
  return {root:p,update(v){
    p.position.set(v.x,v.y+.119,v.z);p.rotation.y=v.type==='hands'?-clockAngle(v):-v.yaw;
    const t=clamp(v.t/v.wind);
    const fill=v.type==='wave'?waveRadius(v):v.type==='hands'?1:t;
    disk.scale.set(fill,1,fill);
    if(v.type==='wave')outline.scale.set(fill,1,fill);
    if(bar){
      bar.visible=v.started;
      const start=v.travel||0,tip=Math.min(start+lead,rad);
      outline.position.z=disk.position.z=-start;
      outline.scale.z=1-start/rad;
      if(v.started)disk.scale.z=(tip-start)/rad;
      bar.position.z=-tip;
    }
    tracer.visible=!v.started;tracer.scale.setScalar(.264+1.131*(1-t));
  }};
}
const volume={impact:['thud',1.05,.68],wave:['water',.85,.73],warn:['pulse',.76,1.253],swing:['slice',.49,1],slash:['swish',.53,.862],
  shielded:['clank',.623,1.72],switch:['clank',.417,1.157],turn:['drawer',.69,1.28],dull:['tap',.81,.72],
  arc:['spark',1,.747],parry:['parry',1.32,1.061],catch:['glass',1,.842],bow:['swish',.99,1.52],block:['clank',1,.841],
  chime:['rim',1,.875],up:['wave',.628,1.4],heal:['charge',.67,.953],cast:['spark',.76,.627],break:['glass',.93,.574],
  cut:['slap',1.05,.831],wound:['hit',1.039,.861],fall:['thud',1.11,.717],defeat:['growl',.727,.873],victory:['portal',.667,1.426],
  phase:['growl',1,.64],peal:['parry',1.26,.389],drop:['thud',1.03,.571],evade:['swish',.49,.769],solve:['glass',1,1.047],spark:['clank',1,1.277],
  drain:['water',.954,.494],broken:['clank',.842,.64],slip:['slice',.499,.461],choir:['wave',.821,.947],miss:['slap',.214,.912],shock:['pulse',.726,1.128]};
const palette={spark:honey,turn:pearl,parry:sun,catch:frost,block:pearl,cut:sun,wound:edge,break:rose,heal:'#8cf3ce',impact:fire,cast:blue,defeat:sun,solve:pearl};
export class BellView{
  constructor(mode){
    this.mode=mode;this.g=mode.g;this.root=group(mode.w.dynamic);
    this.blades=new BladeTrails(this.root,mode.w);
    this.entities=new Map();this.danger=new Map();this.missiles=new Map();this.flashes=[];this.hazards=new Map();
    this.notes=el('div','bell-notes');this.g.ui.hud.prepend(this.notes);this.numbers=[];
    this.dust=[];
    const src=blob(this.root,0,0,0,1,1,1,lit('#ffffff'),true);
    this.sparks=new T.InstancedMesh(src.geometry,src.material,128);this.sparks.frustumCulled=false;this.sparks.count=0;
    src.removeFromParent();this.root.add(this.sparks);this.dot=src;
  }
  note(e,text,c,large=false){
    if(this.numbers.length>=12)this.numbers.shift().node.remove();
    const node=el('span',large?'large':'',esc(text));node.style.color=c;
    this.notes.append(node);
    this.numbers.push({p:v3(e.x,e.y+1.38,e.z),node,life:.79});
  }
  trail(start,end){
    const o=group(this.root);
    let last=[start.x,start.y+1.127,start.z];
    for(let j=1;j<=8;j++){
      const v=j/8,z=j===8?0:.387;
      const pt=[mix(start.x,end.x,v)+(Math.random()-.5)*z,mix(start.y+1.127,end.y+1.191,v)+(Math.random()-.5)*z,mix(start.z,end.z,v)+(Math.random()-.5)*z];
      rod(o,last,pt,.049,lit(frost),6);last=pt;
    }
    bake(o);this.flashes.push({o,life:.21,full:.21});
  }
  effect(e){
    const g=this.g,k=e.kind,vol=volume[k],mine=e.to===g.s.id,here=e.from===g.s.id;
    const d=dist(e,g.p);if(d>39)return;
    if(vol)g.sound.play(vol[0],vol[1]*clamp(1-d/32,.094,1),vol[2]*(k==='chime'?.739+(e.note||0)*.231:1),impactPan(g.p,-g.camera.rotation.y,e.point||e));
    if(mine&&['parry','block','wound','catch','broken'].includes(k)){
      g.sound.vibrate(k==='parry'?[15,22,12]:k==='wound'?32:14);
      this.mode.shake=k==='block'?.47:.739;
      this.mode.flash=k==='wound'?'wound':k==='catch'?'catch':'block';this.mode.flashTime=.251;
    }
    if(k==='arc')this.trail(e,e.to);
    if(k==='victory'){
      if(e.won)this.mode.notify('Guardian fallen  ·  Journey updated',4.853);
      else if(e.key==='watch')this.mode.notify('Watch cleared  ·  Both arches are open',4);
      else if(e.key.endsWith('captain'))this.mode.notify('Captain defeated  ·  Market gate open',3.741);
    }
    if(k==='phase')this.mode.notify('Phase '+['','I','II','III'][e.phase],1.55);
    if(k==='solve')this.mode.notify('Seal broken  ·  '+e.name,2.739);
    if(k==='heal'&&mine&&e.amount)this.note(e,'+'+e.amount,'#87ffd2');
    if(k==='cut'&&here)this.note(e,String(e.amount),e.critical?sun:'#fff7e7',e.critical);
    if(mine&&['parry','catch','slip','broken','up'].includes(k))this.note(e,k==='catch'?'+1 spell':k==='broken'?'Guard broken':k==='up'?'Revived':k==='slip'?'Evaded':e.slot===2?'Braced':'Parried',sun,true);
    if(k==='shielded')this.note(e,'Shielded',sun);
    if(k==='slash')this.blades.play(e);
    if(k==='shock'||k==='heal'||k==='drop'){
      const o=ring(this.root,e.x,e.y+.163,e.z,1,.027,lit(k==='heal'?'#8cfcbd':sun),H);
      this.flashes.push({o,life:.429,full:.429,rad:e.radius||3});
    }
    if(!palette[k])return;
    const at=e.point||{x:e.x,y:e.y+(k==='impact'?.091:1.213),z:e.z};
    const count=k==='defeat'||k==='parry'?16:k==='turn'?4:8;
    for(let j=0;j<count&&this.dust.length<128;j++){
      const angle=Math.random()*TAU,speed=.944+Math.random()*3.1;
      this.dust.push({x:at.x,y:at.y,z:at.z,vx:Math.sin(angle)*speed,vy:Math.random()*4.129,vz:Math.cos(angle)*speed,c:new T.Color(palette[k]),life:Math.random()*.317+.253});
    }
  }
  draw(dt,v){
    const {g,mode}=this;
    const updated=new Set();this.blades.draw(dt);
    for(const e of v.foes){
      if(dist(g.p,e)>37)continue;
      let obj=this.entities.get(e.id);
      if(!obj){obj=enemyRig(this.root,e.kind);this.entities.set(e.id,obj);}
      obj.animate(e,g.elapsed,dt,g.camera,e.id===mode.focus);updated.add(e.id);
      if(e.attack){
        const key=e.id+':'+e.attack.key;
        let a=this.danger.get(key);
        if(!a){a=mountDanger(this.root,e.attack);this.danger.set(key,a);}
        a.update(e.attack);updated.add(key);
      }
    }
    for(const sh of v.shots){
      const key='shot'+sh.id;
      let m=this.missiles.get(key);
      if(!m){
        const root=group(this.root);
        if(sh.kind==='arrow')arrowModel(root).position.z=-shaft;
        else{
          blob(root,0,0,0,.163,.163,.218,lit(frost),true);glow(root,0,0,0,.629,frost);
          ring(root,0,0,0,.229,.027,lit('#ffedca'),0,0,0,7);bake(root);
        }
        m={root};this.missiles.set(key,m);root.position.copy(sh);
      }
      m.root.rotation.set(-Math.atan2(sh.vy,Math.hypot(sh.vx,sh.vz)),Math.PI-sh.yaw,sh.kind==='spell'?v.time*8:0,'YXZ');
      m.root.position.lerp(sh,clamp(dt*49));updated.add(key);
    }
    for(const h of v.hazards){
      const key='hazard'+h.id;
      if(!this.hazards.has(key)){
        const root=group(this.root,h.x,h.y+.107,h.z);
        cyl(root,0,0,0,h.r,.075,glass(blue),19);ring(root,0,.027,0,h.r,.029,lit(blue));this.hazards.set(key,{root});
      }
      updated.add(key);
    }
    for(const collection of [this.entities,this.danger,this.missiles,this.hazards]){
      for(const [key,m] of collection)if(!updated.has(key)){dispose(m.root);collection.delete(key);}
    }
    for(let j=this.dust.length-1;j>=0;j--){
      const a=this.dust[j];a.life-=dt;
      if(a.life<=0){this.dust.splice(j,1);continue;}
      a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt;a.vy-=10.781*dt;
    }
    const m=this.dot;
    this.sparks.count=this.dust.length;
    for(let j=0;j<this.dust.length;j++){
      const a=this.dust[j];
      m.position.set(a.x,a.y,a.z);m.scale.set(.033,.076,.027).multiplyScalar(clamp(a.life*5.418));m.rotation.x=a.life*6.146;m.updateMatrix();
      this.sparks.setMatrixAt(j,m.matrix);this.sparks.setColorAt(j,a.c);
    }
    this.sparks.instanceMatrix.needsUpdate=true;if(this.sparks.instanceColor)this.sparks.instanceColor.needsUpdate=true;
    for(let j=this.flashes.length-1;j>=0;j--){
      const a=this.flashes[j];a.life-=dt;if(a.rad)a.o.scale.setScalar((1-a.life/a.full)*a.rad);
      if(a.life<=0){dispose(a.o);this.flashes.splice(j,1);}
    }
    for(let j=this.numbers.length-1;j>=0;j--){
      const a=this.numbers[j];a.life-=dt;a.p.y+=dt*1.528;
      if(a.life<=0){a.node.remove();this.numbers.splice(j,1);continue;}
      const p=a.p.clone().project(g.camera);
      a.node.style.transform='translate3d('+(.5+.5*p.x)*innerWidth+'px,'+(.5-.5*p.y)*innerHeight+'px,0) translate(-50%,-50%)';
      a.node.style.opacity=p.z>1?0:clamp(a.life*3.32);
    }
  }
  free(){this.notes.remove();dispose(this.root);}
}
