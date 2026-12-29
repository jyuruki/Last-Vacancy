import {clamp} from '../math.js';
import {button} from '../interface.js';
import {held,cue,burst,end} from './core.js';
import {charts,laneX,tapLane,sideOf,tapY,dialX,dialPos,ribbonX} from './charts.js';
import {RhythmClock,calibration} from './metronome.js';
import {standard,touchLanes} from './lanes.js';
import {bar,disc,grad,line,path,rect,shine,txt,top,big,arc,ice,pink,paper,mint,yellow,ink} from './art.js';

const grades=['','Hold','Perfect','Great','Good','Miss','Break'];
const points=[0,0,100,81,53,0,0];
const marks=[paper,ice,yellow,mint,ice,pink,pink];
const colors=[ice,'#ff80ca'];
const keys=['D','F','J','K','C','N'];
const tolerance=151;
const ms=t=>1000*t/60;

function bind(code){
  const k=keys.indexOf(code.replace('Key',''));
  if(k>=0&&code.startsWith('Key'))return 'lane-'+k;
  return ({KeyA:'main',KeyS:'second',KeyL:'alt',Semicolon:'extra'})[code];
}
export const crossfade={
  id:'cross',number:10,name:'Crossfade',colors:['#69e8ff','#ff91d6','#3d2473'],
  blurb:'Four taps, two FX, two dials',
  tips:['Tap the four pads on the line. Use the wide FX pads for gold. Keep holds down until the tail clears.',
    'Slide the blue or pink dial along its ribbon. One thumb per side. Play to the click and beat flashes.'],
  control:'direct',touchSlots:4,touchLayout:touchLanes,keys:()=>[],options:[{label:'Chart',values:charts.map(q=>q.name+' '+q.bpm)}],
  configure:(g,p,opt,back)=>p.footer.append(button('Sync',()=>calibration(g,back),'','wave')),
  audio:player=>new RhythmClock(player),
  keyMap:bind,
  keyboard(player,key,phase,at){
    if(!key?.startsWith('lane-'))return false;
    const n=Number(key.at(-1));
    player.queuePoint(phase,n+4,laneX[n],n<4?tapY:475,at);return true;
  },
  init(r){
    const chart=charts[r.opt[0]];
    Object.assign(r,{status:chart.notes.map(()=>0),head:0,resolved:0,touches:{},active:[],
      perfect:0,great:0,good:0,miss:0,total:0,max:0,chain:0,grade:[null,null],
      pads:[0,0,0,0,0,0],dial:[.5,.5],holds:0,slides:0});
  },
  step,draw,
  attract(r){
    const chart=charts[r.opt[0]],first=chart.notes.find(q=>q.dial);
    r.t=Math.floor((first.at-210)*.06);r.head=first.id;
    r.dial[first.side]=first.shape[0];r.chain=17;
  }
};
function feel(r,q,g,t){
  const color=q.dial?colors[q.side]:q.lane>=4?yellow:paper;
  r.grade[q.side]={name:g===1&&q.dial?'Slide':grades[g],t:r.t,col:g===1?color:marks[g],diff:t-q.at};
  if(g>4){cue(r,'drawer',.19,.936);return;}
  const x=q.dial?ribbonX(q,t):laneX[q.lane];
  burst(r,x,tapY-6,color,g===2?10:5,3,.07,17);
  cue(r,q.dial?'swish':q.lane>=4?'bounce':'tap',q.dial?.344:.49,(q.lane>=4?.894:1.22),g===2?4:0);
}
function judge(r,q,g,t){
  if(r.status[q.id]>1)return;
  r.status[q.id]=g;r.resolved++;
  if(g===2)r.perfect++;
  if(g===3)r.great++;
  if(g===4)r.good++;
  if(g>4){r.chain=0;r.miss++;}
  else{
    if(q.hold)r.holds++;
    if(q.dial)r.slides++;
    r.chain++;r.max=Math.max(r.max,r.chain);
  }
  r.total+=points[g];
  r.score=Math.round(1000000*r.total/(r.status.length*100));
  feel(r,q,g,t);
}
function capture(r,q,id,x,t){
  const d=Math.abs(q.at-t);
  const g=d<=46?2:d<=92?3:4;
  if(!q.dial)r.pads[q.lane]=9;
  if(q.hold||q.dial){
    r.status[q.id]=1;r.active.push({n:q.id,id,x,g,ok:0,polls:0,high:x,low:x});
    feel(r,q,1,t);
    if(q.dial)r.dial[q.side]=dialPos(q.side,x);
  }else judge(r,q,g,t);
}
function down(r,chart,id,x,y,t){
  const lane=tapLane(x,y),side=sideOf(lane);
  if(r.touches[id])return;
  r.touches[id]={x,y,lane};
  if(r.active.some(a=>r.status[a.n]===1&&chart.notes[a.n].side===side))return;
  let best=Infinity,pick;
  for(let i=r.head;i<chart.notes.length;i++){
    const q=chart.notes[i],d=Math.abs(q.at-t);
    if(q.at>t+tolerance)break;
    if(d>tolerance||d>=best||r.status[i]||q.side!==side)continue;
    if(q.dial?Math.abs(ribbonX(q,q.at)-x)>101:q.lane!==lane)continue;
    pick=q;best=d;
  }
  if(pick)capture(r,pick,id,x,t);
  else r.pads[lane]=6;
}
function markHold(r,a,q,t,cancel=false){
  const grace=q.dial?121:105;
  let g=a.g;
  if(cancel||t<q.until-grace)g=6;
  else if(q.dial){
    const ratio=a.ok/Math.max(1,a.polls),span=a.high-a.low;
    if(span<92||ratio<.623)g=6;
    else if(ratio<.763)g=Math.max(4,g);
    else if(ratio<.93)g=Math.max(3,g);
  }else if(t<q.until-58)g=Math.max(g,3);
  judge(r,q,g,t);
}
function touch(r,chart,op,id,x,y,t){
  if(op===1){down(r,chart,id,x,y,t);return;}
  const finger=r.touches[id];
  if(!finger)return;
  if(op===2){finger.x=x;finger.y=y;return;}
  delete r.touches[id];
  for(const a of r.active){
    if(a.id!==id||r.status[a.n]!==1)continue;
    markHold(r,a,chart.notes[a.n],chart.notes[a.n].dial?t:Math.min(t,chart.notes[a.n].until),op===4);
  }
}
function driveKeys(r,chart,u,now){
  for(let side=0;side<2;side++){
    const d=side?+held(u,'extra')-+held(u,'alt'):+held(u,'second')-+held(u,'main');
    const id=10+side;
    if(d){
      r.dial[side]=clamp(r.dial[side]+d*.0271);
      const x=dialX(side,r.dial[side]);
      r.touches[id]={x,y:tapY,lane:6+side};
      if(!r.active.some(a=>a.id===id)){
        for(let i=r.head;i<chart.notes.length;i++){
          const q=chart.notes[i];
          if(q.at>now+50)break;
          if(!r.status[i]&&q.dial&&side===q.side&&Math.abs(q.at-now)<=tolerance&&Math.abs(ribbonX(q,q.at)-x)<=100){
            capture(r,q,id,x,now);break;
          }
        }
      }
    }else if(!r.active.some(a=>a.id===id))delete r.touches[id];
  }
}
function step(r,u){
  const chart=charts[r.opt[0]],now=ms(r.t);
  for(let i=0;i<6;i++)if(r.pads[i])r.pads[i]--;
  driveKeys(r,chart,u,now);
  for(const [op,id,x,y,bias] of u.points)touch(r,chart,op,id,x,y,now+bias);
  for(const a of r.active){
    if(r.status[a.n]!==1)continue;
    const q=chart.notes[a.n],finger=r.touches[a.id];
    if(!finger){judge(r,q,6,now);continue;}
    if(q.dial){
      const x=finger.x;
      a.x=x;a.high=Math.max(a.high,x);a.low=Math.min(a.low,x);
      r.dial[q.side]=dialPos(q.side,x);
      if(now>=q.at&&now<=q.until){
        a.polls++;
        if(Math.abs(ribbonX(q,now)-x)<64)a.ok++;
      }
    }else r.pads[q.lane]=7;
    if(now>=q.until)markHold(r,a,q,now);
  }
  r.active=r.active.filter(a=>r.status[a.n]===1);
  for(let i=r.head;i<chart.notes.length;i++){
    const q=chart.notes[i];if(q.at>=now-219)break;
    if(!r.status[i])judge(r,q,5,now);
  }
  while(r.status[r.head]>=2)r.head++;
  if(now>=chart.length){
    const accuracy=r.score/10000,won=accuracy>=67;
    const title=accuracy===100?'Perfect sync':won?(r.miss?'Chart clear':'Full chain'):'Try the beat again';
    end(r,won,title,accuracy.toFixed(1)+'%  ·  '+r.perfect+' perfect  ·  '+r.miss+' missed  ·  Best chain '+r.max,
      Math.max(0,Math.floor((accuracy-19)*.47)+(won?9+r.opt[0]*6:0)+(!r.miss?9:0)));
  }
}

const leftEdge=88,rightEdge=872;
const X=(d,x,y)=>480+(x-480)*clamp(1-(d.line-y)*.2/d.rise,.685,1);
const Y=(d,q,t,lead)=>d.line-(q-t)*d.rise/lead;
function span(c,d,x,a,b,w,col){
  path(c,[X(d,x-w,a),a,X(d,x+w,a),a,X(d,x+w,b),b,X(d,x-w,b),b],col);
}
function film(c,d,r,t,chart){
  const pulse=1-clamp((t%chart.beat)/194);
  const hit=d.line,roof=d.head;
  rect(c,0,0,960,d.height,grad(c,'#110e37','#411948',0,d.height));
  const amount=clamp(t/chart.length);
  for(let i=0;i<2;i++){
    const shift=i?1:-1,x=i?916:44,col=colors[i];
    for(let j=0;j<22;j++){
      const y=hit-d.rise*j/23;
      const w=12+Math.abs(26*Math.sin((t/1000)*4+i*5+j*.22)*Math.cos(12*j+t/661))+pulse*17;
      const h=d.rise/43;
      rect(c,x-w*.5,y-h/2,w,h,j<amount*22?col:'#46336b',4);
    }
    path(c,[480+shift*416,hit+32,480+shift*368,roof+d.rise*.33,480+shift*313,roof],null,col+'43',3);
    shine(c,x,hit,98,col,.31*pulse);
  }
  c.save();c.beginPath();c.rect(0,roof,960,hit-roof+1);c.clip();
  for(let i=0;i<4;i++){
    const col=i%2?'#211840':'#161638';
    span(c,d,laneX[i],roof-2,hit+1,93,col);
    if(r.pads[i])span(c,d,laneX[i],roof-2,hit,91,colors[sideOf(i)]+'27');
  }
  for(let i=Math.floor(t/chart.beat);i<Math.ceil((t+chart.lead)/chart.beat);i++){
    const y=Y(d,i*chart.beat,t,chart.lead);
    line(c,X(d,leftEdge,y),y,X(d,rightEdge,y),y,i%4?'#59497c':'#9789c9',i%4?1.6:3.1);
  }
  for(const q of [leftEdge,274,460,500,686,rightEdge]){
    line(c,X(d,q,roof),roof,q,hit,q===274||q===686?'#685480':q<480?ice:pink,q===274||q===686?2:3.8);
  }
  c.restore();
  rect(c,leftEdge-8,hit-6,rightEdge-leftEdge+16,13,ink,5);
  rect(c,leftEdge-6,hit-4,rightEdge-leftEdge+12,8,pulse>.561?paper:mint,4);
  for(let i=0;i<6;i++){
    const wide=i>=4,side=sideOf(i),x=laneX[i],col=wide?yellow:colors[side];
    const w=wide?366:179,y=wide?d.wideY:d.top,h=wide?d.wide:d.pad,cy=y+h*.5;
    const active=r.pads[i]>0;
    rect(c,x-w/2,y,w,h,active?col:wide?'#523452':'#202046',13,col,2.7);
    const text=active?ink:col;
    if(wide){
      txt(c,'FX',x,cy,33*d.note,text);
      for(const dx of [-1,1])for(let j=0;j<4;j++){
        const loc=x+dx*(65+19*j),k=14*d.note;
        line(c,loc-dx*6,cy+k,loc+dx*5,cy-k,text,6);
      }
    }else{
      const k=15*d.note;
      path(c,[x-k,cy+k*.41,x,cy-k*.41,x+k,cy+k*.41],null,text,5*d.note,false);
    }
    if(!d.touch)txt(c,keys[i],x+w*.5-20,cy,17,text,'right',920);
  }
  for(const side of [0,1]){
    const x=side?919:41,y=d.wideY+d.wide*.5,col=colors[side],a=r.dial[side]*4.69+.78;
    disc(c,x,y,32,ink,col,3);
    arc(c,x,y,24,.78,a,col,5,true);
    line(c,x,y,x+19*Math.cos(a),y+19*Math.sin(a),paper,5);
    if(!d.touch)txt(c,side?'L  ;':'A  S',x,y-54,18,col);
  }
  if(t<chart.beat*3.5){
    const n=4-Math.floor(t/chart.beat);
    big(c,n,480,roof+d.rise*.5,(61+11*pulse)*d.note,paper);
  }
}
function note(c,d,q,t,lead,active){
  const y=active?d.line:Y(d,q.at,t,lead);
  const x=laneX[q.lane],wide=q.lane>=4,sz=wide?165:71,col=wide?yellow:colors[q.side];
  const eq=(X(d,x+sz,y)-X(d,x-sz,y))*.5,cx=X(d,x,y),k=d.note;
  if(q.hold){
    const head=Y(d,q.until,t,lead);
    span(c,d,x,head,y,sz*.768,col+'8c');
    span(c,d,x,head,y,sz*.471,col+'71');
    line(c,X(d,x-sz*.658,head),head,X(d,x+sz*.658,head),head,col,7*k);
  }
  rect(c,cx-eq,y-12*k,eq*2,24*k,col,8,ink,3);
  rect(c,cx-eq*.914,y-8*k,eq*1.828,6*k,paper,3);
  if(wide)txt(c,'FX',cx,y+1,19*k,ink);
  else if(q.hold)path(c,[cx-12*k,y+5*k,cx,y-4*k,cx+12*k,y+5*k],null,ink,3*k);
}
function ribbon(c,d,q,r,t,lead,active,showPad){
  const col=colors[q.side],w=q.side?pink:ice;
  const from=Math.max(t,q.at),to=Math.min(t+lead+102,q.until);
  if(to<from)return;
  const points=[],n=Math.max(2,Math.ceil((to-from)/34));
  for(let i=0;i<=n;i++){
    const moment=from+i/n*(to-from),y=Y(d,moment,t,lead);
    points.push(X(d,ribbonX(q,moment),y),y);
  }
  path(c,points,null,ink,42,false);
  path(c,points,null,w+'b6',34,false);
  path(c,points,null,paper,4,false);
  const y=points[1],x=points[0];
  disc(c,x,y,26,col,ink,3);
  path(c,[x-13,y,x+13,y],null,ink,4,false);
  for(const dx of [-1,1])path(c,[x+dx*7,y-7,x+dx*15,y,x+dx*7,y+7],null,ink,3,false);
  if(showPad&&q.at<t+397){
    const cursor=active?dialX(q.side,r.dial[q.side]):ribbonX(q,q.at);
    const at=q.side===1?686:274,side=q.side,cy=d.top+d.pad/2;
    rect(c,at-183,d.top,366,d.pad,'#121231',13,col,3);
    line(c,dialX(side,0),cy,dialX(side,1),cy,'#695789',6);
    const target=ribbonX(q,t);
    line(c,clamp(target-57,at-158,at+158),cy,clamp(target+57,at-158,at+158),cy,col,14*d.note);
    const radius=clamp(d.pad*.385,19,32);
    disc(c,cursor,cy,radius,col,ink,4);disc(c,cursor,cy,radius*.4,ink,paper,3);
    line(c,cursor,cy-radius,cursor,d.line-14,col,4);
    if(!active)txt(c,'Slide',at+(cursor>at?-80:80),cy,24*d.note,paper);
  }
}
function draw(c,r,local={}){
  const chart=charts[r.opt[0]],t=ms(r.t),d=local.projection||standard;
  film(c,d,r,t,chart);
  let far=r.head;
  const first=[-1,-1];
  while(far<chart.notes.length&&chart.notes[far].at<=t+chart.lead+165){
    const q=chart.notes[far];
    if(first[q.side]<0&&r.status[far]<2)first[q.side]=far;
    far++;
  }
  for(let i=far-1;i>=r.head;i--){
    const q=chart.notes[i],state=r.status[i];
    if(state>1)continue;
    if(q.dial)ribbon(c,d,q,r,t,chart.lead,state===1,i===first[q.side]);
    else if(q.at>t-167||state===1)note(c,d,q,t,chart.lead,state===1);
  }
  for(let side=0;side<2;side++){
    const g=r.grade[side];
    if(!g||r.t-g.t>=27)continue;
    const f=(r.t-g.t)/27;
    c.save();c.globalAlpha=clamp((1-f)*2.5);
    const x=side?779:181;
    big(c,g.name,x,d.line-(57+f*31)*d.note,25*d.note,g.col,178);c.restore();
  }
  if(d.head>59){
    rect(c,0,0,960,d.head,'#0a152bf6');
    txt(c,chart.name+'  ·  '+chart.bpm,30,44,34,ice,'left',900,270);
    txt(c,r.chain+' CHAIN',480,44,34,colors[1],'center',900,292);
    txt(c,String(r.score).padStart(6,'0'),930,44,40,paper,'right',990,247);
  }else top(c,crossfade,r,chart.name+'  ·  '+chart.bpm,r.chain+' CHAIN');
  bar(c,0,d.head-4,960,8,t/chart.length,yellow,'#4b3f72');
}
