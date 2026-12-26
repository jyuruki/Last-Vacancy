import {clamp,mix} from '../math.js';
import {difficulty,pressed,toward,burst,add,cue,end,integer,label,rand,TAU} from './core.js';
import {bar,big,clouds,disc,ellipse,grad,line,path,rect,shine,sky,star,tag,top,txt,ink,ice,mint,paper,pink,yellow} from './art.js';

const pilot=210;
const stops=['Cobbler','Kite Club','Blue Gull','Rook Hall','Oriole','Chandler','Sun Deck','High Row','Harrier','Post Office','Sea Glass','Regatta'];
const creams=['#f8c47a','#e88167','#65b9bc','#f7da96'];
export const airMail={
  id:'mail',number:13,name:'Air Mail',colors:['#ffb759','#83e4f9','#9a4051'],
  control:'stick',tapAction:'main',keys:()=>[['main','Drop','drop']],
  options:[difficulty('Day post','Gusts')],
  blurb:'Fly a coastal mail run',
  tips:['Steer up and down. Right speeds up, left slows down. Tap Drop before the gold pad. One parcel per address.',
    'Watch the wind sock. A higher fall needs more lead. Thread the blue hoops for bonuses.'],
  init(r){
    const hard=r.opt[0],route=[];
    let d=845;
    for(let i=0;i<(hard?12:10);i++){
      const sea=i%3===2||i===11;
      const wind=(i?rand(r,.342,hard?2.878:1.76):.412)*(i%3===1?-1:1);
      route.push({d,y:sea?435:integer(r,360,435),sea,wind,
        width:sea?hard?78:103:hard?81:118,seed:rand(r,0,TAU),name:stops[i],
        hoop:d-integer(r,298,511),h:integer(r,157,277),ring:false,done:0});
      d+=integer(r,729,912);
    }
    Object.assign(r,{route,index:0,camera:0,y:214,speed:2.976,vy:0,bag:null,settle:0,drop:0,hits:0,perfect:0,
      hoops:0,chain:0,best:0,thrown:0,goal:hard?9:7});
  },
  step,draw,
  attract(r){r.t=340;r.camera=398;r.y=173;r.vy=-.688;r.hits=3;r.hoops=2;r.index=3;
    r.camera=r.route[3].d-485;r.bag={x:r.camera+296,y:264,a:.631};}
};
export function postAt(spot,t){
  return {x:spot.d+(spot.sea?46*Math.cos(spot.seed+t*.0266):0),y:spot.y+(spot.sea?5*Math.sin(spot.seed+t*.058):0)};
}
export function breeze(spot,t,hard){
  return spot.wind+(hard?.99:.39)*Math.sin(spot.seed+t*.0222);
}
export function launchParcel(r){
  return {x:r.camera+pilot-6,y:r.y+29,dx:r.speed,dy:r.vy*.687,coast:r.speed*.562,a:0,spin:.041*r.speed};
}
export function fall(b,wind){
  b.dx=mix(b.dx,b.coast+wind,.036);
  b.dy=Math.min(8.612,b.dy+.163);
  b.x+=b.dx;b.y+=b.dy;b.a+=b.spin;b.spin*=.971;
}
function finish(r){
  const won=r.hits>=r.goal;
  if(won)add(r,628+56*r.best);
  end(r,won,won?'Post delivered':'Missed the route',
    r.hits+' / '+r.route.length+' received  ·  '+r.perfect+' centres  ·  '+r.hoops+' hoops',
    2*r.hits+r.perfect+r.hoops+(won?12+r.opt[0]*6:0));
}
function arrive(r,spot,delta,x,y){
  r.bag=null;r.settle=38;
  const width=spot.width/2;
  const landed=Math.abs(delta)<=width;
  if(landed){
    const perfect=Math.abs(delta)<width*.328;
    r.chain++;r.hits++;r.perfect+=+perfect;r.best=Math.max(r.best,r.chain);
    const n=(perfect?396:194)+Math.min(6,r.chain-1)*37+(spot.sea?62:0);
    spot.done=perfect?2:1;spot.offset=delta;add(r,n);
    label(r,(perfect?'Centre  ':'')+'+'+n,x,y-59,perfect?yellow:mint,54,25);
    burst(r,x,y-5,yellow,15,5);
    cue(r,'coin',.745,perfect?1.341:1.053,10);
  }else{
    spot.done=-1;r.chain=0;
    if(Number.isFinite(delta)){
      label(r,delta<0?'Short  ·  wait longer':'Long  ·  drop earlier',clamp(x,269,694),y-52,pink,68,24);
      burst(r,clamp(x,21,939),y,'#c8e9fa',8,4.61);cue(r,spot.sea?'water':'thud',.487,1.06);
    }else label(r,'Address missed',413,299,pink,59,25);
  }
}
function step(r,u){
  const hard=r.opt[0],o=r.route[r.index],wind=breeze(o,r.t,hard);
  const old=postAt(o,r.t-1),now=postAt(o,r.t);
  const speed=2.976+u.x*1.616;
  r.speed=toward(r.speed,speed,.042);
  r.vy=mix(r.vy,u.y*3.026,.135);
  r.y=clamp(r.y+r.vy,137,304);if(r.y<=137||r.y>=304)r.vy=0;
  r.camera+=r.speed;if(r.drop>0)r.drop--;
  if(r.settle){
    if(--r.settle===0){
      if(r.index+1>=r.route.length){finish(r);return;}
      r.index++;cue(r,'drawer',.372,1.18);
    }
    return;
  }
  if(!o.ring&&Math.abs(o.hoop-r.camera-pilot)<8.576&&Math.abs(o.h-r.y)<36){
    r.hoops++;o.ring=true;add(r,153,pilot+12,r.y-37,ice);
    burst(r,pilot,r.y,ice,9,3.99);cue(r,'glass',.643,1.32,6);
  }
  if(pressed(u,'main')&&!r.bag){
    r.bag=launchParcel(r);r.thrown++;r.drop=22;cue(r,'drawer',.594,.714,7);
  }
  const b=r.bag;
  if(!b){
    if(now.x<r.camera+61)arrive(r,o,Infinity,76,now.y);
    return;
  }
  const dx=b.x-old.x,dy=b.y-old.y;
  fall(b,wind);
  if(b.y>=now.y){
    const f=clamp(-dy/(b.y-now.y-dy||1));
    const miss=mix(dx,b.x-now.x,f);
    arrive(r,o,miss,b.x-r.camera,now.y);
  }
}
function prop(c,x,y,t,vy,bag,flash){
  c.save();c.translate(x,y);c.rotate(vy*.076);
  if(flash>0)line(c,-3,15,-3,28,'#ffc170',6);
  else if(bag)parcel(c,-7,21,0,.78);
  path(c,[-55,5,-77,-12,-87,-34,-65,-34,-42,-13,23,-16,55,-7,55,8,25,17,-21,12],pink,ink,3);
  path(c,[-54,-5,-24,-1,52,-1,52,7,21,12,-17,8],yellow);
  rect(c,-74,-18,29,7,paper,4);
  rect(c,-11,-31,32,23,ice,12,ink,3);
  disc(c,1,-25,9,'#774337',ink,2);
  rect(c,1,-29,10,7,ice,3,ink,2);
  for(const side of [-1,1]){
    line(c,side*31,-31,side*29,18,ink,4);
    line(c,side*28,16,side*18,31,ink,4);
    disc(c,side*17,32,7,ink);
  }
  rect(c,-47,-39,93,10,'#f44955',5,ink,3);rect(c,-45,10,92,10,'#f44955',5,ink,3);
  rect(c,39,-12,20,25,'#b64b4a',7,ink,3);
  ellipse(c,62,1,6,32,'#f8fbfa8f');
  line(c,61,-30*Math.sin(t*.66),61,31*Math.sin(t*.66),paper,4);
  disc(c,60,0,7,yellow,ink,3);
  star(c,-23,0,12,paper,5);
  c.restore();
}
function parcel(c,x,y,a,s=1){
  c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);
  rect(c,-16,-12,32,24,'#dc894f',4,ink,3);
  rect(c,-4,-11,9,22,yellow);
  rect(c,-15,-5,30,6,paper);line(c,-11,-4,-6,0,pink,2);
  c.restore();
}
function house(c,x,topY,w,n,color,limit=540){
  rect(c,x-w*.5,topY,w,limit-topY,color,2,ink,3);
  rect(c,x-w*.5,topY,w,11,'#a65651');
  for(let i=0;i<n;i++){
    const u=x+((i+.5)/n-.5)*w;
    for(let y=topY+28;y<limit-17;y+=47){
      rect(c,u-10,y,20,28,'#405775',3,paper,3);rect(c,u-8,y+2,8,8,'#ffc483');
    }
  }
}
function coastline(c,r){
  const t=r.t,storm=r.opt[0]===1;
  sky(c,storm?'#254b84':'#46ace8',storm?'#d4b0bd':'#ffdda5',0,383);
  const sun=736-r.camera*.011;
  shine(c,sun,194,126,'#fdb252',.61);disc(c,sun,194,58,'#fff0ad');
  clouds(c,202-r.camera*.021,storm?'#62719ca8':'#fff9e1ac');
  for(let i=0;i<17;i++){
    const x=68*i-((r.camera*.168)%68)-12;
    path(c,[x-85,387,x,289+29*Math.sin((i+Math.floor(r.camera*.168/68))*3.245),x+161,387],storm?'#526285':'#558da3');
  }
  for(let i=0;i<25;i++){
    const x=i*52-((r.camera*.324)%52)-33,n=i+Math.floor(r.camera*.324/52);
    const top=313+Math.abs(25*(n%7-4))*.39;
    rect(c,x,top,49,403-top,storm?'#354860':'#38728c');
    for(let k=0;k<3;k++)rect(c,x+6+k*13,top+12,7,14,'#9cc9bf');
  }
  rect(c,0,381,960,159,grad(c,storm?'#2f6785':'#329ca5','#214469',381,159));
  for(let i=0;i<30;i++){
    const x=(211*i+9996-r.camera*.537+6*Math.cos(r.t*.014+i))%1000-62;
    const y=388+(i*17)%115;
    line(c,x,y,x+34,y,'#c1ffee77',3);
  }
  if(storm)for(let j=0;j<32;j++){
    const x=(169*j+200000-t*7)%1008,y=(177*j+t*9)%417+80;
    line(c,x,y,x-13,y+18,'#cde6ff8a',2.3);
  }
  for(let j=-1;j<11;j++){
    const x=j*105-r.camera%105+50,n=Math.floor(r.camera/105)+j;
    if(r.route.some(q=>Math.abs(x+r.camera-q.d)<(q.sea?195:124)))continue;
    const y=420+34*Math.sin(n*3);
    house(c,x,y,104,3,creams[Math.abs(n)%4]);
    path(c,[x-60,y,x,y-32,x+57,y],n%2?'#396b72':'#c5594c',ink,2.6);
  }
}
function receiver(c,spot,x,y,t,active,i){
  c.save();c.translate(x,y);
  const col=spot.done>0?mint:spot.done<0?pink:active?yellow:paper;
  if(!spot.sea){
    house(c,0,19,166,4,creams[i%4],540-y);
    rect(c,-93,9,186,12,'#935252',3,ink,3);
    rect(c,-80,-17,21,27,'#e2694e',3,ink,3);
    rect(c,-83,-24,27,8,ink,4);
  }else{
    ellipse(c,0,47,135,13,'#a8efe287');
    path(c,[-89,11,107,11,76,46,-64,46,-81,33],'#a14b5b',ink,3.5);
    path(c,[-86,16,99,16,91,25,-80,25],paper);
    rect(c,-81,-22,32,34,paper,5,ink,3);
    rect(c,-78,-16,26,14,ink,3);
    for(let j=0;j<6;j++)disc(c,-49+j*20,35,4,ice,ink,2);
  }
  const w=spot.width;
  rect(c,-w/2,-2,w,16,ink,6);rect(c,-w/2+2,0,w-4,9,col,4);
  for(const sign of [-1,1]){
    line(c,sign*w/2,0,sign*w/2,-29,ink,3);
    path(c,[sign*w/2,-32,sign*w/2+sign*21,-26,sign*w/2,-19],col,ink,2);
  }
  if(spot.done>0)parcel(c,spot.offset,-14,0);
  if(active){
    if(!spot.done){
      shine(c,0,-23,54,col,.45);
      path(c,[-13,-24,0,-12,13,-24],null,col,6,false);
      star(c,0,-30,7,col,4,.52,t*.06);
    }
    tag(c,spot.name,0,-61,col,ink,21);
  }
  c.restore();
}
function draw(c,r){
  const t=r.t,o=r.route[r.index],wind=breeze(o,t,r.opt[0]);
  coastline(c,r);
  for(const [i,s] of r.route.entries()){
    if(Math.abs(s.d-r.camera-480)>684)continue;
    const at=postAt(s,t);
    receiver(c,s,at.x-r.camera,at.y,t,i===r.index,i);
  }
  const hoop=o.hoop-r.camera;
  if(!o.ring&&hoop>-45&&hoop<986){
    ellipse(c,hoop,o.h,19,48,null,ink,9);
    ellipse(c,hoop,o.h,19,48,null,ice,6);
    star(c,hoop,o.h-45,12,paper);
  }
  for(let i=0;i<5;i++){
    const a=(t*1.45+i*31)%156;
    ellipse(c,pilot-79-a,r.y+7+Math.sin(i+t*.084)*6,3+a*.068,4+a*.037,'#fffeed6a');
  }
  prop(c,pilot,r.y,t,r.vy,!r.bag&&!r.settle,r.drop);
  if(!o.ring&&hoop>-45&&hoop<986){
    c.save();c.beginPath();c.ellipse(hoop,o.h,19,48,0,-1.57,1.57);c.lineWidth=6;c.strokeStyle=paper;c.stroke();c.restore();
  }
  if(r.bag)parcel(c,r.bag.x-r.camera,r.bag.y,r.bag.a);
  rect(c,331,70,301,45,'#111c35e7',15);
  const sign=wind<0?-1:1;
  const p=400-sign*21;
  line(c,p,81,p,107,paper,3);
  for(let i=0;i<5;i++){
    const l=sign*(6+Math.abs(wind)*2.51),x=p+l*i,y=90+i*1.27+2*Math.cos(t*.15+i*.46);
    path(c,[x,y-11+i,x+l,y-10+i,x+l,y+10-i,x,y+11-i],i%2?paper:pink);
  }
  txt(c,'Wind '+(wind>0?'→ ':'← ')+Math.abs(wind*10).toFixed(0),539,93,23,paper);
  rect(c,284,477,393,53,ink,15);
  txt(c,'Air',329,505,21,ice);bar(c,361,496,126,16,r.speed/4.592,ice,'#4c5261');
  txt(c,r.settle?'Next stop':r.bag?'In flight':'Loaded',585,505,22,r.bag?yellow:mint);
  if(r.index===0&&t<119)big(c,'Through the hoop',486,145,26,ice);
  top(c,airMail,r,'STOP  '+(r.index+1)+' / '+r.route.length,r.hits+' / '+r.goal+' SAFE');
}
