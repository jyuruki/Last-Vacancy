import * as THREE from 'three';
import { WEAPONS } from './data.js';
import { NativeCollision, nativePosition, nativeQuaternion } from './native-collision.js';
import { loadGalleryArt as loadOriginalGalleryArt } from './gallery-assets.js';

// MotelGallery.cpp / MotelGalleryTargets.cpp, PC v0.39.0. Authoring coordinates
// stay in centimetres (X forward, Z up); the browser uses metres and Y up.
const v = (x,y,z=0) => new THREE.Vector3(x/100,z/100,y/100);
const PALETTE = [[.037,.053,.060],[.102,.188,.161],[.27,.132,.062],[.025,.036,.039],
  [.61,.409,.173],[.78,.67,.45],[.45,.19,.095],[.095,.16,.235],[.3,.1,.065]];
const CREAM = '#ebdbb3', BRASS = '#f0d6a6';
const UNIT = new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
const LABELS = ["Empty stand","Founder's seal","First watch","Veteran's column","Prestige cup",'Rift survivor','Field investigator',"Warden's beacon","Surveyor's astrolabe"];
const ARTIFACTS=['','SM_Armillary','SM_WatchLamp','SM_RegattaCup','SM_RegattaCup','SM_WatchLamp','SM_Armillary','SM_WatchLamp','SM_Armillary'];

export class GalleryWorld {
  constructor(scene,{seed='gallery',range=true,modelFactory={}}={}) {
    this.scene=scene;this.seed=seed;this.venue='Gallery';this.gallery=true;this.layout={version:4};
    this.modelFactory=modelFactory;this.startingRoom=0;this.spawn=range?v(-85,0,0):v(-200,-180,0);
    this.headquartersPosition=v(-200,-180,0);this.headquartersYaw=-(98+90)*Math.PI/180;
    this.spawnYaw=range?Math.PI/2:this.headquartersYaw;
    this.previousBackground=scene.background;this.previousFog=scene.fog;
    this.background=new THREE.Color(0x101817);scene.background=this.background;scene.fog=null;
    this.group=new THREE.Group();this.group.name='Headquarters and Ballistics Annex';scene.add(this.group);
    this.staticGroup=new THREE.Group();this.dynamicGroup=new THREE.Group();this.group.add(this.staticGroup,this.dynamicGroup);
    this.materials=PALETTE.map(c=>new THREE.MeshStandardMaterial({color:new THREE.Color(...c),roughness:.78,metalness:.12}));
    this.materials[4].metalness=.6;this.materials[4].roughness=.42;
    this.geometries=[new THREE.BoxGeometry(),new THREE.CylinderGeometry(.5,.5,1,16)];
    this.textGeometry=new THREE.PlaneGeometry();
    this.batches=new Map();this.labels=[];this.textures=new Set();this.signMaterials=new Set();
    this.ownedModels=new Set();this.targets=[];this.racks=[];this.displaySlots=[];this.interactables=[];this.spawnPoints=[];
    this.rooms=[
      {id:0,name:'The Ordnance Gallery',center:v(500,0),w:31.6,d:26},
      {id:1,name:'Ballistics Annex',center:v(620,2210),w:21.8,d:18.2},
      {id:2,name:'Pursuit Court',center:v(2980,2210),w:25.4,d:18.2}
    ].map(r=>({...r,address:r.name,level:0,opened:true,visited:true,height:4.23,group:this.group}));
    const routes=[{a:0,b:1,side:3,width:240,path:[[620,1260,0],[620,1340,0]]},
      {a:1,b:2,side:1,width:220,path:[[1660,2090,0],[1740,2090,0]]}];
    this.doors=routes.map(r=>({...r,A:nativePosition(r.path[0]),B:nativePosition(r.path[1]),path:r.path.map(p=>nativePosition(p)),opened:true}));
    this.capture={rooms:this.rooms.map(r=>({...r,center:[r.center.x*100,r.center.z*100,0],half:[r.w*50,r.d*50],height:423})),
      passages:routes.map(r=>({...r,widths:[r.width,r.width],gateDepth:40})),shapes:[],meshes:[],interiors:[]};
    this.buildHall();this.buildAnnex();this.buildCourt();this.buildDisplays();this.flush();
    this.staticShapeCount=this.capture.shapes.length;
    this.physics=new NativeCollision(this.capture,this);
    this.bounds=this.physics.bounds;
    this.group.add(new THREE.HemisphereLight(0xffe4b7,0x728d91,2.1));
    const key=new THREE.DirectionalLight(0xffe9c8,2.7);key.position.set(-5,9,-4);this.group.add(key);
    const fill=new THREE.DirectionalLight(0xb9e1f4,1.4);fill.position.set(25,7,24);this.group.add(fill);
    this.exhibitPosition=v(1320,-1100,83);
    this.patrolBounds=new THREE.Box3(v(1710,1300,0),v(4250,3120,422));
    const seats=[
      [40,2255,'Mechanic',1],[40,2575,'Engineer',1],[665,2455,'GalleySteward',4],
      [765,2490,'RoadCrew',4],[1340,2760,'SalvageDiver',12],
      [2250,1700,'NightWatch',3],[2700,2560,'Rigger',5],[2970,1600,'Traveler',5],
      [3400,2210,'Lookout',7],[3860,2600,'Hauler',8],[3900,1700,'Oiler',4]
    ];
    const roles={Mechanic:1,Engineer:16,GalleySteward:17,RoadCrew:6,SalvageDiver:25,NightWatch:7,Rigger:20,Traveler:3,Lookout:21,Hauler:11,Oiler:22};
    this.specimens=seats.map(([x,y,role,wave],i)=>({index:i,position:v(x,y),role,residentId:180+roles[role],wave,stationary:i<5,
      ...(i>=5?{patrolBounds:this.patrolBounds.clone()}:{}),respawnDelay:2.4}));
    this.group.updateMatrixWorld(true);
  }

  solid(at,size,finish,block=true,{shape=0,pitch=0,yaw=0,roll=0,room=0,theme=false}={}) {
    const matrix=new THREE.Matrix4().compose(nativePosition(at),nativeQuaternion(pitch,yaw,roll),new THREE.Vector3(size[0],size[2],size[1]).multiplyScalar(.01));
    const key=shape+'/'+finish+'/'+Number(theme);
    if(!this.batches.has(key))this.batches.set(key,{shape,finish,theme,matrices:[]});
    this.batches.get(key).matrices.push(matrix);
    if(block)this.capture.shapes.push([shape,finish,...at,...size,pitch,yaw,roll,true,room,true]);
  }
  flush() {
    for(const {shape,finish,theme,matrices} of this.batches.values()){
      const mesh=new THREE.InstancedMesh(this.geometries[shape],this.materials[finish],matrices.length);
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.computeBoundingSphere();mesh.receiveShadow=true;
      mesh.userData.galleryTheme=theme;this.staticGroup.add(mesh);
    }
    this.batches.clear();
  }
  sign(text,at,yaw,size=14,color=CREAM,parent=this.staticGroup) {
    const descriptor={text,position:nativePosition(at),yaw,size};this.labels.push(descriptor);
    if(typeof document==='undefined')return null;
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)return null;
    canvas.width=1024;canvas.height=128;ctx.font='600 76px sans-serif';
    const width=Math.max(1,ctx.measureText(text).width),scale=Math.min(1,1000/width);
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle=color;ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.font=`600 ${76*scale}px sans-serif`;ctx.fillText(text,512,64);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;this.textures.add(texture);
    const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide});this.signMaterials.add(material);
    const mesh=new THREE.Mesh(this.textGeometry,material);
    const height=size/100/scale*128/76;
    mesh.scale.set(height*8,height,1);mesh.position.copy(descriptor.position);mesh.rotation.y=(90-yaw)*Math.PI/180;
    mesh.name=text;parent.add(mesh);return mesh;
  }
  console(action,at,label,finish=1) {
    const sign=at[1]<0?1:-1;
    this.solid(at,[180,15,142],finish);
    this.solid([at[0],at[1]+sign*9,at[2]+54],[154,3,3],4,false);
    this.sign(label,[at[0],at[1]+sign*9,at[2]+20],sign*90,14);
    const item={type:'gallery-console',action,label,roomId:0,pos:v(at[0],at[1]),usePosition:v(at[0],at[1]+sign*9,at[2]),cost:0};
    this.interactables.push(item);return item;
  }
  buildHall() {
    const b=(p,s,f,block=true,options)=>this.solid(p,s,f,block,options);
    b([500,0,-18],[3160,2600,36],0);b([500,0,438],[3160,2600,30],3);
    for(const y of [-1290,1290]){
      if(y<0){b([500,y,208],[3160,28,422],2);b([500,y*.976,82],[3150,14,6],4,false);}
      else{
        for(const [lo,hi] of [[-1080,380],[860,2080]]){b([(lo+hi)/2,y,208],[hi-lo,28,422],2);b([(lo+hi)/2,y*.976,82],[hi-lo,14,6],4,false);}
        b([620,1290,348],[480,28,150],2);this.sign('LIVE TARGETS',[620,1274,337],-90,23);
      }
      for(let x=-980;x<2030;x+=160){
        if(y>0&&x>380&&x<860)continue;
        b([x,y*.985,223],[153,12,285],1,false,{theme:true});b([x+79,y*.985,225],[8,25,420],0,false);
      }
    }
    for(const x of [-1060,2060])b([x,0,207],[30,2580,425],3);
    for(let x=-960;x<2060;x+=310){
      b([x,0,405],[18,2570,30],0,false);
      for(const y of [-785,785]){b([x,y,372],[3,3,59],4,false,{shape:1});b([x,y,337],[64,64,13],3,false,{shape:1});b([x,y,329],[54,54,3],5,false,{shape:1});}
    }
    this.sign('THE ORDNANCE GALLERY',[-1035,0,328],0,33);
    b([-1022,0,282],[11,2360,4],4,false);
    const columns=Math.ceil(WEAPONS.length/2),step=2300/columns;
    WEAPONS.forEach((gun,i)=>{
      const y=1125-(i%columns+.5)*step,z=i<columns?190:88;
      b([-1027,y,z],[13,step-6,93],1);
      for(const offset of [-.27,.27])b([-1015,y+step*offset,z],[14,4,28],4,false);
      this.sign(gun.name,[-1018,y,z-32],0,11);
      const item={type:'gallery-weapon',weaponId:gun.id,label:'Try '+gun.name,roomId:0,pos:v(-1018,y),usePosition:v(-1018,y,z),cost:0};
      this.interactables.push(item);this.racks.push({weaponId:gun.id,at:v(-1006,y,z+8),width:step*.0072,height:.55});
    });
    for(let i=0;i<3;i++){
      const y=(i-1)*545,x=1110+i*198;
      b([952,y,1],[1660,510,2],3,false);
      for(const edge of [-249,249])b([950,y+edge,3.2],[1650,4,1.2],4,false);
      b([1810,y,154],[94,525,300],0);
      for(let j=0;j<10;j++)b([1752,y-230+j*51,167],[22,35,256],3,false,{yaw:17});
      b([880,y,361],[1810,9,10],4,false);b([x,y,309],[4,4,92],4,false);
      this.makeTarget(i,x,y);
      this.sign('LANE  0'+(i+1),[1756,y,330],180,22);
      for(const side of [-204,204]){b([110,y+side,58],[56,8,116],1);b([110,y+side,119],[61,10,4],4,false);}
      b([140,y,83],[45,406,9],2);
    }
    this.console('Cases',[-625,-1250,132],'CASE STORAGE');this.console('Ledger',[-354,-1250,132],'SERVICE RECORDS');
    this.console('Customize',[70,1250,132],'CURATOR');this.console('Loadout',[-83,-1250,132],'LOADOUT');
    this.console('BossPractice',[620,-1240,135],'SELECT A BOSS',3);this.sign('BOSS PRACTICE',[620,-1244,319],90,31);
    for(const s of [-1,1]){b([620+s*106,-1239,135],[5,9,152],4,false);b([620+s*106,-1239,221],[5,9,11],5,false);}
    this.console('ModelLibrary',[1030,-1240,135],'MODEL LIBRARY',7);this.sign('FEATURED MODEL',[1320,-1237,323],90,22);
    b([1320,-1100,40],[212,212,80],3,true,{shape:1});b([1320,-1100,81],[215,215,3],4,false,{shape:1});
  }
  buildAnnex() {
    const b=(p,s,f,block=true,options={})=>this.solid(p,s,f,block,{...options,room:1});
    b([620,2210,-18],[2180,1820,36],0);b([620,2210,438],[2180,1820,30],3);b([620,3110,208],[2180,24,428],0);
    for(const x of [-460,1700]){
      if(x<0)b([x,2210,208],[24,1820,428],0);
      else{b([1700,1585,208],[24,570,428],0);b([1700,2715,208],[24,810,428],0);b([1700,2090,353],[24,440,138],0);}
      for(let y=1505;y<3020;y+=305){if(x>0&&y+150>1870&&y-150<2310)continue;b([x+(x<0?16:-16),y,222],[10,271,300],7,false);b([x+(x<0?22:-22),y+139,207],[14,7,409],3,false);}
    }
    for(const x of [380,860]){b([x,1290,137],[14,42,274],3);for(let z=36;z<256;z+=42)b([x,1268,z],[15,2,18],4,false);}
    this.sign('ORDNANCE GALLERY',[620,1308,337],90,22);
    for(const y of [1680,2220,2780]){b([620,y,408],[2136,19,29],3,false);for(const x of [170,1070]){b([x,y,387],[196,23,12],0,false);b([x,y,380],[182,15,3],5,false);}}
    for(const x of [-290,375,1035,1540])b([x,2470,1],[5,1140,1],4,false);
    b([620,1840,1],[1750,7,1],4,false);
    for(let x=-350;x<1620;x+=69)b([x,3074,167],[64,39,305],3,false,{yaw:8});
    this.sign('BALLISTICS ANNEX',[620,3094,367],-90,30,BRASS);
    this.sign('03   /   PENETRATION',[40,3048,261],-90,19,BRASS);this.sign('02   /   SPREAD',[713,3048,261],-90,19,BRASS);
    this.sign('01   /   ENDURANCE',[1330,3048,261],-90,19,BRASS);
  }
  buildCourt() {
    const b=(p,s,f,block=true)=>this.solid(p,s,f,block,{room:2});
    b([2980,2210,-18],[2540,1820,36],0);b([2980,2210,438],[2540,1820,30],3);b([4238,2210,209],[24,1820,428],1);
    for(const y of [1312,3108]){
      const inside=y<2000?1:-1;b([2980,y,209],[2540,24,428],7);b([2980,y+inside*14,94],[2525,4,40],1,false);
      for(let x=1880;x<4200;x+=320){b([x,y+inside*19,210],[14,11,417],3,false);b([x,y+inside*36,308],[72,20,9],4,false);b([x,y+inside*36,302],[62,15,3],5,false);}
    }
    this.sign('PURSUIT COURT',[1680,2090,344],180,24);this.sign('BALLISTICS ANNEX',[1720,2090,344],0,22);
    this.sign('PURSUIT COURT',[4219,2200,322],180,38);this.sign('LIVE MOVEMENT   /   PROTECTED EXERCISE',[4218,2200,265],180,13);
    for(const y of [1870,2310]){b([1700,y,142],[44,16,284],3);b([1700,y,278],[45,17,10],4,false);}
    for(const y of [1485,2925])b([2980,y,.9],[2180,5,1],4,false);
    for(const x of [1890,4070])b([x,2205,.9],[5,1445,1],4,false);
    for(let x=1990;x<4070;x+=145)b([x,2205,.9],[66,4,1],5,false);
    for(const x of [1980,2980,3970]){b([x,2210,403],[28,1790,32],3,false);for(const y of [1600,2770]){b([x,y,382],[58,96,10],3,false);b([x,y,375],[47,83,4],5,false);}}
  }
  buildDisplays() {
    for(let i=0;i<3;i++){
      const x=-794+i*259;
      this.solid([x,1120,42],[167,84,84],2);this.solid([x,1120,86],[171,88,6],4,false);
      this.solid([-732+i*220,1251,222],[191,6,75],3,false);this.solid([-732+i*220,1247.2,192],[154,1,1.5],4,false);
      this.displaySlots.push({index:i,position:v(x,1120,89),artifactPosition:v(x+39,1121,119),itemPosition:v(x-34,1120,118),labelPosition:[x,1076,50],group:new THREE.Group()});
      this.dynamicGroup.add(this.displaySlots[i].group);
      this.interactables.push({type:'gallery-console',action:'Exhibit'+i,label:'Inspect display',roomId:0,pos:v(x,1120),usePosition:v(x,1076,50),cost:0});
    }
  }
  makeTarget(index,x,y) {
    const rig=new THREE.Group();rig.position.copy(v(x,y,263));this.dynamicGroup.add(rig);
    const plate=new THREE.Mesh(this.geometries[0],this.materials[5]);plate.scale.set(.08,1.55,1.04);plate.position.y=-.87;rig.add(plate);
    for(let j=0;j<5;j++){
      const diameter=(81-14*j)/100,ring=new THREE.Mesh(this.geometries[1],this.materials[j%2?5:3]);
      ring.scale.set(diameter,.008,diameter);ring.rotation.z=Math.PI/2;ring.position.set((-.04-.0045*j),-.81,0);rig.add(ring);
    }
    rig.name='Swing target '+(index+1);
    this.targets.push({index,rig,plate,hitAt:-Infinity,hits:0});
  }
  refreshDisplays({theme=0,stands=[1,0,0],items=[],career={},cases=[]}={}) {
    if(this.closed)return;
    this.displayState={theme,stands,items,career,cases};
    if(typeof theme==='string')theme=Math.max(0,['amber','cool','red'].indexOf(theme));
    for(const mesh of this.staticGroup.children)if(mesh.userData.galleryTheme)mesh.material=this.materials[[1,7,8][Math.max(0,Math.min(2,theme|0))]];
    for(const rack of this.racks){
      const finish=career.items?.find(item=>item.id===career.equipped?.[rack.weaponId]);
      const signature=JSON.stringify(finish||null);if(rack.model&&rack.signature===signature)continue;
      if(rack.model){rack.model.removeFromParent();rack.model.userData.dispose?.();this.ownedModels.delete(rack.model);rack.model=null;}
      const model=this.modelFactory.gun?.(rack.weaponId,finish);if(!model)continue;
      // The converted firearm points down -Z. Turn it onto the original wall.
      model.rotation.y=0;model.updateMatrixWorld(true);
      const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
      const scale=Math.min(rack.width/Math.max(size.x,size.z,.0001),rack.height/Math.max(size.y,.0001));
      model.scale.multiplyScalar(scale);model.position.copy(rack.at).addScaledVector(center,-scale);
      this.dynamicGroup.add(model);this.ownedModels.add(model);rack.model=model;rack.signature=signature;
    }
    for(const slot of this.displaySlots){
      this.releaseDisplay(slot);slot.group.clear();
      const style=Math.max(0,Math.min(8,stands[slot.index]|0));
      this.sign(LABELS[style],slot.labelPosition,-90,12,CREAM,slot.group);
      if(style)this.artifact(ARTIFACTS[style],slot.artifactPosition,.6,nativeQuaternion(0,style*21,0),slot.group);
      const finish=items[slot.index];if(!finish)continue;
      const id=finish.weapon||finish.weaponId;
      const model=id==='Knife'?this.modelFactory.knife?.(finish):this.modelFactory.gun?.(id,finish);if(!model)continue;
      model.rotation.y=.14;model.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
      const scale=.70/Math.max(size.x,size.z,.0001);model.scale.multiplyScalar(scale);model.position.copy(slot.itemPosition).addScaledVector(center,-scale);
      slot.group.add(model);slot.model=model;this.ownedModels.add(model);
      for(const side of [-1,1]){const support=new THREE.Mesh(this.geometries[0],this.materials[4]);support.scale.set(.03,.29,.09);support.position.copy(slot.itemPosition).add(v(side*17,0,-15));slot.group.add(support);}
    }
    this.careerGroup??=new THREE.Group();if(!this.careerGroup.parent)this.dynamicGroup.add(this.careerGroup);
    this.clearSigns(this.careerGroup);this.careerGroup.clear();
    const captions=['LONGEST WATCH','LIFETIME KILLS','PRESTIGE'],scores=[career.bestWave||0,career.lifetimeKills??career.kills??0,career.prestige||0];
    for(let i=0;i<3;i++){
      const x=-732+i*220;
      this.sign(captions[i],[x,1246,235],-90,12,CREAM,this.careerGroup);this.sign(String(scores[i]),[x,1246,213],-90,15,CREAM,this.careerGroup);
    }
    this.refreshCases(cases);
    this.group.updateMatrixWorld(true);
  }
  refreshCases(cases){
    const signature=JSON.stringify(cases.slice(0,6));if(this.caseSignature===signature)return;
    this.caseSignature=signature;this.cases=cases;
    if(this.caseGroup){this.caseGroup.traverse(o=>{if(o.isInstancedMesh)o.dispose();});this.caseGroup.removeFromParent();}
    this.caseGroup=new THREE.Group();this.dynamicGroup.add(this.caseGroup);
    const boxes=[],straps=[];this.capture.shapes.length=this.staticShapeCount;
    const matrix=(at,size)=>new THREE.Matrix4().compose(nativePosition(at),new THREE.Quaternion(),v(size[0],size[1],size[2]));
    for(let i=0;i<6;i++)for(let j=0;j<Math.min(4,Math.max(0,cases[i]|0));j++){
      const at=[-685+(i%3)*56,-1202+Math.floor(i/3)*37,j*15+10],size=[51,32,14];
      boxes.push(matrix(at,size));this.capture.shapes.push([0,0,...at,...size,0,0,0,true,0,true]);
      for(const sign of [-1,1])straps.push(matrix([at[0]+15*sign,at[1],at[2]+1],[3,34,15]));
    }
    for(const [matrices,finish] of [[boxes,0],[straps,4]])if(matrices.length){
      const mesh=new THREE.InstancedMesh(this.geometries[0],this.materials[finish],matrices.length);
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.computeBoundingSphere();this.caseGroup.add(mesh);
    }
    this.physics=new NativeCollision(this.capture,this);this.bounds=this.physics.bounds;
  }
  artifact(name,center,diameter,rotation,parent=this.artGroup){
    const template=this.art?.models[name];if(!template)return null;
    const group=new THREE.Group(),model=template.clone(true);group.add(model);
    // FBX/glTF conversion is (x,z,-y); native room coordinates are (x,z,y).
    model.scale.z*=-1;model.updateMatrixWorld(true);
    model.traverse(o=>{if(o.isMesh){const finish=m=>this.materials[/Brass/.test(m.name)?4:/Ivory/.test(m.name)?5:/Walnut/.test(m.name)?2:/Petrol/.test(m.name)?1:3];o.material=Array.isArray(o.material)?o.material.map(finish):finish(o.material);}});
    const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),scale=diameter/Math.max(size.x,size.y,size.z,.01);
    model.position.addScaledVector(box.getCenter(new THREE.Vector3()),-1);
    group.scale.setScalar(scale);group.quaternion.copy(rotation);group.position.copy(center);group.name=name;parent.add(group);return group;
  }
  async loadGalleryArt(loader=loadOriginalGalleryArt){
    if(this.art)return this.art;
    if(this.artRequest)return this.artRequest;
    this.artRequest=loader().then(art=>{
      if(this.closed){art.dispose();return null;}
      this.art=art;this.artGroup=new THREE.Group();this.dynamicGroup.add(this.artGroup);
      this.artifact('SM_ServiceClock',v(-1029,0,392),.61,nativeQuaternion(-90,0,0));
      for(const [name,x,z,y,front,width] of [['HarbourDial',-895,1257,229,-1,107],['LaneRegistry',269,-1257,218,1,130]]){
        const frame=new THREE.Mesh(this.geometries[0],this.materials[4]);frame.position.copy(v(x,z-front*2,y));frame.scale.set((width+7)/100,(width*4/3+7)/100,.04);this.artGroup.add(frame);
        const material=new THREE.MeshBasicMaterial({map:art.textures[name]});this.artPrintMaterials??=[];this.artPrintMaterials.push(material);
        const print=new THREE.Mesh(this.textGeometry,material);print.position.copy(v(x,z+front,y));print.scale.set(width/100,width*4/300,1);print.rotation.y=front<0?Math.PI:0;print.name=name;this.artGroup.add(print);
      }
      this.refreshDisplays(this.displayState);this.group.updateMatrixWorld(true);return art;
    }).catch(error=>{this.artRequest=null;throw error;});
    return this.artRequest;
  }
  loadArt(loader){return this.loadGalleryArt(loader);}
  clearSigns(group) {
    group.traverse(o=>{if(o.material&&this.signMaterials.has(o.material)){
      const texture=o.material.map;texture?.dispose();this.textures.delete(texture);o.material.dispose();this.signMaterials.delete(o.material);
    }});
  }
  releaseDisplay(slot){
    this.clearSigns(slot.group);
    if(slot.model){slot.model.userData.dispose?.();this.ownedModels.delete(slot.model);slot.model=null;}
  }
  setExhibit(model,label) {
    this.exhibit?.dispose();
    model.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),base=box.getCenter(new THREE.Vector3()).setY(box.min.y);
    const scale=Math.min(1.84/Math.max(.0001,size.y),1.82/Math.max(.0001,Math.hypot(size.x,size.z)));
    const group=new THREE.Group();group.name=label;this.dynamicGroup.add(group);group.add(model);
    model.scale.multiplyScalar(scale);model.position.copy(this.exhibitPosition).addScaledVector(base,-scale);
    this.sign(label,[1320,-991,52],90,Math.min(13,275/Math.max(1,label.length)),CREAM,group);
    let disposed=false;
    const handle={dispose:()=>{if(disposed)return;disposed=true;this.clearSigns(group);group.removeFromParent();model.userData.dispose?.();if(this.exhibit===handle)this.exhibit=null;}};
    this.exhibit=handle;return handle;
  }
  roomAt(position){return this.physics.roomAt(position);}
  groundY(x,z,y=0,step=.45){return this.physics.groundY(x,z,y,step);}
  canMove(x,z,y,radius=.32,height=1.76){
    if(!this.rooms.some(r=>Math.abs(x-r.center.x)<=r.w/2&&Math.abs(z-r.center.z)<=r.d/2)||!this.physics.canMove(x,z,y,radius,height))return false;
    for(const target of this.targets){
      const bounds=new THREE.Box3().setFromObject(target.plate);
      if(y+height>bounds.min.y&&y<bounds.max.y&&x>bounds.min.x-radius&&x<bounds.max.x+radius&&z>bounds.min.z-radius&&z<bounds.max.z+radius)return false;
    }
    return true;
  }
  path(from,to){return this.physics.path(from,to);}
  hitTarget(origin,direction,max=100){
    const dir=direction.clone().normalize(),wall=this.physics.raycastDistance(origin,dir,max);let best=null;
    for(const target of this.targets){
      target.plate.updateWorldMatrix(true,false);
      const inverse=target.plate.matrixWorld.clone().invert(),ray=new THREE.Ray(origin.clone(),dir.clone()).applyMatrix4(inverse),hit=ray.intersectBox(UNIT,new THREE.Vector3());
      if(!hit)continue;hit.applyMatrix4(target.plate.matrixWorld);const distance=hit.distanceTo(origin);
      if(distance>wall+.00001||best&&distance>=best.distance)continue;
      best={target,index:target.index,distance,point:hit};
    }
    return best;
  }
  strikeTarget(hit,time){
    const target=typeof hit==='number'?this.targets[hit]:hit?.target??hit;
    if(!target||!this.targets.includes(target))return false;
    target.hitAt=time;target.hits++;return true;
  }
  raycastDistance(origin,direction,max=100,ignore=null,normal=null){
    const distance=this.physics.raycastDistance(origin,direction,max,ignore,normal),hit=this.hitTarget(origin,direction,distance);
    if(hit&&hit.distance<distance){normal?.set(-Math.sign(direction.x),0,0);return hit.distance;}
    return distance;
  }
  update(a,b){
    const time=typeof a==='number'&&typeof b!=='number'?a:typeof b==='number'?b:0;
    for(const target of this.targets){const t=Math.max(0,time-target.hitAt);target.rig.rotation.z=t<1.6?24*Math.exp(-3.5*t)*Math.sin(t*13)*Math.PI/180:0;}
    this.dynamicGroup.updateMatrixWorld(true);
  }
  dispose(){
    if(this.closed)return;this.closed=true;this.exhibit?.dispose();this.group.removeFromParent();
    if(this.scene.background===this.background)this.scene.background=this.previousBackground;
    if(this.scene.fog===null)this.scene.fog=this.previousFog;
    for(const model of this.ownedModels)model.userData.dispose?.();this.ownedModels.clear();
    this.art?.dispose();for(const material of this.artPrintMaterials||[])material.dispose();
    this.group.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    for(const texture of this.textures)texture.dispose();for(const mat of [...this.materials,...this.signMaterials])mat.dispose();
    for(const geometry of this.geometries)geometry.dispose();this.textGeometry.dispose();
  }
}
