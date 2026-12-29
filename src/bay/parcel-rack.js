import * as T from 'three';
import {bake,canvasMat} from './kit.js';
import {crate} from './props.js';
import {product,cartonScale} from './catalogue.js';
import {shelfCell,shelfName,shelfSlots,visitingSlots,rackHit} from './shelf-grid.js';

// One sheet of engraved brass and enamel labels, independent of the stock.
// The label stays on the shelf when the parcel is in the owner's hands.
export function rackLabels(parent){
  const material=canvasMat(512,288,(c,w,h)=>{
    c.textAlign='center';c.textBaseline='middle';c.font='900 31px Bay, sans-serif';
    c.fillStyle='#cda160';c.fillRect(0,0,w,h);
    for(let i=0;i<48;i++){
      const x=i%8*64,y=(i>>3)*48;
      c.fillStyle=i&8?'#25434a':'#244e50';c.fillRect(x+2,y+2,60,44);
      c.fillStyle='#fff0c1';c.fillText(shelfName(i),x+32,y+26,57);
    }
  },{transparent:false,depthWrite:true});
  const pos=[],uv=[],indices=[];
  for(let i=0;i<48;i++){
    const {y,z}=shelfCell(i),u=i%8/8,v=1-(i>>3)/6;
    for(const [a,b] of [[0,0],[0,1],[1,1],[1,0]]){
      pos.push(7.949,y-.036+(.5-b)*.088,z+(.5-a)*.133);
      uv.push(u+a/8,v-b/6);
    }
    const k=i*4;indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);parent.add(new T.Mesh(geo,material));
}

export function cartonBatch(parent,slots){
  if(!slots.length)return;
  const [model]=bake(crate(null,0,0,0)).children;
  const boxes=new T.InstancedMesh(model.geometry,model.material,slots.length);
  boxes.castShadow=true;boxes.receiveShadow=true;boxes.userData.mobile=true;
  const matrix=new T.Matrix4().makeRotationY(-Math.PI/2)
    .scale(new T.Vector3().setScalar(cartonScale));
  const put=(i,slot)=>{
    const {x,y,z}=shelfCell(slot);
    boxes.setMatrixAt(i,matrix.setPosition(x,y,z));
  };
  const end=slots.length-1;
  slots.forEach((slot,i)=>put(i,slot));
  boxes.computeBoundingSphere();
  parent.add(boxes);
  return {boxes,slots,carried:-1,carry(slot){
    const index=Number.isInteger(slot)?slots.indexOf(slot):-1;
    if(index===this.carried)return;
    if(this.carried>=0)put(this.carried,slots[this.carried]);
    if(index>=0)put(index,slots[end]);
    boxes.count=slots.length-(index>=0?1:0);
    boxes.instanceMatrix.needsUpdate=true;
    this.carried=index;
  }};
}

export function stockRack(g,w,s,data,pick,browse){
  const guest=g.net?.guest,slots=guest?visitingSlots(g.net.shared):shelfSlots(data);
  s.rack=cartonBatch(s.root,slots);
  if(guest||!slots.length)return;
  const targets=[];
  for(let i=0;i<slots.length;i++){
    const slot=slots[i],p=shelfCell(slot),item=data.storage[i];
    targets[slot]={slot,id:'parcel:'+slot,x:7.93,y:p.y+.15,z:p.z,title:'Carry · '+shelfName(slot),
      sub:product[item.kind]?.name||'Carton',browse,
      use:()=>{if(w.homeStuff===s&&data.storage[i]===item)pick(item);}};
  }
  w.focus('parcelRack',7.93,1.35,-2.16,'Garage shelves',browse,{owner:'bays',search:5.48,
    trace:(eye,x,y,z,last)=>rackHit(targets,eye,x,y,z,last)});
  s.hot.push('parcelRack');
}
