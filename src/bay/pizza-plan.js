import {dist,clamp,mix,wrap,offset,bearing,within} from './math.js';
import {place,residences} from './geography.js';

export const recipeArea=place.pizza;
const point=(x,z,y=0,yaw=0)=>({x,y,z,yaw});
export const kitchen={
 sign:point(32.294,23.646,1.629),front:point(34.8,24),staff:{...point(31.071,31.659),dir:0,width:1.552},
 till:point(32.97,31.732,1.303),pickup:point(36.317,31.732,1.281),
 online:point(41.058,33.67,1.441,-Math.PI/2),switch:point(41.076,34.614,1.248,-Math.PI/2),
 load:point(28.947,38.797,1.013),ready:point(28.845,33.611,1.119),
 bins:point(31.139,33.537,.936),
 boxes:[point(33.356,35.704,1.025),point(35.413,35.704,1.025)],
 prep:[39.096,34.799,30.516].map((x,i)=>({...point(x,40.809,1.033,Math.PI),letter:'ABC'[i],index:i})),
 pads:[36.123,37.562,39.005].map((z,i)=>({...point(40.721,z,1.228,0),index:i})),
 tables:[
   {...point(29.451,25.847,.829),side:'booth'}, {...point(29.451,28.447,.829),side:'booth'},
   {...point(37.977,26.487,.829),side:'booth'}, {...point(41.058,25.739,.799),side:'patio'},
   {...point(41.058,28.246,.799),side:'patio'}
 ],
 line:[point(32.887,30.685),point(32.887,29.411),point(32.887,28.132)],
 waits:[point(35.148,28.366),point(36.317,28.366),point(37.604,28.366),point(37.974,30.543)],
 arrive:point(34.347,23.049),inside:point(34.341,25.604),exit:point(35.239,22.117),
 padRoof:4.26
};
export const baseRadius=.667;
export const doughSlots=[-.596,0,.596];
export function drawerSlot(x){
  return Math.abs(x)<.298?1:x>0?2:0;
}
export const counterHeight=.993;
export const firstBoard=orders=>[1,0,2].find(i=>!orders.some(o=>o.board===i))??-1;
export const nextPad=pads=>pads.findIndex(p=>!p.order&&p.state==='rest');
export const nextBox=orders=>[0,1].find(i=>!orders.some(o=>o.stage==='fold'&&o.box===i))??-1;
export const reaches=(a,spot,r=2.8)=>!!a&&a.space==='town'&&!a.away&&dist(a,spot)<=r&&Math.abs(a.y-(spot.y||0))<2.386;
export const nearPizza=(p,pad=0)=>within(p,recipeArea,pad);
export const tableFacing=(a,i)=>Math.abs(wrap(a.yaw-bearing(a,kitchen.tables[i])));
export const occupied=(list,who)=>list.find(o=>o.owner===who);
export const byOrder=(s,id)=>s.orders.find(o=>o.id===id);
export const boardOrder=(s,n)=>s.orders.find(o=>o.board===n);
export const holding=(s,id)=>s.orders.find(o=>o.stage==='held'&&o.owner===id);
export const seatKeys=(i,s)=>'pier-booth-'+i+'-'+s;
export function patronSpot(home){
 const l=residences[home];
 return {...point(l.x,l.z+l.front*(l.d/2+2.06),.024,l.front>0?Math.PI:0),front:l.front,name:l.name,home};
}
export const standAt=(k,i=0)=>{
 if(k==='prep'){
   const v=kitchen.prep[i];return point(v.x,v.z-1.386,.064,Math.PI);
 }
 const v=kitchen.boxes[i];return point(v.x,v.z+1.286,.064);
};
export const containers=[
 {id:'sauce',x:-1.196,z:-.48,w:.869,d:.561},
 {id:'cheese',x:1.196,z:-.48,w:.869,d:.561},
 ...['pep','mush','basil','tomato','green','onion','olive','pine'].map((id,j)=>({
  id,x:(j>=4?1:-1)*(j%2?1.622:1.051),z:Math.floor((j%4)/2)*.55+.083,w:.539,d:.529
 }))
];
export const binAt=(u,v)=>containers.find(b=>Math.abs(u-b.x)<b.w*.552&&Math.abs(v-b.z)<b.d*.553);
export const prepPoint=(index,u,v,y=0)=>({...point(kitchen.prep[index].x-u,kitchen.prep[index].z+v,kitchen.prep[index].y+y)});
export const heldPoint=(a,boxed=false)=>offset(a,a.yaw,0,.625,boxed?1.086:1.024);
export const stageLabel=o=>({
 board:'Board '+kitchen.prep[o.board]?.letter,held:o.form==='raw'?'To Load':o.form==='baked'?'To Box':o.kind==='online'?'Pad '+(o.pad+1):'Pickup',
 oven:'Baking',rack:'Ready',fold:'Boxing',take:'Pickup',cargo:'Pad '+(o.pad+1),meal:'Shared',set:'Set down',throw:'In flight'
})[o.stage]||'Kitchen';
export const ticketText=o=>'#'+o.number+(o.kind==='online'?' · Pad '+(o.pad+1):o.kind==='table'?' · Share':'');
export const beltTime=24,spacing=8.011;
export function ovenPosition(o,clock){
 const t=clock-o.start;
 // The last rollers slow down at the output so a tray can rise clear of
 // the belt, align with its slot, then slide into the open rack.
 const u=clamp(t/beltTime),brake=clamp((u-.65)/.35);
 const z=kitchen.load.z-4.988*u+.731*brake*brake;
 // A two-place lift on the input end keeps the walking aisle clear.
 // The next tray stays high until the previous pan is a diameter away.
 const gap=Math.max(0,-t/spacing);
 const lift=Math.floor(gap)+clamp((gap%1)*2.34);
 return {x:kitchen.load.x,y:1.011+lift*.345,z,yaw:0};
}
// Four counter guests, three pads and two sharing pies may all finish
// before anyone starts packing. Reserve their actual space, including boxes.
export const outputRack={x:29.109,z:33.493,pitch:1.019,top:1.762,gap:.333,rows:5};
const rackRow=i=>[1,0,2,3,4][Math.floor(i/2)];
export const rackAddress=i=>'ABCDE'[rackRow(i)]+(i%2===0?'2':'1');
export function rackSpot(i){
 const {x,z,pitch,top,gap}=outputRack;
 return point(x+(i%2?-.5:.5)*pitch,z,top-rackRow(i)*gap);
}
export const transferTime=1.02;
export function outputPosition(o,clock){
 const end=rackSpot(o.rack);
 if(o.form!=='baked'||!o.fromOven||clock-o.since>=transferTime)return end;
 const t=clamp((clock-o.since)/transferTime);
 const ease=u=>u*u*(3-2*u);
 const a=ease(clamp(t/.54)),b=ease(clamp((t-.545)/.455)),start=ovenPosition(o,o.start+beltTime);
 return point(mix(start.x,end.x,a),mix(start.z,end.z,b),mix(start.y,end.y,a));
}
export const statusText=(o,clock)=>{
 if(o.stage!=='oven')return stageLabel(o);
 const t=clock-o.start;return t<0?'Load '+Math.ceil(-t)+'s':Math.max(1,Math.ceil(beltTime-t))+'s';
};
