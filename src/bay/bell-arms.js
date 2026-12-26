import * as T from 'three';
import {box,cyl,rod,ring,blob,soft,group,lit,glass,bake,dispose,shadow,paint,beam,v3,join,face} from './kit.js';
import {TAU,clamp,mix} from './math.js';
import {H,slate,block,iron,mortar,rim,pearl,bronze,honey,fire,blue,rose,wine,indigo} from './bell-stone.js';
import {blueprint,weapons,rarityInk,armorLook} from './bell-data.js';

const silver='#c1ced8',shine='#fce1a7',dark='#30242e',brass='#cf8942',tape='#583442';
export const knightLook=(load)=>({kind:'bell',body:{hair:8,beard:0,build:2,skin:3,jaw:.99},clothes:{top:'polo',outer:'',shoes:'boots',bottom:'black',wrist:'',face:''},options:armorLook(load)});
function pointed(p,x,y,z,w,h,d,c){
  const v=cyl(p,x,y+h/2,z,w,h,c,4,.012);v.scale.z=d;return v;
}
function blade(a,n,edge,trim,tone){
  const wide=n===1?.046:n===3?.094:.068,top=n===1?1.061:.984;
  cyl(a,0,0,0,.033,.383,tape,7);
  for(const s of [-1,1]){
    box(a,s*.096,.138,0,.241,.046,.072,trim,0,s*(n%2?-.32:.296));
    blob(a,s*.198,.138+(n%2?-.079:.066),0,.038,.041,.043,trim,true);
  }
  box(a,0,.171,0,.153,.147,.106,trim,0,H*.5);
  box(a,0,.174,0,.079,.079,.121,lit(tone),0,H*.5);
  blob(a,0,-.211,0,.052,.067,.054,trim,true);
  const m=cyl(a,0,(top+.214)/2,0,wide,top-.214,edge,4,.806);m.scale.z=.029;
  box(a,0,(top+.26)/2,0,.017,top-.251,.058,n>1?lit(tone):paint(edge,.618));
  pointed(a,0,top,0,wide*.808,.204,.029,edge);
  if(n===2)for(const s of [-1,1])pointed(a,.081*s,.215,0,.039,.305,.013,trim).rotation.z=s*.292;
  if(n===3)for(let i=0;i<3;i++)ring(a,0,.41+i*.184,0,.05,.011,trim,0,0,0,6);
}
function shield(a,n,edge,trim,tone){
  cyl(a,0,0,.044,.367,.095,trim,n===1?8:10,.904,H);
  cyl(a,0,0,.102,.304,.045,n===0?'#334557':n===1?'#593530':n===2?wine:'#47467d',10,1,H);
  for(let j=0;j<8;j++){
    const ang=j*Math.PI/4;
    box(a,Math.cos(ang)*.246,Math.sin(ang)*.246,.131,.064,.032,.035,n>1?lit(tone):trim,0,ang);
  }
  cyl(a,0,0,.146,.145,.061,edge,8,.733,H);
  blob(a,0,0,.183,.078,.082,.056,lit(tone),true);
  rod(a,[-.101,0,0],[.102,0,0],.036,dark);
}
function axe(a,n,edge,trim,tone){
  cyl(a,0,.211,0,.043,1.283,n===1?'#515165':tape,8);
  for(let i=0;i<4;i++)cyl(a,0,.37*i-.39,0,.056,.071,trim,8);
  for(const side of [-1,1]){
    const p=group(a,0,.706,0,side===1?0:Math.PI);
    if(side===-1&&n===0){rod(p,[.01,0,0],[.216,0,0],.071,edge,6,.024);continue;}
    const wide=n===2?.339:.304;
    const v=[[0,-.076,0],[wide*.537,-.126,0],[wide*.825,-.268,0],[wide,-.095,0],[wide,.103,0],[wide*.767,.227,0],[wide*.661,.121,0],[0,.089,0]];
    for(const s of [-1,1]){
      const points=v.map(([x,y])=>[x,y,s*.038]);
      const ids=[0,1,7,1,2,3,3,4,6,4,5,6,1,3,6,1,6,7];
      face(p,points,n===2?brass:edge,s>0?ids:ids.reverse());
      for(let i=2;i<5;i++)rod(p,points[i],points[i+1],.025,n>1?lit(tone):silver,5);
    }
    for(let i=0;i<v.length;i++){
      const [x,y]=v[i],[x2,y2]=v[(i+1)%v.length];
      face(p,[[x,y,.038],[x,y,-.038],[x2,y2,-.038],[x2,y2,.038]],trim);
    }
  }
  box(a,0,.716,0,.152,.19,.14,trim);box(a,0,.714,0,.109,.109,.16,lit(tone),0,H*.5);
  pointed(a,0,.79,0,.062,.224,.07,edge);
}
function staff(a,n,edge,trim,tone){
  cyl(a,0,-.061,0,.034,1.797,n===0?wood:edge,8,1.117);
  for(let i=0;i<3;i++)cyl(a,0,.73-i*.81,0,.046,.107,trim,8);
  ring(a,0,.913,0,.15,.024,trim,0,0,0,n===1?6:10);
  blob(a,0,.928,0,.091,.156,.084,lit(tone),true);
  if(n>0)for(const s of [-1,1]){
    rod(a,[0,.585,0],[s*.166,.844,0],.027,trim);
    pointed(a,s*.175,.857,0,.038,.236,.044,edge).rotation.z=s*.222;
    if(n>1)blob(a,s*.167,1.138,0,.036,.056,.031,lit(tone),true);
  }
}
const wood='#674236';
function bow(a,n,edge,trim,tone){
  cyl(a,0,0,0,.029,.35,dark,9);
  for(const s of [-1,1]){
    const points=[[0,s*.162,0],[0,s*.38,-.016],[0,s*.541,-.079],[0,s*.684,-.233],[0,s*.753,-.217]];
    for(let j=0;j<4;j++){
      rod(a,points[j],points[j+1],.037-j*.005,j===3?trim:n?edge:wood,7,.846);
      if(j<3&&n>1)rod(a,points[j].map((x,i)=>i===2?x+.028:x),points[j+1].map((x,i)=>i===2?x+.029:x),.009,lit(tone));
    }
    if(n>=2)for(let i=0;i<3;i++)rod(a,[0,s*(.296+i*.069),-.029],[0,s*(.485+i*.09),.113-i*.028],.041,trim,5,.02);
  }
}
export function arrowModel(a){
  const o=group(a);rod(o,[0,0,0],[0,0,.796],.014,wood,6);
  cyl(o,0,0,.807,.039,.136,silver,4,0,H);
  for(const s of [-1,1])box(o,0,s*.024,.069,.013,.045,.139,rose,0,0,-.224*s);
  return bake(o);
}
export function armModel(parent,slot,design=blueprint[slot+'-0'],tier=0){
  const p=group(parent),n=design?.n||0,edge=n===0?silver:paint(design.color,1.61),trim=tier>1?'#f4bf61':bronze;
  const tone=slot==='staff'||n===3?blue:tier===3?honey:rarityInk[tier];
  ({sword:blade,staff,bow,axe,shield}[slot]||blade)(p,n,edge,trim,tone);
  return bake(p);
}
function kit(rig,h,load){
  const slot=weapons[h.slot]||'sword',item=load?.items[h.slot],d=blueprint[item?.design||slot+'-0'];
  const id=slot+d.key+(item?.tier||0),r=rig.rig;
  if(rig.armsKit?.id===id)return rig.armsKit;
  if(rig.armsKit)dispose(rig.armsKit.group);
  const a=group(r),u=armModel(a,slot,d,item?.tier||0);
  const k={id,group:a,u,slot};
  if(slot==='sword')k.v=armModel(a,'shield',d,item?.tier||0);
  if(slot==='staff'){
    k.pane=group(a);
    for(let i=0;i<5;i++){
      const q=group(k.pane,Math.cos(i*TAU/5)*.311,Math.sin(i*TAU/5)*.311,0);
      cyl(q,0,0,0,.259,.016,glass(blue),6,1,H);
      ring(q,0,0,.012,.253,.012,lit(blue),0,0,0,6);
    }
    ring(k.pane,0,0,0,.172,.021,lit('#f4ffef'),0,0,0,6);bake(k.pane);
    k.charges=Array.from({length:4},()=>blob(a,0,0,0,.064,.064,.064,lit(blue),true));
  }
  if(slot==='bow'){
    k.strings=[-1,1].map(()=>cyl(a,0,0,0,.006,1,pearl,4));
    k.arrow=arrowModel(a);
  }
  k.drink=group(a);
  blob(k.drink,0,.038,0,.077,.085,.068,lit('#fa5346'));
  cyl(k.drink,0,.122,0,.035,.071,bronze,8);cyl(k.drink,0,.171,0,.041,.024,shine,8);bake(k.drink);
  return rig.armsKit=k;
}
const at=(m,p,x=0,y=0,z=0)=>{m.position.set(...p);m.rotation.set(x,y,z,'YXZ');};
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const slide=(p,q,n)=>p.map((u,i)=>mix(u,q[i],n));
const sweep=(t,center,span=.32)=>ease((t-center+span/2)/span);
// Weapon grips and palms share rig coordinates. They stay attached through
// guard, windup, contact and recovery, including during a stride.
export function knightPose(rig,h,t,p,load){
  if(!h)return {};
  const k=kit(rig,h,load),a=h.action||'',v=h.progress||0;
  const active=a==='attack'||a==='riposte'||a==='counter',blocking=!!h.guard;
  const wave=active?Math.sin(clamp(v)*Math.PI):0;
  const rest=1-wave,recoil=Math.max(0,h.hit||0)*4.77,hit=clamp(recoil);
  const walk=p.walk||0,move=.021*Math.sin(t*2.1)+walk*.047*Math.abs(Math.sin(p.phase||0));
  let R=[-.372,1.04+move,.241],L=[.359,1.096+move,.281],lean=0,duck=0,twist=0;
  const side=h.swing===2?-1:1;
  const item=k.u;k.drink.visible=false;
  item.visible=true;
  if(k.slot==='sword'){
    const follow=sweep(v,.362,.377),pull=active?Math.sin(Math.min(v*2.52,1)*Math.PI):0;
    if(a==='riposte'){
      const thrust=Math.sin(clamp((v-.111)/.66)*Math.PI);
      R=[-.241,1.201+.101*wave,.196+.492*thrust];at(item,R,mix(.766,H,wave),.241*wave,.239*rest);
      lean=-wave*.7;
    }else if(h.swing===3&&active){
      R=[-.196,1.12+wave*(.771-follow*.924),.224+.427*wave];
      at(item,R,.714+wave*(-1.341+3.062*follow),0,.282*rest);
      duck=.41*wave*follow;
    }else{
      const arc=side*wave*(follow*2-1);
      R=slide(R,[arc*.4-.087,1.251+.206*pull,.479],wave);
      at(item,R,.824+wave*.67+.203*arc,arc*1.49,.421*rest+side*.259*wave);
      twist=.4*arc;lean=-.4*arc;
    }
    if(blocking)L=[.051,1.238+move,.482-hit*.142];
    else L=[.356+.089*wave,1.121+move,.32-wave*.161];
    at(k.v,L,blocking?-.067+hit*.341:-.083,blocking?.087:1.037+.251*wave,.148);
    if(blocking)duck=.29;
  }else if(k.slot==='staff'){
    const hit=sweep(v,.31);
    R=[-.368,1.003+move+.419*wave,.228+wave*.229];
    L=blocking?[.13,1.217,.503]:[.298-.318*wave,1.076+move+.195*wave,.193+.363*wave];
    at(item,R,.026+wave*(hit*1.273-.334),.042,.167);
    k.pane.visible=blocking;k.pane.position.set(0,1.293,.677);k.pane.rotation.z=t*.257;
    for(let i=0;i<4;i++){
      const m=k.charges[i],ang=t*2+i*H;m.visible=i<h.panes;
      m.position.set(Math.cos(ang)*.472,1.45+.157*Math.sin(ang),Math.sin(ang)*.358);
    }
    if(blocking)duck=.156;
  }else if(k.slot==='axe'){
    const heavy=h.swing===2||a==='counter',hit=sweep(v,heavy?.504:.458,.32);
    const arc=side*wave*(hit*2-1);
    R=blocking?[-.301,1.213,.386]:[-.31+arc*.362,1.029+move+wave*(heavy?.568-hit*.924:.164),.284+wave*.227];
    const rx=blocking?.192:.425+wave*(heavy?-1.668+hit*3.546:.971),ry=blocking?0:arc*1.313,rz=blocking?-1.43:-.81+wave*.768;
    at(item,R,rx,ry,rz);
    const n=v3(0,blocking?.536:.426,0).applyQuaternion(item.quaternion);
    L=[R[0]+n.x,R[1]+n.y,R[2]+n.z];duck=blocking?.3:wave*hit*.66;
    twist=.436*arc;
  }else{
    const strength=h.draw||0,fire=a==='shot',draw=h.drawing||fire;
    const lift=draw?fire?1-v*.947:1:0;
    const stretch=fire?0:strength;
    const y=1.385+Math.sin(p.pitch||0)*.496;
    L=slide([.34,1.046+move,.297],[.035,y,.598],lift);
    R=slide([-.31,.964+move,.222],[-.078-stretch*.068,y+.018-Math.sin(p.pitch||0)*.463,.381-.441*stretch],lift);
    at(item,L,-(p.pitch||0)*lift,0,.386-.434*lift);
    k.arrow.visible=!!h.drawing||!!h.nock;
    const anchor=draw&&!fire?v3(...R):v3(0,0,-.217).applyQuaternion(item.quaternion).add(item.position);
    const dir=v3(0,Math.sin(p.pitch||0),Math.cos(p.pitch||0));
    k.arrow.position.copy(anchor);k.arrow.quaternion.setFromUnitVectors(v3(0,0,1),dir);
    for(let i=0;i<2;i++){
      const point=v3(0,i?.753:-.753,-.217).applyQuaternion(item.quaternion).add(item.position);
      join(k.strings[i],anchor,point,.005);
    }
    twist=lift*-.34;
  }
  const drink=a==='flask',kneel=a==='aid'||a==='take',carry=h.carry,using=kneel||drink||a==='turn'||carry||a==='strike';
  if(using||h.down){
    const down=h.down?1:Math.sin(Math.PI*clamp(v));
    duck=h.down?1.079:drink?.115:kneel?down*1.093:.116;
    item.visible=false;if(k.v)k.v.visible=false;if(k.pane)k.pane.visible=false;
    if(k.strings)for(const s of [...k.strings,k.arrow])s.visible=false;
    L=[.23,.899-duck*.43,.374];R=[-.26,.996-duck*.567,.448];
    if(drink){
      const q=ease(v*2.2)*ease((1-v)*4);
      R=slide(R,[-.041,1.475,.285],q);
      k.drink.visible=true;at(k.drink,R,-1.523*q,0,-.323*q);
    }else if(h.down){
      L=[.276,.229,.367];R=[-.264,.219,.336];
    }else if(a==='strike')R=[-.22,.976+.653*down,.484];
    else if(a==='turn')for(const [j,palm] of [L,R].entries()){
      const angle=TAU*v+j*Math.PI;
      palm[0]=Math.cos(angle)*.239;palm[1]=1.182+Math.sin(angle)*.243;palm[2]=.493;
    }else if(carry){L=[.187,1.023,.398];R=[-.156,1.042,.405];}
  }
  if(a==='evade'){
    const roll=Math.sin(v*Math.PI);duck=roll*.957;
    for(const p of [L,R])p[1]-=duck*.346;
    for(const z of [item,k.v])if(z)z.position.y-=duck*.346;
  }
  let pitch=(p.pitch||0)*.426;
  if(drink)pitch+=Math.sin(Math.PI*v)*.446;
  if(h.down)pitch=-.591;
  rig.rig.rotation.set(hit*-.171+(h.down?.323:0),twist,(a==='evade'?-.32*Math.sin(v*TAU):0)+hit*.135);
  rig.rig.position.z=h.down?-.209:hit*.134;
  return {hands:[R,L],lean,duck,pitch,walk:h.down?0:walk};
}
