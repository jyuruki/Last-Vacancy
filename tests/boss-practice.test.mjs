import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EnemyDirector } from '../src/enemies.js';
import { ProvingHall } from '../src/proving-hall.js';
import { DUELISTS, DUEL_ATTACKS, activeFootprint, duelZones, insideFootprint } from '../src/boss-duels.js';

test('every solo drill spawns the selected wave-18 boss, paints both casts, and awards no drops',()=>{
  for(let id=1;id<=8;id++)for(const enraged of [false,true]){
    const scene=new THREE.Scene(), hall=new ProvingHall(scene,{venue:'TerminalZero',seed:'PROVING-HALL'});
    const p={position:hall.spawn.clone(),velocity:new THREE.Vector3(),forward:new THREE.Vector3(0,0,-1),health:100,maxHealth:100};
    const contacts=[],kills=[],drops=[];
    const d=new EnemyDirector(scene,hall,{onPlayerHit:amount=>contacts.push(amount),onKill:(e,ctx)=>kills.push(ctx),onDrop:x=>drops.push(x)});
    try{
      const e=d.spawn('boss',hall.bossSpawn,{wave:18,practice:true,species:id,enraged});
      assert.equal(e.maxHealth,1784);assert.equal(e.health,enraged?892:1784);assert.equal(e.name,DUELISTS[id-1][0]);
      assert.equal(e.nextBossAction,1.3);assert.equal(d.pending,0);assert.equal(d.activeCount,0);
      let now=1.3;
      // Enter through the director update path and allow each beat to resolve.
      for(let cast=0;cast<2;cast++){
        e.attackAge=-1;e.nextBossAction=now;e.stunUntil=0;
        e.position.copy(hall.bossSpawn);p.position.copy(hall.spawn);
        d.update(.02,now,p);const a=e.bossAction;
        assert.equal(a.kind,id+8*cast);assert.equal(a.fierce,enraged);assert.ok(a.marker.children.length>0);
        const {windup,release}=DUEL_ATTACKS[a.kind];
        const end=now+windup+release+.04;
        while(now<end){now+=.02;d.update(.02,now,p);}
        assert.equal(e.bossAction,null);assert.equal(a.marker.parent,null);
        now+=.02;
      }
      assert.equal(p.health,100);assert.ok(contacts.every(n=>Number.isFinite(n)&&n>0));
      d.damage(e,100000,{weaponId:'Pistol'});assert.equal(kills.length,1);assert.equal(kills[0].practice,true);
      assert.equal(kills[0].bossReward,null);assert.deepEqual(drops,[]);
    }finally{d.dispose();hall.dispose();}
    assert.equal(scene.children.length,0);
  }
});

test('the train nose moves along its lane and jump clearance applies only to low waves',()=>{
  const from=new THREE.Vector3(0,0,-5),to=new THREE.Vector3(),forward=new THREE.Vector3(0,0,1);
  const cast={kind:8,from,to,forward,fierce:false,marks:[]};
  const train=duelZones(cast,1.4)[0];
  assert.equal(insideFootprint(activeFootprint(train,1.4),to),false);
  assert.equal(insideFootprint(activeFootprint(train,1.53),to),true);
  const wave=duelZones({...cast,kind:2},1.96)[0],foot=from.clone().addScaledVector(forward,4.7);
  assert.equal(insideFootprint(wave,foot),true);foot.y=.38;assert.equal(insideFootprint(wave,foot),false);
});

test('the hall keeps the player inside the chamber and bullets stop at its walls',()=>{
  const scene=new THREE.Scene(),hall=new ProvingHall(scene,{venue:'Nature',seed:1});
  assert.equal(hall.canMove(11.9,0,0,.3),false);assert.equal(hall.canMove(0,0,5,.3,1.8),false);
  assert.equal(hall.raycastDistance(new THREE.Vector3(0,1.6,0),new THREE.Vector3(1,0,0),100),12);
  assert.equal(hall.roomAt(hall.spawn).address,'The Proving Hall');
  assert.ok(hall.interactables.some(i=>i.type==='practice-console'));hall.dispose();
});
