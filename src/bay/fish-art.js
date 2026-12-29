import * as T from 'three';
import {group,mesh,box,rod,join,face,cyl,ring,blob,paint,lit,bake,dispose} from './kit.js';
import {clamp,range,mix,offset,TAU} from './math.js';
import {SEA,species,rods,shoal} from './fish-data.js';
import {rodState} from './angling.js';
import {netRig,lifting} from './landing-net.js';
import {swimYaw,wetAt} from './swim-away.js';
import {linePath} from './fishing-line.js';

const H=Math.PI/2,ink='#172c37',bone='#f8ebcf',cream='#f6eacc',brass='#eca854',metal='#c6d6d6';
const profile=[[-.32,.11],[-.26,.213],[-.183,.327],[-.061,.446],[.084,.504],[.237,.453],[.357,.367],[.453,.226],[.499,.046]];
// Model nose points down local +X. The same cross-section, fins, colours
// and markings are reused in the water, hand, journal, and home displays.
function body(a,s){
  const v=[],sections=10,n=profile.length,h=s.depth;
  for(const [x,scale] of profile){
    for(let i=0;i<sections;i++){
      const t=TAU*i/sections;
      v.push(x,Math.cos(t)*scale*h-.008,Math.sin(t)*scale*h*(s.key==='flat'?.209:.586));
    }
  }
  const colors=[s.back,paint(s.back,1.13),s.belly,s.fin];
  const sets=colors.map(()=>[]);
  for(let i=1;i<n;i++)for(let j=0;j<sections;j++){
    const k=(i-1)*sections+j,b=(i-1)*sections+(j+1)%sections;
    const q=Math.min(j,sections-1-j);
    const light=q>2?2:q>1?1:0;
    const c=s.pattern==='bars'&&i%2&&q<=2?3:s.pattern==='stripe'&&q===2?2:light;
    sets[c].push(k,b,k+sections,b,b+sections,k+sections);
  }
  for(const [i,indices] of sets.entries()){
    if(!indices.length)continue;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(indices);geo.computeVertexNormals();
    mesh(a,geo,colors[i],0,0,0);
  }
  const end=n*sections-1;
  for(let j=1;j<sections-1;j++)face(a,[v.slice(end*3,end*3+3),v.slice((end-j)*3,(end-j)*3+3),v.slice((end-j-1)*3,(end-j-1)*3+3)],s.fin,[0,1,2]);
}
function fin(parent,points,color){
  const order=[];
  for(let i=1;i<points.length-1;i++)order.push(0,i,i+1,0,i+1,i);
  face(parent,points,color,order);
}
export function fishModel(parent,f,detail=true){
  const s=species[f.kind]||shoal[0],root=group(parent),trunk=group(root),tail=group(root,-.293,0,0),h=s.depth;
  body(trunk,s);
  for(const side of [-1,1]){
    const edge=s.key==='flat'?.078:.198;
    blob(trunk,.362,h*.13,side*h*edge,.034,.033,.012,brass,true);
    blob(trunk,.367,h*.132,side*(h*edge+.008),.021,.024,.012,ink,true);
    if(detail)blob(trunk,.372,h*.155,side*(h*edge+.016),.007,.007,.007,bone,true);
    fin(trunk,[[.228,-h*.104,side*h*.213],[.019,-h*.426,side*h*.462],[.119,-h*.312,side*h*.135],[.224,-h*.207,side*h*.162]],s.fin);
    if(detail){
      rod(trunk,[.428,-h*.097,side*h*.141],[.488,-h*.049,side*h*.048],.0054,ink,5);
      rod(trunk,[.269,h*.182,side*h*.238],[.248,-h*.239,side*h*.218],.009,paint(s.fin,.93),5);
    }
    if(s.pattern==='spot'||s.pattern==='fleck'){
      for(let i=0;i<(detail?10:4);i++){
        const x=.065+.167*Math.sin(i*8.228+f.mark*.009),y=h*Math.cos(i*4.42)*.21,r=s.pattern==='spot'?.024:.013;
        blob(trunk,x,y,side*h*(s.key==='flat'?.088:.246),r,r*.835,.014,i%3===1?s.belly:s.fin,true);
      }
    }
    if(s.pattern==='wave'||s.pattern==='slant'){
      for(let i=0;i<7;i++){
        const x=-.166+i*.057,k=h*(i===0?.207:.267);
        rod(trunk,[x+.022,h*.313,side*k*.63],[x-.017,h*.076,side*k],.007,s.fin,5);
        if(s.pattern==='wave')rod(trunk,[x-.017,h*.076,side*k],[x+.006,-h*.071,side*k],.006,s.fin,5);
      }
    }
    if(s.pattern==='lines'||s.pattern==='stripe'){
      for(let i=0;i<(s.pattern==='lines'?5:1);i++){
        const y=h*(s.pattern==='lines'?(i-2)*.097:.02);
        for(const [xa,xb,ka,kb] of [[-.233,-.041,.156,.274],[-.041,.098,.274,.291],[.098,.247,.291,.264]]){
          rod(trunk,[xa,y*.885,side*h*ka],[xb,y,side*h*kb],.0053,s.fin,5);
        }
      }
    }
  }
  const sail=s.style==='dive'||s.style==='deep'||s.style==='turn';
  fin(trunk,[[.268,h*.307,0],[sail?.171:.012,h*(sail?.833:.746),0],[-.125,h*.379,0],[-.215,h*.287,0],[-.002,h*.175,0]],s.fin);
  fin(trunk,[[-.025,-h*.231,0],[-.211,-h*.515,0],[-.167,-h*.257,0]],s.fin);
  for(const side of [-1,1]){
    const y=side*(.048+s.fork*.467);
    fin(tail,[[.021,h*.117*side,0],[-.211,y,0],[-.192+s.fork*.444,0,0],[.025,0,0]],s.fin);
    if(detail)rod(tail,[0,h*.081*side,0],[-.189,.878*y,0],.006,s.back,5);
  }
  bake(trunk);bake(tail);
  const swim=(phase,strength=1)=>{
    tail.rotation.y=Math.sin(phase)*.548*strength;
    trunk.rotation.y=Math.sin(phase+.52)*-.124*strength;
    if(s.key==='flat')trunk.rotation.x=tail.rotation.x=.787;
  };
  return {root,swim,trunk,tail};
}
export function fishIcon(s){
  const h=s.depth*87,f=s.fork*65+5;
  const dot=s.pattern==='spot'||s.pattern==='fleck';
  const marks=Array.from({length:s.pattern==='lines'?4:7},(_,i)=>{
    const x=32+i*6.9;
    if(dot)return '<circle cx="'+x+'" cy="'+(23+Math.sin(i*5.2)*h*.21)+'" r="1.7"/>';
    if(s.pattern==='lines'||s.pattern==='stripe')return '<path d="M30 '+(23+i%4*1.7)+'H72"/>';
    return '<path d="M'+x+' '+(25-h*.22)+'l-2 '+(h*.237)+' l2 3"/>';
  }).join('');
  return '<svg class="species" viewBox="0 0 100 50" aria-hidden="true">'+
    '<path fill="'+s.fin+'" d="M33 25 L8 '+(26-f)+'L15 26 L8 '+(26+f)+' Z M36 24 L58 '+(24-h*.616)+'L67 22Z"/>'+
    '<path fill="'+s.back+'" d="M20 25Q63 '+(25-h)+' 90 25 Q64 '+(25+h)+' 20 25"/>'+
    '<path fill="'+s.belly+'" d="M21 25Q62 '+(25+h*.135)+' 90 25 Q64 '+(25+h)+' 21 25"/>'+
    '<g fill="'+s.fin+'" stroke="'+s.fin+'" stroke-width="1.2">'+marks+'</g>'+
    '<path fill="'+s.fin+'" d="M63 28L46 '+(29+h*.235)+'L51 28Z"/><circle cx="78" cy="22" r="3.25" fill="#f2c463"/><circle cx="78" cy="22" r="1.87" fill="'+ink+'"/></svg>';
}
export function netModel(p,moving=false){
  const a=group(p);
  if(!moving){
    rod(a,[0,0,.09],[0,0,-.826],.024,metal);
    rod(a,[0,0,.09],[0,0,-.167],.039,ink);
  }
  ring(a,0,0,-1.234,.438,.024,brass,H,0,0,21);
  ring(a,0,-.149,-1.234,.344,.009,cream,H,0,0,18);
  for(let j=0;j<16;j++){
    const angle=j*TAU/16,x=Math.cos(angle),z=Math.sin(angle);
    rod(a,[x*.423,0,-1.234+z*.423],[x*.192,-.326,-1.226+z*.192],.008,cream,5);
    rod(a,[x*.192,-.326,-1.226+z*.192],[x*.078,-.36,-1.226+z*.078],.008,cream,5);
    if(j%2===0)rod(a,[x*.078,-.36,-1.226+z*.078],[0,-.366,-1.226],.006,cream,5);
  }
  ring(a,0,-.359,-1.226,.079,.008,cream,H,0,0,16);
  ring(a,0,-.246,-1.226,.249,.007,cream,H,0,0,16);
  ring(a,0,-.327,-1.234,.192,.012,cream,H,0,0,16);
  return bake(a);
}
export function rodModel(p,type='cane'){
  const m=rods[type],a=group(p);
  cyl(a,0,.087,0,.034,.461,ink,9,.826);
  cyl(a,0,.296,0,.028,.114,'#cb8a50',8,.941);
  cyl(a,0,(m.length+.335)/2,0,.025,m.length-.33,m.color,7,.283);
  for(let i=0;i<6;i++){
    const y=.361+(m.length-.393)*i/5;
    cyl(a,0,y,0,.027-i*.003,.039,metal,7);
    ring(a,.029,y,0,.027-i*.003,.004,ink,H);
  }
  cyl(a,-.053,.171,.047,.077,.051,brass,11,1,0,H);rod(a,[-.071,.163,.047],[-.155,.108,.025],.012,ink);
  return bake(a);
}
const crankPivot=[-.139,-.144,-.004],knob=[-.091,-.079,0],up=new T.Vector3(0,1,0);
export function fishingHands(s,tilt){
  const {handle,pitch,yaw}=rodState(s);
  const inverse=Array.isArray(tilt)?new T.Quaternion().setFromEuler(new T.Euler(...tilt)).invert():null;
  const contact=new T.Vector3(...knob).applyAxisAngle(new T.Vector3(1,0,0),s.crank);
  contact.add(new T.Vector3(...crankPivot)).applyEuler(new T.Euler(pitch-H,-yaw,0,'YXZ'));
  const grip=new T.Vector3().copy(handle).sub(s.spot).applyAxisAngle(up,s.yaw-Math.PI);
  contact.applyAxisAngle(up,s.yaw-Math.PI).add(grip);
  if(inverse){contact.applyQuaternion(inverse);grip.applyQuaternion(inverse);}
  return [grip.toArray(),contact.toArray()];
}
export function netHands(s,tilt,pos,yaw,hands){
  const {base,front,assist}=netRig(s);
  const inverse=tilt&&new T.Quaternion().setFromEuler(new T.Euler(...tilt)).invert();
  const palm=q=>{
    const p=new T.Vector3().copy(q).sub(pos).applyAxisAngle(up,yaw-Math.PI);
    if(inverse)p.applyQuaternion(inverse);
    return p.toArray();
  };
  return assist?[palm(base),palm(front)]:[hands[0],palm(base)];
}
const isWet=s=>['soak','nibble','bite'].includes(s.phase);
function curve(p,count,color){
  const points=new Float32Array(count*3),geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  const line=new T.Line(geo,new T.LineBasicMaterial({color}));line.frustumCulled=false;p.add(line);
  return {line,set(fn,nodes){
    const n=nodes?Math.min(count,nodes.length):count;
    geo.setDrawRange(0,n);
    for(let i=0;i<n;i++){
      const q=nodes?nodes[Math.round(i*(nodes.length-1)/(n-1))]:fn(i/(count-1));
      points[i*3]=q.x;points[i*3+1]=q.y;points[i*3+2]=q.z;
    }
    geo.attributes.position.needsUpdate=true;
  }};
}
const curved=(a,b,c,t)=>({x:mix(mix(a.x,b.x,t),mix(b.x,c.x,t),t),y:mix(mix(a.y,b.y,t),mix(b.y,c.y,t),t),z:mix(mix(a.z,b.z,t),mix(b.z,c.z,t),t)});
export class LineArt{
  constructor(w,type){
    const m=rods[type];this.type=type;
    this.root=group(w.dynamic);const a=this.root,b=group(a);
    this.handle=b;
    cyl(b,0,-.081,0,.026,.475,ink,8,.933);
    cyl(b,0,.041,0,.027,.172,'#cc8e51',8,.959);
    box(b,-.027,-.144,-.004,.071,.031,.072,metal);
    bake(b);
    this.spool=group(b,-.084,-.144,-.004);
    cyl(this.spool,0,0,0,.079,.069,brass,12,1,0,H);
    cyl(this.spool,-.04,0,0,.066,.021,metal,10,1,0,H);
    for(let i=0;i<4;i++)box(this.spool,-.052,.045*Math.cos(i*H),.045*Math.sin(i*H),.012,.017,.017,ink);
    bake(this.spool);
    this.reel=group(b,...crankPivot);
    rod(this.reel,[0,0,0],[-.048,knob[1],0],.014,brass);
    rod(this.reel,[-.043,knob[1],0],[-.14,knob[1],0],.023,ink);
    bake(this.reel);
    this.sticks=Array.from({length:8},(_,i)=>cyl(a,0,0,0,.02,1,i%3?m.color:ink,6,.837));
    this.twine=curve(a,21,'#fff1c9');
    this.float=group(a);
    cyl(this.float,0,.107,0,.037,.267,lit('#fff3d8'),9,.84);
    cyl(this.float,0,.271,0,.041,.123,lit('#ff4c34'),9,.697);
    blob(this.float,0,.057,0,.084,.094,.084,'#db4431');
    bake(this.float);
    this.waves=Array.from({length:3},()=>ring(a,0,0,0,1,.028,lit('#dafff5'),H,0,0,24));
    this.net=netModel(a,true);
    this.grip=cyl(a,0,0,0,.037,1,ink,8);
    this.staff=cyl(a,0,0,0,.025,1,metal,8);
    this.mouth=new T.Vector3();
    this.aim=group(a);
    ring(this.aim,0,0,0,.51,.027,lit('#ffdb77'),H);
    ring(this.aim,0,0,0,.147,.028,lit('#fff1b0'),H);
    bake(this.aim);
  }
  apply(s,t,preview,boat){
    const {handle,mid,tip,yaw,pitch}=rodState(s),root=this.root;
    this.handle.position.copy(handle);this.handle.rotation.set(pitch-H,-yaw,0,'YXZ');
    this.reel.rotation.x=s.crank;this.spool.rotation.x=s.spool;
    let p=handle;
    for(const [i,v] of this.sticks.entries()){
      const next=curved(handle,mid,tip,(i+1)/this.sticks.length);join(v,p,next,.023-.001929*i);p=next;
    }
    const q=s.lure,wet=isWet(s),land=s.phase==='land',show=!land||lifting(s),away=s.phase==='swim';
    const net=show&&(land||away||s.phase==='reach')?netRig(s):null;
    this.float.visible=!away&&!s.hooked&&!land&&s.phase!=='miss';this.float.position.copy(q);
    this.float.rotation.set((s.phase==='air'?.886:0)+(s.phase==='nibble'?.64:0),s.yaw,.063*Math.sin(t*5.21));
    const dip=.027+clamp(s.paid-range(tip,q),0,1.318)*.232;
    this.twine.line.visible=!away&&show&&s.phase!=='miss';
    this.twine.line.material.color.set(s.strain>.246||s.tension>.947?'#fa6040':s.slack>.215?'#8adef5':'#fff2c1');
    const side=Math.atan2(-s.velocity?.z,s.velocity?.x);
    const facing=away?swimYaw(s):land?-(net?.heading??s.yaw):Number.isFinite(side)?side:0;
    const angle=away?-.511*clamp((s.t-1.241)*3.461):land?.036*Math.sin(t*19):clamp(s.jump*.197,-.28,.39);
    const swim=away?s.t*17:land?t*13:s.tail||t*8,force=away?.272+.942*clamp((s.t-.371)*2.78):land?.455:1;
    if(s.fish&&this.fishId!==s.fish.id){
      if(this.fish)dispose(this.fish.root);
      this.fish=fishModel(root,s.fish);this.fishId=s.fish.id;
      this.fish.root.scale.setScalar(s.fish.length/100);
    }
    if(this.fish){
      const a=this.fish.root;a.visible=show&&!!s.showFish;
      a.position.copy(q);a.rotation.y=facing;a.rotation.z=angle;
      this.fish.swim(swim,force);
    }
    const end=(s.hooked||land)&&s.fish?this.fish.trunk.localToWorld(this.mouth.set(.496,0,0)):q;
    const route=(s.hooked||wet||land&&show)&&linePath(tip,end,boat);
    if(this.twine.line.visible)this.twine.set(t=>({x:mix(tip.x,end.x,t),y:mix(tip.y,end.y,t)-dip*Math.sin(t*Math.PI)*(1-clamp(s.tension)),z:mix(tip.z,end.z,t)}),route?.nodes);
    this.aim.visible=!!preview;
    if(preview)this.aim.position.set(preview.x,SEA+.053,preview.z);
    const wake=away?offset(s.spot,s.yaw,0,s.slipway):q;
    for(const [i,o] of this.waves.entries()){
      const phase=away?(s.t-wetAt-.183*i)*1.371:(t*.79+i/3)%1;
      o.visible=(wet||s.hooked||away&&i<2)&&phase>=0&&phase<.961;
      if(!o.visible)continue;
      const size=(away?.734:s.hooked?1.036:s.phase==='nibble'||s.phase==='bite'?1.235:.651)*(.139+phase);
      o.position.set(wake.x,SEA+.022+i*.004,wake.z);o.scale.set(size,size*.86,.46);
    }
    this.net.visible=this.staff.visible=this.grip.visible=!!net;
    if(net){
      const {center,heading,under,front,clip,size,pitch:tilt}=net;
      this.net.scale.x=size;
      this.net.position.copy(offset(center,heading,0,-1.234*Math.cos(tilt),-1.234*Math.sin(tilt)));
      this.net.rotation.set(tilt,-heading,0,'YXZ');
      join(this.staff,under,clip,.028);join(this.grip,under,front,.037);
    }
  }
  free(){dispose(this.root);}
}
