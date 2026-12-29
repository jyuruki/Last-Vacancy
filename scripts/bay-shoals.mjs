import {newLine,aimLine,drawCast,releaseCast,stepLine,hook} from '../src/bay/angling.js';
import {stations,rods,shoal} from '../src/bay/fish-data.js';
import {launch,rodOrigin,fishWater,hullOverlap} from '../src/bay/boating.js';
import {dist} from '../src/bay/math.js';

// Scripted angler deliberately responds only every 133 ms. Max-size fish
// and every fighting style are forced after a real draw, flight and bite.
// This is a simulation check and does not award progress or use a profile.
const hz=process.argv.includes('--half')?30:60;
const dt=1/hz,b=launch(),open={...b,x:179,z:123,yaw:1.893};
const all=process.argv.includes('--all'),turns=all?[-.69,-.339,0,.374,.69]:[0];
const obstacles={};
let ready=0,count=0,noWater=0,fastest=0,violations=0;
const stats={},example=[];
for(const spot of [...stations,...[b,open].flatMap(v=>v.seats.map((_,i)=>rodOrigin(v,i)))]){
 const boat=spot.x>171?open:b;
 const place=spot.id??((boat===b?'dock':'free')+spot.index);
 for(const rod of Object.keys(rods))for(const fish of shoal)for(const yaw of turns){
   const s=newLine('shoal-'+rod+'-'+fish.key,'angler',place,rod,spot);
   drawCast(s);aimLine(s,spot.yaw+yaw);s.t=.896;
   if(!releaseCast(s,.86,0,boat)){noWater++;continue;}
   while(s.phase!=='bite'&&s.life<12)stepLine(s,dt,{},boat);
   if(s.phase!=='bite')throw Error('No bite at '+place);
   s.fish.kind=fish.key;s.fish.length=fish.max;hook(s,boat);
   let u,peak=0,unsafe=false;
   for(let j=0;j<hz*30&&s.phase==='fight';j++){
     if(j%(hz*2/15)===0)u={x:-Math.sign(s.turn)*.776,y:s.contact||s.mode==='dive'?.698:.19,reel:s.tension<.804||s.slack>.18};
     const p={x:s.lure.x,z:s.lure.z};stepLine(s,dt,u,boat);
     if(s.contact)obstacles[s.contact]=(obstacles[s.contact]||0)+1;
     peak=Math.max(peak,dist(p,s.lure)/dt);
     if(!fishWater(s.lure,.038)||hullOverlap(boat,s.lure,.038))unsafe=true;
   }
   const state=s.phase==='reach'?'landed':s.reason||'stalled';
   if(s.phase==='reach')ready++;
   const row=stats[place]??={};
   row[state]=(row[state]||0)+1;
   if(unsafe){violations++;row.unsafe=(row.unsafe||0)+1;}
   if(peak>6.841){row.jumps=(row.jumps||0)+1;}
   if((unsafe||s.phase==='fight'||peak>6.841)&&example.length<8)example.push([place,rod,fish.key,yaw,Math.round(peak),state,unsafe]);
   fastest=Math.max(fastest,peak);count++;
 }
}
console.table(stats);console.log({hz,count,noWater,ready,fastest,violations,obstacles,example});
if(!count||!all&&noWater||violations||fastest>6.841||ready!==count)process.exitCode=1;
