import * as THREE from 'three';
import { SurvivalArt } from './survival-art.js';
import { NativeLibraryArt, nativeLibraryKey } from './native-library-art.js';
import { NativeCityArt } from './native-city-art.js';
import { nativeMaterialName, nativeMuralRegion, nativeCitySurfaceMaterial } from './native-surface-material.js';
import { World } from './world.js';
import { NativeCollision, nativePosition, nativeQuaternion } from './native-collision.js';
import { generateNativeWorld, decodeNativeMeshes } from './native-runtime.js';
import { TEXTURES } from './assets-manifest.js';
import { PERKS } from './data.js';
import { buildNativeExternal, createNativeSky, nativeSkyMaterial } from './native-assets.js';
import { buildNativeStationArt } from './native-station-art.js';

const UP=new THREE.Vector3(0,1,0),ZERO=new THREE.Vector3(),IDENTITY=new THREE.Quaternion();
const PANEL_TYPES=['quest','quest','quest','trap','trap','trap','trap','vault','lab','curse','market','anomaly','trap','anchor'];
const TRAP_NAMES={3:'vent',4:'coil',5:'press',6:'frost',12:'train'};
const ATLAS=new Set(['Inbetween','Vertigo','TerminalZero']);
function unitDirection(value){return new THREE.Vector3(value[0],value[2],value[1]).normalize();}
function colorRGB(value){return new THREE.Color().setRGB((value?.[0]??180)/255,(value?.[1]??180)/255,(value?.[2]??180)/255,THREE.SRGBColorSpace);}
function samplePassage(path,distance){
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],length=a.distanceTo(b);if(distance<=length||i===path.length-1)return {position:a.clone().lerp(b,THREE.MathUtils.clamp(distance/Math.max(.00001,length),0,1)),direction:b.clone().sub(a).normalize(),segment:i-1};distance-=length;}
 return {position:path[0]?.clone()||ZERO.clone(),direction:new THREE.Vector3(0,0,1),segment:0};
}

// Only fixed opaque walls and floors can hide scenery. A candidate must lie
// entirely behind a single face in each eye. Open doorways, moving machinery,
// terrain and signs never become blockers, even when their bounds overlap.
const AXES = ['x', 'y', 'z'];
const UNIT_BOX = new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));

function blockingFace(matrix, room) {
  const box = UNIT_BOX.clone().applyMatrix4(matrix);
  const size = box.getSize(new THREE.Vector3());
  const axis = AXES.slice().sort((a,b)=>size[a]-size[b]);
  const [depth,u,v] = axis;
  if (size[u] < 1.3 || size[v] < 1.3 || size[depth] < .015) return null;
  // A rotated box's axis-aligned bounds can fill a real opening. Only use
  // aligned slabs, and inset the edges to keep coplanar trim and seams visible.
  if (size.x*size.y*size.z > Math.abs(matrix.determinant())*1.000001) return null;
  box.expandByScalar(-.004);
  return {box,room,depth,u,v,area:size[u]*size[v],center:box.getCenter(new THREE.Vector3())};
}

function fitsAxis(box, edge, eye, axis, a, b) {
  const lo = edge.min[axis]-eye[axis], hi = edge.max[axis]-eye[axis];
  return box.min[axis]-eye[axis] > Math.max(a*lo,b*lo) && box.max[axis]-eye[axis] < Math.min(a*hi,b*hi);
}

function behindFace(box, face, eye) {
  const {depth,u,v,center} = face;
  const distance = center[depth] - eye[depth];
  const a = (box.min[depth]-eye[depth])/distance;
  const b = (box.max[depth]-eye[depth])/distance;
  if (a <= 1 || b <= 1) return false;
  // The two ends of the box must fit within the projected face on both axes.
  return fitsAxis(box,face.box,eye,u,a,b) && fitsAxis(box,face.box,eye,v,a,b);
}

function eyeVisibility(camera, blockers) {
  const position = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const projection = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(projection);
  // A clipped near face cannot safely occlude objects. Test its least-forward
  // corner against the true eye plane, including off-axis WebXR projections.
  const near = frustum.planes[5], corner = new THREE.Vector3(), faces = [];
  if (camera.isPerspectiveCamera) {
    for (const face of blockers) {
      if (face.room && !face.room.group.visible) continue;
      const d2 = face.box.distanceToPoint(position) ** 2;
      if (d2 > 30*30 || !frustum.intersectsBox(face.box)) continue;
      for (const axis of AXES) corner[axis] = near.normal[axis]>0 ? face.box.min[axis] : face.box.max[axis];
      if (near.distanceToPoint(corner) <= 0 || Math.abs(face.center[face.depth]-position[face.depth]) < .01) continue;
      faces.push({face,score:face.area/(1+d2)});
    }
    faces.sort((a,b)=>b.score-a.score);
    faces.length=Math.min(faces.length,48);
  }
  return {position,frustum,faces};
}

function visibleToEye(box, eye) {
  if (!eye.frustum.intersectsBox(box)) return false;
  for (const {face} of eye.faces) if (behindFace(box,face,eye.position)) return false;
  return true;
}

/** Draws the original C++ map output. No browser room generator is used here.
 * NativeCollision consumes the same primitive transforms and procedural triangles.
 * Unreal lighting and station actor animation are separate browser renderers.
 */
export class NativeWorld extends World {
 constructor(scene,options={}){
  super(scene,{...options,deferBuild:true});
  this.mobileView=options.mobileView;
  this.nativeData=decodeNativeMeshes(options.nativeData||generateNativeWorld(options));
  const data=this.nativeData;this.nativeSeed=data.nativeSeed??data.seed;this.sourceVersion=data.nativeVersion;
  this.startingRoom=data.startingRoom;this.metroPlan=data.metroPlan;this.geometryOrigin=data.worldVersion>=5&&this.venue==='TerminalZero'?'pc-0.39-native-metro':this.metroPlan?'pc-0.38-metro':'original-cpp';
  this.layout={version:data.worldVersion??(this.metroPlan?3:2),sourceVersion:data.nativeVersion,nativeSeed:this.nativeSeed,signature:data.signature,start:data.startingRoom,rooms:data.rooms,edges:data.passages,order:[]};
  this._makeMaterials();this._nativeMaterials(data.palette);this._nativeEnvironment();
  const heights=[...new Set(data.rooms.map(r=>Math.round(r.center[2])))].sort((a,b)=>a-b);
  this.rooms=data.rooms.map(raw=>{
   const center=nativePosition(raw.center),group=new THREE.Group();group.name=`Native room ${raw.id}: ${raw.name}`;group.position.copy(center);this.group.add(group);
   return {...raw,x:center.x,y:center.y,z:center.z,center,w:raw.half[0]/50,d:raw.half[1]/50,height:raw.height/100,level:heights.indexOf(Math.round(raw.center[2])),group,opened:data.roomOpen?.[raw.id]??raw.id===data.startingRoom,visited:raw.id===data.startingRoom,solid:[],mountCount:0,address:raw.name,depth:Infinity};
  });
  this._occluders=[];this._stationArt=[];this._nativeGeometry();this.mobileView?.build(this);this._nativeDoors();this._nativeStations();this._nativeZiplines();this._openPublicRoutes();this._refreshClosures();
  this.physics=new NativeCollision(data,this);
  this.spawn=nativePosition(data.spawn.feet);this.spawnYaw=-Math.PI/2-data.spawn.yaw*Math.PI/180;
  this.bounds=this.physics.bounds.clone();for(const room of this.rooms){this.bounds.expandByPoint(room.center.clone().add(new THREE.Vector3(-room.w/2,0,-room.d/2)));this.bounds.expandByPoint(room.center.clone().add(new THREE.Vector3(room.w/2,room.height,room.d/2)));}
  this._nativeExtras=[];
  if(typeof document!=='undefined'){
   for(const raw of data.externalMeshes||[]){if(nativeLibraryKey(raw.path))continue;const external=buildNativeExternal(raw);this.group.add(external);this._nativeExtras.push(external);}
   if(!this._capturedSky){const sky=createNativeSky(this.venue,this.bounds);if(sky){this.group.add(sky);this._nativeExtras.push(sky);}}
  }
  this._installFixtureLighting(this._sourceLights);
  if(typeof document!=='undefined'&&(data.externalMeshes||[]).some(r=>nativeLibraryKey(r.path)))this.libraryArt=new NativeLibraryArt(this);
  this._installVisibility();
  if(typeof document!=='undefined'&&data.worldVersion>=5&&data.city?.streamed){
   this.libraryArt??=new NativeLibraryArt(this);this.cityArt=new NativeCityArt(this);
  }
  if(data.scenery?.length&&typeof document!=='undefined')this.sceneryArt=new SurvivalArt(this);
  this._refreshSpawns();this._refreshTransit();this.update(1,0,this.spawn);
 }
 _nativeMaterials(palette){
  const batches = new Map();
  this._batchPalette = [];
  this.nativePalette=palette.map((rgb,index)=>{
   const color=colorRGB(rgb),material=new THREE.MeshStandardMaterial({color,roughness:index===4?.38:.82,metalness:0});
   if(index>=19&&index<=22){material.emissive.copy(color);material.emissiveIntensity=3.4;}
   const textureKey=[1,2,3].includes(index)?'MotelTimber':[7,8,10,11,12].includes(index)?'MotelPlaster':[14,23].includes(index)?'MotelOxide':[5,6,17].includes(index)?'MotelAggregate':null;
   if(textureKey&&typeof document!=='undefined'){
    let texture=this._nativeTextureCache?.get(textureKey);
    if(!texture){this._nativeTextureCache??=new Map();texture=new THREE.TextureLoader().load(TEXTURES[textureKey]);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;this.textures.add(texture);this._nativeTextureCache.set(textureKey,texture);}
    material.map=texture;
   }
   // Color varies per instance. Keep separate draws only where a texture,
   // surface response or emissive color changes.
   const key = [textureKey, material.roughness, material.emissive.getHex()].join('/');
   if (!batches.has(key)) {
    const batch = material.clone();
    batch.color.set(0xffffff);
    if (batch.roughness >= .8) batch.defines.LV_ROUGH_ROOM = 1;
    this.materials.set('native-batch-' + key, batch);
    batches.set(key, batch);
   }
   this._batchPalette[index] = batches.get(key);
   this.materials.set(`native-finish-${index}`,material);return material;
  });
 }
 _nativeEnvironment(){
  const daylight=['Mall','Nature'].includes(this.venue),night=this.venue==='Motel'||this.venue==='Inbetween';
  this.scene.background=new THREE.Color(daylight?0x8eaaa9:night?0x172031:0x111b2a);
  this.scene.fog=new THREE.FogExp2(daylight?0x97ada4:0x182631,daylight?.0013:.0018);
  const ambient=new THREE.HemisphereLight(daylight?0xe4ebdc:0x7d9db6,night?0x3d2d23:0x212831,daylight?1.5:.58);this.group.add(ambient);
  const sun=new THREE.DirectionalLight(daylight?0xffedc6:0x91b6d6,daylight?2.3:.48);sun.position.set(-55,85,38);this.group.add(sun);
  this._sourceLights=this.nativeData.lights.map(light=>({...light,position:nativePosition(light.position),rgb:colorRGB(light.color)}));
 }
 _nativeGeometry(){
  const data=this.nativeData,buckets=new Map(),matrix=new THREE.Matrix4();
  this.sceneryFallbacks=new Map();
  const geometries=this.nativePrimitives=[new THREE.BoxGeometry(1,1,1),new THREE.CylinderGeometry(.5,.5,1,16,1),new THREE.SphereGeometry(.5,16,12)];
  for(const geometry of geometries)this._geometries.add(geometry);
  for(const record of data.shapes){
   const [type,finish,,,,sx,sy,sz]=record;if(type===3||record[13]===false||!geometries[type]||sx<=0||sy<=0||sz<=0)continue;
   const room=this.rooms[record[12]],parent=room?.group||this.group,material=this._batchPalette[finish];
   // Large exterior collections should not keep the whole skyline in one draw
   // spanning the entire map. Room interiors already have useful spatial bounds.
   const sector=room ? room.id : `exterior/${Math.floor(record[2]/2400)}/${Math.floor(record[3]/2400)}`;
   const key=`${sector}:${type}:${material.id}`;
   if(!buckets.has(key))buckets.set(key,{parent,room,type,material,records:[]});buckets.get(key).records.push(record);
  }
  this.renderedNativeShapes=0;
  for(const bucket of buckets.values()){
   const mesh=new THREE.InstancedMesh(geometries[bucket.type],bucket.material,bucket.records.length);mesh.name=`Native primitives ${bucket.type}/${bucket.material.id}`;
   bucket.records.forEach((record,index)=>{
    const position=nativePosition(record.slice(2,5)).sub(bucket.room?.center||ZERO),scale=new THREE.Vector3(record[5],record[7],record[6]).multiplyScalar(.01);
    matrix.compose(position,nativeQuaternion(record[8],record[9],record[10]),scale);mesh.setMatrixAt(index,matrix);
    if(Number.isInteger(record[15])){
     const lot=data.scenery[record[15]];
     if(!this.sceneryFallbacks.has(lot))this.sceneryFallbacks.set(lot,[]);
     this.sceneryFallbacks.get(lot).push({mesh,index,matrix:matrix.clone()});
    }
    mesh.setColorAt(index,this.nativePalette[record[1]].color);
    if (!Number.isInteger(record[15]) && record[11]===true && bucket.type===0 && scale.x*scale.y+scale.y*scale.z+scale.z*scale.x>=1.69) {
     const face=blockingFace(matrix.clone().setPosition(position.add(bucket.room?.center||ZERO)),bucket.room);
     if(face)this._occluders.push(face);
    }
   });
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();bucket.parent.add(mesh);this.renderedNativeShapes+=bucket.records.length;
  }
  this._nativeMeshes=data.meshes.map(raw=>{
   // The source keeps the distant skyline alive independently of room detail.
   // A room's short visibility range must not remove a whole city silhouette.
   const distant=data.worldVersion>=5&&/^PC39\/City\/\d+\/Distant(?:\/|$)/.test(raw.tag||'');
   const room=distant?null:this.rooms[raw.room];
   return this._nativeMesh(raw,room?.group||this.group,room?.center||ZERO);
  });
  if(!this.mobileView?.signs(this,data.texts))for(const raw of data.texts)this._nativeText(raw);
 }
 _nativeMesh(raw,parent=this.group,origin=ZERO){
  // Collision and rendering share the native buffers. Converting the object
  // matrix instead of millions of vertices avoids another terrain-sized copy.
  const source=raw.positionArray||Float32Array.from(raw.vertices.flat()),indices=raw.indexArray||Uint32Array.from(raw.indices);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(source,3));geometry.setIndex(new THREE.BufferAttribute(indices,1));
  const uv=raw.uvArray||Float32Array.from(raw.uv?.flat()||[]),colors=raw.colorArray||Float32Array.from(raw.colors?.flat()||[]),vertices=source.length/3;
  if(uv.length===vertices*2)geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  const hasColors=colors.length===vertices*4||colors.length===vertices*3;
  if(hasColors)geometry.setAttribute('color',new THREE.BufferAttribute(colors,colors.length/vertices,!!(raw.cityCells||raw.trailCells||raw.bayStreet)));
  if(raw.normalArray)geometry.setAttribute('normal',new THREE.BufferAttribute(raw.normalArray,3,true));
  else if(!raw.cityCells&&raw.bayStreet!=='emissive')geometry.computeVertexNormals();
  geometry.computeBoundingSphere();this._geometries.add(geometry);
  const textureKey=raw.texture?.split('/').pop()?.split('.')[0],sky=typeof document!=='undefined'?nativeSkyMaterial(textureKey,this.venue):null;
  let material=sky;
  const materialName=nativeMaterialName(raw.material);
  if(raw.trailCells){
   material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
   geometry.setIndex(new THREE.BufferAttribute((raw.trailIndex||indices).slice(),1).setUsage(THREE.DynamicDrawUsage));
  }else if(raw.cityCells){
   material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
   geometry.setIndex(new THREE.BufferAttribute(indices.slice(),1).setUsage(THREE.DynamicDrawUsage));
  }else if(sky){this._capturedSky=true;}
  else if(materialName==='M_MetroWayside'){
   // The pinned PC material is unlit, two-sided vertex colour with a 2.8x
   // daylight gain. Do not shade the tunnel like an ordinary room wall.
   material=new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(2.8,2.8,2.8),vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  }
  else if(materialName==='M_CityNeon'){
   material=new THREE.MeshBasicMaterial({color:new THREE.Color().setRGB(12,12,12),vertexColors:hasColors,side:THREE.DoubleSide,toneMapped:false});
  }
  else if(materialName==='M_CityStreet'){
   let grain=null;
   if(typeof document!=='undefined'){
    this._nativeTextureCache??=new Map();grain=this._nativeTextureCache.get('city-grain');
    if(!grain){grain=new THREE.TextureLoader().load(TEXTURES.TrailGrain);grain.colorSpace=THREE.NoColorSpace;grain.wrapS=grain.wrapT=THREE.RepeatWrapping;this.textures.add(grain);this._nativeTextureCache.set('city-grain',grain);}
   }
   material=nativeCitySurfaceMaterial(grain);
  }
  else if(textureKey&&TEXTURES[textureKey]&&typeof document!=='undefined'){
   this._nativeTextureCache??=new Map();let texture=this._nativeTextureCache.get(`mesh:${textureKey}`);
   if(!texture){texture=new THREE.TextureLoader().load(TEXTURES[textureKey]);texture.colorSpace=THREE.SRGBColorSpace;texture.flipY=false;this.textures.add(texture);this._nativeTextureCache.set(`mesh:${textureKey}`,texture);}
   const gain=materialName==='M_TerminalPrint'&&String(raw.tag).startsWith('PC39/City/')?(/\/Neon$/.test(raw.tag)?4.6:2.45):1;
   material=new THREE.MeshBasicMaterial({map:texture,color:new THREE.Color().setRGB(gain,gain,gain),side:THREE.DoubleSide,toneMapped:false});
   const region=nativeMuralRegion(textureKey);
   if(region&&uv.length===vertices*2){
    const mapped=new Float32Array(uv);
    for(let i=0;i<mapped.length;i+=2){mapped[i]=region[0]+uv[i]*(region[2]-region[0]);mapped[i+1]=region[1]+uv[i+1]*(region[3]-region[1]);}
    geometry.setAttribute('uv',new THREE.BufferAttribute(mapped,2));
   }
  }else{
   const water=/Water|Creek/i.test(raw.material||'');
   material=new THREE.MeshStandardMaterial({color:hasColors?0xffffff:colorRGB(raw.color),roughness:water?.16:.85,side:THREE.DoubleSide,vertexColors:hasColors,transparent:water,opacity:water?.84:1,depthWrite:!water});
  }
  this.materials.set(`native-mesh-${material.id}`,material);
  const mesh=new THREE.Mesh(geometry,material);mesh.name=raw.tag||textureKey||'Native procedural surface';mesh.visible=raw.visible!==false;mesh.userData.nativeSource=raw;
  // Three.js reverses front-face winding for a reflected object transform.
  const local=raw.trailOrigin||raw.renderOrigin||ZERO,unit=local.step??.01;
  mesh.matrix.set(unit,0,0,local.x-origin.x,0,0,unit,local.y-origin.y,0,unit,0,local.z-origin.z,0,0,0,1);mesh.matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);mesh.matrixAutoUpdate=false;
  if(sky){mesh.renderOrder=100000;mesh.frustumCulled=false;}
  parent.add(mesh);return mesh;
 }
 _nativeText(raw,parent,origin){
  if(typeof document==='undefined')return;
  const cache=this.metroPlan&&!parent?(this._metroSigns??=new Map()):null;
  const key=cache?JSON.stringify([raw.text,raw.height,raw.color,raw.maxWidth||0]):null;
  let resources=cache?.get(key);
  if(!resources){
   const lines=String(raw.text).split('\n'),canvas=document.createElement('canvas'),context=canvas.getContext('2d');context.font='600 72px Arial,sans-serif';
  const width=Math.min(4096,Math.max(64,...lines.map(line=>context.measureText(line).width+12))),lineHeight=86;canvas.width=Math.ceil(width);canvas.height=lines.length*lineHeight;
  context.font='600 72px Arial,sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillStyle=`rgb(${raw.color.join(',')})`;lines.forEach((line,index)=>context.fillText(line,width/2,lineHeight*(index+.5)));
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;this.textures.add(texture);
  const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false});this.materials.set(`native-text-${material.id}`,material);
  const height=raw.height/100*lines.length,textWidth=height*canvas.width/canvas.height,fit=raw.maxWidth>0?Math.min(1,raw.maxWidth/100/textWidth):1,geometry=new THREE.PlaneGeometry(textWidth*fit,height*fit);this._geometries.add(geometry);
   resources={geometry,material};cache?.set(key,resources);
  }
  const mesh=new THREE.Mesh(resources.geometry,resources.material),room=this.rooms[raw.room];mesh.position.copy(nativePosition(raw.position).sub(origin||(!parent&&room?.center)||ZERO));mesh.quaternion.copy(nativeQuaternion(...(raw.rotation||[0,raw.yaw,0]))).multiply(new THREE.Quaternion().setFromAxisAngle(UP,Math.PI/2));(parent||room?.group||this.group).add(mesh);return mesh;
 }
 _nativeDoors(){
  const stations=new Map(this.nativeData.stations.filter(s=>s.kind===1).map(s=>[s.edge,s]));
  this.nativeData.passages.forEach((raw,id)=>{
   const path=raw.path.map(p=>nativePosition(p)),sample=samplePassage(path,raw.gateDepth/100),station=stations.get(id),pos=station?nativePosition(station.position):sample.position;
   const direction=sample.direction.clone().setY(0).normalize(),quaternion=new THREE.Quaternion().setFromAxisAngle(UP,Math.atan2(direction.x,direction.z));
   const width=((raw.widths?.[sample.segment]??raw.width)*2)/100,opened=!station||this.nativeData.openEdges?.includes(id);
   const door={...raw,id,path,A:path[0].clone(),B:path[path.length - 1].clone(),pos,width,height:2.8,quaternion,axis:Math.abs(direction.x)>Math.abs(direction.z)?'x':'z',cost:station?.price??0,opened:!!opened,openedAt:opened?-Infinity:null,slide:opened?1:0,collider:{enabled:!opened}};
   this.doors.push(door);
   const group=new THREE.Group();group.name=`Native passage ${id}`;this.group.add(group);door.group=group;
   if(station){
    const item={id:station.id,type:'door',doorId:id,roomId:station.room,a:raw.a,b:raw.b,pos:pos.clone(),usePosition:nativePosition(station.use),stationPosition:pos.clone(),forward:unitDirection(station.forward),label:station.label,cost:station.price,opened:!!opened,door,colliders:[door.collider],nativeItem:station.item};door.interactable=item;this.interactables.push(item);
    if(station.art){item.nativeArt=buildNativeStationArt(this,station,item);item.model=item.nativeArt.root;this._stationArt.push(item.nativeArt);return;}
    const gate=new THREE.Group();gate.position.copy(pos);gate.quaternion.copy(quaternion);group.add(gate);door.mesh=gate;
    const builder=this._builder(null,gate),shutter=station.item==='Shutter',barrier=station.item==='Barricade';
    if(shutter){builder.box('steel',0,1.35,0,width-.08,2.7,.12);for(let y=.15;y<2.65;y+=.16)builder.box('coal',0,y,.07,width-.10,.025,.025);}
    else if(barrier){for(let y=.45;y<2.7;y+=.62)builder.box('wood',0,y,0,width,.17,.15);for(const side of [-1,1])builder.box('walnut',side*width*.38,1.3,0,.14,2.6,.2);}
    else {builder.box('steel',0,1.35,0,width-.08,2.7,.14);builder.box('coal',0,1.78,.075,width*.7,.6,.02);builder.box('brass',width*.3,1.05,.12,.08,.4,.06);}
    builder.finish();
   }
  });
  const queue=[this.startingRoom];this.rooms[this.startingRoom].depth=0;
  for(let i=0;i<queue.length;i++)for(const door of this.doors){const next=door.a===queue[i]?door.b:door.b===queue[i]?door.a:-1;if(next>=0&&this.rooms[next].depth===Infinity){this.rooms[next].depth=this.rooms[queue[i]].depth+1;queue.push(next);}}
  this.layout.order=queue;
 }
 _mount(room){return this._nativeMount||super._mount(room);}
 _nativeStations(){
  for(const raw of this.nativeData.stations){
   if(raw.kind===1)continue;
   if(this.nativeData.worldVersion>=5&&raw.kind===8&&raw.item==='AtlasTransit'&&/^(Board|Local)_/.test(raw.id))continue;
   const room=this.rooms[raw.room];if(!room)throw new Error(`Native station ${raw.id} references an absent room.`);
   const type=raw.kind===2?'power':raw.kind===3?'weapon':raw.kind===4?'box':raw.kind===5?'perk':raw.kind===6?'pack':raw.kind===7?(PANEL_TYPES[raw.edge]||'device'):ATLAS.has(this.venue)&&['Mirror','Lift','Train','Transit','LookingGlass','PassengerLift','RapidService'].some(name=>raw.item.includes(name))?'transit':'device';
   const stationPosition=nativePosition(raw.position),forward=unitDirection(raw.forward),local=stationPosition.clone().sub(room.center),perk=PERKS.find(p=>p.id===raw.item);
   this._nativeMount={x:local.x,y:local.y,z:local.z,yaw:Math.atan2(forward.x,forward.z),front:forward};room.mountCount++;
   const before=this.colliders.length;
   const item=super._station(room,type,raw.label,raw.price,{id:raw.id,nativeKind:raw.kind,nativeItem:raw.item,nativeEdge:raw.edge,panelKind:raw.kind===7?raw.edge:undefined,stock:raw.stock??0,questIndex:raw.kind===7&&raw.edge<=2?raw.edge:undefined,weaponId:raw.kind===3?raw.item:undefined,perkId:raw.kind===5?raw.item:undefined,color:perk?Number.parseInt(perk.color.slice(1),16):0x8cb6c4,trapKind:TRAP_NAMES[raw.edge],cooldown:0,requiresPower:raw.kind===8&&ATLAS.has(this.venue)&&this.venue!=='Inbetween'});
   item.stationPosition=stationPosition;item.forward=forward;item.usePosition=nativePosition(raw.use);item.pos.copy(nativePosition(raw.approach));item.pos.y-=1;
   item.colliders=this.colliders.slice(before);
   for(const collider of item.colliders){collider.min.y+=local.y;collider.max.y+=local.y;}
   if(raw.art){item.model.removeFromParent();for(const collider of item.colliders)collider.enabled=false;item.colliders=[];item.nativeArt=buildNativeStationArt(this,raw,item);item.model=item.nativeArt.root;this._stationArt.push(item.nativeArt);}
   this._nativeMount=null;
  }
 }
 _nativeZiplines(){
  for(const [index,line] of (this.nativeData.ziplines||[]).entries())for(let end=0;end<2;end++){
   const foot=nativePosition(line.feet[end]);this.interactables.push({id:`zipline-${index}-${end}`,type:'zipline',socket:index*2+end,roomId:line.areas[end],pos:foot,usePosition:foot.clone().add(new THREE.Vector3(0,1.68,0)),label:`Ride zipline to ${line.names[1-end]}`,cost:0,zipline:line});
  }
 }
 _refreshClosures(){
  for(const closure of this.nativeData.trailClosures||[]){const closed=!(this.rooms[closure.a]?.opened&&this.rooms[closure.b]?.opened);for(const index of closure.meshes){const raw=this.nativeData.meshes[index],mesh=this._nativeMeshes[index];if(raw)raw.enabled=closed;if(mesh)mesh.visible=closed&&raw.visible!==false;}}
 }
 _openPublicRoutes(){let changed=true;while(changed){changed=false;for(const door of this.doors)if(door.opened){const a=this.rooms[door.a],b=this.rooms[door.b];if(a.opened!==b.opened){a.opened=b.opened=true;changed=true;}}}}
 groundY(x,z,nearY=0,maxStep=.45){return this.physics.groundY(x,z,nearY,maxStep);}
 canMove(x,z,feet,radius=.32,height=1.76){return this.physics.canMove(x,z,feet,radius,height);}
 _blocked(x,z,feet,radius=.32){return this.physics?this.physics._blocked(x,z,feet,radius,1.76):false;}
 raycastDistance(origin,direction,maxDistance=Infinity,ignoreReferences,hitNormal){return this.physics.raycastDistance(origin,direction,maxDistance,ignoreReferences,hitNormal);}
 roomAt(position){return this.physics.roomAt(position);}
 path(from,to){return this.physics.path(from,to);}
 unlock(id){
  const door=this.doors.find(d=>d.id===id||d.interactable?.id===id);if(!door||door.opened||!this.rooms[door.a].opened&&!this.rooms[door.b].opened)return false;
  const open=gate=>{gate.opened=true;gate.openedAt=this._time||0;if(gate.interactable)gate.interactable.opened=true;else gate.collider.enabled=false;};
  open(door);this.rooms[door.a].opened=this.rooms[door.b].opened=true;this._openPublicRoutes();
  if(this.venue==='Mall'||this.venue==='Nature')for(const gate of this.doors)if(!gate.opened&&this.rooms[gate.a].opened&&this.rooms[gate.b].opened)open(gate);
  this._refreshClosures();this._openedRevision++;this._refreshSpawns();this._refreshTransit();return true;
 }
 _refreshSpawns(){
  this.spawnPoints=[];
  for(const entrance of this.nativeData.entrances){if(!this.rooms[entrance.room]?.opened)continue;const position=nativePosition(entrance.exit);position.y-=.9;const floor=this.groundY(position.x,position.z,position.y);if(Number.isFinite(floor)){position.y=floor;if(this.canMove(position.x,position.z,position.y,.32))this.spawnPoints.push(position);}}
  if(!this.spawnPoints.length)for(const interior of this.nativeData.interiors){if(!this.rooms[interior.room]?.opened)continue;for(const node of interior.nodes){const position=nativePosition(node);position.y=this.groundY(position.x,position.z,position.y);if(Number.isFinite(position.y)&&this.canMove(position.x,position.z,position.y,.32))this.spawnPoints.push(position);}}
  if(!this.spawnPoints.length)this.spawnPoints.push(this.spawn.clone());
 }
 _refreshTransit(){
  const all=this.interactables.filter(i=>i.type==='transit'),open=all.filter(i=>this.rooms[i.roomId].opened);
  for(const item of all){item.target=item.targetRoom=item.destination=item.destinationLabel=null;const index=open.indexOf(item);if(index<0||open.length<2)continue;const step=this.venue==='Inbetween'?1+((this.nativeSeed+this.shiftPhase)>>>0)%(open.length-1):1;const dest=open[(index+step)%open.length];item.target=dest.pos.clone();item.targetRoom=dest.roomId;item.destination=dest;item.destinationLabel=this.rooms[dest.roomId].name;}
 }
 _installVisibility(){
  const scene=this.scene, fixed=[], hidden=[];
  this.group.updateWorldMatrix(true,true);
  // Collect bounds once. Exclude moving mechanisms, adjustable text, reward
  // mounts and the panorama, whose visibility is managed by their owners.
  const collect=(object,room)=>{
   if(object.name==='Original mechanism'||object.name==='Original reward display'||object.userData.dynamicCaption)return;
   if(object.isMesh && object.frustumCulled) {
    const geometry=object.isInstancedMesh ? object : object.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const box=geometry.boundingBox.clone().applyMatrix4(object.matrixWorld).expandByScalar(.01);
    if(!box.isEmpty())fixed.push({object,room,box});
   }
   for(const child of object.children)collect(child,room);
  };
  const rooms=new Map(this.rooms.map(room=>[room.group,room]));
  const doors=new Set(this.doors.map(door=>door.group));
  for(const child of this.group.children)if(!doors.has(child))collect(child,rooms.get(child));
  const before=scene.onBeforeRender, after=scene.onAfterRender;
  const restore=()=>{for(const object of hidden)object.visible=true;hidden.length=0;};
  scene.onBeforeRender=(renderer,activeScene,camera,target)=>{
   restore();
   before.call(scene,renderer,activeScene,camera,target);
   const cameras=camera.isArrayCamera&&camera.cameras.length?camera.cameras:[camera];
   const filter=this.renderFilter;
   const eyes=cameras.map(view=>eyeVisibility(view,filter?.prepare(view.position)??this._occluders));
   // Nearby opaque rooms populate the depth buffer first. This also saves
   // fragment work on partly visible walls that cannot be omitted entirely.
   for(const room of this.rooms)room.group.renderOrder=-10000+Math.floor(room.center.distanceTo(eyes[0].position));
   for(const entry of fixed){
    if(!entry.object.visible || entry.room&&!entry.room.group.visible)continue;
    let visible=false;
    if(!filter||filter.show(entry))for(const eye of eyes)if(visibleToEye(entry.box,eye)){visible=true;break;}
    if(visible)continue;
    entry.object.visible=false;
    hidden.push(entry.object);
   }
   filter?.render(eyes,hidden);
   this.mobileView?.show(eyes,hidden,visibleToEye);
  };
  scene.onAfterRender=(...args)=>{restore();after.apply(scene,args);};
  this._restoreVisibility=()=>{restore();scene.onBeforeRender=before;scene.onAfterRender=after;};
 }
 dispose(){this.mobileView?.dispose();this.cityArt?.dispose();this.libraryArt?.dispose();this.sceneryArt?.dispose();this._restoreVisibility?.();for(const art of this._stationArt||[])art.dispose?.();for(const extra of this._nativeExtras||[])extra.userData.dispose?.();super.dispose();}
 update(dt,time,position){
  this._tick+=dt;this._time=time;
  for(const art of this._stationArt)art.update(dt,time);
  for(const door of this.doors){if(!door.mesh)continue;door.slide=THREE.MathUtils.smoothstep(door.opened?time-door.openedAt:0,0,.9);door.mesh.position.y=door.pos.y+door.slide*2.46;door.mesh.visible=door.slide<1;door.collider.enabled=door.slide<=.88;}
  for(const item of this.interactables){if(item.cooldown>0)item.cooldown=Math.max(0,item.cooldown-dt);if(item.activeTime>0){item.activeTime-=dt;if(item.activeTime<=0)item.active=false;}}
  if(this._tick<.25)return;this._tick=0;
  const current=this.roomAt(position);if(current)current.visited=true;
  for(const room of this.rooms){const dx=Math.max(0,Math.abs(position.x-room.center.x)-room.w/2),dz=Math.max(0,Math.abs(position.z-room.center.z)-room.d/2),dy=Math.max(0,Math.abs(position.y-room.center.y)-room.height);room.group.visible=dx*dx+dz*dz<110*110&&dy<28||room.id===current?.id;}
  for(const door of this.doors)door.group.visible=this.rooms[door.a].group.visible||this.rooms[door.b].group.visible;
  this.sceneryArt?.update(position,time);
  this.cityArt?.update(position,time);
  this.libraryArt?.update(position,time);
  this.fixtureLighting.update(this.nativeData.lights.length);
 }
}
