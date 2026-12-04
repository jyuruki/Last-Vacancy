import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import { validateBinaryModel } from './binary-model.js';
import { assetUrl } from './assets-manifest.js';

let catalogRequest;
function loadCatalog(){
  if(!catalogRequest)catalogRequest=fetch(assetUrl('assets/library/catalog.json')).then(async response=>{
    if(!response.ok)throw new Error('The model catalog could not load.');
    const groups=await response.json();
    return Object.fromEntries(Object.entries(groups).map(([group,rows])=>[group,rows.map(([name,label,pack,offset,length,metres,rigged])=>({name,label,group,pack,offset,length,metres,rigged:!!rigged}))]));
  }).catch(error=>{catalogRequest=null;throw error;});
  return catalogRequest;
}
function unpackModel(bytes,model,partial){
  const {offset,length}=model;
  const start=partial?0:offset;
  if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(length)||length<18||start+length>bytes.length||partial&&bytes.length!==length)throw new Error('The model package is incomplete.');
  const member=bytes.subarray(start,start+length);
  const size=new DataView(member.buffer,member.byteOffset,member.byteLength).getUint32(length-4,true);
  if(member[0]!==31||member[1]!==139||size<20||size>4*1024*1024)throw new Error('Invalid compressed model size.');
  return validateBinaryModel(gunzipSync(member,{out:new Uint8Array(size)}).buffer);
}
function disposeModel(model){
  const geometries=new Set(),materials=new Set(),skeletons=new Set(),textures=new Set();
  model.traverse(node=>{
    if(node.geometry)geometries.add(node.geometry);
    if(node.skeleton)skeletons.add(node.skeleton);
    for(const material of [].concat(node.material||[]))materials.add(material);
  });
  for(const mat of materials){for(const item of Object.values(mat))if(item?.isTexture)textures.add(item);mat.dispose();}
  for(const owned of [...geometries,...skeletons,...textures])owned.dispose();
}
async function loadLibraryModel(model,{signal}={}){
  const url=assetUrl('assets/library/'+model.group+'-'+model.pack+'.pack');
  const end=model.offset+model.length-1;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const response=await fetch(url,{headers:{Range:'bytes='+model.offset+'-'+end},cache:attempt?'reload':'default',signal});
      if(!response.ok)throw new Error('The server returned '+response.status+'.');
      const partial=response.status===206;
      if(partial&&response.headers.get('Content-Range')?.split('/')[0]!=='bytes '+model.offset+'-'+end)throw new Error('The server returned the wrong part of the model package.');
      const bytes=new Uint8Array(await response.arrayBuffer());
      const data=unpackModel(bytes,model,partial);
      const gltf=await new GLTFLoader().parseAsync(data,'');
      const result=gltf.scene;
      result.userData.dispose=()=>disposeModel(result);
      if(signal?.aborted){result.userData.dispose();throw new DOMException('Model loading cancelled.','AbortError');}
      return result;
    }catch(error){if(signal?.aborted||error.name==='AbortError'||attempt)throw error;}
  }
}
function fitForDisplay(model,size,maxScale=Infinity){
  const bounds=new THREE.Box3().setFromObject(model);
  const extent=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const scale=Math.min(maxScale,...extent.toArray().map((v,i)=>size[i]/Math.max(.00001,v)));
  const stand=new THREE.Group();stand.add(model);model.position.sub(new THREE.Vector3(center.x,bounds.min.y,center.z));
  stand.scale.setScalar(scale);
  return stand;
}
async function showLibrary(ui,groupName,rowNumber=0,back=()=>ui.range()){
  const body=ui.screen('MODEL LIBRARY','SHOOTING RANGE',back);
  body.textContent='Loading collections…';
  let catalog;
  try{catalog=await loadCatalog();}catch(error){
    if(!body.isConnected)return;
    body.innerHTML='<p>The model catalog could not load.</p><button id="retry-library">Retry</button>';
    ui.bind('#retry-library',()=>showLibrary(ui,groupName,rowNumber,back));return;
  }
  if(!body.isConnected)return;
  const groups=Object.keys(catalog),group=catalog[groupName]?groupName:groups[0],rows=catalog[group];
  const at=(rowNumber%rows.length+rows.length)%rows.length,model=rows[at];
  body.innerHTML='<div class="setting"><label for="library-group">Collection</label><select id="library-group"></select></div><div class="setting"><label for="library-model">Model</label><select id="library-model"></select></div><div class="preview-canvas" id="library-turntable"></div><div class="result-actions"><button id="library-turn-left" aria-label="Rotate model left">Rotate left</button><button id="library-turn-right" aria-label="Rotate model right">Rotate right</button><button id="library-prev">Previous model</button><button id="library-next">Next model</button><button id="library-random">Random model</button><button class="primary" id="library-exhibit">Exhibit in range</button></div>';
  const select=body.querySelector('#library-group'),items=body.querySelector('#library-model');
  for(const g of groups)select.add(new Option(g.replace(/([a-z])([A-Z])/g,'$1 $2'),g,false,g===group));
  rows.forEach((r,i)=>items.add(new Option(r.label,String(i),false,i===at)));
  select.onchange=()=>showLibrary(ui,select.value,0,back);items.onchange=()=>showLibrary(ui,group,+items.value,back);
  ui.bind('#library-turn-left',()=>{if(ui.preview)ui.preview.model.rotation.y-=Math.PI/6;});
  ui.bind('#library-turn-right',()=>{if(ui.preview)ui.preview.model.rotation.y+=Math.PI/6;});
  ui.bind('#library-prev',()=>showLibrary(ui,group,at-1,back));
  ui.bind('#library-next',()=>showLibrary(ui,group,at+1,back));
  ui.bind('#library-random',()=>{const all=Object.values(catalog).flat(),row=all[Math.floor(Math.random()*all.length)];return showLibrary(ui,row.group,catalog[row.group].indexOf(row),back);});
  ui.bind('#library-exhibit',async button=>{
    if(button.disabled)return;
    const requestedImmersive=!!ui.inVR?.();
    button.disabled=true;button.textContent='Preparing exhibit…';
    try{
      const object=await loadLibraryModel(model,{signal:ui.previewAbort?.signal});
      if(!button.isConnected){object.userData.dispose();return;}
      await ui.onExhibit(model,object,{requestedImmersive});
    }catch(error){if(error.name!=='AbortError')throw error;}
    finally{if(button.isConnected){button.disabled=false;button.textContent='Exhibit in range';}}
  });
  return ui.startPreview('#library-turntable',model.name,null,async signal=>{
    const original=await loadLibraryModel(model,{signal});
    const preview=fitForDisplay(original,[1,1,1]);
    preview.userData.dispose=original.userData.dispose;
    return preview;
  });
}

export { loadCatalog, unpackModel, loadLibraryModel, fitForDisplay, showLibrary };
