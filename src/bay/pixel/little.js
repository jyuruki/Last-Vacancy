import {TAU,difficulty,rand,integer,shuffle,held,pressed,add,burst,cue,end,label} from './core.js';
import {bar,big,disc,ellipse,rect,grad,line,path,star,arc,top,txt,shine,focus,ink,paper,pink,yellow,ice,mint,grape} from './art.js';
import {COLS,ROWS,S,L,T,RIGHT,BOTTOM,cell,square,gap,angle,unit,handPoint,choose,index,nudge,seek,separate,trace,strike} from './arena.js';

const maps=[
  [33,34,38,41,42,52,67,77,78,80,84,86,87],
  [20,24,35,39,47,48,49,55,56,57,79,85,95,99]
];
const doors=[1,7,13,45,74,106,112,118];
const guns=[
  {name:'Desk Clerk',rounds:10,delay:13,reload:77,impact:21,burst:1},
  {name:'Auto',rounds:22,delay:6,reload:91,impact:16,burst:1},
  {name:'Coach',rounds:5,delay:29,reload:81,impact:22,burst:6}
];
const kinds=[
  {name:'Caller',color:'#99df8d',hp:34,value:13,speed:.714,r:13},
  {name:'Runner',color:'#ff8375',hp:26,value:15,speed:1.296,r:11},
  {name:'Porter',color:'#b992ea',hp:86,value:23,speed:.563,r:16},
  {name:'Spitter',color:'#b9e342',hp:43,value:21,speed:.75,r:12},
  {name:'The Manager',color:'#fdc055',hp:663,value:160,speed:.917,r:19}
];
export const little={
  id:'little',name:'Little Vacancy',number:7,colors:['#8dfcb9','#ffd660','#12444c'],
  control:'stickAim',blurb:'Six waves at the motel',
  options:[{label:'Venue',values:['Court A','Canopy']},difficulty('Late','Overnight')],
  tips:['Move and hold Fire for the nearest clear shot. Drag Fire to aim. Dash through a crowd and reload in cover.',
    'Spend cash between waves. A red mark warns of a rush. Drop the Manager to escape.'],
  direct:r=>r.phase==='shop',
  aimFrom:r=>r.phase==='combat'?r.p:null,
  keys:r=>r.phase==='shop'?[]:[['main','Fire','aim'],['alt','Dash','sprint'],['second','Reload','rotate']],
  keyMap:code=>/^Digit[1-7]$/.test(code)?['main','second','alt','extra','tool','toggle','use'][Number(code[5])-1]:null,
  init(r){
    index(r,maps[r.opt[0]].map((n,i)=>({n,kind:i%4})));
    Object.assign(r,{wave:0,p:{...cell(6,3),radius:12,hp:6,max:6,dash:0,iframes:0,recovery:0,gun:0,shot:0,
      rounds:10,aim:0,reloading:0,power:0,mag:0,agile:0,step:0},uid:1,cash:0,spent:0,cleared:0,
      kills:0,combo:0,best:0,chain:0,shot:0,dashes:0,reloads:0,purchases:0,pointer:null,manual:0,scar:0});
    nextWave(r);
  },
  step,draw,
  attract(r){
    r.wave=4;r.cash=212;r.t=460;r.clock=378;r.p.gun=2;r.p.aim=-.4;r.p.rounds=3;
    for(const [j,k] of [0,2,3,1,4].entries()){
      makeFoe(r,k,[4,14,76,24,88][j]);r.enemies.at(-1).delay=0;
    }
    shoot(r,-.4);for(const q of r.bullets){q.x+=q.dx*6;q.y+=q.dy*6;}
  }
};
function weapon(a){return guns[a.gun];}
function capacity(a){return weapon(a).rounds+(a.gun===2?2:5)*a.mag;}
function cycle(a){return Math.round(weapon(a).reload*(1-a.agile*.144));}
function nextWave(r){
  r.wave++;r.phase='combat';r.clock=0;r.cool=58;
  r.enemies=[];r.bullets=[];r.alarm=null;r.finger=null;r.pointer=null;
  const w=r.wave;
  const list=Array.from({length:5+2*w+r.opt[1]},(_,i)=>{
    if(w>=4&&i%7===3)return 3;
    if(w>=3&&i%5===0)return 2;
    if(w>=2&&i%3===2)return 1;
    return 0;
  });
  r.spawn=shuffle(r,list);
  if(w===6)r.spawn.splice(-5,0,4);
  r.total=r.spawn.length;
  const p=r.p;
  p.shot=p.dash=p.recovery=p.reloading=0;p.iframes=66;p.rounds=capacity(p);
  r.chain=r.combo=0;r.impact=0;cue(r,'door',.64,.68);
}
function makeFoe(r,k,n){
  const q=square(n),kind=kinds[k];
  const hp=Math.round(kind.hp*(1+.072*(r.wave-1)+r.opt[1]*.114));
  const e={...q,hp,max:hp,k,id:r.uid++,radius:kind.r,blink:0,wind:0,attack:0,rush:0,recover:0,
    push:0,dx:0,dy:0,face:angle(q,r.p),age:0,delay:k===4?77:49};
  r.enemies.push(e);
}
function spawn(r){
  if(!r.spawn.length||--r.cool>0)return;
  if(r.enemies.length>=12)return;
  const gates=doors.filter(n=>gap(square(n),r.p)>157&&!r.enemies.some(e=>gap(square(n),e)<50));
  if(!gates.length){r.cool=14;return;}
  const k=r.spawn.pop();makeFoe(r,k,gates[integer(r,0,gates.length-1)]);
  r.cool=(k===4?74:59)+integer(r,-8,7)-r.wave*4-r.opt[1]*6;
  if(k===4){cue(r,'growl',.83,.72,15);label(r,'THE MANAGER',480,208,yellow,62,35);}
}
function reload(r){
  const p=r.p;
  if(!p.reloading&&p.rounds<capacity(p)){
    p.reloading=cycle(p);cue(r,'drawer',.61,.94);
  }
}
function shoot(r,a){
  const p=r.p,g=weapon(p);p.rounds--;p.shot=g.delay;r.shot++;
  for(let i=0;i<g.burst;i++){
    const k=a+(i-(g.burst-1)/2)*.086+rand(r,-.019,.019),speed=g.burst>1?rand(r,9.5,12.7):14.87;
    r.bullets.push({x:p.x,y:p.y,dx:speed*Math.cos(k),dy:speed*Math.sin(k),t:g.burst>1?22:52,
      dmg:Math.round(g.impact*(1+p.power*.247)),pierce:p.power>=3&&p.gun!==2?1:0,skip:0});
  }
  cue(r,'shot',p.gun===1?.264:.559,[1.4,1.81,.74][p.gun],p.gun===2?10:0);
  if(!p.rounds)reload(r);
}
function player(r,u){
  const p=r.p;
  for(const k of ['recovery','iframes','shot'])if(p[k])p[k]--;
  if(p.reloading&&--p.reloading===0){p.rounds=capacity(p);r.reloads++;cue(r,'clank',.36,1.26,5);}
  if(pressed(u,'second'))reload(r);
  const hand=handPoint(u,r.pointer);r.pointer=hand.hold;
  let closest=520,target=null;
  for(const e of r.enemies)if(e.hp>0&&!e.delay){
    const d=gap(p,e);
    if(d<closest&&trace(r,p,e,1.8)>=.999){target=e;closest=d;}
  }
  const manual=hand.aim&&gap(p,hand.aim)>4;
  r.manual=manual?1:0;
  if(manual)p.aim=angle(p,hand.aim);
  else if(target)p.aim=angle(p,target);
  else if(u.x||u.y)p.aim=Math.atan2(u.y,u.x);
  if(pressed(u,'alt')&&!p.recovery){
    const a=Math.abs(u.x)+Math.abs(u.y)>.14?Math.atan2(u.y,u.x):p.aim;
    p.dash=10;p.dx=Math.cos(a);p.dy=Math.sin(a);
    p.iframes=Math.max(p.iframes,23);p.recovery=99-p.agile*12;r.dashes++;
    cue(r,'swish',.62,.8,6);
  }
  if(p.dash){
    p.dash--;if(p.dash%3===0)burst(r,p.x,p.y,ice,5,2.1,0,11);
    nudge(r,p,p.dx*10.35,p.dy*10.35);
  }else{
    const v=2.41+p.agile*.173;
    p.step+=Math.hypot(u.x,u.y)*.285;
    nudge(r,p,u.x*v,u.y*v);
    if(!p.shot&&!p.reloading&&(held(u,'main')||pressed(u,'main')||hand.aim)){
      if(p.rounds&&(manual||target||pressed(u,'main')))shoot(r,p.aim);
    }
  }
  if(!p.rounds&&!p.reloading)reload(r);
}
function hitPlayer(r,power){
  if(r.p.iframes>0)return;
  r.p.hp=Math.max(0,r.p.hp-power);r.impact=15;r.scar+=power;
  r.p.iframes=68;r.combo=0;cue(r,'slap',.744,.632,20);burst(r,r.p.x,r.p.y,pink,11,3);
}
function foes(r){
  const p=r.p;
  for(const e of r.enemies){
    if(e.delay){e.delay--;continue;}
    e.age++;
    const d=gap(e,p),boss=e.k===4,bulky=e.k===2,spit=e.k===3;
    if(e.blink)e.blink--;
    if(e.push){nudge(r,e,e.dx*e.push,e.dy*e.push);e.push=Math.max(0,e.push-.8);}
    if(e.recover){e.recover--;continue;}
    if(e.rush){
      nudge(r,e,e.ax*6.4,e.ay*6.4);
      if(gap(p,e)<35)hitPlayer(r,2);
      if(--e.rush===0){e.recover=48;burst(r,e.x,e.y,yellow,11,4);cue(r,'thud',.67,.77);}
      continue;
    }
    if(e.wind){
      if(--e.wind===0){
        if(e.attack===2){
          const ang=e.face;
          for(let i=boss?-2:0;i<=(boss?2:0);i++){
            const k=ang+i*.232;
            r.bullets.push({enemy:true,x:e.x,y:e.y,dx:3.6*Math.cos(k),dy:3.6*Math.sin(k),t:133,dmg:1});
          }
          cue(r,'water',.396,.74);e.recover=boss?59:82;
        }else if(e.attack===3){
          e.rush=36;e.ax=Math.cos(e.face);e.ay=Math.sin(e.face);
        }else{
          const reach=boss?73:bulky?54:41;
          if(d<reach&&trace(r,p,e)===1)hitPlayer(r,boss||bulky?2:1);
          e.recover=bulky?58:36;
          burst(r,e.x,e.y,kinds[e.k].color,7,3,0,13);
        }
      }
      continue;
    }
    e.face=angle(e,p);
    if(d<(boss?58:bulky?41:32)&&trace(r,e,p)===1){
      e.wind=bulky||boss?26:15;e.attack=1;cue(r,'growl',.31,.946);
    }else if((spit||boss)&&d<(boss?339:258)&&trace(r,e,p,3)===1){
      e.attack=boss&&integer(r,1,2)===1?3:2;e.wind=boss?51:39;
      cue(r,'nibble',.37,.77);
    }else seek(r,e,p,kinds[e.k].speed*(1+.055*(r.wave-1)+r.opt[1]*.18));
  }
  separate(r,r.enemies);
}
function bullets(r){
  r.bullets=r.bullets.filter(q=>{
    if(--q.t<0)return false;
    const tip={x:q.x+q.dx,y:q.y+q.dy};
    const wall=trace(r,q,tip,q.enemy?3:1);
    let t=wall,victim=null;
    if(q.enemy){
      const contact=strike(q,tip,r.p,r.p.radius+5);
      if(contact<=t){hitPlayer(r,q.dmg);return false;}
    }else{
      for(const e of r.enemies){
        if(e.delay||e.hp<=0||e.id===q.skip)continue;
        const contact=strike(q,tip,e,e.radius+3);
        if(contact<=t){victim=e;t=contact;}
      }
    }
    if(victim){
      victim.hp-=q.dmg;victim.blink=6;
      const dir=unit(q.dx,q.dy);
      victim.push=victim.k>=2?1.04:2.46;victim.dx=dir.x;victim.dy=dir.y;
      burst(r,q.x+q.dx*t,q.y+q.dy*t,yellow,5,2.1,0,12);
      if(!q.pierce)return false;
      q.pierce--;q.skip=victim.id;
    }
    if(wall<1){
      burst(r,q.x+q.dx*wall,q.y+q.dy*wall,q.enemy?mint:yellow,4,1.89,0,8);return false;
    }
    q.x=tip.x;q.y=tip.y;return true;
  });
  r.enemies=r.enemies.filter(e=>{
    if(e.hp>0)return true;
    const z=kinds[e.k];
    if(++r.combo>r.best)r.best=r.combo;r.kills++;r.chain=139;
    r.cash+=z.value;
    add(r,5*z.value+Math.min(r.combo-1,9)*13);
    burst(r,e.x,e.y,z.color,e.k===4?23:9,4);cue(r,'hit',.398,1.395);
    label(r,'$'+z.value,e.x,e.y-12,yellow,31,20);
    return false;
  });
}
export function stock(r){
  const p=r.p;
  return [
    {name:'Dressing',tip:'+3 health',cost:46,full:p.hp>=p.max,apply(){p.hp=Math.min(p.hp+3,p.max);}},
    {name:'Power '+(p.power+1),tip:p.power===2?'Pierce + damage':'+25% base damage',cost:86+p.power*54,full:p.power>=3,apply(){p.power++;}},
    {name:'Slide '+(p.agile+1),tip:'Reload & dash faster',cost:76+p.agile*39,full:p.agile>=3,apply(){p.agile++;}},
    {name:'Auto',tip:'Rapid single shots',cost:114,full:p.gun===1,apply(){p.gun=1;}},
    {name:'Coach',tip:'Six shots in a fan',cost:149,full:p.gun===2,apply(){p.gun=2;}},
    {name:'Pouches '+(p.mag+1),tip:'Larger magazine',cost:87+p.mag*32,full:p.mag>=3,apply(){p.mag++;}}
  ];
}
const inside=(x,y)=>{
  if(x>=294&&x<=666&&y>=416&&y<=510)return 6;
  const i=Math.floor((x-83)/269),j=Math.floor((y-159)/123);
  return i>=0&&i<3&&j>=0&&j<2&&x-(83+i*269)<256&&y-(159+j*123)<111?j*3+i:-1;
};
function shop(r,u){
  if(++r.clock<15)return;
  const k=choose(r,u,inside),n=k<0?['main','second','alt','extra','tool','toggle','use'].findIndex(key=>pressed(u,key)):k;
  if(n===6)return nextWave(r);
  if(n<0)return;
  const item=stock(r)[n];
  if(item.full||item.cost>r.cash){
    label(r,item.full?'Already full':'Short $'+(item.cost-r.cash),480,134,pink,36,23);cue(r,'drawer',.574);return;
  }
  r.cash-=item.cost;r.spent+=item.cost;item.apply();r.purchases++;
  r.p.rounds=capacity(r.p);cue(r,'coin',.622,1.32,9);
  burst(r,209+n%3*269,200+Math.floor(n/3)*123,mint,11,4);
}
function finish(r,won){
  if(won)add(r,r.cash+r.p.hp*145);
  end(r,won,won?'Checked out':'Room overrun',r.cleared+' of 6 waves  ·  '+r.kills+' down  ·  Best chain '+r.best,
    Math.floor(r.kills/4)+3*r.cleared+(won?18+r.opt[1]*11:0));
}
// Later waves bring down loose neon letters. The marked spot is locked
// before the drop. Drawing a crowd underneath is an alternative to shooting.
function falling(r){
  const boss=r.enemies.find(e=>e.k===4&&!e.delay);
  if(r.wave<3)return;
  if(!r.alarm){
    const period=boss?245:462-r.opt[1]*109;
    if(r.clock>=177&&r.clock%period===151){
      r.alarm={x:r.p.x,y:r.p.y,t:76};cue(r,'siren',.327,1.29);
    }
    return;
  }
  const obj=r.alarm;
  if(--obj.t===0){
    cue(r,'glass',.668,.59,13);burst(r,obj.x,obj.y,pink,18,6,.114,31);
    if(gap(r.p,obj)<56)hitPlayer(r,1);
    for(const e of r.enemies)if(!e.delay&&gap(obj,e)<61)e.hp-=95;
    r.alarm=null;
  }
}
function step(r,u){
  if(r.phase==='shop'){shop(r,u);return;}
  r.clock++;if(r.impact)r.impact--;
  if(r.chain&&--r.chain===0)r.combo=0;
  spawn(r);player(r,u);foes(r);falling(r);bullets(r);
  if(r.p.hp<=0)finish(r,false);
  else if(!r.spawn.length&&!r.enemies.length){
    r.cleared=r.wave;add(r,220+40*r.wave);r.cash+=27;
    if(r.wave===6)finish(r,true);
    else{r.clock=0;r.phase='shop';r.pointer=null;r.bullets=[];r.pop=[];cue(r,'coin',.642,1.16,8);}
  }
}

function neon(c,txt1,x,col){
  rect(c,x-29,122,58,238,ink,24,col,4);
  shine(c,x,221,149,col,.119);
  for(let i=0;i<txt1.length;i++)txt(c,txt1[i],x,156+i*42,32,col);
}
function ground(c,r){
  const court=r.opt[0]===0;
  rect(c,0,0,960,540,grad(c,'#091934','#25203a'));
  neon(c,court?'MOTEL':'NIGHT',51,pink);neon(c,court?'COURT':'MOTEL',909,ice);
  rect(c,L-21,T-7,RIGHT-L+42,BOTTOM-T+35,'#443358',7,ink,4);
  rect(c,L-14,T-17,RIGHT-L+28,BOTTOM-T+34,court?'#b65165':'#248488',5,ink,4);
  for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
    const x=L+i*S,y=T+j*S;
    rect(c,x,y,S+1,S+1,(i+j)%2?(court?'#3c4152':'#2b5962'):(court?'#414658':'#2e5e67'));
    if((i+j*3)%7===0){
      line(c,x+8,y+11,x+14,y+9,'#22334c',2);line(c,x+15,y+10,x+21,y+16,'#22334c',2);
    }
  }
  if(court){
    rect(c,L+14,T+19,RIGHT-L-28,BOTTOM-T-38,null,22,'#fea48744',3);
    line(c,480,T+19,480,BOTTOM-19,'#fea48744',3);
    disc(c,480,302,61,null,'#fea48744',3);
    txt(c,'07',480,298,55,'#fea48733');
  }else{
    for(let i=0;i<10;i++)rect(c,L+44+i*63,296,26,9,'#c4c68f4a',3);
    for(let j=0;j<2;j++)for(let i=0;i<6;i++){
      const x=L+59+i*114,y=T+(j?270:0);
      rect(c,x,y,6,99,'#d7f5f329',1);
    }
  }
  for(const n of doors){
    const {x,y}=square(n);
    const side=x<L+S||x>RIGHT-S;
    const active=r.enemies.some(a=>a.delay&&a.x===x&&a.y===y);
    c.save();c.translate(x,y);
    c.rotate(side?(x<480?-Math.PI/2:Math.PI/2):(y<300?0:Math.PI));
    rect(c,-25,-43,50,27,'#13172d',3,ink,3);
    rect(c,-22,-39,44,16,active?'#712743':'#554363',2);
    rect(c,-23,-42,46,4,active?pink:mint,1);
    for(let i=-2;i<=2;i++)line(c,i*8-4,-19,i*8,-14,active?pink:yellow,3);
    c.restore();
  }
  for(const {x,y,kind} of r.field.walls){
    rect(c,x-23,y-8,46,39,'#17273f7d',5);
    rect(c,x-22,y-19,44,42,'#25243c',4,ink,3);
    if(kind===1){
      rect(c,x-22,y-27,44,42,'#e09c71',5,ink,3);
      rect(c,x-17,y-21,34,32,'#8d4e51',2);
      line(c,x-15,y-20,x+15,y+8,'#eaad74',5);line(c,x-15,y+9,x+15,y-20,'#eaad74',5);
    }else if(kind===2){
      rect(c,x-22,y-30,44,45,'#8590a6',5,ink,3);
      disc(c,x,y-8,16,'#34465f',ink,2);
      for(let i=0;i<4;i++){
        const k=i*Math.PI/2+r.t*.041;
        line(c,x,y-8,x+12*Math.cos(k),y-8+12*Math.sin(k),'#637f92',5);
      }
      disc(c,x,y-8,5,ink);
    }else{
      rect(c,x-22,y-29,44,44,kind?'#365275':'#31727a',4,ink,3);
      rect(c,x-18,y-26,36,35,'#20374c',5);
      for(let j=0;j<5;j++)ellipse(c,x+Math.sin(j*1.22)*10,y-9+Math.cos(j*1.22)*10,7,13,
        j%2?'#46a491':'#339078',null,1,1-j*1.22);
      disc(c,x,y-9,6,kind?pink:yellow);
    }
  }
}
function danger(c,r){
  if(r.alarm){
    const {x,y,t}=r.alarm;
    disc(c,x,y,56,'#ff436740',pink,3);arc(c,x,y,56,-1.57,TAU*(1-t/76)-1.57,paper,5);
    big(c,'!',x,y,37,pink);
    if(t<24)big(c,'M',x,y-t*8,52,pink);
  }
  for(const e of r.enemies){
    if(e.delay){
      disc(c,e.x,e.y,21,'#2a1a33');
      arc(c,e.x,e.y,20,-1.57,TAU*(1-e.delay/77)-1.57,pink,5);
      txt(c,'!',e.x,e.y,26,yellow);
    }else if(e.wind){
      if(e.attack===1){
        const d=e.k===4?73:e.k===2?54:41;
        disc(c,e.x,e.y,d,'#fe5c8737',pink,2);
      }else{
        const d=e.attack===3?220:240;
        c.save();c.translate(e.x,e.y);c.rotate(e.face);
        rect(c,0,-(e.attack===3?20:3),d,e.attack===3?40:6,pink+'50',4);
        line(c,0,0,d,0,pink,3);
        if(e.attack===2&&e.k===4)for(const s of [-1,1])line(c,0,0,d*.9,s*d*.45,pink,2);
        c.restore();
      }
    }
  }
}
function body(c,x,y,face,walk,col,shirt,z,hero,k,ready,punch){
  const sign=Math.cos(face)>=0?1:-1;
  c.save();c.translate(x,y);c.scale(z,z);
  ellipse(c,0,8,18,8,'#070c2177');
  const inc=Math.sin(walk);
  for(const i of [-1,1]){
    const d=inc*i*4;
    rect(c,i*7-5,3+d,11,12,ink,4);
    rect(c,i*7-6,8+d,13,7,'#121a2c',3);
  }
  rect(c,-14,-12,28,21,shirt,7,ink,3);
  if(hero)rect(c,-11,-6,22,8,ice,2);
  else if(k===4){path(c,[-5,-6,0,7,6,-6],pink);line(c,-12,-3,11,-3,ink,2);}
  for(const i of [-1,1]){
    if(!hero){
      const arm=sign*(punch?27:16),base=i*8;
      line(c,base,-4,base+arm,-3+i*5,ink,11);
      line(c,base,-4,base+arm,-3+i*5,shirt,7);
      disc(c,base+arm,-3+i*5,6,col,ink,2);
    }
  }
  c.save();c.scale(sign,1);c.translate(0,-18+Math.abs(inc)*2);
  rect(c,-14,-14,29,29,col,9,ink,3);
  if(hero){
    path(c,[-16,-2,-14,-13,-5,-19,9,-16,16,-4,3,-4,-7,2,-6,-3],'#793b31',ink,2);
    rect(c,-17,-11,38,7,yellow,3,ink,2);
  }else if(k===2||k===4){
    rect(c,-15,-19,30,11,k===4?yellow:grape,4,ink,2);
    rect(c,-15,-12,34,5,ink,3);
  }else if(k===1)path(c,[-14,-4,-20,-17,-7,-13,-10,-23,8,-13,16,-8],pink,ink,2);
  if(k===3)disc(c,5,8,6,mint,ink,2);
  for(let i=0;i<2;i++)disc(c,-1+i*10,0,hero?3.23:4,hero?ink:pink,ink,1.9);
  if(k!==3)line(c,3,8,10,8,ink,3);
  c.restore();
  if(hero){
    c.rotate(face);
    rect(c,6,-5,29,10,ink,3);
    rect(c,12,-6,23,7,paper,3,ink,1.8);
    disc(c,16,5,6,'#fac098',ink,2);
    if(ready)star(c,39,-2,14,yellow);
  }
  c.restore();
}
function overlay(c,r){
  const p=r.p;
  if(r.impact>0)rect(c,7,63,946,472,null,13,pink+'b5',11);
  rect(c,108,61,744,32,'#14182eef',9);
  for(let i=0;i<p.max;i++)rect(c,124+i*24,69,19,16,i<p.hp?pink:'#654157',4);
  txt(c,weapon(p).name,374,79,22,paper);
  txt(c,p.reloading?'Reloading':p.rounds+' / '+capacity(p),520,79,22,p.reloading?yellow:ice);
  bar(c,608,69,93,16,p.reloading?1-p.reloading/cycle(p):p.rounds/capacity(p),p.reloading?yellow:ice,'#344567');
  txt(c,'$'+r.cash,821,79,23,yellow,'right');
  rect(c,152,506,655,34,'#091932',9);
  txt(c,'DASH',216,524,20,ice);
  bar(c,262,516,145,16,1-p.recovery/(99-p.agile*12),p.recovery?grape:ice,'#3c4154');
  if(r.combo>=2)txt(c,'×'+r.combo,470,524,21,yellow);
  const boss=r.enemies.find(e=>e.k===4);
  if(boss){
    txt(c,'BOSS',558,524,19,pink);bar(c,601,516,165,16,boss.hp/boss.max,pink,'#4d2b45');
  }else{
    txt(c,r.kills+' down',710,524,21,mint);
  }
  top(c,little,r,'WAVE  '+r.wave+' / 6',(r.spawn.length+r.enemies.length)+' LEFT');
}
function kiosk(c,r){
  rect(c,0,0,960,540,'#091326e8');
  top(c,little,r,'WAVE '+r.wave+' CLEAR','SHOP');
  const p=r.p;
  txt(c,'MOTEL SUPPLIES',83,92,27,mint,'left');
  txt(c,p.hp+'/'+p.max+' HP   ·   '+weapon(p).name,83,128,23,paper,'left');
  txt(c,'$'+r.cash,874,111,41,yellow,'right');
  for(const [i,s] of stock(r).entries()){
    const x=83+(i%3)*269,y=159+123*Math.floor(i/3),able=!s.full&&s.cost<=r.cash;
    rect(c,x,y,256,111,r.finger?.k===i?'#3a656e':able?'#204753':'#242d46',16,able?mint:'#505369',2.8);
    txt(c,s.name,x+19,y+30,25,able?mint:paper,'left',944,171);
    txt(c,s.tip,x+19,y+62,21,paper,'left',850,223);
    txt(c,s.full?'Full':'$'+s.cost,x+19,y+89,21,able?yellow:'#b3bed1','left');
    txt(c,i+1,x+234,y+24,16,'#b4c6d599','right');
  }
  rect(c,294,416,372,94,r.finger?.k===6?ice:mint,19);
  txt(c,'Wave '+(r.wave+1)+'   →',480,464,33,ink);
}
function draw(c,r){
  ground(c,r);danger(c,r);
  const p=r.p;
  const ray={x:p.x+542*Math.cos(p.aim),y:p.y+542*Math.sin(p.aim)};
  const edge=trace(r,p,ray);
  line(c,p.x,p.y,p.x+(ray.x-p.x)*edge,p.y+(ray.y-p.y)*edge,r.manual?yellow+'92':ice+'42',2);
  if(r.pointer)focus(c,r.pointer.x,r.pointer.y,21,yellow);
  for(const e of r.enemies)if(!e.delay){
    const z=kinds[e.k],s=e.radius/15;
    body(c,e.x,e.y,e.face,e.age*z.speed*.216,e.blink?paper:z.color,e.wind?pink:['#4c7c68','#aa4652','#655396','#577843','#415574'][e.k],s,false,e.k,false,e.wind>0);
    if(e.hp<e.max&&e.k!==4)bar(c,e.x-17,e.y-34*s,34,7,e.hp/e.max,pink);
  }
  if(p.iframes||p.dash)disc(c,p.x,p.y-6,28,ice+'15',p.dash?ice:paper,2);
  if(p.iframes&&Math.floor(p.iframes/6)%2)c.globalAlpha=.68;
  body(c,p.x,p.y,p.aim,p.step,'#ffbd92','#296aab',1.067,true,-1,p.shot>weapon(p).delay-4);
  c.globalAlpha=1;
  if(r.clock<157)path(c,[p.x,p.y-45,p.x-9,p.y-56,p.x+9,p.y-56],mint,ink,2);
  if(p.reloading)arc(c,p.x,p.y-6,32,-1.57,-1.57+TAU*(1-p.reloading/cycle(p)),yellow,5,true);
  for(const q of r.bullets){
    if(q.enemy)disc(c,q.x,q.y,7,mint,pink,3);
    else line(c,q.x,q.y,q.x-q.dx*.981,q.y-q.dy*.981,yellow,4);
  }
  overlay(c,r);
  if(r.phase==='shop')kiosk(c,r);
  else if(r.clock<64)big(c,r.wave===6?'LAST WAVE':'WAVE '+r.wave,480,224,42,mint);
}
