import {clamp,mix} from '../math.js';
import {bake,box,group,dispose,lit} from '../kit.js';
import {result} from './core.js';

const outlet={x:.274,y:.951,z:.816};
const smooth=n=>{const a=clamp(n);return a*a*(3-2*a);};
export function dispenser(body){
  const {x,y,z}=outlet;
  box(body,x,y,z-.019,.229,.072,.038,'#112337');
  box(body,x,y,z,.172,.022,.008,'#040718');
  for(const side of [-1,1])box(body,x+side*.098,y,z,.009,.035,.008,lit('#ffcd65'));
}
function paper(parent){
  const root=group(parent);
  root.name='Regent ticket roll';
  let y=0,z=0;
  for(let i=0;i<3;i++){
    const a=group(root,0,y,z);
    a.rotation.x=[-.545,.285,-.178][i];
    const gold=lit(i===1?'#ffbb58':'#ffe08b'),ink=lit('#bf512e');
    box(a,0,-.052,0,.135,.104,.004,gold);
    for(let j=-3;j<=3;j++)box(a,j*.018,-.005,.0023,.011,.004,.001,ink);
    box(a,0,-.055,.0027,.034,.034,.001,ink,0,Math.PI/4);
    box(a,0,-.055,.0037,.018,.018,.001,gold,0,Math.PI/4);
    for(const side of [-1,1])box(a,side*.046,-.055,.003,.008,.054,.001,ink);
    y-=.104*Math.cos(a.rotation.x);z-=.104*Math.sin(a.rotation.x);
  }
  return bake(root);
}
export function ticketMotion(elapsed){
  const take=smooth((elapsed-.89)/.39),feed=smooth(elapsed/.647),fold=smooth((elapsed-1.28)/.42);
  const x=outlet.x+.11*take,y=outlet.y+.126*take,z=outlet.z+.078*take;
  const reach=smooth((elapsed-.248)/.586)*(1-smooth((elapsed-1.72)/.519));
  const draw=smooth((elapsed-.146)/.334)*(1-smooth((elapsed-2.094)/.288));
  return {x,y,z,reach,draw,take,feed,fold};
}
export function collectPose(hands,strip,time,d){
  if(!strip)return hands;
  const {x,y,z,reach,draw}=ticketMotion(time-strip.started);
  const r=hands[0];
  // Clear the lip of the panel before reaching under it for the strip.
  return [[mix(r[0],-x,reach),mix(r[1],y+.007,reach),mix(r[2],d-z-.122,draw)],hands[1]];
}
export function printTickets(m,run,time){
  if(m.strip&&(run?.token!==m.strip.token||time>m.strip.started+2.39)){
    dispose(m.strip.root);m.strip=null;
  }
  if(!m.practice&&run?.r.end&&m.paidToken!==run.token){
    m.paidToken=run.token;
    const amount=result(m.spec,run.r)?.tickets;
    if(amount)m.strip={root:paper(m.panel.parent),amount,token:run.token,started:time};
  }
  if(!m.strip)return;
  const {root,started}=m.strip;
  const {x,y,z,feed,fold,take}=ticketMotion(time-started);
  root.visible=feed>.002&&fold<.998;
  root.position.set(x,y,z);
  root.rotation.z=-.165*take;
  root.scale.set(1-fold*.719,feed*(1-fold*.919),feed);
}
