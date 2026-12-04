import * as THREE from 'three';
import { loadCatalog, loadLibraryModel, fitForDisplay } from './model-library.js';
import { RAIL, LINE_COLORS, carCenter, gangwayCenter } from './metro-rail.js';

// Bake each colored assembly once. Every visible consist instances the same
// eight car bodies, windows, cabs, door leaves and seven articulated gangways.
function assembly(parts) {
  const cube = new THREE.BoxGeometry(), p = cube.attributes.position, n = cube.attributes.normal;
  const points = [], normals = [], colors = [], indices = [], tint = new THREE.Color();
  for (const [x,y,z,w,h,d,color] of parts) {
    tint.setHex(color);
    const offset = points.length / 3;
    for (let i=0;i<p.count;i++) {
      points.push(x+w*p.getX(i),y+h*p.getY(i),z+d*p.getZ(i));
      normals.push(n.getX(i),n.getY(i),n.getZ(i)); colors.push(tint.r,tint.g,tint.b);
    }
    for (const i of cube.index.array) indices.push(i+offset);
  }
  cube.dispose();
  const g = new THREE.BufferGeometry();
  for (const [key,a] of [['position',points],['normal',normals],['color',colors]])
    g.setAttribute(key,new THREE.Float32BufferAttribute(a,3));
  g.setIndex(indices);
  return g;
}

function coachGeometry() {
  const steel=0xb2bfc3, liner=0xcac9b6, sill=0x55656b, seat=0x5d7d82;
  const shell=[[0,-.07,0,12.82,.14,2.92,0x67777a],[0,2.39,0,12.82,.23,2.92,steel],
    [0,2.25,0,11.96,.04,.14,0xf7e9af],[0,-.41,0,8.3,.54,2.11,0x24333a]];
  const stripe=[], glass=[];
  for (const s of [-1,1]) {
    const z=s*1.40;
    shell.push([0,2.16,z,12.82,.26,.12,liner]);
    for (const [a,b] of [[-6.41,-4.18],[-1.78,1.78],[4.18,6.41]]) {
      const x=(a+b)/2, w=b-a;
      shell.push([x,.48,z,w,.96,.12,steel],[x,1.98,z,w,.16,.13,steel],
        [a+.06,1.44,z,.12,.98,.13,sill],[b-.06,1.44,z,.12,.98,.13,sill],
        [x,.46,s*1.13,w-.28,.15,.37,seat],[x,.72,s*1.31,w-.28,.46,.12,seat]);
      glass.push([x,1.45,z,w-.24,.90,.025,0xb1d0d0]);
      stripe.push([x,.87,s*1.468,w,.105,.02,0xffffff]);
    }
    for (const x of [-3.9,-1.96,1.96,3.9]) shell.push([x,1.1,s*.91,.035,2.1,.035,steel]);
    for (const e of [-1,1]) shell.push([e*6.36,1.07,s*1.09,.10,2.14,.72,liner],
      [e*4.6,-.55,s*1.02,1.55,.64,.28,0x293337]);
  }
  return {
    shell:assembly(shell), stripe:assembly(stripe), glass:assembly(glass),
    leaf:assembly([[0,.49,0,1.2,.98,.085,steel],[0,1.98,0,1.2,.12,.085,steel],
      [-.555,1.45,0,.09,.95,.085,sill],[.555,1.45,0,.09,.95,.085,sill],
      [0,1.44,0,1.03,.92,.035,0x80a1a4]]),
    gangway:assembly([[0,-.055,0,1.39,.11,1.94,0x526265],[0,1.12,-.98,1.3,2.24,.12,0x354345],
      [0,1.12,.98,1.3,2.24,.12,0x354345],[0,2.2,0,1.4,.12,2.05,sill]]),
    gate:assembly([[-.64,.95,0,.055,1.88,.73,0x92a6a7],[.64,.95,0,.055,1.88,.73,0x92a6a7]]),
    cab:assembly([[0,.5,0,.14,1,2.9,steel],[0,1.52,0,.14,1.05,2.68,0x4e737b],
      [0,2.2,0,.14,.31,2.9,steel],[0,.72,-1,.18,.13,.31,0xffedb1],[0,.72,1,.18,.13,.31,0xffedb1]]),
  };
}

export class CoachFleet {
  constructor(scene,worldVersion=3) {
    this.worldVersion=worldVersion;
    this.scene=scene; this.geometry=coachGeometry(); this.transform=new THREE.Matrix4(); this.models=[];
    this.finish=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x242a2c});
    this.window=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.21,depthWrite:false});
    this.stripes=LINE_COLORS.map(color=>new THREE.MeshLambertMaterial({color,emissive:color,emissiveIntensity:.24}));
  }

  async loadStraps(){
    if(this.loadingStraps||this.strapTemplate||this.closed)return;
    this.loadingStraps=true;
    this.strapController=new AbortController();
    try{
      const catalog=await loadCatalog();
      const row=catalog.Transit?.find(model=>model.name==='CommuterStrapRail');
      if(!row||this.closed)return;
      const root=await loadLibraryModel(row,{signal:this.strapController.signal});
      if(this.closed){root.userData.dispose();return;}
      this.strapSource=root;
      this.strapTemplate=fitForDisplay(root,[2.02,.67,.06],1);
      this.strapTemplate.updateMatrixWorld(true);
      for(const model of this.models)this.mountStraps(model);
    }catch(error){
      // A failed detail download leaves the existing car and boarding usable.
    }finally{this.loadingStraps=false;}
  }

  mountStraps(model){
    if(!this.strapTemplate||model.straps)return;
    model.straps=true;
    const pose=new THREE.Matrix4(),placement=new THREE.Matrix4();
    this.strapTemplate.traverse(part=>{
      if(!part.isMesh)return;
      const straps=new THREE.InstancedMesh(part.geometry,part.material,RAIL.cars*6);
      let index=0;
      for(let i=0;i<RAIL.cars;i++)for(const side of [-1,1])for(const u of [-4.82,0,4.82]){
        placement.makeTranslation(carCenter(i)+u,1.65,side*.74);
        straps.setMatrixAt(index++,pose.multiplyMatrices(placement,part.matrixWorld));
      }
      straps.computeBoundingSphere();model.group.add(straps);
    });
  }

  make() {
    const group=new THREE.Group(), cars=Array.from({length:RAIL.cars},(_,i)=>carCenter(i));
    const ways=cars.slice(1).map((_,i)=>gangwayCenter(i));
    const repeated=(geometry,material,centers)=>{
      const mesh=new THREE.InstancedMesh(this.geometry[geometry],material,centers.length);
      centers.forEach(([x,y,z],i)=>mesh.setMatrixAt(i,this.transform.makeTranslation(x,y,z)));
      mesh.computeBoundingSphere(); group.add(mesh); return mesh;
    };
    const centers=cars.map(x=>[x,0,0]), leaves=[], gates=[];
    repeated('shell',this.finish,centers); repeated('glass',this.window,centers);
    const stripe=repeated('stripe',this.stripes[0],centers);
    repeated('gangway',this.finish,ways.map(x=>[x,0,0]));
    repeated('cab',this.finish,[[cars[0]-6.4,0,0],[cars[cars.length-1]+6.4,0,0]]);
    for (const side of [-1,1]) {
      for (const leaf of [-1,1]) {
        const locations=cars.flatMap(x=>[-1,1].map(end=>[x+end*RAIL.doorCenter+leaf*.6,0,side*1.45]));
        leaves.push({mesh:repeated('leaf',this.finish,locations),side,leaf});
      }
      gates.push({side,mesh:repeated('gate',this.finish,ways.map(x=>[x,0,side*.375]))});
    }
    this.scene.add(group);
    const model={group,stripe,leaves,gates,train:null,openings:Array(7).fill(-1)};
    this.models.push(model);
    if(this.worldVersion===4){
      if(this.strapTemplate)this.mountStraps(model);
      else if(typeof document!=='undefined')this.loadStraps();
    }
    return model;
  }

  render(trains) {
    for (const model of this.models) {
      model.group.visible=trains.includes(model.train);
      if (!model.group.visible) model.train=null;
    }
    for (const train of trains) {
      const model=this.models.find(m=>m.train===train)||this.models.find(m=>m.train===null)||this.make();
      model.group.visible=true; model.train=train;
      model.stripe.material=this.stripes[train.line.id%this.stripes.length];
      const p=train.pose;
      model.group.position.set(p.x,p.y,p.z); model.group.rotation.y=train.line.axis==='z'?-Math.PI/2:0;
      for (const {mesh,side,leaf} of model.leaves) mesh.position.x=side===p.face?leaf*1.16*p.open:0;
      for (let i=0;i<train.gangways.length;i++) {
        const open=train.gangways[i];
        if (model.openings[i]===open) continue;
        for (const {mesh,side} of model.gates) {
          mesh.setMatrixAt(i,this.transform.makeTranslation(gangwayCenter(i),0,side*(.375+open*.76)));
          mesh.instanceMatrix.needsUpdate=true;
        }
        model.openings[i]=open;
      }
    }
  }

  dispose() {
    this.closed=true;this.strapController?.abort();this.strapSource?.userData.dispose?.();
    for (const m of this.models) {
      this.scene.remove(m.group);
      m.group.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    }
    for (const g of Object.values(this.geometry)) g.dispose();
    for (const m of [this.finish,this.window,...this.stripes]) m.dispose();
  }
}
