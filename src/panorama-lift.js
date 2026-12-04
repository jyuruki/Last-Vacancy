import * as THREE from 'three';
import { findTransitLanding, transitStationTransform } from './transit.js';

const ease = x => THREE.MathUtils.smoothstep(x, 0, 1);
const floorLabel = n => 'L' + String(n + 1).padStart(2, '0');

export class PanoramaLift {
  constructor(scene, world) {
    this.world = world; this.stops = new Map(); this.motion = null;
    this.group = new THREE.Group(); this.group.name = 'Panorama lift';
    this.cabin = new THREE.Group(); this.group.add(this.cabin);
    this.geometry = new THREE.BoxGeometry();
    this.materials = [0x66777d,0x1d2d34,0xbf995e,0xebdfc3,0x97dccb].map(color=>new THREE.MeshStandardMaterial({color,roughness:.65,metalness:.22}));
    scene.add(this.group);
    const stops = world.interactables.filter(i=>i.type==='transit').sort((a,b)=>world.rooms[a.roomId].level-world.rooms[b.roomId].level||a.roomId-b.roomId);
    for (const item of stops) {
      const transform = transitStationTransform(item);
      const frame = new THREE.Group();
      frame.position.copy(transform.position); frame.rotation.y=Math.atan2(transform.forward.x,transform.forward.z);
      this.group.add(frame);
      const panels = [-1,1].map(side=>this.box(frame,[1.19,2.38,.07],[side*.59,1.20,.02],0));
      for (const side of [-1,1]) this.box(frame,[.16,2.7,.32],[side*1.3,1.35,0],0);
      this.box(frame,[2.72,.30,.34],[0,2.55,0],2);
      const dock=transform.position.clone().addScaledVector(transform.forward,-1.3);
      this.stops.set(item,{item,floor:world.rooms[item.roomId].level,panels,frame,dock});
    }
    this.docked=this.stops.values().next().value;
    if(this.docked){this.cabin.position.copy(this.docked.dock);this.cabin.rotation.y=this.docked.frame.rotation.y;}
    this.box(this.cabin,[2.69,.18,2.62],[0,-.09,0],0);
    this.box(this.cabin,[2.74,.10,2.64],[0,2.45,0],0);
    this.box(this.cabin,[1.88,.06,1.75],[0,2.36,0],3);
    for(const side of [-1,1]){
      this.box(this.cabin,[.07,.77,2.56],[side*1.31,.39,0],1);
      this.box(this.cabin,[.07,.06,2.56],[side*1.31,.90,0],2);
      for(const end of [-1,1])this.box(this.cabin,[.09,2.42,.08],[side*1.31,1.23,end*1.25],0);
    }
    this.box(this.cabin,[2.68,.76,.08],[0,.38,-1.25],1);
    this.box(this.cabin,[2.66,.06,.08],[0,.90,-1.25],2);
    this.update(0);
  }
  box(parent,size,at,material) {
    const piece=new THREE.Mesh(this.geometry,this.materials[material]);
    piece.scale.set(...size);piece.position.set(...at);parent.add(piece);return piece;
  }
  next(stop){
    const open=[...this.stops.values()].filter(s=>this.world.rooms[s.item.roomId].opened);
    const index=open.indexOf(stop);
    if(index<0)return null;
    for(let d=1;d<open.length;d++){const next=open[(index+d)%open.length];if(next.floor!==stop.floor)return next;}
    return null;
  }
  prompt(item,power){
    if(!power)return 'Panorama lift · Restore power';
    const stop=this.stops.get(item);
    if(this.motion)return 'Panorama lift · '+(this.motion.to.floor>this.motion.from.floor?'Ascending':'Descending')+' to '+floorLabel(this.motion.to.floor);
    if(this.docked!==stop)return 'Call panorama car from '+floorLabel(this.docked.floor);
    const next=this.next(stop);
    return next?'Ride panorama lift to '+floorLabel(next.floor):'Panorama lift · Open another floor';
  }
  use(item,player,time){
    const stop=this.stops.get(item);
    if(!stop||!player.power||this.motion)return null;
    const boarding=this.docked===stop,dest=boarding?this.next(stop):stop;
    if(!dest)return null;
    const start=this.docked,travel=THREE.MathUtils.clamp(.92+Math.abs(dest.dock.y-start.dock.y)/6.5,1.65,10);
    const motion=this.motion={from:start,to:dest,born:time,travel,rider:boarding?player:null,board:player.position.clone(),result:null};
    if(!boarding)return {called:true};
    player.velocity?.set(0,0,0);player.vertical=0;
    const ride={riding:true,locksMovement:true,fadeOpacity:0,finishFadeDuration:0,arrivalSound:'Door',label:floorLabel(dest.floor),
      update:()=>{if(!motion.result)return false;ride.riding=false;ride.delivered=motion.result.delivered;return true;},dispose:()=>{}};
    return {ride};
  }
  update(time){
    if(!this.docked)return;
    const m=this.motion,age=m?Math.max(0,time-m.born):0,arrival=m?.travel+.78;
    if(m){
      const t=ease((age-.78)/m.travel);
      this.cabin.position.lerpVectors(m.from.dock,m.to.dock,t);
      const from=m.from.frame.rotation.y,twist=m.to.frame.rotation.y-from;
      this.cabin.rotation.y=from+Math.atan2(Math.sin(twist),Math.cos(twist))*t;
      if(m.rider&&m.rider.health>0){
        const p=m.rider,seat=this.cabin.position.clone();seat.y+=.06;
        p.position.lerpVectors(m.board,seat,ease(age/.37));p.vertical=0;p.grounded=true;p.velocity?.set(0,0,0);
        if(age>=arrival+.32){
          m.landing??=findTransitLanding(this.world,m.to.item,p);
          if(m.landing)p.position.lerp(m.landing,ease((age-arrival-.32)/.48));
        }
      }
    }
    for(const stop of this.stops.values()){
      let open=stop===this.docked?1:0;
      if(m)open=stop===m.from?1-ease((age-.36)/.38):stop===m.to?ease((age-arrival)/.37):0;
      stop.panels.forEach((panel,i)=>{panel.position.x=(i?1:-1)*(.59+open*1.19);});
    }
    if(m&&age>=arrival+.8){
      this.docked=m.to;
      if(m.rider&&!m.landing&&m.rider.health>0)m.rider.position.copy(m.board);
      m.result={delivered:!!m.landing};this.motion=null;
    }
  }
  dispose(){this.group.removeFromParent();this.geometry.dispose();for(const m of this.materials)m.dispose();}
}
