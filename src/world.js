import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { generateLayout, VENUES, STATIONS, randomFor, hashSeed } from './world-data.js';
import { TEXTURES } from './assets-manifest.js';
import { PERKS as SOURCE_PERKS } from './data.js';
import { FixtureLighting } from './fixture-lighting.js';

const UP=new THREE.Vector3(0,1,0),TMP=new THREE.Vector3();
const CLAMP=THREE.MathUtils.clamp;
const PERKS=SOURCE_PERKS.map(p=>[p.id,p.name.toUpperCase(),p.cost,Number.parseInt(p.color.slice(1),16)]);
const GUNS=[['Carbine','ROADMASTER',450],['Scattergun','ROOM SWEEPER',800],['SMG','SWITCHBOARD',1000],['Burst','TRIPLICATE',1200],['Marksman','LOOKOUT',1500],['Magnum','BELLRINGER',1000]];
const C={cream:0xc4baa0,white:0xdfdfce,coal:0x172127,steel:0x596a70,brass:0xa9804c,wood:0x4d3325,walnut:0x291e19,maroon:0x633338,teal:0x3f7775,green:0x44705b,glass:0x305463,blue:0x476b85};

function canvasTexture(w,h,paint){
  if(typeof document==='undefined'){const t=new THREE.DataTexture(new Uint8Array([160,160,150,255]),1,1);t.needsUpdate=true;return t;}
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');paint(c,w,h);
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function noise(c,w,h,rng,alpha=.05){for(let i=0;i<2200;i++){c.fillStyle=`rgba(${rng()>.5?'255,255,255':'0,0,0'},${alpha})`;c.fillRect(rng()*w,rng()*h,1+rng()*3,1+rng()*3);}}
function pattern(kind){return canvasTexture(512,512,(c,w,h)=>{
  const rng=randomFor(kind);c.fillStyle=kind==='carpet'?'#51272e':kind==='wallpaper'?'#c6b68c':kind==='tile'?'#b3b5a6':kind==='wood'?'#483124':kind==='forest'?'#37463a':'#555c5c';c.fillRect(0,0,w,h);
  if(kind==='carpet'){for(let y=0;y<h;y+=64)for(let x=0;x<w;x+=64){c.strokeStyle='#977749';c.lineWidth=2;c.beginPath();c.moveTo(x+32,y+7);c.lineTo(x+56,y+32);c.lineTo(x+32,y+57);c.lineTo(x+8,y+32);c.closePath();c.stroke();c.fillStyle='#7b4c44';c.fillRect(x+29,y+29,6,6);}}
  if(kind==='wallpaper'){for(let x=0;x<w;x+=32){c.fillStyle=x%64?'#baaa86':'#caba94';c.fillRect(x,0,2,h);}for(let y=0;y<h;y+=64)for(let x=0;x<w;x+=64){c.strokeStyle='rgba(102,87,55,.2)';c.beginPath();c.ellipse(x+32,y+32,12,20,0,0,Math.PI*2);c.stroke();}}
  if(kind==='tile'){c.strokeStyle='#747f78';c.lineWidth=3;for(let k=0;k<=512;k+=64){c.beginPath();c.moveTo(k,0);c.lineTo(k,512);c.moveTo(0,k);c.lineTo(512,k);c.stroke();}for(let y=0;y<h;y+=64)for(let x=0;x<w;x+=64){c.strokeStyle='rgba(255,255,255,.2)';c.strokeRect(x+3,y+3,57,57);}}
  if(kind==='wood'){for(let y=0;y<h;y+=64){c.strokeStyle='#211b17';c.lineWidth=3;c.strokeRect(0,y,w,64);for(let i=0;i<14;i++){c.strokeStyle=`rgba(160,120,75,${.04+rng()*.12})`;c.beginPath();c.moveTo(0,y+rng()*64);c.bezierCurveTo(120,y+rng()*64,360,y+rng()*64,512,y+rng()*64);c.stroke();}}}
  if(kind==='concrete'){for(let i=0;i<8;i++){c.strokeStyle='rgba(20,25,24,.12)';c.beginPath();c.moveTo(rng()*w,0);c.lineTo(rng()*w,h);c.stroke();}}
  if(kind==='forest'){for(let i=0;i<160;i++){c.fillStyle=['#5e6846','#26382d','#6c6550'][i%3];c.beginPath();c.ellipse(rng()*w,rng()*h,2+rng()*10,2+rng()*3,rng()*6,0,Math.PI*2);c.fill();}}
  noise(c,w,h,rng,kind==='carpet'?.08:.045);
});}
function labelTexture(title,sub='',accent='#cfae75',dark='#142124',width=512){return canvasTexture(width,128,(c,w,h)=>{
  c.fillStyle=dark;c.fillRect(0,0,w,h);c.fillStyle=accent;c.fillRect(0,h-12,w,12);c.strokeStyle='rgba(255,255,255,.14)';c.strokeRect(9,9,w-18,h-30);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e5e7d8';let font=32;while(font>12){c.font=`600 ${font}px Arial,sans-serif`;if(c.measureText(title).width<w-30)break;font-=2;}c.fillText(title,w/2,sub?47:59);
  if(sub){c.fillStyle=accent;c.font='16px Arial,sans-serif';c.fillText(sub,w/2,87);}
});}

/**
 * World API uses metres, y-up, and FEET positions. Camera/player eye = floor + 1.65.
 * rooms/doors/interactables are shared live state for HUD and director. Never delete an
 * interactable to mark it used: set complete/active, preserving stable match identifiers.
 * canMove checks geometry, closed gates and purchased accessibility; groundY includes ramps.
 */
export class World {
  constructor(scene,{venue='Inbetween',size=1,seed='LAST-VACANCY',deferBuild=false}={}){
    this.scene=scene;this.venue=VENUES[venue]?venue:'Inbetween';this.venueInfo=VENUES[this.venue];this.size=+size;this.seed=String(seed);this.layout=deferBuild?null:generateLayout(this.venue,size,seed);
    this.group=new THREE.Group();this.group.name=`Venue:${this.venue}`;scene.add(this.group);
    this.materials=new Map();this.textures=new Set();this.colliders=[];this._bins=new Map();this._geometries=new Set();this.rooms=[];this.doors=[];this.interactables=[];this.spawnPoints=[];this.animated=[];this._ramps=[];this._openedRevision=0;this.powered=false;this.shiftPhase=0;this.anchored=false;this._tick=0;this._disposed=false;
    if(deferBuild)return;
    this._makeMaterials();this._environment();
    for(const raw of this.layout.rooms){const group=new THREE.Group();group.position.set(raw.x,raw.y,raw.z);this.group.add(group);this.rooms.push({...raw,center:new THREE.Vector3(raw.x,raw.y,raw.z),group,solid:[],mountCount:0,visited:raw.opened});}
    for(const e of this.layout.edges)this._makeDoorData(e);
    for(const r of this.rooms)this._buildRoom(r);
    for(const d of this.doors)this._buildPassage(d);
    this._equipment();this._exterior();
    const rgb = new THREE.Color(this.venue==='Inbetween'?0xffd59b:this.venue==='TerminalZero'?0xd7ebdc:0xa9d9ec);
    this.legacyFixtures = this.rooms.map(room => ({
      position: room.center.clone().add(new THREE.Vector3(0, Math.min(room.height-.6,3.8), 0)),
      rgb, intensity: this.venue==='Inbetween'?40:32, reach:2800, decay:1.45
    }));
    this._installFixtureLighting(this.legacyFixtures);
    const r=this.rooms[this.layout.start];this.spawn=r.center.clone().add(new THREE.Vector3(0,0,3));this.spawnYaw=0;this.startingRoom=r.id;
    if(!this.canMove(this.spawn.x,this.spawn.z,this.spawn.y,.35))this.spawn.copy(r.center);
    this._refreshSpawns();this._refreshTransit();
    this.bounds=new THREE.Box3();for(const r of this.rooms){this.bounds.expandByPoint(r.center.clone().add(new THREE.Vector3(-r.w/2,0,-r.d/2)));this.bounds.expandByPoint(r.center.clone().add(new THREE.Vector3(r.w/2,r.height,r.d/2)));}
  }
  _mat(name,color,options={}){if(this.materials.has(name))return this.materials.get(name);const m=new THREE.MeshStandardMaterial({color,roughness:.79,metalness:.05,...options});this.materials.set(name,m);return m;}
  _makeMaterials(){
    for(const [k,v] of Object.entries(C))this._mat(k,v,{metalness:['steel','brass'].includes(k)?.62:.05});
    for(const k of ['carpet','wallpaper','tile','wood','forest','concrete']){const t=pattern(k);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(k==='wallpaper'?4:6,k==='wallpaper'?2:6);this.textures.add(t);this._mat(k+'Tex',0xffffff,{map:t,roughness:k==='tile'?.43:.92});}
    if(typeof document!=='undefined')for(const [material,art] of [['woodTex','MotelTimber'],['concreteTex','MotelAggregate'],['forestTex','ForestFloor']]){const t=new THREE.TextureLoader().load(TEXTURES[art]);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);t.anisotropy=4;this.textures.add(t);this.materials.get(material).map=t;}
    this._mat('light',0xffe4b4,{emissive:0xffd7a0,emissiveIntensity:2.0});this._mat('fluorescent',0xe1efd8,{emissive:0xdbf4e7,emissiveIntensity:2.4});
    this._mat('violet',0x9479cc,{emissive:0x896ac9,emissiveIntensity:1.0,metalness:.35});this._mat('terminal',0x53b99a,{emissive:0x2ea778,emissiveIntensity:1.1});
    this._mat('redLamp',0xad3f3b,{emissive:0xd94640,emissiveIntensity:1.6});this._mat('amberLamp',0xd2a752,{emissive:0xe9a93d,emissiveIntensity:1.3});
    this._mat('water',0x356a70,{roughness:.18,metalness:.42,transparent:true,opacity:.84});
    this._mat('window',0x628697,{roughness:.18,metalness:.65,transparent:true,opacity:.2,depthWrite:false});
  }
  _environment(){
    const v=this.venue;this.scene.background=new THREE.Color(this.venueInfo.sky);this.scene.fog=new THREE.FogExp2(this.venueInfo.fog,v==='Nature'?.009:.012);
    const ambient=new THREE.HemisphereLight(v==='Inbetween'?0xffe1bd:v==='Nature'?0xd5e3dd:0xc5e0eb,0x302c29,v==='Nature'?1.75:1.1);this.group.add(ambient);
    const sun=new THREE.DirectionalLight(v==='Inbetween'?0xffdbac:0xd6e9f4,v==='Nature'?1.6:.95);sun.position.set(40,80,20);this.group.add(sun);
  }
  _installFixtureLighting(sources){
    this.fixtureLighting = new FixtureLighting(sources,{softActors:!!this.mobileView});
    this.fixtureLighting.apply(this.group);
    this._lightNewObject = event => this.fixtureLighting.apply(event.child);
    this.scene.addEventListener('childadded',this._lightNewObject);
  }
  _builder(room,group=room?.group){
    const batch=new Map(),origin=room?.center??new THREE.Vector3(),self=this;
    const add=(geometry,material,position,rotation=null,scale=null)=>{
      const mat=typeof material==='string'?self.materials.get(material):material;
      const matrix=new THREE.Matrix4().compose(position,rotation??new THREE.Quaternion(),scale??new THREE.Vector3(1,1,1));geometry.applyMatrix4(matrix);
      if(!batch.has(mat))batch.set(mat,[]);batch.get(mat).push(geometry);
    };
    const box=(mat,x,y,z,w,h,d,rot=0,solid=false)=>{const q=new THREE.Quaternion().setFromAxisAngle(UP,rot);add(new THREE.BoxGeometry(w,h,d),mat,new THREE.Vector3(x,y,z),q);
      if(solid){const sx=Math.abs(Math.cos(rot))*w+Math.abs(Math.sin(rot))*d,sz=Math.abs(Math.sin(rot))*w+Math.abs(Math.cos(rot))*d;self._collider(origin.x+x,origin.y+y,origin.z+z,sx,h,sz,room?.id);}
    };
    const cylinder=(mat,x,y,z,radius,height,rTop=radius,segments=10)=>add(new THREE.CylinderGeometry(rTop,radius,height,segments),mat,new THREE.Vector3(x,y,z));
    const sphere=(mat,x,y,z,radius,sx=1,sy=1,sz=1)=>add(new THREE.SphereGeometry(radius,10,8),mat,new THREE.Vector3(x,y,z),null,new THREE.Vector3(sx,sy,sz));
    const pipe=(mat,a,b,radius=.04)=>{const aa=new THREE.Vector3(...a),bb=new THREE.Vector3(...b),delta=bb.clone().sub(aa);add(new THREE.CylinderGeometry(radius,radius,delta.length(),8),mat,aa.add(bb).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(UP,delta.normalize()));};
    const sign=(title,sub,x,y,z,w=2.7,h=.68,rot=0,accent='#cfae75')=>{const key=`sign:${title}:${sub}:${accent}`;let mat=self.materials.get(key);if(!mat){const t=labelTexture(title,sub,accent);self.textures.add(t);mat=new THREE.MeshBasicMaterial({map:t,toneMapped:false});self.materials.set(key,mat);}add(new THREE.PlaneGeometry(w,h),mat,new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(UP,rot));};
    const poster=(key,x,y,z,w,h,rot=0)=>{const mat=self._art(key);if(mat)add(new THREE.PlaneGeometry(w,h),mat,new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(UP,rot));};
    return {box,cylinder,sphere,pipe,sign,poster,add,finish(){for(const [mat,parts] of batch){const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());if(!g)continue;g.computeBoundingSphere();const mesh=new THREE.Mesh(g,mat);mesh.receiveShadow=false;mesh.castShadow=false;group.add(mesh);self._geometries.add(g);}batch.clear();}};
  }
  _art(key){const cache=`art:${key}`;if(this.materials.has(cache))return this.materials.get(cache);
    if(typeof document==='undefined')return this.materials.get('cream');
    const t=new THREE.TextureLoader().load(TEXTURES[key]);t.colorSpace=THREE.SRGBColorSpace;this.textures.add(t);
    const m=new THREE.MeshBasicMaterial({map:t,toneMapped:false});this.materials.set(cache,m);return m;
  }
  _collider(x,y,z,w,h,d,roomId=null){const collider={min:new THREE.Vector3(x-w/2,y-h/2,z-d/2),max:new THREE.Vector3(x+w/2,y+h/2,z+d/2),enabled:true,roomId};this.colliders.push(collider);if(roomId!=null)this.rooms[roomId].solid.push(collider);
    for(let ix=Math.floor(collider.min.x/8);ix<=Math.floor(collider.max.x/8);ix++)for(let iz=Math.floor(collider.min.z/8);iz<=Math.floor(collider.max.z/8);iz++){const key=`${ix},${iz}`;if(!this._bins.has(key))this._bins.set(key,[]);this._bins.get(key).push(collider);}return collider;}
  _makeDoorData(e){const a=this.rooms[e.a],b=this.rooms[e.b],axis=Math.abs(b.center.x-a.center.x)>.1?'x':'z',dir=Math.sign(b.center[axis]-a.center[axis]),A=a.center.clone(),B=b.center.clone();A[axis]+=dir*(axis==='x'?a.w:a.d)/2;B[axis]-=dir*(axis==='x'?b.w:b.d)/2;
    const pos=A.clone().lerp(B,.5),door={...e,axis,dir,A,B,pos,cost:Math.min(1750,500+Math.min(a.depth,b.depth)*250),opened:false,width:3.2,slide:0,path:[A.clone(),B.clone()]};this.doors.push(door);
    this._ramps.push({door,A,B,width:3.2,axis,length:Math.abs(B[axis]-A[axis]),roomId:a.id});
    const item={id:`door-${e.id}`,doorId:e.id,type:'door',roomId:e.a,a:e.a,b:e.b,pos:pos.clone(),label:`Open ${b.name}`,cost:door.cost,opened:false,door};this.interactables.push(item);door.interactable=item;
  }
  _buildRoom(r){
    const b=this._builder(r),v=this.venue,h=r.height,hx=r.w/2,hz=r.d/2,hotel=v==='Inbetween',tower=v==='Vertigo',rail=v==='TerminalZero',outdoor=['Nature','Mall'].includes(v)||(v==='Motel'&&[3,8,10,15,17,18].includes(r.design))||(v==='Ferry'&&[6,13,14,15].includes(r.design))||(tower&&r.design===18);
    const floor=hotel?'carpetTex':v==='Nature'?'forestTex':v==='Ferry'?'woodTex':tower?'concreteTex':'tileTex';b.box(floor,0,-.14,0,r.w,.28,r.d,0,true);r.outdoor=outdoor;
    if(!outdoor)b.box(hotel?'walnut':'coal',0,h+.08,0,r.w+.3,.16,r.d+.3,0,true);
    const linked=this.doors.filter(d=>d.a===r.id||d.b===r.id);
    for(let side=0;side<4;side++){
      const axis=side<2?'x':'z',sgn=side%2===0?-1:1,depth=axis==='x'?hx:hz,span=axis==='x'?hz:hx;
      const hole=linked.some(d=>d.axis===axis&&Math.sign(this.rooms[d.a===r.id?d.b:d.a].center[axis]-r.center[axis])===sgn);
      const pieces=hole?[[-span,-1.6],[1.6,span]]:[[-span,span]];
      for(const [l,rr] of pieces){const len=rr-l,mid=(rr+l)/2;if(len<=.02)continue;const x=axis==='x'?sgn*depth:mid,z=axis==='x'?mid:sgn*depth,ww=axis==='x'?.22:len,dd=axis==='x'?len:.22;
        if(v==='Nature'){
          // Boulder and timber boundaries are real collision, with legible openings into trails.
          b.box('wood',x,.48,z,ww+.1,.96,dd,0,true);for(let t=l+.8;t<rr;t+=2.3){const px=axis==='x'?sgn*depth:t,pz=axis==='x'?t:sgn*depth;b.cylinder('wood',px,.9,pz,.1,1.8);b.sphere('green',px,4.4,pz,1.9,1,1.8,1);b.cylinder('wood',px,2,pz,.2,4);}
        }else if(tower&&!hole||outdoor){
          b.box(tower?'steel':'cream',x,.48,z,ww,.96,dd,0,true);b.box('brass',x,1.0,z,ww+.04,.055,dd+.04);
          if(!outdoor){b.box('window',x,h/2,z,ww,h,dd);this._collider(r.center.x+x,r.center.y+h/2,r.center.z+z,ww,h,dd,r.id);b.box('steel',x,h-.1,z,ww,.2,dd);for(let t=l+.5;t<rr;t+=1.4){const px=axis==='x'?sgn*depth:t,pz=axis==='x'?t:sgn*depth;b.box('coal',px,h/2,pz,.07,h,.07);}}
        }else{
          b.box(hotel?'wallpaperTex':rail?'tileTex':v==='Ferry'?'cream':v==='Motel'?'wallpaperTex':'concreteTex',x,h/2,z,ww,h,dd,0,true);
          b.box(hotel?'woodTex':rail?['maroon','blue','green'][r.level%3]:'steel',x-.025*(axis==='x'?sgn:0),hotel?.55:1.2,z-.025*(axis==='z'?sgn:0),ww+.05,hotel?1.1:.2,dd+.05);
          b.box(hotel?'brass':'cream',x-.04*(axis==='x'?sgn:0),hotel?1.15:1.35,z-.04*(axis==='z'?sgn:0),ww+.08,.035,dd+.08);
          if(hotel)for(let t=l+.2;t<rr-.1;t+=.72){const px=axis==='x'?sgn*(depth-.04):t,pz=axis==='x'?t:sgn*(depth-.04);b.box('walnut',px,.54,pz,.03,.91,.03);}
        }
      }
      if(hole&&!outdoor){const ww=axis==='x'?.24:3.2,dd=axis==='x'?3.2:.24;b.box(hotel?'wallpaperTex':'steel',axis==='x'?sgn*depth:0,(h+2.8)/2,axis==='z'?sgn*depth:0,ww,h-2.8,dd,0,true);}
    }
    // Floor border gives spaces an architectural scale without obstructing circulation.
    if(hotel)for(const s of [-1,1]){b.box('brass',0,.008,s*(hz-.7),r.w-1.4,.012,.035);b.box('brass',s*(hx-.7),.008,0,.035,.012,r.d-1.4);}
    if(!outdoor){for(const s of [-1,1]){const x=s*hx*.5,z=-s*hz*.35;b.box('coal',x,h-.15,z,2.1,.14,.34);b.box(hotel?'light':'fluorescent',x,h-.235,z,1.95,.035,.21);}}
    if(hotel)this._hotel(r,b);else if(rail)this._rail(r,b);else if(tower)this._tower(r,b);else if(v==='Nature')this._nature(r,b);else if(v==='Ferry')this._ferry(r,b);else if(v==='Mall')this._mall(r,b);else this._motel(r,b);
    // Legible signs use the actual generated neighbors, never decorative false directions.
    for(const d of linked){const other=this.rooms[d.a===r.id?d.b:d.a],sgn=Math.sign(other.center[d.axis]-r.center[d.axis]),yaw=d.axis==='x'?-sgn*Math.PI/2:sgn<0?0:Math.PI;
      b.sign(other.address,'↗  CONNECTING ROUTE',d.axis==='x'?sgn*(hx-.17):0,3.05,d.axis==='z'?sgn*(hz-.17):0,3.0,.54,yaw,rail?['#d77e77','#79aecb','#76bba4'][r.level%3]:'#cfae75');}
    const tx=-hx*.43,tz=-hz+.15;b.sign(r.address.toUpperCase(),this.venueInfo.name.toUpperCase(),tx,2.35,tz,Math.min(4.7,r.w*.35),.75,0);
    if(hotel)b.poster('GuestPrint',hx-.14,2.25,hz*.48,1.9,1.0,-Math.PI/2);
    if(tower)b.poster('TowerPrint',-hx+.14,2.25,hz*.48,2.2,1.1,Math.PI/2);
    if(rail)b.poster('LinePrint',hx-.14,2.25,hz*.48,2.2,1.1,-Math.PI/2);
    b.finish();
  }
  _hotel(r,b){const hx=r.w/2,hz=r.d/2,k=r.design%19;
    const sofa=(x,z,rot=0)=>{b.box('walnut',x,.22,z,2.5,.44,.95,rot,true);b.box('maroon',x,.48,z,2.36,.22,.88,rot);b.box('maroon',x,.83,z+.33,2.4,.65,.21,rot);for(const s of [-1,1])b.box('walnut',x+s*1.18,.65,z,.16,.65,.94,rot);};
    const table=(x,z)=>{b.cylinder('walnut',x,.36,z,.09,.72);b.cylinder('wood',x,.76,z,.75,.09);b.cylinder('cream',x+.2,.85,z,.09,.12);};
    if([2,10,18].includes(k)||r.design===20){
      for(const sx of [-1,1])for(const sz of [-1,1]){const x=sx*hx*.55,z=sz*hz*.53;b.cylinder('cream',x,r.height/2,z,.19,r.height,.15);b.cylinder('brass',x,.12,z,.28,.24);b.cylinder('brass',x,r.height-.25,z,.29,.15);this._collider(r.center.x+x,r.center.y+r.height/2,r.center.z+z,.5,r.height,.5,r.id);}
      b.pipe('brass',[0,r.height,0],[0,r.height-1.4,0],.035);b.cylinder('brass',0,r.height-1.55,0,1.2,.07,1.2,24);
      for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*1.2,z=Math.sin(a)*1.2;b.pipe('brass',[0,r.height-1.65,0],[x,r.height-1.45,z],.025);b.sphere('light',x,r.height-1.35,z,.13,.7,1.8,.7);}
      if(k===10||k===18){for(let i=0;i<30;i++){const rr=randomFor(r.decorSeed+i),x=(rr()-.5)*r.w*.8,z=(rr()-.5)*r.d*.8;b.sphere('fluorescent',x,r.height-.15,z,.025);}for(const s of [-1,1])for(let j=0;j<3;j++)sofa(s*hx*.55,(j-1)*1.8);}
      else for(const s of [-1,1]){table(s*hx*.55,hz*.6);table(s*hx*.55,-hz*.6);}
    }else if(k===1||k===13){
      for(const sx of [-1,1]){const x=sx*hx*.52,z=-hz*.25;b.box('walnut',x,.23,z,2.6,.46,3.2,0,true);b.box('cream',x,.55,z,2.5,.28,3.1);b.box('maroon',x,.71,z+.5,2.5,.08,2.0);b.box('white',x,.78,z-1.0,1.9,.19,.55);b.box('wood',x,.9,z-1.5,2.6,1.5,.12);}
    }else if(k===6||k===11||k===17){
      for(const s of [-1,1]){const x=s*hx*.63,z=-hz*.15;b.box('walnut',x,1.3,z,1.2,2.6,r.d*.52,0,true);for(let row=0;row<4;row++)for(let j=0;j<9;j++){const zz=z-r.d*.23+j*r.d*.052;b.box(['maroon','brass','green','cream'][j%4],x-s*.62,.3+row*.6,zz,.07,.47,.23);}}
    }else if(k===7){for(const s of [-1,1])for(let i=0;i<3;i++){const x=s*hx*.58,z=-hz*.4+i*1.4;b.box('cream',x,.6,z,1.35,1.2,1.2,0,true);b.cylinder('coal',x,.7,z-.65,.35,.07);b.box('glass',x,.7,z-.63,.6,.6,.05);}}
    else if(k===9){for(const s of [-1,1]){const x=s*hx*.53;b.box('cream',x,.15,-hz*.1,r.w*.29,.3,r.d*.55,0,true);b.box('water',x,.32,-hz*.1,r.w*.27,.025,r.d*.52);}}
    else{sofa(-hx*.52,-hz*.42);sofa(hx*.52,hz*.42);table(-hx*.52,-hz*.12);table(hx*.52,hz*.12);}
    for(const s of [-1,1]){const x=s*hx*.73,z=hz*.66;b.cylinder('brass',x,1.1,z,.035,2.2);b.cylinder('cream',x,2.15,z,.4,.45,.23);b.cylinder('brass',x,.08,z,.3,.12);}
    // Reception desk and clock are distinctive landmarks on the spawn view.
    if(r.id===this.layout.start||k===0){b.box('wood',hx*.4,.55,-hz*.56,r.w*.29,1.1,1.25,0,true);b.box('brass',hx*.4,1.13,-hz*.56,r.w*.3,.09,1.3);b.cylinder('brass',hx*.45,1.28,-hz*.56,.15,.18);b.sign('LAST VACANCY','PLEASE RING FOR SERVICE',hx*.4,2.0,-hz+.18,r.w*.3,.65);}
  }
  _rail(r,b){const hx=r.w/2,hz=r.d/2,k=r.design%19,platform=[0,9,14,16,18].includes(k)||r.design===19,line=['maroon','blue','green'][r.level%3];
    if(platform){for(const s of [-1,1]){const z=s*hz*.78;b.box('coal',0,.015,z,r.w-.6,.04,1.8);for(const dz of [-.5,.5])b.box('steel',0,.12,z+dz,r.w-.65,.11,.08);for(let x=-hx+.5;x<hx-.3;x+=.64)b.box('wood',x,.05,z,.13,.08,1.45);const tileZ=s*hz*.59;b.box('brass',0,.025,tileZ,r.w-.4,.04,.32);for(let x=-hx+.5;x<hx-.3;x+=.35)b.box('walnut',x,.05,tileZ,.04,.02,.22);}
      for(const x of [-hx*.58,hx*.58]){b.box('steel',x,r.height-.22,0,.15,.35,r.d);for(const s of [-1,1]){b.box('cream',x,1.8,s*hz*.53,.35,3.6,.35,0,true);b.box(line,x,1.3,s*hz*.53,.37,.28,.37);}}
      for(const x of [-hx*.5,hx*.5]){b.box('steel',x,.24,0,2.3,.48,.65,0,true);b.box('teal',x,.53,0,2.35,.16,.75);b.box('teal',x,.86,.3,2.35,.66,.13);}
      b.sign(STATIONS[r.level%12].toUpperCase(),`${'RBG'[r.level%3]}-${String(1+Math.floor(r.level/3)).padStart(2,'0')}   次の駅 / NEXT STATION`,0,r.height-.8,-hz*.1,4.5,.95,0,['#cf706a','#74a9c9','#78bfa2'][r.level%3]);
      b.pipe('steel',[-1.8,r.height,-hz*.1],[-1.8,r.height-.3,-hz*.1],.025);b.pipe('steel',[1.8,r.height,-hz*.1],[1.8,r.height-.3,-hz*.1],.025);
    }else if([2,5,12].includes(k)){
      for(const s of [-1,1])for(let i=0;i<3;i++){const x=s*hx*.62,z=(i-1)*1.5;b.box('steel',x,1.0,z,1.15,2.0,1.3,0,true);for(let row=0;row<3;row++){b.box('cream',x-s*.6,.35+row*.63,z,.04,.57,1.16);b.box('coal',x-s*.64,.4+row*.63,z+.3,.03,.12,.09);}}
    }else if([3,6,11].includes(k)){
      for(const s of [-1,1]){const x=s*hx*.53;b.box('wood',x,.55,-hz*.2,1.25,1.1,r.d*.54,0,true);b.box('cream',x,1.15,-hz*.2,1.42,.1,r.d*.57);for(let j=0;j<3;j++){const z=-hz*.5+j*1.65;b.cylinder('cream',x,1.3,z,.2,.14);b.cylinder(line,x-s*1.15,.55,z,.31,.12);b.cylinder('steel',x-s*1.15,.25,z,.045,.5);}}
      b.sign(k===6?'らーめん':'KISSA COFFEE','営業終了 / CLOSED',-hx*.5,2.65,-hz+.16,r.w*.35,.8);
    }else{for(const s of [-1,1]){const x=s*hx*.58,z=-hz*.2;b.box('coal',x,.7,z,2.25,1.4,1.2,0,true);b.box('steel',x,1.45,z,2.4,.12,1.3);for(const side of [-1,1])b.box('terminal',x+side*.55,1.8,z+.1,.75,.48,.08);}}
    // Departure board and readable local service signage.
    b.sign('運転見合わせ  /  SERVICE SUSPENDED',`${STATIONS[r.level%12].toUpperCase()} LINE • LAST DEPARTURE 00:00`,hx*.41,2.5,-hz+.16,r.w*.34,.85,0,'#d7ae63');
    for(const s of [-1,1]){const x=s*(hx-1.0),z=hz*.68;b.box('cream',x,1.0,z,.85,2.0,.65,0,true);b.box(line,x,1.0,z-.34,.75,1.8,.02);b.box('glass',x,1.2,z-.36,.6,1.0,.04);for(let n=0;n<6;n++)b.cylinder(n%2?'amberLamp':'terminal',x-.2+(n%3)*.2,1.0+Math.floor(n/3)*.3,z-.4,.055,.05);}
  }
  _tower(r,b){const hx=r.w/2,hz=r.d/2,k=r.design%19;
    if(k===18){b.box('white',0,.01,0,2.5,.02,.24);for(const s of [-1,1])b.box('white',s*1.1,.01,0,.24,.02,2.4);for(const s of [-1,1]){b.box('steel',s*hx*.58,.75,-hz*.42,2.7,1.5,1.8,0,true);b.cylinder('coal',s*hx*.58,1.54,-hz*.42,.65,.06);}return;}
    if([1,2,13].includes(k)){
      for(const sx of [-1,1])for(const sz of [-1,1]){const x=sx*hx*.53,z=sz*hz*.44;b.box('walnut',x,.39,z,2.8,.78,1.35,0,true);b.box('cream',x,.84,z,2.9,.12,1.45);for(const side of [-1,1]){b.box('coal',x+side*.7,1.22,z,.95,.62,.08);b.box('terminal',x+side*.7,1.22,z-.05,.82,.49,.015);b.box('coal',x+side*.7,.93,z-.35,.65,.035,.23);b.box('blue',x+side*.7,.5,z-.9,.6,.12,.6);}}
    }else if([3,6,14].includes(k)){
      for(const s of [-1,1]){const x=s*hx*.58;b.box('coal',x,1.4,0,1.15,2.8,r.d*.62,0,true);for(let row=0;row<5;row++)for(let z=-hz*.25;z<hz*.3;z+=.7){b.box('steel',x-s*.59,.3+row*.48,z,.04,.38,.6);b.box('terminal',x-s*.62,.33+row*.48,z-.17,.025,.035,.05);}}
    }else if(k===7||k===16){for(const s of [-1,1]){const x=s*hx*.52;b.box('wood',x,.26,-hz*.15,2.8,.52,3.6,0,true);b.box('cream',x,.63,-hz*.15,2.7,.25,3.5);b.box('blue',x,.78,.3,2.7,.1,2.3);}}
    else if([4,10,9].includes(k)){for(const s of [-1,1]){const x=s*hx*.51,z=-hz*.22;b.box('steel',x,.85,z,2.5,1.7,2.8,0,true);for(const zz of [-.7,.7]){b.cylinder('coal',x,1.74,z+zz,.66,.08);for(let a=0;a<4;a++)b.box('steel',x,1.8,z+zz,1.2,.04,.1,a*Math.PI/4);}b.pipe('brass',[x+.5,1.8,z],[x+.5,3.5,z],.12);}}
    else if(k===12){for(const s of [-1,1]){b.box('cream',s*hx*.53,.16,0,3.2,.32,r.d*.6,0,true);b.box('water',s*hx*.53,.34,0,3,.025,r.d*.57);}}
    else{for(const s of [-1,1]){const x=s*hx*.5,z=-hz*.4;b.box('steel',x,.25,z,2.6,.5,.9,0,true);b.box('blue',x,.55,z,2.6,.17,.9);b.box('blue',x,.9,z+.38,2.6,.7,.14);b.cylinder('steel',x,.37,z+1.5,.05,.74);b.cylinder('cream',x,.77,z+1.5,.65,.08);}}
    for(const s of [-1,1]){const x=s*hx*.73,z=hz*.67;b.box('coal',x,.4,z,.75,.8,.75,0,true);b.cylinder('wood',x,1.0,z,.05,1.3);for(let j=0;j<5;j++)b.sphere('green',x+Math.sin(j*2)*.25,1.8+Math.cos(j)*.25,z+Math.cos(j*2)*.25,.43,.9,1.6,.7);}
  }
  _nature(r,b){const rng=randomFor(r.decorSeed),hx=r.w/2,hz=r.d/2;
    for(let i=0;i<18;i++){const x=(rng()-.5)*r.w*.83,z=(rng()-.5)*r.d*.83;if(Math.abs(x)<2.2||Math.abs(z)<2.2)continue;const tall=5+rng()*5;b.cylinder('wood',x,tall*.3,z,.18,tall*.6,.11);for(let tier=0;tier<3;tier++)b.cylinder(tier%2?'green':'teal',x,tall*.45+tier*1.2,z,1.8-tier*.35,3,0,7);this._collider(r.center.x+x,r.center.y+1.5,r.center.z+z,.45,3,.45,r.id);}
    for(const s of [-1,1]){b.sphere('concreteTex',s*hx*.55,.6,-hz*.35,1.5,1.6,.7,1.1);this._collider(r.center.x+s*hx*.55,r.center.y+.6,r.center.z-hz*.35,4,1.2,2.7,r.id);}
    // One clear timber supply shelter faces the crosscut trail.
    b.box('wood',hx*.5,.08,hz*.46,4.6,.16,3.6);for(const sx of [-1,1])for(const sz of [-1,1])b.box('wood',hx*.5+sx*2.1,1.6,hz*.46+sz*1.6,.16,3.2,.16);b.box('green',hx*.5,3.25,hz*.46,4.9,.2,4.0);b.sign('TIMBERLINE RESERVE','STAY ON THE MARKED TRAIL',hx*.5,2.7,hz*.46-1.7,3.8,.65);
  }
  _ferry(r,b){const hx=r.w/2,hz=r.d/2;
    for(const s of [-1,1]){const x=s*hx*.52,z=-hz*.34;b.box('steel',x,.27,z,3.1,.55,.85,0,true);b.box('teal',x,.59,z,3.1,.12,.87);b.box('teal',x,.9,z+.35,3.1,.62,.13);b.cylinder('brass',x,1.2,hz*.5,.23,2.4);b.cylinder('cream',x,2.0,hz*.5,.35,.35);}
    if([2,7,8,18].includes(r.design%19)){for(const s of [-1,1]){const x=s*hx*.5;b.box('steel',x,.7,hz*.3,2.0,1.4,2.2,0,true);b.box('coal',x,1.5,hz*.3,2.2,.25,2.4);b.cylinder('brass',x,1.7,hz*.3,.5,.1);}}
    b.sign('BLACKWATER FERRY','ORISON ISLAND • ALL SAILINGS SUSPENDED',0,2.7,-hz+.18,5,.9,0,'#86bdbe');
  }
  _mall(r,b){const hx=r.w/2,hz=r.d/2;
    for(const s of [-1,1]){const x=s*hx*.55,z=-hz*.25;b.box('cream',x,.52,z,3.5,1.04,1.8,0,true);b.box('brass',x,1.1,z,3.6,.12,1.9);for(let i=0;i<5;i++){const xx=x-1.3+i*.65;b.sphere(['maroon','green','brass'][i%3],xx,1.35,z,.23);b.box('walnut',xx,1.27,z+.4,.45,.22,.4);}b.box('cream',x,2.7,z,3.7,.25,2.2);for(const sx of [-1,1])b.box('brass',x+sx*1.6,1.85,z+.8,.06,1.7,.06);}
    for(const s of [-1,1]){const x=s*hx*.55,z=hz*.6;b.cylinder('cream',x,.45,z,.65,.9);b.cylinder('wood',x,1.85,z,.13,2.8);for(let i=0;i<6;i++){const a=i*Math.PI/3;b.pipe('green',[x,3.15,z],[x+Math.cos(a)*1.5,2.7,z+Math.sin(a)*1.5],.1);}}
    b.sign('PALM COURT','GALLERIA • OPEN LATE',0,3,-hz+.16,4.7,.8,0,'#e2aea1');
  }
  _motel(r,b){const hx=r.w/2,hz=r.d/2,k=r.design%19;
    if(k===1||k===18){for(const s of [-1,1]){b.box('wood',s*hx*.55,.26,-hz*.2,2.8,.52,3.2,0,true);b.box('cream',s*hx*.55,.62,-hz*.2,2.7,.25,3.1);b.box('teal',s*hx*.55,.77,.3,2.7,.08,1.9);}}
    else if(k===3){for(const s of [-1,1]){b.box('cream',s*hx*.5,.16,0,3.5,.32,r.d*.5,0,true);b.box('water',s*hx*.5,.34,0,3.2,.025,r.d*.47);}}
    else{for(const s of [-1,1]){const x=s*hx*.52,z=-hz*.4;b.box('wood',x,.42,z,3.0,.84,1.35,0,true);b.box('cream',x,.89,z,3.1,.1,1.45);for(const ss of [-1,1]){b.box('teal',x+ss*.95,.5,z+1.0,.7,.12,.8);b.box('teal',x+ss*.95,.9,z+1.3,.7,.7,.14);}}}
    b.sign('SUNDOWN MOTOR LODGE','VACANCY • PLEASE CHECK IN',0,2.7,-hz+.14,4.7,.85,0,'#e1aa71');
    b.poster('Owl',-hx+.15,2.2,hz*.45,1.5,1.2,Math.PI/2);
  }
  _buildPassage(d){
    const group=new THREE.Group();this.group.add(group);d.group=group;const b=this._builder(null,group),delta=d.B.clone().sub(d.A),len=delta.length(),mid=d.pos.clone(),quat=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),delta.clone().normalize());
    const geom=new THREE.BoxGeometry(len+.04,.2,3.2);b.add(geom,this.venue==='Inbetween'?'woodTex':'concreteTex',mid.clone().add(new THREE.Vector3(0,-.1,0)),quat);
    const horizontal=delta.clone();horizontal.y=0;horizontal.normalize();const side=new THREE.Vector3(-horizontal.z,0,horizontal.x);
    for(const s of [-1,1]){
      const A=d.A.clone().addScaledVector(side,s*1.6),B=d.B.clone().addScaledVector(side,s*1.6);
      b.pipe(this.venue==='Inbetween'?'brass':'steel',A.clone().add(new THREE.Vector3(0,1.05,0)).toArray(),B.clone().add(new THREE.Vector3(0,1.05,0)).toArray(),.045);
      const n=Math.max(1,Math.ceil(len/1.5));for(let i=0;i<=n;i++){const p=A.clone().lerp(B,i/n);b.box('steel',p.x,p.y+.5,p.z,.07,1.0,.07);}
      if(['Inbetween','TerminalZero','Motel'].includes(this.venue)&&Math.abs(delta.y)<1){b.add(new THREE.BoxGeometry(len+.05,3.2,.14),'wallpaperTex',mid.clone().addScaledVector(side,s*1.7).add(new THREE.Vector3(0,1.6,0)),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),horizontal));}
    }
    if(Math.abs(delta.y)>.12){const n=Math.ceil(Math.abs(delta.y)/.15);for(let j=0;j<n;j++){const p=d.A.clone().lerp(d.B,(j+.5)/n);b.add(new THREE.BoxGeometry(.035,.02,2.9),'cream',p.clone().add(new THREE.Vector3(0,.02,0)),quat);}}
    b.finish();
    const doorGroup=new THREE.Group();doorGroup.position.copy(mid);doorGroup.rotation.y=d.axis==='x'?Math.PI/2:0;group.add(doorGroup);d.mesh=doorGroup;
    const panelMat=this._mat('door-panel',0x303d40,{roughness:.55,metalness:.55});const panel=new THREE.Mesh(new THREE.BoxGeometry(3.12,2.8,.18),panelMat);panel.position.y=1.4;doorGroup.add(panel);this._geometries.add(panel.geometry);
    for(const s of [-1,1]){const edge=new THREE.Mesh(new THREE.BoxGeometry(.055,2.65,.22),this.materials.get('amberLamp'));edge.position.set(s*1.4,1.42,0);doorGroup.add(edge);this._geometries.add(edge.geometry);}
    const localBuilder=this._builder(null,doorGroup);localBuilder.sign('RESTRICTED',`${d.cost} POINTS  •  E / INTERACT`,0,1.68,.105,2.4,.64,0,'#dfb567');localBuilder.sign('RESTRICTED',`${d.cost} POINTS  •  E / INTERACT`,0,1.68,-.105,2.4,.64,Math.PI,'#dfb567');
    for(const s of [-1,1])localBuilder.box('brass',0,.67,s*.11,2.9,.06,.025);localBuilder.finish();
    d.collider=this._collider(mid.x,mid.y+1.4,mid.z,d.axis==='x'?.28:3.2,2.8,d.axis==='z'?.28:3.2,null);
  }
  _mount(r){
    const n=r.mountCount++,side=Math.floor(n/2)%4,sign=n%2?1:-1;let x=0,z=0,yaw=0;
    if(side===0){x=sign*r.w*.29;z=-r.d/2+.5;yaw=0;}else if(side===1){x=r.w/2-.5;z=sign*r.d*.29;yaw=-Math.PI/2;}else if(side===2){x=sign*r.w*.29;z=r.d/2-.5;yaw=Math.PI;}else{x=-r.w/2+.5;z=sign*r.d*.29;yaw=Math.PI/2;}
    const front=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));return {x,z,yaw,front};
  }
  _station(r,type,label,cost,extra={}){
    const mount=this._mount(r),g=new THREE.Group();g.position.set(mount.x,mount.y||0,mount.z);g.rotation.y=mount.yaw;r.group.add(g);const b=this._builder(null,g),pos=r.center.clone().add(new THREE.Vector3(mount.x,mount.y||0,mount.z)).addScaledVector(mount.front,1.1);
    const item={id:`${type}-${r.id}-${r.mountCount}`,type,roomId:r.id,label,cost,pos,model:g,complete:false,active:false,...extra};this.interactables.push(item);
    const color=type==='perk'?extra.color:type==='pack'?0x9975cc:type==='power'?0xd9b75d:type==='weapon'?0x83ab92:type==='quest'?0x69b4c2:type==='curse'?0xb366a3:0xc2ad75;
    const accent=this._mat(`station-${type}-${extra.perkId??''}`,color,{metalness:.38,roughness:.48,emissive:color,emissiveIntensity:.14});item.accent=accent;
    if(type==='transit'){
      const mirror=this.venue==='Inbetween',rail=this.venue==='TerminalZero';b.box('coal',0,1.45,0,rail?3.7:2.3,2.9,.2);for(const s of [-1,1])b.box(mirror?'brass':'steel',s*(rail?1.82:1.09),1.45,.08,.15,2.95,.26);
      b.box(mirror?'violet':'window',0,1.4,.13,rail?3.4:1.98,2.65,.04);b.box(mirror?'brass':'steel',0,2.92,.09,rail?3.85:2.4,.16,.26);b.box('coal',0,3.15,0,rail?3.7:2.4,.45,.14);
      b.sign(mirror?'LOOKING GLASS':rail?'RAPID SERVICE':'PASSENGER LIFT',mirror?'THE HOTEL REMEMBERS':rail?'各駅停車 / BOARDING':'OPEN A SECOND FLOOR',0,3.15,.09,rail?3.45:2.2,.4,0,mirror?'#b39bcf':'#83c0b4');
      if(!mirror)for(const s of [-1,1]){b.box('steel',s*.54,1.35,.18,.97,2.65,.06);b.box('glass',s*.54,1.75,.23,.71,.65,.02);b.box('terminal',s*.54,2.75,.23,.9,.04,.02);}
      if(rail)for(const s of [-1,1]){b.box('cream',s*1.46,1.4,.17,.65,2.65,.08);b.box('glass',s*1.46,1.65,.23,.52,.8,.02);b.box('green',s*1.46,.85,.23,.65,.18,.02);}
    }else if(type==='weapon'){
      b.box('coal',0,1.35,0,2.2,1.4,.16);b.box(accent,0,1.35,.1,2.05,1.25,.04);b.box('coal',-.05,1.5,.18,1.4,.12,.1);b.box('wood',-.8,1.44,.18,.5,.25,.14);b.box('steel',.7,1.5,.19,.65,.055,.07);b.box('coal',-.15,1.25,.18,.13,.4,.1);b.box('coal',.15,1.32,.18,.2,.3,.12);b.sign(label,`${cost} POINTS`,0,.48,.12,2.15,.48,0,'#a7c5ac');
    }else if(type==='box'){
      b.box('wood',0,.55,0,2.8,1.1,1.25);b.box('brass',0,1.13,0,2.9,.1,1.35);for(const s of [-1,1])b.box('brass',s*1.0,.55,.65,.1,1.05,.04);b.box('violet',0,1.2,0,2.55,.04,1.05);b.sign('?   ?   ?','MYSTERY BOX • 950',0,.66,.65,2.4,.68,0,'#c7a8e8');
    }else if(type==='pack'){
      b.box('steel',0,.45,0,2.1,.9,1.0);for(const s of [-1,1]){b.cylinder('steel',s*.9,1.5,0,.19,2.1);for(let j=0;j<7;j++)b.cylinder('violet',s*.9,.7+j*.26,0,.26,.08);}b.box('violet',0,2.6,0,2.3,.25,.95);b.box('glass',0,1.45,0,1.5,1.4,.6);b.sign('PACK-A-PUNCH','WEAPON EVOLUTION',0,2.6,.5,2.2,.45,0,'#cfb4ed');
    }else if(type==='perk'){
      b.box('coal',0,.14,0,1.05,.28,.83);b.box(accent,0,1.2,0,1.1,2.15,.77);b.box('cream',0,2.33,0,1.17,.18,.85);b.box('glass',0,1.37,.4,.71,.93,.03);for(let j=0;j<3;j++)b.box('cream',0,1.08+j*.25,.42,.59,.055,.04);b.cylinder('brass',.32,.61,.44,.055,.09);b.box('coal',0,.37,.41,.5,.24,.03);b.sign(label,`${cost} POINTS`,0,2.02,.405,1.0,.48,0,`#${color.toString(16).padStart(6,'0')}`);
    }else if(type==='curse'){
      b.box('walnut',0,.4,0,1.6,.8,1.1);b.box('brass',0,.83,0,1.75,.1,1.25);b.sphere('violet',0,1.35,0,.38);b.sign('SACRIFICIAL OFFER','POWER ALWAYS HAS A PRICE',0,2.0,.1,2.1,.6,0,'#c695c9');
    }else{
      b.box('steel',0,1.1,0,1.2,1.5,.4);b.box(accent,0,1.1,.24,1.06,1.3,.08);b.box('coal',0,1.3,.3,.79,.57,.04);b.box(type==='power'?'amberLamp':'terminal',0,1.3,.34,.68,.45,.02);for(const s of [-1,1])b.cylinder(s<0?'redLamp':'terminal',s*.28,.75,.31,.075,.07);b.sign(label,type==='quest'?`OBJECTIVE ${extra.questIndex+1} / 3`:type==='power'?'MAIN BREAKER':`${cost||'FREE'} ${cost?'POINTS':''}`,0,2.15,.07,2.1,.6,0);
      if(type==='power'){b.box('coal',.15,1.24,.41,.12,.68,.09);b.box('brass',.15,1.52,.5,.4,.1,.2);}
    }
    b.finish();
    // Mounts sit against walls; collision ends before the approach point.
    const ww=['box','pack','transit'].includes(type)?2.2:1.15,dd=['box','pack'].includes(type)?1.1:.45;
    const axis=Math.abs(mount.front.x)>.5;this._collider(r.center.x+mount.x,r.center.y+1.1,r.center.z+mount.z,axis?dd:ww,2.2,axis?ww:dd,r.id);
    // Furniture programs differ: choose a genuinely clear approach, not a point inside a
    // diner counter or behind a server rack. This does not change the mounted fixture.
    if(this._blocked(item.pos.x,item.pos.z,item.pos.y,.36,true)){
      const base=r.center.clone().add(new THREE.Vector3(mount.x,0,mount.z)),side=new THREE.Vector3(mount.front.z,0,-mount.front.x);let found=false;
      for(const lateral of [0,.65,-.65,1.1,-1.1]){for(const forward of [.8,1.1,1.5,1.9,2.3]){const p=base.clone().addScaledVector(mount.front,forward).addScaledVector(side,lateral);if(Math.abs(p.x-r.center.x)>r.w/2-.5||Math.abs(p.z-r.center.z)>r.d/2-.5||this._blocked(p.x,p.z,p.y,.36,true))continue;item.pos.copy(p);found=true;break;}if(found)break;}
    }
    return item;
  }
  _equipment(){
    const order=this.layout.order,r=i=>this.rooms[order[Math.min(i,order.length-1)]],start=r(0);
    this._station(start,'weapon',GUNS[0][1],GUNS[0][2],{weaponId:'Carbine'});
    this._station(r(1),'power','RESTORE POWER',0);
    this._station(r(2),'box','MYSTERY BOX',950);
    this._station(r(4),'pack','PACK-A-PUNCH',5000);
    PERKS.forEach(([perkId,label,cost,color],i)=>this._station(r([2,3,0,5][i]),'perk',label,cost,{perkId,color}));
    for(let i=3;i<order.length;i+=3){const gun=GUNS[1+(i/3-1)%5];this._station(r(i),'weapon',gun[1],gun[2],{weaponId:gun[0]});}
    [0,Math.min(3,order.length-1),order.length-1].forEach((rank,i)=>this._station(r(rank),'quest',this.venueInfo.quest[i],0,{questIndex:i}));
    this._station(r(Math.min(5,order.length-1)),'curse','CURSED UPGRADE',1500);
    for(let i=2;i<order.length;i+=5)this._station(r(i),'trap',this.venue==='TerminalZero'?'CALL THROUGH EXPRESS':this.venue==='Vertigo'?'PURGE VENTILATION':this.venue==='Inbetween'?'SPATIAL RUPTURE':this.venue==='Ferry'?'DECK WASHDOWN':'TESLA CONTROL',500,{trapKind:this.venue==='TerminalZero'?'train':this.venue==='Vertigo'?'vent':this.venue==='Inbetween'?'rift':'electric',cooldown:0});
    if(this.venue==='Inbetween'){for(let i=0;i<order.length;i+=3)this._station(r(i),'transit','LOOKING GLASS',0,{requiresPower:false});this._station(r(3),'anchor','BRASS REALITY ANCHOR',500);}
    else if(['Vertigo','TerminalZero'].includes(this.venue)){const served=new Set();for(const id of order){const room=this.rooms[id];if(!served.has(room.level)){served.add(room.level);this._station(room,'transit',this.venue==='Vertigo'?'PASSENGER LIFT':'RAPID SERVICE',0,{requiresPower:true});}}}
  }
  _exterior(){
    if(this.venue==='Vertigo'){
      const b=this._builder(null,this.group),rng=randomFor(`${this.seed}:skyline`);
      const texture=canvasTexture(128,256,(c,w,h)=>{c.fillStyle='#111d2a';c.fillRect(0,0,w,h);const rand=randomFor('city-windows');for(let row=0;row<20;row++)for(let col=0;col<8;col++){c.fillStyle=rand()>.5?(rand()>.7?'#c5a777':'#526e86'):'#18283a';c.fillRect(3+col*16,3+row*12,5,6);}});this.textures.add(texture);
      const facade=this._mat('cityFacade',0x83919e,{map:texture,emissiveMap:texture,emissive:0x9ca9b7,emissiveIntensity:.7,roughness:.9});
      for(let i=0;i<90;i++){const a=rng()*Math.PI*2,dist=100+rng()*230,x=25+Math.cos(a)*dist,z=Math.sin(a)*dist,h=12+rng()*95,w=6+rng()*15,d=7+rng()*16;
        b.box(facade,x,h/2-45,z,w,h,d);b.box('coal',x,h-44.9,z,w+.2,.2,d+.2);}
      b.finish();
    }else if(this.venue==='Nature'){
      const b=this._builder(null,this.group),rng=randomFor(this.seed+'mountains');
      for(let i=0;i<18;i++){const a=i/18*Math.PI*2,dist=260+rng()*200;b.add(new THREE.ConeGeometry(60+rng()*60,80+rng()*100,6),i%2?'coal':'steel',new THREE.Vector3(Math.cos(a)*dist,5,Math.sin(a)*dist));}b.finish();
    }else if(['Motel','Ferry','Mall'].includes(this.venue)){
      const b=this._builder(null,this.group);b.sphere('light',-80,85,-150,5);
      if(this.venue==='Ferry'){const ocean=new THREE.Mesh(new THREE.PlaneGeometry(2400,2400),this.materials.get('water'));ocean.rotation.x=-Math.PI/2;ocean.position.y=-2;this.group.add(ocean);this._geometries.add(ocean.geometry);}
    }
  }
  _surfaceAt(x,z,nearY=0,openOnly=true){let best=null,score=Infinity;
    for(const r of this.rooms){if(openOnly&&!r.opened)continue;if(Math.abs(x-r.center.x)<=r.w/2+.025&&Math.abs(z-r.center.z)<=r.d/2+.025){const delta=Math.abs(nearY-r.center.y);if(delta<score&&delta<3.5){score=delta;best={height:r.center.y,room:r};}}}
    for(const p of this._ramps){if(openOnly&&!this.rooms[p.door.a].opened&&!this.rooms[p.door.b].opened)continue;const axis=p.axis,along=axis==='x'?x:z,cross=axis==='x'?z:x,pa=p.A[axis],pb=p.B[axis],other=axis==='x'?p.A.z:p.A.x;if(along<Math.min(pa,pb)-.03||along>Math.max(pa,pb)+.03||Math.abs(cross-other)>p.width/2+.03)continue;const t=CLAMP((along-pa)/(pb-pa),0,1),height=THREE.MathUtils.lerp(p.A.y,p.B.y,t),delta=Math.abs(height-nearY);if(delta<score&&delta<3.5){score=delta;best={height,room:this.rooms[t<.5?p.door.a:p.door.b],passage:p};}}
    return best;
  }
  groundY(x,z,nearY=0){return this._surfaceAt(x,z,nearY,false)?.height??nearY;}
  roomAt(pos){const exact=this._surfaceAt(pos.x,pos.z,pos.y??0,false);if(exact)return exact.room;let best=this.rooms[0],d=Infinity;for(const r of this.rooms){const s=r.center.distanceToSquared(pos);if(s<d){d=s;best=r;}}return best;}
  _blocked(x,z,y,radius=.3,ignoreDoors=false){const seen=new Set();for(let ix=Math.floor((x-radius)/8);ix<=Math.floor((x+radius)/8);ix++)for(let iz=Math.floor((z-radius)/8);iz<=Math.floor((z+radius)/8);iz++)for(const c of this._bins.get(`${ix},${iz}`)??[]){if(seen.has(c)||!c.enabled||ignoreDoors&&c.roomId==null)continue;seen.add(c);if(y+.1>=c.max.y||y+1.6<=c.min.y)continue;const nx=CLAMP(x,c.min.x,c.max.x),nz=CLAMP(z,c.min.z,c.max.z);if((x-nx)**2+(z-nz)**2<radius*radius)return true;}return false;}
  canMove(x,z,y,radius=.3){const floor=this._surfaceAt(x,z,y,true);if(!floor)return false;if(Math.abs(floor.height-y)>2.2)return false;for(const [dx,dz] of [[radius,0],[-radius,0],[0,radius],[0,-radius]]){const edge=this._surfaceAt(x+dx,z+dz,floor.height,true);if(!edge||Math.abs(edge.height-floor.height)>.5)return false;}return !this._blocked(x,z,floor.height,radius);}
  raycastDistance(origin,dir,maxDist=Infinity,ignore,hitNormal){let nearest=maxDist;for(const c of this.colliders){if(!c.enabled)continue;let lo=0,hi=nearest,face=null;for(const a of ['x','y','z']){if(Math.abs(dir[a])<1e-8){if(origin[a]<c.min[a]||origin[a]>c.max[a]){hi=-1;break;}}else{let t0=(c.min[a]-origin[a])/dir[a],t1=(c.max[a]-origin[a])/dir[a];if(t0>t1)[t0,t1]=[t1,t0];if(t0>lo){lo=t0;face=a;}hi=Math.min(hi,t1);if(hi<lo)break;}}if(hi>=lo&&lo>=0&&lo<nearest){nearest=lo;if(hitNormal&&face){hitNormal.set(0,0,0);hitNormal[face]=-Math.sign(dir[face]);}}}return nearest;}
  unlock(id){const d=this.doors.find(e=>e.id===id||`door-${e.id}`===id);if(!d||d.opened||!this.rooms[d.a].opened&&!this.rooms[d.b].opened)return false;d.opened=true;d.interactable.opened=true;d.collider.enabled=false;this.rooms[d.a].opened=this.rooms[d.b].opened=true;this._openedRevision++;this._refreshSpawns();this._refreshTransit();return true;}
  nearestInteraction(pos,maxDistance=3.2){let best=null,dist=maxDistance;for(const i of this.interactables){if(i.type==='door'){if(i.opened||!this.rooms[i.a].opened&&!this.rooms[i.b].opened)continue;}else if(!this.rooms[i.roomId].opened)continue;const floorY=this.groundY(pos.x,pos.z,pos.y),dy=Math.abs(i.pos.y-(pos.y>floorY+.8?pos.y-1.65:pos.y));if(dy>2)continue;const d=Math.hypot(i.pos.x-pos.x,i.pos.z-pos.z);if(d<dist){const from=new THREE.Vector3(pos.x,floorY+1.3,pos.z),to=i.pos.clone().add(new THREE.Vector3(0,1.3,0)),ray=to.sub(from),distance=ray.length();if(distance>.3&&this.raycastDistance(from,ray.normalize(),distance)<distance-.3)continue;dist=d;best=i;}}
    if(best?.type==='door'){const here=this.roomAt(pos),other=best.a===here.id?best.b:best.a;best.label=`Open ${this.rooms[other].name}`;}return best;}
  _refreshSpawns(){this.spawnPoints.length=0;for(const r of this.rooms)if(r.opened){for(const s of [-1,1])for(const t of [-1,1]){const p=r.center.clone().add(new THREE.Vector3(s*r.w*.37,0,t*r.d*.37));if(this.canMove(p.x,p.z,p.y,.38))this.spawnPoints.push(p);}for(const s of [-1,1]){const p=r.center.clone().add(new THREE.Vector3(s*r.w*.36,0,0));if(this.canMove(p.x,p.z,p.y,.38))this.spawnPoints.push(p);}}
  }
  _refreshTransit(){const all=this.interactables.filter(i=>i.type==='transit'),open=all.filter(i=>this.rooms[i.roomId].opened).sort((a,b)=>a.roomId-b.roomId);for(const i of all){i.target=null;i.targetRoom=null;const n=open.indexOf(i);if(n<0||open.length<2)continue;const step=this.venue==='Inbetween'?1+this.shiftPhase%(open.length-1):1,dest=open[(n+step)%open.length];i.target=this.rooms[dest.roomId].center.clone();i.targetRoom=dest.roomId;i.destination=dest;i.destinationLabel=this.rooms[dest.roomId].address;}}
  setPower(on=true){
    this.powered=!!on;
    if(this.legacyFixtures){
      const intensity=(this.powered?45:32)*(this.venue==='Inbetween'?1.25:1);
      for(const fixture of this.legacyFixtures)fixture.intensity=intensity;
      this.fixtureLighting.update(0);
    }
  }
  shiftMirrors(wave){if(this.venue!=='Inbetween'||wave<3||wave%3||wave===this._lastShiftWave)return false;this._lastShiftWave=wave;if(this.anchored){this.anchored=false;return false;}this.shiftPhase++;this._refreshTransit();return true;}
  triggerTrap(id){const item=this.interactables.find(i=>i.id===id);if(!item||item.cooldown>0)return null;item.active=true;item.activeTime=8;item.cooldown=30;return {pos:this.rooms[item.roomId].center.clone(),radius:6,type:item.trapKind,item};}
  _localPath(from,to,room){
    const clear=(a,b)=>{const dist=Math.hypot(a.x-b.x,a.z-b.z),steps=Math.ceil(dist/.4);for(let j=1;j<steps;j++){const t=j/steps,x=THREE.MathUtils.lerp(a.x,b.x,t),z=THREE.MathUtils.lerp(a.z,b.z,t);if(this._blocked(x,z,room.center.y,.3,true))return false;}return true;};
    if(clear(from,to))return [to.clone()];
    if(!room.nav){const step=1.0,nx=Math.max(3,Math.floor((room.w-1.0)/step)),nz=Math.max(3,Math.floor((room.d-1.0)/step)),nodes=[];for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=room.center.x-room.w/2+.6+(room.w-1.2)*i/(nx-1),z=room.center.z-room.d/2+.6+(room.d-1.2)*j/(nz-1);nodes.push({x,z,ok:!this._blocked(x,z,room.center.y,.35,true)});}room.nav={nx,nz,nodes};}
    const {nx,nz,nodes}=room.nav,nearest=p=>{let n=-1,d=Infinity;for(let i=0;i<nodes.length;i++){const q=nodes[i],dist=(q.x-p.x)**2+(q.z-p.z)**2;if(q.ok&&dist<d){d=dist;n=i;}}return n;},start=nearest(from),goal=nearest(to);if(start<0||goal<0)return [room.center.clone(),to.clone()];
    const open=[start],g=new Map([[start,0]]),came=new Map(),closed=new Set(),heur=i=>Math.abs(i%nx-goal%nx)+Math.abs(Math.floor(i/nx)-Math.floor(goal/nx));let reached=false;
    while(open.length){open.sort((a,b)=>(g.get(a)+heur(a))-(g.get(b)+heur(b)));const cur=open.shift();if(cur===goal){reached=true;break;}if(closed.has(cur))continue;closed.add(cur);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=cur%nx+dx,z=Math.floor(cur/nx)+dz;if(x<0||z<0||x>=nx||z>=nz)continue;const next=z*nx+x;if(!nodes[next].ok||closed.has(next))continue;if(dx&&dz&&(!nodes[Math.floor(cur/nx)*nx+x].ok||!nodes[z*nx+cur%nx].ok))continue;const cost=g.get(cur)+(dx&&dz?1.414:1);if(cost<(g.get(next)??Infinity)){g.set(next,cost);came.set(next,cur);open.push(next);}}}
    if(!reached)return [room.center.clone(),to.clone()];const result=[to.clone()];for(let cur=goal;cur!==start;cur=came.get(cur)){const n=nodes[cur];result.unshift(new THREE.Vector3(n.x,room.center.y,n.z));}const simplified=[];let cursor=from;for(let i=0;i<result.length;i++){let last=i;for(let j=i+1;j<result.length;j++){if(!clear(cursor,result[j]))break;last=j;}simplified.push(result[last]);cursor=result[last];i=last;}return simplified;
  }
  path(from,to){
    const fromSurface=this._surfaceAt(from.x,from.z,from.y,false),toSurface=this._surfaceAt(to.x,to.z,to.y,false);
    if(fromSurface?.passage&&toSurface?.passage===fromSurface.passage&&fromSurface.passage.door.opened)return [to.clone()];
    const distances=(origin)=>{const queue=[origin],dist=new Map([[origin,0]]);for(let k=0;k<queue.length;k++)for(const e of this.doors){if(!e.opened)continue;const next=e.a===queue[k]?e.b:e.b===queue[k]?e.a:-1;if(next>=0&&!dist.has(next)){dist.set(next,dist.get(queue[k])+1);queue.push(next);}}return dist;};
    const passageAnchor=(surface,pos,goal)=>{
      const p=surface.passage,dist=distances(goal.id),options=[{room:this.rooms[p.door.a],edge:p.A},{room:this.rooms[p.door.b],edge:p.B}].filter(o=>o.room.opened&&dist.has(o.room.id));
      if(!options.length)return null;options.sort((a,b)=>(dist.get(a.room.id)*30+a.edge.distanceTo(pos))-(dist.get(b.room.id)*30+b.edge.distanceTo(pos)));
      const chosen=options[0],inward=chosen.room.center.clone().sub(chosen.edge);inward.y=0;inward.normalize();return {edge:chosen.edge.clone(),inside:chosen.edge.clone().addScaledVector(inward,.75)};
    };
    // A character already on a stair must continue to an end of that stair. Rebuilding
    // a room-centre path from its nearest room would send it back to the lower landing
    // on each director update, causing an otherwise valid inter-floor path to stall.
    if(fromSurface?.passage){const anchor=passageAnchor(fromSurface,from,this.roomAt(to));if(!anchor)return [];return [anchor.edge,anchor.inside,...this.path(anchor.inside,to)];}
    if(toSurface?.passage){const anchor=passageAnchor(toSurface,to,this.roomAt(from));if(!anchor)return [];return [...this.path(from,anchor.inside),anchor.edge,to.clone()];}
    const a=this.roomAt(from),b=this.roomAt(to);if(!a?.opened||!b?.opened)return [];if(a.id===b.id)return this._localPath(from,to,a);const queue=[a.id],prev=new Map([[a.id,null]]);for(let k=0;k<queue.length;k++){const n=queue[k];if(n===b.id)break;for(const d of this.doors){if(!d.opened)continue;const next=d.a===n?d.b:d.b===n?d.a:-1;if(next>=0&&!prev.has(next)){prev.set(next,{room:n,door:d});queue.push(next);}}}if(!prev.has(b.id))return [];
    const links=[];for(let cur=b.id;cur!==a.id;){const p=prev.get(cur);links.unshift({...p,to:cur});cur=p.room;}let cursor=from.clone(),room=a;const out=[];
    for(const link of links){const d=link.door,forward=d.a===room.id,A=(forward?d.A:d.B).clone(),B=(forward?d.B:d.A).clone(),dir=B.clone().sub(A);dir.y=0;dir.normalize();const inside=A.clone().addScaledVector(dir,-.65);out.push(...this._localPath(cursor,inside,room));out.push(A.clone(),d.pos.clone(),B.clone());cursor=B.clone().addScaledVector(dir,.65);cursor.y=this.rooms[link.to].center.y;out.push(cursor.clone());room=this.rooms[link.to];}out.push(...this._localPath(cursor,to,b));return out;
  }
  update(dt,time,playerPos){this._tick+=dt;for(const d of this.doors){d.slide=THREE.MathUtils.damp(d.slide,d.opened?1:0,8,dt);d.mesh.position.y=d.pos.y+d.slide*3.4;d.mesh.visible=d.slide<.995;}
    for(const i of this.interactables){if(i.cooldown>0)i.cooldown=Math.max(0,i.cooldown-dt);if(i.activeTime>0){i.activeTime-=dt;if(i.activeTime<=0)i.active=false;}}
    if(this._tick>.25){this._tick=0;const current=this.roomAt(playerPos);if(current)current.visited=true;
      for(const r of this.rooms){const flat=Math.hypot(r.center.x-playerPos.x,r.center.z-playerPos.z);r.group.visible=flat<85&&Math.abs(r.center.y-playerPos.y)<15||r.id===current?.id;}
      for(const d of this.doors)d.group.visible=this.rooms[d.a].group.visible||this.rooms[d.b].group.visible;
    }
  }
  dispose(){if(this._disposed)return;this._disposed=true;this.scene.removeEventListener('childadded',this._lightNewObject);this.fixtureLighting?.dispose();this.scene.remove(this.group);for(const g of this._geometries)g.dispose();for(const m of this.materials.values())m.dispose();for(const t of this.textures)t.dispose();this.colliders.length=0;this._bins.clear();this.rooms.length=0;this.interactables.length=0;}
}

export { VENUES, SIZE_RANGES, SIZE_NAMES, generateLayout } from './world-data.js';
