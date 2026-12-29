import * as T from 'three';
import {timed,PHASE} from './weapon-hands.js';
import {v3,group,box,cyl,ring,bake,lit} from './kit.js';

// These original exports store independent parts in a single drawing.
// Restore their independent rigid islands from shared vertex positions. Keep
// the original UVs, winding and paint, and never edit a cached browser/VR mesh.
const segmented=new WeakMap();
export function splitRigidParts(geometry,id){
  if(segmented.has(geometry))return segmented.get(geometry);
  const a=geometry.attributes.position,indices=geometry.index?.array;
  if(!indices||!['Pistol','Carbine','Marksman'].includes(id))return;
  const parent=Int32Array.from({length:a.count},(_,i)=>i);
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  const join=(i,j)=>{parent[root(i)]=root(j);};
  const keys=new Map();
  for(let i=0;i<a.count;i++){
    const key=Math.round(a.getX(i)*1e5)+'/'+Math.round(a.getY(i)*1e5)+'/'+Math.round(a.getZ(i)*1e5);
    if(keys.has(key))join(i,keys.get(key));
    else keys.set(key,i);
  }
  for(let i=0;i<indices.length;i+=3){
    join(indices[i],indices[i+1]);join(indices[i],indices[i+2]);
  }
  const bounds=new Map(),v=new T.Vector3();
  for(let i=0;i<a.count;i++){
    const k=root(i);
    if(!bounds.has(k))bounds.set(k,new T.Box3());
    bounds.get(k).expandByPoint(v.fromBufferAttribute(a,i));
  }
  const list={body:[],magazine:[],slide:[],scope:[]};
  const kind=({min,max})=>{
    if(id==='Marksman'){
      if(min.y>.069&&max.y>.085)return 'scope';
    }else if(id==='Pistol'){
      if(min.y<-.056&&max.y<.016&&min.z>-.026)return 'magazine';
      if(min.y>.064&&max.y>.071)return 'slide';
    }else if(max.y<.017&&min.y<.004&&min.z<-.174&&min.z>-.2&&max.z<-.09)return 'magazine';
    return 'body';
  };
  for(let i=0;i<indices.length;i+=3){
    list[kind(bounds.get(root(indices[i])))].push(indices[i],indices[i+1],indices[i+2]);
  }
  if(!list.body.length||!(list.magazine.length||list.scope.length))return;
  const result={};
  for(const [k,idx] of Object.entries(list))if(idx.length){
    const g=geometry.clone();g.setIndex(idx);
    const b=g.boundingBox=new T.Box3();
    for(const i of idx)b.expandByPoint(v.fromBufferAttribute(a,i));
    g.boundingSphere=b.getBoundingSphere(new T.Sphere());
    result[k]=g;
  }
  segmented.set(geometry,result);return result;
}

export const reloadKind=id=>({
  Pistol:'magazine',Carbine:'magazine',SMG:'magazine',MachinePistol:'magazine',Drum:'magazine',Burst:'magazine',
  Marksman:'bolt',Scattergun:'pump',Coach:'break',Magnum:'wheel',Knife:'blade'
})[id]||'cell';

export function rigWeapon(gun,id,optics='Iron'){
  const kind=reloadKind(id),body=gun.getObjectByName('Body');
  const split=body?.geometry&&splitRigidParts(body.geometry,id);
  let action=gun.userData.action,magazine=gun.userData.magazine;
  if(split){
    const part=(key,name)=>{
      const mesh=new T.Mesh(split[key],body.material);
      mesh.name=name;body.add(mesh);return mesh;
    };
    if(!split.scope||optics!=='Magnified')body.geometry=split.body;
    if(split.slide)action=part('slide','Slide');
    if(split.magazine)magazine=part('magazine','Magazine');
  }else if(kind==='magazine'&&action&&!magazine){
    magazine=action;action=null;
  }
  if(magazine&&!magazine.geometry?.boundingBox)magazine.geometry?.computeBoundingBox();
  const grip=magazine?.geometry?.boundingBox?.getCenter(new T.Vector3())||new T.Vector3();
  if(magazine){
    grip.add(magazine.position);grip.y-=id==='Pistol'?.026:.036;
  }
  const bounds=action?.geometry;
  if(bounds&&!bounds.boundingBox)bounds.computeBoundingBox();
  const pivot=bounds?.boundingBox?.getCenter(new T.Vector3())||new T.Vector3();
  if(kind==='break')pivot.set(0,.027,-.063);
  if(kind==='wheel')pivot.set(0,.037,-.046);
  return {kind,action,magazine,grip,pivot,slideRest:action?.position.clone(),magRest:magazine?.position.clone()};
}

// Distance down from each model's top to the receiver under the optic.
// On some originals the tallest point is a coil well ahead of the saddle.
const saddle={
  Carbine:.038,SMG:.023,Magnum:.016,Coach:.017,Plasma:.036,Relay:.029,
  Singularity:.072,Rewind:.021,Hijacker:.043,Harvester:.022,Fracture:.059,
  RealityFracture:.045,GravityBreaker:.031,Railstorm:.058,PatientZero:.044
};
export const railDepth=id=>saddle[id]||.015;
// The original optic frame sits above the highest point of the weapon.
// Fit the saddle to the rail underneath it without altering the VR model.
export function opticMount(gun,id,sight){
  if(sight==='Iron'||id==='Marksman'&&sight==='Magnified')return null;
  const optic=gun.userData.optic;
  const x=id==='Pistol'?-.04:-.1,rail=optic.userData.rail;
  const high=rail+.002;
  const base=group(gun);
  const drop=railDepth(id);
  const dark='#242933',black='#121820',steel='#576270';
  box(base,0,high-drop/2,x,.031,drop,.044,dark);
  box(base,0,high-.004,x,.049,.009,.047,steel);
  for(const side of [1,-1]){
    box(base,side*.016,high-.008,x,.005,.017,.04,black);
    for(const z of [-.012,.012])cyl(base,side*.019,high-.009,x+z,.003,.004,steel,6,1,0,Math.PI/2);
  }
  if(sight==='Magnified'){
    optic.visible=false;
    const y=high+.026;
    cyl(base,0,y,x,.023,.135,dark,16,1,Math.PI/2);
    for(const end of [-1,1]){
      const z=x+end*.062;
      cyl(base,0,y,z,.032,.033,black,16,1,Math.PI/2);
      cyl(base,0,y,z+end*.017,.026,.004,lit('#183242'),16,1,Math.PI/2);
      ring(base,0,y,z+end*.019,.026,.002,steel,0);
      ring(base,0,y,x+end*.023,.024,.003,steel,0);
    }
    cyl(base,0,y+.024,x,.013,.011,black,12);
  }else{
    const dot=optic.getObjectByName('Optic part 6');
    if(dot){dot.scale.multiplyScalar(2.17);dot.material.color.setHex(0xff472e);}
  }
  return bake(base);
}

const holds={
  Pistol:[-.029,-.018,-.017],Carbine:[-.009,.033,-.272],SMG:[-.007,.024,-.143],
  MachinePistol:[-.021,-.029,-.089],Magnum:[-.032,-.024,-.024],Burst:[-.008,.023,-.227],
  Drum:[-.009,.021,-.222],Scattergun:[-.006,.033,-.244],Coach:[-.007,.026,-.172],
  Marksman:[-.01,.027,-.282]
};
export const shortArm=id=>id==='Pistol'||id==='Magnum'||id==='MachinePistol';

// Express the slide, pump, hinge and cylinder in the original part's frame.
// The pivot is fixed in the gun even on models with all node origins at 0.
export function swivel(action,rest,pivot,axis,angle){
  action.rotation.set(0,0,0);action.rotation[axis]=angle;
  action.position.copy(pivot).applyQuaternion(action.quaternion).negate().add(pivot).add(rest);
}
export function reloadPose(t){
  const transfer=timed(t,.048,.179,PHASE.insert,.965);
  const extract=timed(t,.19,.326,.619,PHASE.insert);
  const out=timed(t,.274,.423,.484,.667);
  const carry=timed(t,.045,.216,.768,.998);
  return {transfer,extract,out,carry};
}
export function operate(kit,reload,slash,inspect){
  const id=kit.id,{action,magazine,magRest,slideRest,pivot,kind,grip}=kit.rig;
  const {transfer,extract,out,carry}=reloadPose(reload);
  const early=timed(reload,.04,.215,.692,.93),cycle=timed(reload,.682,.785,.789,.889);
  const kick=Math.max(kit.kick,0)/.065;
  const primary=kit.right.root,secondary=kit.left.root,loader=kit.items.loader;
  loader.visible=false;
  primary.position.set(0,id==='Pistol'||id==='Carbine'?.003:-.012,.004);
  primary.rotation.set(0,0,-.074);
  kit.right.index.rotation.y=-.036+.39*kick+.18*early;
  kit.left.index.rotation.y=-.39;
  if(id==='Knife'){
    primary.position.set(0,0,0);primary.rotation.set(0,0,.08);
    // The blade points forward in the original knife model. Grip it across
    // the palm and tuck the free hand down while it crosses the player.
    secondary.position.set(-.415,.006-.16*slash,.015);
    secondary.rotation.set(.24,-.46,.392);
    kit.right.index.rotation.y=-.38;return;
  }
  const pistol=shortArm(id);
  const h=holds[id]||[-.013,.024,-.175];
  secondary.position.set(...h);secondary.rotation.set(pistol?.117:.042,pistol?-.477:-.27,pistol?.239:1.187);
  if(magazine){
    const reach=id==='Pistol'?.099:id==='Drum'?.167:.143;
    const x=-.061*extract-.209*out,y=-reach*extract-.245*out,z=.026*extract+.091*out;
    magazine.position.copy(magRest).add(v3(x,y,z));
    const pull=v3(grip.x-.013,grip.y-(id==='Pistol'?.008:0),grip.z).add(v3(x,y,z));
    if(id==='Drum')pull.x-=.043;
    secondary.position.lerp(pull,transfer);
    secondary.rotation.z+=(.163-secondary.rotation.z)*transfer;
    secondary.rotation.y-=.07*transfer;
  }else if(kind==='pump'||kind==='bolt'){
    const pull=timed(reload,.647,.75,.79,.92);
    const feed=timed(reload,.114,.278,.385,.52)+timed(reload,.422,.532,.579,.685);
    const amt=pull*.074+kit.pump*.069;
    if(action)action.position.z=slideRest.z+amt;
    if(kind==='pump')secondary.position.z+=amt;
    secondary.position.lerp(v3(-.013,-.041+.039*feed,-.102+.041*feed),timed(reload,.046,.243,.62,.782));
    if(feed>.096){
      loader.visible=true;loader.scale.set(.66,.66,1.071);
      loader.position.copy(secondary.position);loader.position.y+=.029;loader.rotation.set(.147,.076,0);
    }
  }else if(kind==='break'){
    const open=timed(reload,.069,.241,.661,.866);
    if(action)swivel(action,slideRest,pivot,'x',-.702*open);
    const feed=timed(reload,.156,.292,.512,.665);
    secondary.position.lerp(v3(-.054-out*.112,.061+out*.045,-.042+out*.079),feed);
    secondary.rotation.z+=feed*.28;
    if(feed>.61&&reload<.573){
      loader.visible=true;loader.scale.set(1,.5,1.23);
      loader.position.copy(secondary.position);loader.position.x+=.043;loader.rotation.set(-.711,0,0);
    }
  }else if(kind==='wheel'){
    if(action){
      swivel(action,slideRest,pivot,'z',carry*Math.PI*2);
      action.position.x-=.046*early;
    }
    secondary.position.lerp(v3(-.059-out*.158,.028-out*.198,.032+out*.103),transfer);
    if(transfer>.67&&reload<.747){
      loader.visible=true;loader.scale.setScalar(.91);
      loader.position.copy(secondary.position);loader.position.z-=.025;loader.rotation.set(0,0,0);
    }
  }else if(kind==='cell'){
    if(action){
      action.position.copy(slideRest);action.position.z+=.026*kick;
      if(['Relay','Singularity','Rewind','Architect','Harvester','Fracture','GravityBreaker','PatientZero'].includes(id))
        swivel(action,slideRest,pivot,'z',carry*Math.PI*2);
    }
    secondary.position.lerp(v3(-.065-.042*out,.056+.076*out,-.174+.125*carry),early);
    secondary.rotation.z+=early*1.8;
  }
  if(id==='Pistol'&&action)action.position.z=slideRest.z+.023*kick+.028*cycle;
  if(inspect)secondary.rotation.z-=inspect*.16;
}
