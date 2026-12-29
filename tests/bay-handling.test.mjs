import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BufferGeometry,BufferAttribute,Group,Mesh,Vector3,Raycaster,PerspectiveCamera} from 'three';
import {blank} from '../src/bay/save.js';
import {WEAPON_BY_ID} from '../src/data.js';
import {SURVIVOR} from '../src/player-native.js';
import {fight} from './support/bay-combat.mjs';
import {sampleAim,moveSurvivor} from '../src/bay/trip-fight.js';
import {rigWeapon,reloadPose,splitRigidParts,operate} from '../src/bay/weapon-parts.js';
import {PHASE,equipmentPhase,makeSupplies,fingers} from '../src/bay/weapon-hands.js';
import {heldWeapon,publicHands} from '../src/bay/crew-weapons.js';
import {FieldTravel} from '../src/bay/field-travel.js';
import {FieldEffects,trace} from '../src/bay/field-effects.js';
import {dispose} from '../src/bay/kit.js';
import {Trip} from '../src/bay/trip.js';
import {Person} from '../src/bay/people.js';
import {ammoWidget,FirstPersonKit} from '../src/bay/weapon-view.js';

function geometry(id){
  const data=readFileSync(new URL('../public/assets/models/'+id+'.glb',import.meta.url));
  const size=data.readUInt32LE(12),gltf=JSON.parse(data.toString('utf8',20,20+size));
  const p=gltf.meshes[0].primitives[0],g=new BufferGeometry();
  function read(i,n){
    const a=gltf.accessors[i],v=gltf.bufferViews[a.bufferView];
    const Type=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
    return new BufferAttribute(new Type(data.buffer,data.byteOffset+size+28+v.byteOffset+(a.byteOffset||0),a.count*n),n);
  }
  g.setAttribute('position',read(p.attributes.POSITION,3));g.setIndex(read(p.indices,1));
  return g;
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' vs '+b);

test('The two service weapons and Lookout keep every imported triangle after separating moving parts',()=>{
  for(const id of ['Pistol','Carbine','Marksman']){
    const g=geometry(id),raw=g.index.array.slice(),parts=splitRigidParts(g,id);
    assert.ok(parts.body);
    if(id==='Marksman')assert.ok(parts.scope);
    else assert.ok(parts.magazine.boundingBox.min.y<-.05);
    if(id==='Pistol')assert.ok(parts.slide.boundingBox.min.y>.06);
    assert.equal(splitRigidParts(g,id),parts);
    const faces=index=>Array.from({length:index.length/3},(_,j)=>index.slice(j*3,j*3+3).join(','));
    assert.deepEqual(Object.values(parts).flatMap(p=>faces(p.index.array)).sort(),faces(raw).sort());
    assert.deepEqual(g.index.array,raw);
    for(const p of Object.values(parts))p.dispose();g.dispose();
  }
});

test('Two-handed reload keeps the magazine with the support hand until it seats on the simulation event',()=>{
  const root=new Group(),rig={body:{skin:1}},body=new Mesh(geometry('Pistol'));body.name='Body';root.add(body);
  const kit={root,rig:rigWeapon(root,'Pistol'),id:'Pistol',kick:0,pump:0,items:makeSupplies(root),right:fingers(root,rig,1),left:fingers(root,rig,-1)};
  const {magazine:mag}=kit.rig;
  operate(kit,.22,0,0);const separation=kit.left.root.position.clone().sub(mag.position);
  for(const t of [.28,.32,.42,.58,.704,.752,PHASE.insert]){
    operate(kit,t,0,0);
    near(kit.left.root.position.clone().sub(mag.position).distanceTo(separation),0);
    if(t===.42)assert.ok(mag.position.y<-.29);
  }
  near(mag.position.length(),0);near(PHASE.insert,SURVIVOR.magazineInsert);
  near(reloadPose(1).transfer,0);
  root.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));});
  dispose(root);
});

test('Cancel before and after insertion preserves both the loaded rounds and the household reserve',t=>{
  const {m,gun,command,tick}=fight(t);
  gun.mag=5;gun.free=0;gun.paid=26;
  command('reload');tick(m.reloadStart+(m.reloadUntil-m.reloadStart)*.75);
  assert.equal(gun.mag,5);command('swap');assert.equal(gun.mag,5);
  command('reload');tick(m.reloadStart+(m.reloadUntil-m.reloadStart)*PHASE.insert);
  assert.equal(gun.mag,12);command('draw');assert.equal(gun.mag,12);
  assert.equal(gun.paid,26);assert.deepEqual(m.t.spent.ammo,{});
  assert.match(ammoWidget('Test <bar>',12,14,5),/data-from="5"/);
  assert.match(ammoWidget('Test <bar>',12,14),/Test &lt;bar&gt;/);
});

test('Triplicate cannot overlap bursts or manufacture a third round in a short magazine',t=>{
  const {gun,m,command,tick,signals}=fight(t,'Burst');
  command('fire');tick(1.083);command('fire');tick(1.169);command('fire');
  assert.equal(m.burst,0);assert.equal(gun.mag,21);assert.equal(m.sequence,3);
  assert.equal(signals.filter(o=>o.kind==='shoot').length,3);
  tick(1.38);gun.mag=2;command('fire');tick(1.46);tick(1.543);
  assert.equal(gun.mag,0);assert.equal(m.sequence,5);
  tick(1.633);assert.ok(m.reloadUntil>m.time);
});

test('An aimed survivor sprints while reloading and returns to the slower aimed gait',t=>{
  const {r,m,command,gun}=fight(t);
  r.ads=r.triggered=true;gun.mag=8;
  command('reload');
  for(let i=0;i<22;i++)moveSurvivor(r,1/60,{x:0,y:1,sprint:true});
  near(m.velocity.length(),SURVIVOR.sprint);
  m.reloadUntil=0;
  for(let i=0;i<16;i++)moveSurvivor(r,1/60,{x:0,y:1,sprint:true});
  near(m.velocity.length(),SURVIVOR.aim);
});

test('Busy hands prevent firing, charging a second item and overlapping a knife strike',t=>{
  const {r,m,gun,command,tick}=fight(t);
  m.health=28;m.t.stock.aid=1;m.t.stock.grenade=2;
  command('aid');assert.equal(command('grenade').ok,false);assert.equal(command('fire').ok,false);tick(1.53);
  assert.equal(m.health,88);assert.equal(gun.mag,12);
  command('grenade');tick(1.668);assert.ok(equipmentPhase(m).grenade<PHASE.throw);
  assert.equal(command('knife').ok,false);assert.equal(command('grenade').ok,false);
  assert.equal(m.t.stock.grenade,1);assert.equal(r.fx.thrown.length,0);
  assert.equal(publicHands(m)[2],4);
  tick(1.75);assert.equal(r.fx.thrown.length,1);tick(2.05);assert.equal(r.fx.thrown.length,1);
  command('knife');assert.equal(command('aid').ok,false);
  assert.equal(publicHands(m)[2],3);
  gun.sight='Holographic';assert.equal(heldWeapon(m),'lv/Pistol/Holographic');
});

test('The Kinetic branch retains impact through armor and one extra body while regular hits pay the armor penalty',t=>{
  const {r,m,d,gun,command,enemy}=fight(t);
  const foes=[enemy(),enemy(-4.2),enemy(-5.4)];
  for(const e of foes){e.traits.add('Armored');e.maxHealth=e.health=2000;}
  near(d.damage(foes[0],100,{region:'torso'}).damage,65);
  for(const e of foes)e.health=2000;
  d.raycast=()=>foes.map(enemy=>({enemy,region:'torso',point:enemy.position.clone().setY(1)}));
  gun.tune=3;gun.branch='Kinetic';command('fire');
  const damage=34*(1+.214*3);
  for(const [i,e] of foes.entries())near(2000-e.health,damage*.87**i);
  assert.equal(foes[2].lastContext.attacker,m.id);
});

test('optional aim does not grab or fire through a converted ally in front of a pursuer',t=>{
  const {g,d,r,m,enemy}=fight(t);
  const ally=enemy(-2),z=enemy(-4),shots=[];
  d.raycast=()=>[{enemy:ally},{enemy:z}];
  r.fire=auto=>shots.push(auto);
  g.opt.autoFire=true;
  d.convert(ally,4);const hp=ally.health;
  ally.burnUntil=10;ally.burnDamage=25;ally.nextBurn=1;
  d.paintStatus(ally);sampleAim(r);
  assert.equal(ally.health,hp);assert.equal(ally.statusArt,'ally');
  assert.equal(r.aimAlly,ally);assert.equal(r.nearAim,false);assert.deepEqual(shots,[]);
  d.time=m.time=r.time=5.1;d.paintStatus(ally);sampleAim(r);
  assert.equal(ally.statusArt,'fire');assert.equal(ally.health,hp);
  assert.equal(r.aimAlly,null);assert.equal(r.nearAim,true);assert.deepEqual(shots,[true]);
  m.inspect=8;d.time=m.time=r.time=5.2;sampleAim(r);
  assert.equal(shots.length,1);
});

test('Matching shot counters from different crew members preserve elemental attribution',t=>{
  const {d,enemy}=fight(t);
  const e=enemy();e.health=e.maxHealth=1800;
  for(const attacker of ['crew1','crew2']){
    d.damage(e,44,{tier:3,element:'Incendiary',weaponId:'Carbine',attacker,shotId:7});
    assert.equal(e.burnContext.attacker,attacker);assert.equal(e.burnContext.weaponId,'Carbine');
  }
});

test('A late observer sees live projectiles and field effects but owns no damage or supply simulation',t=>{
  const {r,m}=fight(t),root=new Group(),remote=new FieldEffects(root);
  const f=r.fx;
  f.grenade(m,new Vector3(0,1.4,0),new Vector3(1,1,-8));
  f.zone(m,'barrier',new Vector3(0,0,-5),2,1,48,'Architect');
  const send=()=>remote.read(JSON.parse(JSON.stringify(f.shared.write(f))));
  send();assert.equal(remote.remote.size,2);
  for(let i=0;i<4;i++)f.tick(1/60);
  send();remote.tick(1/30,f);
  const o=remote.remote.get(f.thrown[0].id);assert.equal(o.type,'frag');
  assert.ok(o.node.position.z<-.2&&o.node.position.z>-.4);
  const middle=o.node.rotation.x;
  send();remote.tick(.041,f);
  assert.deepEqual(o.node.position,o.p);assert.notEqual(o.node.rotation.x,middle);
  assert.equal(o.node.rotation.x,o.roll);
  const stop=o.node.position.clone();
  remote.tick(.099,f);assert.deepEqual(o.node.position,stop);
  remote.read();assert.equal(remote.remote.size,0);assert.equal(root.children.length,0);
  for(let i=0;i<154;i++)f.tick(1/60);
  assert.equal(f.shared.write(f),undefined);
});

test('a stationary frag ticks seven times, reports a single hit and leaves no looping effect',t=>{
  const {r,g,m,enemy,signals}=fight(t),sounds=[];
  g.sound.play=(...args)=>sounds.push(args);
  const zombie=enemy(-2),before=zombie.health;
  r.fx.grenade(m,new Vector3(1,.08,-2),new Vector3());
  r.fx.thrown[0].rest=true;
  for(let i=0;i<180;i++)r.fx.tick(1/60);
  assert.ok(zombie.health<before);assert.equal(signals.filter(s=>s.kind==='hit').length,1);
  assert.equal(signals.filter(s=>s.kind==='boom').length,1);
  assert.equal(sounds.length,7);
  for(const [id,volume,pitch,pan] of sounds){
    assert.equal(id,'fuse');assert.ok(pan>0&&volume>0&&pitch>0);
  }
  assert.equal(r.fx.thrown.length,0);assert.equal(r.fx.active.length,0);
});
test('a late or paused guest hears no stale countdown and leaves blast authority alone',t=>{
  const {r,g,m,enemy,signals}=fight(t),sounds=[];
  g.sound.play=(...args)=>sounds.push(args);
  const zombie=enemy(-2),before=zombie.health;
  const remote=r.fx.shared,join=ttl=>remote.read([[],[[1,-1,.09,-2,3,ttl]]]);
  join(.44);r.fx.tick(.02);assert.equal(sounds.length,0);
  for(let i=0;i<24;i++){join(.306);r.fx.tick(.033);}
  assert.equal(sounds.length,1);assert.ok(sounds[0][3]<0);
  remote.read();r.fx.tick(.25);
  assert.equal(m.t.spent.grenade||0,0);assert.equal(zombie.health,before);
  assert.equal(signals.length,0);assert.equal(r.fx.active.length,0);
});

test('a crew member can signal a held frag, including during a rail request, without creating one',t=>{
  const {r,m}=fight(t);
  const travel=Object.assign(Object.create(FieldTravel.prototype),{
    run:{members:new Map([[m.id,m]]),time:m.time,priming:{at:0}},rides:new Map(),released:new Map(),
    rail:{intent:()=>({route:1}),anchor:()=>false}
  });
  const a={id:m.id},next={space:'survival'},held=travel.intent();
  assert.deepEqual(held,{route:1,readyFrag:true});m.t.stock.grenade=2;
  travel.anchor(a,next,held);
  assert.deepEqual(publicHands(m),[0,-1,6]);
  travel.run.priming=null;travel.anchor(a,next,travel.intent());
  assert.equal(m.readyFrag,false);assert.equal(m.t.stock.grenade,2);
  assert.equal(r.fx.thrown.length,0);
  m.t.stock.grenade=0;travel.anchor(a,next,held);
  assert.equal(m.readyFrag,false);
});

test('All 24 weapon traces can reuse a pooled effect, including a blade, a spark and a bullet',t=>{
  const {r}=fight(t);
  for(const key of Object.keys(WEAPON_BY_ID)){
    trace(r.fx,key,new Vector3(.15,1,-.23),new Vector3(-1,1.52,-4));
    assert.ok(r.fx.active.length);
    r.fx.tick(1/60);
    for(const {root} of r.fx.active)assert.ok([...root.position,...root.quaternion,...root.scale].every(Number.isFinite));
    for(let i=0;i<14;i++)r.fx.tick(1/60);
    assert.equal(r.fx.active.length,0);
  }
});

test('Neither knees nor elbows cover the crosshair through the full vertical arc standing or crouched',t=>{
  const ctx={createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){}};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{delete globalThis.document;});
  const dynamic=new Group(),rig=new Person(dynamic),camera=new PerspectiveCamera(66,1.98,.032,250);
  const p={x:0,y:0,z:0,yaw:.39,walk:0,phase:0};
  const g={world:{dynamic},avatar:rig,camera,p,s:blank(),opt:{power:true,shake:1},ui:{reticle:{dataset:{}}}};
  const kit=new FirstPersonKit(g,'Carbine'),trip={site:{},g,time:0,local:{},shake:0};
  const pick=new Raycaster(),targets=[rig.torso,...rig.arms.flatMap(a=>[a.low,a.top]),...rig.legs.flatMap(l=>[l.thigh,l.shin])];
  for(const low of [0,.5,1])for(let i=-13;i<=13;i++){
    p.pitch=i*.102;p.eye=1.54-.63*low;
    const position=Trip.prototype.pose.call(trip);
    rig.place(position.pos,p.yaw);rig.animate({...position,first:true,pitch:p.pitch});
    camera.position.copy(Trip.prototype.camera.call(trip,1/60).pos);
    camera.rotation.set(p.pitch,-p.yaw,0,'YXZ');camera.updateMatrixWorld(true);
    kit.render(.3);
    dynamic.updateMatrixWorld(true);
    for(const x of [-.1,0,.1])for(const y of [-.05,0,.05]){
      pick.setFromCamera({x,y},camera);
      const hits=pick.intersectObjects(targets,true);
      assert.equal(hits.length,0,'Sight obstruction in pose '+[low,p.pitch,x,y]);
    }
  }
  kit.free();rig.free();
});
