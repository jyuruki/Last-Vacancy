import {clamp,mix} from '../math.js';
import {TAU,add,burst,cue,end,label,pressed,difficulty,shuffle} from './core.js';
import {bar,big,disc,ellipse,grad,line,path,rect,shine,sky,star,top,txt,ink,paper,mint,yellow} from './art.js';

export const cols=7,rows=10;
const count=cols*rows,origin=312,topY=82,sx=48,sy=43;
const X=n=>origin+sx*(.5+n%cols),Y=n=>topY+sy*(.5+Math.floor(n/cols));
const names=['','Sprout','Mint','Crocus','Poppy','Rose','Iris','Sun fruit'];
const palette=['','#9cea72','#48d1ba','#c2a5ff','#ff9954','#ff5577','#79ccff','#ffed70'];
const dx=[1,0,-1,0],dy=[0,1,0,-1];
export const bloom={
  id:'bloom',name:'Bloom Lab',number:11,colors:['#c8ef80','#ffca8e','#214c4c'],
  control:'direct',options:[difficulty('Glasshouse','Hot house')],
  blurb:'Grow a rose in 32 pairs',
  tips:['Drag sideways to move. Tap to rotate. Swipe down to drop. Reserve a pair once per turn.',
    'Three touching plants of one kind bloom into the next. Corners do not count. Aim for a chain.'],
  keys:()=>[['main','Drop','down'],['second','Rotate','rotate'],['alt','Reserve','compare']],
  init(r){
    Object.assign(r,{board:Array(count).fill(0),reserve:null,held:false,chain:0,best:0,level:0,merged:0,
      turn:0,goal:5,bag:[],feed:[],stows:0,spin:0,motion:[],clusters:[],maxTurn:32,buffer:'',pace:0});
    r.feed=[pair(r),pair(r),pair(r)];spawn(r);
  },
  step,draw,
  attract(r){
    r.turn=12;r.level=4;r.reserve=[2,1];r.t=330;r.pair=[4,3];r.y=3;
    r.board.splice(-28,28,...[0,0,0,0,1,0,0,1,2,0,0,2,3,0,2,2,3,4,3,2,1,3,1,1,4,4,1,1]);
  }
};
function pair(r){
  if(!r.bag.length)r.bag=shuffle(r,r.opt[0]?[1,1,1,1,1,2,2,2,2,3,3,4]:[1,1,1,1,2,2,2,2,3,3,3,3]);
  return [r.bag.pop(),r.bag.pop()];
}
export function cells(x,y,rot){
  return [[x,y],[x+dx[rot],y+dy[rot]]];
}
function valid(b,x,y,rot){
  return cells(x,y,rot).every(([cx,cy])=>cx>=0&&cx<cols&&cy>=0&&cy<rows&&!b[cx+cy*cols]);
}
function spawn(r,other=null){
  const won=r.level>=r.goal;
  if(!other&&r.turn>=r.maxTurn||!valid(r.board,3,0,0)){
    const overflow=r.turn<r.maxTurn;
    if(won)add(r,480+74*r.level);
    end(r,won,won?names[r.level]+' in bloom':overflow?'Tray full':'Season over',
      r.merged+' blooms  ·  Chain ×'+r.best+'  ·  '+r.turn+' pairs  ·  '+(names[r.level]||'Seed'),
      (won?15+5*r.opt[0]:0)+Math.min(35,Math.floor(r.score/315))+r.best);
    return;
  }
  if(!other){r.pair=r.feed.shift();r.feed.push(pair(r));r.held=false;}
  else r.pair=other;
  r.phase='fall';r.chain=0;r.finger=null;r.tick=0;r.x=3;r.y=0;r.rot=0;r.tx=3;r.spinAt=null;
  r.period=Math.max(13,(r.opt[0]?35:51)-Math.floor(r.turn*.68));r.move=0;r.lock=0;
}
function hold(r){
  if(r.held){label(r,'Once per pair',478,179,paper,39,23);return;}
  const swap=r.reserve||r.feed.shift();
  if(!r.reserve)r.feed.push(pair(r));
  r.reserve=r.pair;r.held=true;r.stows++;
  spawn(r,swap);cue(r,'drawer',.689,1.113,4);
}
export function rot(r,way=1){
  const next=(r.rot+way+4)%4;
  for(const [i,j] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
    if(!valid(r.board,r.x+i,r.y+j,next))continue;
    r.spinAt={start:r.t,way};r.x+=i;r.y+=j;r.rot=next;r.spin++;cue(r,'tap',.56,1.205,3);
    if(r.lock>0)r.lock=Math.max(2,r.lock-5);
    return true;
  }
  return false;
}
function shift(r,d){
  if(!valid(r.board,r.x+d,r.y,r.rot))return false;
  r.x+=d;cue(r,'step',.38,1.69);return true;
}
// Return individual landing cells. A horizontal pair can split on a ledge.
export function landing(r){
  const current=cells(r.x,r.y,r.rot),out=[];
  const order=current[1][1]>current[0][1]?[1,0]:[0,1];
  for(const i of order){
    let [x,y]=current[i],n=x+cols*y;
    while(n+cols<count&&!r.board[n+cols]&&!out.includes(n+cols))n+=cols;
    out[i]=n;
  }
  return out;
}
function fall(r,instant=false){
  const loc=landing(r),current=cells(r.x,r.y,r.rot);
  r.motion=[];r.turn++;r.finger=null;
  let longest=0;
  for(let i=0;i<2;i++){
    const n=loc[i],distance=Math.floor(n/cols)-current[i][1];
    if(distance>0)r.motion.push({n,distance});
    longest=Math.max(longest,distance);r.board[n]=r.pair[i];
    r.level=Math.max(r.level,r.pair[i]);
  }
  r.last=loc;r.phase='settle';r.tick=0;r.delay=4+Math.round(Math.sqrt(longest)*3.8);
  if(instant)add(r,longest);
  cue(r,'swish',.427,1.174);
}
export function blooms(board,last=[]){
  const used=new Set(),out=[];
  for(let n=0;n<count;n++){
    const v=board[n];
    if(!v||used.has(n))continue;
    const group=[n];used.add(n);
    for(const a of group){
      for(const j of [a+1,a-1,a-cols,a+cols]){
        if(Math.abs(j%cols-a%cols)>1||board[j]!==v||used.has(j))continue;
        used.add(j);group.push(j);
      }
    }
    if(group.length<3)continue;
    const recent=last.find(q=>group.includes(q));
    const anchor=recent??Math.max(...group);
    out.push({group,anchor,v});
  }
  return out;
}
function settle(r){
  if(++r.tick<r.delay)return;
  r.motion=[];r.clusters=blooms(r.board,r.last);
  cue(r,'bounce',.41,1.81,4);
  if(!r.clusters.length){spawn(r);return;}
  r.chain++;r.best=Math.max(r.best,r.chain);
  r.phase='merge';r.tick=0;r.delay=19;
}
function merge(r){
  if(++r.tick<r.delay)return;
  const b=r.board,stamp=[];
  for(const {group,anchor,v} of r.clusters){
    for(const n of group)b[n]=0;
    const level=v+1,x=X(anchor),y=Y(anchor);
    if(level<=7){b[anchor]=level;stamp.push(anchor);r.level=Math.max(level,r.level);}
    else{label(r,'Sunburst',480,174,yellow,57,34);add(r,3500);}
    r.merged++;
    const value=(group.length-1)*(3+v)*23*r.chain;
    add(r,value);label(r,(r.chain>1?'×'+r.chain+'  ':'')+'+'+value,x,y-27,yellow,39,22);
    burst(r,x,y,palette[v],11,4);cue(r,'coin',.524,1.029+r.chain*.085,10);
  }
  let height=0;
  r.last=[];r.clusters=[];r.motion=[];
  for(let x=0;x<cols;x++){
    let slot=(rows-1)*cols+x;
    for(let y=rows-1;y>=0;y--){
      const i=x+cols*y;
      if(!b[i])continue;
      if(stamp.includes(i))r.last.push(slot);
      if(slot!==i){
        const distance=(slot-i)/cols;
        r.motion.push({n:slot,distance});height=Math.max(distance,height);b[slot]=b[i];b[i]=0;
      }
      slot-=cols;
    }
  }
  r.phase='settle';r.tick=0;r.delay=5+Math.ceil(Math.sqrt(height)*4.5);
}
function controls(r,u){
  let fast=false,drop=pressed(u,'main'),spin=pressed(u,'second');
  if(pressed(u,'alt')){hold(r);return false;}
  if(pressed(u,'extra'))rot(r,-1);
  const sign=Math.abs(u.x)>.445?Math.sign(u.x):0;
  if(sign&&(!r.move||sign!==r.move||r.pace<=0)){
    shift(r,sign);r.pace=r.move?5:13;
  }
  r.move=sign;if(r.pace>0)r.pace--;
  for(const [op,id,x,y] of u.points){
    if(op===1&&!r.finger)r.finger={id,x,y,start:r.x,t:r.t,drag:false};
    const f=r.finger;
    if(!f||f.id!==id)continue;
    const dx=x-f.x,dy=y-f.y,duration=r.t-f.t;
    if(op===4){r.finger=null;continue;}
    if(Math.hypot(dx,dy)>18)f.drag=true;
    if(f.drag){
      const to=clamp(f.start+Math.round(dx/sx),0,cols-1);
      while(to!==r.x&&shift(r,Math.sign(to-r.x))){ /* step over contiguous cells only */ }
      fast=dy>29;f.fast=fast;
    }
    if(op===3){
      if(!f.drag&&duration<19)spin=true;
      else if(dy>84&&duration<28)drop=true;
      r.finger=null;
    }
  }
  if(u.y<-.66&&!r.up)spin=true;
  r.up=u.y<-.33;
  if(spin)rot(r);
  if(drop){fall(r,true);return false;}
  r.tick+=u.y>.56||fast||r.finger?.fast?9:1;
  return true;
}
function step(r,u){
  if(r.phase!=='fall'){
    if(pressed(u,'alt'))r.buffer='hold';
    else if(pressed(u,'second'))r.buffer='spin';
    if(r.phase==='settle')settle(r);else merge(r);
    if(r.phase==='fall'){
      if(r.buffer==='hold')hold(r);
      else if(r.buffer==='spin')rot(r);
      r.buffer='';
    }
    return;
  }
  if(!controls(r,u))return;
  r.tx=mix(r.tx,r.x,.66);
  if(valid(r.board,r.x,r.y+1,r.rot)){
    r.lock=0;
    if(r.tick>=r.period){r.y++;r.tick=0;}
  }else{
    r.tick=0;
    if(++r.lock>=27)fall(r);
  }
}

function plant(c,x,y,n,s=1){
  c.save();c.translate(x,y);c.scale(s,s);
  const col=palette[n];
  ellipse(c,0,16,16,4,'#0d1f3091');
  if(n<=2){
    line(c,0,8,0,-9,ink,6);line(c,0,8,0,-9,col,3);
    for(const sign of [-1,1]){
      ellipse(c,sign*8,-5,11,7,col,ink,2,sign*-.59);
      line(c,sign*4,-2,sign*11,-7,'#eeffde93',2);
    }
    if(n===2){
      ellipse(c,0,-14,6,9,mint,ink,2);
      line(c,0,-12,0,-17,paper,2);
    }
    path(c,[-13,4,13,4,10,16,-9,16],n===1?'#ed8b56':'#48acbb',ink,2);
    rect(c,-15,1,30,7,n===1?'#ffb476':mint,3,ink,2);
    for(const sign of [-1,1])disc(c,sign*4,11,1.84,ink);
  }else if(n===3){
    path(c,[0,16,-15,11,-17,-7,-10,-15,-5,-8,1,-18,8,-9,15,-16,18,2,12,12],col,ink,2.5);
    path(c,[-14,4,2,-3,14,4,9,12,0,15,-11,10],'#9262cc');
    for(const sign of [-1,1])ellipse(c,sign*4,2,2.2,3.3,ink);
    line(c,-12,-8,-10,-5,paper,3);
  }else{
    const k=[0,0,0,0,5,7,8,10][n];
    if(n===7)star(c,0,0,22,yellow,8,.69);
    else for(let j=0;j<k;j++){
      const a=j*TAU/k-.6;
      ellipse(c,Math.cos(a)*12,Math.sin(a)*12,9,n===4?9.4:n===5?7.55:5,col,ink,2,a);
    }
    disc(c,0,0,11,n===7?'#f99234':yellow,ink,2);
    for(const sign of [-1,1])disc(c,sign*4,-1,2.2,ink);
    path(c,[-3,4,0,6,3,4],null,ink,1.7,false);
    disc(c,-12,-9,2.659,paper);
  }
  c.restore();
}
function lab(c,r){
  sky(c,'#15656c','#d9e998',0,410);
  for(let i=0;i<7;i++){
    const x=-52+i*175;
    line(c,x,0,x,540,'#26666490',16);line(c,x-4,0,x-4,540,'#a9e76238',6);
    path(c,[x,0,x-138,482,x-95,482,x+22,0],'#b5ffd41f');
  }
  for(let i=0;i<18;i++){
    const x=22+(i*79)%944,y=176+(i*85)%316;
    star(c,x,y+Math.sin(r.t*.044+i)*8,3+i%4,'#fffde592');
    ellipse(c,x,502,43,125,i%2?'#296c57':'#388361',null,2,Math.cos(i+.055*Math.sin(r.t*.02))*.647);
  }
  rect(c,0,481,960,59,grad(c,'#82584c','#3e3443',481,56));rect(c,0,478,960,10,'#ffb573');
  rect(c,origin-17,66,370,466,'#2c4952',21,ink,4);
  rect(c,origin-10,74,356,445,'#102e3a',12,'#acd9bb',3);
  for(let n=0;n<count;n++){
    rect(c,X(n)-23,Y(n)-21,46,41,n<cols?'#624059':(n+Math.floor(n/cols))%3?'#1f404a':'#203e49',7);
    disc(c,X(n),Y(n),1.36,'#4c6464');
  }
  rect(c,105,106,166,142,'#133445f4',21,'#8ac2a6',2);
  txt(c,r.held?'HELD':'RESERVE',188,135,21,r.held?mint:paper);
  if(r.reserve){
    for(let i=0;i<2;i++)plant(c,159+i*58,191,r.reserve[i],1.313);
  }else{
    for(const x of [159,217])disc(c,x,191,23,null,'#c9e89e65',2);
  }
  rect(c,691,104,150,181,'#172f41ed',21,'#a1d6ac',3);
  txt(c,'NEXT',766,130,23,paper);
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)plant(c,737+i*55,176+j*61,r.feed[j][i],1.217-j*.146);
  rect(c,107,267,163,179,'#193745f5',21,'#9ebd8c',2);
  txt(c,'GOAL',188,294,19,mint);
  shine(c,188,346,58,palette[5],.636);
  plant(c,188,343,r.goal,1.635);
  if(r.level>=r.goal)big(c,'✓',237,352,34,mint);
  txt(c,r.level>=r.goal?'Bloomed':'Rose',188,392,23,paper);
  bar(c,128,415,119,16,r.level/r.goal,mint);
  rect(c,694,312,142,118,'#173346eb',17);
  txt(c,'BEST',765,338,19,paper);big(c,'×'+r.best,765,386,39,yellow);
}
function draw(c,r){
  lab(c,r);
  for(let n=0;n<count;n++){
    const level=r.board[n];if(!level)continue;
    const move=r.phase==='settle'&&r.motion.find(q=>q.n===n);
    if(move){
      const t=r.tick/r.delay;
      plant(c,X(n),Y(n)-move.distance*sy*(1-t*t),level);
    }else if(r.phase!=='merge'||!r.clusters.some(q=>q.group.includes(n)))plant(c,X(n),Y(n),level);
  }
  if(r.phase==='merge'){
    const t=r.tick/r.delay;
    for(const {anchor,group,v} of r.clusters){
      const color=palette[v],x=X(anchor),y=Y(anchor);
      for(const n of group){
        line(c,X(n),Y(n),x,y,color+'ac',7);
        plant(c,mix(X(n),x,t*t),mix(Y(n),y,t*t),v,1+.21*Math.sin(t*Math.PI));
      }
      shine(c,x,y,19+t*47,color,t*.849);
      if(t>.67)star(c,x,y,12+t*20,paper,6,.51,t*TAU);
    }
  }
  if(r.phase==='fall'){
    const loc=landing(r),slide=r.spinAt?clamp((r.t-r.spinAt.start)/5):1;
    const rotate=r.rot-(r.spinAt?.way||0)*Math.pow(1-slide,2);
    const x=X(0)+sx*(r.tx??r.x),y=Y(0)+sy*(r.y+(!r.lock&&valid(r.board,r.x,r.y+1,r.rot)?r.tick/r.period:0));
    const x2=x+Math.cos(rotate*Math.PI/2)*sx,y2=y+Math.sin(rotate*Math.PI/2)*sy;
    for(let i=0;i<2;i++){
      const n=loc[i];
      c.globalAlpha=.42;
      disc(c,X(n),Y(n),19,null,palette[r.pair[i]],3);
      plant(c,X(n),Y(n),r.pair[i],.77);
    }
    c.globalAlpha=1;
    line(c,x,y,x2,y2,paper,11);
    disc(c,x,y,21,ink,'#f6ffe9a8',2);disc(c,x2,y2,21,ink,'#f6ffe9a8',2);
    plant(c,x,y,r.pair[0]);plant(c,x2,y2,r.pair[1]);
    if(r.lock)bar(c,x-20,y+17,40,8,r.lock/27,yellow);
  }
  top(c,bloom,r,r.turn+' / '+r.maxTurn+' PAIRS',r.merged+' BLOOMS');
}
