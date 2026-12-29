import {clamp,dist,hitCircleBox} from './math.js';

// Positions are at the centre of a sealed carton. All packages are on the
// same counter. The receipt has its own identity and never enters physics.
export const packageShape={w:.527,d:.406,h:.378};
const radius=.243,half=packageShape.h/2;
const skin=.002;
const parked=(i,rest)=>({i,rest,...rest,age:0,loose:false,vx:0,vy:0,vz:0,spin:0,yaw:0,rock:0,lock:0,landed:false});
function fallsOff(b,t){
  return Math.abs(b.x-t.x)>t.w/2||Math.abs(b.z-t.z)>t.d/2;
}
function checkWall(b,wall){
  if(wall.disabled||wall.pass||b.y+half<=wall.y-wall.h/2||b.y-half>=wall.y+wall.h/2)return;
  const {x,z}=b;
  if(hitCircleBox(b,radius,wall)){
    const r=Math.max(.0001,Math.hypot(b.x-x,b.z-z)),dx=(b.x-x)/r,dz=(b.z-z)/r;
    const force=Math.min(0,b.vx*dx+b.vz*dz)*1.31;
    b.vx-=force*dx;b.vz-=force*dz;
  }
}
function pair(a,b){
  if(!a.loose&&!b.loose||Math.abs(a.y-b.y)>2*half-.012)return;
  const dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs(dx)>.56||Math.abs(dz)>.48)return;
  const overlapX=packageShape.w-Math.abs(dx),overlapZ=packageShape.d-Math.abs(dz);
  if(overlapX<0||overlapZ<0)return;
  const axis=overlapX<overlapZ?'x':'z',vel='v'+axis;
  const sign=b[axis]<a[axis]?-1:1,move=sign*Math.min(overlapX,overlapZ)*.501;
  const push=Math.max(0,(a[vel]-b[vel])*sign)*.624;
  a[axis]-=move;b[axis]+=move;
  a[vel]-=push*sign;b[vel]+=push*sign;
  // A chain reaction shares the original restock time. A returned carton
  // cannot restart a ten-second timer by touching another sleeping one.
  if(!a.loose){a.loose=true;a.lock=.18;a.age=b.age;}
  if(!b.loose){b.loose=true;b.lock=.18;b.age=a.age;}
}

export class ShelfStock{
  constructor(counter,floor,nearby=()=>[],impact=()=>{}){
    this.counter=counter;this.floor=floor+skin+half;
    this.surface=counter.y+counter.h*.5+skin+half;
    this.nearby=nearby;this.impact=impact;
    this.boxes=[];this.active=false;
  }
  add(x,z){
    const b=parked(this.boxes.length,{x,y:this.surface,z});
    this.boxes.push(b);return b;
  }
  kick(b,source,nudge=false){
    if(!b||b.lock>0||b.y<source.y-.25||b.y>source.y+1.85)return false;
    const d=dist(b,source),speed=Math.hypot(source.vx,source.vz);
    const dx=(b.x-source.x)/(d||1),dz=(b.z-source.z)/(d||1);
    if(nudge){
      if(d>2.21||d<.04)return false;
      b.vx=dx*2.91;b.vz=dz*2.91;
    }else{
      if(d>(b.landed?.565:.969)||speed<2.44||source.vx*dx+source.vz*dz<-.285)return false;
      b.vx=source.vx*.533+dx*.72;b.vz=source.vz*.533+dz*.72;
    }
    this.active=true;b.loose=true;b.lock=.34;b.age=0;
    b.vy=b.landed?1.015:.514;
    b.spin=clamp(b.vx*dz-b.vz*dx,-2.18,2.18)+(b.i%2?.34:-.34);
    this.impact(b,'brush');return true;
  }
  touch(person){
    if(person.seat||person.away||Math.abs(person.x-this.counter.x)>this.counter.w*.5+6||
       Math.abs(person.z-this.counter.z)>this.counter.d*.5+6)return;
    for(const b of this.boxes)this.kick(b,person);
  }
  step(dt){
    if(!this.active)return;
    // Bound the contact step even during a slow frame. Sleeping shelves take
    // no world queries and transmit no transforms.
    const steps=Math.max(1,Math.ceil(dt*60));
    for(let i=0;i<steps;i++)this.advance(dt/steps);
  }
  advance(dt){
    this.active=false;
    for(const b of this.boxes){
      if(!b.loose)continue;
      b.age+=dt;b.lock=Math.max(0,b.lock-dt);
      if(b.age>=10-1e-6){Object.assign(b,parked(b.i,b.rest));continue;}
      this.active=true;
      if(b.vx===0&&b.vy===0&&b.vz===0&&b.spin===0&&
        (b.landed||!fallsOff(b,this.counter)))continue;
      b.x+=dt*b.vx;b.z+=dt*b.vz;b.yaw+=dt*b.spin;
      const off=b.landed||fallsOff(b,this.counter);
      const bottom=off?this.floor:this.surface;
      b.vy-=dt*9.81;b.y+=dt*b.vy;
      b.rock=clamp(-b.vy*.094,-.21,.32);
      if(b.y<=bottom){
        if(b.vy< -1.94)this.impact(b,'land');
        b.y=bottom;b.landed=off;
        b.vy=b.vy< -1.4?-b.vy*.243:0;
        b.rock=0;
        const speed=Math.hypot(b.vx,b.vz),drag=Math.max(0,1-(off?6.28:4.86)*dt/(speed||1));
        b.vx*=drag;b.vz*=drag;b.spin*=drag;
        if(speed<.014)b.vx=b.vz=b.spin=0;
      }
      for(const w of this.nearby(b)){
        // Only collide with the side of the display once a falling
        // carton clears the lip. No sideways teleport on the first step.
        if(w!==this.counter||b.y<this.surface-.166)checkWall(b,w);
      }
    }
    if(this.active)for(let i=0;i<this.boxes.length;i++)for(let j=i+1;j<this.boxes.length;j++)pair(this.boxes[i],this.boxes[j]);
  }
  snapshot(){
    if(!this.active)return null;
    const frame=[];
    for(const b of this.boxes)if(b.loose)frame.push([b.i,...[b.x,b.y,b.z,b.yaw,b.rock].map(t=>Math.round(t*1000))]);
    return frame.length?frame:null;
  }
  receive(frame){
    if(!frame&&!this.active)return;
    for(const b of this.boxes){
      const a=frame?.find(q=>q[0]===b.i);
      if(a){
        if(!b.loose)this.impact(b,'brush');
        else if(b.y>this.floor+.089&&a[2]/1000<this.floor+.023)this.impact(b,'land');
        b.loose=true;b.x=a[1]/1000;b.y=a[2]/1000;b.z=a[3]/1000;b.yaw=a[4]/1000;b.rock=a[5]/1000;
      }else if(b.loose)Object.assign(b,parked(b.i,b.rest));
    }
    this.active=!!frame?.length;
  }
}
