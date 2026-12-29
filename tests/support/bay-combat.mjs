import {Scene,Vector3} from 'three';
import {blank} from '../../src/bay/save.js';
import {WEAPON_BY_ID} from '../../src/data.js';
import {freshPlan,reserveTrip} from '../../src/bay/survival-data.js';
import {combatCommand,combatTick,CombatFX,setupMember} from '../../src/bay/trip-fight.js';
import {ProvingHall} from '../../src/proving-hall.js';
import {EnemyDirector} from '../../src/enemies.js';

export function fight(t,id='Pistol'){
  const scene=new Scene(),world=new ProvingHall(scene,{venue:'Motel',seed:777});
  const p=blank(),plan=freshPlan('Motel',false,'Clerk'),manifest=reserveTrip(p,plan,'test');
  const d=new EnemyDirector(scene,world),m=setupMember('one',manifest,{x:0,y:0,z:0,yaw:0,pitch:0},d,1.3);
  const signals=[];
  const g={p:{x:0,y:0,z:0,yaw:0,pitch:0,phase:0,walk:0,eye:1.54},opt:{},net:{host:true},s:{stats:{distance:0}},sound:{play(){}}};
  const r={g,world,director:d,local:m,myId:m.id,host:true,w:{dynamic:scene},time:1,steps:0,started:true,random:()=>.35,signal:e=>signals.push(e),message(){}};
  r.fx=new CombatFX(r);d.time=m.time=r.time;
  const spec=WEAPON_BY_ID[id],gun=manifest.guns[0];
  Object.assign(gun,{id,capacity:spec.magazine,mag:spec.magazine,paid:0,free:60,tune:0});
  const command=(key,options={})=>combatCommand(r,m,key,options);
  const tick=now=>{r.time=m.time=d.time=now;combatTick(r,m);};
  const enemy=(z=-3)=>d.spawn('normal',new Vector3(0,0,z),{wave:32,practice:true});
  t.after(()=>{r.fx.dispose();d.dispose();world.dispose();});
  return {m,r,g,d,gun,signals,command,tick,enemy};
}
