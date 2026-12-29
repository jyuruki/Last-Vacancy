import * as T from 'three';
import {Space} from './space.js';
import {drawHouse} from './home.js';
import {Person} from './people.js';
import {group,box,bake,dispose,lit} from './kit.js';
import {dist,offset,damp,clamp} from './math.js';
import {homeSpawn,stairs} from './plan.js';
import {el} from './interface.js';
import {handMeter,tapeMarks} from './wall-meter.js';
import {gripHeight} from './wall-grip.js';

const ground='#204c52',ink='#0d2734',butter='#ffce7f',green='#7beabb',red='#ff826a';
const HALF=Math.PI/2;
function infoTag(ctx,x,y,text,color='#fff6d9',size=12,bg='#0e2a36e8'){
  ctx.font='840 '+size+'px Bay,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const w=ctx.measureText(text).width+17,h=size+10;
  ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,8);ctx.fill();
  ctx.fillStyle=color;ctx.fillText(text,x,y+.3);
  return w;
}
export function snapEndpoints(o){
  const dx=o.vertical?0:o.len/2,dz=o.vertical?o.len/2:0;
  return [{x:o.x-dx,z:o.z-dz},{x:o.x+dx,z:o.z+dz}];
}
export class ArchitectStage{
  constructor(editor){
    this.edit=editor;this.g=editor.g;
    this.walker={...homeSpawn,eye:1.59,vx:0,vz:0,walk:0,phase:0};
    this.mapCamera=new T.OrthographicCamera(-1,1,1,-1,.1,70);
    this.mapCamera.up.set(0,0,-1);
    this.cam=new T.PerspectiveCamera(69,1,.033,91);
    this.lower=[new T.Plane(new T.Vector3(0,-1,0),2.051)];
    this.above=[new T.Plane(new T.Vector3(0,-1,0),5.368),new T.Plane(new T.Vector3(0,1,0),-3.16)];
    this.cx=0;this.cz=0;this.scale=1;this.size=[0,0];this.light=0;
    this.overlay=el('canvas','architect-ink');this.g.ui.hud.before(this.overlay);
    this.c=this.overlay.getContext('2d');
  }
  load(h){
    const current=JSON.stringify([h.additions,h.zones,h.walls,h.styles,h.items,h.paint,h.floor,h.outside]);
    if(current===this.previous){this.dirty=true;this.updateGhost();return;}
    this.previous=current;
    const g=this.g,proxy=Object.create(g),toggles=new Map((this.w?.doors||[]).map(d=>[d.id,d]));
    this.w?.free();
    proxy.p=this.walker;proxy.homeData=()=>h;proxy.people=()=>[this.walker];
    proxy.doorAction=(d,on,sign)=>{if(!d.portal)d.set(on,sign);};
    proxy.prepareDoor=()=>{};
    const w=this.w=new Space(proxy,'housePreview');
    w.bounds=[-16.6,16.6,-20.5,10.6];
    w.scene.fog=null;
    drawHouse(proxy,w);
    for(const d of w.doors){
      const past=toggles.get(d.id);
      if(!d.portal&&past?.open){d.open=true;d.t=1;d.sign=past.sign;d.sync();}
    }
    for(const o of w.objects.values()){
      if(!w.doors.some(d=>!d.portal&&o.id===d.id)&&!['garageGate','garageSwitch5.71','garageSwitch6.26'].includes(o.id))o.disabled=true;
    }
    w.finish();
    this.person=new Person(w.dynamic,g.s.body,g.s.clothes);this.meter=null;
    this.lawn=group(w.dynamic);
    box(this.lawn,0,-.15,-5.98,41,.281,34,'#74916d');
    box(this.lawn,0,-.031,9.521,49,.059,1.891,'#b3aea0');
    box(this.lawn,0,-.051,14.605,59,.106,8.28,'#6b7271');
    for(let i=-10;i<11;i++){
      const x=i*3.88;
      box(this.lawn,x,-.177,-25.4,3.737,5.58+(i%4)*.368,5.1,i%2?'#89a197':'#6a9a94');
    }
    bake(this.lawn);
    this.updateGhost();this.walker.eye=1.59;
    if(this.edit.walk&&!w.safe(this.walker))this.placeWalker();
    this.dirty=true;this.needsFrame=true;
  }
  placeWalker(at){
    const y=this.edit.level?3.26:.04,w=this.w;
    const candidates=[at,this.walker,{x:this.cx,y,z:this.cz},{x:2.087,y,z:2.784},homeSpawn].filter(Boolean);
    if(this.edit.level)candidates.push({x:3.917,y,z:3.287});
    for(const q of candidates){
      if(Math.abs(q.y-y)>.4||Math.abs(q.x)>15.36||q.z>8||q.z<-18.757||!w.safe(q))continue;
      Object.assign(this.walker,{x:q.x,z:q.z,y:q.y,vx:0,vz:0,phase:0,walk:0});
      if(q.yaw!==undefined)Object.assign(this.walker,{yaw:q.yaw,pitch:q.pitch??-.166});
      return;
    }
    Object.assign(this.walker,homeSpawn);this.edit.level=0;
  }
  fit(includePlot=false){
    const loft=this.edit.level===1;
    const dims={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
    for(const q of this.w.homePlan.rooms){
      if((q.y>3)!==loft)continue;
      dims.left=Math.min(dims.left,q.x-q.w/2);dims.right=Math.max(dims.right,q.x+q.w/2);
      dims.top=Math.min(dims.top,q.z-q.d/2);dims.bottom=Math.max(dims.bottom,q.z+q.d/2);
    }
    if(!loft&&(includePlot||this.edit.current().additions.includes('yard')))Object.assign(dims,{left:-15,right:15,top:-18.5,bottom:6.42});
    this.cx=(dims.left+dims.right)*.5;
    this.cz=(dims.top+dims.bottom)*.5;
    const bounds=this.limits();
    this.scale=clamp(Math.min(bounds.w/(dims.right-dims.left+1.558),bounds.h/(dims.bottom-dims.top+1.143)),5,64);
    this.dirty=true;
  }
  limits(){
    const portrait=innerWidth<innerHeight;
    return {w:Math.max(235,innerWidth-(portrait?41:157)),h:Math.max(140,innerHeight-(portrait?209:159)),x:innerWidth*.5,y:innerHeight*.5-(portrait?14:17)};
  }
  project(p){
    const l=this.limits();return {x:l.x+(p.x-this.cx)*this.scale,y:l.y+(p.z-this.cz)*this.scale};
  }
  onFloor(x,y){
    const r=this.limits();return {x:this.cx+(x-r.x)/this.scale,z:this.cz+(y-r.y)/this.scale,y:this.edit.level?3.26:.04};
  }
  zoom(f,x=innerWidth/2,y=innerHeight/2){
    const anchor=this.onFloor(x,y);
    this.scale=clamp(this.scale*f,5,126);
    const after=this.onFloor(x,y);
    this.pan(this.cx+anchor.x-after.x,this.cz+anchor.z-after.z);
  }
  pan(x,z){this.cx=clamp(x,-16,16);this.cz=clamp(z,-19,7);this.dirty=true;}
  updateGhost(){
    const w=this.w,a=this.edit.pending;
    if(!w)return;
    this.dirty=true;this.needsFrame=true;
    const color=this.edit.issue?red:green;
    const shape=a&&this.edit.walk?[a.len,a.kind,a.vertical,a.offset].join('/'):'';
    if(w.ghost&&shape===w.ghostShape){
      w.ghost.position.set(a.x,.04+a.y,a.z);
      w.ghost.face.color.set(color);
      for(const end of w.ghost.posts)end.material=lit(color);
      return;
    }
    if(w.ghost)dispose(w.ghost);
    w.ghost=null;w.ghostShape=shape;
    if(!shape)return;
    const ghost=w.ghost=group(w.dynamic,a.x,.04+a.y,a.z,a.vertical?-HALF:0);
    tapeMarks(ghost,a.len);
    const m=ghost.face=new T.MeshBasicMaterial({transparent:true,opacity:.42,color,depthWrite:false});
    const len=a.kind==='door'?Math.min(1.42,a.len-.496):a.kind==='window'?Math.min(2,a.len-.496):0;
    const left=(a.offset||0)-len/2,right=(a.offset||0)+len/2;
    const line=(x,y,s,t)=>box(ghost,x,y,0,s,t,.157,m);
    if(len>0){
      line((-a.len/2+left)*.5,1.473,a.len/2+left,2.946);
      line((a.len/2+right)*.5,1.473,a.len/2-right,2.946);
      line(a.offset||0,2.718,len,.456);
      if(a.kind==='window')line(a.offset||0,.432,len,.864);
    }else line(0,1.473,a.len,2.946);
    ghost.posts=[-1,1].map(s=>box(ghost,s*a.len*.5,1.481,0,.044,2.96,.221,lit(color)));
  }
  aim(){
    const p=this.walker;
    const reach=clamp(1.556/Math.max(.1,Math.tan(-p.pitch)),1.26,3.65);
    return offset(p,p.yaw,0,reach);
  }
  step(dt,u){
    if(!this.edit.walk)return;
    const p=this.walker,w=this.w;
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    p.vx=damp(p.vx,(u.x*c+u.y*s)*3.628,21,dt);
    p.vz=damp(p.vz,(u.x*s-u.y*c)*3.628,21,dt);
    const before={x:p.x,z:p.z};
    if(Math.abs(p.vx)+Math.abs(p.vz)>.003)w.move(p,p.vx*dt,p.vz*dt,.307,1.73);
    const y=w.ground(p.x,p.z,p.y);
    if(Math.abs(y-p.y)<.47)p.y=y;
    else{p.x=before.x;p.z=before.z;}
    const moved=dist(p,before);p.phase+=moved*3.552;p.walk=damp(p.walk,clamp(moved/dt/3.51),14,dt);
    this.foot=(this.foot||0)+moved;
    if(this.foot>1.231){this.foot=0;this.g.sound.play('step',.392,1.16);}
    if(p.y<.25)this.edit.level=0;
    if(p.y>3.14)this.edit.level=1;
    w.tick(dt,p);
    for(const t of w.tanks||[])t.tick(dt,p);
    this.focus=w.target(p,this.focus);
  }
  draw(dt){
    const g=this.g,r=g.renderer,w=this.w,e=this.edit;
    const width=innerWidth,height=innerHeight;
    if(width!==this.size[0]||height!==this.size[1]){
      const d=Math.min(devicePixelRatio,1.75);
      this.overlay.width=Math.ceil(width*d);this.overlay.height=Math.ceil(height*d);
      this.c.setTransform(d,0,0,d,0,0);this.size=[width,height];
      this.dirty=true;
      if(!this.fitOnce){this.fitOnce=true;this.fit();}
      else if(this.oldShape!==(width>height))this.fit();
      g.panel?.fitTarget?.();
      this.oldShape=width>height;
    }
    const walk=e.walk;
    w.covers.visible=walk;this.lawn.visible=walk;
    this.overlay.hidden=walk;
    const daylight=this.light===0||this.light===2&&g.clock()%2160>525&&g.clock()%2160<1620;
    w.night=!daylight;
    const {hemi,sun}=w.lights;
    hemi.color.set(daylight?'#fff7eb':'#99bdeb');hemi.groundColor.set(daylight?'#dab997':'#82597b');hemi.intensity=daylight?2.246:1.213;
    sun.color.set(daylight?'#fff2d6':'#ffb769');sun.intensity=daylight?1.856:.845;
    w.scene.background.set(walk?daylight?'#98cbde':'#433563':ground);
    const prior=r.clippingPlanes;
    try{
      if(walk){
        const p=this.walker,c=this.cam;
        const area=g.panel?.workArea?.();
        c.aspect=width/height;
        if(area)c.setViewOffset(width,height,(width-area.w)/2,(height-area.h)/2,width,height);
        else if(c.view?.enabled)c.clearViewOffset();
        c.updateProjectionMatrix();
        c.position.copy(offset(p,p.yaw,0,.094,1.588+.023*p.walk*Math.abs(Math.sin(p.phase))));
        c.rotation.set(p.pitch,-p.yaw,0,'YXZ');
        this.person.root.visible=true;this.person.place(p);
        const held=e.grip&&e.pending;
        this.person.animate({t:g.elapsed,first:true,pitch:p.pitch,walk:p.walk,phase:p.phase,hands:held?[gripHeight(p)]:null});
        if(held)this.meter??=handMeter(this.person,w);
        this.meter?.(p,held);
        r.render(w.scene,c);
      }else{
        this.person.root.visible=false;
        const c=this.mapCamera,q=this.onFloor(width*.5,height*.5),a=width/this.scale*.5,b=height/this.scale*.5;
        c.left=-a;c.right=a;c.top=b;c.bottom=-b;c.updateProjectionMatrix();
        c.position.set(q.x,25,q.z);c.lookAt(q.x,0,q.z);
        r.clippingPlanes=e.level?this.above:this.lower;
        r.render(w.scene,c);
        if(this.dirty||g.elapsed>(this.refresh||0)){this.ink();this.refresh=g.elapsed+.32;this.dirty=false;}
      }
    }finally{r.clippingPlanes=prior;}
  }
  ink(){
    const c=this.c,w=this.w,e=this.edit,k=this.scale;
    const width=innerWidth,height=innerHeight,l=this.limits();
    const dx=l.x-this.cx*k,dz=l.y-this.cz*k,x=a=>dx+a*k,z=a=>dz+a*k,level=e.level;
    c.clearRect(0,0,width,height);
    const line=(x1,y1,x2,y2,clr,wide=1)=>{
      c.strokeStyle=clr;c.lineWidth=wide;
      c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    };
    const cell=k<12?2:k>52?.5:1;
    for(let i=-22;i<=22;i+=cell){
      const col=i%5===0?'#c2ffef2d':'#a5cdd91a';
      line(x(i),0,x(i),height,col);line(0,z(i),width,z(i),col);
    }
    if(!level){
      c.setLineDash([5,6]);c.strokeStyle='#d5fee270';c.lineWidth=1.354;
      c.strokeRect(x(-14.877),z(-18.141),k*29.966,k*24.548);c.setLineDash([]);
    }
    const floor=level?3.26:.04;
    for(const a of w.homePlan.walls){
      if(a.y-a.h*.5>floor+1.921||a.y+a.h*.5<floor+.763)continue;
      const col=a.custom?butter:'#f7e9c7';
      c.fillStyle=ink;c.fillRect(x(a.x-a.w/2)-1,z(a.z-a.d/2)-1,a.w*k+2,a.d*k+2);
      c.fillStyle=col;c.fillRect(x(a.x-a.w/2),z(a.z-a.d/2),Math.max(a.w*k,1.7),Math.max(a.d*k,1.7));
    }
    for(const o of w.homePlan.windows){
      if(Math.abs(o.y-floor-1.56)>1)continue;
      this.opening(o,1,'#7af3e4',false);
    }
    for(const o of w.homePlan.doors)if(Math.abs((o.y||.04)-floor)<1)this.opening(o,1,o.portal?'#e6bafe':'#ffdb92',true);
    if(!level&&w.homePlan.upper){
      for(let i=0;i<=14;i++)line(x(stairs.x-.709),z(stairs.start-i*.251),x(stairs.x+.709),z(stairs.start-i*.251),'#f6ebc4b5',.94);
      line(x(stairs.x),z(stairs.start),x(stairs.x),z(stairs.end+.322),ink,1.254);
      for(const v of [-1,1])line(x(stairs.x+.33*v),z(stairs.end+.728),x(stairs.x),z(stairs.end+.287),ink,1.553);
    }
    if(!e.pending&&!e.wallTool&&k>9.1){
      for(const a of w.rooms.areas){
        if(a.level!==level||a.area<3.85)continue;
        const b=this.project(a.center),active=a.id===e.areaId;
        const tag=k>27||active?a.name+' · '+a.area.toFixed(1)+' m²':a.name;
        infoTag(c,b.x,b.y,tag,active?ink:'#fff8d8',clamp(k*.467,10.8,13.6),active?butter:'#112932c4');
      }
    }
    const delta=e.previewDelta?.();
    if(delta){
      c.lineWidth=2.5;c.strokeStyle=green;
      c.strokeRect(x(delta.x-delta.w*.5),z(delta.z-delta.d*.5),delta.w*k,delta.d*k);
    }
    for(const p of this.g.people('town')){
      if((p.y>2.71?1:0)!==level||p.z>7.85||p.z< -18.216||Math.abs(p.x)>15.413)continue;
      const col=p===this.g.p?butter:'#91e6ec';
      c.save();c.translate(x(p.x),z(p.z));c.rotate(p.yaw||0);
      c.beginPath();c.moveTo(0,-10);c.lineTo(6,-3);c.lineTo(-6,-3);c.closePath();c.fillStyle=col;c.fill();
      c.beginPath();c.arc(0,0,5.317,0,Math.PI*2);c.fillStyle=col;c.fill();c.strokeStyle=ink;c.lineWidth=1.833;c.stroke();c.restore();
    }
    if(e.pending){
      const s=e.pending,ends=snapEndpoints(s),[p,q]=ends.map(v=>this.project(v)),color=e.issue?red:green;
      line(p.x,p.y,q.x,q.y,ink,Math.max(9,k*.224));line(p.x,p.y,q.x,q.y,color,Math.max(5,k*.132));
      if(s.kind!=='wall'){
        const w=Math.min(s.kind==='door'?1.42:2,s.len-.496);
        if(w>.1)this.opening({x:s.vertical?s.x:s.x+s.offset,z:s.vertical?s.z+s.offset:s.z,dir:s.vertical?-HALF:0,w},1.414,color,s.kind==='door');
      }
      for(const v of [p,q]){
        c.fillStyle=color;c.strokeStyle=ink;c.lineWidth=2.545;c.beginPath();c.arc(v.x,v.y,7.63,0,2*Math.PI);c.fill();c.stroke();
      }
      infoTag(c,(p.x+q.x)/2+(s.vertical?47:0),(p.y+q.y)/2-(s.vertical?0:22),s.len.toFixed(2)+' m',color,13.3);
    }
    if(e.wallTool||e.pending||this.g.panel)return;
    const m=k>42?1:k>13?2:5,a=width-27-m*k,y=height-93;
    line(a,y,a+m*k,y,'#d4eedd',1.66);
    for(const v of [a,a+m*k])line(v,y-3,v,y+3,'#d4eedd',1.66);
    c.fillStyle='#e2f3e3';c.font='800 11px Bay';c.textAlign='center';c.fillText(m+' m',a+m*k*.5,y-10);
  }
  opening(o,scale,color,door){
    const c=this.c,pos=this.project(o),width=o.w*this.scale;
    c.save();c.translate(pos.x,pos.y);c.rotate(o.dir);c.translate(-width*.5,0);
    c.strokeStyle=ink;c.lineWidth=Math.max(3.8,this.scale*.18);c.beginPath();c.moveTo(0,0);c.lineTo(width,0);c.stroke();
    c.strokeStyle=color;c.fillStyle=color;c.lineWidth=1.745*scale;
    if(door){
      c.globalAlpha=.24;c.beginPath();c.moveTo(0,0);c.lineTo(width,0);c.arc(0,0,width,0,-HALF,true);c.closePath();c.fill();
      c.globalAlpha=.93;c.beginPath();c.arc(0,0,width,0,-HALF,true);c.stroke();
      c.beginPath();c.moveTo(0,-width);c.lineTo(0,0);c.stroke();
    }else{
      c.beginPath();c.moveTo(0,0);c.lineTo(width,0);c.stroke();
      for(const k of [0,.5,1])c.fillRect(k*width-1,-2.5,2,5);
    }
    c.restore();
  }
  dispose(){this.overlay.remove();this.w?.free();}
}
