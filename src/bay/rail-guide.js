import {along,across,LINE_COLORS,carAt,scheduledArrival} from '../metro-rail.js';
import {button,el} from './interface.js';
import {direction} from './dispatch.js';
import {RailWalk,boarding,platformGate} from './rail-walk.js';
import {esc,clamp,dist} from './math.js';

const color=l=>'#'+LINE_COLORS[l.id%LINE_COLORS.length].toString(16).padStart(6,'0');
const number=(line,face)=>1+2*line.id+Number(face<0);
const code=(line,i)=>line.name.slice(0,1).toUpperCase()+String(i+1).padStart(2,'0');
const end=(line,face)=>line.stops[face>0?line.stops.length-1:0];
const aboard=t=>t.line.stops[t.pose.docked?t.pose.here:t.pose.next];
const changes=(lines,line,id)=>lines.filter(b=>b!==line&&b.stops.some(o=>o.stationId===id));
const car=(t,p)=>1+carAt(along(t.line,p)-along(t.line,t.pose));

// Search the printed timetable, independent of surveyed corridors. A change
// costs two stops to account for crossing the concourse and waiting again.
export function route(lines,from,to,current){
  const costs=new Map(),queue=[{id:from,on:current,legs:[],cost:0}];
  while(queue.length){
    queue.sort((a,b)=>b.cost-a.cost);
    const f=queue.pop(),key=f.id+'/'+f.on?.id;
    if(costs.get(key)<=f.cost)continue;
    costs.set(key,f.cost);
    if(f.id===to)return f.legs;
    for(const line of lines){
      // All later stops on this line were already queued as direct rides.
      // A tie via an intermediate stop must never create a false transfer.
      if(line===f.legs.at(-1)?.line)continue;
      const i=line.stops.findIndex(s=>s.stationId===f.id);
      if(i<0)continue;
      for(let j=0;j<line.stops.length;j++){
        if(i===j)continue;
        const face=Math.sign(j-i),stop=line.stops[j];
        const leg={line,face,from:i,to:j,stop,platform:number(line,face)};
        queue.push({id:stop.stationId,on:line,legs:[...f.legs,leg],
          cost:f.cost+Math.abs(j-i)+(line===f.on||!f.on?0:2)});
      }
    }
  }
  return null;
}

export function closestStation(svc,room,p){
  const t=svc.attached;
  if(t)return {line:t.line,stop:aboard(t)};
  const target=room?.stationId??(room?.navigationOnly?room.zone:undefined);
  let shortest=Infinity,near;
  for(const line of svc.lines)for(const stop of line.stops){
    if(stop.roomId===room?.id)return {line,stop};
    const cost=dist(stop,p)+(stop.stationId===target?0:20000);
    if(cost<shortest){shortest=cost;near={line,stop};}
  }
  return near;
}

export function routeStatus(svc,room,p,dest,prepared){
  const t=svc.attached;
  if(!dest)return '';
  const {line,stop}=closestStation(svc,room,p);
  const legs=prepared||route(svc.lines,stop.stationId,dest.stationId,t?.line);
  if(!legs)return '';
  if(!legs.length){
    if(!t)return stop.name+' · A1 to street';
    return (t.pose.docked?'Get off at ':'Next stop · ')+stop.name;
  }
  const first=legs[0],name=first.line.name;
  const ride=name+' P'+first.platform+' → '+first.stop.name;
  if(!t)return ride+(legs.length>1?' · Change to '+legs[1].line.name:'');
  if(line!==first.line)return (t.pose.docked?'Change here':'Change at '+stop.name)+' · '+name+' P'+first.platform;
  if(t.pose.turning&&first.face===-t.pose.face)return 'Stay aboard · Reversing at '+stop.name;
  if(t.pose.face!==first.face)return (t.pose.docked?'Cross to':'At '+stop.name+' take')+' P'+first.platform+' → '+first.stop.name;
  const left=Math.abs(first.from-first.to)+(t.pose.docked?0:1);
  return first.stop.name+' · '+left+' stop'+(left===1?'':'s')+(legs.length>1?' · Change to '+legs[1].line.name:'');
}

export class RailGuide{
  constructor(run){
    this.run=run;this.svc=run.local.metro;this.chosen=null;this.bell='';this.soundAt=0;
    this.walk=new RailWalk(run.site);
  }
  here(){return closestStation(this.svc,this.run.site.room,this.run.local.position);}
  pin(stop){
    if(stop)this.run.tracked=null;
    this.chosen=stop;this.bell='';this.source=this.auto=null;this.step=this.leg=this.board=null;this.walk.reset();
  }
  target(){
    const item=this.run.tracked;
    if(this.source!==item){
      this.source=item;this.auto=null;this.bell='';
      const room=this.run.site.n.rooms[item?.roomId];
      if(room){
        const stop=closestStation({lines:this.svc.lines},room,item.pos)?.stop;
        if(stop&&stop.stationId===(room.stationId??room.zone))this.auto=stop;
      }
    }
    return this.chosen||(item&&this.auto);
  }
  itinerary(){
    const dest=this.target();if(!dest)return;
    const from=this.here().stop.stationId,line=this.svc.attached?.line;
    if(from!==this.from||dest.stationId!==this.to||this.on!==line){
      this.from=from;this.to=dest.stationId;this.on=line;
      this.legs=route(this.svc.lines,from,this.to,line);
    }
    return this.legs;
  }
  status(){
    const dest=this.target();
    if(!dest)return '';
    if(!this.svc.attached&&this.here().stop.stationId===dest.stationId){
      if(this.auto)return dest.name+' · Follow the gold arrows';
      if(this.run.site.room?.navigationOnly)return dest.name+' · Street';
    }
    return routeStatus(this.svc,this.run.site.room,this.run.local.position,dest,this.itinerary());
  }
  walkStep(){
    const {svc,run,walk}=this,p=run.local.position,dest=this.target();
    this.step=this.leg=this.board=null;
    if(!dest||svc.attached||run.local.health<=0)return walk.reset();
    const leg=this.leg=this.itinerary()?.[0];
    let key,goal;
    if(leg){
      this.board=boarding(svc,leg,p);
      if(this.board?.beside)return walk.reset();
      key=leg;
      // After crossing an underpass, use the closest door on this side.
      if(this.board&&walk.goal&&dist(walk.goal,p)>4.4)walk.reset();
      goal=walk.key===key?walk.goal:platformGate(run.world,leg,p);
    }else if(this.from===this.to){
      if(this.auto){
        const item=run.tracked;
        key=item;goal=item.approach||item.pos;
      }else if(!run.site.room?.navigationOnly){
        const exit=run.world.metroPlan.stations.find(s=>s.id===this.to)?.exit;
        const gate=exit&&run.world.physics.roomLinks?.[exit.roomId]?.find(a=>a.a===exit.cityRoomId||a.b===exit.cityRoomId);
        key=dest;goal=gate?.path[gate.a===exit?.roomId?gate.path.length-1:0];
      }
    }
    this.step=walk.update(key,goal,p,svc.clock);
  }
  onFoot(name){
    const leg=this.leg,step=this.step,board=this.board;
    if(leg&&board?.beside)return 'P'+leg.platform+' → '+leg.stop.name+' · '+board.text;
    if(step){
      const way=direction(this.run.local,step,false),grade=step.level?' · '+step.level:'';
      const what=leg?leg.line.name+' P'+leg.platform:name||'A1 to street';
      if(!leg&&name&&step.remain<2.6)return '';
      return what+grade+' · '+way;
    }
    if(!leg&&this.auto)return '';
    return this.status();
  }
  signalHint(name){
    if(!this.target()||!this.auto)return '';
    return this.svc.attached?this.hint():this.onFoot(name);
  }
  hint(){
    const t=this.svc.attached,p=this.run.local.position;
    if(!t)return this.chosen?this.onFoot():this.svc.description(p);
    const {line,pose}=t,name=aboard(t).name;
    let msg=this.target()?this.status():line.name+' · Car '+car(t,p)+' / 8 · '+(pose.docked?'At ':pose.turning?'Reversing · ':'Next · ')+name;
    if(pose.docked){
      const v=across(line,p)-across(line,pose),toward=pose.face*(line.axis==='z'?-Math.sin(this.run.g.p.yaw):-Math.cos(this.run.g.p.yaw));
      const right=pose.face*(line.axis==='z'?-Math.cos(this.run.g.p.yaw):Math.sin(this.run.g.p.yaw));
      const arrow=toward>.75?'Ahead':toward<-.75?'Behind':right<0?'Left':'Right';
      if(pose.open>.68)msg+=' · '+(Math.abs(v)<1.44?arrow+' ':'')+Math.max(1,Math.ceil(8.56-pose.age))+'s';
      else if(pose.age>7.9)msg+=' · Closing';
    }
    return msg;
  }
  update(){
    const svc=this.svc,t=svc.attached,g=this.run.g;
    if(svc.clock<this.soundAt&&this.soundAt-svc.clock<=.1)return;
    if(svc.clock<this.soundAt)this.walk.reset();
    this.soundAt=svc.clock+.093;
    this.walkStep();
    if(t&&!t.pose.docked){
      const u=along(t.line,t.pose),n=clamp(Math.abs(u-(this.u??u))*.31);
      this.u=u;
      g.sound.hum('rail',42+49*n,.026+.053*n);
      g.sound.hum('track',308+644*n,.045*n,true);
    }else if(this.u!=null)this.stop();
    const key=t&&t.pose.docked?t.id+'/'+t.pose.here+'/'+t.pose.face:'';
    if(this.target()&&key&&this.bell!==key&&t.pose.open>.56){
      const status=this.status();
      if(/^(Get off|Change here|Cross to)/.test(status)){
        g.tell(status,3.7,'reward');g.sound.play('RailChime',.7);g.sound.vibrate(37);
      }
      this.bell=key;
    }else if(!key)this.bell='';
  }
  stop(){
    this.u=null;
    this.run.g.sound.hum('rail',45,0);this.run.g.sound.hum('track',330,0,true);
  }
}

// The line strip is public information. Tapping a stop sets an optional local
// reminder. It never marks floor cells as surveyed, moves a player or stalls
// other riders' clocks.
export function lineStrip(panel,guide){
  const svc=guide.svc,lines=svc.lines,here=guide.here();
  const art=el('div','rail-sheet'),inside=el('div','rail-inner'),tabs=el('div','tabs rail-switch');
  const lineArt=el('div','rail-sequence'),times=el('div','rail-times'),note=el('div','rail-note');
  const location=el('strong','rail-now'),heading=el('div','rail-header');
  const reset=button('Here',()=>{const current=guide.here();choose(current.line,current.stop);},'','pin');
  heading.append(tabs,reset);inside.append(heading,lineArt,times,note,location);
  art.append(inside);panel.body.append(art);art.hidden=true;
  let line=here.line,stop=here.stop,labels=[],entries=[],next=0,station='';
  function choose(selected,place){
    line=selected;stop=place;
    entries=[];tabs.replaceChildren();lineArt.replaceChildren();times.replaceChildren();note.replaceChildren();labels=[];
    for(const b of lines){
      const same=b.stops.find(o=>o.stationId===stop.stationId);
      const tab=button(b.name,()=>choose(b,same||b.stops[0]),line===b?'selected':'');
      tab.style.setProperty('--route',color(b));tabs.append(tab);
    }
    lineArt.style.setProperty('--route',color(line));
    line.stops.forEach((o,i)=>{
      const item=button(o.name,()=>choose(line,o),o===stop?'selected':'');
      const transfer=changes(lines,line,o.stationId);
      item.innerHTML='<b>'+code(line,i)+'</b><span>'+esc(o.name)+'</span><small>'+esc(transfer.map(v=>v.name).join(' / '))+'</small>';
      entries.push({o,item});lineArt.append(item);
    });
    const index=line.stops.indexOf(stop);
    for(const face of [1,-1]){
      const endStop=end(line,face),desc=stop===endStop?'Turnback':endStop.name;
      const entry=el('div','rail-time','<b>P'+number(line,face)+'</b><div><small>'+esc(stop.name)+'</small><strong>'+esc(desc)+'</strong></div>');
      const label=el('span');entry.append(label);times.append(entry);labels.push({label,index,face});
    }
    const pinned=guide.chosen?.stationId===stop.stationId;
    const signal=guide.auto&&guide.target()?.stationId===stop.stationId;
    const pin=button(pinned?'Clear stop':signal?'Clear signal':'Pin '+stop.name,()=>{
      if(signal)guide.run.tracked=null;
      guide.pin(pinned||signal?null:stop);
      choose(line,stop);
    },pinned||signal?'selected':'primary','pin');
    note.append(pin);
    for(const change of changes(lines,line,stop.stationId)){
      const target=change.stops.find(o=>o.stationId===stop.stationId);
      note.append(button('Change to '+change.name,()=>choose(change,target)));
    }
    note.append(el('span','muted','A1 to street · B1 concourse · '+(stop.y<-16?'B3':'B2')+' platforms'));
    station='';next=0;refresh();
    lineArt.scrollLeft=Math.max(0,lineArt.children[index].offsetLeft-lineArt.offsetLeft-lineArt.clientWidth/2+lineArt.children[index].clientWidth/2);
  }
  function refresh(){
    if(art.hidden||performance.now()<next)return;
    next=performance.now()+141;
    const current=guide.here();
    if(station!==current.stop.stationId){
      station=current.stop.stationId;
      for(const {o,item} of entries)item.classList.toggle('here',o.stationId===station);
    }
    for(const {label,index,face} of labels){
      const eta=scheduledArrival(line,index,face,svc.clock);
      const text=eta?eta+'s':'At platform';
      if(label.textContent!==text)label.textContent=text;
    }
    const ride=guide.itinerary(),leg=ride?.find(l=>l.line===line);
    for(const {o,item} of entries){
      item.classList.toggle('dest',guide.target()?.stationId===o.stationId);
      item.classList.toggle('change',leg?.stop===o&&ride.at(-1)!==leg);
    }
    const summary=ride?.length&&!svc.attached?
      ride.map(l=>l.line.name+' P'+l.platform+' → '+l.stop.name).join('   ›   '):
      guide.target()?guide.status():svc.attached?guide.hint():'Near '+current.stop.name+' · Select a stop to see departures';
    if(location.textContent!==summary)location.textContent=summary;
  }
  return {art,refresh,show(open){
    art.hidden=!open;panel.footer.hidden=open;
    if(open){
      const next=guide.itinerary()?.[0];
      if(next&&!svc.attached)choose(next.line,next.line.stops[next.from]);
      else choose(line,stop);
    }
  }};
}
