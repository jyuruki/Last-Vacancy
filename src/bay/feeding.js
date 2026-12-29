import {clamp,TAU} from './math.js';
import {habitat,species,SEA} from './fish-data.js';

// Every kind has an accessible shore mark with the free cane. The same
// habitats and presentations also work away from visible schools.
export const schools=[
  [145.54,35.58,'silver','Wharf end','Silver flashes'],
  [146.97,44.31,'perch','Outer piling','Striped shoal'],
  [133.79,29.07,'scup','Quiet slip','Pink fins'],
  [137.92,-13.14,'flat','Parcel Pier','Stirred sand'],
  [132.4,64.32,'cunner','Kelp steps','Kelp ripples'],
  [135.92,69.95,'black','Kelp steps','Dark backs'],
  [132.04,78.93,'tog','Shell rocks','Broad tails'],
  [140.77,76.39,'striper','Shell rocks','Long silver runs'],
  [158.4,35.84,'mackerel','Wharf end','Tight circles'],
  [146.12,-17.38,'blue','Parcel Pier','Blue flashes'],
  [13.92,132.14,'bonito','Fern Bluff','Fast silver runs'],
  [6.29,130.86,'tunny','Fern Bluff','Breaking white water'],
  [158.77,43.37,'blue'],[175,59,'bonito'],[195,96,'tunny'],[187,245,'mackerel'],
  [213,382,'blue'],[228,472,'tunny'],[205,325,'striper'],[199,138,'black']
].map(([x,z,key,place,note],i)=>{
  const f=species[key];
  return {x,z,f,place,note,r:f.habitat===2?2.715:2.173,phase:i*5.191};
});
for(const s of schools)if(!s.note)s.note=schools.find(a=>s.f===a.f).note;
export function feeding(p){
  for(const q of schools){
    const x=p.x-q.x,z=p.z-q.z;
    if(x*x+z*z<q.r*q.r&&habitat(p)===q.f.habitat)return q;
  }
}
export function shoalFish(q,t,j){
  const kind=q.f,fast=kind.style==='run'||kind.style==='dart',benthic=kind.style==='deep';
  const rate=fast?1.143:kind.habitat===2?.894:.735;
  const u=t*rate+q.phase-.341*j;
  const a=u+.137*Math.sin(3*u+j),radius=q.r*(.404+.054*(j%3));
  const x=q.x+Math.sin(a)*radius,z=q.z+Math.cos(a)*radius*.715;
  const jump=kind.style==='jump',beat=(t+q.phase-j*.136+16)%4.37;
  const leap=jump&&beat<.592?4*beat*(.592-beat):0;
  const depth=benthic?.66+.317*Math.cos(a):.109+.059*Math.cos(u*4.1);
  const y=SEA-depth+leap*1.48;
  const length=(kind.max-(kind.max-kind.min)*(.118+.114*(j%5)))*.01;
  return {x,y,z,length,yaw:Math.atan2(.715*Math.sin(a),Math.cos(a))+.146*Math.sin(t*13+j),
    tilt:leap?clamp((.286-beat)*3,-.7,.735):Math.sin(3.55*u)*.082};
}
export function gullPath(q,t){
  const span=8.361,u=((q.phase+t)%span)/span,a=TAU*u;
  const dip=Math.sin(Math.PI*clamp((u-.13)/.56))**4;
  const x=q.x+6.849*Math.sin(a-.41*TAU),z=q.z+5.49*(1-dip)*Math.cos(a-.41*TAU);
  return {x,y:SEA+.13+(1-dip)*(5.269+.657*Math.sin(2*a)),z,u};
}
