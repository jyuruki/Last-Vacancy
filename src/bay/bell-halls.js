import {dist,TAU,rng,clamp} from './math.js';
import {group,box,cyl,rod,ring,beam,lit,bake,paint} from './kit.js';
import {H,slate,iron,bronze,pearl,blue,fire,arch,bell,emblem} from './bell-stone.js';

const brass='#dd9f54',ink='#1b2031',foam='#a1edee',magma='#eb5425',flame='#ffab43';
function hands(parent,r,gold){
  const hand=group(parent);
  box(hand,0,r*.356,0,.097,r*.941,.063,lit(gold));
  box(hand,0,r*.637,0,.318,.318,.083,lit(gold),0,Math.PI/4);
  box(hand,0,r*.194,.048,.169,r*.688,.063,brass);
  return bake(hand);
}
function clock(parent,active,x,y,z,r,turn){
  const f=group(parent,x,y,z);
  cyl(f,0,0,0,r,.133,ink,44,1,H);
  ring(f,0,0,.125,r,.114,brass,0,0,0,40);
  ring(f,0,0,.158,r*.658,.031,bronze,0,0,0,32);
  for(let i=0;i<24;i++){
    const m=group(f);m.rotation.z=i*TAU/24;
    box(m,0,r*(i%2?.905:.796),.111,.092,r*(i%2?.082:.227),.097,lit(i%2?brass:pearl));
    if(i%6===0)box(m,0,r*.553,.127,.231,.231,.119,lit(pearl),0,H/2);
  }
  cyl(f,0,0,.352,.196,.254,bronze,8,1,H);
  const axis=group(active,x,y,z+.219);
  const minute=hands(axis,r,pearl),hour=hands(axis,r*.682,brass);
  minute.position.z=.087;
  turn.push((t,e)=>{
    const a=e?.attack;
    const strike=a?.type==='peal'&&a.t<a.wind;
    const speed=e?.phase||1;
    hour.rotation.z=-.812-t*.043*speed;
    minute.rotation.z=strike?(1-clamp(a.t/a.wind))*TAU:2.781-t*.357*speed;
  });
}
function tower(f,m,turn,center){
  if(center){
    arch(f,0,0,.532,8.244,11.238,0,slate,.647,.399,false);
    clock(f,m,0,5.105,.634,3.824,turn);
  }
  for(const s of [-1,1]){
    const x=s*7.771;
    arch(f,x,0,.447,4.043,7.998,0,slate,.487,.63,false);
    for(const j of [-1,1])box(f,x+j*1.238,3.352,.52,.124,6.646,.093,bronze);
    const swing=group(m,x,6.296,.89);
    rod(swing,[0,.17,0],[0,-3.981,0],.072,brass,6);
    cyl(swing,0,-3.939,0,.782,.269,bronze,12,1,H);
    ring(swing,0,-3.939,.127,.493,.076,lit(pearl),0,0,0,12);
    bake(swing);
    turn.push((t,e)=>{swing.rotation.z=Math.sin(t*Math.PI*.813)*s*(e?.attack?.type==='hands'?.333:.199);});
    box(f,x,6.389,.742,3.917,.321,.527,ink);
    bell(f,x,5.314,.868,1.013,brass);
  }
}
function spillway(f,m,turn,center,random){
  for(const slot of center?[-1,0,1]:[-1,1]){
    const x=slot*7.351,r=slot?2.177:3.018,h=slot?4.661:6.314;
    arch(f,x,0,.648,r*2,slot?7.215:9.946,0,'#233c50',.512,.61,false);
    const mouth=group(f,x,h,.61);
    cyl(mouth,0,0,0,r*.818,.307,ink,16,1,H);
    ring(mouth,0,0,.193,r*.847,.213,bronze,0,0,0,16);
    for(let j=-3;j<=3;j++){
      const u=j*r*.193;
      box(mouth,u,0,.172,.122,Math.sqrt((r*.806)**2-u*u)*2,.117,'#4d7b86');
    }
    box(f,x,h-r*.478,.768,r*1.342,.243,.611,bronze);
    const flow=group(f,x,0,.774),ripples=group(m,x,0,.933);
    const height=h-r*.463;
    for(let i=-4;i<=4;i++){
      const u=i*r*.132;
      const y=height+(i%3?.083:-.021);
      box(flow,u,y/2,0,r*.14,y,.148,lit(['#23839b','#3daabd','#357999','#3991b0'][Math.abs(i)%4]));
      box(flow,u,.154,.083,r*.16,.201+random()*.319,.278,lit('#66c2cf'),0,.362);
      for(let j=0;j<2;j++){
        const vy=random()*(height-1.632)+1.349;
        box(ripples,u,vy,0,.049+j*.084,.311+.654*random(),.069,lit(j?blue:foam));
      }
    }
    bake(ripples);
    turn.push((t,e,s)=>{
      ripples.position.y=-((t*(s.water?2.193:1.147)+.311*slot+1)%1);
    });
    for(const j of [-1,1]){
      const bar=group(f,x+j*r*.861,0,.778);
      box(bar,0,h*.5,0,.235,h,.187,ink);
      for(let k=0;k<6;k++)box(bar,0,.527+k*h*.121,.158,.24,.077,.159,lit(blue));
    }
  }
}
function foundry(f,m,turn,center,random){
  for(const slot of center?[-1,0,1]:[-1,1]){
    const x=slot*7.086,wide=slot?4.053:5.407;
    const n=group(f,x,0,.477);
    arch(n,0,0,.267,wide,slot?6.081:7.644,0,ink,.663,.55,false);
    const ht=slot?3.077:3.978;
    box(n,0,ht*.5,.128,wide,ht,.152,lit(magma));
    for(let j=-2;j<=2;j++){
      const k=group(n,j*wide*.195,0,.234);
      box(k,0,.752,0,wide*.207,1.391+random()*.713,.151,lit(flame),0,(random()-.5)*.271);
      box(k,0,ht*.493,.116,.127,ht*1.027,.219,iron);
    }
    for(let i=0;i<=2;i++)box(n,0,ht*(.224+i*.381),.41,wide+.467,.151,.176,iron);
    for(const t of [-1,1]){
      const u=t*(wide*.5+.253);
      cyl(n,u,4.193,.114,.259,8.386,iron,7);
      for(let j=0;j<5;j++)cyl(n,u,j*1.812+.764,.133,.339,.247,bronze,7);
      beam(n,[u,6.217,.115],[u+t*.933,7.461,.115],.421,.382,iron);
    }
    // The bellows breathe faster as the executioner enrages.
    const vent=group(m,x,ht+.57,.718);
    for(let j=0;j<3;j++)box(vent,0,j*.337,0,wide*(.82-.142*j),.137,.124,lit(j?fire:flame));
    bake(vent);turn.push((t,e)=>{vent.scale.y=.712+.297*Math.sin(t*(e?.phase||1)*2.818+slot);});
    if(!slot){
      // Great iron hammer suspended over the furnace.
      const stamp=group(n,0,6.541,.562);stamp.rotation.z=-.647;
      box(stamp,0,-.566,0,.325,3.035,.228,bronze);
      box(stamp,0,.72,0,2.084,1.089,.359,iron);
      for(const dir of [-1,1])box(stamp,dir*1.053,.712,.017,.253,1.157,.448,lit(flame));
    }
  }
}
export function guardianHall(w,r,q,mouths){
  const floor=group(w.fixed,q.x,q.y,q.z),moving=group(w.dynamic,q.x,q.y,q.z),update=[];
  const random=rng(q.seed+'/hall');
  const spire=r.key==='spire',ward=r.key==='ward';
  // Preserve the same four entrances and the collision shell of saved layouts.
  for(let i=0;i<4;i++){
    const a=group(group(floor,0,0,0,-i*H),0,0,-q.w*.5);
    const m=group(group(moving,0,0,0,-i*H),0,0,-q.w*.5);
    if(spire)tower(a,m,update,!mouths[i]);
    else if(ward)foundry(a,m,update,!mouths[i],random);
    else spillway(a,m,update,!mouths[i],random);
    for(const y of [8.263,8.726]){
      box(a,0,y,0,25.213,.234,.973,iron);
      box(a,0,y+.157,.442,25.213,.081,.054,bronze);
    }
    if(!mouths[i])box(a,0,9.148,-.561,12.071,2.698,.673,paint(slate,.586));
    if(!spire)for(const t of [-1,1]){
      const edge=group(a,t*10.973,0,.347);
      box(edge,0,4.874,0,.646,9.737,.751,iron);
      for(let j=0;j<4;j++)box(edge,0,j*2.06+1.412,.472,.827,.448,.346,bronze);
    }
  }
  if(spire){
    emblem(floor,0,.031,0,9.431,bronze,12);
    for(let k=0;k<60;k++){
      const f=group(floor,0,0,0,k*TAU/60);
      box(f,0,.052,10.284,k%5?.077:.207,.043,k%5?.426:1.224,lit(k%5?bronze:pearl));
    }
    ring(floor,0,.066,0,2.853,.066,bronze,H,0,0,32);
  }else{
    const stroke=ward?'#321e28':'#305267';
    ring(floor,0,.039,0,10.878,.081,stroke,H,0,0,48);
    for(const dev of w.devices.values()){
      if(dev.room!==q.id)continue;
      const a=group(floor,0,0,0,Math.atan2(dev.x-q.x,dev.z-q.z));
      const length=ward?5.437:7.825;
      for(const dx of [-.534,.534]){
        box(a,dx,.029,(length+11.563)/2,.213,.021,11.563-length,stroke);
        box(a,dx,.048,(length+11.563)/2,.054,.022,11.563-length,ward?bronze:blue);
      }
      if(ward)continue;
      cyl(a,0,.027,length,2.551,.087,'#506773',20);
      ring(a,0,.081,length,2.497,.054,bronze,H,0,0,20);
      for(let j=-2;j<=2;j++)box(a,j*.712,.073,length,.114,.027,4.714-.233*j*j,iron);
    }
    emblem(floor,0,.031,0,ward?2.735:3.54,ward?bronze:'#508e90',ward?6:8);
  }
  w.update.push((dt,eye)=>{
    moving.visible=dist(q,eye)<35;
    if(!moving.visible)return;
    const live=w.g.bell.live(w.id);
    if(!live)return;
    const e=live.foes.find(e=>e.home===q.id&&e.kind!=='choir'&&e.hp>0);
    const state=live.states[q.id]||{};
    for(const fn of update)fn(live.time,e,state);
  });
}
