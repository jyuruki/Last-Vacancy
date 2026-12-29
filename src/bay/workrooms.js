import {group,box,cyl,rod,soft,shadow,label,lit,ring} from './kit.js';
import {ink,oak,maple,brass,wood,cream,pine,plant,lamp} from './props.js';
import {Person} from './people.js';
import {dist} from './math.js';
import {workshopSpecs,benches} from './bench-plan.js';
import {workbench} from './bench-art.js';

const sides=[-1,1],H=Math.PI/2,copper='#ec8949',steel='#8aa4a6',plate='#384652';
function pendant(p,x,z,h,accent){
 rod(p,[x,3.911,z],[x,h+.251,z],.017,ink,5);
 cyl(p,x,h+.245,z,.073,.149,brass,8);
 cyl(p,x,h+.11,z,.351,.196,accent,10,.311);
 cyl(p,x,h,z,.345,.037,lit('#ffe6ac'),10);
}
function forge(p,l,block){
 const rear=-l.d/2+.177;
 box(p,0,.018,0,l.w-.446,.022,l.d-.417,'#69747a');
 for(const x of [-6,0,6]){
   box(p,x,3.71,0,.161,.242,l.d-.41,plate);
   box(p,x,3.608,0,.313,.059,l.d-.41,ink);
   for(const z of [-4.8,1.14,6.12])pendant(p,x,z,3.079,pine);
 }
 for(const s of sides){
   box(p,s*1.61,.031,2.26,.072,.012,13.2,'#eec670');
   box(p,s*5.99,1.5,rear+.423,.26,3.08,.144,plate);
   const x=4.157*s;
   const a=group(p,x,0,rear+.738);
   box(a,0,1.214,0,3.094,2.441,1.222,plate);
   cyl(a,0,2.818,0,.666,1.577,ink,9,.67);
   for(const y of [.42,2.165,2.46])box(a,0,y,.078,3.32,.149,1.461,ink);
   for(const t of sides){
     box(a,t*1.216,1.313,.738,.186,1.742,.119,steel);
     rod(a,[t*.849,2.526,.092],[t*.849,3.881,.092],.122,copper);
   }
   box(a,0,1.296,.648,2.176,1.35,.171,ink);
   for(let i=0;i<4;i++)box(a,0,.842+i*.275,.748,1.942,.118,.059,lit(['#ff8c3b','#fdb446','#ffda81','#ff943d'][i]));
   for(let i=-3;i<=3;i++)box(a,i*.31,1.29,.809,.061,1.302,.052,plate);
   block(x,1.46,rear+.812,3.338,2.921,1.552);
 }
 // Horizontal stock racks and a low work island leave the shop aisle open.
 for(const s of sides){
   const x=s*(l.w/2-.828);
   for(let i=-1;i<=1;i++){
     const z=i*4.36,a=group(p,x,0,z,-s*H);
     for(const t of sides)box(a,t*1.765,1.248,-.097,.142,2.496,.56,plate);
     for(let j=0;j<3;j++){
       box(a,0,.381+j*.807,0,3.792,.092,.814,ink);
       for(let k=-1;k<=1;k++){
         cyl(a,0,.544+j*.807,k*.243,.11,3.298,j===0?steel:j===1?copper:brass,7,1,0,H);
       }
     }
     block(x,1.252,z,.868,2.504,3.797);
   }
 }
 const x=-4.976,z=.51;
 shadow(p,x,z,6.652,3.11);
 box(p,x,.434,z,3.989,.858,1.352,plate);
 box(p,x,.917,z,4.191,.137,1.477,steel);
 for(const s of sides){
   const cx=x+s*1.04;
   box(p,cx,.493,z+.695,1.916,.612,.04,pine);
   box(p,cx,.694,z+.739,.411,.046,.063,brass);
   for(let j=0;j<4;j++)box(p,cx+(j%2-.5)*.313,1.075+Math.floor(j/2)*.184,z,.302,.176,.695,s<0?copper:ink);
 }
 block(x,.731,z,4.189,1.466,1.492,'foundryStock');
 box(p,0,2.347,rear,4.706,1.778,.094,pine);
 for(const s of sides){
   box(p,s*1.535,2.357,rear+.095,1.271,.042,.07,copper);
   box(p,s*1.351,2.241,rear+.095,.851,.039,.07,brass);
   box(p,s*.239,2.456,rear+.137+s*.049,.103,1.421,.062,brass,0,-s*.748);
   box(p,s*.617,2.862,rear+.137,.656,.222,.103,steel,0,-s*.748);
 }
 for(const s of sides)for(const z of [-7.835,-3.922,0,3.922,7.835]){
   box(p,s*(l.w/2-.207),3.248,z,.076,.778,3.727,plate);
   box(p,s*(l.w/2-.24),3.248,z,.066,.631,3.521,'#80a6ab');
   for(const k of [-1,0,1])box(p,s*(l.w/2-.277),3.248,z+k*.853,.051,.678,.048,plate);
 }
}
function lightRoom(p,l,block){
 const rear=-l.d/2+.176;
 box(p,0,.012,.711,3.188,.011,8.578,pine);
 for(const s of sides){
   box(p,1.45*s,.019,.711,.047,.009,8.448,brass);
   box(p,2.19*s,1.678,rear,.163,3.376,.151,wood);
   plant(p,s*3.894,0,-4.754,1.88,pine,true);
   block(s*3.894,.711,-4.754,.677,1.422,.677);
   for(const z of [-2.95,1.62])pendant(p,s*1.612,z,2.83,s<0?copper:pine);
 }
 for(let j=-2;j<=2;j++){
   box(p,4.806,.656,j*2.02,.101,1.253,1.986,pine);
   box(p,4.743,1.298,j*2.02,.151,.085,2.026,oak);
   box(p,4.748,.572,j*2.02,.059,.85,1.671,'#366664');
   if(j%2===0){
     rod(p,[4.702,2.733,j*2.02],[4.45,2.733,j*2.02],.027,brass);
     cyl(p,4.448,2.614,j*2.02,.193,.239,lit('#ffdd91'),8,.69);
     cyl(p,4.448,2.77,j*2.02,.159,.103,pine,8,.23);
   }
 }
 const x=-3.956;
 box(p,x-.662,1.379,.005,.22,2.764,7.116,pine);
 for(let i=-1;i<=1;i++){
   const a=group(p,x,0,i*2.341,H);
   box(a,0,.306,0,2.324,.569,.888,wood);
   box(a,0,.603,0,2.303,.066,.941,maple);
   for(const s of sides){
     const beacon=(s>0)===(i!==0);
     lamp(a,s*.462,.634,0,beacon?1.54:1.335,beacon?brass:pine,true,beacon);
     box(a,s*.462,.304,.459,.851,.34,.062,oak);
     box(a,s*.462,.308,.49,.221,.069,.018,brass);
   }
 }
 block(x-.108,1.166,0,1.212,2.332,7.068,'lampStock');
 // A small harbor relief uses the same lenses as the floor Beacons.
 box(p,0,1.918,rear,4.206,2.202,.082,pine);
 for(let i=0;i<4;i++)box(p,0,1.02+i*.08,rear+.051,3.98-i*.63,.024,.029,'#9ac8ac');
 cyl(p,0,1.959,rear+.088,.692,.094,brass,18,1,H);
 cyl(p,0,1.959,rear+.142,.621,.063,pine,18,1,H);
 ring(p,0,1.959,rear+.174,.533,.017,brass,0);
 for(const s of sides)box(p,s*1.047,2.28,rear+.067,.973,.041,.024,lit('#ffdd91'),0,s*.17);
 lamp(p,0,1.279,rear+.347,1.25,brass,true,true);
 block(0,1.34,rear+.105,1.803,2.74,.884);
}
function till(g,w,p,l,block){
 const id=l.id,steelworks=id==='foundry',z=-l.d*.265,accent=steelworks?plate:pine,trim=steelworks?copper:brass;
 const a=group(p,0,0,z);
 shadow(a,0,0,6.147,2.129);
 box(a,0,.511,0,4.113,.911,.94,accent);
 box(a,0,.182,.475,4.115,.052,.048,trim);
 soft(a,0,1.011,0,4.259,.113,1.083,steelworks?steel:maple);
 for(const s of sides){
   for(let k=0;k<4;k++)box(a,s*(1.12+k*.229),.578,.481,.109,.718,.06,steelworks?ink:wood);
   box(a,s*.996,.561,.484,.046,.758,.067,trim);
 }
 label(a,l.name,0,.599,.491,1.522,.251,cream,null,0,'Headland');
 box(a,-1.318,1.153,-.094,.552,.168,.441,ink);
 box(a,-1.318,1.327,-.217,.423,.219,.119,accent);
 box(a,-1.318,1.343,-.149,.347,.12,.022,lit('#8cd9b1'));
 if(!steelworks)lamp(a,1.446,1.062,-.064,.665,brass,true,true);
 else for(let j=0;j<3;j++)soft(a,1.287+(j-1)*.209,1.13,-.023,.192,.126,.468,copper);
 block(0,.56,z,4.26,1.123,1.084,id+'Desk');
 const clerk=new Person(a,{skin:l.style%5,hair:(l.style+1)%8},{top:'polo',bottom:'jeans'},'town',{apron:steelworks?pine:wood});
 clerk.root.position.set(.237,0,-.916);clerk.root.userData.mobile=true;
 let next=0;
 w.update.push(()=>{
   if(!p.visible||g.elapsed<next)return;
   const d=dist(g.p,l);
   next=g.elapsed+(d<l.d/2?0:.203);
   clerk.animate({t:g.elapsed,headYaw:Math.sin(g.elapsed*.864)*.222,wave:d<4&&g.elapsed%9<1?1:0});
 });
 const use=()=>g.shop(id);
 w.focus(id+'Desk',l.x,1.114,l.z+(z+.58)*l.front,l.name,use,{size:1.426,r:3.025,
   sub:steelworks?'Refine · Tune · Parts':'Craft · Parts'});
 if(steelworks){
   w.focus('foundryStock',l.x-4.976*l.front,1.188,l.z+1.183*l.front,'Refine materials',use,{r:2.434,size:1.321});
 }else{
   for(let i=-1;i<=1;i++){
     w.focus('lampStock'+i,l.x-3.51*l.front,1.554,l.z+i*2.341*l.front,'Browse lighting',use,{owner:'lampStock',r:2.413,size:.942});
   }
 }
}
export function workroom(g,w,l,p){
 const spec=workshopSpecs[l.id];
 if(!spec||l.id==='second'||l.id==='tide')return false;
 const b=benches[spec.id];
 const block=(x,y,z,width,height,depth,owner)=>w.solid(l.x+x*l.front,y+.052,l.z+z*l.front,width,height,depth,{owner});
 if(b.id==='press')forge(p,l,block);
 else lightRoom(p,l,block);
 till(g,w,p,l,block);
 const rig=workbench(p,b);
 (w.benchRigs??={})[b.id]=rig;
 block(b.u,.434,b.v,b.width,.866,1.038,b.id);
 block(b.u,1.228,b.v,.889,.744,.736,b.id);
 const target=b.point;
 w.focus(b.id,target.x,target.y,target.z,b.name,()=>g.beginBench(b),{
   r:2.326,size:.812,sub:()=>g.benchStatus(b)
 });
 return true;
}
