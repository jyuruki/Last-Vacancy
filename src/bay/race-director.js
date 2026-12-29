import {car,park,canPark,parked,models,surface} from './driving.js';
import {ghostOpacity,junctionSigns,markerPose,paceNote} from './race-guidance.js';
import {courses,gridSlot,entrant,advance,standing,prize,lastValid,raceKey,targets,watchTime,saveTime,Trace,startLine} from './rally.js';
import {fail,success} from './net.js';
import {clamp,dist,id,offset,money} from './math.js';
import {group,box,cyl,rod,label,bake,lit} from './kit.js';
import {brass,cream,ink,pine} from './props.js';
import {line,button,bodyText,title} from './interface.js';
import {finishCard,startCards} from './race-card.js';
import {splitTime} from './race-score.js';
import {carArt} from './car-art.js';

const seatClear=c=>!Object.keys(c.steps||{}).length;
const pose=c=>({x:c.x,y:c.y,z:c.z});
const place=n=>n+['','st','nd','rd','th'][n];
const lightColors=['#ff684c','#ff9755','#ffcd74','#99f4b5'];
const routeLight=['#ffb43d','#4cf1c8'];

export class RaceDirector{
  constructor(fleet){
    this.fleet=fleet;this.g=fleet.g;this.run=null;this.local=null;this.markers=[];this.finishes=new Map();
    const net=this.g.net;
    net.handle('race',(actor,o)=>this.request(actor,o));
    net.grant('race',(p,result)=>{
      const fresh=saveTime(p,result),trace=this.finishes.get(result.race)||(this.local?.id===result.race?this.local:null);
      if(trace?.record&&trace.key===raceKey(result.course,result.type)&&result.time<600){
        trace.granted=true;
        if(fresh){
          trace.tape.add(trace.c,result.time);
          p.garage.ghosts[trace.key]={time:result.time,data:trace.tape.encode(result.time)};
        }
      }
      this.finishes.delete(result.race);
      p.stats.races=(p.stats.races||0)+1;
    });
    net.on('raceInvite',o=>{if(this.g.s.id!==o.id)this.g.tell(o.name+' opened '+courses[o.course].name+' · Join in a vehicle',3.3);});
  }
  find(id=this.g.s.id){return this.run?.entries.find(e=>e.id===id&&!e.quit);}
  racer(c){const e=this.find(c.driver);return e?.car===c.id&&!e.finish?e:null;}
  locked(c){return !!this.racer(c)&&(this.run.state==='grid'||this.run.time<0);}
  request(actor,o){
    const c=this.fleet.occupied(actor.id),e=this.find(actor.id),r=this.run;
    if(!c||c.driver!==actor.id||actor.space!=='town')return fail('Take the driver’s seat first');
    if(o.cmd==='quit'&&e&&!e.finish){this.withdraw(actor.id);return success();}
    if(!parked(c)||!seatClear(c))return fail('Come to a full stop first');
    if(o.cmd==='start'){
      if(!r||r.state!=='grid'||r.owner!==actor.id)return fail('Only the organiser can start');
      if(r.entries.length<2)return fail('Wait for another driver to join');
      return this.start();
    }
    if(o.cmd==='join'){
      if(!r||r.state!=='grid'||!r.shared||r.entries.length>=4||e)return fail('Grid closed');
      r.entries.push(entrant(actor.id,actor.name,c));return success();
    }
    if(o.cmd!=='open'||!Object.hasOwn(courses,o.course))return fail('Choose a course');
    if(r&&r.state!=='done')return fail('A race is already open');
    const shared=!!o.shared&&this.g.net.active;
    this.run={id:id(),owner:actor.id,shared,course:o.course,entries:[entrant(actor.id,actor.name,c)],state:'grid',time:-3,size:0};
    if(!shared){
      const result=this.start();if(!result.ok)this.run=null;return result;
    }
    this.g.net.event('raceInvite',{id:actor.id,name:actor.name,course:o.course});
    return success();
  }
  start(){
    const r=this.run,f=this.fleet,env=f.environment(),roster=r.entries;
    const cars=roster.map(e=>f.byId(e.car));
    if(!cars.every((c,i)=>c&&parked(c)&&seatClear(c)&&c.driver===roster[i].id))return fail('A driver is still getting ready');
    const staging={...env,cars:env.cars.filter(c=>!cars.includes(c)),people:env.people.filter(p=>!cars.includes(f.occupied(p.id)))};
    for(const [i,c] of cars.entries()){
      const p=gridSlot(i,cars.length);
      if(!canPark(c,p,staging))return fail('Start is blocked · clear the harbour line');
    }
    r.size=cars.length;r.state='lights';r.time=-3.08;
    for(const [i,c] of cars.entries()){
      roster[i].rank=i+1;
      park(c,gridSlot(i,cars.length));f.anchorSeats(c);
    }
    return success();
  }
  withdraw(id){
    const e=this.find(id),r=this.run;
    if(!r||!e||e.finish||this.received===r)return;
    if(r.state==='grid'){
      r.entries=r.entries.filter(v=>v!==e);
      if(!r.entries.length)this.run=null;
      else if(r.owner===id)r.owner=r.entries[0].id;
    }else{
      e.quit=true;
      this.settle();
    }
  }
  recover(c){
    const e=this.racer(c),r=this.run;
    if(!e||r.time<0||r.state!=='go')return fail('Wait for green');
    const q=e.n?lastValid(courses[r.course],e):gridSlot(r.entries.indexOf(e),r.size),env=this.fleet.environment();
    for(const ahead of [0,-2.03,-4.27])for(const side of [0,2.49,-2.49,4.537,-4.537]){
      const p={...offset(q,q.yaw,side,ahead),yaw:q.yaw};
      if(!canPark(c,p,env))continue;
      park(c,p);e.penalty+=2;this.fleet.anchorSeats(c);
      return success({penalty:2});
    }
    return fail('Checkpoint blocked · try again in a moment');
  }
  before(){
    const r=this.run;
    if(!r||r.state!=='go')return;
    for(const e of r.entries)if(!e.finish&&!e.quit){
      const c=this.fleet.byId(e.car);
      if(!c||c.driver!==e.id){this.withdraw(e.id);continue;}
      e.prev=pose(c);
    }
  }
  tick(dt){
    const r=this.run;
    if(!r||r.state==='done'||r.state==='grid')return;
    if(this.g.net.guest){r.time+=dt;return;}
    if(r.time<0){
      r.time+=dt;
      if(r.time>=0){r.state='go';r.time=0;}
      return;
    }
    const course=courses[r.course];
    for(const e of r.entries)if(!e.quit&&!e.finish){
      const c=this.fleet.byId(e.car);
      if(c&&e.prev)advance(course,e,e.prev,c,r.time,dt);
      e.time=r.time+dt+e.penalty;
    }
    r.time+=dt;
    this.settle();
  }
  settle(){
    const r=this.run;
    if(!r||r===this.received||this.g.net.guest)return;
    const course=courses[r.course];
    const running=r.entries.filter(e=>!e.quit).sort((a,b)=>
      standing(course,b,this.fleet.byId(b.car))-standing(course,a,this.fleet.byId(a.car))||
      (a.finish&&b.finish?b.penalty-a.penalty:0));
    // A driver who crossed first with a recovery may still be beaten by an
    // unpenalised car. Only pay ranks that cannot change, even if someone
    // disconnects, ties at the millisecond or withdraws during this window.
    let earliest=Infinity;
    for(const e of running)if(!e.finish)earliest=Math.min(earliest,r.time+e.penalty);
    for(const [i,e] of running.entries()){
      e.rank=i+1;
      if(!e.finish||e.settled||e.finish+.0005>=earliest)continue;
      e.settled=true;e.cash=prize(course,e.rank,r.size);
      this.g.net.pay(e.id,'race/'+r.id+'/'+e.id,{kind:'race',name:course.name,cash:e.cash,xp:8+Math.round(e.cash*.26),
        course:course.id,type:e.type,time:e.finish,splits:e.splits,branch:e.branch,race:r.id});
    }
    if(earliest===Infinity)r.state='done';
  }
  frame(){
    if(!this.run)return null;
    const r=this.run;
    return {...r,time:+r.time.toFixed(3),entries:r.entries.map(({prev,time,...e})=>e)};
  }
  read(data){this.received=this.run=data;}
  clear(){
    this.local?.ghost?.free();
    for(const a of this.markers)if(a)a.visible=false;
    this.local=null;
  }
  personalResult(e){
    const t=this.attempt;
    return t&&this.run?.id===t.id&&e.id===this.g.s.id&&e.id===t.driver?t:null;
  }
  observe(c,dt){
    const g=this.g,r=this.run,e=this.find(c.driver);
    if(!r||!e||c.id!==e.car||r.state==='grid'){if(this.local)this.clear();return;}
    if(this.local?.id!==r.id||this.local.driver!==c.driver){
      // Boarding a finished car must not start a second tape or make
      // the freshly paid time the basis of its own comparison.
      if(e.finish){if(this.local)this.clear();return;}
      this.clear();
      if(r.state==='lights')g.ui.toast.hidden=true;
      const key=raceKey(r.course,e.type),old=g.s.garage.ghosts[key];
      const record=c.driver===g.s.id;
      const t=this.local={id:r.id,driver:c.driver,key,prev:record?g.s.garage.bests[key]:null,tape:record?new Trace():null,c,light:-1,splits:0,last:0,record};
      if(record)this.attempt={id:r.id,driver:c.driver,prev:t.prev};
      if(old&&t.record&&t.prev?.time===old.time){
        try{t.ghostLine=new Trace(old.data);}catch{/* an incomplete optional replay never blocks driving */}
      }
    }
    const t=this.local;
    const lamp=clamp(Math.floor(r.time+3),0,3);
    if(lamp!==t.light){
      t.light=lamp;g.sound.play('button',1.18,lamp===3?1.8:.81);
      if(lamp===3)g.sound.vibrate(16);
    }
    if(e.splits.length>t.splits){
      t.splits=e.splits.length;t.last=g.elapsed;
      if(!e.finish){g.sound.play('coin',.54,1.14);g.sound.vibrate(7);}
    }
    if(t.record&&r.time>=0&&!e.finish)t.tape.add(c,r.time+e.penalty);
    if(e.finish&&!t.done){
      t.done=g.elapsed;t.pb=!t.prev||e.finish<t.prev.time;g.sound.play('coin',1.4,.805);
      if(t.record&&t.pb&&!t.granted&&e.finish<600){
        // Keep this private line when a driver gets out before a close
        // result or network receipt. Never attach it to the shared run.
        t.tape.add(c,e.finish);
        this.finishes.set(r.id,{record:true,tape:t.tape,c:{...pose(c),yaw:c.yaw},key:t.key});
        if(this.finishes.size>4)this.finishes.delete(this.finishes.keys().next().value);
      }
    }
    if(e.settled&&!t.final)t.final=g.elapsed;
  }
  draw(c){
    const g=this.g,r=this.run,e=this.find(c.driver),t=this.local;
    if(!r||!e||!t||r.id!==t.id)return;
    const course=courses[r.course],q=targets(course,e);
    if(t.ghostLine&&!e.finish&&g.opt.ghost&&r.time>=0){
      const p=t.ghostLine.at(r.time+e.penalty);
      if(p){
        t.ghost??=carArt(g.world.dynamic,car('ghost',c.type,p,3,0),false,true);
        surface(p);t.ghost.material.opacity=ghostOpacity(c,p,g.camera.position);
        t.ghost.root.visible=t.ghost.material.opacity>.015;
        t.ghost.apply(p);
      }else if(t.ghost)t.ghost.root.visible=false;
    }else if(t.ghost)t.ghost.root.visible=false;
    let active=0;
    for(const gate of q){
      if(dist(gate,c)>58)continue;
      const n=gate.section==='narrows'?1:0;
      const marker=this.markers[n]??=makeMarker(g.world.dynamic,n);
      const tilt=gate.tilt??=markerPose(gate);
      marker.visible=true;marker.position.set(gate.x,gate.y+.051,gate.z);marker.rotation.set(tilt.pitch,-gate.yaw,tilt.roll,'YXZ');
      const finish=e.n===course.gates.length-1,apron=e.n===course.split+1;
      marker.children[0].visible=finish;marker.children[1].visible=!finish&&!apron;marker.children[2].visible=apron;
      active|=1<<n;
    }
    for(let i=0;i<this.markers.length;i++)if(!(active&1<<i)&&this.markers[i])this.markers[i].visible=false;
  }
  hud(c){
    const g=this.g,r=this.run,e=this.find(c.driver),t=this.local;
    if(!e||e.car!==c.id)return {};
    if(r.state==='grid')return {center:'<b class="pill">Grid · '+r.entries.length+' / 4</b>',hint:r.owner===g.s.id?'Race to start the grid':'Waiting for the start'};
    if(!t)return {};
    const course=courses[r.course],time=r.time,prev=t.prev;
    let pos=r.shared?'<b>'+e.rank+' / '+r.size+'</b>':'';
    let center='<div class="pill drive-time">'+pos+'<strong>'+watchTime(e.finish||Math.max(0,time+e.penalty))+'</strong><span>'+e.n+' / '+course.gates.length+'</span></div>';
    if(time<.728){
      center+='<div class="race-lights">'+lightColors.map((color,i)=>'<i style="background:'+(i===3?t.light===3?color:'#465459':t.light>=i&&t.light!==3?color:'#465459')+'"></i>').join('')+'</div>';
    }else if(!e.finish&&t.splits&&g.elapsed-t.last<3.65){
      const j=e.splits.length-1;
      center+='<div class="pill">S'+(j+1)+' · '+splitTime(e.splits[j],prev?.splits?.[j])+'</div>';
    }
    if(e.finish){
      if(!e.settled)return {center,hint:'Checking penalty times'};
      const hint=g.elapsed-(t.final||t.done)<5.718?(r.shared?place(e.rank)+' · ':'')+(t.pb&&t.record?'Personal best · ':'')+watchTime(e.finish):'';
      return {center:g.elapsed-(t.final||t.done)<5.718?center:'',hint};
    }
    const hint=time<0?course.name:time<.728?'Go':paceNote(course,e,c);
    return {center,hint};
  }
  show(ride){
    const g=this.g,c=ride.c;
    const p=g.open('Coastal races',{label:models[c.type].name,live:true});
    const cmd=(command,course,shared=false)=>g.net.request('race',{cmd:command,course,shared},()=>{
      if(command==='quit'||command==='start'||command==='open'&&!shared)g.close();
      else dirty='';
    });
    const ghost=button('',()=>{g.opt.ghost=!g.opt.ghost;g.store.options();dirty='';});
    let dirty='';
    p.tick=()=>{
      const r=this.run,e=this.find(),state=r?.state,shared=r?.shared;
      const next=[r?.id,state,r?.entries.map(v=>[v.id,v.name,v.finish,v.quit,v.rank,v.cash]),g.opt.ghost,g.net.active].join('/');
      if(next===dirty)return;
      if(state==='lights'&&e&&dirty){g.close();return;}
      dirty=next;
      p.body.replaceChildren();p.footer.replaceChildren();
      ghost.textContent='Ghost '+(g.opt.ghost?'on':'off');
      p.footer.append(ghost,button('Drive',()=>g.close(),'','steer'));
      if(r){
        const track=courses[r.course];
        p.body.append(title(track.name+' · '+(state==='grid'?'Grid':state==='done'?'Results':'Racing')));
        if(state==='grid'||shared)for(const v of [...r.entries].sort((a,b)=>a.rank-b.rank)){
          const end=v.quit?'Withdrew':v.finish?watchTime(v.finish)+'  ·  '+(v.settled?money(v.cash):'Provisional'):state==='grid'?v.id===r.owner?'Organiser':'Ready':'Driving';
          p.body.append(line((v.settled?place(v.rank)+'  ':'')+v.name,models[v.type].name,null,end));
        }
        if(e?.finish){
          const ref=this.personalResult(e),pb=ref&&(!ref.prev||e.finish<ref.prev.time);
          p.body.append(finishCard(g,track,e,ref?.prev,pb,()=>this.show(ride)));
          if(state==='done')p.footer.prepend(button('Rematch',()=>cmd('open',r.course,shared),'primary','rotate'));
        }
        if(state==='grid'&&!e)p.footer.prepend(button('Join grid',()=>cmd('join'),'primary','crown'));
        if(state==='grid'&&r.owner===g.s.id){
          p.footer.prepend(button('Start',()=>cmd('start'),'primary','crown'));
          p.body.append(bodyText('Each friend can stop their own vehicle and tap Race to join.'));
        }
        if(e&&!e.finish&&state!=='done')p.body.append(line('Withdraw','Leave your place on the grid',()=>g.confirm('Leave this race?','Keep driving with no finishing time.',()=>cmd('quit'),'Withdraw',()=>this.show(ride),true),'','bad'));
        if(state!=='done')return;
      }
      p.body.append(startCards(g,c.type,cmd,()=>this.show(ride)));
      p.body.append(bodyText('Start at the harbour. Cross each pair of markers in order. Either coastal route counts. Recovery adds two seconds.'));
    };
    p.tick();
  }
}

function makeMarker(parent,n){
  const root=group(parent),finish=group(root),pair=group(root),apron=group(root);
  for(let i=-8;i<8;i++)for(let j=0;j<2;j++)box(finish,(i+.5)*.612,.104,j*.582,.608,.016,.58,(i+j)%2?ink:cream);
  for(const s of [-1,1]){
    const k=4.53*s;
    box(finish,k,1.422,0,.137,2.842,.129,lit('#f8eac3'));
    box(finish,k+s*.54,2.356,0,1.153,.888,.103,pine);
  }
  // The first two lines overlap at the fork. Pull their inside flags
  // toward their own centreline so each opening still reads as a pair.
  for(const gate of [pair,apron])for(const s of [-1,1]){
    const k=s*(gate===apron&&s===(n?1:-1)?2.036:4.53);
    // A pair of inward arrows reads even against the striped rail posts.
    // All parts of one moving gate merge into one unlit draw.
    const light=lit(routeLight[n]),dark=lit('#1b3940');
    box(gate,k,.596,0,.116,1.19,.112,dark);
    box(gate,k,.383,0,.142,.481,.131,light);
    box(gate,k-s*.358,.058,0,.856,.052,.249,light);
    box(gate,k,1.134,0,.799,.996,.117,dark);
    box(gate,k,1.621,0,.798,.079,.144,light);
    for(const dy of [-1,1])box(gate,k,1.117+dy*.159,.076,.552,.163,.049,light,0,s*dy*.716);
  }
  bake(finish);bake(pair);bake(apron);
  return root;
}
function junction(w,pose){
  const a=group(w.fixed,pose.x,pose.y,pose.z,-pose.yaw);
  box(a,0,5.797,0,14.956,.164,.44,pine);
  for(const s of [-1,1]){
    const x=s*7.27,board=group(a,s*3.036,5.297,.335),light=lit(routeLight[s<0?1:0]);
    cyl(a,x,2.612,0,.145,6.483,pine,8);
    cyl(a,x,.153,0,.273,1.36,ink,8);
    rod(a,[x,4.581,0],[x-s*1.437,5.789,0],.095,brass);
    box(board,0,0,0,5.938,1.456,.173,pine);
    box(board,0,.612,.092,5.806,.077,.041,light);
    box(board,0,-.635,.092,5.806,.044,.041,cream);
    box(board,0,.032,-.107,5.816,.105,.087,brass);
    label(board,s<0?'Narrows':'Kite Ridge',-s*.536,0,.116,4.632,.958,cream);
    // Folded arrows built from the same cheap geometry as the posts.
    const m=s*2.263;
    box(board,m,0,.121,1.051,.163,.052,light,0,s*.68);
    box(board,m+s*.145,.298,.119,.667,.158,.058,light);
    box(board,m+s*.403,.036,.119,.159,.669,.058,light);
  }
}
export function raceArch(w){
  for(const sign of junctionSigns())junction(w,sign);
  const q=startLine,a=group(w.fixed,q.x,.046,q.z,-q.yaw);
  for(const s of [-1,1]){
    cyl(a,s*6.487,2.467,0,.161,4.938,pine,9);cyl(a,s*6.487,.572,0,.276,1.143,ink,8);
    rod(a,[s*6.487,3,0],[s*4.463,4.867,0],.098,brass);
  }
  box(a,0,4.888,0,13.564,.862,.376,pine);
  for(const s of [-1,1]){
    box(a,0,4.43,0,13.731,.077,.469,brass);
    label(a,'B E L L W A T E R',0,4.887,.196*s,6.072,.604,cream,null,s<0?Math.PI:0,'Headland');
    for(let i=0;i<6;i++)for(let j=0;j<2;j++)box(a,s*(4.017+i*.387),4.692+j*.391,0,.385,.387,.396,(i+j)%2?ink:cream);
  }
  for(let i=-10;i<10;i++)for(let j=0;j<2;j++)box(a,(i+.5)*.474,.023,j*.434,.471,.018,.431,(i+j)%2?ink:cream);
}
