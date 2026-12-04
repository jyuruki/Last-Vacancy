import * as THREE from 'three';

export const DUELISTS = [
  ['The Brakeman', 'Runaway', 'Blowdown'], ['The Cantor', 'Refrain', 'Antiphon'],
  ['The Tollkeeper', 'Last Toll', 'Collection'], ['The Night Auditor', 'Past Due', 'Overtime'],
  ['The Kiln Widow', 'Kiln Drop', 'Silk'], ['The Other', 'Looking Glass', 'Shatter'],
  ['The Fallen', 'Free Fall', 'Winch'], ['The Conductor', 'Express', 'Live Rail'],
];
// Attack telegraphs use the original PC score and move-specific dodge instructions.
export const DUEL_CUES = [null, ...[
  ['Step off the rails', 'RailBrake', 'ImpactHard', .73],
  ['Jump the two waves', 'FieldHijacker', 'ServiceRing', .66],
  ['Leave the bell, then step inside', 'ServiceRing', 'FieldHarvester', .69],
  ['Keep moving', 'FieldRewind', 'ImpactHard', 1.21],
  ['Leave the landing mark', 'ZombieClose_1', 'NukeBoom', .81],
  ['Watch both crossings', 'FieldFracture', 'RelaySnap', 1.16],
  ['Dodge, then jump', 'RailBrake', 'NukeBoom', .72],
  ['Change lanes', 'RailChime', 'RailBrake', 1],
  ['Slip between the vents', 'Power', 'DeckWash', .83],
  ['Cross into a spent beam', 'FieldHijacker', 'FieldHorizon', .89],
  ['Run after the pull', 'ServiceRing', 'FieldSingularity', .79],
  ['Stay ahead of the hand', 'FieldRewind', 'FieldFracture', .71],
  ['Avoid the webs', 'ZombieStrike_1', 'FieldPatientZero', .9],
  ['Escape through a gap', 'FieldFracture', 'FieldHorizon', 1.24],
  ['Sidestep the cables', 'Door', 'BladeClang', .68],
  ['Leave the circuit', 'Power', 'RelaySnap', .9]
].map(([hint, opening, beat, pitch]) => ({hint, opening, beat, pitch}))];

export function duelHint(boss,time) {
  const kind=boss.bossAction?.kind;
  if(kind)return DUELISTS[boss.species-1][kind<=8?1:2]+' · '+DUEL_CUES[kind].hint;
  return time<boss.exposedUntil?'Exposed · Weak point takes double damage':'';
}

export const DUEL_ATTACKS = [null, ...[
  [1.25,1.30,34,1.92], [1.2,3,19,1.48], [1.45,1.55,30,2.23], [1.25,1.85,18,1.24],
  [4.1,.8,39,1.86], [1.55,1.45,23,1.63], [2.05,.90,37,2.48], [1.40,2.30,26,1.69],
  [1.1,1.45,21,1.92], [1.25,1.85,23,1.48], [1.15,2,36,2.23], [1.35,3.5,26,1.24],
  [1.15,2.8,17,1.86], [1.3,1.9,27,1.63], [1.3,2.3,34,2.48], [1.2,2.4,19,1.69],
].map(([windup,release,damage,scale])=>({windup,release,damage,scale}))];
const clamp01=x=>Math.max(0,Math.min(1,x));
const up=new THREE.Vector3(0,1,0);
const offset=(p,axis,n)=>p.clone().addScaledVector(axis,n);

// Warnings and damage share a footprint. Positions are in metres, time in seconds.
export function duelZones(action,time) {
  const {kind,from,to,forward,fierce,marks}=action, zones=[];
  const side=new THREE.Vector3(-forward.z,0,forward.x);
  const ray=deg=>forward.clone().applyAxisAngle(up,-deg*Math.PI/180);
  const phase=(a,b)=>clamp01((time-a)/(b-a));
  const line=(start,life,a,b,radius,extra={})=>zones.push({start,end:start+life,a,b,radius,inner:0,power:1,...extra});
  const disc=(t,life,p,r,inner=0,extra={})=>line(t,life,p,p,r,{inner,...extra});
  const wave=(t,life,p,reach,width,power=.68)=>{
    const r=phase(t,t+life)*reach;
    disc(t,life,p,r+width,Math.max(0,r-width),{low:true,power,reach});
  };
  switch(kind){
    case 1:
      line(1.25,.7,from,to,.99,{charge:true});
      if(fierce)disc(2.06,.17,to,2.35,1); break;
    case 2:
      wave(1.2,1.52,from,9.4,.32,1); wave(2.45,1.52,from,9.4,.32,1);
      if(fierce)disc(2.95,.21,from,1.75); break;
    case 3:
      disc(1.45,.19,to,fierce?1.9:1.58); disc(2.35,.21,to,fierce?4.9:4.1,1.85,{power:.76}); break;
    case 4:
      marks.forEach((p,i)=>disc(1.25+.6*i,.19,p,fierce?1.43:1.12));
      if(fierce&&marks.length===3)line(2.72,.15,marks[0],marks[2],.4); break;
    case 5:
      disc(4.1,.23,to,fierce?2.4:1.96); if(fierce)wave(4.33,.48,to,3.2,.29); break;
    case 6:
      [marks[0],from].forEach((origin,i)=>{
        const d=marks[0]?to.clone().sub(origin).setY(0).normalize():ray(i?45:-45);
        line(1.55+.7*i,.19,offset(to,d,-5.7),offset(to,d,5.7),.56);
      });
      if(fierce)disc(2.62,.18,to,1.67); break;
    case 7:
      disc(2.05,.16,to,2.08); wave(2.22,.63,to,fierce?6.1:4.35,.31); break;
    case 8:
      [0,-2,2,...(fierce?[0]:[])].forEach((s,i)=>{
        const p=offset(to,side,s);
        line(1.4+.8*Math.min(i,2),.26,offset(p,forward,-8.5),offset(p,forward,8.5),i===3?.68:fierce?1.01:.84,{train:true});
      }); break;
    case 9:
      for(let i=-2;i<=2;i++){const d=ray(i*26);line(i%2?1.85:1.1,.38,offset(from,d,.55),offset(from,d,7.9),fierce?.83:.59);}
      if(fierce)disc(1.85,.36,from,1.8); break;
    case 10:
      for(let i=0;i<12;i++){const d=ray(i*30);line(i%2?2.3:1.25,.32,offset(from,d,.74),offset(from,d,9.8),fierce?.62:.41);}
      if(fierce)wave(1.8,1.15,from,7.7,.26); break;
    case 11:
      disc(1.15,.12,from,9.1,0,{pull:true,power:0}); disc(2.35,.28,from,fierce?3.8:3.03);
      if(fierce)disc(2.35,.28,from,8.2,5.9,{power:.55}); break;
    case 12:{
      const d=ray(360*phase(1.35,4.35)); line(1.35,3,from,offset(from,d,8.9),.47);
      if(fierce)line(1.35,3,from,offset(from,d,-4.35),.37); break;}
    case 13:
      for(let i=-1;i<=1;i++){const d=ray(i*28);line(1.15,2.35,offset(from,d,1.2),offset(from,d,8.35),fierce?.88:.64,{slow:true});}
      if(fierce)disc(2.9,.27,to,1.65); break;
    case 14:{
      const t=phase(1.3,2.7);
      for(let i=0;i<16;i++){
        if(i===4||(i===12&&!fierce))continue;
        const d=ray(i*22.5),p=offset(to,d,5.25-4.89*t),s=new THREE.Vector3(-d.z,0,d.x);
        line(1.3,1.4,offset(p,s,-.79+.69*t),offset(p,s,.79-.69*t),.3);
      }break;}
    case 15:
      [-1,1].forEach((s,i)=>{const a=offset(from,side,s*1.65),d=to.clone().sub(a).normalize();line(1.3+i*.7,.21,a,offset(to,d,3.6),fierce?.77:.55,{pull:true,power:.23});});
      disc(2.95,.25,from,fierce?3.54:2.9); break;
    case 16:{
      let a=from;
      for(let i=0;i<8;i++){
        const b=i===3?to:from.clone().lerp(to,(i+1)*.25).addScaledVector(side,i%2?1.55:-1.55);
        line(1.2+.24*i,fierce?.58:.32,a,b,fierce?.76:.54);a=b;
      }
      if(fierce)disc(3.18,.22,to,1.84);break;}
  }
  return zones;
}

export function activeFootprint(zone,time) {
  if(!zone.charge&&!zone.train)return zone;
  const t=clamp01((time-zone.start)/(zone.end-zone.start));
  const fraction=zone.charge?1-(1-t)**1.55:t;
  const b=zone.a.clone().lerp(zone.b,fraction),len=zone.a.distanceTo(zone.b);
  const a=zone.train&&len?zone.a.clone().lerp(zone.b,Math.max(0,fraction-4.6/len)):b;
  return {...zone,a,b};
}

export function insideFootprint(zone,foot) {
  const {a,b}=zone,dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
  const t=len?clamp01(((foot.x-a.x)*dx+(foot.z-a.z)*dz)/len):0;
  const h=foot.y-(a.y+(b.y-a.y)*t),d=Math.hypot(foot.x-a.x-t*dx,foot.z-a.z-t*dz);
  return h>=-.95&&h<=(zone.low?.37:1.55)&&d>=zone.inner&&d<=zone.radius;
}
