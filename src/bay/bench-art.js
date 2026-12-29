import {box,soft,cyl,rod,ring,group,bake,lit,shadow,glow} from './kit.js';
import {ink,pine,brass,cream,wood,oak} from './props.js';
import {quartzAt} from './lens-pair.js';
import {handleAngle,smooth,payoutAt,shuttleAt} from './bench-motion.js';

const plate='#374451',steel='#9fb5b5',copper='#e77b41',heat='#ffd88c';
const sides=[-1,1],H=Math.PI/2;
function metal(a,x,y,z,hot=false){
 soft(a,x,y,z,.116,.064,.234,hot?lit(heat):copper);
 box(a,x,y+.034,z,.066,.005,.102,hot?lit('#fffaaf'):'#ffae6e');
}
function part(p,x=0,y=0,z=0){
 const a=group(p,x,y,z);a.userData.mobile=true;
 return a;
}
function finish(a){
 a.userData.mobile=false;bake(a);a.userData.mobile=true;
 return a;
}
function press(p){
 for(const side of sides){
   const x=side*.209-.038;
   box(p,x,1.204,-.078,.091,.634,.154,plate);
   cyl(p,x,1.233,.098,.024,.573,steel,8);
   for(const y of [.945,1.471])cyl(p,x,y,.098,.044,.088,brass,8);
 }
 soft(p,-.038,1.531,.011,.568,.155,.516,pine);
 soft(p,-.038,1.641,.005,.4,.071,.337,plate);
 for(let j=-2;j<=2;j++)box(p,-.038+j*.053,1.531,.272,.028,.052,.008,lit('#ffc475'));
 box(p,-.038,.889,.012,.58,.099,.603,plate);
 box(p,-.038,.949,.066,.369,.039,.459,steel);
 for(const side of sides)box(p,-.038+side*.077,.968,.098,.136,.019,.284,ink);
 const ram=part(p);
 cyl(ram,-.038,1.49,.074,.071,.407,steel,10);
 soft(ram,-.038,1.268,.088,.314,.093,.332,plate);
 box(ram,-.038,1.204,.088,.301,.041,.286,brass);
 finish(ram);
 box(p,.209,1.222,-.019,.078,.193,.533,pine);
 cyl(p,.271,1.239,.231,.082,.153,brass,10,1,0,H);
 // Brace the free hand on the near rail outside the shuttle's path.
 for(const s of sides)rod(p,[-.431+s*.124,.811,.493],[-.431+s*.124,.969,.578],.026,plate);
 cyl(p,-.431,.969,.578,.038,.286,brass,9,1,0,H);
 const lever=part(p,.319,1.239,.231);
 rod(lever,[0,0,0],[0,0,.399],.024,steel);
 cyl(lever,0,0,.399,.049,.255,copper,10,1,0,H);
 for(const s of sides)cyl(lever,s*.11,0,.399,.054,.018,brass,10,1,0,H);
 finish(lever);
 // The shuttle crosses in front of the posts before sliding into the die.
 box(p,-.391,.894,.388,1.109,.092,.317,plate);
 for(const s of sides)box(p,-.391,.945,.388+s*.091,1.036,.021,.031,steel);
 const shuttle=part(p);
 box(shuttle,0,0,0,.317,.022,.306,ink);
 for(const s of sides)box(shuttle,.15*s,.022,0,.015,.024,.307,brass);
 finish(shuttle);
 const scraps=part(p);
 for(const s of sides)for(const k of sides){
   box(scraps,s*.066,.061,k*.069,.105,.101,.101,copper,s*k*.155,.061);
   box(scraps,s*.066,.128,k*.069,.101,.036,.092,'#c56137',-.238*s);
 }
 finish(scraps);
 const pair=hot=>{
   const tray=part(p);
   for(const s of sides)metal(tray,s*.077,0,0,hot);
   return finish(tray);
 };
 const hot=pair(true),cold=pair(false);
 for(const s of sides)box(p,.834+s*.151,.877,.081,.067,.062,.567,steel);
 for(let j=-1;j<=1;j++)metal(p,.833+j*.146,.942,.09);
 return {set(u,t=-1){
   const work=t>=0?1:u;
   lever.rotation.x=-handleAngle(u);
   ram.position.y=-.149*smooth((u-.571)/.429);
   const bed=shuttleAt(u,t);
   shuttle.position.set(bed.x,bed.y,bed.z);
   scraps.visible=work<.823;
   if(scraps.visible){
     scraps.position.copy(shuttle.position);
     scraps.scale.y=1-.452*smooth((work-.604)/.221);
   }
   const tray=t<.565?hot:cold;
   hot.visible=work>=.823&&tray===hot;
   cold.visible=tray===cold&&t<1.372;
   if(tray.visible){
     const at=payoutAt(t);
     tray.position.set(at.x,at.y,at.z);tray.scale.setScalar(at.size);
   }
 }};
}
function jig(p){
 box(p,0,.871,0,1.64,.067,.877,wood);
 box(p,0,.909,.017,1.511,.018,.765,pine);
 cyl(p,0,.937,.162,.246,.051,ink,16,.93);
 ring(p,0,.965,.162,.196,.009,brass);
 for(const s of sides){
   cyl(p,s*.064,1.339,.162,.031,.028,lit('#ffe9ab'),8);
   box(p,s*.066,1.362,.041,.079,.081,.024,brass);
 }
 const lenses=sides.map(s=>{
   const x=s*.485;
   soft(p,x,.953,.188,.295,.061,.416,plate);
   for(const k of sides)box(p,x+k*.126,.994,.188,.018,.048,.416,brass);
   for(let i=-1;i<=1;i++)box(p,x,.986,.17+i*.085,.192,.01,.014,ink);
   box(p,s*.278,1.155,-.215,.063,.467,.075,brass);
   cyl(p,s*.278,1.416,-.215,.052,.086,steel,8);
   rod(p,[s*.278,1.371,-.215],[s*.118,1.371,.096],.018,brass);
   const q=part(p);
   soft(q,0,0,0,.117,.202,.178,'#98cbd2');
   soft(q,s*.052,0,0,.039,.187,.123,'#c8f2dc');
   box(q,-s*.022,.012,.09,.023,.14,.008,lit('#defffe'));
   for(const k of sides)box(q,0,k*.095,0,.121,.014,.183,brass);
   return finish(q);
 });
 cyl(p,0,1.137,.162,.121,.342,copper,10,.626);
 for(let i=0;i<3;i++)cyl(p,0,1.021+.106*i,.162,.121-i*.013,.035,cream,10);
 cyl(p,0,1.31,.162,.134,.047,ink,10);
 ring(p,0,1.329,.162,.117,.012,brass);
 const core=part(p);
 cyl(core,0,1.43,.162,.126,.199,lit('#ffe89e'),12);
 for(const s of sides)cyl(core,s*.092,1.43,.249,.007,.194,brass,6);
 const flare=glow(core,0,1.439,.206,.456,'#ffcc75');
 finish(core);
 box(p,0,1.436,-.266,.084,1.042,.084,brass);
 box(p,0,1.952,-.055,.113,.079,.546,pine);
 const cap=part(p,0,0,.162);
 cyl(cap,0,0,0,.17,.111,brass,10,.131);
 cyl(cap,0,-.062,0,.148,.026,ink,10);
 cyl(cap,0,.066,0,.027,.041,copper,8);
 cyl(cap,0,.22,0,.013,.293,steel,8);
 finish(cap);
 return {set(left,t=-1,right=0){
   const closed=smooth(t/.361),on=t>.319;
   cap.position.y=1.716-.113*closed;
   cap.rotation.y=closed*.628;
   core.visible=on;
   if(on)flare.scale.setScalar(.711+.266*Math.sin(Math.PI*smooth((t-.319)/.358)));
   for(let i=0;i<2;i++){
     const a=lenses[i],q=quartzAt(i?1:-1,i?right:left);
     a.visible=!on;a.position.set(q.x,q.y,q.z);
   }
 }};
}
export function workbench(p,b,special){
 const a=group(p,b.u,0,b.v),pressing=b.id==='press';
 const base=pressing?plate:wood,top=pressing?steel:oak,w=b.width;
 shadow(a,0,0,w*1.7,1.9);
 for(const s of sides){
   for(const k of sides)box(a,s*(w*.5-.14),.411,k*.381,.131,.822,.134,base);
   box(a,s*(w*.5-.14),.189,0,.118,.095,.811,base);
 }
 box(a,0,.221,-.188,w-.224,.046,.526,top);
 soft(a,0,.694,0,w-.106,.229,.941,base);
 box(a,0,.802,0,w,.094,1.036,top);
 for(const s of sides){
   box(a,s*w*.233,.687,.478,w*.445,.161,.037,pressing?pine:oak);
   box(a,s*w*.233,.713,.513,.337,.024,.051,brass);
 }
 const rig=special?special(a):pressing?press(a):jig(a);rig.set(0);
 return rig;
}
