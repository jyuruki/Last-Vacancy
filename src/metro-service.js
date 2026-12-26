import { RAIL, across, along, carAt, carCenter, consistHalf, createLine, doorDistance, gangwayCenter, sampleTrain, scheduledArrival } from './metro-rail.js';
import { CoachFleet } from './metro-coaches.js';
import { MetroBoards } from './metro-service-boards.js';

const departureChimes=['RailNami','RailAkane','RailKiku','RailSora','RailChime'];
const radius=.32;
const localU=(t,x,z)=>t.line.axis==='z'?z-t.pose.z:x-t.pose.x;
const localV=(t,x,z)=>t.line.axis==='z'?t.pose.x-x:z-t.pose.z;
const onDeck=(t,p)=>p.y>=t.pose.y-.15 && p.y<t.pose.y+RAIL.ceiling &&
  Math.abs(localU(t,p.x,p.z))<consistHalf && Math.abs(localV(t,p.x,p.z))<=RAIL.halfWidth;
const doorway=(t,u,v,r)=>t.pose.docked && v*t.pose.face>0 &&
  doorDistance(u)+r<=t.pose.open*1.16;

function interior(t,u,v,r) {
  if (Math.abs(u)>consistHalf-r) return false;
  const offset=u-carCenter(carAt(u));
  if (Math.abs(offset)>=RAIL.carHalf-r) {
    if (Math.abs(v)>RAIL.gangwayHalf-r) return false;
    const half=RAIL.pitch/2;
    const way=Math.round(u/RAIL.pitch+(RAIL.cars-2)/2);
    if (way>=0 && way<t.gangways.length &&
        Math.abs(Math.abs(offset)-RAIL.carHalf)<=r+.055 &&
        Math.abs(v)+r>t.gangways[way]*.76) return false;
    return Math.abs(offset)<=half+.001;
  }
  // Standing clearance alongside the longitudinal benches. Vestibules have
  // full width, including room to cross the gap to the platform.
  const wall=doorDistance(u)<RAIL.doorHalf+r ? RAIL.halfWidth : .98;
  return Math.abs(v)<=wall-r;
}

export class MetroService {
  constructor(world,scene,game,play=null,Fleet=CoachFleet) {
    this.world=world; this.game=game; this.play=play;
    this.clock=game.time||0; this.rider=null;
    this.lines=world.metroPlan.lines.filter(l=>l.stops?.length>=2).map(l=>createLine(l,world.spawn));
    this.trains=this.lines.flatMap(line=>Array.from({length:line.fleet},(_,ordinal)=>({
      line, ordinal, id:line.id+'-'+ordinal, pose:sampleTrain(line,ordinal,this.clock),
      gangways:Array(RAIL.cars-1).fill(0), holds:Array(RAIL.cars-1).fill(-Infinity)
    })));
    this.fleet=scene?new Fleet(scene,world.layout?.version):null;
    this.boards=scene&&typeof document!=='undefined'?new MetroBoards(scene):null;
    this.baseMove=world.canMove; this.baseFloor=world.groundY;
    this.move=(x,z,y,r=.32,h=1.76)=>this.canMove(x,z,y,r,h)??this.baseMove.call(world,x,z,y,r,h);
    this.floor=(x,z,y=0,step=.45)=>this.groundY(x,z,y)??this.baseFloor.call(world,x,z,y,step);
    world.canMove=this.move; world.groundY=this.floor;
    this.near=this.trains;
    this.attached=this.trains.find(t=>onDeck(t,game.position))||null;
    this.update(this.clock);
  }

  update(clock) {
    const p=this.game.position, dt=Math.max(0,clock-this.clock);
    // Inputs (including room-scale walking) move in world coordinates. Test
    // boarding and alighting against the previous pose before moving the base.
    if (this.game.transit?.riding) this.attached=null;
    else if (!this.attached || !onDeck(this.attached,p))
      this.attached=this.near.find(t=>t.pose.docked && onDeck(t,p))||null;
    this.rider=this.attached?.id??null;
    for (const t of this.trains) {
      const {x,y,z,open}=t.pose;
      sampleTrain(t.line,t.ordinal,clock,t.pose);
      if (t===this.attached) {
        p.x+=t.pose.x-x; p.y+=t.pose.y-y; p.z+=t.pose.z-z;
      }
      const u=localU(t,p.x,p.z), v=localV(t,p.x,p.z);
      t.distance=Math.hypot(Math.max(0,Math.abs(u)-consistHalf),v,p.y-t.pose.y);
      if (t.distance>75) continue;
      if (!this.game.transit?.riding && open>t.pose.open && t.pose.docked &&
          Math.abs(p.y-t.pose.y)<1.1 && v*t.pose.face>0 &&
          Math.abs(Math.abs(v)-RAIL.halfWidth)<radius+.15 && doorDistance(u)<RAIL.doorHalf+radius) {
        const clear=t===this.attached?RAIL.halfWidth-radius-.08:RAIL.halfWidth+RAIL.gap+radius+.1;
        const dv=t.pose.face*clear-v;
        if (t.line.axis==='z') p.x-=dv;
        else p.z+=dv;
      }
      if (dt>0&&dt<2 && t.distance<30) {
        if (open<.05 && t.pose.open>=.05) this.play?.('RailBrake',.55);
        if (open>.97 && t.pose.open<=.97) this.play?.(departureChimes[t.line.id%5],.8);
      }
      for (let i=0;i<t.gangways.length;i++) {
        if (this.attached===t && Math.abs(u-gangwayCenter(i))<3.58 && Math.abs(v)<1.38) t.holds[i]=clock+1.15;
        const target=clock<t.holds[i]?1:0;
        t.gangways[i]+=Math.sign(target-t.gangways[i])*Math.min(Math.abs(target-t.gangways[i]),dt*4);
      }
    }
    this.clock=clock;
    this.near=this.trains.filter(t=>t.distance<24 || t===this.attached);
    if (this.fleet) {
      const visible=this.trains.filter(t=>t.distance<170).sort((a,b)=>a.distance-b.distance);
      this.fleet.render(visible.slice(0,6),p,this.attached);
    }
    this.boards?.update(this.lines,p,clock);
  }

  groundY(x,z,y) {
    for (const t of this.near) {
      if (y<t.pose.y-.45 || y>=t.pose.y+RAIL.ceiling) continue;
      const u=localU(t,x,z), v=localV(t,x,z);
      if (Math.abs(u)>consistHalf || Math.abs(v)>RAIL.halfWidth+RAIL.gap+.05) continue;
      if (Math.abs(v)<=RAIL.halfWidth || doorway(t,u,v,0)) return t.pose.y;
    }
    return null;
  }

  canMove(x,z,y,r,h) {
    for (const t of this.near) {
      if (y>=t.pose.y+2.54 || y+h<t.pose.y-.23) continue;
      const u=localU(t,x,z), v=localV(t,x,z);
      if (Math.abs(u)>consistHalf+r || Math.abs(v)>RAIL.halfWidth+r+RAIL.gap) continue;
      if (y<t.pose.y-.05 || y+h>t.pose.y+RAIL.ceiling) return false;
      if (Math.abs(v)>=RAIL.halfWidth-r)
        return doorway(t,u,v,r);
      return interior(t,u,v,r);
    }
    return null;
  }

  description(position) {
    if (this.attached) {
      const {line,pose}=this.attached;
      const car=carAt(localU(this.attached,position.x,position.z))+1;
      const station=line.stops[pose.docked?pose.here:pose.next].name;
      const event=pose.turning?'Reversing at '+station:pose.docked?'At '+station:'Next · '+station;
      return line.name+' Line · Car '+car+' / 8 · '+event;
    }
    let nearest=null, best=Infinity;
    for (const line of this.lines) for (let i=0;i<line.stops.length;i++) {
      const stop=line.stops[i];
      const u=Math.abs(along(line,position)-along(line,stop)), v=across(line,position)-across(line,stop);
      if (Math.abs(position.y-stop.y)>2.2 || u>(stop.halfAlong??65) || Math.abs(v)>13) continue;
      const distance=u+Math.abs(v);
      if (distance>=best) continue;
      best=distance; nearest={line,stop,index:i,face:v>=0?1:-1};
    }
    if (!nearest) return '';
    const {line,stop,index,face}=nearest;
    const eta=scheduledArrival(line,index,face,this.clock);
    const train=this.near.find(t=>t.line===line && t.pose.docked && t.pose.here===index && t.pose.face===face);
    const status=train?.pose.open>.85?'Doors open · walk aboard':eta?'Local in '+eta+'s':'Stand clear of doors';
    return stop.name+' · '+line.name+' Line · Platform '+(1+2*line.id+Number(face<0))+' · '+status;
  }

  dispose() {
    if (this.world.canMove===this.move) this.world.canMove=this.baseMove;
    if (this.world.groundY===this.floor) this.world.groundY=this.baseFloor;
    this.boards?.dispose(); this.fleet?.dispose();
  }
}
