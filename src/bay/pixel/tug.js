import {clamp,mix} from '../math.js';
import {difficulty,pressed,cue,burst,add,end,label,integer} from './core.js';
import {big,disc,ellipse,grad,line,path,rect,shine,star,tag,top,txt,arc,ink,paper,mint,ice,yellow,pink} from './art.js';
import {choose} from './arena.js';

export const width=9,height=7,beacon=31;
const size=56,ox=480-size*width*.5,oy=99;
const x=n=>n%width,y=n=>Math.floor(n/width);
export const port=n=>[ox+(x(n)+.5)*size,oy+(y(n)+.5)*size];
const delta=[1,width,-1,-width];
const dist=(a,b)=>Math.abs(x(a)-x(b))+Math.abs(y(a)-y(b));
const next=(n,d)=>{
  const q=n+delta[d];
  return q<0||q>=width*height||dist(n,q)!==1?-1:q;
};
const bearing=(a,b)=>y(a)===y(b)?(a<b?0:2):x(a)===x(b)?(a<b?1:3):-1;
const layouts=[
  // Tug, reefs and raiders. Every puzzle has a full-beacon solution.
  [48,[12,20,30,43,51],[49,14]],
  [12,[10,15,38,47,52],[13,50,43]],
  [41,[2,34,11,42,58,27],[32,8,20]],
  [50,[23,44,27,39,43,10],[58,16,51,45]],
  [21,[34,0,36,25,3,47],[22,56,50,48]],
  [21,[33,9,49,16,17,10],[58,23,30,5,11]]
];
const reflect=n=>width-1-x(n)+y(n)*width;
const move=['main','Move','steer'],wait=['second','Wait','shield'];
export const tug={
  id:'tug',number:12,name:'Tug Tactics',colors:['#80e2f3','#ffcb53','#1f3970'],
  control:'direct',options:[difficulty('Sound','Strait')],
  blurb:'Guard the light for six tides',
  tips:['Tap a lit square to preview. Tap again to move or shove. Wait braces against one hit.',
    'Raider aim stays fixed after a shove. Make them hit each other, reefs or the edge. Survive four turns per tide.'],
  padKeys:[move,wait],
  keys:r=>r.pick===null?[wait]:[r.look?.shove?['main','Shove','wave']:move,wait],
  init(r){
    Object.assign(r,{tide:0,cleared:0,hp:r.opt[0]?5:7,max:r.opt[0]?5:7,sunk:0,redirect:0,battered:0,
      deflect:0,moves:0,pushes:0,waits:0,pristine:0,totalTurns:0,keyWait:0,keyDir:-1,clock:0});
    sail(r);
  },
  step,draw,
  attract(r){r.t=181;r.clock=144;preview(r,49);}
};
export function sail(r){
  const [tug,rocks,raiders]=layouts[r.tide],flip=r.tide>0&&integer(r,0,1);
  const turn=n=>flip?reflect(n):n;
  r.tide++;r.turn=1;r.phase='plan';r.clock=0;r.finger=r.pick=r.look=null;
  const ships=raiders.map((n,id)=>{
    const pos=turn(n),aim=id===0?bearing(pos,beacon):bearing(pos,turn(tug));
    // A cannon has one live turn and one manoeuvre turn.
    return {id,n:pos,aim,hp:(r.opt[0]&&r.tide>2&&id===1)||id===4&&r.opt[0]?2:1};
  });
  r.board={flip,rocks:rocks.map(turn),ships,tug:turn(tug),hull:3,hp:r.hp};
  r.enterHealth=r.hp;r.possible=options(r.board);
}
function thing(b,n){
  if(n===b.tug)return 'tug';
  if(n===beacon)return 'beacon';
  if(b.rocks.includes(n))return 'reef';
  return b.ships.find(a=>a.n===n&&a.hp>0);
}
function moves(b){
  const reach=[b.tug];
  for(let i=0;i<reach.length;i++){
    const n=reach[i];
    if(dist(n,b.tug)>=2)continue;
    for(let d=0;d<4;d++){
      const step=next(n,d);
      if(step>=0&&!reach.includes(step)&&!thing(b,step))reach.push(step);
    }
  }
  return reach;
}
export function options(b){
  const legal=moves(b);
  for(const e of b.ships){
    const d=bearing(b.tug,e.n);
    if(d>=0&&(dist(b.tug,e.n)===1||dist(b.tug,e.n)===2&&!thing(b,next(b.tug,d))))legal.push(e.n);
  }
  return legal;
}
export function sightline(b,e){
  if(e.aim<0||e.hp<=0)return null;
  let n=e.n;
  while(next(n,e.aim)>=0){
    n=next(n,e.aim);
    const collision=thing(b,n);
    if(collision)return {from:e.n,to:n,aim:e.aim,id:e.id,hit:typeof collision==='object'?collision.id:collision};
  }
  return {from:e.n,to:n,aim:e.aim,id:e.id,hit:null};
}
// Both the preview and commit run the very same atomic salvo. Everyone
// alive when the broadside begins gets their shot before damage resolves.
export function playTurn(b,k){
  if(!options(b).includes(k))return null;
  const after={...b,ships:b.ships.map(a=>({...a}))};
  const wait=k===b.tug;
  const moving=after.ships.find(a=>a.n===k);
  let crash=null,shove=null;
  if(moving){
    const dir=bearing(after.tug,k),landing=next(k,dir),target=landing<0?'reef':thing(after,landing);
    if(dist(k,b.tug)===2)after.tug=next(b.tug,dir);
    if(target){
      crash=target==='reef'?k:landing;
      if(target==='beacon')after.hp--;
      else if(typeof target==='object')target.hp--;
      moving.hp--;
    }else moving.n=landing;
    shove={id:moving.id,from:k,to:landing};
  }else after.tug=k;
  const volley=after.ships.map(e=>sightline(after,e)).filter(Boolean);
  let guards=wait?1:0,blocked=0,crossfire=0;
  for(const ball of volley){
    const n=ball.hit;
    if(n==='tug'){
      if(guards){guards--;blocked++;}
      else after.hull--;
    }else if(n==='beacon')after.hp--;
    else if(typeof n==='number'){
      const target=after.ships.find(a=>a.id===n);
      if(target.hp>0){target.hp--;crossfire++;}
    }
  }
  after.hull=Math.max(0,after.hull);after.hp=Math.max(0,after.hp);
  const lost=after.ships.filter(a=>a.hp<=0);
  after.ships=after.ships.filter(a=>a.hp>0);
  return {after,lost,wait,shove,crash,volley,blocked,crossfire};
}
export function manoeuvre(b,tide,turn){
  const out={...b,ships:b.ships.map(a=>({...a}))};
  for(const e of out.ships){
    const fired=e.aim>=0;
    if(fired){e.aim=-1;continue;}
    // Seek an open line. Choosing the shortest approach consistently also
    // lets the player lure incoming raiders onto a predictable square.
    if(bearing(e.n,beacon)<0){
      const free=[];
      for(let j=0;j<4;j++){
        const face=(j+tide+turn+e.id)%4;
        const n=next(e.n,b.flip?(6-face)%4:face);
        if(n<0||thing(out,n))continue;
        free.push(n);
      }
      free.sort((a,b)=>dist(a,beacon)-dist(b,beacon));
      if(free.length)e.n=free[0];
    }
    e.aim=bearing(e.n,beacon);
    if(e.aim===-1&&dist(e.n,out.tug)<5)e.aim=bearing(e.n,out.tug);
  }
  return out;
}
function preview(r,k){
  r.look=playTurn(r.board,k);r.pick=r.look?k:null;
}
function act(r,k){
  if(!r.possible.includes(k))return;
  preview(r,k);
  const a=r.look;
  r.phase='salvo';r.clock=0;r.finger=r.pick=null;
  if(a.shove){r.pushes++;cue(r,'motor',.672,1.25,7);}
  else if(a.wait){r.waits++;cue(r,'clank',.46,.861);}
  else{r.moves++;cue(r,'water',.522,1.066);}
}
function resolve(r){
  const v=r.look,b=v.after;
  r.totalTurns++;r.hp=b.hp;r.sunk+=v.lost.length;r.deflect+=v.blocked;r.redirect+=v.crossfire;
  r.battered+=r.board.hull-b.hull;
  r.board=b;r.look=null;
  add(r,35+258*v.lost.length+164*v.crossfire+54*v.blocked);
  if(v.crossfire)label(r,'Crossfire!',480,284,yellow,39,29);
  if(!b.hull||!r.hp)return finish(r,false);
  if(r.turn>=4||!b.ships.length){
    r.cleared=r.tide;r.phase='clear';r.clock=0;
    if(r.enterHealth===r.hp){r.pristine++;add(r,274);}
    add(r,192+43*(4-r.turn));
    if(r.tide===6)return finish(r,true);
    cue(r,'coin',.730,1.022,8);
  }else{
    r.next=manoeuvre(b,r.tide,r.turn);r.phase='shift';r.clock=0;
  }
}
function finish(r,won){
  if(won)add(r,r.hp*199);
  end(r,won,won?'Light still burning':r.hp?'Tug disabled':'Beacon dark',
    r.cleared+' / 6 tides  ·  '+r.sunk+' sunk  ·  '+r.redirect+' crossfire hits  ·  '+r.deflect+' braced',
    r.cleared*3+r.redirect*2+Math.min(21,r.sunk)+(won?12+5*r.opt[0]:0));
}
function cellAt(r,x,y){
  if(x<ox-4||x>ox+size*width+4||y<oy-4||y>oy+size*height+4)return -1;
  let score=39,best=-1;
  for(const n of r.possible){
    const [u,v]=port(n),d=Math.hypot(u-x,v-y);
    if(d<score){best=n;score=d;}
  }
  return best;
}
function controls(r,u){
  const axis=Math.abs(u.x)>Math.abs(u.y)?(u.x>0?0:2):(u.y>0?1:3);
  if(Math.abs(u.x)+Math.abs(u.y)<.356)r.keyDir=-1;
  else if(r.keyDir!==axis||--r.keyWait<=0){
    r.keyWait=r.keyDir===axis?17:19;r.keyDir=axis;
    let n=next(r.pick??r.board.tug,axis);
    if(!r.possible.includes(n))n=next(r.board.tug,axis);
    if(r.possible.includes(n))preview(r,n);
  }
  if(pressed(u,'second')){act(r,r.board.tug);return;}
  if(pressed(u,'main')&&r.pick!==null){act(r,r.pick);return;}
  const n=choose(r,u,(x,y)=>cellAt(r,x,y));
  if(n<0)return;
  if(n===r.board.tug){r.pick=r.look=null;return;}
  if(n===r.pick)act(r,n);
  else{preview(r,n);cue(r,'button',.528,1.101,4);}
}
function step(r,u){
  r.clock++;
  if(r.phase==='plan'){controls(r,u);return;}
  if(r.phase==='clear'){if(r.clock>66)sail(r);return;}
  if(r.phase==='shift'){
    if(r.clock>=16){
      r.turn++;r.board=r.next;r.next=null;r.phase='plan';r.clock=0;
      r.possible=options(r.board);
    }
    return;
  }
  const v=r.look;
  if(r.clock===16&&v.crash!==null){
    burst(r,...port(v.crash),yellow,15,5);cue(r,'thud',.767,1.18,12);
  }
  if(r.clock===22&&v.volley.length)cue(r,'shot',.411,.78);
  if(r.clock===35){
    let danger=false;
    for(const q of v.volley)if(q.hit!==null){
      const bad=q.hit==='tug'&&!v.blocked||q.hit==='beacon';
      if(bad)danger=true;
      burst(r,...port(q.to),bad?pink:mint,10,3.89);
    }
    if(danger)cue(r,'hit',.742,.68,14);
    else if(v.blocked)cue(r,'parry',.78,.81,9);
  }
  if(r.clock>=45||(!v.volley.length&&r.clock>=22))resolve(r);
}

function tideWater(c,r){
  rect(c,0,0,960,540,grad(c,'#1f4669','#0e2b4c'));
  const t=r.t/60;
  for(let i=0;i<57;i++){
    const u=((i*325)%960)+Math.sin(t+i)*13,v=70+(i*27)%463;
    path(c,[u-24,v,u-10,v+3,u,v-2,u+10,v+3,u+23,v],null,'#4670906e',3,false);
  }
  rect(c,ox-12,oy-12,size*width+24,size*height+24,'#1d2e4a',11,'#7399ac',3);
  for(let i=0;i<width*height;i++){
    const [u,v]=port(i);
    rect(c,u-27,v-27,54,54,(x(i)+y(i))%2?'#226b84':'#257488',6);
    line(c,u-14+Math.cos(i+t)*7,v+9,u+4,v+9,'#49a7b386',2.6);
  }
  for(const n of r.board.rocks){
    const [u,v]=port(n);
    ellipse(c,u,v+11,24,11,'#4dacc1',ice,1);
    path(c,[u-23,v+14,u-15,v-11,u-5,v-12,u+2,v-22,u+15,v-9,u+21,v+11,u+12,v+17,u-12,v+17],'#445270',ink,3);
    path(c,[u-12,v-9,u-4,v-10,u+2,v-18,u+11,v-8,u+5,v+3],'#9e99a2');
    path(c,[u-19,v+10,u-6,v-3,u+3,v+10],'#776e88');
  }
  const [x1,y1]=port(beacon);
  shine(c,x1,y1,72,yellow,.468);
  ellipse(c,x1,y1+15,23,9,'#506986',ink,2);
  path(c,[x1-15,y1+17,x1-8,y1-12,x1+8,y1-12,x1+15,y1+17],paper,ink,3);
  path(c,[x1-11,y1+2,x1+10,y1-6,x1+12,y1+3,x1-13,y1+11],pink);
  rect(c,x1-13,y1-27,26,19,yellow,4,ink,3);
  path(c,[x1-16,y1-25,x1,y1-39,x1+16,y1-25],pink,ink,3);
  star(c,x1,y1-18,9,paper);
  const glow=t*.95;
  for(const side of [-1,1]){
    const a=glow+side*1.571;
    path(c,[x1,y1-17,x1+Math.cos(a-.127)*81,y1-17+Math.sin(a-.127)*81,x1+Math.cos(a+.127)*81,y1-17+Math.sin(a+.127)*81],'#ffe3743d');
  }
}
function ship(c,u,v,t,dir,user=false,armor=false){
  c.save();c.translate(u,v+1.66*Math.sin(t*.06+u));c.rotate(Math.PI*dir/2);
  const bright=user?ice:armor?yellow:pink;
  path(c,[-19,-16,4,-16,24,-6,24,6,4,16,-19,16,-22,0],bright,ink,3.7);
  rect(c,-17,-11,18,22,user?paper:'#663547',5,ink,2);
  if(user){
    rect(c,-11,-10,7,20,'#177eb0',3);
    line(c,7,-7,16,0,paper,4);line(c,7,7,16,0,paper,4);
    disc(c,-16,0,5,ink);disc(c,-16,0,2,paper);
  }else{
    rect(c,5,-5,22,10,'#543951',3,ink,3);
    disc(c,5,0,10,ink);
    if(armor)path(c,[-1,-7,12,0,-1,7],yellow);
    else{line(c,0,-5,10,5,paper,2.7);line(c,10,-5,0,5,paper,2.7);}
  }
  c.restore();
}
function waveLine(c,q,col,phase=0){
  const [ax,ay]=port(q.from),[bx,by]=port(q.to);
  if(q.from===q.to)return;
  const dx=Math.sign(bx-ax),dy=Math.sign(by-ay);
  const x=ax+dx*21,y=ay+dy*21,goalX=bx-dx*16,goalY=by-dy*16;
  line(c,x,y,goalX,goalY,ink,9);
  c.save();c.setLineDash([8,9]);c.lineDashOffset=-phase*.58;
  line(c,x,y,goalX,goalY,col,5);c.restore();
  c.save();c.translate(goalX,goalY);c.rotate(q.aim*Math.PI*.5);
  path(c,[-12,-8,3,0,-12,8],col,ink,2);c.restore();
}
function frame(c,r){
  const b=r.board,o=r.look,aim=r.phase==='plan',volley=r.phase==='salvo';
  const selected=aim&&o;
  const animation=volley?clamp(r.clock/16):r.phase==='shift'?clamp(r.clock/16):0;
  const shift=animation*animation*(3-2*animation);
  if(aim){
    for(const n of r.possible){
      if(n===b.tug)continue;
      const [u,v]=port(n),filled=thing(b,n);
      const col=filled?yellow:mint;
      rect(c,u-24,v-24,48,48,n===r.pick?col+'80':col+'17',8,col,2.6);
      if(!filled)disc(c,u,v,6,col);
    }
  }
  if(o?.shove&&(aim||volley)){
    const {from,to}=o.shove;
    const [x,y]=port(from);
    if(to>=0){
      const [a,b]=port(to);
      line(c,x,y,a,b,yellow,8);
      if(selected)rect(c,a-24,b-24,48,48,null,9,yellow,3);
    }
  }
  const lines=o?.volley||b.ships.map(e=>sightline(b,e)).filter(Boolean);
  if(aim||volley&&r.clock<35){
    for(const q of lines)waveLine(c,q,typeof q.hit==='number'?mint:q.hit==='beacon'?pink:q.hit==='tug'?yellow:'#ffd0bf',r.t);
  }
  let [u,v]=port(b.tug);
  if(o&&b.tug!==o.after.tug){
    const [a,h]=port(o.after.tug);
    if(aim){
      line(c,u,v,a,h,ice,6);
      c.globalAlpha=.671;ship(c,a,h,r.t,0,true);c.globalAlpha=1;
    }else{u=mix(u,a,shift);v=mix(v,h,shift);}
  }
  disc(c,u,v,26,null,ice,3);ship(c,u,v,r.t,-1,true);
  if(volley&&o.wait)arc(c,u,v,25,r.t*.09,r.t*.09+5.32,yellow,6);
  for(const e of b.ships){
    let [x,y]=port(e.n);
    const dir=e.aim>=0?e.aim:e.id%2===0?1:2;
    const to=volley?o.after.ships.find(a=>a.id===e.id)?.n:r.next?.ships.find(a=>a.id===e.id)?.n;
    if(volley&&to===undefined&&r.clock>=35)continue;
    if(to!=null){
      const [a,b]=port(to);x=mix(x,a,shift);y=mix(y,b,shift);
    }
    if(o?.shove?.id===e.id&&aim&&o.shove.to>=0){
      const [a,b]=port(o.shove.to);
      c.globalAlpha=.67;ship(c,a,b,r.t,dir,false,e.hp>1);c.globalAlpha=1;
    }
    if(e.aim<0)c.globalAlpha=.81;
    ship(c,x,y,r.t,dir,false,e.hp>1);c.globalAlpha=1;
    if(e.aim<0)disc(c,x,y,5,'#7c7c91');
  }
  if(volley&&r.clock>=22&&r.clock<=35){
    for(const q of o.volley){
      const f=(r.clock-22)/13,[a,b]=port(q.from),[x,y]=port(q.to);
      disc(c,mix(a,x,f),mix(b,y,f)-Math.sin(f*3.14159)*17,9,yellow,ink,4);
    }
  }
}
function meters(c,r){
  rect(c,25,133,168,219,ink+'e8',25,'#6790b2',2);
  txt(c,'BEACON',109,165,22,yellow);
  const gap=137/r.max;
  for(let i=0;i<r.max;i++)rect(c,42+i*gap,192,gap-4,26,i<r.hp?yellow:'#664d59',4);
  txt(c,'HULL',109,264,22,ice);
  for(let i=0;i<3;i++)rect(c,49+i*43,289,34,23,i<r.board.hull?ice:'#635372',6);
  const o=r.look;
  let what='Choose',explain='Water or ship';
  if(o){
    what=o.wait?'Brace':o.shove?'Shove':'Move';
    explain=o.after.hp<r.hp?'Light −'+(r.hp-o.after.hp):o.after.hull<r.board.hull?'Hull −'+(r.board.hull-o.after.hull):
      o.crossfire?'Crossfire':o.lost.length?'Sink '+o.lost.length:'Clear';
  }else if(r.phase!=='plan'){what='Sailing';explain='';}
  rect(c,765,128,173,124,ink+'ef',21);
  txt(c,what,852,164,24,ice);txt(c,explain,852,211,21,o?.after.hp<r.hp?pink:yellow,'center',821,155);
  tag(c,'×'+r.sunk+' sunk',109,402,paper,ink,22);
  txt(c,o&&r.phase==='plan'?'Tap again to commit':r.phase==='plan'?'Mint moves   ·   Gold shoves':'',480,520,20,mint);
  if(r.phase==='clear')big(c,'TIDE HELD',480,266,58,yellow);
  else if(!r.totalTurns&&r.clock<131&&r.phase==='plan')tag(c,'Shove the red boat to line up a hit',480,79,yellow,ink,21,492);
  top(c,tug,r,'TIDE  '+r.tide+' / 6','TURN  '+r.turn+' / 4');
}
function draw(c,r){
  tideWater(c,r);frame(c,r);meters(c,r);
}
