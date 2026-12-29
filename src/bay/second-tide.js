import {group,box,soft,cyl,ring,rod,blob,bake,dispose,lit,label,shadow} from './kit.js';
import {benches} from './bench-plan.js';
import {workbench} from './bench-art.js';
import {cabinetJig} from './cabinet-jig.js';
import {Person} from './people.js';
import {ink,pine,wood,oak,cream,brass,plant,lamp,rug} from './props.js';
import {furniture} from './furniture.js';
import {product} from './catalogue.js';
import {dist,money} from './math.js';
import {day} from './save.js';
import {daily,craftReason,showParts,plans} from './economy.js';

const blue='#315164',teal='#49827c',berry='#9b4548',honey='#f5cd8c',H=Math.PI/2;
const pair=[-1,1];
export const bays=[3.483,-.694].flatMap(z=>pair.map(side=>({x:side*3.874,z,side,yaw:-side*H})));
export function estateDisplay(r,sold){
 const spec=product[r.home],small=spec.type==='small';
 return {name:r.name,item:sold?null:r.home,stand:small?.777:.198,
   tag:sold?'Collected':r.name+'  ·  '+money(r.cost),find:r.find};
}
function swingLamp(p,x,z){
 rod(p,[x,3.966,z],[x,2.942,z],.014,ink,5);
 cyl(p,x,2.917,z,.087,.12,brass,8);
 cyl(p,x,2.725,z,.453,.267,blue,12,.325);
 cyl(p,x,2.595,z,.431,.027,lit('#ffe0a1'),12);
}
function booth(p,b,index){
 const a=group(p,b.x,0,b.z,b.yaw);
 shadow(a,0,0,3.542,2.637);
 box(a,0,.082,0,3.126,.159,2.064,wood);
 box(a,0,.156,0,3.186,.081,2.149,oak);
 box(a,0,.743,-1.071,3.306,1.406,.111,teal);
 box(a,0,1.465,-1.069,3.384,.097,.169,brass);
 for(const side of pair){
   box(a,side*1.48,.14,.963,.072,.287,.139,brass);
   box(a,side*1.567,1.244,-1.072,.084,2.478,.139,oak);
   box(a,side*1.574,2.52,-1.072,.134,.175,.192,brass);
 }
 cyl(a,-1.287,2.219,-.961,.267,.061,blue,14,1,Math.PI/2);
 label(a,'0'+(index+1),-1.287,2.222,-.925,.366,.276,cream);
 box(a,0,.426,1.097,2.204,.366,.107,blue);
 box(a,0,.264,1.149,2.207,.042,.04,brass);
 for(const side of pair)box(a,side*.967,.21,1.058,.053,.415,.071,ink);
 swingLamp(p,b.x,b.z);
 return a;
}
function stock(root,data){
 const a=group(root);
 if(data.item){
   if(data.stand>.2){
     box(a,0,.478,0,.798,.552,.597,blue);
     box(a,0,.751,0,.873,.066,.657,oak);
   }
   furniture(a,data.item,0,data.stand,0);
 }else{
   for(const s of pair){
     cyl(a,s*.865,.675,.65,.051,.934,brass,8);
     blob(a,s*.865,1.146,.65,.081,.081,.081,brass,true);
     rod(a,[s*.868,1.069,.65],[0,.764,.66],.03,berry);
   }
   label(a,'S O L D',0,1.062,-.986,1.67,.429,cream,berry);
 }
 label(a,data.tag,0,.429,1.158,2.079,.282,honey);
 return bake(a);
}
function counter(p,z){
 const a=group(p,0,0,z);
 box(a,0,.51,0,4.28,1.014,1.001,blue);
 for(const s of pair)for(let j=0;j<3;j++){
   const x=s*(1.28+j*.334);
   box(a,x,.565,.51,.276,.648,.062,teal);
   box(a,x,.567,.547,.181,.531,.036,pine);
 }
 soft(a,0,1.042,0,4.421,.139,1.161,wood);
 box(a,0,.984,.585,4.396,.033,.034,brass);
 label(a,'A D A',0,.666,.515,1.191,.443,cream,null,0,'Headland');
 label(a,'SECOND TIDE',0,.341,.515,1.579,.207,honey);
 lamp(a,-1.803,1.118,-.07,.796,brass,true,true);
 for(let i=0;i<4;i++)box(a,-1.18,1.156+.082*i,.068,.581,.077,.41,[berry,cream,pine,honey][i],i*.104);
 // Brass market scales mark the sell counter.
 const q=group(a,1.344,1.115,.05);
 cyl(q,0,.053,0,.261,.104,brass,12,1.033);
 cyl(q,0,.354,0,.033,.653,brass,8);
 box(q,0,.664,0,1.139,.034,.031,brass);
 blob(q,0,.719,0,.066,.066,.066,brass,true);
 for(const s of pair){
   const x=s*.509;
   cyl(q,x,.261,0,.213,.096,brass,12,1.33);
   for(const j of pair)rod(q,[x,.66,0],[x+.224*j,.306,0],.009,brass,4);
 }
 const ada=new Person(a,{skin:3,hair:4,dye:5,eyes:1,nose:2,freckles:true},{top:'coral',face:'round',bottom:'jeans'},'town',{apron:teal});
 ada.root.position.set(-.072,0,-.878);ada.root.userData.mobile=true;
 return ada;
}
function board(p){
 const a=group(p,-3.896,0,-4.238,.703);
 for(const s of pair)box(a,s*.911,1.284,0,.091,2.521,.126,wood);
 box(a,0,1.693,0,2.352,1.619,.114,blue);
 label(a,'Restorations',0,2.208,.072,2.072,.336,cream,null,0,'Headland');
 for(let i=0;i<plans.length;i++){
   const x=i<4?(i-1.5)*.542:(i-5)*.542,y=i<4?1.769:1.252;
   const sheet=group(a,x,y,.098);sheet.rotation.z=Math.sin(i)*.113;
   box(sheet,0,0,0,.463,.417,.029,cream);
   box(sheet,0,-.038,.018,.336,.222,.017,teal);
   ring(sheet,0,-.04,.033,.084,.008,honey,H,0,0,7);
   cyl(sheet,0,.146,.038,.037,.059,brass,6,1,H);
 }
}

export function secondTide(g,w,l,p,{inspect,open}){
 const z=-l.d*.265;
 const block=(x,y,v,width,height,depth,owner)=>w.solid(l.x+x,y+.052,l.z+v,width,height,depth,{owner});
 box(p,0,.009,0,l.w-.423,.018,l.d-.371,'#ab794f');
 rug(p,0,1.31,3.718,7.24,blue);
 for(const s of pair){
   box(p,s*5.274,1.255,0,.174,2.503,l.d-.416,teal);
   plant(p,s*4.293,.02,6.459,1.537,oak,true);block(s*4.293,.483,6.459,.686,.964,.687);
   box(p,s*3.824,3.726,0,.267,.365,l.d-.38,wood);
 }
 label(p,'S E C O N D   T I D E',0,2.562,-l.d*.5+.229,5.095,.692,cream,blue,0,'Headland');
 const ada=counter(p,z);
 block(0,.563,z,4.401,1.128,1.161,'secondDesk');
 block(-.072,.863,z-.878,.601,1.72,.521,'ada');
 w.focus('secondDesk',l.x-.068,1.28,l.z+z+.592,'Ada',()=>open(0),{owner:'secondDesk',size:.923,r:2.927,sub:'Finds, repairs & resale'});
 w.focus('secondSell',l.x+1.344,1.514,l.z+z+.201,'Sell to Ada',()=>open(2),{owner:'secondDesk',size:.459,r:2.515,sub:'Parts & sealed furniture'});
 board(p);block(-3.896,1.268,-4.238,1.826,2.531,1.766,'secondPlans');
 w.focus('secondPlans',l.x-3.814,1.699,l.z-4.168,'Restoration plans',()=>open(1),{owner:'secondPlans',size:1.114,r:2.758,
   sub:()=>g.s.plans.length+' / '+plans.length+' · Amber cases'});
 const b=benches.deck,target=b.point;
 (w.benchRigs??={})[b.id]=workbench(p,b,cabinetJig);
 block(b.u,.434,b.v,b.width,.866,1.038,b.id);
 block(b.u,1.39,b.v,1.767,1.102,.527,b.id);
 w.focus(b.id,target.x,target.y,target.z,b.name,()=>g.beginBench(b),{
   r:2.63,size:1.026,sub:()=>g.benchStatus(b)
 });
 const stands=bays.map((b,i)=>{
   const id='secondFind'+i,base=booth(p,b,i),mount=group(base);
   mount.userData.mobile=true;
   block(b.x,.608,b.z,2.245,1.216,3.166,id);
   return {b,id,mount};
 });
 let today=0,items=[],next=0;
 function restock(){
   const now=day({time:g.clock()});
   if(now!==today){today=now;items=daily(g.s,today);}
   for(const [i,a] of stands.entries()){
     const offer=items[i],sold=!!g.s.finds[offer.find];
     if(a.offer===offer&&a.sold===sold)continue;
     a.offer=offer;a.sold=sold;
     if(a.stock)dispose(a.stock);
     a.stock=stock(a.mount,estateDisplay(offer,sold));
   }
 }
 for(const a of stands){
   const {b,id}=a;
   w.focus(id,l.x+b.x-b.side*1.086,1.017,l.z+b.z,()=>a.offer?.name||'Daily find',()=>{
     const seen=a.offer;restock();
     if(a.offer!==seen)return g.tell('A new day · Check the new find');
     if(a.sold)return g.tell('Collected · More finds tomorrow');
     inspect(a.offer);
   },{owner:id,r:2.941,size:1.315,sub:()=>{
     if(!a.offer||a.sold)return 'Collected';
     const o=a.offer;
     return money(o.cost)+' · '+(craftReason(g.s,o,today)||showParts(o.parts));
   }});
 }
 w.update.push(()=>{
   if(!p.visible)return;
   const d=dist(g.p,l);
   if(g.elapsed>=next||!today){
     next=g.elapsed+(d<9?.198:.883);
     restock();
   }
   if(d<10&&Math.abs(g.p.x-l.x)<6)ada.animate({t:g.elapsed,headYaw:Math.sin(g.elapsed*.917)*.234,wave:d<3.1&&g.elapsed%10<.854?1:0});
 });
}
