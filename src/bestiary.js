import * as THREE from 'three';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import index from './bestiary-index.json' with { type: 'json' };
import { assetUrl } from './assets-manifest.js';

const venues=['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'];
const strains=['Berserker','Armored','Regenerative','Volatile','Adrenal','Pack hunter','Resilient','Adaptive'];
const joints=['Hips','Torso','Head','leftArm','leftElbow','leftHand','rightArm','rightElbow','rightHand','leftLeg','leftKnee','leftFoot','rightLeg','rightKnee','rightFoot'];
const banks=new Map(),templates=new Map();
const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4);
function chooseBody(type,seed,{bossId,venue,residentId,mutations=[]}={}){
  const traits=strains.flatMap((name,i)=>mutations.includes(name)?[i]:[]);
  const district=venues.indexOf(venue);
  const slot=(seed>>>0)%15;
  const resident=(slot<10?32+10*district+slot:128+5*district+slot-10);
  const id=type==='boss'?bossId:type==='stalker'?9:type==='carrier'?10:traits.length?11+traits[0]:(residentId ?? (district>=0?resident:0));
  return {id,overlays:traits.filter(i=>11+i!==id).map(i=>120+i)};
}
async function loadBank(name) {
  if(banks.has(name))return banks.get(name).ready;
  const state={parts:new Map(),ready:null};
  banks.set(name,state);
  state.ready=(async()=>{
    const url=assetUrl('assets/bestiary/'+name+'.pack');
    const items=Object.entries(index[name]);
    const expected=Math.max(...items.map(([,r])=>r[0]+r[1]));
    let bytes;
    for(let attempt=0;attempt<2;attempt++){
      try{
        const response=await fetch(url,attempt?{cache:'reload'}:undefined);
        if(!response.ok)throw new Error('Could not load the '+name+' cast (HTTP '+response.status+').');
        bytes=new Uint8Array(await response.arrayBuffer());
        if(bytes.length!==expected)throw new Error('Incomplete '+name+' cast.');
        break;
      }catch(error){if(attempt||error.name==='AbortError')throw error;}
    }
    for(const [id,[offset,len,decoded]] of items)state.parts.set(+id,{data:bytes.subarray(offset,offset+len),decoded});
  })().catch(e=>{if(banks.get(name)===state)banks.delete(name);throw e;});
  return state.ready;
}
function clearBestiary(){
  for(const template of templates.values()){template.geometry.dispose();template.material.dispose();}
  templates.clear();
  for(const part of banks.get('special')?.parts.values()||[])delete part.joints;
  for(const name of banks.keys())if(name!=='special')banks.delete(name);
}
async function prepareBestiary(venue){
  await Promise.all([loadBank('special'),...(venues.includes(venue)?[loadBank(venue)]:[])]);
}
function readBody(id){
  for(const bank of banks.values()){
    const part=bank.parts.get(id);if(!part)continue;
    if(part.joints)return part.joints;
    const bytes=gunzipSync(part.data,{out:new Uint8Array(part.decoded)});
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const integer=i=>view.getInt32(i,true),float=i=>view.getFloat32(i,true);
    const count=integer(4);
    if(integer(0)!==id||count<15||count>100)throw new Error('Invalid cast skeleton.');
    let cursor=8;const result=[];
    for(let j=0;j<count;j++){
      const parent=integer(cursor),motion=integer(cursor+4),x=float(cursor+8),y=float(cursor+12),z=float(cursor+16);
      const vertices=integer(cursor+20),faces=integer(cursor+24);cursor+=28;
      if(parent>=j||parent<(j?0:-1)||vertices<0||faces<0||cursor+16*vertices+12*faces>bytes.length)throw new Error('Invalid cast geometry.');
      const positions=new Float32Array(vertices*3), colors=new Float32Array(vertices*3);
      for(let i=0;i<vertices;i++,cursor+=16){
        positions.set([float(cursor+4)*.01,float(cursor+8)*.01,float(cursor)*.01],3*i);
        for(let c=0;c<3;c++)colors[i*3+c]=linear[bytes[cursor+12+c]];
      }
      const indices=new Uint32Array(faces*3);
      for(let i=0;i<faces;i++,cursor+=12){
        const a=integer(cursor),b=integer(cursor+4),c=integer(cursor+8);
        if(Math.max(a,b,c)>=vertices||Math.min(a,b,c)<0)throw new Error('Invalid cast triangle.');
        indices.set([a,c,b],3*i);
      }
      const bounds=new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(positions,3));
      result.push({parent,motion,offset:[y*.01,z*.01,x*.01],positions,colors,indices,bounds});
    }
    if(cursor!==bytes.length)throw new Error('Incomplete cast model.');
    part.joints=result;return result;
  }
  return null;
}
function makeTemplate(id,overlays){
  const layers=[readBody(id),...overlays.map(readBody)];
  if(layers.some(layer=>!layer))return null;
  const group=new THREE.Group(),bones=[],sprites=[],pieces=[];
  let vertices=0,indices=0;
  layers.forEach((layer,k)=>{
    const map=[];
    layer.forEach((part,j)=>{
      let bone;
      if(k&&j<15)bone=j;
      else{
        const frame=new THREE.Bone();frame.name=joints[j]||'CastJoint'+bones.length;
        frame.position.fromArray(part.offset);
        (part.parent<0?group:bones[map[part.parent]]).add(frame);
        bone=bones.length;bones.push(frame);
        if(part.motion)sprites.push([frame.name,part.motion]);
      }
      map.push(bone);
      pieces.push({part,bone,start:vertices});vertices+=part.positions.length/3;indices+=part.indices.length;
    });
  });
  const pos=new Float32Array(vertices*3),col=new Float32Array(vertices*3);
  const skin=new Uint8Array(vertices*4),weights=new Uint8Array(vertices*4),idx=new Uint32Array(indices);
  let offset=0;
  for(const {part,bone,start} of pieces){
    pos.set(part.positions,start*3);col.set(part.colors,start*3);
    for(let i=start;i<start+part.positions.length/3;i++){skin[i*4]=bone;weights[i*4]=255;}
    for(const v of part.indices)idx[offset++]=start+v;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setIndex(new THREE.BufferAttribute(idx,1));
  geometry.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geometry.setAttribute('color',new THREE.BufferAttribute(col,3));
  geometry.setAttribute('skinIndex',new THREE.BufferAttribute(skin,4));
  geometry.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4,true));
  // MotelBestiary fits damage contacts to the unadorned body. Mutation
  // overlays share these bones but must not enlarge the hittable anatomy.
  geometry.userData.authoredCoreBounds=layers[0].slice(0,15).map(part=>new THREE.Box3().setFromArray(part.positions));
  geometry.computeVertexNormals();geometry.addGroup(0,idx.length,0);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.82,side:THREE.DoubleSide});
  // A bind-pose sphere is too small for the Conductor's trailing segments.
  // Bound each articulated chain by its full reach, including pulse scaling.
  const reach=new Map();let poseRadius=0;
  for(const bone of bones)reach.set(bone,(reach.get(bone.parent)||0)+bone.position.length());
  for(const {part,bone} of pieces){
    if(part.bounds.isEmpty())continue;
    const extent=Math.hypot(...['x','y','z'].map(axis=>Math.max(Math.abs(part.bounds.min[axis]),Math.abs(part.bounds.max[axis]))))*1.65;
    poseRadius=Math.max(poseRadius,reach.get(bones[bone])+extent+.9);
  }
  return {id,group,geometry,material,bones:bones.map(b=>b.name),sprites,
    anatomyBounds:layers[0].map(part=>part.bounds),poseRadius};
}
function authoredTemplate(type,seed,options){
  const {id,overlays}=chooseBody(type,seed,options);
  if(!id)return null;
  const key=[id,...overlays].join('.');
  if(templates.has(key))return templates.get(key);
  const result=makeTemplate(id,overlays);
  if(result)templates.set(key,result);
  return result;
}
const degrees=Math.PI/180,creatureAngles=new THREE.Euler(0,0,0,'YXZ');
function turnPart(bone,pitch=0,yaw=0,roll=0,add=false){
  if(!bone)return;
  if(add)creatureAngles.setFromQuaternion(bone.quaternion,'YXZ');
  else creatureAngles.set(0,0,0,'YXZ');
  creatureAngles.x-=pitch*degrees;creatureAngles.y+=yaw*degrees;creatureAngles.z-=roll*degrees;
  bone.quaternion.setFromEuler(creatureAngles);
}
function scuttlePart(bone,phase,side,motion,breath){
  turnPart(bone,3*breath,side*19*Math.cos(phase)*motion,-side*14*Math.max(0,Math.sin(phase))*motion);
}
function animateAppendages(parts,time,{creature=0,motion:travel=0,step=0,breath=0,swing=0,casting=false}={}){
  const charge=casting?1:swing,beat=step*(creature===5||creature===8?1.56:1);
  for(const [i,[bone,motion]] of parts.entries()){
    const phase=time*2.7+i*1.91,w=Math.sin(phase),v=Math.cos(phase);
    switch(motion){
      case 1:creature===8?turnPart(bone,1.1*w,3*v,1.5*breath):turnPart(bone,6*w,11*v,5*breath);break;
      case 2:bone.scale.setScalar(1+.067*w+.13*charge);turnPart(bone);break;
      case 3:turnPart(bone,12*w+36*charge,12*v,7*w);break;
      case 4:case 5:scuttlePart(bone,beat+i*2.4,motion===4?-1:1,travel,breath);break;
      case 6:turnPart(bone,16*Math.sin(phase*2.7),6*v,11*w);break;
      case 7:turnPart(bone,0,0,time*38+i*29);break;
      case 8:turnPart(bone,-9-7*w-25*charge);break;
      default:turnPart(bone);
    }
  }
}

function animateCreature(rig,{time,motion,step,breath,swing,casting=false,crawling=false}){
  const creature=rig.creature;
  if(!creature||creature>=180||crawling)return;
  const charge=casting?1:swing,beat=step*(creature===5||creature===8?1.56:1);
  const turn=(bone,pitch,yaw,roll)=>turnPart(bone,pitch,yaw,roll,true);
  if(creature<=8)turn(rig.torso,11,0,-3);
  switch(creature){
    case 1:case 3:case 7:
      turn(rig.torso,-5+4*breath,7*motion*Math.sin(beat),creature===1?8:-4);
      turn(rig.head,3*breath,0,-6*breath);break;
    case 2:case 6:
      rig.hips.position.y+=.07+.06*Math.sin(time*1.85);
      turnPart(rig.hips,0,6*breath,4*Math.cos(time));
      for(const side of ['left','right'])for(const name of ['Leg','Knee','Foot'])turnPart(rig.group.getObjectByName(side+name),5*breath);
      turn(rig.head,9*charge,creature===6?19*breath:0,6*breath);break;
    case 4:case 18:turn(rig.head,0,15*Math.tanh(6*Math.sin(time*2.3)),9*breath);break;
    case 5:case 8:
      rig.hips.position.y+=.02*motion*Math.sin(beat*2);
      if(creature===5){
        scuttlePart(rig.limbs.leftLeg,beat,-1,motion,breath);scuttlePart(rig.limbs.rightLeg,beat+Math.PI,1,motion,breath);
        for(const side of ['left','right'])for(const name of ['Knee','Foot'])turnPart(rig.group.getObjectByName(side+name));
      }
      turn(rig.head,4*breath,8*Math.sin(time*3),0);break;
    case 10:case 13:case 14:turn(rig.torso,-5+3*breath,0,4*breath);break;
    case 11:case 15:case 16:turn(rig.torso,-12,0,0);turn(rig.head,11,5*breath,0);break;
  }
}

export { prepareBestiary, clearBestiary, chooseBody, authoredTemplate, animateAppendages, animateCreature };
