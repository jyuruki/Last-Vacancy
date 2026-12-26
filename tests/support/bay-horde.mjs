import {fixture,prepareMetro} from './bay-site.mjs';
import {EnemyDirector} from '../../src/enemies.js';
import {Trip} from '../../src/bay/trip.js';
import {moveSurvivor} from '../../src/bay/trip-fight.js';
import {installPursuit} from '../../src/bay/field-pursuit.js';
import {inArrivalLane} from '../../src/bay/approaches.js';
import {Vector3} from 'three';

export const venues=['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'];
export {prepareMetro};

function justInside(n,m,d){
  const yaw=-n.spawnYaw;
  m.position.copy(n.spawn);m.forward.set(Math.sin(yaw),0,-Math.cos(yaw));
  for(const r of [1.46,1.24,1.58,2.1])for(let j=0;j<16;j++){
    const angle=yaw+(j%2?1:-1)*Math.floor((j+1)/2)*Math.PI/8;
    const x=n.spawn.x+Math.sin(angle)*r,z=n.spawn.z-Math.cos(angle)*r,y=n.groundY(x,z,n.spawn.y);
    const p=new Vector3(x,y,z);
    if(Number.isFinite(y)&&n.canMove(x,z,y,.32)&&n.roomAt(p)?.opened&&d._lineClear(n.spawn,p,.29)){
      m.position.copy(p);return;
    }
  }
}

// Stop a run at the first windup of each enemy. This stress test models
// access and pressure, not actual aiming, survival or rendering performance.
export function pursue({venue,seed='6789123',wave=1,expand=false,motion=false,seconds=159,hz=30}){
  const remove=[],attacking=new Set(),entrances=new Set();
  const {n,g,run,local:m,open}=fixture({after:fn=>remove.push(fn)},venue,true,seed);
  let closest=Infinity,unsafe=0,warnings=0,contacts=0;
  const d=run.director=new EnemyDirector(n.scene,n,{onEvent:event=>{
    if(event.type==='spawn-warning')warnings++;
    if(event.type==='enemy-attack')attacking.add(event.enemy.id);
  }});
  try{
    Object.assign(run,{time:0,wave,plan:{venue,seed,chaos:false},closest:Trip.prototype.closest,steps:0});
    if(expand)open();
    justInside(n,m,d);
    g.p={...m.position,yaw:-n.spawnYaw,pitch:0,eye:1.55,phase:0,walk:0};
    g.s={stats:{distance:0}};
    const pursuit=installPursuit(run,d);
    const spawn=d.spawn.bind(d);
    d.spawn=(...args)=>{
      const e=spawn(...args);
      if(e){
        entrances.add(e.position.toArray().map(Math.round).join());
        closest=Math.min(closest,e.position.distanceTo(m.position));
        if(inArrivalLane(n,e.position))unsafe++;
      }
      return e;
    };
    const frames=[],dt=1/hz;
    d.startWave(wave);
    const expected=d.remaining;
    for(let j=0;j<hz*seconds&&!d.waveComplete;j++){
      const at=performance.now(),t=run.time;
      if(motion){
        if(t<40)g.p.yaw=-n.spawnYaw+t*.38+.426*Math.sin(t*.86);
        moveSurvivor(run,dt,{x:t<40?Math.sin(t*.92)*.41:0,y:t<40?.79:0,sprint:t%5>2.5});
      }
      run.time+=dt;m.time=run.time;d.update(dt,run.time,m);pursuit.watch();
      frames.push(performance.now()-at);
      for(const e of d.enemies)if(e.alive&&(attacking.has(e.id)||e.bossAction)){
        contacts++;d.damage(e,1e5,{});
      }
    }
    frames.sort((a,b)=>a-b);
    return {venue,seed,wave,expand,motion,hz,start:n.rooms[n.startingRoom].name,expected,contacts,missing:d.remaining,
      approaches:entrances.size,unsafe,closest:+closest.toFixed(3),warnings,relocations:pursuit.evacuated,seconds:+run.time.toFixed(1),
      p99:+frames[Math.floor(frames.length*.99)].toFixed(3),max:+frames.at(-1).toFixed(3)};
  }finally{d.dispose();for(const fn of remove)fn();}
}
