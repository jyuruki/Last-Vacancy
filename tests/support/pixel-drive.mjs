import {courses,curve} from '../../src/bay/pixel/circuit.js';
import {clamp} from '../../src/bay/math.js';

export function steerCircuit(r){
  const c=courses[r.opt[0]],k=curve(c,r.d+3);
  const drift=Math.abs(k)>.29&&r.v>17;
  const steer=clamp(k*(r.v/36.5)**2*(drift?.528:.68)-r.x*2-r.vx*.066,-1,1);
  const use=r.slot===1||r.slot===0&&Math.abs(k)<.15&&!r.boost;
  return {held:+drift,x:steer,up:!drift&&r.charge?1:0,hit:use?4:0};
}

import {moveInfo} from '../../src/bay/pixel/third.js';

export function spar(r){
  const [a,b]=r.p,d=Math.abs(a.x-b.x),x=Math.sign(b.x-a.x);
  if(r.rest||r.ready)return;
  if(b.attack&&d<205&&b.frame>=moveInfo(b)[0]-4&&b.frame<moveInfo(b)[0]+2)return {held:4};
  if(a.meter>=100&&(d<180||a.hero===2))return {hit:8};
  if(b.stun>12&&d<194||b.guard>7&&d<196)return {hit:2};
  return {held:d<142?1:0,x};
}

import {stock} from '../../src/bay/pixel/little.js';

export function evade(r){
  if(r.phase==='shop'){
    const list=stock(r);
    const buy=[0,3,1,2,5].find(i=>!list[i].full&&list[i].cost<=r.cash)??6;
    return {hit:[1,2,4,8,16,32,128][buy]};
  }
  const p=r.p;
  let danger=0,x=(p.x-480)*-.007,y=(p.y-300)*-.015;
  for(const e of r.enemies){
    if(e.delay>20)continue;
    const d=Math.hypot(e.x-p.x,e.y-p.y);
    if(d<55)danger++;
    x+=(p.x-e.x)*820/(d+3)**2;y+=(p.y-e.y)*820/(d+3)**2;
  }
  return {held:1,x,y,hit:danger&&r.t%8===0?4:0};
}

import {exits} from '../../src/bay/pixel/deep.js';
import {gap,unit,seek} from '../../src/bay/pixel/arena.js';

export function descend(r,extras=true){
  if(r.phase==='reward'){
    const n=r.options.indexOf([0,4,1,5,2,3].find(i=>r.options.includes(i)));
    return {hit:1<<n};
  }
  const p=r.p;
  let target,hit=0,held=0;
  if(r.foes.length){
    target=r.foes.reduce((b,e)=>gap(e,p)<gap(b,p)?e:b);
    if(p.charge>=100&&gap(target,p)<142)hit=2;
    if(target.wind>0&&target.wind<7&&gap(target,p)<116&&!p.ready)hit|=4;
    if(gap(target,p)<p.length+23)held=1;
    if(gap(target,p)<p.length-9&&!(hit&4))return {held,hit};
  }else if(r.chest)target=r.chest;
  else{
    const desired=!r.room?(!r.key?1:extras&&!r.seen[2]?2:3):r.room===3?4:0;
    target=exits(r).find(q=>q.dest===desired);
  }
  const probe={...p};
  // Use a separate nav cache so the policy only affects the raw controls.
  const proxy={field:{...r.field}};
  seek(proxy,probe,target,1);
  const v=unit(probe.x-p.x,probe.y-p.y);
  return {...v,held,hit};
}

import {flight,track} from '../../src/bay/pixel/signal.js';

export function lead(b,r){
  let x=b.x,y=b.y;
  for(let i=1;i<=Math.min(flight(b.lane),r.clock);i++){
    const p=track(b,b.age+i,r.opt[0]);x+=p.x;y=p.y;
  }
  return [Math.round(x),Math.round(y)];
}
export function paint(r,crew=false,follow=true){
  if(r.cool||r.reload||r.t%21)return;
  if(!r.ammo)return {hit:2};
  const b=r.boats.find(b=>b.crew===crew&&!b.fall&&b.x>122&&b.x<814);
  if(!b)return;
  const [x,y]=follow?lead(b,r):[b.x,b.y];
  return {points:[[1,2,x,y],[3,2,x,y]]};
}

import {charts,laneX,ribbonX,tapY} from '../../src/bay/pixel/charts.js';
export function syncChart(r,offset=0,slide=true,hold=true){
  const points=[],chart=charts[r.opt[0]];
  for(const q of chart.notes){
    const start=Math.round(q.at*.06),tail=Math.round(q.until*.06),t=r.t+1;
    if(t<start||t>tail+1)continue;
    const x=q.dial?ribbonX(q,slide?t/.06:q.at):laneX[q.lane];
    const y=q.lane>=4&&!q.dial?467:tapY;
    if(t===start){
      points.push([1,q.side,x,y,offset+(q.at-start/.06)]);
      if(start===tail||!hold)points.push([3,q.side,x,y,offset]);
    }else if(t===tail+1)points.push([3,q.side,x,y,0]);
    else if(q.dial)points.push([2,q.side,x,y,0]);
  }
  return {points};
}

import {cells,cols,rows,blooms,landing} from '../../src/bay/pixel/bloom.js';

export function arrange(){
  let turn=-1,plan=null;
  return r=>{
    if(r.phase!=='fall')return;
    if(turn!==r.turn){
      turn=r.turn;plan=null;
      for(let rot=0;rot<4;rot++)for(let x=0;x<cols;x++){
        const y=rot===3?1:0;
        if(!cells(x,y,rot).every(([i,j])=>i>=0&&i<cols&&j>=0&&j<rows&&!r.board[j*cols+i]))continue;
        const loc=landing({...r,x,y,rot});
        const board=r.board.slice();let score=0;
        for(const [i,n] of loc.entries()){
          const v=r.pair[i];board[n]=v;
          score+=Math.floor(n/cols)*1.35;
          for(const j of [n-1,n+1,n-cols,n+cols])if(board[j]===v&&Math.abs(n%cols-j%cols)<2)score+=6;
        }
        for(const m of blooms(board))score+=35+m.v*12;
        if(!plan||plan.score<score)plan={score,rot,x};
      }
    }
    if(!plan||r.tick>12)return {hit:1};
    if(r.rot!==plan.rot)return {hit:2};
    const dx=plan.x-r.x;
    if(dx)return {points:[[1,3,477,236],[2,3,477+48*dx,241],[3,3,477+48*dx,241]]};
    return {hit:1};
  };
}

import {options,playTurn,manoeuvre,port} from '../../src/bay/pixel/tug.js';
function valueTurn(board,v){
  const b=v.after;
  return (b.hp-board.hp)*17+(b.hull-board.hull)*4+v.lost.length*7.5+v.blocked+
    v.crossfire*4+(v.shove?.54:0)+(!b.hull||!b.hp?-1000:0);
}
export function captain(r){
  if(r.phase!=='plan')return;
  let choice=-1,best=-Infinity;
  for(const k of options(r.board)){
    const v=playTurn(r.board,k);
    let score=valueTurn(r.board,v);
    if(r.turn<4&&v.after.ships.length){
      const b=manoeuvre(v.after,r.tide,r.turn);
      score+=.8*Math.max(...options(b).map(n=>valueTurn(b,playTurn(b,n))));
    }
    if(score>best){choice=k;best=score;}
  }
  if(choice===r.board.tug)return {hit:2};
  if(choice===r.pick)return {hit:1};
  const [x,y]=port(choice);
  return {points:[[1,0,x,y],[3,0,x,y]]};
}

import {breeze,launchParcel,fall,postAt} from '../../src/bay/pixel/mail.js';

export function airman(r,readWind=true){
  const spot=r.route[r.index],target=spot.h;
  const y=clamp((target-r.y-r.vy*5)/17,-1,1);
  const x=r.index%3===1?-.36:.51;
  if(r.bag||r.settle)return {x,y};
  const b=launchParcel(r);
  for(let i=1;i<=135;i++){
    const t=r.t+i;
    fall(b,readWind?breeze(spot,t,r.opt[0]):0);
    const p=postAt(spot,t);
    if(b.y>=p.y){
      return {x,y,hit:+(b.x>=p.x-5)};
    }
  }
  return {x,y};
}

import {descend as descendBlock,swing} from '../../src/bay/pixel/stack.js';
export function shiftError(r,k=1){
  const f=swing(r,r.clock+k);f.vx*=.623;f.dy=0;
  while(f.y<324)descendBlock(f,r.wind);
  return (f.x-r.floor.mid)*r.floor.direction;
}
export function buildHigh(r){
  if(r.phase!=='swing')return;
  const diff=shiftError(r);
  return {hit:+(diff>=-4&&diff<15)};
}

export function lunarPilot(r){
  if(!['flight','orbit'].includes(r.phase))return;
  const p=r.p,dx=r.pad.x-p.x,dy=r.pad.y-21-p.y;
  const vx=clamp(dx*1.8,-83,83),vy=Math.abs(dx)>106?Math.min(33,(214-p.y)*1.55):clamp(dy*1.5,9,61);
  const x=clamp((vx-p.vx)*.071,-1,1);
  const active=p.vy+1.5>vy;
  return {x,held:+active,hit:active&&p.power<.168?1:0};
}

export function volley(r){
  if(r.phase==='serve')return {hit:1};
  if(!r.balls.length||r.phase==='lost')return null;
  const hits=r.balls.filter(b=>b.dy>0&&b.y<436).map(b=>{
    const t=(436-b.y)/b.dy;
    return {t,x:841-Math.abs((((b.x-119+t*b.dx)%1444)+1444)%1444-722)};
  }).sort((a,b)=>a.t-b.t);
  const intercept=hits[0]||{t:Infinity,x:r.paddle};
  const options=r.wall.filter(b=>b.hp).sort((a,b)=>b.y-a.y||Math.abs(intercept.x-a.x)-Math.abs(intercept.x-b.x));
  if(!options.length)return;
  let dest=intercept.x;
  const target=options[0];
  const slope=Math.atan2(target.x-dest,415-target.y);
  dest=dest-clamp(slope/1.101,-.721,.721)*(r.w*.5+9);
  let hit=0;
  if(intercept.t>22){
    const item=r.prizes.find(v=>v.y>=401&&v.y<=459&&Math.abs(v.x-r.paddle)<r.w/2+134);
    if(item)dest=item.x;
    else if(r.charge>=100){
      dest=target.x+(target.x<480?1:-1)*r.w*.374;
      if(Math.abs(r.paddle-dest)<29)hit=1;
    }else if(!hits.length)dest=r.balls[0].x;
  }
  return {hit,points:Math.abs(dest-r.aim)>1?[[1,5,dest,416],[3,5,dest,416]]:[]};
}
