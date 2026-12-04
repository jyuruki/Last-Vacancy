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
      result.push({parent,motion,offset:[y*.01,z*.01,x*.01],positions,colors,indices});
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
  return {group,geometry,material,bones:bones.map(b=>b.name),sprites};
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
function animateAppendages(parts,time){
  for(const [i,[bone,motion]] of parts.entries()){
    const phase=time*2.8+i*.74;
    if(motion===1)bone.rotation.z=.16*Math.sin(phase);
    else if(motion===2)bone.scale.setScalar(1+.07*Math.sin(phase));
    else if(motion===3)bone.rotation.x=.22*Math.sin(phase);
    else if(motion===4||motion===5)bone.rotation.x=.23*Math.sin(phase+(motion===5?Math.PI:0));
    else if(motion===6)bone.rotation.z=.28*Math.sin(phase*2.4);
    else if(motion===7)bone.rotation.y=time*.9;
    else if(motion===8)bone.rotation.x=.12*(1+Math.sin(phase));
  }
}

export { prepareBestiary, clearBestiary, chooseBody, authoredTemplate, animateAppendages };
