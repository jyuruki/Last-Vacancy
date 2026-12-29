import {box,group,bake,dispose,v3,shadow} from './kit.js';
import {mix,clamp,dist,wrap} from './math.js';
import {ink} from './props.js';
import {product,cartonScale} from './catalogue.js';
import {parcelGuide} from './cartons.js';
import {Color} from 'three';

function ease(value){
  const t=clamp(value);
  return t*t*(3-2*t);
}
// Take the pose from the carried model after walking sway and wrist height.
// Only the installed item's key and a release point go over the wire.
export function releasePoint(held,id){
  const p=held.getWorldPosition(v3()),f=held.getWorldDirection(v3());
  return {id,x:p.x,y:p.y,z:p.z,rot:Math.atan2(f.x,f.z)};
}
export function landing(from,item){
  const wall=product[item.kind].type==='wall';
  const shift=wall?.184:0;
  const x=item.x+shift*Math.sin(item.rot),z=item.z+shift*Math.cos(item.rot);
  const y=wall?item.y+product[item.kind].h*.44-.114:item.y;
  const flight=clamp(.32+dist(from,{x,z})*.046+(from.y-y)*.055,.346,.567);
  const turn=wrap((item.rot-from.rot)*2)/2;
  return {from,x,y,z,rot:item.rot,turn,flight,packed:item.kind==='carton',wall};
}
// Solve the launch velocity from the endpoints and flight time so the case
// leaves the palms exactly and arrives at the surface under gravity.
export function parcelAt(path,time){
  const {from,x,y,z,flight,rot,turn,packed,wall}=path;
  const t=clamp(time/flight),after=time-flight;
  const touch=clamp(after/.127);
  const lift=wall?0:.025*Math.sin(touch*Math.PI)*(1-touch);
  const growth=packed?1:ease((after-.095)/.248);
  const settle=packed?0:Math.sin(Math.PI*growth)*(wall?.022:.081);
  return {
    x:mix(from.x,x,t),y:mix(from.y,y,t)+4.905*flight*flight*t*(1-t)+lift,z:mix(from.z,z,t),
    rot:rot-turn*(1-ease(t)),tip:-.197*Math.sin(Math.PI*t),
    lid:packed?0:ease(after/.177),flatten:packed?0:ease((after-.121)/.182),growth,settle,
    contact:t>=1,done:after>=(packed?.128:.35)
  };
}
function openingCase(parent){
  const outer=group(parent),body=group(outer),flaps=[];
  body.scale.setScalar(cartonScale);
  box(body,0,.012,0,.68,.022,.532,'#a2643d');
  for(const s of [-1,1]){
    box(body,0,.233,s*.256,.677,.455,.022,'#c79156');
    box(body,s*.327,.233,0,.02,.455,.515,'#c79156');
    box(body,s*.341,.31,0,.012,.047,.167,'#65472e');
    box(body,0,.287,s*.269,.092,.354,.012,'#e9bd7e');
    box(body,.177,.169,s*.276,.194,.116,.008,'#f4e0b3');
    for(let j=0;j<4;j++)box(body,.123+j*.024,.171,s*.283,.012,.063,.009,ink);
  }
  bake(body);
  for(const s of [-1,1]){
    const hinge=group(body,.342*s,.461,0);
    box(hinge,-.171*s,.006,0,.339,.026,.534,'#dfae72');
    box(hinge,-.316*s,.026,0,.046,.012,.534,'#f3d295');
    flaps.push(bake(hinge));
  }
  return {outer,open(p){
    outer.visible=p.flatten<1;
    body.scale.y=cartonScale*(1-.969*p.flatten);
    const angle=p.lid*2.238+p.flatten*.819;
    flaps[0].rotation.z=angle;flaps[1].rotation.z=-angle;
  }};
}
function presentation(g,message){
  const w=g.world;
  if(w?.id!=='town'||!w.homeStuff||!message||typeof message.id!=='string')return;
  const {id,x,y,z,rot}=message;
  if(![x,y,z,rot].every(Number.isFinite))return;
  const focus=w.objects.get('item:'+id),item=focus?.edit;
  if(!item||dist(item,message)>6.8||Math.abs(y-item.y)>3.95||dist(g.p,item)>16)return;
  const stuff=w.homeStuff,thing=stuff.things[id],root=group(stuff.root);
  const path=landing(message,item),paper=path.packed?null:openingCase(root);
  const prop=paper?.outer||thing;
  const tint={color:new Color('#90cfad')},guide=paper&&parcelGuide(root,item,g.homeData(),tint);
  if(guide){guide.position.set(item.x,item.y,item.z);guide.rotation.y=item.rot;}
  const shade=path.wall?null:shadow(root,0,0,.645,.524,item.y+.014);
  // The destination is already saved and solid. This is just presentation.
  // A rebuild, another purchase or a crossing can safely end it at any time.
  let time=0,landed=false;
  focus.disabled=true;
  const state={w,stuff,path,step(dt){
    time+=dt;
    const p=parcelAt(path,time);
    prop.position.set(p.x,p.y,p.z);prop.rotation.set(p.tip,p.rot,0,'YXZ');
    if(shade){
      shade.position.x=p.x;shade.position.z=p.z;shade.rotation.y=p.rot;
      shade.visible=p.y<item.y+.641&&!p.done&&(path.packed||p.flatten<1);
    }
    if(p.contact&&!landed){
      landed=true;
      g.sound.play('thud',clamp(1.4-dist(g.p,item)*.168,.09,1),path.packed?1.15:.92);
      if(!g.net.guest)g.sound.vibrate(path.packed?13:21);
    }
    if(paper){
      paper.open(p);guide.visible=p.growth<.224;
      thing.visible=p.growth>0;
      if(thing.visible){
        thing.scale.setScalar(.183+.817*p.growth);
        thing.position.y=item.y+p.settle;
      }
    }
    if(p.growth>.89&&p.contact)focus.disabled=false;
    return p.done;
  },finish(){
    if(w.homeStuff!==stuff)return;
    thing.visible=true;thing.scale.setScalar(1);thing.position.set(item.x,item.y,item.z);
    thing.rotation.set(0,item.rot,0);focus.disabled=false;
    dispose(root);
  },palms(rig){
    if(time>=.294)return;
    const open=ease(time/.151),rest=ease((time-.103)/.191);
    const hand=parcelAt(path,Math.min(.052,time)*.77);
    const local=rig.rig.worldToLocal(v3(hand.x,hand.y,hand.z));
    if(local.lengthSq()>3.6)return;
    return {hands:[-1,1].map(s=>[
      mix(local.x+s*(.341*cartonScale+.035+.064*open),s*.327,rest),
      mix(local.y+.306*cartonScale+.049*open,.77,rest),
      mix(local.z-.027+.046*open,.036,rest)
    ])};
  }};
  state.step(0);
  return state;
}
export function installUnpacking(g){
  let move;
  function finish(){move?.finish();move=null;}
  g.net.on('parcelDown',msg=>{
    finish();
    if(g.net.guest){
      const a=g.net.actors.get(g.net.hostId);
      if(a&&(a.held==='place'||a.held==='box:'+msg?.id)){a.placing=undefined;a.held='';}
    }
    move=presentation(g,msg);
  });
  g.net.channel('unpacking',{
    pose:(a,rig)=>move&&a.id===g.net.hostId&&!a.held&&!a.seat?move.palms(rig):null,
    closed:finish
  });
  g.systems.push({
    idlePose:(p,rig)=>move&&!g.net.guest&&!p.seat?move.palms(rig):null,
    tick(dt){if(move&&(g.world!==move.w||move.stuff!==g.world.homeStuff||move.step(dt)))finish();},
    enter:finish
  });
}
