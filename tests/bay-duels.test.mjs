import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Scene,Vector3} from 'three';
import {EnemyDirector} from '../src/enemies.js';
import {ProvingHall} from '../src/proving-hall.js';
import {DUEL_ATTACKS,DUEL_CUES,duelZones,duelName,castTime} from '../src/boss-duels.js';
import {prepareBestiary,clearBestiary} from '../src/bestiary.js';
import {poseDuel,restoreDuelPose} from '../src/duel-pose.js';
import {installCrewDuels,writeCast,readCast,paintCrewCast,inPath,bossPlate} from '../src/bay/crew-duels.js';

function visitor(id,p){
  return {id,health:100,velocity:new Vector3(),position:p.clone(),forward:new Vector3(0,0,-1),grounded:true};
}
function stage(){
  const scene=new Scene(),hall=new ProvingHall(scene,{venue:'Motel',seed:2931});
  const strikes=[],events=[],sent=[];
  const d=new EnemyDirector(scene,hall,{onPlayerHit:(amount,c)=>strikes.push([c.member?.id??local.id,amount,d.time]),onEvent:e=>events.push(e.type)});
  const friends=[0,1,2,3].map(id=>visitor(id,hall.spawn)),local=friends[0];
  const members=new Map(friends.map(o=>[o.id,o]));
  installCrewDuels({local,members,signal:(e,id)=>sent.push([id,e])},d);
  const close=()=>{
    d.dispose();hall.dispose();assert.equal(scene.children.length,0);
  };
  const start=(id,n=2,enraged=false,time=1.31)=>{
    const e=d.spawn('boss',hall.bossSpawn,{wave:18,practice:true,species:id,enraged});
    e.castCount=n;
    d.update(.01,time,local);
    return e;
  };
  const run=(end,dt=1/60)=>{while(d.time<end)d.update(Math.min(dt,end-d.time),Math.min(end,d.time+dt),local);};
  return {scene,hall,friends,local,strikes,sent,events,d,start,run,close};
}
function assertPainted(a){
  const m=a.ink;
  assert.ok(m.count>0&&m.count<4096,'count '+m.count+' for '+a.kind);
  for(const attr of [m.start,m.end,m.stroke,m.width]){
    assert.ok(attr.array.subarray(0,attr.itemSize*m.count).every(Number.isFinite));
  }
}
const bones=e=>e.rig.mesh.skeleton.bones.flatMap(b=>[...b.quaternion.toArray(),...b.scale.toArray(),...b.position.toArray()]);
test('All 24 campaign moves have visible cues, a body action and a second faster phase. A late spectator rebuilds each one',async t=>{
  const original=globalThis.fetch;
  globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)));
  t.after(()=>{globalThis.fetch=original;clearBestiary();});
  await prepareBestiary('Motel');
  const names=new Set();
  for(let i=1;i<=8;i++){
    const poses=[];
    for(let n=0;n<3;n++){
      const kind=i+n*8;
      assert.ok(DUEL_CUES[kind].hint);names.add(duelName(kind));
      for(const enrage of [false,true]){
        const s=stage(),g=stage(),e=s.start(i,n,enrage),a=e.bossAction;
        try{
          assert.ok(e.rig.authored);assert.equal(a.kind,kind);
          const move=DUEL_ATTACKS[kind],rate=enrage?1.175:1;
          assert.equal(a.rate,rate);assert.equal(a.fierce,enrage);
          const warning=move.windup-.021;
          s.run(a.started+warning/rate,.044);assertPainted(a);
          assert.ok(Math.abs(castTime(a,s.d.time)-warning)<1e-6);assert.equal(a.phase,'windup');
          const packet=JSON.parse(JSON.stringify(writeCast(e)));
          const guest=g.d.spawn('boss',g.hall.bossSpawn,{wave:18,practice:true,species:i});
          guest.position.copy(e.position);g.d.time=s.d.time;
          const fresh=readCast(g.d,guest,packet);
          assert.deepEqual(writeCast(guest),packet);
          paintCrewCast(g.d,guest);assertPainted(fresh);
          assert.equal(duelZones(a,warning).length,duelZones(fresh,warning).length);
          assert.ok(bossPlate(guest,g.d.time,g.local).includes(duelName(kind)));
          const marker=fresh.marker;readCast(g.d,guest,packet);assert.equal(guest.bossAction.marker,marker);
          g.d.time+=.15;paintCrewCast(g.d,guest);assert.equal(fresh.phase,'active');
          g.d._animate(guest,.016);assert.ok(bones(guest).every(Number.isFinite));
          readCast(g.d,guest,null);assert.equal(marker.parent,null);assert.equal(guest.bossAction,null);
          restoreDuelPose(e);
          const base=bones(e);poseDuel(e,move.windup);
          const posed=bones(e);assert.notDeepEqual(posed,base);assert.ok(posed.every(Number.isFinite));
          restoreDuelPose(e);assert.deepEqual(bones(e),base);
          if(!enrage)poses.push(posed);
          s.run(a.started+(move.windup+move.release)/rate+.02,.033);
          assert.ok(s.events.includes('boss-beat'));
          assert.equal(e.bossAction,null);assert.equal(a.marker.parent,null);assert.ok(s.strikes.every(([,amount])=>amount>0));
        }finally{s.close();g.close();}
      }
    }
    assert.notDeepEqual(poses[0],poses[2]);assert.notDeepEqual(poses[1],poses[2]);
  }
  assert.equal(names.size,24);
});
test('A boss sweep can contact two players at the same point. Altitude and a blocked sight line protect the others',()=>{
  const s=stage(),{d,friends,strikes,run,close}=s;
  const e=s.start(2);
  friends[2].position.y+=3.87;friends[3].position.x+=.23;
  const line=d._lineClear.bind(d);
  d._lineClear=(a,b,pad)=>b===friends[3].position?false:line(a,b,pad);
  try{
    run(3.401);
    assert.ok(inPath(e.bossAction,d.time,s.local.position));
    run(6);
    assert.deepEqual(strikes.map(([id,n])=>[id,n]),[[0,30],[1,30]]);
    assert.equal(e.exposedUntil,0);
  }finally{close();}
});
test('Missing a whole move exposes the weak point. Sustained head fire cuts a move short. A body hit cannot',()=>{
  for(const interrupt of [false,true]){
    const s=stage(),{d,friends,run,close}=s,e=s.start(2,2,true);
    try{
      if(interrupt){
        const hp=e.maxHealth;
        d.damage(e,hp*.05,{region:'torso'});assert.equal(e.bossAction.pressure,0);
        for(let i=0;i<3;i++){d.damage(e,hp*.04,{headshot:true});assert.ok(e.bossAction);}
        d.damage(e,hp*.045,{headshot:true});assert.equal(e.bossAction,null);
        assert.ok(s.events.includes('boss-interrupted'));
      }else{
        for(const v of friends)v.position.x+=9;
        run(4.74);
        assert.equal(s.strikes.length,0);assert.equal(e.bossAction,null);
      }
      assert.ok(e.exposedUntil-d.time>2.43&&e.exposedUntil-d.time<=2.5);
      assert.ok(e.nextBossAction>=e.exposedUntil);
      const left=e.health;
      d.damage(e,10,{headshot:true});assert.ok(Math.abs(left-e.health-37)<.0001);
      run(e.exposedUntil+.02);
      const result=d.damage(e,10,{headshot:true});assert.ok(Math.abs(result.damage-18.5)<.001);
    }finally{close();}
  }
});
test('The Auditor retargets key throws, keeps old marks and reverses each committed lane',()=>{
  const s=stage(),{friends,run,close}=s;
  friends[1].position.x+=1.88;friends[2].position.x-=1.63;
  const e=s.start(4),a=e.bossAction;
  try{
    run(2.61);
    assert.equal(a.marks.length,3);assert.equal(a.marks[1].x,friends[1].position.x);assert.equal(a.marks[2].x,friends[2].position.x);
    friends[1].position.x+=4;
    run(3);
    assert.notEqual(a.marks[1].x,friends[1].position.x);
    const zones=duelZones(a,2.8);
    for(let j=0;j<3;j++){
      assert.equal(zones[j+3].back,true);
      assert.deepEqual(zones[j+3].b,zones[j].a);
      assert.deepEqual(zones[j+3].a,zones[j].b);
    }
  }finally{close();}
});
test('A late solo wave keeps several timely weak hits attainable. A single blast and instant effects cannot skip a boss',()=>{
  const s=stage(),{d,friends,close}=s;
  try{
    friends.slice(1).forEach(p=>p.health=0);
    const b=d.spawn('boss',s.hall.bossSpawn,{wave:74,practice:true,species:1,enraged:true});
    d.update(.03,1.31,s.local);
    const a=b.bossAction;assert.ok(a.threshold<=5*34);
    d.damage(b,8,{instaKill:true});assert.ok(b.alive);
    for(let i=0;i<9;i++)d.damage(b,23,{shotId:1,headshot:true});
    assert.equal(b.bossAction,a);d.damage(b,30,{shotId:2,headshot:true});
    assert.equal(b.bossAction,null);assert.ok(b.exposedUntil>d.time);
  }finally{close();}
});
test('Collection transmits pull velocity per guest. Infected pools have independent per-player damage clocks',()=>{
  const s=stage(),{friends,d,sent,run,strikes,close}=s;
  try{
    const e=s.start(3,1);
    run(2.5);
    assert.equal(sent.length,3);
    for(const [id,ev] of sent)assert.ok(id>0&&ev.kind==='pull'&&ev.vertical>0&&Math.hypot(ev.vx,ev.vz)>1);
    d.remove(e);strikes.length=0;
    d.addField('infection',friends[0].position,{radius:1.57,duration:6});
    friends[3].position.x+=2.17;
    run(3.36);
    assert.deepEqual(strikes.map(([id])=>id),[0,1,2]);
    run(4.029);assert.equal(strikes.length,6);
  }finally{close();}
});

test('A private boss drill can move, aim and draw a pose without the public map or its transit service',async()=>{
  const {Drill}=await import('../src/bay/proving.js');
  const {setupMember}=await import('../src/bay/trip-fight.js');
  const {scene,hall,d,close}=stage();
  const p={x:hall.spawn.x,y:0,z:hall.spawn.z,yaw:0,pitch:0,duck:0,phase:0,walk:0,eye:1.54};
  const g={p,s:{stats:{distance:0}},net:{waiting:false},opt:{assist:false},sound:{play(){}}};
  const r=Object.create(Drill.prototype);
  Object.assign(r,{world:hall,director:d,g,myId:'visitor',steps:0,started:true});
  r.site=r.createSite();
  r.local=setupMember(r.myId,{cards:{},stock:{},perks:[]},p,d,1.3);
  assert.equal(r.site.travel,undefined);
  const u={x:0,y:1,dx:.003,dy:-.002,sprint:false};
  for(let i=0;i<40;i++){
    r.look(u,1/60);
    assert.equal(r.move(1/60,u),true);
    const pose=r.pose();
    assert.equal(pose.duck,0);assert.equal(pose.pos.y,p.y);
    assert.ok(Math.abs(Math.hypot(pose.pos.x-p.x,pose.pos.z-p.z)-.022)<1e-5);
    assert.ok(!pose.seat&&!pose.hide);
  }
  assert.ok(hall.spawn.distanceTo(r.local.position)>2&&p.pitch<0&&p.yaw>0);
  assert.equal(g.s.stats.distance,0);
  assert.ok(scene.children.length);
  close();
});
