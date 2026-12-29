// node scripts/bay-finds.mjs [count per venue] [first seed] [venue]
import assert from 'node:assert/strict';
import {fixture,prepareMetro} from '../tests/support/bay-site.mjs';
import {venues} from '../tests/support/bay-horde.mjs';
import {fieldFinds,floorRoute,planFinds} from '../src/bay/field-access.js';
import {fieldKits,planKits} from '../src/bay/field-lockers.js';

const count=Number(process.argv[2]||2),start=Number(process.argv[3]||283376158);
const selected=process.argv[4]?[process.argv[4]]:venues;
if(selected.includes('TerminalZero'))await prepareMetro();
let failures=0,seen=0,layouts=0;
const summary=i=>[i.id,i.roomId,i.type,i.part,...i.pos.toArray(),...i.approach.toArray()];
function face(m,i){
 m.position.copy(i.approach);
 const d=i.usePosition.clone().sub(m.position);d.y-=1.54;
 m.yaw=-Math.atan2(d.x,-d.z);m.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));
}
for(const venue of selected){
 let cases=0,hunts=0,extra=0,peak=0,slow=0,total=0;
 function finish(plan){
   for(;;){
     const t=performance.now(),a=plan.next(),dt=performance.now()-t;
     total+=dt;peak=Math.max(peak,dt);
     if(dt>8.4)slow++;
     if(a.done)return a.value;
   }
 }
 for(let j=0;j<count;j++){
   const seed=String(start+j),undo=[];
   const {n,site,local,open}=fixture({after:f=>undo.push(f)},venue,true,seed);
   const fail=(what,o)=>{failures++;if(failures<=30)console.log('FAILED',venue,seed,what,o?.id,o?.roomId);};
   try{
     const finds=finish(planFinds(n,seed)),kits=finish(planKits(n,seed,finds));
     const all=[...finds,...kits];
     layouts++;seen+=all.length;extra+=kits.length;
     open();
     const replay=fieldFinds(n,seed);
     try{assert.deepEqual([...replay,...fieldKits(n,seed,replay)].map(summary),all.map(summary));}
     catch{fail('seed changed');}
     if(finds.length<10||!finds.some(o=>o.type==='case'&&o.part==='quartz')||
       !finds.some(o=>o.type==='case'&&o.part==='copper'))fail('materials');
     site.things=[...n.interactables.filter(i=>!i.retired),...kits,...finds.filter(i=>i.type==='case')];
     for(const i of all){
       const path=floorRoute(n,i.roomId,i.pos);
       if(!path){fail('no passage',i);continue;}
       let valid=true;
       for(let k=1;k<path.length;k++){
         const a=path[k-1],b=path[k],steps=Math.ceil(a.distanceTo(b)/.184);
         let previous=a.y;
         for(let l=0;l<=steps;l++){
           const p=a.clone().lerp(b,l/steps);p.y=n.groundY(p.x,p.z,previous,.45);
           if(!Number.isFinite(p.y)||Math.abs(p.y-previous)>.501||!n.canMove(p.x,p.z,p.y,.32,1.76)){
             if(valid)fail('walk '+p.toArray().map(t=>t.toFixed(2)).join('/'),i);
             valid=false;break;
           }
           previous=p.y;
         }
       }
       const q=i.approach;
       if(!n.canMove(q.x,q.z,q.y,.32,1.76))fail('blocked stance',i);
       if(i.type==='hunt'){hunts++;continue;}
       if(i.type==='case')cases++;
       face(local,i);
       const f=site.find();
       if(f!==i)fail('focused '+f?.id,i);
     }
   }finally{for(const f of undo)f();}
 }
 console.log(venue,{cases,hunts,extra,planningMs:+(total/count).toFixed(1),peakMs:+peak.toFixed(1),slow});
}
console.log({layouts,seen,failures});if(failures)process.exitCode=1;
