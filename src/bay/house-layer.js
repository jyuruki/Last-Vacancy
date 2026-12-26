import {group,bake,dispose} from './kit.js';
import {dist} from './math.js';

// Build the house into a removable set of geometry and registrations.
// Doors still use the town's real interaction and collision indexes. Changing
// the floor plan must not tear down a friend's vehicle, game or order.
export function installLayer(g,world,build){
  const prior=world.houseLayer;
  const doorState=new Map(),gate=prior?.garage;
  if(prior){
    for(const d of prior.doorList){
      doorState.set(d.id,{x:d.x,z:d.z,t:d.t,open:d.open,sign:d.sign,moving:d.moving,auto:d.auto,autoTime:d.autoTime,preview:d.preview});
      d.preview=false;
      if(d.target){d.target.dispose();g.travel.targets.delete(d);}
    }
    if(world.mirrorTarget)world.mirrorTarget.texture.userData.shared=true;
    for(const b of prior.entries)b.removed=true;
    for(const name of prior.names)world.remove(name);
    for(const b of prior.homeStuff?.blocks||[])b.removed=true;
    for(const name of prior.homeStuff?.hot||[])world.remove(name);
    world.moving=world.moving.filter(b=>!b.removed);
    world.portals=world.portals.filter(d=>!prior.doorList.includes(d));
    world.doors=world.doors.filter(d=>!prior.doorList.includes(d));
    world.update=world.update.filter(fn=>fn!==prior.run);
    world.hot.sweep();world.solids.sweep();world.floors.sweep();
    dispose(prior.root);
  }
  const lay=Object.create(world);
  lay.root=group(world.dynamic);lay.fixed=group(lay.root);lay.dynamic=group(lay.root);
  lay.entries=[];lay.names=new Set();lay.update=[];lay.tanks=[];lay.homeStuff=null;
  for(const k of ['solid','focus','floor'])lay[k]=(...args)=>{
    const b=world[k](...args);
    if(lay.building){
      if(k==='focus')lay.names.add(b.id);
      else lay.entries.push(b);
    }
    return b;
  };
  const first=world.doors.length;
  lay.building=true;build(g,lay);lay.building=false;world.houseLayer=lay;
  bake(lay.fixed);
  lay.doorList=world.doors.slice(first);
  for(const d of lay.doorList){
    const s=doorState.get(d.id);
    if(!s||dist(s,d)>.016)continue;
    Object.assign(d,s);d.sync();
    if(d.preview&&d.portal){d.sill.visible=true;g.prepareDoor(d);}
  }
  if(gate)Object.assign(lay.garage,gate);
  for(const k of ['homePlan','homeStuff','rooms','spawn','garage','mirror','mirrorLocation','tanks'])world[k]=lay[k];
  if(world.mirrorTarget&&world.mirror){
    world.mirror.material.map=world.mirrorTarget.texture;
    world.mirror.material.color.set(0xffffff);world.mirror.material.needsUpdate=true;
  }
  let cool=0;
  lay.run=(dt,eye)=>{
    cool-=dt;
    if(cool<=0){cool=.18;lay.root.visible=dist(eye,{x:0,z:-5})<154;}
    for(const fn of lay.update)fn(dt,eye);
  };
  world.update.push(lay.run);
  if(g.world===world){g.focus=null;g.refresh=0;}
  if(g.renderer)g.renderer.shadowMap.needsUpdate=true;
  return lay;
}
