import * as T from 'three';
import {group,box,cyl,rod,ring,lit,paint,shadow,print,label,canvasMat} from '../kit.js';
import {plant,seat,brass,cream} from '../props.js';
import {Person} from '../people.js';
import {furniture} from '../furniture.js';
import {clamp,dist} from '../math.js';
import {lineup,byKey,publicKey,homeKey,prizeList} from './lineup.js';
import {start} from './core.js';
import {paintScreen} from './art.js';
import {cabinetDeck,arcadeFit,panelTime} from './deck.js';
import {dispenser,printTickets} from './tickets.js';

const H=Math.PI/2,blue='#1d2542',navy='#11152c',berry='#903868',
  salem='#2a797a',teal='#48d8c3',coral='#fb7482',gold='#ffc569';
export const rise=3.434;
export const tideSteps={x:10.686,top:-2.409,bottom:3.523,width:2.92};
export const counter={x:-8.686,z:-1.723};
export function slot(n){
  const y=n>8?rise:0;
  if(n<5)return {x:-3.33+(n-1)*2.22,y,z:-5.927,rot:0};
  if(n<=8)return {x:6.955,y,z:-3.346+(n-5)*2.287,rot:-H};
  if(n<=12)return {x:-4.34+(n-9)*2.38,y,z:-5.927,rot:0};
  return {x:-11.251,y,z:5.486-(n-13)*2.382,rot:H};
}
function screen(parent,key,spec,x,y,z,w,h,rx=0){
  const m=canvasMat(384,216,ctx=>{
    ctx.fillStyle='#12142c';ctx.fillRect(0,0,384,216);
    ctx.fillStyle='#afefcd';ctx.font='900 34px Bay';ctx.textAlign='center';ctx.fillText('PIXEL TIDE',192,110);
  },{transparent:false,depthWrite:true});
  m.map.minFilter=T.LinearFilter;m.map.magFilter=T.LinearFilter;m.map.generateMipmaps=false;
  const panel=print(parent,m,x,y,z,w,h,0,rx);
  return {key,spec,ctx:m.map.image.getContext('2d'),map:m.map,panel,active:'',refresh:0,dirty:true};
}
export function homeScreen(g,w,item,body){
  const target=screen(body,homeKey(item.id),lineup[0],0,1.319,.413,.828,.466);
  Object.assign(target,{x:item.x,y:item.y,z:item.z,rot:item.rot,practice:true,id:item.id,deck:body.cabinetDeck});
  if(!w){
    // A self-contained still for manipulation and the roof-off view.
    // Never borrow the active session's texture after a placement refresh.
    const spec=target.spec,r=start(spec,spec.number*137);
    spec.attract?.(r);paintScreen(target.ctx,spec,r,{cabinet:true});
    return;
  }
  (w.homeStuff.monitors??=[]).push(target);
}
const pane=new T.Sphere(),clip=new T.Matrix4(),frustum=new T.Frustum();
export function cabinetFrustum(camera){
  return frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
}
export function screenVisible(w,m,eye,view){
  const sx=Math.sin(m.rot),cz=Math.cos(m.rot),offset=m.practice?.413:.295;
  if((eye.x-m.x)*sx+(eye.z-m.z)*cz<offset-.077)return false;
  const mid=pane.center.set(m.x+sx*offset,m.y+(m.practice?1.319:1.544),m.z+cz*offset);
  pane.radius=m.practice?.51:.937;
  if(!view.intersectsSphere(pane))return false;
  const floor=m.practice?3.26:rise+.052;
  // Floors are walkable surfaces rather than sight blockers. Keep an
  // upper cabinet visible through the stair opening and gallery edge.
  if((eye.y-floor)*(mid.y-floor)<0){
    const t=(floor-eye.y)/(mid.y-eye.y);
    if(w.ground(eye.x+t*(mid.x-eye.x),eye.z+t*(mid.z-eye.z),floor)>=floor-.042)return false;
  }
  const ignore=m.practice?'item:'+m.id:m.key;
  if(w.sight(eye,mid,0,ignore)>.96)return true;
  // A side or top edge can still be visible around a cabinet or wall.
  const wide=m.practice?.37:.701;
  mid.y+=m.practice?.172:.327;
  mid.x+=cz*wide;mid.z-=sx*wide;
  if(w.sight(eye,mid,0,ignore)>.96)return true;
  mid.x-=2*cz*wide;mid.z+=2*sx*wide;
  return w.sight(eye,mid,0,ignore)>.96;
}
export function refreshScreens(controller,w,eye,time){
  if(!w?.arcade||controller.g.panel?.renderOnly)return;
  let count=0,view;
  for(const row of [w.arcade,w.homeStuff?.monitors||[]])for(const meter of row){
    if(Math.abs(eye.y-meter.y-1.49)>4.234||Math.abs(eye.x-meter.x)>22||Math.abs(eye.z-meter.z)>22)continue;
    const run=controller.sessions.get(meter.key);
    if(!run&&!meter.dirty&&!meter.active&&!(meter.rest>time))continue;
    if(run)meter.rest=time+.6;
    meter.deck?.sample(run?.r,panelTime(meter,eye,time));
    if(meter.strip||run?.r.end)printTickets(meter,run,time);
    if(!run&&!meter.dirty&&!meter.active)continue;
    if(run&&meter.active===run.token&&(time<meter.refresh||meter.tick===run.r.t))continue;
    if(time<meter.probe)continue;
    view??=cabinetFrustum(controller.g.camera);
    if(!screenVisible(w,meter,eye,view)){
      meter.probe=time+.083;
      continue;
    }
    meter.tick=run?.r.t;
    const spec=run?byKey[run.r.game]:meter.spec;
    if(!spec)continue;
    meter.dirty=false;meter.active=run?.token||'';
    const r=run?.r||start(spec,spec.number*137);
    if(!run&&spec.attract)spec.attract(r);
    paintScreen(meter.ctx,spec,r,{cabinet:true});
    meter.map.needsUpdate=true;
    meter.refresh=time+(dist(eye,meter)>8?.183:.075);
    if(++count>=3)break;
  }
}
function makeCabinet(g,w,room,l,spec){
  const n=spec.number,{x,y,z,rot}=slot(n),a=group(room,x,y,z,rot);
  const [ac,hi,co]=spec.colors,lamp=lit(ac),rim=lit(hi),key=publicKey(spec);
  box(a,0,.086,0,1.728,.16,1.388,navy);
  box(a,0,.614,-.08,1.59,1.058,1.176,co);
  box(a,0,1.638,-.277,1.659,1.304,.775,blue);
  box(a,0,1.558,.153,1.631,1.067,.258,navy,0,0,-.138);
  const monitor=screen(a,key,spec,0,1.544,.295,1.504,.846,-.138);
  Object.assign(monitor,{x:x+l.x,y:y+.052,z:z+l.z,rot});
  for(const s of [-1,1]){
    box(a,s*.826,1.249,-.112,.113,2.319,1.013,co);
    box(a,s*.858,.556,.138,.09,.952,1.058,co);
    box(a,s*.863,1.564,.413,.066,.974,.052,lamp,0,0,-.139);
    box(a,s*.861,.588,.673,.049,.905,.06,lamp);
    for(let i=0;i<4;i++)box(a,s*(.423+i*.067),.579,.526,.04,.661,.024,i%2?ac:hi,0,-s*.235);
  }
  box(a,0,2.235,-.043,1.838,.371,1.186,navy);
  box(a,0,2.419,.413,1.793,.034,.276,lamp);
  label(a,spec.name.toUpperCase(),0,2.236,.561,1.72,.294,ac,'#141b36');
  box(a,0,.957,.391,1.786,.158,.783,blue);
  box(a,0,1.038,.468,1.74,.015,.607,paint(co,1.32));
  box(a,0,.946,.786,1.784,.041,.017,rim);
  const {base,key:keys,spacing,depth}=arcadeFit;
  cyl(a,base[0],1.064,base[2],.117,.047,navy,12);
  for(let i=0;i<3;i++)cyl(a,keys[0]+i*spacing,1.065,keys[2]+i*depth,.072,.041,navy,12);
  monitor.deck=cabinetDeck(a,arcadeFit,ac,cream,[rim,lamp,lamp]);
  dispenser(a);
  box(a,0,.553,.531,.39,.539,.049,navy);
  box(a,0,.646,.568,.192,.083,.038,rim);box(a,0,.363,.567,.224,.114,.049,'#46456a');
  shadow(a,0,.086,2.728,2.318);
  const side=Math.abs(rot)>1,wx=x+l.x,wy=y+.052,wz=z+l.z;
  w.solid(wx,wy+1.217,wz,side?1.474:1.77,2.434,side?1.77:1.474,{owner:key});
  const aim={x:wx+Math.sin(rot)*.607,z:wz+Math.cos(rot)*.607};
  const other=()=>g.pixel.sessions.get(key);
  w.focus(key,aim.x,wy+1.384,aim.z,()=>other()?('Watch '+spec.name):spec.name,
    ()=>g.cabinet(n,false),{r:2.415,size:.69,owner:key,front:p=>Math.abs(p.y-wy)<1.06&&
      (p.x-wx)*Math.sin(rot)+(p.z-wz)*Math.cos(rot)>.426,
      sub:()=>other()?other().whoName+' playing':'Cabinet '+String(n).padStart(2,'0')+' · Free play'});
  w.arcade.push(monitor);
}
function deck(w,l,p){
  const stair=tideSteps,{x,top,bottom,width}=stair;
  const block=(dx,y,dz,wid,h,d,color=navy)=>{
    box(p,dx,y,dz,wid,h,d,color);w.solid(l.x+dx,y+.052,l.z+dz,wid,h,d);
  };
  const upper=(x1,x2,z1,z2)=>{
    const x=(x1+x2)/2,z=(z1+z2)/2,dx=x2-x1,dz=z2-z1;
    box(p,x,rise-.127,z,dx,.254,dz,blue);
    w.floor(l.x+x,rise+.052,l.z+z,dx+.008,dz+.008);
  };
  upper(-12.912,12.911,-7.39,top);
  upper(-12.912,8.962,top,1.177);upper(-12.912,-6.724,1.177,7.359);
  const rail=(ax,az,bx,bz,accent=teal)=>{
    const n=Math.ceil(Math.hypot(ax-bx,az-bz)/.724);
    block((ax+bx)/2,rise+.479,(az+bz)/2,Math.abs(bx-ax)+.074,.183,Math.abs(bz-az)+.074,berry);
    box(p,(ax+bx)/2,rise+.932,(az+bz)/2,Math.abs(bx-ax)+.11,.085,Math.abs(bz-az)+.11,lit(accent));
    box(p,(ax+bx)/2,rise-.116,(az+bz)/2,Math.abs(bx-ax)+.156,.076,Math.abs(bz-az)+.156,lit(accent));
    for(let i=0;i<=n;i++)box(p,ax+(bx-ax)*i/n,rise+.452,az+(bz-az)*i/n,.067,.93,.067,brass);
  };
  rail(-6.724,7.359,-6.724,1.177);rail(-6.724,1.177,8.962,1.177,coral);rail(8.962,1.177,8.962,top);
  const run=bottom-top,n=20;
  for(let i=0;i<n;i++){
    const y=(i+1)*rise/n,z=bottom-run*(i+.5)/n;
    box(p,x,y-.091,z,width,.182,run/n+.003,i%2?'#324466':'#393660');
    box(p,x,y-.023,z+run/n*.5,width,.044,.028,lit(i%5?teal:gold));
    if(i%2===0)for(const s of [-1,1])box(p,x+s*width*.5,y+.394,z,.074,.832,.074,brass);
  }
  for(const s of [-1,1]){
    const dx=x+s*width*.5;
    rod(p,[dx,.994,bottom],[dx,rise+.87,top],.071,lit(gold),8);
    w.solid(l.x+dx,2.171,l.z+(bottom+top)*.5,.11,4.41,run-.019);
  }
  w.floor(l.x+x,.052,l.z+(bottom+top)*.5,width,run+.017,(a,z)=>.052+rise*clamp((bottom-(z-l.z))/run));
  box(p,x,2.82,bottom+.048,3.126,.632,.138,navy);
  label(p,'2F   /   MORE GAMES',x,2.823,bottom+.129,2.786,.319,teal);
  for(const s of [-1,1])box(p,x+s*1.409,1.464,bottom,.064,2.912,.071,brass);
  // Shield the underside. The visitor can still walk through the main aisle.
  block(x,.773,(top+bottom)/2,width,1.546,.215,blue);
  block(x,.655,top+.04,width,1.31,.18,blue);
}
function booth(g,w,l,p){
  const {x,z}=counter,base=group(p,x,0,z);
  box(base,0,.571,0,5.096,1.142,1.17,'#7c355c');
  box(base,0,1.093,.046,5.28,.116,1.43,'#da8e5d');
  for(const y of [.12,.937])box(base,0,y,.606,5.097,.039,.038,lit(gold));
  box(base,0,.552,.613,4.69,.579,.103,navy);
  label(base,'TICKET  EXCHANGE',0,.562,.68,4.253,.433,gold);
  box(base,0,1.319,-3.549,5.356,2.64,.33,blue);
  for(let j=0;j<3;j++){
    const y=.387+j*.887;
    box(base,0,y-.081,-3.046,5.153,.123,1.11,berry);
    box(base,0,y-.022,-2.512,5.17,.05,.081,lit(j%2?teal:coral));
    for(let i=0;i<5;i++){
      const game=i%2===0?'bear':'ship';
      const kind=j===2?'cup':j===1?game:'shell';
      furniture(base,kind,-1.962+i*.981,y,-2.971);
    }
  }
  for(const [i,[kind,price]] of prizeList.entries()){
    const dx=-1.157+i*.968;
    furniture(base,kind,dx,1.151,.012);
    label(base,String(price),dx,1.21,.592,.451,.186,gold,navy);
    w.focus('prize-'+kind,l.x+x+dx,1.425,l.z+z+.447,()=>g.s.tickets>=price?'View prize':'View prize · '+(price-g.s.tickets)+' short',
      ()=>g.pixel.prize(kind),{r:2.155,size:.236,owner:'tickets',sub:()=>price+' tickets',bias:.018});
  }
  w.solid(l.x+x,.61,l.z+z,5.27,1.224,1.416,{owner:'tickets'});
  w.solid(l.x+x,1.45,l.z+z-3.044,5.372,2.95,1.168);
  w.focus('tickets',l.x+x,.938,l.z+z+.678,'Ticket Exchange',()=>g.exchange(),{r:3.49,size:1.33,bias:.185,sub:()=>g.s.tickets+' tickets'});
  const attendant=new Person(base,{skin:4,hair:4,dye:3},{top:'polo',bottom:'jeans'},'town',{apron:teal});
  attendant.root.position.set(-1.692,0,-1.096);attendant.root.userData.mobile=true;
  w.solid(l.x+x-1.692,.895,l.z+z-1.096,.628,1.79,.482);
  w.update.push(()=>{if(p.visible)attendant.animate({t:g.elapsed,headYaw:Math.sin(g.elapsed*.915)*.268,wave:g.elapsed%11<.801?.825:0});});
}
function decoration(g,w,l,p){
  const led=lit(teal);
  for(const y of [0,rise]){
    const floor=group(p,0,y,0);
    box(floor,0,1.577,-7.306,25.736,3.21,.137,blue);
    for(const s of [-1,1])box(floor,s*12.796,1.59,-.082,.109,3.22,14.397,blue);
    for(let i=0;i<3;i++){
      const light=lit([teal,gold,coral][i]),e=.457+.152*i;
      box(floor,0,e,-7.226,25.62,.057,.083,light);
      for(const s of [-1,1])box(floor,s*12.701,e,0,.085,.059,14.36,light);
    }
    for(let i=0;i<6;i++){
      const dx=-10.832+i*4.185;
      box(floor,dx,3.009,-3.86,2.51,.084,.43,navy);
      box(floor,dx,2.96,-3.86,2.21,.025,.321,lit('#fdc4dc'));
    }
    for(let i=0;i<128;i++){
      const x=(i*13.733)%22.842-11.638,z=(i*15.668)%13.372-6.446;
      if(y&&z>1.122&&x>-6.724||x>8.9)continue;
      const col=i%4?paint(teal,.678):'#9c527e';
      box(floor,x,.02,z,.076,.007,.052,col,.472);
      box(floor,x,.02,z,.027,.008,.137,col,.472);
    }
  }
  box(p,0,.009,0,25.56,.011,14.61,'#302452');
  for(const x of [-5.114,5.114]){
    box(p,x,.021,.267,.081,.011,11.54,lit(coral));
    box(p,x+.211,.021,.267,.045,.011,11.54,led);
  }
  for(const r of [1.531,1.736,2.321])ring(p,0,.023,2.916,r,.026,r===1.736?led:lit(coral));
  for(const dz of [-.38,0,.38])box(p,0,.027,2.893+dz,1.74,.018,.121,dz?led:lit(gold),-.139);
  box(p,0,3.499,1.198,9.214,.931,.311,navy);
  for(const s of [-1,1])box(p,0,3.498+s*.46,1.346,9.273,.065,.067,lit(coral));
  label(p,'P I X E L    T I D E',0,3.499,1.373,6.39,.792,'#81f2da');
  for(const dx of [-3.984,3.984])for(let i=0;i<3;i++)box(p,dx,3.29+i*.193,1.37,.78-i*.172,.067,.037,lit([teal,gold,coral][i]));
  for(const [i,[x,y,z,yaw]] of [[-10.853,0,3.745,H],[5.642,rise,-5.813,0],[-8.564,rise,-5.727,0]].entries()){
    seat(group(p,0,y+.017,0),x,z,yaw,'sofa',i%2?salem:berry);
    const key='tide-seat'+i;
    w.solid(l.x+x,.524+y,l.z+z,yaw?.9:2.143,1.088,yaw?2.143:.9,{owner:key});
    w.focus(key,l.x+x,.671+y,l.z+z,'Sit at Pixel Tide',()=>g.sit(key,l.x+x,.062+y,l.z+z,Math.PI-yaw));
  }
  for(const [x,y,z] of [[-10.883,0,5.872],[-10.883,0,1.865],[7.736,rise,-5.773],[-6.891,rise,-5.734]])plant(p,x,y,z,1.348,berry,true);
}
export function makeHall(g,w,l,p){
  w.arcade=[];
  deck(w,l,p);decoration(g,w,l,p);booth(g,w,l,p);
  for(const spec of lineup)makeCabinet(g,w,p,l,spec);
  box(p,0,4.989,7.844,7.183,.417,.285,blue);
  label(p,'THE  REGENT    ✦    OLD TOWN',0,4.987,8.004,7.123,.371,'#ffe7ad','#2a2344');
  for(const s of [-1,1]){
    const x=s*2.69;
    box(p,x,1.458,7.711,.078,2.847,.08,lit(coral));
    box(p,x+.18*s,1.458,7.711,.057,2.846,.08,lit(teal));
  }
  return true;
}
