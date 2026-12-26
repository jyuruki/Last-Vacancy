import {Space} from './space.js';
import {box,cyl,rod,ring,blob,soft,group,label,lit,glass,bake,shadow,glow,paint,beam} from './kit.js';
import {rng,pick,TAU,clamp,mix,offset,dist,damp} from './math.js';
import {H,slate,block,iron,mortar,rim,pearl,bronze,honey,fire,blue,rose,wine,indigo,atmosphere,tiles,pillar,arch,lancet,rosette,keep,brazier,bell,emblem,banner,stoneWall,gate} from './bell-stone.js';
import {routes,bellOpen,sideName,cityFoes} from './bell-routes.js';
import {enemyRig} from './bell-enemies.js';
import {weapons,choices,legendaryChoice,blueprint} from './bell-data.js';
import {armModel} from './bell-arms.js';

const gold='#ffd87d',wood='#603947';
const place=(w,x,z,width,depth,c=block,y=0)=>{
  tiles(w.fixed,x,y,z,width,depth,c,x*61+z,1.668);
  w.floor(x,y,z,width+.105,depth+.105);
};
function sign(a,name,x,y,z,width,ry=0,color=pearl){
  const o=group(a,x,y,z,ry);
  box(o,0,0,0,width,.74,.138,iron);
  for(const s of [-1,1]){
    box(o,0,s*.338,.079,width,.046,.03,bronze);
    box(o,width*s*.484,0,.079,.081,.728,.062,bronze);
  }
  label(o,name,0,0,.081,width*.944,.476,color,null,0,'Headland');return o;
}
function ledge(w,x,z,width,ry=0,h=.907,c=slate){
  const o=group(w.fixed,x,0,z,ry);
  box(o,0,.149,0,width,.296,.387,c);
  box(o,0,h,0,width,.172,.39,paint(c,1.56));
  const n=Math.ceil(width/.722);
  for(let j=0;j<n;j++)box(o,((j+.5)/n-.5)*width,h*.5,0,.157,h,.271,c);
  const side=Math.sin(ry)**2>.5;
  w.solid(x,h*.66,z,side?.4:width,h*1.4,side?width:.4);
}
function cathedral(w){
  const g=w.g,b=g.bell,a=w.fixed;
  const restored=()=>bellOpen(b.city);
  stoneWall(w,0,0,-12.372,24.31,15.296,0,'#424252');
  for(const s of [-1,1]){
    const tint=s<0?blue:rose;
    keep(a,8.934*s,0,-12.298,4.786,21.457,slate,tint);
    w.solid(s*8.934,6,-12.3,5.235,12,5.25);
    keep(a,5.674*s,0,-11.946,1.339,14.363,block,gold);
    for(let i=0;i<2;i++)lancet(a,s*(3.52+i*1.137),1.496,-11.747,.733,4.066+i*.798,0,tint,true);
    for(let j=0;j<6;j++)lancet(a,s*(.566+j*.925),11.852,-11.946,.572,2.34+j%2*.625,0,j%2?tint:pearl);
    banner(a,s*7.823,7.216,-9.508,1.577,4.386,s<0?'#244883':wine,0,gold);
    brazier(a,s*3.343,0,-9.427,tint,1.74,true);
    pillar(a,s*2.737,0,-11.156,6.182,.429,slate);
    const chain=group(a,s*5.118,14.142,-11.35);
    bell(chain,0,-4.836,0,.627,bronze);
    rod(chain,[0,-3.949,0],[0,0,0],.045,iron);
    const jewel=group(w.dynamic,s*2.738,3.537,-10.574);
    blob(jewel,0,0,0,.189,.341,.151,lit(tint),true);
    glow(jewel,0,0,0,.62,tint);
    w.update.push(()=>{jewel.visible=!!b.city.districts[sideName(s)]?.done;});
  }
  rosette(a,0,8.641,-11.587,2.583,0,'#978ef8',gold);
  for(let j=0;j<2;j++)arch(a,0,0,-11.211-j*.384,3.97+j*.66,5.726+j*.394,0,j?block:slate,.352,.596);
  box(a,0,2.141,-11.448,4.101,4.292,.195,indigo);
  for(let k=-5;k<=5;k++)box(a,k*.363,2.087,-11.327,.339,4.145,.052,k%2?'#50324b':'#62394b');
  for(const yy of [.592,1.79,3.48])box(a,0,yy,-11.203,4.094,.098,.13,bronze);
  for(const s of [-1,1])ring(a,s*.328,1.312,-11.045,.171,.061,bronze,0);
  sign(a,'Last Belfry',0,4.646,-10.742,3.383);
  gate(w,'cathedral',0,0,-10.89,4.017,0,gold,restored,'The two seals',()=>b.port('spire'));
  w.focus('spire-route',0,1.485,-11.053,'Climb the Last Belfry',()=>b.port('spire'),{r:3.745,size:1.44,hidden:()=>!restored(),through:true});
  w.solid(0,2.211,-11.546,4.225,4.53,.717);
  // Processional brass inlay from the Foyer to the two seals.
  for(const s of [-1,1])for(const t of [-1,1]){
    box(a,s*2.253,.022,t*7.338,.103,.041,5.924,bronze);
    box(a,s*7.967,.021,t*2.04,7.972,.039,.093,s<0?'#4783a4':'#b5634f');
    box(a,s*3.622,.019,t*3.622,1.142,.038,1.142,mortar,H*.5);
    box(a,s*3.622,.039,t*3.622,.768,.02,.768,bronze,H*.5);
  }
  emblem(a,0,.032,0,4.698,bronze,12);
  emblem(a,0,.031,0,1.382,rim,8);
}
function returnArch(w){
  const a=w.fixed;
  for(const s of [-1,1]){
    stoneWall(w,s*6.634,0,10.397,10.778,5.697,Math.PI,slate);
    for(let i=0;i<3;i++)lancet(a,s*(3.334+2.81*i),1.972,9.981,1.139,2.377,Math.PI,blue,true);
    brazier(a,s*1.948,0,8.979,blue,1.11);
    w.solid(s*1.167,1.559,9.842,.442,3.223,.639);
  }
  arch(a,0,0,9.873,2.129,3.828,Math.PI,block,.348,.537);
  w.door('toFoyer',0,0,9.82,Math.PI,{width:1.824,height:2.58,name:'Return to Foyer',badge:'Foyer',color:'#293b77',trim:'#93bad6',hardware:bronze,ink:'#aeddff',portal:'foyer',exit:{x:3.04,y:0,z:-3.44,dir:Math.PI}});
  sign(a,'Foyer',0,3.326,9.398,2.163,Math.PI,blue);
}
function sideArc(w,s,q){
  const b=w.g.bell,a=w.fixed,ry=-s*H;
  for(const t of [-1,1]){
    const h=t===1?8.541:9.815,z=t===1?6.361:-7.056;
    stoneWall(w,s*12,0,z,h,8.894,ry,slate);
    for(let j=0;j<2;j++)lancet(a,s*11.562,2.429,t*(4.472+j*3.234),1.352,4.264,ry,q.color,true);
    pillar(a,s*11.53,0,t*2.557,6.98,.476,slate);
    banner(a,s*10.811,5.78,t*2.75,1.042,2.437,q.cloth,ry,pearl);
    brazier(a,s*10.51,0,t*2.782,q.color,1.728,true);
  }
  arch(a,s*11.889,0,0,4.178,6.223,ry,block,.53,1.155);
  box(a,s*12,7.923,0,.564,1.973,4.843,q.wall);
  bell(a,12*s,5.976,0,.586);
  sign(a,q.place,s*11.166,4.479,0,4.239,ry,q.color);
  gate(w,'arch'+s,s*12,0,0,4.185,ry,q.color,()=>b.city.watch,'Bound to the watch',()=>w.g.tell('Clear the Warden and Cantor in Cathedral Square.'));
}
function raisedBridge(w,s,key,q){
  const a=w.fixed,b=w.g.bell;
  const restored=()=>!!b.city.districts[key]?.done;
  const gap=[24.5,32.5];
  box(a,s*28.5,-2.204,.68,8.136,.714,23.897,lit(s<0?'#277395':'#fb6328'));
  const random=rng(key);
  for(let i=0;i<53;i++){
    const z=random()*20.71-9.74;
    box(a,s*(24.729+random()*7.491),-1.834,z,.167+random()*.742,.023,.081,lit(s<0?'#6cb9cb':honey));
  }
  const road=w.floor(28.5*s,0,0,8.083,4.274);
  let foot=restored()?1:0;
  const leaves=[];
  for(const [j,x] of gap.entries()){
    const dir=j?-s:s,xx=x*s;
    for(const t of [-1,1]){
      ledge(w,xx,t*5.434,6.622,H);
      pillar(a,xx,0,t*2.438,3,.497,q.wall);
      brazier(a,xx,3,t*2.438,q.color,.916);
      w.solid(xx,1.772,t*2.438,1.337,3.566,1.053);
    }
    const hinge=group(w.dynamic,xx,0,0);
    for(let k=0;k<11;k++)box(hinge,dir*(k+.5)*.364,-.146,0,.349,.292,4.249,k%2?wood:'#814e41');
    for(const t of [-1,1]){
      box(hinge,dir*1.996,-.129,t*1.911,3.995,.333,.26,bronze);
      box(hinge,dir*1.996,.666,t*2.081,4.043,.098,.09,iron);
      for(let j=1;j<6;j++)box(hinge,dir*j*.737,.353,t*2.081,.079,.638,.089,iron);
    }
    box(hinge,dir*2.088,-.303,0,1.391,.072,1.391,bronze,H*.5);
    box(hinge,dir*2.088,-.349,0,.83,.058,.83,lit(q.color),H*.5);
    bake(hinge);
    const bar=w.solid(xx,1.943,0,.444,3.943,4.422);
    leaves.push({hinge,dir,bar});
    w.focus('bridge'+key+j,xx,1.543,0,'Raised bridge',()=>w.g.tell('Take the side street north. Defeat '+q.boss+' to lower the bridge.',4),{r:3.913,size:1.634,through:true,hidden:restored});
  }
  const step=dt=>{
    foot=damp(foot,restored()?1:0,2.19,dt);road.disabled=foot<.966;
    for(const {hinge,dir,bar} of leaves){hinge.rotation.z=dir*(1-foot)*1.443;bar.disabled=!road.disabled;}
  };
  step(.01);w.update.push(step);
  for(const t of [-1,1])w.solid(28.5*s,.678,t*2.173,8.207,1.633,.239);
}
function street(w,s,key,q){
  const a=w.fixed;
  // Side street skirts a deep canal with an elevated arcade and a captain's court.
  place(w,18.25*s,-6.675,12.5,27.95,q.wall);
  place(w,28.5*s,-15.014,8,11.272,q.wall);
  place(w,42.75*s,-2.579,20.5,36.19,q.wall);
  stoneWall(w,12*s,0,-16.108,9.163,4.293,H,q.wall);
  stoneWall(w,32.5*s,0,-20.735,41.33,6.022,0,q.wall);
  stoneWall(w,53*s,0,-2.59,36.39,8.56,-s*H,q.wall);
  stoneWall(w,18.25*s,0,7.345,12.534,5.384,Math.PI,q.wall);
  stoneWall(w,42.76*s,0,15.541,20.736,5.926,Math.PI,q.wall);
  ledge(w,28.5*s,-9.415,8.324);
  for(const [x,y,z] of [[13.285,11,-19.712],[23.742,8.333,-19.624],[33.216,14.8,-20.098],[50.337,11,-18.801],[51.235,13.613,13.923],[14.253,8.493,6.871]]){
    keep(a,x*s,0,z,2.791,y,q.wall,q.color);
    w.solid(x*s,3.5,z,3.262,7,3.262);
  }
  for(let i=0;i<7;i++)lancet(a,(16.732+i*4.987)*s,1.902,-20.313,1.172,2.437,0,i%2?pearl:q.color,i%2===1);
  for(const x of [24.187,32.833]){
    arch(a,x*s,0,-14.939,7.946,7.944,H,q.wall,.667,.871,false);
    for(const t of [-1,1])w.solid(x*s,2.6,-14.939+t*4.325,1.342,5.544,1.12);
    banner(a,x*s-s*.801,5.835,-14.94,1.359,2.048,q.cloth,-s*H);
  }
  for(const [x,z] of [[16.27,-9.87],[22.132,-10.362],[26.525,-10.236],[30.51,-10.236],[36.693,-9.38],[46.62,-9.47],[48.67,9.881],[34.334,10.9]])brazier(a,x*s,0,z,q.color,1.02);
  // Market gate cannot be bypassed via the canal or the hunting ground.
  for(const [x,width] of [[36.158,7.361],[48.912,8.452]])stoneWall(w,s*x,0,-7.499,width,4.848,Math.PI,q.wall);
  arch(a,42.22*s,0,-7.499,4.82,5.542,0,block,.472,1.016);
  gate(w,key+'-market',42.22*s,0,-7.499,4.978,0,q.color,()=>!!w.g.bell.city.districts[key]?.captain,'Captain’s seal',()=>w.g.tell('Defeat the captain of '+q.place+'.'));
  sign(a,'Market',42.22*s,3.924,-8.094,3.027,Math.PI,q.color);
  emblem(a,s*41,.031,-14.114,4,bronze,6);
  emblem(a,s*41,.031,10.74,3.718,bronze,8);
  const post=group(a,s*20.984,0,-3.438);
  box(post,0,1.49,0,.191,2.987,.227,wood);
  for(const t of [-s,s])sign(post,t===1?'Market  →':'←  Market',t*.088,2.365,0,2.579,t*H,pearl);
  for(let i=0;i<6;i++)for(let t of [-1,1]){
    box(a,(18.661+t*.123)*s,.042,-2.943-i*1.974,.407,.04,.102,lit(q.color),-s*t*.841);
  }
  const ry=-s*H;
  arch(a,52.143*s,0,0,3.981,6.624,ry,slate,.604,.813);
  box(a,52.331*s,2.075,0,.316,4.261,3.933,wood);
  for(let j=-5;j<=5;j++)box(a,52.083*s,2.077,j*.353,.141,4.294,.316,j%2===0?q.cloth:paint(q.cloth,.75));
  for(const t of [-1,1]){
    ring(a,51.879*s,1.462,t*.413,.21,.06,bronze,0,ry);
    brazier(a,51.212*s,0,t*2.532,q.color,1.958,true);
    banner(a,52.193*s,5.532,t*3.183,1.326,2.824,q.cloth,ry);
  }
  rosette(a,s*52.133,5.285,0,1.093,ry,q.color);
  sign(a,q.dungeon,51.825*s,3.323,0,3.65,ry,q.color);
  w.solid(52.369*s,2.232,0,.781,4.646,4.834);
  w.focus('route'+key,51.94*s,1.533,0,()=>w.g.bell.city.routes[key]?'Return to '+q.dungeon:'Enter '+q.dungeon,()=>w.g.bell.port(key),{r:3.767,size:1.877,through:true});
}
function market(w,s,key,q){
  const b=w.g.bell,a=w.fixed,restored=()=>!!b.city.districts[key]?.done;
  const stock=group(w.dynamic);
  for(let k=0;k<4;k++){
    const x=s*(35.854+4.272*k),z=4.173,slot=weapons[k];
    const stand=group(a,x,0,z,Math.PI),design=blueprint[legendaryChoice(slot,key)];
    for(const t of [-1,1]){
      box(stand,t*1.653,1.449,0,.137,2.897,.179,wood);
      box(stand,t*1.653,2.866,0,.226,.129,2.247,bronze);
      cyl(stand,t*1.653,3.117,-.999,.124,.551,bronze,7,.148);
    }
    for(let j=-3;j<=3;j++){
      const c=j%2===0?q.cloth:pearl;
      box(stand,j*.532,2.875,0,.526,.083,2.331,c,0,0,.233);
      box(stand,j*.532,2.427,1.127,.52,.382,.081,c);
      box(stand,j*.532,2.243,1.134,.353,.353,.076,c,0,H*.5);
    }
    box(stand,0,.491,0,3.342,.982,1.132,wood);
    box(stand,0,.986,0,3.472,.128,1.224,bronze);
    box(stand,0,.692,.578,2.958,.66,.084,q.cloth);
    w.solid(x,.546,z,3.415,1.066,1.184);
    const display=group(stock,x,1.431,z,Math.PI);
    const weapon=armModel(display,slot,design,3);weapon.rotation.z=H*.966;weapon.scale.setScalar(.924);
    weapon.position.x=.389;
    sign(display,design.name,0,-.857,.681,2.876,0,gold);
    for(const t of [-1,1])blob(display,t*1.338,-.116,.264,.105,.178,.108,lit(gold),true);
    w.focus('stall'+key+k,x,1.372,z-.541,()=>restored()?'Inspect '+design.name:'Shuttered stall',()=>{
      if(!restored())return w.g.tell('Restore the market by finishing '+q.dungeon+'.');
      b.market(key,k);
    },{r:2.887,size:1.059,through:true});
  }
  for(let index=0;index<2;index++){
    const x=s*(36.53+11.87*index),z=-4.363;
    arch(a,x,0,z-.426,2.349,3.428,0,block,.203,.544,false);
    box(a,x,1.37,z-.748,2.168,2.737,.181,q.cloth);
    emblem(a,x,.034,z,.998,bronze,4);
    const id='chest-'+key+index;
    treasure(w,id,x,0,z,0,()=>w.g.s.bell.personalChests.some(c=>c.id===b.city.cityId+'/'+id),
      ()=>restored()?'Open market strongbox':'Sealed strongbox',()=>restored()?b.use(id):w.g.tell('Finish '+q.dungeon+' to open this strongbox.'),q.color);
    w.devices.set(id,{id,x,y:0,z,reach:3.13,type:'market',side:key,index});
  }
  bake(stock);const update=()=>{stock.visible=restored();};update();w.update.push(update);
}

export function treasure(w,id,x,y,z,ry,opened,title,use,c=gold){
  const a=group(w.fixed,x,y,z,ry),lid=group(w.dynamic,x,y,z,ry);
  box(a,0,.357,0,1.328,.677,.856,wood);
  box(a,0,.711,0,1.373,.046,.883,bronze);
  box(a,0,.731,0,1.259,.016,.768,iron);
  for(const t of [-1,1])box(a,t*.499,.38,0,.124,.718,.906,bronze);
  box(a,0,.504,.463,.186,.297,.067,bronze);
  blob(a,0,.549,.512,.058,.069,.036,lit(c),true);
  const hinge=group(lid,0,.731,-.427);
  box(hinge,0,.132,.421,1.379,.249,.898,wood);
  box(hinge,0,.277,.421,1.367,.091,.646,paint(wood,1.281));
  for(const t of [-1,1]){
    box(hinge,t*.504,.129,.424,.133,.286,.93,bronze);
    box(hinge,t*.504,.281,.424,.133,.122,.695,bronze);
  }
  box(hinge,0,.049,.889,.235,.264,.045,bronze);
  shadow(a,0,0,2.513,1.676);
  bake(hinge);hinge.rotation.x=opened()?-1.823:0;
  w.solid(x,y+.436,z,1.381,.888,.933,{owner:id});
  w.focus(id,x,y+.981,z,title,use,{r:2.628,size:.774,hidden:opened});
  w.update.push(dt=>{hinge.rotation.x=damp(hinge.rotation.x,opened()?-1.823:0,6,dt);});
}
export function bellCity(g){
  const w=new Space(g,'bell'),a=w.fixed;
  w.devices=new Map();w.land=()=>-9;w.spawn={x:0,y:0,z:8.888,yaw:0,pitch:-.127};
  atmosphere(w);place(w,0,-.825,24,22.427);
  cathedral(w);
  // Cut away the entry arch if a trailing camera crosses behind the portal.
  // Collision and the return trip still use the original door and threshold.
  w.fixed=w.south=group(w.dynamic);
  const solid=w.solid;
  w.solid=function(x,y,z,width,height,depth,opts){return solid.call(this,x,y,z,width,height,depth,{owner:'toFoyer',...opts});};
  returnArch(w);bake(w.south);w.fixed=a;w.solid=solid;
  box(a,0,-.266,13.43,22.457,.517,6.791,slate);
  w.cutaway=on=>{
    w.south.visible=!on;
    w.portals[0].root.visible=!on;
  };
  const sentries=group(w.dynamic);
  if(!g.bell.city.watch){
    const pairs=cityFoes('watch').map((e,i)=>({rig:enemyRig(sentries,e.kind),data:{...e,hp:1,max:1,stun:0,poise:0,balance:1,walk:0,yaw:Math.PI}}));
    w.peek=(dt,camera)=>{
      sentries.visible=!g.bell.city.watch;
      if(sentries.visible)for(const {rig,data} of pairs)rig.animate(data,g.elapsed,dt,camera,false);
    };
    w.update.push(()=>{sentries.visible=false;});
  }
  for(const s of [-1,1]){
    const key=sideName(s),q=routes[key];
    sideArc(w,s,q);raisedBridge(w,s,key,q);street(w,s,key,q);market(w,s,key,q);
  }
  g.bell.dress(w);return w.finish();
}
