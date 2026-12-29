import {group,lit,box,soft,cyl,label,ring,rod,shadow,adjustable} from './kit.js';
import {brass,cream,ink,oak,plant,pine,rug} from './props.js';
import {Person} from './people.js';
import {dist,money} from './math.js';
import {fieldRules} from './field-rules.js';
import {fieldPowers} from './kit-state.js';
import {craftReason,recipes,showParts} from './economy.js';
import {benches} from './bench-plan.js';
import {workbench} from './bench-art.js';
import {tableModel} from './target-figures.js';

const steel='#627989',blue='#244359',white='#c9e5db',aqua='#70edcf',H=Math.PI/2;
export const stands=[3.188,.149,-2.89].map((z,i)=>({
 key:fieldPowers[i],x:-3.96,z,owner:'tidePower'+i,
 recipe:recipes.find(r=>r.shop==='tide'&&r.gear===fieldPowers[i])
}));
function emblem(p,key,x,y,z,r){
 const a=group(p,x,y,z);a.scale.setScalar(r);
 const c=lit(fieldRules[key].color);
 if(key==='Cold front'){
   for(let k=0;k<6;k++){
     const arm=group(a);arm.rotation.z=k*Math.PI/3;
     box(arm,0,.466,0,.105,.944,.111,c);
     for(const s of [-1,1])box(arm,s*.184,.619,0,.09,.504,.119,c,0,-s*.81);
   }
 }else if(key==='Overdrive'){
   ring(a,-.388,0,0,.42,.095,c,0,0,0,14);ring(a,.388,0,0,.42,.095,c,0,0,0,14);
 }else{
   box(a,.056,.352,0,.314,1.29,.116,c,0,-.558);
   box(a,-.051,-.352,0,.314,1.29,.116,c,0,-.558);
   box(a,0,0,0,.82,.194,.115,c);
 }
}
function showcase(p,{key,x,z}){
 const a=group(p,x,0,z,H),c=fieldRules[key].color;
 shadow(a,0,0,3.93,1.98);
 box(a,0,1.48,-.59,2.544,2.946,.222,blue);
 box(a,0,1.328,-.398,2.254,2.35,.203,ink);
 for(const side of [-1,1]){
   box(a,side*1.223,1.417,-.397,.094,2.638,.204,steel);
   box(a,side*1.166,1.672,-.267,.04,1.51,.077,lit(c));
 }
 soft(a,0,.527,.046,2.309,1.014,1.062,blue);
 box(a,0,.936,.062,2.411,.113,1.224,oak);
 label(a,key,0,2.684,-.339,2.101,.391,cream,blue,0,'Headland');
 label(a,fieldRules[key].note,0,.557,.59,2.088,.342,white,blue);
 cyl(a,0,1.674,-.263,.677,.162,steel,18,1,H);
 cyl(a,0,1.674,-.17,.595,.049,ink,18,1,H);
 ring(a,0,1.674,-.131,.594,.021,brass,0,0,0,20);
 emblem(a,key,0,1.674,-.104,.494);
 for(let i=0;i<3;i++){
   const x=(i-1)*.217;
   cyl(a,x,1.087,.371,.079,.188,c,9);
   for(const y of [1.022,1.175])cyl(a,x,y,.371,.081,.056,ink,9);
   box(a,x,1.098,.448,.061,.032,.014,lit(cream));
 }
 const lamp=box(a,0,.785,.609,.583,.045,.037,lit(aqua)),apply=adjustable(lamp);
 let on;
 return active=>{
   if(active===on)return;
   on=active;lamp.position.z=on?.598:.552;apply();
 };
}
function till(p,z){
 soft(p,0,.536,z,4.158,1.08,1.094,pine);
 box(p,0,1.099,z,4.258,.121,1.174,cream);
 for(const y of [.224,.95])box(p,0,y,z+.548,3.998,.029,.034,brass);
 label(p,'T I D E L I N E',0,.607,z+.565,3.243,.546,cream,pine,0,'Headland');
 const till=group(p,1.289,1.162,z,.231);
 box(till,0,.036,0,.577,.072,.548,ink);
 box(till,0,.211,0,.106,.36,.142,steel);
 soft(till,0,.31,.093,.566,.317,.096,blue);
 box(till,0,.31,.15,.463,.223,.016,lit(aqua));
 const person=new Person(p,{skin:2,hair:5},{top:'polo',bottom:'jeans'},'town',{apron:blue});
 person.root.position.set(-.117,.019,z-.865);person.root.userData.mobile=true;
 return person;
}
export function tideline(g,w,l,p,{open,inspect}){
 const block=(x,y,z,width,h,d,owner)=>w.solid(l.x+x,y+.052,l.z+z,width,h,d,{owner});
 box(p,0,.01,0,9.627,.021,13.602,'#69958e');
 for(let i=-3;i<=3;i++)for(const x of [-.684,.684])box(p,x,.024,i*1.836,.078,.008,1.643,white);
 rug(p,0,5.311,3.194,1.825,blue);
 for(const side of [-1,1]){
   box(p,side*4.769,1.475,0,.103,2.962,13.679,blue);
   plant(p,side*3.766,.04,5.366,1.365,steel,true);block(side*3.766,.483,5.366,.689,.98,.692);
   for(const z of [4.161,-.761,-4.897]){
     const x=side*2.58;
     for(const m of [-1,1])rod(p,[x+m*.925,3.887,z],[x+m*.925,3.073,z],.024,ink,5);
     soft(p,x,3.05,z,2.312,.115,.267,ink);
     box(p,x,2.981,z,2.112,.054,.204,lit(cream));
   }
 }
 box(p,0,1.548,-6.747,9.628,3.086,.065,blue);
 for(let i=0;i<3;i++)emblem(p,fieldPowers[i],(i-1)*1.433,2.25,-6.569,.527);
 const z=-l.d*.265,person=till(p,z);
 block(0,.591,z,4.258,1.174,1.19,'tideDesk');block(-.117,.903,z-.865,.671,1.819,.597);
 w.focus('tideDesk',l.x,1.202,l.z+z+.633,'Tideline',()=>open(0),{
   r:2.859,size:1.347,owner:'tideDesk',sub:'Field powers, doses & parts'
 });
 const update=stands.map(a=>{
   const {key,x,z,owner,recipe}=a;
   block(x,1.399,z,1.37,2.786,2.449,owner);
   w.focus(owner,l.x+x+.648,1.347,l.z+z,key,()=>inspect(recipe),{
     r:2.863,size:1.141,owner,
     sub:()=>money(recipe.cost)+' · '+(craftReason(g.s,recipe)||showParts(recipe.parts))+(g.s.power===key?' · Chosen':'')
   });
   return showcase(p,a);
 });
 const b=benches.pool,t=b.point;
 (w.benchRigs??={})[b.id]=workbench(p,b,tableModel);
 block(b.u,.455,b.v,b.width,.94,1.261,b.id);
 w.focus(b.id,t.x,t.y,t.z,b.name,()=>g.beginBench(b),{r:2.636,size:1.097,sub:()=>g.benchStatus(b),owner:b.id});
 label(p,'TRY FIELD POWERS',b.u,.663,b.v+.607,2.137,.211,cream,blue);
 label(p,'P R A C T I C E',4.657,2.217,b.v,3.804,.556,cream,blue,-H,'Headland');
 w.update.push(()=>{
   if(!p.visible||dist(g.p,l)>10)return;
   person.animate({t:g.elapsed,headYaw:Math.sin(g.elapsed*.841)*.291,wave:g.elapsed%14<.785?1:0});
   for(let i=0;i<update.length;i++)update[i](stands[i].key===g.s.power);
 });
}
