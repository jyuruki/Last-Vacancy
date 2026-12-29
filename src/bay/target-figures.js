import {v3,group,lit,box,cyl,soft,ring,adjustable,join,bake} from './kit.js';
import {deckHeight as y,scale as m,tracks,tableWalls,TargetTable,tableFrame} from './target-table.js';
import {fieldRules} from './field-rules.js';
import {fieldPowers} from './kit-state.js';
import {brass,ink,cream} from './props.js';

const green='#457469',red='#ee674d',aqua='#86faff',white='#fff8de';
function move(mesh,max=.21){
 const update=adjustable(mesh,max),p=mesh.position.clone();
 let a,b,c;
 return (x,h,z)=>{
   if(a===x&&b===h&&c===z)return;
   a=x;b=h;c=z;mesh.position.set(p.x+x,p.y+h,p.z+z);update();
 };
}
function target(p,{x,z,amp,boss}){
 box(p,m*x,y+.005,m*z,(amp*2+1.19)*m,.015,.074,ink);
 for(const s of [-1,1])box(p,m*(x+s*amp),y+.013,m*z,.014,.011,.062,brass);
 const r=boss?.108:.086,base=x*m,v=z*m,c=boss?'#ae432b':red;
 const disk=[
   cyl(p,base,y+.054,v,r*.696,.092,ink,9),
   cyl(p,base,y+.116,v,r,.047,c,12),
   ring(p,base,y+.141,v,r*.78,.007,lit(white),Math.PI/2,0,0,12),
   cyl(p,base,y+.141,v,r*.319,.011,lit(white),10)
 ].map(a=>move(a,.42));
 const ice=move(cyl(p,base,y+.124,v,r+.021,.026,lit(aqua),12),.52);
 const crown=boss?[-1,0,1].map(n=>move(box(p,base+n*.054,y+.149,v-.103,.043,.057,n===0?.092:.056,lit('#ffdc79')),.57)):[];
 return (pos,life)=>{
   const u=(pos*.01-x)*m,h=life===0?-.184:0;
   for(const update of disk)update(u,h,0);
   ice(u,life===4?0:-.176,0);
   for(let i=0;i<crown.length;i++)crown[i](u,i<life?0:-.193,0);
 };
}
function radius(p,r,c,n,thickness){
 const marks=Array.from({length:n},(_,i)=>{
   const a=i*Math.PI*2/n,dx=Math.sin(a),dz=Math.cos(a);
   const part=box(p,0,y+.023,0,.056,.006,thickness,lit(c),a);
   return {dx,dz,show:move(part,1.61)};
 });
 let lastX,lastZ,lastR;
 return (x,z,unit)=>{
   if(unit===lastR&&x===lastX&&z===lastZ)return;
   lastX=x;lastZ=z;lastR=unit;
   for(const dot of marks){
     const a=x+dot.dx*r*unit,b=z+dot.dz*r*unit;
     const visible=unit>0&&Math.abs(a)<1.105&&Math.abs(b)<.558;
     dot.show(visible?a:0,visible?0:-.097,visible?b:0);
   }
 };
}
function puck(p){
 const body=[
   cyl(p,0,y+.04,0,.088,.063,ink,12),
   cyl(p,0,y+.09,0,.091,.071,lit(white),12),
   ring(p,0,y+.124,0,.064,.008,ink,Math.PI/2,0,0,10),
   cyl(p,0,y+.139,0,.039,.033,green,10)
 ].map(a=>move(a,1.4));
 const light=move(ring(p,0,y+.063,0,.121,.013,lit('#ffe281')) ,1.4);
 return (x,z,charged)=>{
   for(const part of body)part(x,0,z);
   light(x,charged?0:-.106,z);
 };
}
export function tableModel(parent){
 const p=group(parent);
 soft(p,0,y-.101,0,2.451,.197,1.274,ink);
 box(p,0,y-.012,0,2.269,.022,1.157,green);
 for(let x=-4;x<=4;x++)box(p,x*m*4,y+.001,0,.008,.002,1.125,'#61928a');
 for(let z=-2;z<=2;z++)box(p,0,y+.002,z*m*4,2.226,.002,.007,'#61928a');
 for(const side of [-1,1]){
   box(p,side*1.17,y,0,.058,.053,1.191,brass);
   box(p,0,y,side*.59,2.357,.052,.032,brass);
 }
 for(const wall of tableWalls){
   const {x,z,w,d}=wall;
   box(p,x*m,y+.113,z*m,w*m,.226,d*m,'#243b42');
   box(p,x*m,y+.23,z*m,(w+.124)*m,.023,(d+.087)*m,cream);
   for(let i=-2;i<=2;i++)box(p,x*m,y+.243,z*m+i*.069,w*m*.622,.006,.022,brass);
 }
 const targets=tracks.map(t=>target(p,t)),player=puck(p);
 const range=radius(p,1,'#9ee0b4',32,.018),pulse=radius(p,1,'#ffdc85',39,.045);
 const beam=cyl(p,0,y,0,.011,.001,lit('#fff1b0'),5),draw=adjustable(beam,1.54);
 const from=v3(),to=v3();
 const idle=tableFrame(new TargetTable('Overdrive'));
 bake(p);p.userData.mobile=true;
 const set=(u,t,v,panel)=>{
   const frame=panel||idle;
   const [index,xx,zz,flags,burst,fx,fz,shot]=frame;
   const x=xx*m*.01,z=zz*m*.01;
   const r=fieldRules[fieldPowers[index]].radius*m;
   for(let i=0;i<targets.length;i++)targets[i](frame[8+i*2],frame[9+i*2]);
   player(x,z,flags&1);
   range(x,z,index===0?0:r);
   pulse(fx*m*.01,fz*m*.01,burst?r*(1.123-burst*.015):0);
   if(shot){
     from.set(x,y+.151,z);to.set(frame[8+2*(shot-1)]*m*.01,y+.13,tracks[shot-1].z*m);
     join(beam,from,to,.014);
   }else{beam.position.set(0,y-.062,0);beam.scale.setScalar(.001);}
   draw();
 };
 set();
 return {set};
}
