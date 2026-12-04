import { authoredTemplate, animateAppendages, animateCreature } from './bestiary.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODELS, TEXTURES, assetUrl } from './assets-manifest.js';
import { loadBinaryModel } from './binary-model.js';
import { CASES, WEAPON_BY_ID } from './data.js';

// Weapon meshes are the actual supplied FBX originals converted to glTF. Figures
// below adapt MotelZombie.cpp's articulated ring/rod construction in metres.
const models = new Map(), textures = new Map(), zombieTemplates = new Map();
const nativeFinishes = Object.fromEntries(['ArsenalFinish','ArsenalTuned','WonderTuned'].map(name => [name,assetUrl(`assets/textures/${name}.png`)]));
const arsenalGun = id => WEAPON_BY_ID[id]?.kind==='bullet' && id!=='Pistol' && id!=='Carbine';
function nativeSurfaceChannels(material) {
  // import_arsenal.py stores roughness in R and metallic in G. Three's standard
  // material expects G/B, so retain the original mask without changing its UVs.
  material.onBeforeCompile = shader => {
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',THREE.ShaderChunk.roughnessmap_fragment.replace('texelRoughness.g','texelRoughness.r'))
      .replace('#include <metalnessmap_fragment>',THREE.ShaderChunk.metalnessmap_fragment.replace('texelMetalness.b','texelMetalness.g'));
  };
  material.customProgramCacheKey = () => 'native-arsenal-rg-surface-v1';
}
const modelRequests = new Map(), textureRequests = new Map();
const stockPainted = new WeakSet();
const gltf = new GLTFLoader(), imageLoader = new THREE.TextureLoader();
const caseThemes = new Set(CASES.map(c => c.id));

function loadOnce(key, cache, requests, fetchAsset) {
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  if (!requests.has(key)) {
    const request = Promise.resolve().then(fetchAsset).then(asset => {
      cache.set(key, asset);
      return asset;
    }).finally(() => requests.delete(key));
    requests.set(key, request);
  }
  return requests.get(key);
}

function loadModel(id) {
  if (!Object.prototype.hasOwnProperty.call(MODELS, id)) return Promise.reject(new Error(`Unknown original weapon ${id}`));
  return loadOnce(id, models, modelRequests, async () => (await loadBinaryModel(gltf, MODELS[id])).scene);
}

function loadTexture(key) {
  return loadOnce(key, textures, textureRequests, async () => {
    const texture = await imageLoader.loadAsync(nativeFinishes[key] || TEXTURES[key]);
    texture.colorSpace = key.endsWith('Normal') ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    if (nativeFinishes[key]) texture.flipY = false;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  });
}

// Early GLBs embed the original material's roughness/metalness mask in its
// color slot. Restore the authored paint exactly once before copying a model.
function prepareStock(id) {
  if (!arsenalGun(id)) return;
  const atlas = textures.get('ArsenalFinish');
  models.get(id).traverse(node => {
    if (!node.isMesh) return;
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (stockPainted.has(material)) continue;
      stockPainted.add(material);
      const mask = material.map;
      if (mask) {
        mask.colorSpace = THREE.NoColorSpace;
        material.roughnessMap = material.metalnessMap = mask;
      }
      material.map = atlas;
      material.roughness = material.metalness = 1;
    }
  });
}

export async function prepareWeaponArt(id, skin = 'default', {packed = false} = {}) {
  const jobs = [];
  if (id !== 'Knife') {
    jobs.push(loadModel(id));
    if (arsenalGun(id)) jobs.push(loadTexture('ArsenalFinish'));
    if (packed && id !== 'Pistol' && id !== 'Carbine') {
      jobs.push(loadTexture(arsenalGun(id) ? 'ArsenalTuned' : 'WonderTuned'));
    }
  }
  const theme = finishInfo(skin)?.theme;
  if (caseThemes.has(theme)) jobs.push(loadTexture(theme));
  await Promise.all(jobs);
  prepareStock(id);
}

let loading;
export function loadAssets(onProgress = () => {}) {
  if (loading) return loading;
  const textureKeys = ['ResidentCotton','ResidentLeather','ResidentPallor','ResidentWound','StalkerDermis',
    'StalkerDermisNormal', ...Object.keys(nativeFinishes), ...caseThemes];
  const jobs = [...Object.keys(MODELS).map(id => () => loadModel(id)),
    ...textureKeys.map(key => () => loadTexture(key))];
  let cursor = 0, completed = 0, failure;
  const worker = async () => {
    while (!failure && cursor < jobs.length) {
      const job = jobs[cursor++];
      try {
        await job();
        completed++;
        onProgress(completed / jobs.length, `Loading original assets ${completed}/${jobs.length}`);
      } catch (error) {
        failure = error;
      }
    }
  };
  loading = Promise.all(Array.from({length: 4}, worker)).then(() => {
    if (failure) throw failure;
    for (const id of Object.keys(MODELS)) prepareStock(id);
    onProgress(1, 'Original art ready');
  }).catch(error => {
    loading = null;
    throw error;
  });
  return loading;
}

function finishInfo(skin) {
  if (!skin || skin === 'default' || skin === 'stock') return null;
  if (typeof skin === 'string') return { theme: skin, rarity:3, pattern:0, wear:.04 };
  const collection = skin.collection ?? skin.Collection ?? skin.caseIndex ?? 0;
  return { theme: skin.theme || CASES[typeof collection === 'number'?collection:CASES.findIndex(c=>c.id===collection)]?.id || collection,
    rarity:skin.rarity ?? skin.Rarity ?? 2, pattern:skin.pattern ?? skin.seed ?? skin.Pattern ?? 0, wear:skin.wear ?? skin.Wear ?? .04 };
}
function skinMaterial(original,skin,ownedTextures,id,packed) {
  const material = original.clone(), f = finishInfo(skin);
  if(arsenalGun(id))nativeSurfaceChannels(material);
  if(packed&&id!=='Pistol'&&id!=='Carbine')material.map=textures.get(arsenalGun(id)?'ArsenalTuned':'WonderTuned')||material.map;
  if (f && textures.has(f.theme)) {
    const map = textures.get(f.theme).clone();map.needsUpdate=true;map.flipY=false;
    map.offset.set((f.pattern*.00061803399)%1,.13);map.repeat.set(2,2);ownedTextures.push(map);
    material.map=map;material.color.setRGB(1-.25*f.wear,1-.25*f.wear,1-.25*f.wear);
    material.metalness=.22+.1*f.rarity;material.roughness=.2+.65*f.wear;
    material.roughnessMap=null;material.metalnessMap=null;
  }
  return material;
}
export function createGun(id='Pistol',skin='default',{packed=false}={}) {
  const original=models.get(id);
  if (!original) throw new Error(`Original weapon ${id} has not loaded`);
  const group=new THREE.Group();group.name=id;
  const model=original.clone(true), ownedTextures=[], materials=[];
  model.traverse(child=>{if(child.isMesh){
    child.castShadow=true;child.receiveShadow=true;
    child.material=Array.isArray(child.material)?child.material.map(m=>skinMaterial(m,skin,ownedTextures,id,packed)):skinMaterial(child.material,skin,ownedTextures,id,packed);
    materials.push(...(Array.isArray(child.material)?child.material:[child.material]));
  }});
  group.add(model);const bounds=new THREE.Box3().setFromObject(group);
  const muzzle=new THREE.Object3D();muzzle.name='Muzzle';muzzle.position.set(0,Math.max(.045,bounds.max.y*.75),bounds.min.z-.008);group.add(muzzle);
  group.userData.muzzle=muzzle;group.userData.muzzlePosition=muzzle.position;
  group.userData.action=model.getObjectByName('Action');
  group.userData.dispose=()=>{materials.forEach(m=>m.dispose());ownedTextures.forEach(t=>t.dispose());};
  return group;
}

const V = ([x,y,z]) => new THREE.Vector3(y*.01,z*.01,x*.01);
function loft(rings,sides=14) {
  const positions=[],uv=[],indices=[];
  for(let j=0;j<rings.length;j++)for(let i=0;i<=sides;i++) {
    const [z,d,w,x=0,y=0]=rings[j],a=Math.PI*2*i/sides;
    positions.push((y+w*Math.sin(a))*.01,z*.01,(x+d*Math.cos(a))*.01);
    uv.push(i/sides,z*.025);
  }
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++) {
    const a=j*(sides+1)+i,b=a+sides+1;indices.push(a,a+1,b+1,a,b+1,b);
  }
  for(const top of [false,true]) {
    const j=top?rings.length-1:0,[z,d,w,x=0,y=0]=rings[j];
    const c=positions.length/3;positions.push(y*.01,z*.01,x*.01);uv.push(.5,.5);
    for(let i=0;i<sides;i++){const a=j*(sides+1)+i;indices.push(...(top?[c,a,a+1]:[c,a+1,a]));}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
function rod(a,b,r0,r1,sides=7) {
  const A=V(a),B=V(b),dir=B.clone().sub(A);
  const g=new THREE.CylinderGeometry(r1*.01,r0*.01,dir.length(),sides,1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));g.translate(...A.add(B).multiplyScalar(.5).toArray());return g;
}
function ellipsoid(center,radii,segments=12) {
  const g=new THREE.SphereGeometry(1,segments,8);g.scale(radii[1]*.01,radii[2]*.01,radii[0]*.01);g.translate(...V(center).toArray());return g;
}
function patch(a,b,c) {
  const g=new THREE.BufferGeometry(),pts=[...V(a).toArray(),...V(b).toArray(),...V(c).toArray()];
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,.5,1],2));g.computeVertexNormals();return g;
}
function colored(g,color) {
  // Only the triangular cloth patches lack indices. Keep the shared vertices
  // of every other shape, including the UV seams and authored normals.
  if (!g.index) g.setIndex([0,1,2]);
  const c=new THREE.Color(color),rgb=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<rgb.length;i+=3){rgb[i]=c.r;rgb[i+1]=c.g;rgb[i+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));return g;
}
function meshFrom(parts,material) {
  const pieces=parts.map(([g,c])=>colored(g,c));
  const geometry=mergeGeometries(pieces,false);
  pieces.forEach(g=>g.dispose());
  return new THREE.Mesh(geometry,material);
}
function makeBone(parent,name,x,y,z) {const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);return b;}

// Each part is authored in its joint's local coordinates. A single weight of
// one reproduces that rigid transform exactly, including the head and eyes.
// Grouping by surface keeps the draw count independent of the joint count.
function packFigure(group,materials) {
  const bones=[], pieces=materials.map(()=>[]), meshes=[];
  group.traverse(node=>{if(node.isMesh)meshes.push(node);});
  for (const mesh of meshes) {
    const bone=mesh.parent.name;
    if (!bones.includes(bone)) bones.push(bone);
    const joint=bones.indexOf(bone), g=mesh.geometry;
    const indices=new Uint8Array(g.attributes.position.count*4), weights=new Uint8Array(indices.length);
    for (let i=0;i<indices.length;i+=4) {indices[i]=joint;weights[i]=255;}
    g.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
    g.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4,true));
    pieces[materials.indexOf(mesh.material)].push(g);
    mesh.removeFromParent();
  }
  const geometry=mergeGeometries(pieces.flat(),false);
  let offset=0;
  for (const [materialIndex,parts] of pieces.entries()) {
    const count=parts.reduce((total,part)=>total+part.index.count,0);
    geometry.addGroup(offset,count,materialIndex);
    offset+=count;
    parts.forEach(g=>g.dispose());
  }
  return {group,bones,materials,geometry};
}

function buildZombie(variant='normal',seed=1) {
  variant=String(variant).toLowerCase();const stalker=variant==='stalker',carrier=variant==='carrier',boss=variant==='boss';
  const style=Math.abs(Math.floor(seed))%8;
  const coat=['#772f33','#846648','#3f776f','#6d6253','#c5b899','#58635c','#434c56','#536d7c'][style];
  const skin=stalker?'#cbd9df':['#98997b','#928462','#979276','#7e8b83','#99816a','#7d9992','#8a8971','#a19379'][style];
  const pants=stalker?skin:['#383949','#3d575e','#736758','#434950','#483e3b','#424a4b','#414140','#515961'][style];
  const dark='#333b37',leather='#514031',pallor=stalker?'#dde4e8':'#b9af8f',blood='#53131a',hair='#343128',brass='#b78e4e';
  const materials=[];
  const mat=(texture,extra={})=>{const m=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,map:textures.get(texture)||null,roughness:.82,metalness:0,side:THREE.DoubleSide,...extra});materials.push(m);return m;};
  const dermis=mat(stalker?'StalkerDermis':'ResidentPallor',stalker?{normalMap:textures.get('StalkerDermisNormal')||null,normalScale:new THREE.Vector2(.35,.35)}:{});
  const fabric=stalker?dermis:mat('ResidentCotton'),bootMat=stalker?dermis:mat('ResidentLeather');
  const eyeMat=mat(null,{emissive:stalker?0x7bb6c7:carrier?0x739b18:boss?0xb72b1f:0x756339,emissiveIntensity:1.2,roughness:.24});
  const group=new THREE.Group();group.name=variant;group.scale.set(stalker?.92:carrier?1.15:1.02,1.06+(style%3)*.015,stalker?.94:carrier?1.18:1.02);
  const hips=makeBone(group,'Hips',0,.83,0),torso=makeBone(hips,'Torso',0,.06,0),head=makeBone(torso,'Head',0,.51,0);
  const pelvisR=stalker?[[-6,7,10],[-2,10,14],[5,10,15],[11,8,12]]:[[-5,10,16.5],[1,12.6,18.4],[9,11.3,16],[12,10.6,16]];
  const waist=[[loft(pelvisR),pants]];
  if(!stalker){waist.push([loft([[7,11.8,17.5],[10.7,11.45,17.2]]),leather],[rod([11.7,-2.4,9.2],[11.7,2.4,9.2],1.55,1.55,4),brass]);}
  hips.add(meshFrom(waist,fabric));
  const chestR=stalker?[[-3,9,11],[6,10,12],[14,8.5,10],[23,10,13],[34,14,20,-1],[41,12,21,-1],[46,8,14],[49,5,6,2]]:[[-2,11.3,16],[5,12,17.3],[20,13.1,18,-.5],[31,14,22,-.1],[42,12.8,22.5,-1],[48,10.4,16.1,-.4],[51,6.7,7.8]];
  const chest=[[loft(chestR,stalker?20:14),stalker?skin:coat]];
  if(stalker){for(const side of [-1,1])for(let r=0;r<5;r++)chest.push([rod([9,side*2,24+2.7*r],[-.2,side*(13+r),28+2.5*r],.82,1.4),pallor]);}
  else{
    chest.push([patch([7.7,-6,50.7],[8.3,5.4,49.9],[13.1,1.1,34.8]),'#b1a17a'],[rod([12,.6,3],[13.9,1.2,35.6],.5,.62),dark]);
    for(let i=0;i<4;i++)chest.push([rod([12.5+.35*i,1.1,7+7.2*i],[13.1+.35*i,1.1,7+7.2*i],.53,.53),brass]);
    for(const s of [-1,1]){
      chest.push([patch([7.7,-7.2*s,51.6],[10.4,-11*s,45.4],[13.4,-1*s,37.4]),'#7d9784']);
      chest.push([patch([13.5,3.3*s,32],[11.6,11.3*s,32],[12,9.9*s,25]),dark]);
    }
    chest.push([rod([13.1,4.6,36.6],[11.9,10.6,36.6],1.04,1.04,4),brass],[patch([12.5,-5.7,15.3],[13.05,-3.8,18.1],[12.49,-6,17.8]),blood]);
  }
  if(carrier){for(let i=0;i<10;i++){const a=i*2.4,k=i%3;chest.push([ellipsoid([-11+5*Math.cos(a),Math.sin(a)*(13+k*2),2+i*2.8],[(19+k*4)*.5,(18+k*3)*.5,(19+k*4)*.5]),i%3?'#718c25':'#94701a']);}for(const s of [-1,1])chest.push([ellipsoid([8,8*s,5],[9.5,8.5,10.5]),'#718923'],[ellipsoid([15,11*s,10],[5,5,5.5]),'#b3a333']);}
  if(boss)for(const s of [-1,1]){chest.push([rod([-9,s*13,35],[-13,s*27,55],4.5,.3,8),'#7a6b4b']);for(let i=0;i<4;i++)chest.push([rod([14,s*(4+i*4),19+i*3],[15,s*(7+i*4),31+i*2],1.3,1.5),brass]);}
  torso.add(meshFrom(chest,fabric));
  const skullR=stalker?[[-5,5,5],[1,6,6],[5,6.9,7.1],[9,9,8.5],[14,9,8.4],[17.8,8.9,8.3,-1.4],[19.8,7.7,7.1,-2.6],[21.1,4.6,4.2,-3.2],[21.5,1,1,-3.4]]:[[1.5,4.5,4.8,3],[3,7.4,7.6,2.2],[7,8.7,9.3,1],[12.2,10.1,10.1],[18.2,10.3,9.7,-.3],[23.4,9,8.1,-1],[25.3,5,5.4,-1.3]];
  const skull=[[loft([[-5,5.5,6,-2],[0,6.1,6.5,-1],[4,6,6]]),skin],[loft(skullR,20),skin]];
  if(!stalker)skull.push([loft([[20.7,9.5,9.45,-1.3],[23.8,9,8,-1.5],[25.8,5.7,5.9,-1.6],[26.2,2.6,3.1,-2.2]],15),hair],[loft([[9,3.2,5,-6],[15,5,9,-4.9],[22.4,6.6,9.5,-3.1]],13),hair]);
  for(const s of [-1,1]){
    skull.push([ellipsoid([-.4,s*9.4,12],[2,1.5,3]),skin],[ellipsoid([8.8,s*4.3,14.5],[1.6,3.5,2.6]),'#272b27'],[rod([10.05,s*1.4,15.68],[8.05,s*7.2,16.4],.8,1),pallor],[patch([9.6,s*3.4,12.6],[7.9,s*7.2,13.7],[8.6,s*5.8,10.2]),'#603d35']);
  }
  skull.push([loft([[10.1,1,2.4,10.1],[11.2,1.8,2,10.6],[15.7,.55,1,9.9]],7),pallor],[ellipsoid([9.5,0,7],[1.1,4.1,2.5]),'#371d20']);
  for(let i=0;i<5;i++)skull.push([rod([10.35,-3+i*1.4,8],[10.45,-3+i*1.4,6.1],.5,.38,5),'#cdbd94']);
  if(style%3===0)skull.push([rod([10.2,-5.5,12],[9.8,-4.7,6],.8,.3),blood]);
  head.add(meshFrom(skull,dermis));
  const eyes=[];for(const s of [-1,1])eyes.push([ellipsoid([10,s*4,14.6],[.65,1.45,.65]),stalker?'#ddf4fb':carrier?'#a1cd53':'#e4c77e']);head.add(meshFrom(eyes,eyeMat));
  for(const side of [-1,1]){
    const name=side<0?'left':'right',arm=makeBone(torso,name+'Arm',side*.21,.42,-.006),elbow=makeBone(arm,name+'Elbow',0,-.29,0),hand=makeBone(elbow,name+'Hand',0,-.25,0);
    const leg=makeBone(hips,name+'Leg',side*.091,0,0),knee=makeBone(leg,name+'Knee',0,-.413,0),foot=makeBone(knee,name+'Foot',0,-.354,0);
    const upperR=stalker?[[-30,3.2,3],[-23,3.6,3.9,-.4],[-13,4.95,4.5,1],[-6,5.9,5.2],[0,6.7,6.6],[4,4.8,4.8]]:[[-30.5,4.8,4.5],[-25,5.2,5.3],[-12,5.2,5.7,-.6],[-3,6.5,6.5],[2.5,4,4]];
    const upper=[[loft(upperR),skin]];if(!stalker){const cuff=side<0?-17:-22.5;upper.push([loft([[cuff,6.2,6.5],[cuff+2,6.8,7],[-9,7.3,7.9,-.5],[-1,7.5,7.6],[3.7,4.6,4.7]],11),coat]);}
    arm.add(meshFrom(upper,dermis));
    elbow.add(meshFrom([[loft(stalker?[[-29,2.4,2.8],[-19,2.8,3.1],[-10,3.8,3.9,1],[-4,4.3,4],[1,3,3]]:[[-26,3.5,3.3],[-21,3.4,3.8],[-13,4.5,4.7],[-5.4,5.4,5.15,-.8],[1,4.5,4.5]],12),skin],[rod([3.55,1,-21],[4.55,1.6,-9],.3,.65),pallor]],dermis));
    const palm=[[loft([[-9.2,2.55,4.3,1.4],[-5,3,4.75,1.1],[-.8,2.6,3.4],[1.2,2.4,2.8]],9),skin]];
    for(let i=0;i<4;i++){const y=(i-1.5)*2.02*side,l=i===3?4.2:i===1?6:5.2;const a=[1.3,y,-8],b=[2.35,y*1.12,-8-l*.66],c=[3.8,y*1.1,-8-l];palm.push([rod(a,b,1.05,.9),skin],[rod(b,c,.91,.6),pallor]);if(stalker)palm.push([rod(c,[c[0]+2,c[1],c[2]-2.7],.55,.05),'#35363e']);}
    palm.push([rod([1.7,-2.6*side,-3],[3.4,-5.7*side,-6.1],1.45,1.07),skin],[rod([3.4,-5.7*side,-6.1],[5.2,-6.2*side,-8.3],1.08,.67),pallor]);hand.add(meshFrom(palm,dermis));
    leg.add(meshFrom([[loft(stalker?[[-41,3.8,4],[-33,4.3,4.6,1],[-19,6.3,6.1,1.5],[-7,7.2,7.7,-1],[0,6.5,7]]:[[-42.4,6.7,6.8],[-34,7.1,7.3,1],[-22,8.9,8.9,.4],[-6,10.4,9.9],[2,9.2,8.7]],12),pants]],fabric));
    knee.add(meshFrom([[loft(stalker?[[-35,2.8,2.7],[-25,3.3,3.3,-.6],[-14,5,4.1,-1.7],[-5,4.3,4.5],[0,4.2,4.1]]:[[-35,6.8,7],[-27,6.3,6.5,-.5],[-15,7.7,7.6,-1.1],[-6,7.1,7.3,-.6],[2,6.25,6.6]],12),pants]],fabric));
    const shoe=stalker?[[ellipsoid([4,0,-2],[8.5,4.1,3]),skin]]:[[loft([[-5.2,13,6.7,4.3],[-3.3,14.3,7.15,4.7],[-2.1,14.25,7.11,4.7]],12),'#2a2825'],[loft([[-2.2,14.1,7.1,4.75],[1,13.6,6.85,4.1],[3.5,10,6.4,1.8],[7.3,6.1,6,-1.3]],12),leather]];
    foot.add(meshFrom(shoe,bootMat));arm.rotation.x=-.18;elbow.rotation.x=-.15;
  }
  group.userData.variant=variant;
  return packFigure(group,materials);
}

// The figures have one rigid joint per vertex. Upload the small set of joint
// transforms directly, avoiding four bone-texture lookups and weighted matrix
// blending per vertex. Three's skeleton still handles bounds and shadow passes.
function rigidSkin(mesh) {
  const {bones}=mesh.skeleton;
  const matrices=bones.map(()=>new THREE.Matrix4());
  let lastFrame=-1;
  mesh.onBeforeRender=renderer=>{
    if (lastFrame===renderer.info.render.frame) return;
    lastFrame=renderer.info.render.frame;
    for (let i=0;i<bones.length;i++) matrices[i].multiplyMatrices(mesh.bindMatrixInverse,bones[i].matrixWorld);
  };
  for (const material of mesh.material) {
    material.customProgramCacheKey=()=>`rigid-figure-${bones.length}`;
    material.onBeforeCompile=shader=>{
      shader.uniforms.figureJoints={value:matrices};
      shader.vertexShader=shader.vertexShader
        .replace('#include <skinning_pars_vertex>',`uniform mat4 figureJoints[${bones.length}];`)
        .replace('#include <skinbase_vertex>', 'mat4 joint = figureJoints[int(skinIndex.x)];')
        .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(joint) * objectNormal;')
        .replace('#include <skinning_vertex>', 'transformed = (joint * vec4(transformed, 1.0)).xyz;');
    };
  }
}

// The anatomy is built once for each appearance. Spawned actors share the
// immutable geometry, while their pose and status-tint materials stay private.
export function createZombie(variant='normal',seed=1,options={}) {
  variant=String(variant).toLowerCase();
  const style=Math.abs(Math.floor(Number(seed)||0))%8,key=variant+style;
  const authored=authoredTemplate(variant,seed,options);
  if(!authored&&!zombieTemplates.has(key))zombieTemplates.set(key,buildZombie(variant,style));
  const template=authored||zombieTemplates.get(key), group=template.group.clone(true);
  const part=name=>group.getObjectByName(name);
  const materials=(authored?[authored.material]:template.materials).map(material=>material.clone());
  const mesh=new THREE.SkinnedMesh(template.geometry,materials);
  const skeleton=new THREE.Skeleton(template.bones.map(part),template.bones.map(()=>new THREE.Matrix4()));
  mesh.bind(skeleton,new THREE.Matrix4());
  if(template.bones.length<=42)rigidSkin(mesh);
  // Cover the full stride, crawl, strike and fall. A bind-pose sphere can clip
  // limbs at the edge of either eye, and per-frame vertex bounds are expensive.
  mesh.boundingSphere=authored?new THREE.Sphere(new THREE.Vector3(),authored.poseRadius):new THREE.Sphere(new THREE.Vector3(0,.6,0),2.3);
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  group.userData.dispose=()=>{skeleton.dispose();materials.forEach(material=>material.dispose());};
  const appendages=(authored?.sprites||[]).map(([name,motion])=>[part(name),motion]);
  const rest=authored?skeleton.bones.map(bone=>({bone,position:bone.position.clone(),rotation:bone.quaternion.clone(),scale:bone.scale.clone()})):null;
  const rig={group,mesh,authored:!!authored,creature:authored?.id,anatomyBounds:authored?.anatomyBounds,sprites:authored?.sprites||[],
    animateAppendages:appendages.length?(time,state)=>animateAppendages(appendages,time,{...state,creature:authored.id}):null,
    resetPose:rest?()=>{for(const {bone,position,rotation,scale} of rest){bone.position.copy(position);bone.quaternion.copy(rotation);bone.scale.copy(scale);}}:null,
    head:part('Head'),torso:part('Torso'),hips:part('Hips'),
    limbs:{leftArm:part('leftArm'),rightArm:part('rightArm'),leftLeg:part('leftLeg'),rightLeg:part('rightLeg')},
    elbows:{left:part('leftElbow'),right:part('rightElbow')},knees:{left:part('leftKnee'),right:part('rightKnee')}};
  rig.animateCreature=authored?state=>animateCreature(rig,state):null;
  return rig;
}

export function createKnife(finish='default') {
  finish ||= 'default';
  const shape=Math.max(0,Math.min(5,typeof finish==='object'?(finish.shape??finish.Shape??0):0));
  const lengths=[26,28,24,23,30,27],back=[2.2,1.5,3.8,2.4,1,3.2],tip=[.6,-.5,2.8,-4.2,0,1.4],belly=[-1.5,-1.8,-3.9,-.55,-1,-3.1];
  const group=new THREE.Group(),flat=[],bevel=[];
  const knifeV=([x,y,z])=>[y*.01,z*.01,-x*.01];
  const face=(points,triangles)=>{const p=[],uv=[];for(const i of triangles){p.push(...knifeV(points[i]));uv.push(points[i][0]/21,(points[i][2]+4)/8);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;};
  for(const s of [-1,1]){
    const base=[5,s*.22,2.2],shoulder=[shape===2?21:17,s*.2,back[shape]],point=[lengths[shape],0,tip[shape]],nose=[16.6,s*.54,0],ridge=[5,s*.66,.1],curve=[shape===3?13:16.5,0,belly[shape]],heel=[5,0,-1.9];
    flat.push(face([base,shoulder,point,nose,ridge],[0,1,4,1,3,4,1,2,3]));bevel.push(face([ridge,nose,point,curve,heel],[0,1,4,1,3,4,1,2,3]));
  }
  const owned=[],steel=new THREE.MeshStandardMaterial({color:0x767c80,metalness:.88,roughness:.22,side:THREE.DoubleSide}),enamel=skinMaterial(steel,finish,owned),edge=new THREE.MeshStandardMaterial({color:0xc2c9cc,metalness:.95,roughness:.14,side:THREE.DoubleSide}),leather=new THREE.MeshStandardMaterial({color:0x49372b,roughness:.77}),brass=new THREE.MeshStandardMaterial({color:0x9d8149,metalness:.74,roughness:.3});
  for(const [gs,material] of [[flat,enamel],[bevel,edge]]){const merged=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());group.add(new THREE.Mesh(merged,material));}
  const cylinder=(z,length,radius,material)=>{const g=new THREE.CylinderGeometry(radius,radius,length,12);g.rotateX(Math.PI/2);g.translate(0,0,z);group.add(new THREE.Mesh(g,material));};
  cylinder(.015,.13,.016,leather);for(let i=0;i<8;i++)cylinder(.077-i*.015,.002,.017,brass);cylinder(-.046,.009,.03,brass);cylinder(.085,.009,.019,brass);
  group.name='Knife';group.userData.dispose=()=>{group.traverse(n=>{if(n.isMesh)n.geometry.dispose();});[steel,enamel,edge,leather,brass].forEach(m=>m.dispose());owned.forEach(t=>t.dispose());};return group;
}

export function getOriginalTexture(key) { return textures.get(key); }
