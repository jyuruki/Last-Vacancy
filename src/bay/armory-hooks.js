import * as T from 'three';
import {group,box,cyl,label,dispose} from './kit.js';
import {arms,canBuy,priceLine} from './economy.js';
import {finishFor} from './career.js';
import {gunArt} from './weapon-shapes.js';
import {profiles} from './hook-profiles.js';
import {oak,brass} from './props.js';
import {equipSlot} from './kit-state.js';
import {line,button} from './interface.js';

const H=Math.PI/2;
export const hookPoint=i=>({x:((i%8)-3.5)*1.393,y:2.252-Math.floor(i/8)*.703});
const points=data=>{
  const list=[];
  for(let i=0;i<data.length;i+=2)list.push(new T.Vector2(data[i]/200,data[i+1]/200));
  return list;
};
function inside(path,p){
  let inRing=false;
  for(let i=0,j=path.length-1;i<path.length;j=i++){
    const a=path[j],b=path[i];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<a.x+(b.x-a.x)*(p.y-a.y)/(b.y-a.y))inRing=!inRing;
  }
  return inRing;
}
function addShape(vertices,indices,x,y,loops){
  const outer=[],holes=[];
  for(const path of loops.map(points)){
    if(T.ShapeUtils.area(path)>0)outer.push(path);else holes.push(path);
  }
  // Triangulate the cutouts separately for each disconnected piece.
  for(const ring of outer){
    const gaps=holes.filter(a=>inside(ring,a[0]));
    const triangles=T.ShapeUtils.triangulateShape(ring,gaps);
    const base=vertices.length/3;
    for(const pt of ring)vertices.push(x+pt.x,y+pt.y,0);
    for(const gap of gaps)for(const pt of gap)vertices.push(x+pt.x,y+pt.y,0);
    for(const [a,b,c] of triangles)indices.push(base+a,base+b,base+c);
  }
  const edge=vertices.length/3;
  // A small bevel remains legible at distance on devices where WebGL
  // lines are limited to a single physical pixel.
  for(const path of [...outer,...holes]){
    const head=vertices.length/3,n=path.length;
    for(let i=0;i<n;i++){
      const a=path[(i+n-1)%n],b=path[i],c=path[(i+1)%n];
      const l=1/(a.distanceTo(b)||1),r=1/(b.distanceTo(c)||1);
      const dx=(b.y-a.y)*l+(c.y-b.y)*r,dy=(a.x-b.x)*l+(b.x-c.x)*r;
      const m=Math.min(.017,.0148/(dx*dx+dy*dy||1));
      for(const s of [-1,1])vertices.push(x+b.x+s*dx*m,y+b.y+s*dy*m,.001);
      const p=head+2*i,q=head+2*((i+1)%n);
      indices.push(p,p+1,q,p+1,q+1,q);
    }
  }
  return edge;
}
const red=new T.Color('#ff715f'),blue=new T.Color('#74e2ff'),hotRed=new T.Color('#ff9884'),hotBlue=new T.Color('#c6faff');
export function ghostWall(parent){
  const vertices=[],triangles=[],cells=[];
  for(let i=0;i<arms.length;i++){
    const {x,y}=hookPoint(i),start=vertices.length/3;
    const edge=addShape(vertices,triangles,x,y+.021,profiles[arms[i].sku]);
    cells.push({start,edge,end:vertices.length/3});
  }
  const geo=new T.BufferGeometry();
  const colors=new T.BufferAttribute(new Uint8Array(vertices.length/3*4),4,true);
  colors.setUsage(T.DynamicDrawUsage);geo.setAttribute('color',colors);
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(triangles);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}));
  mesh.material.forceSinglePass=true;parent.add(mesh);
  let count=0;
  function update(index,owned,locked,selected){
    const slot=cells[index],mode=owned?0:(locked?1:2)+(selected?2:0);
    if(slot.mode===mode)return;
    if(slot.mode)count--;
    if(mode)count++;
    slot.mode=mode;mesh.visible=count>0;
    const c=locked?(selected?hotRed:red):(selected?hotBlue:blue);
    const fill=(locked?.065:.31)*(selected?1.45:1);
    for(let i=slot.start;i<slot.end;i++){
      colors.setXYZW(i,c.r,c.g,c.b,owned?0:i<slot.edge?fill:selected?1:.89);
    }
    colors.needsUpdate=true;
  }
  return {mesh,cells,update};
}
export function mountHook(gun){
  gun.rotation.y=H;
  const box=new T.Box3().setFromObject(gun,true),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
  const scale=Math.min(1.08/size.x,.422/size.y,.227/size.z,1.973);
  gun.scale.multiplyScalar(scale);gun.position.copy(center).multiplyScalar(-scale);
  gun.position.y+=.021;return gun;
}
export function gunWall(g,w){
  const a=group(w.fixed,-6.872,0,0,H),hooks=[];
  const rail=group(w.dynamic,-6.658,0,0,H),ghost=ghostWall(rail);
  ghost.mesh.position.z=-.121;
  box(a,0,1.719,0,11.375,2.734,.078,'#26343c');
  for(let i=0;i<33;i++)box(a,0,.43+i*.078,.048,11.334,.029,.037,'#35464b');
  for(let i=0;i<9;i++)box(a,(i-4)*1.393,1.584,.069,.044,2.489,.028,oak);
  label(a,'ARMORY',0,2.938,.069,3.094,.37,'#ffe2ad');
  for(const [i,item] of arms.entries()){
    const {x,y}=hookPoint(i);
    for(const s of [-1,1]){
      const u=x+s*.107;
      cyl(a,u,y-.047,.176,.014,.213,brass,6,1,H);
      box(a,u,y-.025,.281,.024,.064,.024,brass);
    }
    const slot=group(rail,x,y,0);
    label(a,item.name,x,y-.277,.077,1.195,.133,'#f5d59f');
    const owned=()=>g.s.guns.includes(item.sku);
    const focus=w.focus('gun'+item.sku,-6.758,y,-x,()=>item.name,()=>{
      if(!owned())g.inspectWeapon(item);
      else if(g.s.loadout.includes(item.sku))g.loadout(g.s.loadout.indexOf(item.sku));
      else{
        const p=g.open(item.name,{label:'Owned'});
        for(let j=0;j<2;j++)p.body.append(line('Slot '+(j+1),g.gunName(g.s.loadout[j])||'Empty',()=>{
          if(g.panel!==p||!equipSlot(g.s,j,item.sku))return;
          g.save();g.close();g.sound.play('drawer');g.tell(item.name+' equipped');
        },'Equip'));
        p.footer.append(button('Inspect',()=>g.inspectWeapon(item)));
      }
    },{r:2.477,size:.279,sub:()=>owned()?(g.s.loadout.includes(item.sku)?'Equipped':'Equip'):priceLine(g.s,item,[],true)});
    hooks.push({slot,item,focus});
  }
  let rev,cash,xp,cores,paint,lastAim;
  function refresh(){
    const s=g.s;
    if(rev===g.store.rev&&cash===s.cash&&xp===s.xp&&cores===s.parts.core&&paint===g.paintRevision){
      if(lastAim!==g.focus)for(const [i,h] of hooks.entries()){
        if(h.focus===lastAim||h.focus===g.focus)ghost.update(i,h.owned,h.locked,g.focus===h.focus);
      }
      lastAim=g.focus;return;
    }
    rev=g.store.rev;cash=s.cash;xp=s.xp;cores=s.parts.core;paint=g.paintRevision;lastAim=g.focus;
    for(let i=0;i<hooks.length;i++){
      const h=hooks[i],k=h.item.sku,owned=s.guns.includes(k),loose=owned&&!s.loadout.includes(k);
      h.owned=owned;h.locked=!owned&&!!canBuy(s,h.item,[],true);
      ghost.update(i,owned,h.locked,g.focus===h.focus);
      const finish=loose&&finishFor(s,k),sight=s.sights[k]||'Iron';
      if(h.gun&&(!loose||h.gun.userData.finish!==finish||sight!==h.sight)){
        dispose(h.gun);h.gun=null;
      }
      if(loose&&!h.gun){
        h.sight=sight;h.gun=mountHook(gunArt(k,sight,false,finish));
        h.slot.add(h.gun);
      }
    }
  }
  refresh();w.update.push(refresh);
  const peek=w.peek;
  w.peek=(dt,camera)=>{peek?.(dt,camera);refresh();};
  w.solid(-6.716,1.392,0,.384,2.77,11.414,{noSight:true});
}
