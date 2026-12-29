import {clamp} from '../math.js';
import {TAU,difficulty,pressed,released,cancelled,held,add,burst,cue,end,integer,label,rand,seconds,shuffle} from './core.js';
import {bar,big,clouds,disc,ellipse,focus,line,path,rect,sea,shine,sky,star,tag,top,txt,ink,paper,mint,ice,pink,yellow} from './art.js';

const rails=[188,267,351,443],length=60*44;
export const flight=lane=>[15,12,9,7][lane];
export const rail=y=>clamp(Math.round((y-187)/84),0,3);
const clip=6;
export const signal={
  number:9,name:'Signal Range',id:'signal',colors:['#ff9662','#6ee8ea','#792f45'],
  control:'direct',options:[difficulty('Breakwater','Squall')],
  blurb:'Paint the red targets',
  tips:['Drag Fire or track a target directly. Lift to shoot. Lead the far boats more. Reload gives six rounds.',
    'Spare the blue crew. A third friendly hit ends the round. Centre shots pay extra.'],
  keys:()=>[['main','Fire','aim'],['second','Reload','rotate']],
  dragAim:r=>r.aim,
  init(r){
    Object.assign(r,{aim:{x:480,y:267},ammo:clip,reload:0,trigger:null,charge:0,cool:0,boats:[],shots:[],
      clock:length,hits:0,perfect:0,harm:0,miss:0,streak:0,best:0,total:0,reloads:0,goal:r.opt[0]?20:15,flash:0});
    r.next=[];r.crews=shuffle(r,[0,0,1,0,0,1,0,1]);
    for(let i=0;i<4;i++)launch(r,i,[187,615,326,485][i],i===1||i===3);
  },
  step,draw,
  attract(r){r.t=394;r.aim={x:251,y:184};r.hits=7;r.streak=3;r.ammo=4;r.clock=1668;}
};
function launch(r,lane,preview,crew){
  const hard=r.opt[0];
  const dir=lane%2?-1:1;
  const v=rand(r,1.51,2.07)+lane*.254+hard*.884;
  const x=preview??(dir===1?-53:1013);
  if(!r.crews.length)r.crews=shuffle(r,hard?[1,0,0,1,1,0,0]:[0,0,0,1,0,1,0]);
  r.boats.push({lane,crew:crew??!!r.crews.pop(),x,y:rails[lane],speed:v*dir,age:0,seed:rand(r,0,6),fall:0,
    value:lane===0?181:lane===1?153:121,radius:29+3*lane});
  r.next[lane]=Math.ceil(rand(r,311,433)/v)+integer(r,7,31);
}
export function track(b,t,hard=0){
  const wave=b.seed+t*.068;
  return {x:b.speed*(1+(hard?.35:.18)*Math.cos(wave*.83)),y:rails[b.lane]+Math.sin(wave)*(hard?8.6:4.635)};
}
function hit(r,q){
  let target=null,d=Infinity;
  for(const b of r.boats){
    if(b.fall||b.lane!==q.lane)continue;
    const n=Math.hypot(b.x-q.x,b.y-q.y);
    if(n<d&&n<=b.radius+5){d=n;target=b;}
  }
  if(!target){
    r.streak=0;r.miss++;cue(r,'water',.521,1.22);
    burst(r,q.x,q.y,ice,8,3.421,.21,21);return;
  }
  const b=target;
  b.fall=1;
  if(b.crew){
    r.harm++;r.flash=17;r.streak=0;
    r.score=Math.max(0,r.score-252);
    label(r,'Crew  −252',b.x,b.y-33,pink,47,28);cue(r,'horn',.571,.63,17);
    burst(r,b.x,b.y,ice);return;
  }
  const clean=d<=b.radius*.42;
  r.streak++;r.best=Math.max(r.best,r.streak);r.hits++;r.perfect+=+clean;
  const score=b.value+(clean?109:0)+Math.min(134,(r.streak-1)*17);
  add(r,score);
  label(r,(clean?'Bull  ':'')+'+'+score,b.x,b.y-24,clean?yellow:paper,40,25);
  cue(r,clean?'coin':'rim',.619,clean?1.3:1.82,clean?11:5);
  burst(r,b.x,b.y,clean?yellow:pink,13,4);
}
function step(r,u){
  if(r.flash)r.flash--;
  if(r.cool)r.cool--;
  if(r.reload&&!--r.reload){r.ammo=clip;r.reloads++;cue(r,'clank',.59,1.172,6);}
  if(r.clock>0){
    for(let i=0;i<4;i++)if(--r.next[i]===0)launch(r,i);
    for(const b of r.boats){
      if(b.fall){b.fall++;continue;}
      const a=track(b,++b.age,r.opt[0]);
      b.x+=a.x;b.y=a.y;
    }
    r.boats=r.boats.filter(b=>b.fall<=22&&b.x>=-72&&b.x<=1032);
    const q=r.aim;
    q.x=clamp(q.x+u.x*7.81,0,960);q.y=clamp(q.y+u.y*6.17,144,483);
    let fire=released(u,'main')&&!cancelled(u,'main');
    for(const [op,id,x,y] of u.points){
      const drag=id===9&&(held(u,'main')||fire)&&op===2;
      if(op===1&&r.trigger===null)r.trigger=id;
      if(drag||id===r.trigger){
        if(op===4){r.trigger=null;continue;}
        q.x=x;q.y=clamp(y,143,492);
        if(op===3){fire=true;r.trigger=null;}
      }
    }
    r.charge=r.trigger!==null||held(u,'main')?r.charge+1:0;
    if((pressed(u,'second')||fire&&r.ammo===0)&&r.ammo<clip&&!r.reload){
      r.reload=67;r.trigger=null;cue(r,'drawer',.733,.873);
    }
    if(fire&&r.cool&&!r.reload&&r.ammo)label(r,'Steady',q.x,q.y-31,paper,19,20);
    if(fire&&!r.cool&&!r.reload&&r.ammo){
      const lane=rail(q.y);
      r.total++;r.ammo--;r.cool=14;
      r.shots.push({x:q.x,y:q.y,lane,t:0,air:flight(lane)});
      cue(r,'shot',.55,1.39,6);
      if(!r.ammo)label(r,'Reload',477,145,yellow,56,24);
    }
    r.clock--;
  }
  r.shots=r.shots.filter(q=>{
    if(++q.t<q.air)return true;
    hit(r,q);return false;
  });
  if(r.harm===3||r.clock===0&&!r.shots.length){
    const won=r.harm<3&&r.hits>=r.goal;
    if(won&&r.harm===0)add(r,730);
    end(r,won,r.harm>=3?'Crew recalled':won?'Channel clear':'Signal lost',
      r.hits+' targets  ·  '+r.perfect+' centres  ·  '+r.harm+' crew  ·  '+Math.round(100*r.hits/Math.max(1,r.total))+'%',
      Math.max(0,(won?12+r.opt[0]*5:0)+Math.floor(r.score/297)-2*r.harm));
  }
}
function hull(c,b,t){
  const s=.8+.084*b.lane,k=b.fall/22;
  c.save();c.translate(b.x,b.y+34*k);c.scale(s,s);c.globalAlpha=1-k;
  ellipse(c,0,37,67,9,'#082a4866');
  for(let i=0;i<5;i++){
    const sign=Math.sign(b.speed);
    const x=-sign*(52+((i*29+2*t)%58));
    line(c,x,32+i*2,x+sign*18,32+i*2,'#e3fcffac',3);
  }
  c.save();if(b.speed<0)c.scale(-1,1);
  const tone=b.crew?'#1f89dc':'#f9585e';
  path(c,[-56,19,31,18,65,11,52,33,39,41,-38,41,-54,32],tone,ink,3);
  path(c,[-46,32,50,32,38,40,-34,40],'#242941');
  for(let i=0;i<3;i++)disc(c,18-i*17,25,4,paper);
  line(c,-37,-36,-37,14,ink,4);
  path(c,[-36,-39,-67,-36,-61,-29,-72,-20,-37,-21],tone,ink,2);
  c.restore();
  c.scale(1,Math.max(.088,1-k*1.531));
  if(b.crew){
    rect(c,-30,-18,60,38,ice,5,ink,3);rect(c,-28,-14,56,19,'#123356',4);
    for(let i=-1;i<=1;i+=2){
      const x=i*18;
      disc(c,x,-12,10,'#ffd19d',ink,2);disc(c,x,-10,1.875,ink);
      rect(c,x-12,-26,24,11,paper,4,ink,2);
    }
    rect(c,-36,2,72,18,paper,4,ink,2);
    txt(c,'CREW',0,12,16,ink);
    disc(c,0,-39,17,'#197dc8',paper,3);
    path(c,[-9,-40,-3,-34,9,-45],null,paper,4,false);
  }else{
    rect(c,-26,9,52,11,ink);
    disc(c,0,-2,34,paper,ink,4);
    disc(c,0,-2,30,tone);
    disc(c,0,-2,22,paper);disc(c,0,-2,14,tone);
    disc(c,0,-2,5,yellow);
  }
  c.restore();
}
function range(c,r){
  const dark=r.opt[0]===1,t=r.t;
  sky(c,dark?'#202340':'#5898d7',dark?'#9c659f':'#ffcc85',0,183);
  shine(c,721,129,95,'#ffd496',.61);disc(c,721,129,37,paper);
  clouds(c,t/60,dark?'#4933648a':'#fff1ceb6');
  sea(c,174,t/60,dark);
  for(let j=0;j<4;j++){
    const y=rails[j]+36;
    path(c,[0,y-24,960,y-24,960,y+19,0,y+19],j%2?'#2075b533':'#0a385035');
    for(let i=0;i<16;i++){
      const x=(i*89+t*(j%2?1:-1)+4000)%1320-100;
      line(c,x,y+Math.cos(i*316+t*.075)*9,x+25,y+Math.cos(i*316+t*.075)*9,'#a6f6f552',3);
    }
    for(const b of r.boats)if(b.lane===j)hull(c,b,t);
  }
  if(dark)for(let i=0;i<52;i++){
    const x=(i*169-t*4+15000)%1000,y=(i*23+t*7)%500;
    line(c,x,y,x-8,y+15,'#fff5fa73',2);
  }
}
function draw(c,r){
  range(c,r);
  if(r.flash)rect(c,0,0,960,540,'#ff5e7a4d');
  const q=r.aim;
  if(r.charge>7){
    const cx=q.x<480?790:170,cy=256;
    c.save();c.beginPath();c.arc(cx,cy,88,0,TAU);c.clip();c.translate(cx,cy);c.scale(1.74,1.74);c.translate(-q.x,-q.y);
    range(c,r);
    c.restore();
    disc(c,cx,cy,89,null,ink,10);disc(c,cx,cy,86,null,yellow,3);focus(c,cx,cy,24,yellow);
  }
  const color=r.reload||r.cool?'#b4c4e5':r.charge?yellow:paper;
  if(r.cool)disc(c,q.x,q.y,21+r.cool*1.439,null,'#fff9d972',3);
  focus(c,q.x,q.y,23,ink);focus(c,q.x,q.y,20,color);
  for(const s of r.shots){
    const t=s.t/s.air,a=1-t,x=480*a+s.x*t,y=521*a+s.y*t-Math.sin(t*Math.PI)*81;
    line(c,x,y,x+(480-s.x)*.061,y+(521-s.y)*.061,paper,4);
    disc(c,x,y,10-4*t,yellow,ink,2);
  }
  rect(c,0,490,960,50,'#101932');
  for(let i=0;i<clip;i++){
    rect(c,104+i*25,500,17,31,i<r.ammo?yellow:'#48394d',5,ink,2);rect(c,104+i*25,518,17,6,ink+'70');
  }
  if(r.reload){
    bar(c,285,508,287,19,1-r.reload/67,mint,'#31405d');txt(c,'Loading',665,517,23,mint);
  }else{
    txt(c,r.ammo?'Crew':'RELOAD',329,517,23,r.ammo?ice:yellow);
    for(let i=0;i<3;i++)star(c,404+33*i,517,15,i<3-r.harm?ice:'#574759',5,.641);
    if(r.streak>1)txt(c,'×'+r.streak+' CHAIN',660,517,24,yellow);
  }
  if(r.t<108)tag(c,'Red targets only',480,106,paper,'#112346e8',25);
  if(r.clock<480&&r.clock>0)big(c,seconds(r.clock),484,105,46,pink);
  top(c,signal,r,r.hits+' / '+r.goal+' HIT',seconds(r.clock)+' SEC');
}
