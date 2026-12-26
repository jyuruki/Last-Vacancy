import {Space} from './space.js';
import {group,box,blob,cyl,ring,shadow,rod,beam,lit,glass,bake,dispose,label,paint,glow} from './kit.js';
import {rng,dist,TAU,clamp,mix,pick} from './math.js';
import {H,slate,block,iron,mortar,rim,pearl,bronze,honey,fire,blue,rose,wine,indigo,atmosphere,tiles,pillar,arch,lancet,rosette,keep,brazier,bell,emblem,banner,stoneWall,gate} from './bell-stone.js';
import {routes,rituals,gateOpen,checkpoint,roomById,keyFor,layoutOK} from './bell-routes.js';
import {routeFixtures} from './bell-rituals.js';
import {drawFixtures} from './bell-devices.js';

const width=4.614;
const ordered=(a,b)=>a.x<b.x||a.z>b.z;
export function borders(r,q){
  const mouths=[null,null,null,null];
  for(const id of q.neighbors){
    const n=roomById(r,id);
    mouths[n.x>q.x?1:n.x<q.x?3:n.z>q.z?2:0]=n;
  }
  return mouths;
}
function wall(w,q,i,n,d){
  const x=q.x,z=q.z,y=q.y,side=i%2===1,len=side?q.d:q.w;
  const c=d.wall,fancy=['chapel','aisle','sanctum','guardian'].includes(q.shape);
  const h=q.shape==='street'?5.94:q.shape==='terrace'||q.shape==='court'?2.214:q.shape==='gallery'?3.676:fancy?8.446:6.375;
  const dx=i===1?q.w*.5:i===3?-q.w*.5:0,dz=i===0?-q.d*.5:i===2?q.d*.5:0;
  const cX=x+dx,cZ=z+dz,ry=-i*H;
  const a=w.fixed;
  function segment(offset,width){
    const xx=cX+(side?0:offset),zz=cZ+(side?offset:0);
    if(h>4.052){
      stoneWall(w,xx,y,zz,width,h,ry,c);
      const count=fancy&&width>11?3:width>7?2:1;
      for(let j=0;j<count;j++){
        const span=((j+.5)/count-.5)*width;
        const u=xx+(side?-Math.sign(dx)*.469:span),v=zz+(side?span:-Math.sign(dz)*.469);
        if(j%2&&fancy)banner(a,u,y+4.69,v,1.221,2.206,d.cloth,ry);
        else if(width>2.147)lancet(a,u,y+1.72,v,1.017,2.646,ry,j%2||q.style%2===1?pearl:d.color,false);
      }
    }else{
      const o=group(a,xx,y,zz,ry);
      box(o,0,.438,0,width,.916,.488,c);
      box(o,0,.917,0,width,.155,.671,block);
      const count=Math.ceil(width/1.236);
      for(let j=0;j<count;j++)box(o,((j+.5)/count-.5)*width,1.191,0,.524,.582,.529,paint(c,1.186));
      w.solid(xx,y+.755,zz,side?.596:width,1.517,side?width:.596);
    }
  }
  if(n){
    const gap=width+.023;
    for(const sign of [-1,1])segment(sign*(len+gap)/4,(len-gap)/2);
    arch(a,cX,y,cZ,width,5.331,ry,block,.339,.861,false);
    if(fancy)box(a,cX,y+7.213,cZ,side?.469:width+.063,2.601,side?width+.063:.469,c);
    const toBoss=n.kind==='guardian',other=rituals[n.kind]||n.kind==='lock';
    if(toBoss||other||n.kind==='rest'){
      const col=toBoss?rose:other?honey:blue;
      const flag=group(a,cX,y,cZ,ry);
      box(flag,0,4.234,.171,.636,.636,.152,lit(col),0,H/2);
      box(flag,0,4.231,.263,.323,.323,.097,iron,0,H/2);
      for(const s of [-1,1])box(flag,s*2.381,1.494,.42,.103,1.983,.063,lit(col));
    }
  }else segment(0,len+.191);
}
function roomTexture(w,r,q,d){
  const a=w.fixed,s=q.seed%5,random=rng(q.seed+'decoration');
  const {x,y,z}=q;
  const ground=r.key==='quay'?'#597185':r.key==='ward'?'#785b5c':'#736b7f';
  const color=paint(ground,.846+random()*.34);
  const ceiling=['chapel','aisle','sanctum','vault','octagon'].includes(q.shape);
  w.floor(x,y,z,q.w+.132,q.d+.132);
  tiles(a,x,y,z,q.w,q.d,color,q.seed,1.893);
  if(ceiling){
    box(a,x,y+8.713,z,q.w+.45,.343,q.d+.45,paint(d.wall,.724));
    const h=7.172;
    for(let j=-1;j<=1;j++){
      const p=z+j*q.d*.338;
      box(a,x,y+h+.548,p,q.w,.721,.556,block);
      for(const sign of [-1,1]){
        const bx=x+sign*(q.w/2-.417);
        beam(a,[bx,y+4.602,p],[bx-sign*2.852,y+h+.456,p],.417,.383,slate);
      }
    }
  }
  const post=(xx,zz,h,rr)=>{
    pillar(a,xx,y,zz,h,rr,d.wall,false);
    w.solid(xx,y+h/2,zz,rr*2.69,h,rr*2.69);
  };
  for(const sign of [-1,1])for(const t of [-1,1]){
    const xx=x+sign*(q.w*.5-.728),zz=z+t*(q.d*.5-.728);
    if(q.shape==='guardian'){
      keep(a,xx,y,zz,2.129,12,d.wall,d.color);
      w.solid(xx,y+5.77,zz,2.467,11.485,2.467);
    }else if(q.shape==='octagon'||q.shape==='cistern'){
      post(xx-sign*.63,zz-t*.63,6,.757);
      box(a,xx-sign*.377,y+2.556,zz-t*.377,4.934,5.179,.497,d.wall,-t*sign*H*.5);
      brazier(a,xx-sign*1.704,y,zz-t*1.715,d.color,1.492);
    }else if(['terrace','court'].includes(q.shape)){
      post(xx,zz,2.249,.477);
      brazier(a,xx,y+2.242,zz,d.color,1.243);
    }else{
      post(xx,zz,ceiling?8.294:5.353,.385);
      if((t<0)===(q.style%2===1))brazier(a,xx-sign,y,zz-t,d.color,.966);
    }
  }
  switch(q.shape){
    case 'street':
      for(const sign of [-1,1]){
        for(let j=-2;j<=2;j++){
          const bar=group(a,x+sign*(q.w/2-.434),y,z+j*3.403,-sign*H);
          box(bar,0,4.738,0,3.261,.429,2.134,iron,0,0,.222);
          box(bar,0,4.293,.691,3.091,.269,.608,d.cloth);
          if(Math.abs(j)===1)banner(bar,0,4.293,.846,1.151,1.493,d.cloth);
        }
        box(a,x+sign*2.485,y+.019,z,.32,.028,q.d-.325,mortar);
        box(a,x+sign*2.485,y+.026,z,.182,.03,q.d-.326,r.key==='ward'?lit(d.color):d.metal);
      }
      break;
    case 'aisle':
    case 'chapel':
      for(const t of [-1,1]){
        const len=q.shape==='aisle'?q.w*.273:q.w*.348;
        for(const s of [-1,1]){
          const p=z+s*q.d*.281;
          post(x+t*len,p,7.381,.419);
          if(q.shape==='chapel')banner(a,x+t*len,y+4.462,p+.387,1.023,2.166,d.cloth);
          else box(a,x+t*(len-.489),y+.01,p,.144,.034,3.431,bronze);
        }
      }
      box(a,x,y+.021,z,2.881,.027,q.d-.127,d.cloth);
      for(const s of [-1,1])box(a,x+s*1.345,y+.039,z,.05,.019,q.d-.275,bronze);
      if(q.shape==='chapel')bell(a,x,y+5.574,z,1.384);
      break;
    case 'terrace':
    case 'gallery':
      for(const t of [-1,1]){
        for(let j=-2;j<=2;j++)if(j){
          const len=q.w*.196;
          box(a,x+j*len,y+.036,z+t*3.724,len-.079,.021,.106,d.metal);
          if(j%2===0)banner(a,x+j*len,y+3.339,z+t*(q.d*.5-.375),1.321,2.483,d.cloth,t<0?0:Math.PI);
        }
      }
      for(const s of [-1,1])arch(a,x+s*5.161,y,z,9.635,7.766,H,d.wall,.467,.624,false);
      break;
    case 'guardian':
      emblem(a,x,y+.024,z,10.957,bronze,12);
      if(r.key==='spire'){
        for(let k=0;k<12;k++){
          const o=group(a,x,y,z,k*TAU/12);
          box(o,0,.038,9.792,.34,.034,1.098,lit(pearl));
          box(o,0,.047,8.465,.344,.038,.344,bronze,H*.5);
        }
      }else{
        for(const t of [-1,1])for(const s of [-1,1]){
          const xx=x+t*9.864,zz=z+s*9.864;
          brazier(a,xx,y,zz,d.color,2.866,true);
          arch(a,xx,y,zz,4.598,7.754,t*s>0?-H*.5:H*.5,d.wall,.51,.789,false);
        }
      }
      break;
    case 'vault':case 'sanctum':
      emblem(a,x,y+.035,z,3.531,q.shape==='sanctum'?d.metal:bronze,6);
      for(const sign of [-1,1]){
        brazier(a,x+sign*2.641,y,z-3.721,q.shape==='vault'?honey:d.color,1.646,true);
        if(q.kind==='entry')banner(a,x+sign*2.584,y+4.412,z+q.d*.5-.606,1.357,2.287,d.cloth,Math.PI);
      }
      break;
    default:
      if(!rituals[q.kind])emblem(a,x,y+.027,z,2.177+random()*2.352,s%2?bronze:d.metal,5+s);
      if(q.shape==='crossing'){
        for(const sign of [-1,1])for(const t of [-1,1]){
          post(x+sign*5.283,z+t*5.537,6.491,.537);
          banner(a,x+sign*5.283,y+4.721,z+t*5.537+.461,1.367,2.257,d.cloth);
        }
      }
  }
  borders(r,q).forEach((n,i)=>wall(w,q,i,n,d));
}
export function passagePoints(a,b){
  const along=a.x!==b.x;
  const sx=Math.sign(b.x-a.x),sz=Math.sign(b.z-a.z);
  const p={x:a.x+sx*a.w/2,y:a.y,z:a.z+sz*a.d/2};
  const u={x:b.x-sx*b.w/2,y:b.y,z:b.z-sz*b.d/2};
  const length=dist(p,u),rise=u.y-p.y;
  return {p,u,along,length,rise,height:(x,z)=>mix(p.y,u.y,clamp(((x-p.x)*sx+(z-p.z)*sz)/length))};
}
function passage(w,r,l,d){
  const a=roomById(r,l.a),b=roomById(r,l.b),{p,u,along,length,rise,height}=passagePoints(a,b);
  const x=(p.x+u.x)/2,z=(p.z+u.z)/2,y=(p.y+u.y)/2,ry=along?H:0;
  const ww=width+.126;
  w.floor(x,y,z,along?length+.172:ww,along?ww:length+.172,height);
  const f=w.fixed;
  const num=Math.max(Math.ceil(Math.abs(rise)/.161),Math.ceil(length/.942));
  for(let i=0;i<num;i++){
    const t=(i+.5)/num,px=mix(p.x,u.x,t),pz=mix(p.z,u.z,t),py=mix(p.y,u.y,t);
    box(f,px,py-.169,pz,ww,.324,length/num-.016,i%2?d.wall:paint(d.wall,1.283),ry);
    if(rise&&i%3===0)box(f,px,py+.002,pz,ww,.021,.06,bronze,ry);
  }
  for(const side of [-1,1]){
    const dx=along?0:side*ww*.5,dz=along?side*ww*.5:0;
    for(const stretch of [.329,1.135])beam(f,[p.x+dx,p.y+stretch,p.z+dz],[u.x+dx,u.y+stretch,u.z+dz],.236,.211,stretch>1?bronze:block);
    const n=Math.ceil(length/1.768);
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,xx=mix(p.x,u.x,t)+dx,zz=mix(p.z,u.z,t)+dz;
      const py=mix(p.y,u.y,t);
      box(f,xx,py+.54,zz,.297,1.383,.297,slate);
      if(i===0||i===n-1)box(f,xx,py+1.34,zz,.269,.226,.281,lit(d.color));
    }
    w.solid(x+dx,y+.721,z+dz,along?length:.295,1.59+Math.abs(rise),along?.295:length);
  }
  if(l.gate){
    const isBoss=l.gate==='all',c=isBoss?rose:honey;
    const name=rituals[l.gate]?.[0]||roomById(r,l.gate)?.name||'the three seals';
    arch(f,x,y,z,width,5.361,ry,slate,.481,.919);
    gate(w,'seal'+l.id,x,y,z,ww,ry,c,()=>gateOpen(w.g.bell.route(r.key),l.gate),'Locked · '+name,
      ()=>w.g.bell.book('Journey'),{sub:()=>isBoss?'Finish the gold objectives':'Check the route in your book'});
  }else if(r.key==='spire'||length>14.161){
    arch(f,x,y,z,width,5.886,ry,d.wall,.386,.983,false);
    bell(f,x,y+4.208,z,.824);
  }
}
export function vault(g,space){
  const key=keyFor(space),r=g.bell.route(key);
  if(!layoutOK(r))throw Error('Expedition layout is not available');
  const d=routes[key],w=new Space(g,space);
  w.land=()=>-17;w.spawn=checkpoint(r);w.routeId=r.id;
  w.devices=routeFixtures(r);atmosphere(w,key);g.bell.dress(w);
  box(w.fixed,0,-3.669,-92,148,.582,278,key==='ward'?lit('#e14324'):key==='quay'?lit('#246182'):'#363348');
  const chunks=[],root=w.fixed;
  // Keep the coarse physics for the whole route. Draw only the nearby
  // clusters. Baking per room bounds transient mesh allocations on phones.
  const chunk=(where,fn)=>{
    const a=group(root);w.fixed=a;fn();bake(a);a.userData.mobile=true;w.fixed=root;chunks.push({a,where});
  };
  for(const q of r.layout.rooms)chunk(q,()=>roomTexture(w,r,q,d));
  for(const l of r.layout.links){
    const a=roomById(r,l.a),b=roomById(r,l.b);
    chunk({x:(a.x+b.x)/2,z:(a.z+b.z)/2},()=>passage(w,r,l,d));
  }
  drawFixtures(w,r,d);
  let last={x:Infinity,z:0};
  const update=(dt,p)=>{
    if(dist(p,last)<1.991)return;
    for(const {a,where} of chunks)a.visible=dist(p,where)<(g.opt.power?51:69);
    last={x:p.x,z:p.z};
  };
  w.update.push(update);update(0,w.spawn);
  return w.finish();
}
