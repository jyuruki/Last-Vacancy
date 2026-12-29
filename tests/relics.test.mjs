import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { RELICS, relicDeck, SurvivalRelics } from '../src/relics.js';

function fixture() {
  const world={nativeSeed:173,groundY:()=>0,raycastDistance:(_p,_d,limit)=>limit};
  const art=[], collected=[];
  const relics=new SurvivalRelics(world,{
    makeArt(){const obj={update(){},dispose(){this.disposed=true;}};art.push(obj);return obj;},
    onCollect:gift=>collected.push(gift.id),burst(){},beam(){}
  });
  const game={time:0,health:78,maxHealth:100,position:new Vector3(),velocity:new Vector3(),points:0,
    director:{enemies:[],stun(e,s){e.stunned=s;},convert(e,s,c){e.owner=c;e.convertedUntil=game.time+s;},rewind(e,s){e.rewound=s;}}
  };
  const kill=(type='normal',position=new Vector3())=>relics.creditedKill(game,{type,position});
  const tick=time=>{game.time=time;relics.update(game,game.position);};
  const activate=id=>{
    relics.items.length=0;
    const item={gift:RELICS.find(g=>g.id===id),claimed:true,until:game.time+30,ready:0,nextPulse:game.time,previous:game.position.clone(),walked:0};
    relics.items.push(item);return item;
  };
  return {world,relics,art,collected,game,kill,tick,activate};
}

test('credited kills, floor fallback and bosses feed an independent twelve-form deck',()=>{
  const {relics,world,game,kill}=fixture();
  game.practice=true; kill('boss'); game.practice=false;
  for(let i=0;i<5;i++)kill();
  assert.equal(relics.items.length,0);
  world.groundY=x=>x===77?-Infinity:0;
  kill('normal',new Vector3(77,0,0));assert.equal(relics.draw,0);
  kill();assert.equal(relics.items.length,1);
  for(let i=0;i<31;i++)kill(); assert.equal(relics.items.length,1);
  kill();assert.equal(relics.items.length,2);
  for(let i=0;i<10;i++)kill('boss',new Vector3(77,0,0));
  assert.ok(relics.items.every(r=>r.position.equals(new Vector3(0,.75,0))));
  assert.equal(new Set(relics.items.map(r=>r.gift.id)).size,12);
  assert.deepEqual(relics.items.map(r=>r.gift),relicDeck(world.nativeSeed,0));
  assert.notDeepEqual(relicDeck(world.nativeSeed,1),relicDeck(world.nativeSeed,0));
});

test('walk-over pickup checks age, height, walls and revive; activation and ground expiry have separate clocks',()=>{
  const {relics,world,game,kill,tick,art,collected}=fixture();
  kill('boss');const item=relics.items[0];
  tick(.34);assert.equal(item.claimed,false);
  game.position.y=2;tick(1);assert.equal(item.claimed,false);
  game.position.y=0;world.raycastDistance=()=>0;tick(3);assert.equal(item.claimed,false);
  world.raycastDistance=(_a,_b,limit)=>limit;game.revivingUntil=7;tick(4);assert.equal(item.claimed,false);
  game.revivingUntil=0;tick(6);assert.equal(item.until,36);assert.deepEqual(collected,[item.gift.id]);assert.equal(art[0].disposed,true);
  kill('boss',new Vector3(3,0,0));tick(35.9);assert.equal(relics.items.length,2);tick(36);assert.equal(relics.items.length,0);assert.equal(art[1].disposed,true);
});

function crowd(game){
  const enemy=x=>({position:new Vector3(x,0,0),alive:true,chillUntil:0,frozenUntil:0,burnUntil:0,burnDamage:0});
  const members=Array.from({length:6},(_,i)=>enemy((i+1)/2));
  const boss={...enemy(.3),type:'boss'};
  game.director.enemies=[...members].reverse().concat(boss,{...enemy(.1),convertedUntil:60},{...enemy(.1),wakeUntil:60},{...enemy(.1),practice:true},{...enemy(.1),alive:false},enemy(12));
  return {members,boss};
}

test('Eclipse and Prism guard incoming hits and Sunken Bell retaliates only on an unblocked hit in range',()=>{
  const {relics,game,activate}=fixture(); const {members,boss}=crowd(game);
  const bell=activate('SunkenBell');bell.until=40;
  relics.items.push({...bell,gift:RELICS.find(g=>g.id==='PrismTide')},{...bell,gift:RELICS.find(g=>g.id==='EclipseDial')});
  assert.equal(relics.guard(40,game),0);assert.equal(members[0].stunned,undefined);
  assert.equal(relics.guard(40,game),20);assert.equal(bell.ready,4);
  assert.ok(members.every(e=>e.stunned===2));assert.equal(boss.stunned,undefined);
  members[0].stunned=0;game.time=3;relics.guard(40,game);assert.equal(members[0].stunned,0);
  game.time=7;assert.equal(relics.guard(40,game),0);assert.match(relics.activeText(7),/Recharging 7s/);
  game.time=41;assert.equal(relics.guard(40,game),40);
});

test('periodic relics use their PC radii, nearest-target limits and pulse intervals',()=>{
  const {game,world,activate,tick}=fixture();const {members,boss}=crowd(game);
  activate('OrchidChoir');tick(1);assert.equal(game.health,94);tick(3);assert.equal(game.health,94);tick(4);assert.equal(game.health,100);
  activate('StormReliquary');tick(4);assert.deepEqual(members.map(e=>e.stunned||0),[1.55,1.55,1.55,0,0,0]);
  activate('ClockworkComet');tick(4);assert.deepEqual(members.map(e=>e.rewound||0),[2.6,2.6,2.6,2.6,0,0]);
  activate('WinterCrown');tick(4);assert.ok(members.every(e=>e.chillUntil===6.35));
  activate('EventHorizon');tick(4);assert.equal(members[0].frozenUntil,6.65);assert.equal(members[1].frozenUntil,0);
  game.id='crew2';activate('PaperDragon');members[0].burnUntil=10;members[0].burnDamage=20;tick(4);
  assert.equal(members[1].burnContext.attacker,'crew2');assert.equal(members[0].burnDamage,20);assert.equal(members[1].burnDamage,12);assert.equal(members[2].burnDamage,0);
  activate('SignalBloom');tick(4);assert.equal(game.points,48);world.raycastDistance=()=>0;tick(9);assert.equal(game.points,48);
  game.director.enemies=[boss];world.raycastDistance=(_p,_d,max)=>max;tick(14);assert.equal(game.points,56);
  game.director.enemies=members;activate('MothLantern');tick(14);assert.equal(members[0].convertedUntil,21);
  assert.deepEqual(members[0].owner,{attacker:'crew2',weaponId:'MothLantern'});
});

test('Jade pays for walking distance and skips transit, teleports and stationary ticks',()=>{
  const {game,activate,tick}=fixture();activate('JadeOrrery');game.velocity.x=4;
  for(let i=1;i<=10;i++){game.position.x+=1;tick(i*.25);}assert.equal(game.points,35);
  game.position.x+=100;tick(3);game.metro={rider:'line-1'};
  for(let i=13;i<=24;i++){game.position.x+=1;tick(i*.25);}assert.equal(game.points,35);
  game.metro=null;game.velocity.x=0;game.position.x+=1;tick(7);assert.equal(game.points,35);
});

test('Signal Bloom measures a giant boss from its capsule rather than its enlarged artwork',()=>{
  const {game,activate,tick}=fixture();
  game.director.enemies=[{type:'boss',alive:true,position:new Vector3(6.1,0,0),scale:4}];
  activate('SignalBloom');tick(1);
  assert.equal(game.points,8);
  game.director.enemies[0].position.y=1.4;tick(6);
  assert.equal(game.points,8,'the real vertical distance still excludes a boss outside the radius');
});
