import {group,box,soft,cyl,ring,lit,bake,glow,clearGroup} from './kit.js';
import {clamp} from './math.js';
import {partsLabels} from './field-data.js';

const brass='#eb9f40',metal='#39424a',wood='#865533',edge='#bd834b';
const amber=()=>lit('#ffbf54');
const ease=t=>{const v=clamp(t);return v*v*(3-2*v);};
const opened=-1.929;
export const caseName=spot=>partsLabels[spot.part]||'Salvage';

function chest(a){
 box(a,0,.075,0,.82,.141,.539,wood);
 box(a,0,.148,0,.744,.045,.484,'#292c35');
 for(const s of [-1,1]){
   box(a,0,.236,s*.247,.814,.248,.05,wood);
   box(a,0,.352,s*.25,.8,.038,.064,edge);
   box(a,s*.382,.233,0,.052,.261,.485,wood);
   box(a,s*.382,.351,0,.057,.038,.482,edge);
   for(const side of [-1,1]){
     box(a,s*.258,.191,side*.259,.064,.365,.042,metal);
     box(a,s*.258,.25,side*.263,.066,.044,.047,brass);
   }
   cyl(a,s*.247,.371,-.27,.034,.139,brass,8,1,0,Math.PI/2);
 }
 box(a,0,.292,.272,.124,.108,.045,metal);
}
function cover(a){
 const lid=group(a,0,.373,-.271);
 soft(lid,0,.046,.271,.837,.106,.566,brass);
 box(lid,0,-.009,.268,.648,.021,.411,metal);
 for(const s of [-1,1]){
   box(lid,s*.256,.051,.271,.074,.119,.573,metal);
   box(lid,s*.256,.116,.266,.036,.012,.182,brass);
 }
 box(lid,0,.101,.276,.269,.017,.169,'#433d37');
 box(lid,0,.115,.276,.158,.02,.044,brass);
 box(lid,0,.115,.276,.049,.023,.121,brass);
 return lid;
}
function latch(parent){
 const pin=group(parent,0,.038,.56);
 soft(pin,0,-.062,0,.082,.157,.028,'#eab858');
 box(pin,0,-.098,.017,.065,.064,.034,metal);
 return pin;
}
function parcel(a,part){
 const root=group(a);
 for(const x of [-.156,.105]){
   if(part==='quartz'){
     const c=group(root,x,.048,.01);c.rotation.z=x*.835;
     cyl(c,0,.043,0,.117,.194,'#9cdadf',6,.905);
     cyl(c,0,.204,0,.106,.132,'#e8fcff',6,.019);
     cyl(c,.061,.075,.087,.049,.167,'#a4cdea',5,.072,0,-.24);
   }else if(part==='copper'){
     cyl(root,x,.1,0,.103,.325,'#d87c49',10,1,Math.PI/2);
     cyl(root,x,.1,.164,.073,.01,'#422d32',10,1,Math.PI/2);
     for(const z of [-.144,.144])cyl(root,x,.1,z,.114,.04,'#ffa366',10,1,Math.PI/2);
   }else if(part==='cloth'){
     soft(root,x,.095,0,.229,.16,.317,'#d3b59b');box(root,x,.105,0,.231,.158,.049,'#805247');
   }else if(part==='steel'){
     for(const y of [.048,.129])soft(root,x,y,0,.212,.069,.321,'#a6b9bf');
   }else{
     cyl(root,x,.119,0,.092,.225,'#82c6ab',8);
     cyl(root,x,.25,0,.041,.057,'#c1e6eb',8);
   }
 }
 cyl(root,.292,.105,.013,.048,.2,'#c16667',8);cyl(root,.292,.224,.013,.055,.042,'#eae3c4',8);
 return bake(root);
}

export function fieldCase(parent,spot){
 const {pos,approach}=spot;
 const a=group(parent,pos.x,pos.y,pos.z,Math.atan2(approach.x-pos.x,approach.z-pos.z));
 chest(a);latch(cover(a));
 box(a,0,.306,.318,.049,.052,.017,amber());
 glow(a,0,.557,0,.631,'#ff9c3d');
 ring(a,0,.053,0,.584,.016,amber());
 return bake(a);
}

// Closed and spent cases each stay batched. Only the brief opening
// sequence needs a separate hinge, latch and contents.
function spent(a){
 clearGroup(a);chest(a);
 const lid=cover(a);lid.rotation.x=opened;
 latch(lid).rotation.x=-2.12;
 bake(a);
}
export function openCase(spot,live){
 const a=spot.model;
 if(!a?.isGroup||spot.opened)return;
 spot.opened=true;
 if(!live){spent(a);return;}
 clearGroup(a);chest(a);
 const lid=cover(a),pin=latch(lid);
 pin.userData.mobile=true;bake(pin);lid.userData.mobile=true;bake(lid);bake(a);
 const goods=parcel(a,spot.part);goods.position.y=.163;goods.visible=false;
 spot.reveal={lid,pin,goods,t:0};
}
export function revealCase(spot,dt,shake=1){
 const q=spot.reveal;
 if(!q)return;
 q.t+=dt;
 const {t,pin,lid,goods}=q;
 pin.rotation.x=-2.12*ease(t/.132);
 const u=clamp((t-.089)/.332);
 lid.rotation.x=opened*ease(u)-.092*shake*Math.sin(Math.PI*ease((t-.325)/.243));
 const lift=ease((t-.221)/.308),take=ease((t-.873)/.302);
 goods.visible=t>.158;
 goods.position.set(0,.163+.409*lift+.204*take,.092*lift+.274*take);
 goods.rotation.y=shake*.157*lift;
 goods.scale.setScalar(1-take);
 if(t>=1.175){spot.reveal=null;spent(spot.model);}
}
