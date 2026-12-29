import {seatTarget} from './seating.js';
import {group,box,soft,cyl,blob,ring,rod,lit,glass,bake,label} from './kit.js';
import {plant,flowerBox,cream,brass,ink,oak,maple,wood} from './props.js';
import {kitchen as K,seatKeys,containers,outputRack,doughSlots} from './pizza-plan.js';
import {red,teal,milk,board,boxcard,boxpaper,steel,rail,emblemPizza,doughBall,scattered} from './pizza-art.js';
import {food} from './pizza-food.js';


const H=Math.PI/2,R=Math.PI,creamTile='#f1dbb2',darkRed='#8e2c28',jade='#367674',gold='#ffd27f';
const fromTop=(p,text,x,y,z,w,h,c,bg=null)=>label(p,text,x,y,z,w,h,c,bg,0,'Bay',-H);
const checks=(p,x,y,z,n,length,h,w=red,b=cream)=>{
 for(let i=0;i<n;i++)for(let k=0;k<2;k++)
   box(p,x-length*.5+(i+.5)*length/n,y+h*(k-.5),z,length/n,h,.034,(k+i)%2?w:b);
};
const pierHandles=[[null,1.428,.135],[.224,1.314,.118]];
function pierDoor(leaf,width,h){
 for(const s of [-1,1]){
   box(leaf,s*(width/2-.08),h*.5,0,.134,h-.036,.141,teal);
   box(leaf,0,h*.516,s*.086,width-.21,.08,.052,brass);
   box(leaf,0,h*.526,s*.109,.723,.251,.04,red);
   label(leaf,'PUSH',0,h*.527,s*.135,.531,.173,cream,null,s<0?R:0);
 }
 box(leaf,0,.264,0,width-.088,.499,.137,teal);
 box(leaf,0,h-.127,0,width-.086,.219,.131,teal);
 box(leaf,0,h*.539,0,width-.243,h-.742,.039,glass('#84b4b1'));
 for(const s of [-1,1])box(leaf,width/2-.224,1.314,s*.118,.082,.499,.075,brass);
}
function shell(w,p){
 const a=w.fixed,wall='#efa76f';
 const mason=(x,z,b,d)=>{w.block(x,1.965,z,b,3.948,d,wall);};
 const side=(x,z,b,yaw=0)=>{
   const f=group(a,x,0,z,yaw);
   box(f,0,.369,0,b,.741,.247,wall);
   box(f,0,3.371,0,b,1.221,.243,wall);
   box(f,0,1.755,0,b,2.047,.037,glass('#8fbbca'));
   for(const y of [.683,2.763])box(f,0,y,0,b,.131,.348,teal);
   const panes=Math.ceil(b/2.299);
   for(let i=0;i<=panes;i++)box(f,(i/panes-.5)*b,1.739,0,.106,2.12,.158,teal);
   const flip=yaw!==0;
   w.solid(x,1.965,z,flip?.257:b,3.948,flip?b:.257,{noSight:true});
 };
 for(const [x,z,width,d] of [[33.67,27.825,11.442,7.65],[34.8,36.825,13.7,10.35]]){
   box(a,x,.012,z,width,.091,d,'#d0c0a1');w.floor(x,.064,z,width,d);
 }
 // Cream flooring, red inlays in the dining room and cool tile at the stoves.
 for(let n=0;n<2;n++){
   const [base,x1,,c,r,sw,sd]=n?[31.674,28.049,41.937,19,15,13.493,10.263]:[24.084,28.016,31.674,17,11,11.337,7.59];
   for(let i=0;i<c;i++)for(let j=0;j<r;j++){
     const x=x1+(i+.5)*sw/c,z=base+(j+.5)*sd/r;
     const color=(i+j)%2?n?'#90b4a6':'#edc48d':n?'#c2cec0':creamTile;
     box(p,x,.059,z,sw/c-.01,.01,sd/r-.01,color);
     if(!n&&i&&j)box(p,x-sw/c/2,.066,z-sd/r/2,.124,.009,.124,red,R/4);
   }
 }
 mason(27.96,33,.234,18.178);mason(34.8,41.977,13.871,.244);mason(41.659,36.832,.229,10.475);
 mason(40.532,31.673,2.278,.187);mason(39.376,31.16,.229,.973);
 side(30.841,24,5.758);side(37.644,24,3.516);side(39.39,26.454,4.9,-H);
 box(a,34.8,3.377,24,2.185,1.197,.243,wall);
 box(a,39.39,3.35,29.797,.221,1.263,1.9,wall);
 w.pierEntry=w.door('pizzaEntry',34.8,.048,24,R,{width:2.16,height:2.71,draw:pierDoor,pulls:pierHandles,auto:4,name:'Open · Pier Pizza'});
 w.door('pizzaPatio',39.39,.044,29.79,H,{width:1.82,height:2.71,draw:pierDoor,pulls:pierHandles,auto:4,name:'Open patio door'});
 for(const [x,z,b,d] of [[33.741,33,12.095,18.341],[39.749,27.836,.031,7.703],[40.839,33.439,2.124,3.892],[40.839,40.931,2.124,2.464]]){
   box(a,x,3.972,z,b,.212,d,cream);
   box(a,x,4.134,z,b,.142,d,teal);
 }
 box(a,41.707,4.103,37.532,.304,.274,4.512,teal);
 const billboard=group(a,33.664,3.536,23.623,R);
 box(billboard,0,0,0,11.92,1.027,.437,red);
 for(const s of [-1,1]){
   box(billboard,0,s*.475,.241,11.93,.084,.073,cream);
   for(let j=0;j<7;j++)blob(billboard,s*(3.28+j*.354),-.025,.239,.051,.051,.069,lit('#ffebaa'),true);
 }
 label(billboard,'PIER PIZZA',-.27,0,.239,5.216,.967,milk,null,0,'Headland');
 emblemPizza(billboard,2.547,.009,.242,.421);
 for(const [cx,width] of [[30.856,5.74],[37.638,3.492]]){
   const ct=Math.round(width/.44);
   for(let k=0;k<ct;k++){
     const xx=cx+(k/ct+.5/ct-.5)*width;
     box(a,xx,2.681,23.321,width/ct+.002,.136,1.455,k%2?cream:red,0,0,-.251);
     box(a,xx,2.386,22.651,width/ct+.001,.267,.066,k%2?cream:red);
   }
 }
 // The sign hangs by a cord attached to the window. Each side is a separate face.
 const {x,y,z}=K.sign;
 for(const s of [-1,1])rod(a,[x+s*.451,y+.197,z],[x,y+.733,z+.142],.013,wood,5);
 blob(a,x,y+.738,z+.145,.05,.049,.051,brass,true);
 const tag=group(w.dynamic,x,y,z);
 box(tag,0,0,0,1.357,.598,.054,wood);
 for(const s of [-1,1]){
   const open=s<0;
   box(tag,0,0,s*.031,1.303,.537,.029,cream);
   label(tag,open?'OPEN':'CLOSED',0,0,s*.051,1.215,.432,cream,open?teal:darkRed,open?R:0,'Headland');
 }
 bake(tag);
 flowerBox(a,29.871,.607,23.647,2.787);flowerBox(a,37.711,.606,23.647,2.42);
 box(a,34.758,.015,23.164,3.636,.038,1.71,'#d4baa0');
 // Extend a lower roof and railing without obscuring the court from a seated view.
 box(a,41.304,.023,27.829,3.748,.059,7.447,oak);w.floor(41.304,.056,27.829,3.748,7.447);
 for(let i=0;i<22;i++)box(a,41.309,.052,24.267+i*.338,3.722,.009,.327,i%3?maple:board);
 for(const z of [24.198,27.805,31.442]){
   cyl(a,43.074,1.483,z,.068,2.968,red,9);
   w.solid(43.074,1.483,z,.176,2.968,.176);
 }
 for(let j=0;j<16;j++){
   const z=24.052+(j+.5)*.467;
   box(a,41.248,3.123,z,3.889,.095,.47,j%2?cream:red,0,-.077);
   box(a,43.169,2.872,z,.071,.228,.468,j%2?cream:red);
 }
 for(const z of [25.577,30.161]){
   for(const yy of [.362,.778])box(a,43.069,yy,z,.084,.088,2.57,teal);
   w.solid(43.069,.411,z,.143,.857,2.57);
 }
 for(const xx of [29.609,32.449,35.461,38.01]){
   const zz=xx>38?26.364:26.773;
   cyl(p,xx,3.491,zz,.024,.786,ink,6);cyl(p,xx,3.048,zz,.358,.299,red,12,.396);
   cyl(p,xx,2.886,zz,.344,.05,lit('#ffefaf'),12);
 }
 for(const yy of [.258,1.129,2.921]){
   box(p,28.101,yy,27.871,.087,.147,7.608,teal);
   box(p,34.754,yy,41.832,13.371,.164,.059,teal);
 }
 for(let j=0;j<7;j++){
   const z=24.79+j*.938;
   box(p,28.137,.716,z,.053,.64,.826,'#c14e37');
 }
 for(const x of [31.21,36.482])for(const z of [34.194,38.472]){
   box(p,x,3.787,z,2.515,.123,.492,rail);
   box(p,x,3.719,z,2.395,.024,.423,lit('#fff6c8'));
 }
 return tag;
}
function dinner(g,w,p,hot){
 for(const [i,t] of K.tables.entries()){
   const patio=t.side==='patio',{x,y,z}=t;
   const key='pizzaTable'+i;
   if(patio){
     cyl(p,x,y-.039,z,.614,.074,cream,18);ring(p,x,y-.036,z,.6,.027,red);
   }else{
     soft(p,x,y-.055,z,1.836,.112,.923,cream);
     box(p,x,y-.105,z,1.823,.061,.924,brass);
     const sx=i===2?1:-1;
     box(p,x+sx*.731,y+.087,z,.191,.184,.164,teal);
     for(const v of [-1,1]){
       cyl(p,x+sx*.71,y+.261,z+v*.05,.033,.178,v===1?red:cream,7);
       cyl(p,x+sx*.71,y+.369,z+v*.05,.013,.043,steel,6);
     }
   }
   cyl(p,x,y*.49,z,.105,y-.081,ink,9);cyl(p,x,.123,z,.317,.093,ink,12);
   w.solid(x,y/2,z,patio?1.127:1.815,y,patio?1.125:.917,{owner:key});
   hot('table',t,i,{r:2.322,size:.544,y:y+.089,bias:-.096});
   for(const s of [-1,1]){
     const zz=z+s*(patio?.82:.837),seat=seatKeys(i,s);
     const bx=x+(patio?(i%2===0?.128:-.128)*s:0);
     if(patio){
       cyl(p,bx,.512,zz,.293,.146,red,12);
       cyl(p,bx,.315,zz,.062,.418,teal,7);cyl(p,bx,.101,zz,.194,.073,teal);
     }else{
       box(p,bx,.298,zz,1.984,.466,.63,darkRed);
       soft(p,bx,.493,zz,2.075,.213,.714,red);
       soft(p,bx,.938,zz+s*.307,2.065,.912,.217,darkRed,0,0,s*.043);
       for(let j=0;j<7;j++)soft(p,bx+(j-3)*.289,1.016,zz+s*.231,.292,.599,.169,red);
       box(p,bx,1.353,zz+s*.261,2.071,.044,.226,cream);
     }
     w.solid(bx,.499,zz,patio?.491:1.94,patio?.63:1.049,patio?.505:.729,{owner:seat});
     const px=bx+(!patio?(i===2?-.346:.346):0);
     seatTarget(g,w,seat,px,.764,zz,patio?'Sit on patio':'Sit in booth',[px,.064,zz,s>0?0:R,-.368],{size:patio?.481:.622,r:2.307});
   }
 }
 plant(p,38.754,.065,24.742,1.672,teal,true);
 plant(p,42.366,.069,30.769,1.542,red,true);
}
function counter(w,p,hot){
 // Keep the whole swing beside the aisle. A door in front of the rack can
 // open fully and still trap the cook in the space between leaf and pans.
 const {x:door,z,width:gap,dir}=K.staff;
 const west=27.959,left=door-gap/2,right=door+gap/2,east=41.599;
 const span=east-right,mid=(right+east)/2;
 w.block((west+left)/2,1.94,z,left-west,3.871,.237,teal,{root:p});
 w.block(door,3.277,z,gap+.047,1.164,.227,cream,{root:p});
 w.pierStaff=w.door('pizzaStaff',door,.061,z,dir,{width:gap,height:2.602,auto:5,name:'Staff door',color:teal,badge:'DINING',bias:-.045});
 const front=group(p,door,2.966,z-.184,R);
 label(front,'KITCHEN',0,0,0,gap,.348,cream,teal);
 box(p,mid,.516,z,span,.949,.77,teal);
 checks(p,mid,.464,z-.394,41,span-.039,.239);
 box(p,mid,1.033,z,span+.051,.134,.989,cream);
 box(p,mid,.938,z-.442,span+.081,.063,.061,brass);
 box(p,mid,3.221,z,span+.039,1.238,.299,teal);
 w.solid(mid,.561,z,span,1.096,.927,{owner:'service'});
 for(const [x,width] of [[right+.118,.236],[34.438,.323],[39.676,3.874]]){
   box(p,x,1.858,z,width,1.678,.257,teal);
   w.solid(x,1.865,z,width,1.694,.207);
 }
 for(const [i,spot] of [K.till,K.pickup].entries()){
   const x=spot.x;
   for(const s of [-1,1]){
     const f=group(p,x,2.948,z+.215*s,s>0?0:R);
     soft(f,0,0,0,i?2.64:2.173,.578,.146,red);
     label(f,i?'PICKUP':'ORDER',0,.01,.083,i?2.433:1.941,.427,cream,null,0,'Headland');
     for(const v of [-1,1])blob(f,v*(i?1.191:.977),0,.079,.042,.042,.043,lit(gold),true);
   }
   hot(i?'pickup':'till',spot,0,{size:.892,r:2.828,owner:'service',bias:-.093});
 }
 const a=group(p,K.till.x+.579,1.106,z);
 box(a,0,.04,0,.748,.132,.536,rail);
 for(let i=0;i<6;i++)for(let j=0;j<3;j++)box(a,.115+i*.033,.117,.084+j*.047,.029,.017,.038,i===5?red:cream);
 box(a,-.092,.147,-.078,.613,.148,.259,ink);
 box(a,-.093,.348,-.077,.611,.387,.087,rail,0,0,-.23);
 box(a,-.09,.348,-.024,.553,.319,.038,lit('#193740'),0,0,-.23);
 for(let j=0;j<3;j++)box(a,-.087,.251+j*.071,.031-j*.018,j===2?.213:.361,.026,.018,lit(j===2?gold:'#92dbbd'));
 const b=group(p,35.33,1.109,z+.131);
 cyl(b,0,.042,0,.122,.081,wood,12);cyl(b,0,.108,0,.114,.085,brass,12,.662);
 cyl(b,0,.167,0,.033,.058,steel,7);
 for(const [i,t] of ['Whole     12','Split        9','Today’s bake'].entries()){
   const f=group(p,39.36,2.132-i*.366,z-.159,R);
   label(f,t,0,0,0,2.207,.306,cream,teal,0,i===2?'Headland':'Bay');
 }
 for(let i=0;i<7;i++){
   box(p,38.778,1.174+i*.084,z+.237,.914,.079,.481,boxcard);
   box(p,38.778,1.205+i*.084,z+.237,.935,.027,.498,boxpaper);
 }
 for(let i=0;i<4;i++){
   const a=group(p,34.104,1.106,z-.246+i*.166);
   cyl(a,0,.123,0,.074,.247,i%2?cream:red,9,1.134);cyl(a,0,.224,0,.091,.025,cream,10);
 }
}
function boardFurniture(w,p,hot){
 const work=[];
 for(const [n,pos] of K.prep.entries()){
   const {x,z,y,letter}=pos;
   const a=group(p,x,0,z,R);
   box(a,0,.524,0,4.196,.877,1.975,teal);
   box(a,0,.979,0,4.221,.113,2.019,steel);
   box(a,0,.961,1.008,4.207,.03,.013,cream);
   for(const sign of [-1,1]){
     box(a,sign*1.602,.549,1.004,.943,.669,.077,jade);
     box(a,sign*1.502,.73,1.057,.327,.055,.049,brass);
   }
   const key='prep'+n;
   w.solid(x,.541,z,4.203,.987,1.988,{owner:key});
   const radius=.731;
   cyl(a,0,y+.012,0,radius,.051,board,36);
   for(let i=0;i<11;i++){
     const dz=(i-5)*.124;
     box(a,0,y+.036,dz,Math.sqrt(radius*radius-dz*dz)*1.93,.015,.121,i%2?'#dc9959':'#e7a860');
   }
   ring(a,0,y+.045,0,.684,.012,cream,H,0,0,36);
   const bins=group(w.dynamic,x,0,z,R);let ladle;
   for(const [j,v] of containers.entries()){
     const part=group(bins,v.x,y+.038,-v.z);
     if(v.id==='sauce'){
       cyl(part,0,.037,0,.337,.164,rail,20);
       cyl(part,0,.077,0,.342,.092,steel,20);
       ring(part,0,.126,0,.322,.026,cream,H,0,0,20);
       scattered(part,v.id,0,.124,0,.591,v.d,44);
       for(const s of [-1,1])box(part,s*.39,.092,0,.138,.059,.156,rail);
       ladle=group(part);
       rod(ladle,[.124,.143,.069],[.354,.231,.16],.023,steel);
       rod(ladle,[.346,.224,.156],[.433,.264,.197],.033,wood);
       bake(ladle);ladle.userData.mobile=true;
     }else{
       const w=v.w-.022,d=v.d-.026;
       box(part,0,.032,0,w,.126,d,rail);
       box(part,0,.094,0,w,.043,d,steel);
       box(part,0,.116,0,w-.037,.019,d-.042,'#536261');
       scattered(part,v.id,0,.131,-.009,w-.059,d-.072,n*31+j);
     }
     const text=food[v.id].name;
     const name=label(bins,text,v.x,y+.216,-v.z+v.d*.463,v.w*.978,.117,milk,teal,0,'Bay',-H);
     name.userData.bin=true;
   }
   bake(bins);
   const draw=group(w.dynamic,x,.665,z,R);
   box(a,0,.559,1.009,2.051,.616,.089,ink);
   box(a,0,.402,1.062,2.054,.317,.082,jade);
   box(draw,0,0,1.058,2.045,.288,.109,maple);
   box(draw,0,-.11,.786,2.085,.06,.554,oak);
   for(const s of [-1,1])box(draw,s*1.009,0,.777,.047,.191,.519,wood);
   box(draw,0,.033,1.124,.813,.092,.062,brass);
   box(draw,0,.151,1.061,2.031,.037,.132,boxpaper);
   const balls=[];
   for(const dx of doughSlots){
     const ball=doughBall(draw,dx,-.047,.778,.202);bake(ball);ball.userData.mobile=true;balls.push(ball);
   }
   bake(draw);
   const valance=group(a,0,2.22,-.968);
   box(valance,0,.048,0,4.245,.814,.106,teal);
   checks(valance,0,.542,.027,16,4.239,.136,red,cream);
   cyl(valance,0,0,.143,.371,.091,red,24,1,H);
   label(valance,letter,0,.009,.201,.506,.562,milk);
   for(const s of [-1,1]){
     box(valance,1.21*s,-.381,.014,1.421,.089,.44,wood);
     for(let j=0;j<6;j++){
       const c=[red,cream,steel,brass,jade,cream][j];
       cyl(valance,(.716+j*.198)*s,-.2,.072,.076,.285,c,8);
       cyl(valance,(.716+j*.198)*s,-.059,.072,.073,.038,rail,8);
     }
   }
   label(a,letter,0,y+.056,.832,.363,.196,cream,teal,0,'Bay',-H);
   const ticket=group(w.dynamic,x,1.51,z+.899,R);
   box(a,0,1.49,-.931,1.714,.366,.047,rail);
   hot('prep',pos,n,{z:z-.607,size:1.096,r:2.733,y:1.326,bias:-.179,front:q=>q.z<40.058});
   work.push({pos,draw,balls,bins,ladle,ticket});
 }
 return work;
}
function tunnel(w,p,hot){
 const {x,z}=K.load;
 const cold='#445c64';
 box(p,28.96,.554,37.274,1.827,.809,4.517,cold);
 // Open transfer bay under the moving fork, including the two low shelves.
 box(p,29.111,.133,34.518,2.059,.181,1.065,cold);
 for(const side of [-1,1]){
   box(p,29.11+side*1.009,.984,34.097,.048,1.684,.069,brass);
   box(p,29.11+side*1.009,.295,34.527,.087,.179,1.091,teal);
 }
 w.solid(28.916,.478,36.676,1.739,.966,5.805,{owner:'load0'});
 for(let j=0;j<24;j++)cyl(p,x,.912,35.053+.187*j,.088,1.356,j%2?'#777f7e':steel,8,1,0,H);
 for(const a of [-1,1]){
   box(p,x+a*.717,1.003,37.269,.067,.155,4.487,steel);
   box(p,x+a*.758,.793,36.853,.057,.127,4.873,brass);
 }
 box(p,x,1.844,36.197,1.758,.395,3.304,red);
 box(p,x,2.078,36.197,1.883,.144,3.386,cold);
 for(let j=0;j<4;j++){
   box(p,x,2.169+.116*j,36.197,1.416-j*.218,.16,3.069-j*.536,steel);
 }
 box(p,x,3.196,36.197,.654,1.504,1.223,rail);
 for(const s of [-1,1]){
   const x0=x+s*.815;
   box(p,x0,1.369,36.197,.039,.746,3.113,glass('#f89d54'));
   for(const end of [-1,1])box(p,x0,1.361,36.197+end*1.571,.105,.836,.124,red);
   for(let i=0;i<4;i++)box(p,x0,1.808,35.129+i*.152,.047,.065,.087,lit(i===3?gold:'#fc9f62'));
 }
 w.solid(x,1.478,36.158,1.673,1.152,3.344,{noSight:true});
 for(let j=0;j<7;j++)box(p,x,1.629,34.938+j*.401,1.435,.064,.114,lit('#ff7434'));
 label(p,'24 SEC',29.846,1.871,36.336,1.593,.372,milk,null,H);
 box(p,28.207,1.447,z,.181,.996,1.425,teal);
 label(p,'LOAD',28.314,1.592,z,1.341,.405,milk,null,H,'Headland');
 for(const s of [-1,1]){
   box(p,x+s*.575,1.447,z+.506,.062,.939,.068,rail);
   box(p,x+s*.575,1.911,z+.506,.087,.058,.079,lit(gold));
   for(let k=0;k<2;k++)box(p,x+s*.575,1.286+k*.345,z+.506,.074,.065,.076,brass);
 }
 for(let i=0;i<3;i++){
   const zz=z-.31-i*.219;
   for(const s of [-1,1])box(p,x+s*.179,1.009,zz,.416,.021,.055,red,-s*.541);
 }
 hot('load',K.load,0,{size:.893,r:2.81,y:1.263,bias:-.127});
 const r=outputRack;
 box(p,r.x,.188,r.z,2.068,.279,1.016,teal);
 w.solid(r.x,1.12,r.z,2.078,2.141,1.014,{owner:'ready0'});
 for(let j=0;j<r.rows;j++){
   const y=r.top-j*r.gap;
   box(p,r.x,y-.077,r.z,2.068,.047,1.019,steel);
   box(p,r.x,y-.079,r.z+.512,2.071,.064,.029,j%2?teal:rail);
   box(p,r.x+1.037,y-.079,r.z,.028,.064,1.036,j%2?teal:rail);
   label(p,'ABCDE'[j],r.x+1.067,y+.057,r.z-.452,.149,.169,milk,teal,H);
 }
 for(const s of [-1,1])for(const k of [-1,1])box(p,r.x+s*1.029,1.12,r.z+k*.496,.033,1.858,.041,brass);
 box(p,r.x,2.115,r.z,2.091,.302,1.042,teal);
 label(p,'READY',r.x+1.052,2.115,r.z,.923,.266,milk,null,H);
 label(p,'READY',r.x,2.115,r.z+.531,1.726,.292,milk);
 hot('ready',K.ready,0,{r:2.98,size:.876,y:1.295,bias:-.147});
}
function packing(w,p,hot){
 box(p,34.381,.516,35.709,4.074,.814,1.296,teal);
 box(p,34.381,.973,35.709,4.147,.095,1.389,maple);
 w.solid(34.381,.553,35.709,4.159,.951,1.399,{owner:'packing'});
 for(const s of [-1,1]){
   const face=group(p,34.381,.583,35.704+s*.671,s>0?0:R);
   for(let j=-1;j<=1;j++)box(face,j*1.367,0,.003,1.291,.575,.024,jade);
   label(face,'FOLD   •   BOX',0,0,.023,1.171,.238,cream,null,0,'Headland');
 }
 for(const [n,t] of K.boxes.entries()){
   const f=group(p,t.x,t.y,t.z);
   for(const s of [-1,1]){
     box(f,s*.508,.006,0,.038,.01,1.057,cream);
     box(f,0,.006,s*.507,1.029,.012,.044,cream);
   }
   fromTop(f,'BOX',0,.017,0,.805,.302,cream,teal);
   for(let j=0;j<4;j++){
     box(f,.764,.042+.06*j,0,.309,.059,.895,boxcard);
     box(f,.764,.069+.06*j,0,.333,.027,.914,boxpaper);
   }
   hot('box',t,n,{r:2.296,size:.787,owner:'packing',bias:-.121});
 }
}
function dispatch(w,p,hot){
 const v=K.online;
 const a=group(p,41.153,1.434,v.z,-H);
 box(a,0,-.833,-.113,2.151,1.046,.484,teal);
 box(a,0,-.417,.081,2.217,.119,.753,steel);
 box(a,0,0,0,1.443,.913,.194,rail);
 box(a,0,.623,-.071,1.739,.332,.141,red);
 label(a,'ONLINE',0,.643,.017,1.566,.295,cream,null,0,'Headland');
 for(let i=0;i<8;i++)for(let j=0;j<3;j++)
   box(a,(i-3.5)*.104,-.336,.176+j*.104,.091,.04,.079,i===7?red:rail);
 w.solid(41.286,.752,v.z,.962,1.463,2.16,{owner:'dispatch'});
 box(a,.946,-.079,0,.387,.708,.15,rail);
 for(const y of [.168,-.313])label(a,y<0?'OFF':'ON',.946,y,.093,.281,.15,cream);
 const switcher=group(w.dynamic,K.switch.x,K.switch.y+.085,K.switch.z,-H);
 const knob=group(switcher);
 box(knob,0,0,.042,.241,.278,.108,cream);box(knob,0,.012,.101,.144,.042,.034,teal);bake(knob);
 const screen=group(w.dynamic,v.x-.017,v.y,v.z,-H);
 hot('online',v,0,{r:2.761,size:.581,owner:'dispatch'});
 hot('switch',K.switch,0,{r:2.622,size:.285,bias:-.074,owner:'dispatch'});
 for(const [j,pos] of K.pads.entries()){
   const {x,z}=pos;
   cyl(p,x,.524,z,.509,.883,teal,9,.726);
   cyl(p,x,.874,z,.642,.189,rail,16);cyl(p,x,.986,z,.606,.055,steel,16);
   ring(p,x,1.024,z,.491,.022,lit('#ffe395'),H,0,0,20);
   box(p,41.463,1.526,z,.131,1.866,1.293,teal);
   label(p,'PAD '+(j+1),41.385,2.134,z,1.071,.347,milk,null,-H,'Headland');
   label(p,String(j+1),x-.457,.681,z,.338,.319,cream,teal,-H);
   w.solid(x,.546,z,1.187,.973,1.172,{owner:'pad'+j});
   hot('pad',pos,j,{r:2.687,size:.586,y:1.347,bias:-.074});
   for(const s of [-1,1]){
     box(p,41.428,2.641,z+s*.586,.039,2.691,.043,lit(gold));
     box(p,x,4.103,z+s*.658,1.828,.154,.076,lit(gold));
   }
 }
 return {knob,screen};
}
export function pizzaRoom(game,w,l){
 const g=game.g,p=group(w.dynamic);
 const hot=(type,spot,n=0,opts={})=>w.focus(type+n,opts.x??spot.x,opts.y??spot.y,opts.z??spot.z,
   ()=>game.label(type,n),()=>game.actAt(type,n),{...opts,hidden:()=>!game.label(type,n),sub:()=>game.detail(type,n)});
 const tag=shell(w,p);
 hot('sign',K.sign,0,{r:2.621,front:q=>q.z<23.934,size:.512,bias:-.137});
 dinner(g,w,p,hot);counter(w,p,hot);
 const prep=boardFurniture(w,p,hot);
 tunnel(w,p,hot);packing(w,p,hot);
 const online=dispatch(w,p,hot);
 bake(p,7);w.interiors.push({...l,root:p});
 return {tag,prep,...online};
}
