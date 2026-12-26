import {clamp,wrap} from '../math.js';
import {TAU,add,burst,cue,difficulty,end,held,integer,label,pressed,shuffle} from './core.js';
import {handPoint,choose,cell,index,nudge,separate,gap,angle,trace,strike,seek,away,L,RIGHT,T,BOTTOM,S,COLS,ROWS} from './arena.js';
import {arc,bar,big,disc,ellipse,grad,line,path,rect,shine,star,tag,top,txt,ink,paper,mint,ice,pink,yellow,grape} from './art.js';

const palette=[
  ['#172d3d','#244654','#325362','#395d6b',ice],
  ['#2b1e40','#4a325e','#604269','#533663','#fe9cea'],
  ['#133532','#255149','#336053','#385d53',mint],
  ['#361d2b','#573145','#693d4e','#613647','#ff9a64']
];
const floors=['Sump','Reliquary','Orchard','Kiln'];
const relics=['Sunburst','Rime','Wildfire'];
const blessings=[
  {name:'Honed',text:'+7 blade power',col:yellow,upgrade(a){a.power+=7;}},
  {name:'Orchard',text:'+2 hearts, full heal',col:pink,upgrade(a){a.max+=2;a.hp=a.max;}},
  {name:'Comet',text:'Burn on rolls',col:ice,upgrade(a){a.comet++;}},
  {name:'Bell',text:'Faster relic charge',col:grape,upgrade(a){a.resonance++;}},
  {name:'Long arm',text:'+23 slash reach',col:mint,upgrade(a){a.length+=23;}},
  {name:'Amber',text:'Heal per 5 kills',col:'#ffa052',upgrade(a){a.sap++;}}
];
const den=['Crossing','Chapel','Tomb','Sanctum'];
const bossName=['The Guard','Candle Choir','Old Root','Wick Monarch'];
// Walls use the same fifteen by eight grid as the motel, with a reserved
// centre aisle for the key, doorways and descending stair.
const slabs=[
  [18,19,25,26,34,40,79,85,93,94,100,101],
  [31,32,33,35,39,41,42,43,77,78,86,87],
  [17,27,34,35,39,40,76,78,81,83,86,88],
  [16,19,25,28,33,41,78,86,95,99],
  [32,35,39,42,63,71,93,101],
  [17,18,21,23,26,27,48,56,78,86,96,98],
  [31,33,36,38,41,43,77,79,85,87,94,100],
  [19,25,46,49,55,58,79,85,92,96,98,102]
];
const bossSlabs=[[33,41,78,86],[19,25,91,103],[32,42,93,101],[31,43,76,88]];
const templates=[
  {hp:34,speed:1.279,radius:12,col:'#e99cb0'},
  {hp:29,speed:.803,radius:12,col:'#ad8cff'},
  {hp:69,speed:.766,radius:17,col:'#f7af61'},
  {hp:167,speed:1.071,radius:20,col:'#ff754c'}
];
export const lantern={
  id:'deep',number:8,name:'Lantern Deep',colors:['#ffcc63','#85efee','#423161'],control:'stickAim',
  options:[{label:'Relic',values:relics},difficulty('Dusk','Midnight')],
  tips:['Hold Slash to chain. Roll through red warnings. Use a full relic for a blast, a freeze or orbiting fire.',
    'Walk to the gold key door, return with the key, then go north. The green side room offers treasure.'],
  blurb:'Carry a flame down four floors',
  direct:r=>r.phase==='reward',
  aimFrom:r=>r.phase==='roam'?r.p:null,
  keys:r=>r.phase==='reward'?[]:[['main','Slash','sword'],['alt','Roll','rotate'],['second','Relic','flask']],
  keyMap:code=>({Digit1:'main',Digit2:'second',Digit3:'alt'})[code],
  init(r){
    r.p={...cell(7,6),radius:12,hp:8,max:8,power:24,length:80,step:0,sap:0,resonance:0,comet:0,
      heading:-Math.PI/2,dir:-Math.PI/2,roll:0,ready:0,charge:72,inv:0,attack:0,combo:0,chain:0,index:0};
    Object.assign(r,{floor:0,kills:0,keys:0,rolls:0,casts:0,solved:0,tombs:0,boons:[],swing:0,unique:1,clean:0});
    descent(r);
  },
  step,draw,
  attract(r){
    r.t=457;r.clock=185;r.p.charge=100;r.p.attack=8;r.p.heading=-.9;r.p.combo=1;r.p.dir=-.86;
    Object.assign(r.p,cell(7,4));r.fire=110;
    for(const [i,e] of r.foes.entries())Object.assign(e,cell([9,5,3][i]||12,[3,1,6][i]||3));
  }
};
function descent(r){
  r.floor++;r.key=false;r.fire=r.frost=0;r.side=integer(r,0,1)?1:-1;r.seen=[false,false,false,false];
  r.layouts=shuffle(r,[0,1,2,3,4,5,6,7]).slice(0,3);
  enter(r,0,0,1);cue(r,'portal',.47,.72);
}
export function exits(r){
  if(r.foes.length||r.chest)return [];
  const list=[];
  function door(dx,dy,dest,color,text,locked=false){
    list.push({...cell(dx<0?0:dx>0?14:7,dy<0?0:dy>0?7:4),dx,dy,dest,color,text,locked});
  }
  if(r.room===0){
    door(r.side,0,1,r.key?paper:yellow,r.key?'Chapel':'Key');
    door(-r.side,0,2,r.seen[2]?paper:mint,r.seen[2]?'Tomb':'Hoard');
    door(0,-1,3,r.key?yellow:pink,r.key?'Sanctum':'Sealed',!r.key);
  }else if(r.room===3)door(0,-1,4,yellow,r.floor===4?'Home':'Deeper');
  else door(r.room===1?-r.side:r.side,0,0,ice,'Return');
  return list;
}
function enter(r,room,dx,dy){
  r.room=room;r.phase='roam';r.clock=0;r.chest=null;r.pointer=null;
  r.foes=[];r.bolts=[];r.finger=null;r.sun=r.hurt=0;r.pristine=true;
  const p=r.p;
  Object.assign(p,cell(dx<0?13:dx>0?1:7,dy?6:4),
    {inv:52,attack:0,roll:0,ready:0,chain:0,combo:0,dir:dx<0?Math.PI:dx>0?0:-Math.PI/2});
  const layout=room===3?bossSlabs[r.floor-1]:slabs[r.layouts[room]];
  index(r,layout.map((n,i)=>({n,kind:i%3})));
  if(r.seen[room])return;
  const w=r.floor,h=r.opt[1];
  const slots=[];
  for(let j=1;j<7;j++)for(let i=1;i<14;i++){
    const o=cell(i,j);
    if(!r.field.solid[i+j*COLS]&&gap(o,p)>197&&gap(o,cell(7,3))>69)slots.push(o);
  }
  shuffle(r,slots);
  let types;
  if(room===3)types=w===1?[3]:w===2?[3,0]:w===3?[3,1]:[3,1,0];
  else if(room===2)types=w>2?[1,1,0,2]:[1,2];
  else types=Array.from({length:2+(room===1?1:0)+Math.floor(w/2)},(_,i)=>
    i===0&&w>=2?2:i===1&&room===1||i===2&&w>1?1:0);
  if(h)types.push(room===3?0:integer(r,0,1));
  for(const [i,k] of types.entries()){
    const kind=templates[k],boss=k===3;
    const hp=Math.floor((kind.hp+(w-1)*(boss?76:7))*(h?1.114:1));
    const o=boss?cell(7,1):slots[i];
    r.foes.push({...o,k,hp,max:hp,id:r.unique++,radius:kind.radius,stun:0,blink:0,age:0,face:angle(o,p),
      wind:0,recover:25,dash:0,act:0,swing:0,roll:0,wait:0,heat:0,beat:0});
  }
}
function touchDoor(r){
  if(r.clock<28)return;
  for(const g of exits(r)){
    if(g.locked||gap(g,r.p)>41)continue;
    if(g.dx&&Math.abs(r.p.x-g.x-g.dx*12)>22)continue;
    if(g.dy&&r.p.y>g.y+8)continue;
    if(g.dest===4){
      r.solved=r.floor;add(r,570);cue(r,'coin',.69,1.28,16);
      if(r.floor===4)finish(r,true);
      else{
        r.options=shuffle(r,blessings.map((_,i)=>i).filter(q=>!r.boons.includes(q))).slice(0,3);
        r.finger=null;r.phase='reward';r.clock=0;r.pointer=null;r.pop=[];r.effects=[];
      }
    }else{
      cue(r,'door',.71,.733);enter(r,g.dest,g.dx,g.dy);
    }
    return;
  }
}
function loot(r){
  const p=r.p;
  if(!r.seen[r.room]){
    r.seen[r.room]=true;r.bolts=[];
    if(r.pristine){r.clean++;add(r,106);}
    add(r,103);
    if(r.room===1||r.room===2){
      r.chest={...cell(7,3),t:0,key:r.room===1};
      cue(r,'glass',.686,1.121);
      label(r,r.room===1?'Seal key':'Hidden cache',480,205,r.room===1?yellow:mint,53,28);
    }else cue(r,'rim',.46,1.3);
  }
  if(r.chest){
    r.chest.t++;
    if(gap(p,r.chest)<43&&r.chest.t>12){
      if(r.chest.key){r.key=true;r.keys++;add(r,230);label(r,'Key taken',p.x,p.y-33);}
      else{
        r.tombs++;p.hp=Math.min(p.max,p.hp+3);p.charge=100;add(r,442);
        label(r,'+3 hearts  ·  Full relic',p.x,p.y-31,mint,43,23);
      }
      r.chest=null;cue(r,'coin',.8,1.02,10);burst(r,p.x,p.y,yellow,18,5);
    }
  }else touchDoor(r);
}
function hurt(r,n){
  const p=r.p;
  if(p.inv||p.hp<=0)return;
  p.hp=Math.max(0,p.hp-n);p.inv=63;r.hurt=14;r.pristine=false;
  cue(r,'thud',.73,1.205,18);burst(r,p.x,p.y,pink,12,4);
}
function damage(r,e,n,stun,charge=0){
  if(!e.hp)return;
  e.hp=Math.max(0,e.hp-n);e.blink=6;
  if(e.k!==3&&stun&&!(e.wind&&e.k===2)){
    e.stun=Math.max(e.stun,stun);e.wind=e.dash=0;
  }
  r.p.charge=clamp(r.p.charge+charge*(1+r.p.resonance*.44),0,100);
  burst(r,e.x,e.y,yellow,6,3.94,0,14);
}
function invoke(r){
  const p=r.p;
  if(p.charge<100){label(r,'Relic '+Math.floor(p.charge)+'%',p.x,p.y-26,ice,27,19);return;}
  r.casts++;p.charge=0;cue(r,'portal',.81,1.23,12);
  p.inv=Math.max(p.inv,31);
  if(r.opt[0]===0){
    r.sun=27;r.origin={x:p.x,y:p.y};
    for(const e of r.foes)if(gap(e,p)<205)damage(r,e,88,27);
    r.bolts=r.bolts.filter(q=>gap(q,p)>225);
  }else if(r.opt[0]===1){
    r.frost=211;r.bolts=[];
    for(const e of r.foes)damage(r,e,23,9);
  }else r.fire=316;
}
function blade(r,u){
  const p=r.p;
  for(const k of ['ready','inv','chain'])if(p[k]>0)p[k]--;
  const input=handPoint(u,r.pointer);r.pointer=input.hold;
  const moving=Math.abs(u.x)+Math.abs(u.y)>.167;
  const dir=moving?Math.atan2(u.y,u.x):p.dir;
  if(r.sun)r.sun--;if(r.fire)r.fire--;if(r.frost)r.frost--;
  if(pressed(u,'second'))invoke(r);
  if(pressed(u,'alt')&&!p.ready){
    p.ready=62;p.roll=14;p.rollDir=dir;p.inv=Math.max(p.inv,23);
    p.attack=0;r.rolls++;p.index++;cue(r,'swish',.61,.71,6);
  }
  if(p.roll){
    p.roll--;
    nudge(r,p,Math.cos(p.rollDir)*7.42,Math.sin(p.rollDir)*7.42);
    if(p.roll%3===0)burst(r,p.x,p.y,p.comet?pink:ice,5,2.27,0,10);
    if(p.comet)for(const e of r.foes)if(e.roll!==p.index&&gap(p,e)<49){
      e.roll=p.index;damage(r,e,27,8,6);
    }
  }else{
    const speed=p.attack>7?1.61:2.85;
    p.step+=Math.hypot(u.x,u.y)*.25;
    nudge(r,p,u.x*speed,u.y*speed);
    if(p.attack>0)p.attack--;
    const manual=input.aim&&gap(p,input.aim)>7;
    let face=manual?angle(p,input.aim):dir;
    if(!manual){
      let nearest=p.length+42;
      for(const e of r.foes){
        const d=gap(e,p);
        if(d<nearest&&trace(r,p,e,1)>.987){face=angle(p,e);nearest=d;}
      }
    }
    if(!p.attack){
      p.dir=face;
      if(held(u,'main')||pressed(u,'main')||input.aim){
        p.combo=p.chain?p.combo%3+1:1;p.attack=p.combo===3?29:20;p.chain=46;
        p.heading=face;r.swing++;
        cue(r,'slice',.581,p.combo===3?.7:1.02+.12*p.combo);
      }
    }
    const elapsed=(p.combo===3?29:20)-p.attack;
    if(p.attack&&elapsed>=4&&elapsed<=11){
      for(const e of r.foes){
        if(e.swing===r.swing||gap(p,e)>p.length+e.radius||trace(r,p,e)<.999)continue;
        if(p.combo!==3&&Math.abs(wrap(angle(p,e)-p.heading))>1.246)continue;
        e.swing=r.swing;
        damage(r,e,Math.round(p.power*(p.combo===3?1.52:1)),p.combo===3?17:7,13);
        if(e.k!==3){
          const d=angle(p,e),push=p.combo===3?14:6;
          nudge(r,e,Math.cos(d)*push,Math.sin(d)*push);
        }
        cue(r,'hit',.521,p.combo===3?.814:1.323,6);
      }
    }
  }
  if(r.fire){
    for(let i=0;i<3;i++){
      const a=away(p,r.fire*.125+TAU*i/3,67);
      for(const e of r.foes)if(e.heat<=0&&gap(a,e)<e.radius+19&&trace(r,p,e)>.99){
        e.heat=16;damage(r,e,21,3);
      }
    }
  }
}
function moveMobs(r){
  const p=r.p;
  for(const e of r.foes){
    if(e.hp<=0)continue;
    e.age++;if(e.blink)e.blink--;if(e.heat)e.heat--;
    if(r.frost&&r.t%4)continue;
    if(e.stun){e.stun--;continue;}
    if(e.recover){e.recover--;continue;}
    const boss=e.k===3,d=gap(p,e);
    if(e.dash){
      nudge(r,e,Math.cos(e.face)*6.374,Math.sin(e.face)*6.374);
      if(gap(p,e)<e.radius+17)hurt(r,boss?2:1);
      if(--e.dash===0)e.recover=31;
    }else if(e.wind){
      if(--e.wind)continue;
      if(e.act===1){
        const extent=boss?113:86;
        if(d<=extent&&trace(r,e,p)===1)hurt(r,2);
        burst(r,e.x,e.y,pink,20,7,0,19);cue(r,'thud',.719,.653);e.recover=boss?31:68;
      }else if(e.act===2){
        const count=boss?12:r.floor>2?3:1;
        for(let i=0;i<count;i++){
          const a=e.face+(boss?i*TAU/count:(i-(count-1)*.5)*.286);
          r.bolts.push({x:e.x,y:e.y,dx:3.38*Math.cos(a),dy:3.38*Math.sin(a),life:126});
        }
        e.recover=boss?16:60;cue(r,'spark',.57,.77);
      }else{
        e.dash=boss?33:19;cue(r,'swish',.47,.76);
      }
    }else{
      e.face=angle(e,p);
      const sight=trace(r,e,p)>.999;
      if(boss&&d<283&&sight){
        e.act=d<91&&e.beat%3!==1?1:e.beat%2?2:3;e.beat++;
      }else if(e.k===0&&d<105&&sight)e.act=3;
      else if(e.k===1&&d<237&&sight)e.act=2;
      else if(e.k===2&&d<67&&sight)e.act=1;
      else{
        const s=templates[e.k].speed*(1+.042*(r.floor-1)+r.opt[1]*.139);
        seek(r,e,p,s);continue;
      }
      e.wind=e.k===0?20:e.k===1?38:boss?(e.hp<e.max*.46?26:37):33;
      e.wait=e.wind;cue(r,boss?'charge':'growl',boss?.45:.261,1.127);
    }
  }
  separate(r,r.foes);
  for(const e of r.foes)if(e.hp&&!p.roll&&gap(p,e)<e.radius+8){
    const a=angle(p,e);nudge(r,p,-Math.cos(a)*1.26,-Math.sin(a)*1.26);
  }
  r.bolts=r.bolts.filter(q=>{
    if(--q.life<0)return false;
    if(r.frost&&r.t%4)return true;
    const dst={x:q.x+q.dx,y:q.y+q.dy},wall=trace(r,q,dst,3);
    if(strike(q,dst,p,18)<=wall){hurt(r,1);return false;}
    if(wall<1)return false;
    q.x=dst.x;q.y=dst.y;return true;
  });
  r.foes=r.foes.filter(e=>{
    if(e.hp>0)return true;
    r.kills++;
    if(r.p.sap&&r.kills%5===0)p.hp=Math.min(p.max,p.hp+1);
    add(r,e.k===3?612:70+23*e.k);
    burst(r,e.x,e.y,templates[e.k].col,11,3.68,.057);cue(r,'spark',.543,.79);
    return false;
  });
}
function finish(r,won){
  if(won)add(r,727+r.p.hp*129);
  end(r,won,won?'Flame returned':'The last ember',r.solved+' of 4 floors  ·  '+r.kills+' slain  ·  '+r.tombs+' caches  ·  '+r.casts+' relic uses',
    r.solved*7+r.tombs*4+Math.floor(r.kills/3)+(won?17+10*r.opt[1]:0));
}
function choice(x,y){
  if(y<166||y>457||x<79||x>881)return -1;
  const i=Math.floor((x-79)/272);
  return x-79-i*272<256?i:-1;
}
function step(r,u){
  r.clock++;
  if(r.phase==='reward'){
    if(r.clock<18)return;
    const hit=choose(r,u,choice),n=hit>=0?hit:['main','second','alt'].findIndex(k=>pressed(u,k));
    if(n>=0&&n<3){
      const i=r.options[n];r.boons.push(i);blessings[i].upgrade(r.p);
      r.p.hp=Math.min(r.p.max,r.p.hp+2);r.p.charge=Math.max(42,r.p.charge);
      descent(r);
    }
    return;
  }
  if(r.hurt)r.hurt--;
  blade(r,u);moveMobs(r);
  if(!r.p.hp)finish(r,false);
  else if(!r.foes.length)loot(r);
}

function glyph(c,x,y,kind,color,s=1){
  c.save();c.translate(x,y);c.scale(s,s);
  if(kind===0){
    line(c,-13,13,7,-7,color,5);line(c,-13,2,-2,13,color,5);
    path(c,[-6,-2,7,-15,17,-17,15,-7,3,5],color);
  }else if(kind===1){
    disc(c,-8,-5,10,color);disc(c,8,-5,10,color);
    path(c,[-18,-3,18,-3,0,18],color);
  }else if(kind===2){
    star(c,6,-4,16,color,4,.47);line(c,-16,17,-1,0,color,6);line(c,-15,2,-8,-5,color,4);
  }else if(kind===3){
    path(c,[-16,8,-9,0,-9,-7,-5,-13,5,-13,9,-7,9,0,16,8],color);disc(c,0,12,4,color);disc(c,0,-16,3,color);
  }else if(kind===4){
    arc(c,-2,1,15,-1.57,1.57,color,5,true);line(c,-17,1,9,1,color,5);
    path(c,[7,-7,18,1,7,8],color);
  }else{
    path(c,[-14,-7,0,-20,14,-7,14,7,0,20,-14,7],null,color,4);
    path(c,[0,-10,6,0,0,10,-6,0],color);
  }
  c.restore();
}
function flame(c,x,y,t,size,col){
  const lift=Math.sin(t*.073+x)*4.66;
  c.save();c.translate(x,y);c.scale(size,size);
  shine(c,0,0,74,col,.413);
  path(c,[-12,0,-13,-11,-5,-26,-2,-15,5+lift,-38,12,-18,16,-5,8,7,-5,7],col);
  path(c,[-6,0,-5,-9,1,-16+lift,9,-2,4,6],paper);
  c.restore();
}
function dungeon(c,r){
  const [dark,stone,a,b,light]=palette[r.floor-1];
  const t=r.t;
  rect(c,0,0,960,540,grad(c,dark,'#151227'));
  for(const side of [-1,1]){
    const x=480+side*425;
    for(let i=0;i<5;i++)path(c,[x-26,159+i*46,x,143+i*46,x+26,159+i*46,x,175+i*46],null,a,3);
    line(c,x,128,x,378,ink,6);
    line(c,x+3,129,x+3,376,b,2);
    rect(c,x-21,235,42,57,stone,6,ink,4);
    flame(c,x,239,t,1.18,light);
  }
  rect(c,L-20,T-16,RIGHT-L+40,BOTTOM-T+38,ink,14);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
    const dx=L+x*S,dy=T+y*S;
    rect(c,dx,dy,S+.3,S+.3,(x+y+Math.floor(x/3))%2?a:b);
    rect(c,dx,dy,S-2,S-2,stone,7);
    if((x*13+y*5+r.floor)%7===1)path(c,[dx+3,dy+4,dx+19,dy+20,dx+16,dy+26,dx+31,dy+42],null,dark,2);
    if((x*13+y*21)%15===2)disc(c,dx+21,dy+26,3.74,a);
  }
  for(let i=0;i<15;i++)for(const y of [T-8,BOTTOM+6]){
    rect(c,L+i*S,y-7,S-1,14,b,3,dark,2);
    line(c,L+i*S+4,y-4,L+i*S+S-7,y-4,a,3);
  }
  disc(c,480,300,90,null,a,3);
  disc(c,480,300,79,null,a,1.5);
  for(let i=0;i<10;i++){
    const d=i*TAU/10;
    star(c,480+Math.cos(d)*84,300+Math.sin(d)*84,7,a);
  }
  glyph(c,480,300,5,a,2.29);
  for(const w of r.field.walls){
    const x=w.x,y=w.y;
    rect(c,x-22,y-15,45,42,dark,4,ink,2);
    rect(c,x-23,y-25,46,43,a,5,ink,2.3);
    rect(c,x-19,y-21,38,36,b,4,'#ffffff18');
    if(w.kind===1){
      rect(c,x-11,y-19,22,38,dark,4);rect(c,x-15,y-23,30,13,ink,4);
      flame(c,x,y-20,t,.579,light);
    }else if(w.kind===2)glyph(c,x,y-3,5,dark,.755);
    else{rect(c,x-16,y-17,32,28,null,4,dark,2);line(c,x-12,y-13,x+9,y-13,a,3);}
  }
  for(const door of exits(r)){
    const {x,y,dx,dy,color,text,locked}=door;
    shine(c,x,y,61,color,.489);
    rect(c,x-25,y-28,50,51,dark,8,color,3);
    if(locked){disc(c,x,y-6,8,color);path(c,[x,y-7,x-8,y+10,x+8,y+10],color);}
    else{
      const push=3.6*Math.sin(t*.071);
      c.save();c.translate(x+dx*push,y+dy*push);c.rotate(Math.atan2(dy,dx));
      path(c,[-9,-14,9,0,-9,14],null,color,7,false);c.restore();
    }
    tag(c,text,x+dx*-25,y+(dy?47:-52),color,ink,21);
  }
  if(r.chest){
    const {x,y,key}=r.chest,z=y+Math.sin(t*.096)*5,col=key?yellow:mint;
    ellipse(c,x,y+13,28,9,ink);
    shine(c,x,y,79,col,.64);
    if(key){
      line(c,x-13,z+12,x+6,z-7,yellow,7);line(c,x-12,z+12,x-6,z+18,yellow,6);line(c,x-5,z+6,x,z+10,yellow,6);
      disc(c,x+10,z-11,11,null,yellow,6);
    }else{
      rect(c,x-24,z-17,48,33,'#95523d',6,ink,4);
      rect(c,x-23,z-4,46,5,mint);rect(c,x-6,z-9,12,15,yellow,3);
    }
    star(c,x-24,z-17,9,paper,4,.47,t*.09);
  }
}
function warning(c,e){
  if(!e.wind)return;
  const k=1-e.wind/e.wait;
  if(e.act===3){
    const s=e.k===3?211:121;
    c.save();c.translate(e.x,e.y);c.rotate(e.face);
    rect(c,0,-15,s,30,'#fe586248',8,pink,2);
    rect(c,0,-5,k*s,10,pink,4);
    c.restore();
  }else{
    const s=e.act===1?(e.k===3?113:86):40;
    disc(c,e.x,e.y,s,'#ff506339',pink,2);
    arc(c,e.x,e.y,s,-1.57,-1.57+TAU*k,paper,4);
    if(e.act===2)for(let j=0;j<(e.k===3?12:1);j++){
      const a=e.face+j*TAU/12;
      line(c,e.x,e.y,e.x+Math.cos(a)*73,e.y+Math.sin(a)*73,pink,2);
    }
  }
}
function foe(c,e,t){
  c.save();c.translate(e.x,e.y);
  const s=e.radius/14,col=e.blink?paper:templates[e.k].col;
  c.scale(s,s);
  ellipse(c,0,8,19,7,'#0f152ab1');
  c.translate(0,Math.sin(e.age*.089)*2.16);
  const side=Math.cos(e.face)>0?1:-1;
  c.scale(side,1);
  if(e.k===0){
    for(const dx of [-1,1]){
      const y=8+Math.cos(t*.28)*3*dx;
      path(c,[dx*12,-10,dx*22,-10,dx*26,y,dx*14,1],col,ink,3);
    }
    rect(c,-15,-19,30,29,col,10,ink,3);
    path(c,[-13,-8,-21,-26,-9,-21,-3,-12,8,-17,16,-25,14,-8],ink);
    disc(c,-1,-3,4,ink);disc(c,10,-3,4,ink);
    path(c,[-4,4,1,14,5,4,12,5],paper);
  }else if(e.k===1){
    c.translate(0,-11+Math.sin(e.age*.07)*7);
    shine(c,0,0,34,col,.746);
    path(c,[-19,0,-15,-18,1,-32,15,-19,20,-4,17,14,7,8,0,18,-7,9,-17,13],col,ink,3);
    ellipse(c,1,-6,13,11,ink);
    star(c,3,-7,9,yellow,4,.59,t*.03);
  }else{
    rect(c,-15,-12,33,27,e.k===3?'#863856':'#5b4d67',5,ink,3);
    rect(c,-20,-16,40,13,col,5,ink,3);
    path(c,[-15,-16,-13,-28,0,-36,16,-27,19,-14,5,-6],col,ink,3);
    rect(c,-5,-21,22,8,ink,3);disc(c,9,-17,3,yellow);
    if(e.k===3){
      path(c,[-14,-30,-19,-44,-6,-39,2,-52,10,-40,20,-45,16,-31],yellow,ink,2);
      disc(c,2,-38,4,pink);flame(c,-17,-7,t,.64,pink);
    }
    const q=e.wind?12:0;
    line(c,14,-7,24,-24-q,ink,6);
    rect(c,15,-31-q,22,17,col,5,ink,3);
  }
  c.restore();
  if(e.k!==3&&e.hp<e.max)bar(c,e.x-20,e.y-44,40,7,e.hp/e.max,pink);
}
function keeper(c,r){
  const p=r.p,t=r.t;
  if(r.sun){
    const f=(27-r.sun)/27;
    disc(c,r.origin.x,r.origin.y,17+f*192,'#ffd65e2e',yellow,6);
    disc(c,r.origin.x,r.origin.y,80*f,null,paper,4);
  }
  shine(c,p.x,p.y-7,111,yellow,.173);
  ellipse(c,p.x,p.y+8,23,8,'#0a102c9e');
  c.save();c.translate(p.x,p.y);
  const side=Math.cos(p.dir)>=0?1:-1;
  if(p.roll)c.rotate((14-p.roll)*side*TAU/14);
  c.scale(side,1);
  if(p.inv&&Math.floor(p.inv/4)%2)c.globalAlpha=.734;
  for(const s of [-1,1])disc(c,s*9,9+Math.sin(p.step)*s*3,7,ink);
  path(c,[-19,7,-9,-23,12,-22,20,9,-5,15],ice,ink,4);
  line(c,-11,-8,11,4,'#165271',6);
  path(c,[-20,-10,-15,-30,-1,-41,13,-34,21,-17,14,-6,-3,-1],yellow,ink,4);
  ellipse(c,5,-18,13,11,ink);
  for(const x of [2,12])ellipse(c,x,-18,2.1,4,paper);
  line(c,-11,-10,-20,-1,ink,7);
  rect(c,-29,-6,18,21,'#a76537',6,ink,3);
  flame(c,-20,6,t,.383,yellow);
  c.restore();
  if(r.fire)for(let i=0;i<3;i++){
    const a=away(p,r.fire*.125+TAU*i/3,67);
    disc(c,a.x,a.y,13,pink,yellow,3);flame(c,a.x,a.y,t,.565,yellow);
  }
  if(p.roll)return;
  let angle=p.dir;
  if(p.attack){
    const full=p.combo===3,elapsed=(full?29:20)-p.attack,alpha=clamp((elapsed-3)/8);
    const sweep=full?TAU:2.492,sign=p.combo===2?-1:1;
    angle=p.heading+sign*(alpha-.5)*sweep;
    if(elapsed>=3&&elapsed<=13){
      const lower=p.heading-sweep*.5,upper=lower+sweep,radius=p.length-3;
      arc(c,p.x,p.y,radius*.65,lower,upper,full?'#ffd17661':'#7ffff751',radius*.65);
      arc(c,p.x,p.y,radius,lower,upper,full?yellow:ice,5);
      arc(c,p.x,p.y,radius+5,angle-.385,angle+.385,paper,2);
    }
  }
  c.save();c.translate(p.x,p.y);c.rotate(angle);
  line(c,13,0,46,0,ink,6);
  line(c,27,-10,27,10,yellow,5);
  path(c,[30,-5,52,-4,62,0,53,5,30,5],paper,ink,2);
  disc(c,20,0,6,'#ffae8d',ink,2);
  c.restore();
}
function status(c,r){
  const p=r.p;
  if(r.frost)rect(c,0,58,960,482,'#63daff32');
  if(r.hurt)rect(c,6,61,948,474,null,9,pink,11);
  rect(c,117,62,726,37,ink,13);
  for(let i=0;i<p.max;i++)glyph(c,138+i*24,81,1,i<p.hp?pink:'#613055',.523);
  txt(c,r.key?'Key  ✓':'No key',449,82,21,r.key?yellow:paper);
  txt(c,relics[r.opt[0]],577,82,21,p.charge>=100?yellow:ice);
  bar(c,654,72,163,17,p.charge/100,p.charge>=100?yellow:ice,'#354462');
  rect(c,152,501,656,39,ink,10);
  txt(c,'ROLL',211,520,20,mint);
  bar(c,253,512,95,16,1-p.ready/62,mint,'#3c455b');
  const boss=r.foes.find(e=>e.k===3);
  if(boss){
    txt(c,bossName[r.floor-1],474,522,20,yellow);
    bar(c,582,511,195,18,boss.hp/boss.max,pink,'#633045');
  }else{
    const hint=r.foes.length?r.foes.length+' foes':r.chest?'Walk to the '+(r.chest.key?'key':'cache'):
      r.room===0?(r.key?'Sanctum above':r.side<0?'←  Gold key':'Gold key  →'):r.room===3?'Take the stairs':'Back through the arch';
    txt(c,hint,581,521,22,yellow,'center',944,412);
  }
  top(c,lantern,r,'FLOOR '+r.floor+' / 4',den[r.room]);
}
function presents(c,r){
  rect(c,0,0,960,540,'#0d1329ed');
  top(c,lantern,r,'FLOOR '+r.floor+' CLEAR','BLESSING');
  txt(c,'Choose a gift for the descent',480,115,35,paper);
  for(let j=0;j<3;j++){
    const id=r.options[j],g=blessings[id],x=79+j*272;
    rect(c,x,166,256,291,r.finger?.k===j?'#38485d':'#222b42',20,g.col,3);
    txt(c,j+1,x+30,194,21,'#a3b5c6');
    const u=x+128;
    shine(c,u,268,93,g.col,.312);disc(c,u,268,57,ink,g.col,3);
    glyph(c,u,268,id,g.col,2.03);
    txt(c,g.name,u,366,34,g.col,'center',981,226);
    txt(c,g.text,u,412,22,paper,'center',870,233);
  }
  tag(c,'Recover 2 hearts  ·  '+floors[r.floor]+' next',480,501,mint,ink,22,550);
}
function draw(c,r){
  dungeon(c,r);
  for(const e of r.foes)warning(c,e);
  for(const e of r.foes)foe(c,e,r.t);
  keeper(c,r);
  for(const q of r.bolts)disc(c,q.x,q.y,8,grape,paper,3);
  status(c,r);
  if(r.clock<44&&r.foes.length)big(c,floors[r.floor-1]+'  ·  '+den[r.room],480,212,34,yellow);
  if(r.phase==='reward')presents(c,r);
}
