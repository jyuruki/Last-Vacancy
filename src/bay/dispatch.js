import {line,button,bodyText,title} from './interface.js';
import {dist,bearing,wrap} from './math.js';
import {partsLabels} from './field-data.js';
import {deckAt} from './field-survey.js';
import {WEAPON_BY_ID} from '../data.js';
import {loanName} from './field-lockers.js';

const stations=['Dispatch','Auxiliary','Relay'];
const labels=[['Dispatch','First circuit','Second circuit'],['Dispatch','Charge cell','Service relay'],['Dispatch','Tuning plate','Remote dial']];
const angle=['Ahead','Ahead right','Right','Back right','Behind','Back left','Left','Ahead left'];

export function nextSignals(q,power){
  if(q.completed)return [];
  if(!q.started)return [0];
  const a=q.flags&2,b=q.flags&4;
  if(q.family===0)return !a||!b?[...(!a?[1]:[]),...(!b?[2]:[])]:power?[0]:['power'];
  if(!a)return [1];
  if(q.family===1)return [2];
  return q.setting===q.tune?[0]:[2];
}
export function address(site,item){
  const room=site.n.rooms[item.roomId];
  return room?.name||room?.address||'Remote wing';
}
const point=i=>i.stationPosition||i.pos;
export function surveyedFind(run,i,deck){
  const {world:n,local:m}=run;
  if(!i||i.done)return false;
  const room=n.rooms[i.roomId];
  if(!room||room.opened===false)return false;
  const p=point(i),survey=m.survey;
  deck??=survey.decks.get(deckAt(n,room,p)?.key);
  return !!deck&&deck.rooms.has(i.roomId)&&survey.onDeck(deck,room,p);
}
const pins=new Set(['case','hunt','power','perk','quest','curse','locker']);
function resolved(run,i){
  const m=run.local,t=m.t;
  return i.done||i.type==='quest'&&!nextSignals(run.site.quest,m.power).includes(i.questIndex)||
    i.type==='power'&&m.power||i.type==='perk'&&m.perks.has(i.perkId)||i.type==='curse'&&t.curse||
    i.type==='locker'&&t.borrowed?.includes(i.id);
}
export function pinTarget(run,id,deck){
  const i=run.site.byId.get(id)||run.site.spots.find(o=>o.id===id);
  if(i&&pins.has(i.type)&&!resolved(run,i)&&surveyedFind(run,i,deck))return i;
}
export function direction(m,i,withLevel=true){
  const p=point(i),d=dist(p,m.position);
  const heading=wrap(bearing(m.position,p)+m.yaw);
  const vert=p.y-m.position.y;
  const level=withLevel&&Math.abs(vert)>3?(vert>0?' · Above':' · Below'):'';
  if(d<.76&&!level)return 'Nearby';
  return angle[(Math.round(heading*4/Math.PI)+8)%8]+' · '+Math.round(d)+' m'+level;
}
export function dispatchCall(site){
  const q=site.quest;
  if(q.completed)return 'Signal sent · '+WEAPON_BY_ID[q.rewardWeapon].name;
  if(!q.started)return 'Listen at '+address(site,site.channels[0]);
  const next=nextSignals(q,site.run.local.power)[0];
  const where=next==='power'?site.things.find(i=>i.type==='power'):site.channels[next];
  return q.objective({power:site.run.local.power})+(where?' · '+address(site,where):'');
}
export function tuningHint(site){
  const q=site.quest;
  if(!q.started)return 'Find the dispatch receiver';
  if(q.completed)return 'Transmission sent';
  if(q.family===2&&(q.flags&2))return 'Dial '+q.setting+' · Match channel '+q.tune;
  if(q.chargeActive)return 'Relay charge · '+q.charge+' / 4 nearby kills';
  return q.objective({power:site.run.local.power});
}
export function openSignals(run){
  const {g,site,local:m}=run,q=site.quest;
  const p=g.open('Field signals',{pause:true,back:()=>run.pack(),label:g.net.active?'Crew live':'Optional'});
  const next=nextSignals(q,m.power);
  const place=(i,name,extra='')=>{
    if(!i)return;
    const where=point(i),room=site.n.rooms[i.roomId],info=deckAt(site.n,room,where);
    const deck=m.survey.decks.get(info?.key),seen=deck&&m.survey.onDeck(deck,room,where);
    const pinned=run.tracked===i;
    const indicator=pinned?'Clear':seen?'Chart':'Track';
    const more=[address(site,i),direction(m,i),extra].filter(Boolean).join(' · ');
    const row=line(name,more,()=>{
      if(i.done)return;
      if(seen&&!pinned){run.chart({place:i,deck,name,point:where});return;}
      trackSignal(run,pinned?null:i);g.close();
    },indicator,pinned?'selected':'');
    p.body.append(row);return row;
  };
  if(site.channels?.every(Boolean)){
    p.body.append(title(q.name),bodyText(q.completed?'Transmission acknowledged. The prototype is on loan this trip.':tuningHint(site)));
    if(!q.completed){
      for(const k of next){
        if(k==='power')place(site.things.find(i=>i.type==='power'),'Mains power');
        else place(site.channels[k],labels[q.family]?.[k]||stations[k]);
      }
      if(q.started){
        p.body.append(bodyText(q.family===0?'Close both circuits. Power the building before transmitting.':
          q.family===1?'Install the cell, defeat four enemies within 8.5 m in the relay room, then discharge it.':
          'Read the tuning plate, turn the remote dial and transmit on the matching channel.'));
      }
    }
  }
  p.body.append(title('Other signals'));
  for(const i of site.lockers){
    if(m.t.borrowed?.includes(i.id))p.body.append(line(loanName(i),'Loan collected',null,'✓'));
    else place(i,i.wires===7?loanName(i):'Sealed test case','Trip loan');
  }
  if(!m.t.curse)place(site.things.find(i=>i.type==='curse'),'Pact seal','One tradeoff');
  const nearby=site.spots.filter(i=>i.type==='hunt'&&!i.done).sort((a,b)=>dist(a.pos,m.position)-dist(b.pos,m.position));
  if(nearby.length)place(nearby[0],'Red beacon',nearby[0].guardian?'Guardian':'Sentry');
  const salvage=site.spots.filter(i=>i.type==='case'&&surveyedFind(run,i)).sort((a,b)=>dist(a.pos,m.position)-dist(b.pos,m.position));
  const heading=salvage.length?title('Surveyed salvage'):null;
  if(heading)p.body.append(heading);
  const rows=salvage.map(i=>place(i,partsLabels[i.part]+' ×2','+$14'));
  if(run.tracked)p.footer.append(button('Clear tracking',()=>{run.tracked=null;g.close();}));
  p.footer.append(button('Done',()=>g.close(),'primary'));
  p.tick=()=>{
    if(m.health<=0||run.dying||run.remoteDefeat)return g.close();
    if(heading){
      let empty=true;
      for(let j=0;j<rows.length;j++){
        rows[j].hidden=!!salvage[j].done;
        if(!rows[j].hidden)empty=false;
      }
      heading.hidden=empty;
    }
  };
}
const drinks={
  Jug:['Health','Refill and raise maximum health'],
  Speed:['Speed','Reload in 57% of the time'],
  DoubleTap:['Firepower','75% more damage and a faster cycle'],
  Revive:['Revive','Stand up after one fatal blow']
};
export function trackSignal(run,item){
  if(item)run.site.travel?.guide?.pin(null);
  run.tracked=item;
  run.site.route?.update(item,run.local,run.site.room);
}
function trace(run,i){
  trackSignal(run,run.tracked===i?null:i);
  run.g.close();
}
export function perkRow(run,active){
  const {site,local:m}=run;
  if(!m.power){
    const i=site.breaker;
    if(!i)return line('Perks','Find the power breaker');
    const on=run.tracked===i;
    return line('Perks',on?'Following mains power':'Machines offline',()=>trace(run,i),on?'Clear':'Trace power',on?'selected':'');
  }
  return line('Perks',active||'Machines online',()=>openMachines(run),'Locate');
}
function openMachines(run){
  const {g,site,local:m}=run;
  const p=g.open('Perk machines',{className:'perk-list',label:'Free this trip',pause:true,back:()=>run.pack()});
  const draw=()=>{
    p.body.replaceChildren();
    for(const i of site.machines){
      const k=i.perkId,[name,info]=drinks[k]||[i.label,''];
      const held=m.perks.has(k),on=run.tracked===i;
      const text=held?info:[info,address(site,i),direction(m,i)].filter(Boolean).join(' · ');
      p.body.append(line(name,text,held?null:()=>trace(run,i),held?'Active':on?'Clear':'Trace',on?'selected':''));
    }
  };
  p.footer.append(button('Done',()=>g.close(),'primary'));
  draw();
  let version=m.t.perks.join();
  p.tick=()=>{
    if(m.health<=0||run.dying||run.remoteDefeat)return g.close();
    const next=m.t.perks.join();
    if(next!==version){version=next;draw();}
  };
}

export function trackedHint(r){
  const i=r.tracked;if(!i)return '';
  const m=r.local;
  if(resolved(r,i)){
    r.tracked=null;return '';
  }
  if(r.site?.facing===i)return '';
  const name=i.type==='quest'?stations[i.questIndex]:i.type==='hunt'?'Beacon':
    i.type==='case'?partsLabels[i.part]:i.type==='power'?'Mains power':drinks[i.perkId]?.[0]||i.label||'Signal';
  const rail=r.site?.travel?.guide?.signalHint(name);
  if(rail)return rail;
  const route=r.site?.route;
  const step=route?.item===i&&route.bearing;
  if(step&&r.site.facing&&route.exit?.door?.interactable===r.site.facing)return name+' · This door';
  return name+' · '+(step?step.kind+' · '+direction(m,step):direction(m,i));
}
