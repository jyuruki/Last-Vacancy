import {dist} from './math.js';
import {Person} from './people.js';
import {residents,sayHello,stepResident,townRunning,packResident,followResident,outsideAt} from './street-life.js';
import {fail,success,inRange} from './net.js';

function newRig(w,i){
  return new Person(w.dynamic,{skin:i%6,dye:i%4,hair:i%9},{top:['salt','coral','polo','knit','sage'][i%5],bottom:i%2?'shorts':'jeans',outer:i%3?'':'jacket'});
}

export function installNeighbors(g){
  const town=()=>g.travel.spaces.get('town');
  let wait=0;
  const doors=[];
  const net=g.net;
  net.channel('neighbors',{
    write:()=>town()?.walkers?.filter(o=>o.active).map(packResident),
    forPeer:(rows,id)=>{
      const a=net.actors.get(id);
      if(!a||a.space!=='town'||a.away)return [];
      return rows.filter(v=>Math.abs(a.x-v[1]/100)<43&&Math.abs(a.z-v[2]/100)<43);
    },
    read:rows=>{
      const actors=town()?.walkers;
      if(!actors)return;
      for(const o of actors)o.packet=null;
      for(const row of rows)if(actors[row[0]])actors[row[0]].packet=row;
    }
  });
  net.handle('neighbor',(a,{i})=>{
    const w=town(),o=w?.walkers?.[i];
    if(!Number.isInteger(i)||!o?.active||!inRange(a,'town',o,2.696)||
      w.sight({...a,y:a.y+1.5},{...o,y:1.338})<.97)return fail('Step closer to say hello');
    sayHello(o,a);return success();
  });
  g.systems.push({
    town(w){
      w.walkers=residents();
      for(const o of w.walkers){
        o.hot=w.focus('local'+o.i,o.x,1.416,o.z,'Say hello · '+o.name,()=>{
          net.request('neighbor',{i:o.i},()=>{if(g.world===w&&!g.panel)g.neighbor(o.i);});
        },{size:.433,r:2.147,disabled:true});
      }
    },
    tick(dt){
      const w=town();
      if(!w?.walkers)return;
      if(net.guest){
        for(const o of w.walkers){
          if(o.packet)followResident(o,o.packet,dt);
          else o.active=false;
        }
      }else{
        wait+=dt;
        if(wait<1/24)return;
        const step=Math.min(.084,wait);wait=0;
        if(!townRunning(g))return;
        const people=g.people('town'),safe=(p,door)=>w.safe(p,.257,1.72,door);
        for(const o of w.walkers)o.active=outsideAt(o.i,g.clock())&&people.some(p=>Math.abs(o.x-p.x)<49&&Math.abs(o.z-p.z)<49);
        for(const o of w.walkers)if(o.active)people.push(o);
        doors.length=0;
        for(const d of w.doors)if(!d.portal&&d.open&&(d.auto||d.id==='front'))doors.push(d);
        for(const o of w.walkers)if(o.active)stepResident(o,step,people,safe,doors);
      }
      if(g.world!==w)return;
      const eye=g.activity?.eye||g.p;
      for(const o of w.walkers){
        const show=o.active&&dist(eye,o)<(g.opt.power?25:36);
        o.hot.disabled=!show;
        if(show){
          o.hot.x=o.x;o.hot.z=o.z;w.hot.relocate(o.hot,o.hot.r);
        }
      }
    },
    draw(){
      const w=g.world;
      if(w.id!=='town'||!w.walkers||g.panel?.renderOnly)return;
      for(const o of w.walkers){
        if(o.hot.disabled){if(o.rig)o.rig.root.visible=false;continue;}
        const rig=o.rig??=newRig(w,o.i);
        rig.root.visible=true;rig.place(o);
        rig.animate({t:g.elapsed,walk:o.walk,phase:o.phase,wave:o.wave});
      }
    }
  });
}
