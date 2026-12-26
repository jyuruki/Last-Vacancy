import * as T from 'three';
import {clamp,dist,wrap,mix,rng,damp,TAU,bearing,offset} from './math.js';
import {group,box,soft,cyl,blob,rod,ring,glass,lit,canvasMat,print,shadow,bake,label,clearGroup,dispose,v3} from './kit.js';
import {cream,brass,wood,maple,ink,oak,bone,pine,wine} from './props.js';
import {court,hoops,rack,rackBall,inside,ballSpeed} from './court-physics.js';
import {stickPose,points} from './court-game.js';
const H=Math.PI*.5,R=Math.PI;
const sea='#28747a',cyan='#64cebd',cedar='#225349',asphalt='#38555c',wire='#31454a',column='#244049',chalk='#ffefd3',red='#e85222',coral='#f49b62';
function surface(){
 const draw=(ctx,W,B)=>{
   const random=rng('cedar');
   ctx.fillStyle='#a15d47';ctx.fillRect(0,0,W,B);
   ctx.save();ctx.translate(W/2,B/2);ctx.scale(W/court.w,B/court.d);
   const h=14-1.575,r=court.arc,k=court.corner,phi=Math.acos(k/r),short=Math.sin(phi)*r;
   const round=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.stroke();};
   const line=(x,y,a,b)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();};
   ctx.fillStyle='#368585';ctx.fillRect(-7.5,-14,15,28);
   ctx.lineWidth=.055;ctx.strokeStyle=chalk;ctx.lineJoin='round';
   for(const dir of [-1,1]){
     ctx.save();
     ctx.scale(dir,dir);ctx.translate(0,-h);
     ctx.fillStyle='#326369';
     ctx.beginPath();ctx.moveTo(k,-1.575);ctx.lineTo(k,short);
     ctx.arc(0,0,r,phi,R-phi);ctx.lineTo(-k,-1.575);ctx.closePath();ctx.fill();ctx.stroke();
     ctx.fillStyle='#c27348';ctx.fillRect(-2.45,-1.575,4.9,5.8);ctx.strokeRect(-2.45,-1.575,4.9,5.8);
     ctx.beginPath();ctx.arc(0,4.225,1.8,0,R);ctx.stroke();
     ctx.setLineDash([.47,.37]);ctx.beginPath();ctx.arc(0,4.225,1.8,R,TAU);ctx.stroke();ctx.setLineDash([]);
     ctx.beginPath();ctx.arc(0,0,1.25,0,R);ctx.stroke();
     for(const sign of [-1,1]){
       line(sign*1.25,-.385,sign*1.25,0);
       for(const z of [.18,1.389,1.848,2.773,3.687])line(sign*2.45,z,sign*2.66,z);
       line(sign*7.5,6.681,sign*7.76,6.681);
     }
     ctx.fillStyle='#f8e0a6';ctx.font='900 .52px Bay';ctx.textBaseline='middle';ctx.textAlign='center';
     ctx.save();ctx.translate(0,-2.391);ctx.scale(.01,.01);ctx.rotate(R);ctx.font='900 56px Bay';
     ctx.fillText('C E D A R     C O U R T',0,0,801);ctx.restore();
     ctx.restore();
   }
   ctx.strokeStyle=chalk;ctx.strokeRect(-7.5,-14,15,28);line(-7.5,0,7.5,0);
   ctx.beginPath();ctx.arc(0,0,1.8,0,TAU);ctx.fillStyle='#25484d';ctx.fill();ctx.stroke();
   ctx.save();
   ctx.beginPath();ctx.arc(0,0,1.587,0,TAU);ctx.clip();
   ctx.beginPath();ctx.arc(.421,-.506,.684,0,TAU);ctx.fillStyle='#f9b85b';ctx.fill();
   ctx.fillStyle='#ffa66d';ctx.fillRect(-1.6,.259,3.2,2);
   for(let j=0;j<5;j++){
     const w=j===2?.271:.112;
     ctx.fillStyle=j%2===0?'#c95530':'#f2cc92';
     ctx.fillRect(-1.6,.434+j*.234,3.2,w);
   }
   ctx.fillStyle='#dce6bc';
   for(const [x,y,s] of [[-.777,-.95,.474],[.993,-.356,.432],[-.201,-1.302,.762]]){
     ctx.fillRect(x-.05,y,.095,1.8);
     for(let i=0;i<3;i++){
       ctx.beginPath();ctx.moveTo(x,y+i*s*.443);
       ctx.lineTo(x+s*(.561+i*.131),y+s*(.928+i*.51));ctx.lineTo(x-s*(.561+i*.131),y+s*(.928+i*.51));
       ctx.closePath();ctx.fill();
     }
   }
   ctx.restore();ctx.restore();
   for(let i=0;i<30180;i++){
     ctx.fillStyle=i%3?'#fff3c71b':'#0518262c';
     ctx.fillRect(random()*W,random()*B,1+random()*1.475,1+random()*1.227);
   }
 };
 const made=canvasMat(1024,2048,draw,{transparent:false,depthWrite:true});
 made.map.anisotropy=4;
 const mat=new T.MeshLambertMaterial({map:made.map});
 made.dispose();return mat;
}
function orange(){
 const m=canvasMat(512,256,(c,w,h)=>{
   const random=rng('pebble');
   const image=c.createImageData(w,h),d=image.data;
   for(let j=0;j<h;j++){
     const theta=R*(j+.5)/h;
     for(let i=0;i<w;i++){
       const q=TAU*(i+.5)/w;
       const x=Math.cos(q)*Math.sin(theta),z=Math.sin(q)*Math.sin(theta),y=Math.cos(theta);
       const r=Math.min(Math.abs(y),Math.abs(x),Math.abs(z-.598*(.931-y*y*2.317)),Math.abs(z+.598*(.931-y*y*2.317)));
       const bright=1.013-.194*random(),rim=clamp((r-.0185)*230);
       let n=(j*w+i)*4;
       d[n++]=mix(50,252*bright,rim);d[n++]=mix(33,103*bright,rim);d[n++]=mix(24,28*bright,rim);d[n]=255;
     }
   }
   c.putImageData(image,0,0);c.translate(196,161);c.rotate(-.26);
   c.font='900 19px Headland';c.fillStyle='#4e231b';c.textAlign='center';c.fillText('Cedar',0,0,69);
 },{transparent:false,depthWrite:true});
 const ball=new T.MeshLambertMaterial({map:m.map});m.dispose();return ball;
}
function hoopNet(parent,h){
 const groupRoot=group(parent,h.x,h.y,h.z),rim=group(groupRoot);
 ring(rim,0,0,0,court.rim,court.tube,red,H,0,0,32);
 for(let i=0;i<12;i++){
   const a=i*TAU/12;
   cyl(rim,Math.cos(a)*.237,-.017,Math.sin(a)*.237,.009,.035,cream,5);
 }
 bake(rim);
 const netGeo=new T.BufferGeometry(),lines=12,rows=6;
 const positions=new Float32Array(lines*(rows*2+1)*6);
 const vertex=new T.BufferAttribute(positions,3);vertex.setUsage(T.DynamicDrawUsage);netGeo.setAttribute('position',vertex);
 const net=new T.LineSegments(netGeo,new T.LineBasicMaterial({color:'#fff5dd',transparent:true,opacity:.983}));
 net.frustumCulled=false;rim.add(net);
 let strength=0,clock=0,jerk=0,dir=1;
 function render(){
   let index=0;
   const pt=(n,j)=>{
     const t=j/rows,h=t*.434;
     const a=n*TAU/lines+(j%2?R/lines:0);
     const s=.228-t*(.111+.024*Math.sin(t*R));
     const tug=Math.sin(clock*17.76-2.14*t)*t*strength;
     const extra=strength*.029*Math.sin(t*R);
     return [Math.cos(a)*(s+extra)+tug*.094*dir,-h-t*.094*strength,Math.sin(a)*(s+extra)+tug*.073];
   };
   function line(a,b){
     for(let i=0;i<3;i++)positions[index++]=a[i];
     for(let i=0;i<3;i++)positions[index++]=b[i];
   }
   for(let i=0;i<lines;i++){
     for(let j=0;j<rows;j++){
       line(pt(i,j),pt(i,j+1));
       line(pt(i,j),pt(i+(j%2?1:-1),j+1));
     }
     line(pt(i,rows),pt(i+1,rows));
   }
   vertex.needsUpdate=true;
 }
 render();
 return {root:groupRoot,flex(hard,side){
   strength=1;clock=0;jerk=hard?1:.159;dir=side||1;
 },update(dt){
   if(strength<=0)return;
   clock+=dt;strength*=Math.exp(-dt*(clock>.131?3.587:1.455));jerk*=Math.exp(-dt*4.89);
   if(strength<.012){strength=jerk=0;}
   rim.rotation.x=jerk*Math.sin(clock*22.657)*.139*h.dir;
   render();
 }};
}
function hoop(w,a,h){
 const {x,z,dir}=h;
 const base=group(a,x,h.y,z,dir>0?0:R);
 const {board:b,post:j,pad:v}=h;
 for(const o of [v,j])w.solid(o.x,o.y,o.z,o.w,o.h,o.d);
 w.solid(b.x,b.y,b.z,b.w,b.h,b.d,{noSight:true});
 soft(a,v.x,v.y,v.z,v.w,v.h,v.d,sea);
 box(a,j.x,j.y,j.z,j.w,j.h,j.d,column);
 for(const s of [-1,1]){
   rod(base,[s*.116,-1.347,-2.181],[s*.624,.267,-.487],.043,steel,8);
   rod(base,[s*.116,.242,-2.181],[s*.564,.242,-.494],.067,wire,8);
   rod(base,[0,.151,-2.181],[s*.726,.793,-.489],.036,steel,8);
 }
 box(base,0,.313,-1.319,.241,.18,1.696,wire);
 box(base,0,.388,-.428,b.w,b.h,b.d,glass('#abc7c2'));
 for(const s of [-1,1]){
   box(base,s*.903,.387,-.419,.062,1.091,.086,cream);
   box(base,0,.388+s*.513,-.422,1.842,.055,.089,cream);
   box(base,s*.294,.246,-.383,.044,.472,.026,cream);
   box(base,0,.249+s*.221,-.383,.629,.045,.028,cream);
 }
 box(base,0,-.168,-.434,1.884,.094,.115,sea);
 box(base,0,-.016,-.327,.143,.062,.214,red);
 for(const s of [-1,1])rod(base,[s*.065,-.086,-.406],[s*.164,0,-.184],.012,red,6);
 const board=group(w.dynamic,x,h.y+1.265,z-.736*dir,dir>0?0:R);
 const fixed=group(board);
 soft(fixed,0,0,0,1.732,.551,.153,column);
 for(const s of [-1,1]){
   box(fixed,0,s*.232,.08,1.587,.019,.031,steel);
   box(fixed,s*.791,0,.081,.018,.47,.03,steel);
 }
 label(fixed,h.name.toUpperCase(),-.316,0,.095,.803,.184,'#c5e6d2');
 bake(fixed);
 const score=group(board,.453,0,.096);
 return {bill:board,value:score,net:hoopNet(w.dynamic,h)};
}
const steel='#91abb0';
function fabric(){
 const m=canvasMat(128,128,(c,w,h)=>{
   c.lineWidth=4.1;c.strokeStyle='#354c48';c.lineJoin='round';
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
     c.beginPath();c.moveTo(128*i,128*j);c.lineTo(128*i+128,128*j+128);
     c.moveTo(128*i+128,128*j);c.lineTo(128*i,128*j+128);c.stroke();
   }
 },{transparent:true,depthWrite:false,side:T.DoubleSide});
 m.map.wrapS=m.map.wrapT=T.RepeatWrapping;m.opacity=.674;return m;
}
function lattice(p,m,x,y,z,w,h,yaw){
 const geo=new T.PlaneGeometry(w,h);
 for(let i=0;i<4;i++){
   geo.attributes.uv.setXY(i,geo.attributes.uv.getX(i)*w/.229,geo.attributes.uv.getY(i)*h/.262);
 }
 const n=new T.Mesh(geo,m);p.add(n);n.position.set(x,y,z);n.rotation.y=yaw;return n;
}
function fence(w,p){
 const top=court.fence+court.y,mid=top*.5;
 const posts=new Set(),screen=group(w.dynamic);
 const mesh=fabric();
 function post(x,z){
   const name=x.toFixed(3)+'/'+z.toFixed(3);
   if(posts.has(name))return;
   posts.add(name);cyl(p,x,mid,z,.057,top+.074,column,7);
   cyl(p,x,.333,z,.072,.683,wire,8);cyl(p,x,top+.059,z,.083,.078,brass,7,.438);
 }
 function edge(x,z,d,ew=true,cut=false){
   const face=group(p,x,0,z,ew?0:H),n=Math.ceil(d/3.487);
   for(let i=0;i<=n;i++)post(x+(ew?1:0)*(i/n-.5)*d,z+(ew?0:1)*(i/n-.5)*d);
   w.solid(x,mid,z,ew?d:.104,top,ew?.104:d,{noSight:true,owner:'cedarFence'});
   for(const y of [.133,top])box(face,0,y,0,d,.071,.087,column);
   box(face,0,.277,0,d,.243,.061,sea);
   lattice(screen,mesh,x,mid+.124,z,d,top-.251,ew?0:H);
 }
 const a=43.5,b=62.5,gate=court.gate,gap=court.gateWidth;
 for(const x of [a,b])edge(x,38,32,false);
 edge(53,54,19);
 const span1=gate-gap/2-a,span2=b-gate-gap/2;
 edge(a+span1*.5,22,span1);edge(b-span2*.5,22,span2);
 box(p,gate,2.905,22,gap+.047,.081,.097,column);
 lattice(screen,mesh,gate,3.551,22,gap,1.244,0);
 const sign=group(p,gate,3.412,21.906,R);
 box(sign,0,0,0,3.413,.754,.124,cedar);
 label(sign,'CEDAR COURT',0,.015,.071,3.236,.508,cream,null,0,'Headland');
 for(const s of [-1,1])box(sign,0,s*.334,.074,3.361,.04,.033,brass);
 w.courtGate=w.door('cedarGate',gate,court.y,22,R,{width:gap,height:2.719,auto:3.701,trim:column,name:'Open court gate',draw:(leaf,width,h)=>{
   for(const s of [-1,1]){
     box(leaf,s*(width*.5-.052),h/2,0,.083,h-.028,.091,sea);
     box(leaf,0,h/2+s*(h/2-.061),0,width-.057,.087,.092,sea);
   }
   lattice(leaf,mesh,0,h*.5,0,width-.155,h-.12,0);
   box(leaf,0,1.131,0,width-.058,.131,.091,column);
   for(const s of [-1,1])box(leaf,width/2-.296,1.138,s*.075,.412,.073,.095,brass);
   rod(leaf,[-width*.5+.066,.136,0],[width*.5-.076,h-.102,0],.026,column);
 }});
 for(const side of [1,-1])for(const offset of [-1,1]){
   const x=53+side*9.489,z=38+offset*10.82;
   cyl(p,x,3.714,z,.084,7.427,column,8,.718);
   box(p,x,7.217,z,.144,1.011,1.965,wire);
   for(let j=0;j<4;j++){
     box(p,x-side*.123,7.24,z-.759+j*.499,.269,.704,.461,steel,0,-side*.397);
     box(p,x-side*.238,7.19,z-.759+j*.499,.026,.599,.398,cream,0,-side*.397);
     box(w.dayLights,x-side*.259,7.191,z-.759+j*.499,.031,.602,.402,lit('#ffe4a4'),0,-side*.397);
   }
 }
 return screen;
}
function basketballRack(w,p){
 const a=group(p,rack.x,court.y,rack.z,H);
 for(const s of [-1,1]){
   box(a,s*.821,.436,0,.072,.786,.055,sea);
   box(a,s*.821,.103,0,.096,.092,.629,wire);
   for(const t of [-1,1])cyl(a,s*.821,.087,t*.262,.075,.076,ink,8,1,0,H);
   for(const y of [.311,.768])rod(a,[-.851,y,s*.081],[.851,y,s*.081],.027,steel);
 }
 label(a,'BALL RETURN',0,.563,.101,1.534,.297,cream,cedar);
 w.solid(rack.x,.493,rack.z,.677,.923,1.789,{owner:'courtRack'});
}
export class CourtScene{
 constructor(game,w){
   this.game=game;this.w=w;this.g=game.g;
   const p=group(w.fixed);
   box(p,53,.017,38,19.03,.095,32.02,asphalt);
   const map=print(p,surface(),53,court.y,38,19,32,0,-H);
   map.receiveShadow=true;map.castShadow=false;
   w.floor(53,court.y,38,19,32);
   this.hoops=hoops.map(h=>hoop(w,p,h));
   this.chain=fence(w,p);
   basketballRack(w,p);
   const root=group(w.dynamic),mesh=new T.Mesh(new T.SphereGeometry(court.ball,24,16),orange());
   mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);this.ball=mesh;
   this.shadow=shadow(root,0,0,.523,.523,court.y+.008);
   this.root=root;
   this.atRack=w.focus('courtRack',rack.x,rack.y,rack.z,()=>game.state.mode==='rack'?'Pick up ball':'Return to rack',()=>game.grab(true),
     {r:2.009,size:.582,hidden:()=>!inside(this.g.p)||!!game.state.owner,sub:()=>game.state.mode==='rack'?'Hold Shoot, release at the mark':''});
   this.target=w.focus('cedarBall',rack.x,rack.y,rack.z,'Pick up ball',()=>game.grab(false),{
     r:1.707,size:.529,bias:-.144,owner:'courtRack',hidden:()=>!inside(this.g.p)||!!game.state.owner||game.state.mode==='rack'||game.ball.y>2.2||
       game.state.shot?.id===this.g.s.id&&game.state.t-game.state.since<.431
   });
   this.settled=false;
   w.update.push((dt,eye)=>this.update(dt,eye));
 }
 update(dt,eye){
   const s=this.game.state,g=this.g;
   const d=dist(eye,court);
   this.chain.visible=d<44;
   this.root.visible=d<42;
   for(const [j,h] of this.hoops.entries()){
     const visible=d<46;
     h.bill.visible=visible;h.net.root.visible=d<35;
     if(!visible)continue;
     const count=points(s.board[j]);
     if(h.count!==count){
       h.count=count;clearGroup(h.value);
       label(h.value,(''+count).padStart(2,'0'),0,.004,0,.553,.383,'#ffcb73');
     }
     h.net.update(dt);
   }
   if(!this.root.visible)return;
   const b=s.ball,t=this.target;
   t.x=b.x;t.y=b.y+.071;t.z=b.z;
   if(!t.disabled)this.w.hot.relocate(t,t.r);
   const mesh=this.ball;
   let target=b;
   const me=this.game.state.owner===g.s.id;
   if(me&&g.world?.id==='town'){
     const pose=g.activity?.court?g.activity.visualBall?.():null;
     if(pose)target=pose;
   }
   if(!g.net.guest||me||!this.settled||dist(target,mesh.position)>2.81)mesh.position.set(target.x,target.y,target.z);
   else mesh.position.lerp(target,1-Math.exp(-dt*24.87));
   this.settled=true;
   mesh.rotation.set(b.ax,b.ay,b.az);
   if(s.mode==='rack')mesh.rotation.z=.414;
   const r=mesh.position;
   this.shadow.position.set(r.x,court.y+.009,r.z);
   const scale=clamp(.34+.143*(r.y-court.y),.306,.876);
   this.shadow.scale.set(scale,scale,1);
 }
}
