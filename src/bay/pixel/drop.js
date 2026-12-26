import {difficulty,pressed,integer,rand,cue,label,add,burst,end} from './core.js';
import {paper,ink,ice,pink,mint,yellow,disc,ellipse,rect,line,tag,sky,star,shine,top,txt,sea,path,bar} from './art.js';

export function binAt(r,t=r.t){
  const hard=r.opt[0]===1;
  const a=t*(hard?.026:.019)+r.offset;
  return {x:481+(hard?228:266)*Math.sin(a)+(hard?57*Math.sin(2.3*a):0),
    y:397+Math.sin(a*1.7)*13,rx:(hard?63:79)+Math.min(3,r.streak)*2};
}
function reset(r){
  r.crane=integer(r,289,684);
  r.osc=rand(r,0,6.283);
  r.wind=r.opt[0]?rand(r,-.087,.087):0;
  r.clock=0;r.next=0;r.fruit=null;
}
function init(r){
  Object.assign(r,{offset:rand(r,0,6.28),left:10,taken:0,streak:0,best:0,perfect:0,wave:0});
  reset(r);
}
export const railX=(r,t=r.t)=>r.crane+Math.sin(t*.018+r.osc)*61;
function step(r,u){
  if(r.wave>0)r.wave--;
  if(r.next){
    if(--r.next===0){
      if(!r.left)end(r,r.taken>=6,r.taken>=6?'All aboard':'Out to sea',r.taken+' saved · '+r.best+' in a row',r.taken*(r.opt[0]?3:2)+r.perfect+r.best);
      else reset(r);
    }
    return;
  }
  const b=binAt(r);
  if(!r.fruit){
    r.clock++;
    if(r.clock>505){r.left--;r.streak=0;r.next=38;label(r,'Time!',r.crane,181,pink);}
    else if(pressed(u,'main')){
      r.fruit={x:railX(r),y:133,vy:.2,vx:Math.cos(r.t*.018+r.osc)*.74,age:0};
      r.left--;cue(r,'drawer',.76,1.6,6);
    }
    return;
  }
  const p=r.fruit,old=p.y;
  p.age++;p.x+=p.vx+r.wind/2;p.vx+=r.wind;p.y+=p.vy+.164;p.vy+=.328;
  if(!p.miss&&old<binAt(r,r.t-1).y&&p.y>=b.y){
    const delta=Math.abs(p.x-b.x);
    if(delta<b.rx-10){
      const perfect=delta<18;
      r.taken++;r.streak++;r.best=Math.max(r.streak,r.best);r.perfect+=+perfect;r.wave=39;
      const amount=(perfect?240:130)+Math.min(6,r.streak-1)*38;
      add(r,amount,b.x,296,yellow);
      label(r,perfect?'Dead centre!':r.streak>1?'Chain × '+r.streak:'Rescued',b.x,338,mint);
      burst(r,p.x,p.y,ice,21,5);cue(r,'water',.88,1.48,12);
      r.fruit=null;r.next=42;
    }else{
      if(delta<b.rx+17){p.vy=-p.vy*.36;p.vx=Math.sign(p.x-b.x)*4.68;cue(r,'clank',.65,1.48);}
      p.miss=true;
    }
  }
  if(p.y>465&&p.miss){
    r.streak=0;r.next=35;cue(r,'water',.75,.84);burst(r,p.x,459,ice,17);
    label(r,'Splash!',p.x,401,pink);r.fruit=null;
  }
}
function duck(c,x,y,t,color){
  c.save();c.translate(x,y);c.rotate(Math.sin(t)*.16);
  ellipse(c,0,7,24,16,color,ink,3);
  path(c,[-10,3,-31,-2,-22,11,-12,13],color,ink,2.4);
  disc(c,8,-10,15,color,ink,3);disc(c,12,-13,3.5,ink);
  rect(c,17,-7,17,6,'#ff9543',3,ink,2);
  ellipse(c,-3,6,11,6,'#fffde491','#d89243',2);
  c.restore();
}
function draw(c,r){
  const t=r.t/60,q=binAt(r),cx=railX(r),hard=r.opt[0];
  sky(c,'#2163a1','#ffadb0',0,405);disc(c,707,259,74,'#ffeebe');shine(c,707,259,141,'#ffe599',.396);
  sea(c,346,t,true);
  for(let i=0;i<3;i++){
    const x=119+i*352;rect(c,x,229,7,125,'#22294a');
    for(let j=0;j<5;j++){
      const dx=x+(j-2)*11;
      line(c,x,246,dx,212,'#202b46',4.1);disc(c,dx,211,4,yellow);
    }
  }
  const h=55;
  for(let i=0;i<19;i++){
    rect(c,i*h,59,h,20,i%2?paper:pink);
    ellipse(c,(i+.5)*h,80,h/2,12,i%2?paper:pink);
  }
  rect(c,cx-35,79,70,27,'#4975ad',4,ink,3);
  for(const v of [-1,1])rect(c,cx+v*29-5,89,10,52,'#c1e7f9',5,ink,3);
  if(!r.fruit&&!r.next){
    for(let j=0;j<10;j++)disc(c,cx,172+j*24,2.93,'#fff8eb86');
    duck(c,cx,133,t*5,yellow);
    if(hard){
      const arrow=Math.sign(r.wind);tag(c,(arrow<0?'←  ':'')+'Wind '+Math.round(Math.abs(r.wind)*100)+(arrow>0?'  →':''),492,208);
    }
  }
  const x=q.x,y=q.y+6*Math.sin(r.wave*.267)*(r.wave/39),w=q.rx;
  for(const side of [-1,1]){
    const a=side;
    path(c,[x+a*w,y,x+a*(w+29),y-7,x+a*(w+21),y+26,x+a*(w-9),y+37],paper,ink,3);
  }
  path(c,[x-w,y,x+w,y,x+w*.751,y+68,x-w*.751,y+68],'#f15968',ink,5);
  ellipse(c,x,y,w,15,'#411e37',paper,6);line(c,x-w*.79,y+37,x+w*.79,y+37,paper,14);
  disc(c,x,y+37,23,'#ffe5a8',ink,3);star(c,x,y+37,14,'#f3624f',5);
  if(r.wave>23)duck(c,x,y-10,t*3,yellow);
  else if(r.fruit)duck(c,r.fruit.x,r.fruit.y,r.fruit.age*.13,yellow);
  for(let j=0;j<2;j++){
    const pts=[-1,540];
    for(let i=-1;i<=981;i+=11)pts.push(i,464+24*j+Math.sin(i*.037+t*3.55+j*2)*7);
    pts.push(981,540);path(c,pts,j?'#155d83':'#1ba3b6',j?'#57cad6':'#96ffe3',5);
  }
  if(!r.next&&!r.fruit){
    rect(c,299,475,362,49,'#112b4af2',18);
    txt(c,'Release ahead of the bucket',480,493,19);
    bar(c,322,509,316,10,1-r.clock/505,r.clock>382?pink:mint);
  }
  top(c,drop,r,r.left+' left',r.taken+' saved');
}
export const drop={
  id:'drop',number:3,name:'Splash Drop',colors:['#80e4ff',yellow,'#1a3e7a'],control:'tap',options:[difficulty('Harbour','Crosswind')],
  blurb:'Ten little ducks need a ride back to shore.',
  tips:['Watch both the trolley and the bucket. Tap just before they line up.','Aim for the star to build a chain. In Crosswind, allow for sideways drift.'],
  keys:()=>[['main','Drop','drop']],init,step,draw
};
