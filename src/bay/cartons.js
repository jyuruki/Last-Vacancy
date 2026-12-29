import * as T from 'three';
import {group,bake,dispose} from './kit.js';
import {product,cartonScale} from './catalogue.js';
import {crate} from './props.js';
import {furniture} from './furniture.js';
import {liftMotion,liftTime} from './carton-lift.js';
import {clamp,damp} from './math.js';

export function heldCarton(rig){
  const box=bake(crate(rig,0,0,0,cartonScale));
  box.userData.cartonHands=[[],[]];
  gripCarton(box,{pitch:0},1);
  return box;
}

// Hands and parcel share the same frame. The palm centres sit just outside
// the cutouts with the four fingers reaching along each side of the box.
export function gripCarton(box,p,dt,lift,location=p){
  const hands=box.userData.cartonHands,v=box.userData.cradle??=box.position.clone(),walk=p.walk||0,phase=p.phase||0;
  const low=clamp((-p.pitch-.047)/.688),carry=.034*walk;
  v.x=damp(v.x,-.143*low+.018*Math.sin(phase)*walk,12,dt);
  v.y=damp(v.y,.879-.145*low+carry-.009*walk*Math.cos(phase*2),12,dt);
  v.z=damp(v.z,.443-.123*low+.008*walk*Math.cos(phase),12,dt);
  if(lift&&lift.time<liftTime){
    liftMotion(box,hands,v,location,lift);
    return hands;
  }
  box.position.copy(v);box.rotation.y=0;
  for(let i=0;i<2;i++){
    const hand=hands[i];
    hand[0]=v.x+(i?1:-1)*(.341*cartonScale+.035);
    hand[1]=v.y+.306*cartonScale;hand[2]=v.z-.027;
  }
  return hands;
}

// While carrying a carton, a true-size edge drawing at the destination
// preserves the view through the preview. The only solid copy is in hand.
export function parcelGuide(parent,item,h,tint){
  const root=group(parent);
  const outline=new T.LineBasicMaterial({transparent:true,opacity:.77,depthWrite:false});
  outline.color=tint.color;
  if(item.kind==='carton'){
    const spec=product.carton,cube=new T.BoxGeometry(spec.w,spec.h,spec.d);
    const wire=new T.LineSegments(new T.EdgesGeometry(cube),outline);
    wire.position.y=spec.h/2;wire.renderOrder=6;root.add(wire);
    cube.dispose();return root;
  }
  const model=bake(furniture(null,item.kind,0,0,0,0,item.on!==false,h,item));
  model.updateMatrixWorld(true);
  const coords=[],point=new T.Vector3();
  model.traverse(o=>{
    if(!o.isMesh||!o.visible||o.material.transparent||o.material.map)return;
    const edges=new T.EdgesGeometry(o.geometry,34);
    const a=edges.attributes.position;
    for(let i=0;i<a.count;i++){
      point.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);
      coords.push(point.x,point.y,point.z);
    }
    edges.dispose();
  });
  dispose(model);
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const wire=new T.LineSegments(geom,outline);wire.renderOrder=6;root.add(wire);
  return root;
}

export function watchCarton(g,w){
  let last,prior;
  w.update.push(()=>{
    const a=g.net.guest?g.net.actors.get(g.net.hostId):null;
    const held=g.net.guest?a&&!a.away&&a.space==='town'&&a.held:g.activity?.id==='place'&&g.activity.netPose();
    if(g.net.guest)w.homeStuff?.rack?.carry(held==='place'?a.rackSlot:undefined);
    const id=held&&held.startsWith('box:')?held.slice(4):'';
    if(last===id&&prior===w.homeStuff)return;
    if(prior===w.homeStuff&&last)setVisible(w,last,true);
    if(id)setVisible(w,id,false);
    last=id;prior=w.homeStuff;
  });
}
export function setVisible(w,id,visible){
  const s=w.homeStuff,focus=w.objects.get('item:'+id);
  if(!s||focus?.edit?.kind!=='carton')return;
  if(s.things[id])s.things[id].visible=visible;
  focus.disabled=!visible;
  const body=s.blocks.find(b=>b.owner===focus.id);
  if(body)body.disabled=!visible;
}
export const cartonTitle=item=>'Carton · '+(product[item.contents]?.name||'Furniture');
