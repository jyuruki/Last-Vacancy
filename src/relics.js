import { Vector3 } from 'three';
import { MetroRandom } from './metro-plan.js';
import { hashSeed } from './world-data.js';

// The order is part of the PC deck. A separate seeded stream makes the draw
// independent of ordinary power-ups, enemy AI and cosmetic randomness.
export const RELICS = [
  ['EclipseDial', 'Block one hit every 7s', [1,.72,.25], 0],
  ['OrchidChoir', 'Heal nearby allies', [1,.35,.68], 3],
  ['StormReliquary', 'Chain stun', [.52,.46,1], 4],
  ['ClockworkComet', 'Rewind pursuers', [1,.64,.21], 7],
  ['WinterCrown', 'Slow nearby enemies', [.38,.83,1], 2],
  ['SunkenBell', 'Stun on taking a hit', [.21,.93,.84], 0],
  ['MothLantern', 'Charm a pursuer', [1,.83,.32], 9],
  ['EventHorizon', 'Hold the nearest enemy', [.75,.35,1], 3],
  ['JadeOrrery', 'Earn points on foot', [.32,1,.58], .25],
  ['SignalBloom', 'Earn points in crowds', [1,.47,.3], 5],
  ['PrismTide', 'Take half damage', [.36,.88,1], 0],
  ['PaperDragon', 'Ignite nearby enemies', [1,.29,.13], 4]
].map(([id,effect,tint,period]) => ({id, label:id.replace(/([a-z])([A-Z])/g,'$1 $2'), effect,tint,period}));

const lifetime = 30;
export function relicDeck(seed, cycle) {
  // Unreal's HashCombineFast(uint32,uint32) followed by FRandomStream.
  const a = seed >>> 0;
  const stream = new MetroRandom(a ^ (cycle + 0x9e3779b9 + (a << 6) + (a >>> 2)));
  const deck = [];
  for (const definition of RELICS) {
    const index = stream.pick(deck.length + 1);
    deck.push(definition);
    [deck[deck.length-1], deck[index]] = [deck[index], definition];
  }
  return deck;
}

const rayDirection = new Vector3();
export function clearSight(world, from, to) {
  rayDirection.subVectors(to, from);
  const distance = rayDirection.length();
  return distance < .02 || world.raycastDistance(from,rayDirection.divideScalar(distance),distance) >= distance-.015;
}

export class SurvivalRelics {
  constructor(world, {makeArt, onCollect, burst, beam}) {
    this.world = world;
    this.seed = world.nativeSeed ?? hashSeed(world.seed);
    this.makeArt = makeArt;
    this.onCollect = onCollect;
    this.burst = burst;
    this.beam = beam;
    this.items = [];
    this.countdown = 6;
    this.draw = 0;
  }

  floorAt(feet) {
    // Native character positions are capsule centres. The browser tracks feet.
    const centerY = feet.y + .88;
    const floor = this.world.groundY(feet.x,feet.z,centerY,.18);
    return Number.isFinite(floor) && floor >= centerY-7.80 && floor <= centerY+.18 ? new Vector3(feet.x,floor+.75,feet.z) : null;
  }

  creditedKill(game, enemy) {
    if (game.practice || enemy.practice) return;
    const boss = enemy.type === 'boss';
    if (!boss && --this.countdown > 0) return;
    const position = this.floorAt(enemy.position) || (boss && game.health>0 && this.floorAt(game.position));
    if (!position) { this.countdown=1; return; }
    const index = this.draw % RELICS.length;
    if (!index) this.deck = relicDeck(this.seed,Math.floor(this.draw/RELICS.length));
    const gift = this.deck[index];
    this.items.push({gift,position,born:game.time,until:game.time+lifetime,ready:0,claimed:false,art:this.makeArt(gift,position)});
    this.draw++;
    this.countdown=32;
  }

  update(game, eye) {
    const now = game.time;
    for (let i=this.items.length-1;i>=0;i--) {
      const item=this.items[i];
      if (now>=item.until) {
        item.art?.dispose(); this.items.splice(i,1); continue;
      }
      if (!item.claimed) {
        const centerY = game.position.y + (game.crouching ? .52 : .88);
        if (now-item.born > .35 && game.health>0 && !game.revivingUntil &&
            Math.abs(centerY-item.position.y)<=.92 && Math.hypot(game.position.x-item.position.x,game.position.z-item.position.z)<=.78 &&
            clearSight(this.world,item.position,new Vector3(game.position.x,centerY,game.position.z))) {
          item.claimed=true; item.until=now+lifetime; item.nextPulse=now;
          item.previous=game.position.clone(); item.walked=0;
          item.art?.dispose(); item.art=null;
          this.onCollect(item.gift);
        } else item.art?.update(now-item.born,eye,this.world);
      }
      if (item.claimed && game.health>0 && item.gift.period && now>=item.nextPulse) {
        item.nextPulse=now+item.gift.period;
        this.pulse(item,game);
      }
    }
  }

  guard(amount,game) {
    let bell;
    for (const item of this.items) {
      if (!item.claimed || item.until<=game.time) continue;
      if (item.gift.id==='EclipseDial' && game.time>=item.ready) {
        item.ready=game.time+7;
        return 0;
      }
      if (item.gift.id==='PrismTide') amount*=.5;
      if (item.gift.id==='SunkenBell') bell=item;
    }
    if (bell && game.time>=bell.ready) this.pulse(bell,game);
    return amount;
  }

  pulse(item, game) {
    const id=item.gift.id, now=game.time, director=game.director;
    if (id==='OrchidChoir') {
      // This port has a single survivor. Converted pursuers are enemies in the PC rules.
      game.health=Math.min(game.maxHealth,game.health+16);
      return;
    }
    if (id==='JadeOrrery') {
      const step=Math.hypot(game.position.x-item.previous.x,game.position.z-item.previous.z);
      item.previous.copy(game.position);
      if (step<2.30 && !game.transit?.riding && !game.metro?.rider && Math.hypot(game.velocity.x,game.velocity.z)>.20) item.walked+=step;
      if (item.walked>=10) { item.walked-=10; game.points+=35; }
      return;
    }
    const radius=id==='StormReliquary'?9:id==='SunkenBell'?4.1:6.2;
    const here=game.position.clone(); here.y+=game.crouching?.52:.88;
    const target=new Vector3();
    const nearby=director.enemies.flatMap(enemy=>{
      if (!enemy.alive || enemy.practice || enemy.wakeUntil>now || enemy.convertedUntil>now || (enemy.type==='boss' && id!=='SignalBloom')) return [];
      // PC relics query actor/capsule centres. A boss's enlarged artwork does
      // not move its capsule or change the distance to its physical position.
      target.copy(enemy.position); target.y+=.87;
      const distance=here.distanceToSquared(target);
      return distance<=radius*radius && clearSight(this.world,here,target) ? [{enemy,distance}] : [];
    }).sort((a,b)=>a.distance-b.distance).map(({enemy})=>enemy);
    if (id==='SignalBloom') { game.points+=8*Math.min(6,nearby.length); return; }
    if (!nearby.length) return;
    const first=nearby[0];
    const at=enemy=>enemy.position.clone().add(new Vector3(0,.9,0));
    switch (id) {
      case 'MothLantern': director.convert(first,7,{attacker:game.id,weaponId:'MothLantern'}); break;
      case 'ClockworkComet': for (const enemy of nearby.slice(0,4)) director.rewind(enemy,2.6); break;
      case 'StormReliquary': {
        let previous=here;
        for (const enemy of nearby.slice(0,3)) {
          const end=at(enemy); director.stun(enemy,1.55); this.beam(previous,end,0xa5b1ff,.18,.024); previous=end;
        }
        break;
      }
      case 'WinterCrown':
        for (const enemy of nearby) enemy.chillUntil=Math.max(enemy.chillUntil,now+2.35);
        this.burst(at(first),0xa4deff,.6); break;
      case 'SunkenBell':
        for (const enemy of nearby) director.stun(enemy,2);
        item.ready=now+4; this.burst(here,0x9ff4e8,.85); break;
      case 'EventHorizon':
        first.frozenUntil=Math.max(first.frozenUntil,now+2.65); director.stun(first,2.65);
        this.burst(at(first),0xb4dfff,.65); break;
      case 'PaperDragon':
        for (const enemy of nearby.slice(0,2)) {
          if (enemy.burnUntil<=now || enemy.burnDamage<=12) {
            enemy.burnContext={weaponId:'PaperDragon',attacker:game.id}; enemy.burnDamage=12; enemy.burnTier=1; enemy.burnUntil=now+2.1;
          }
          this.burst(at(enemy),0xff794c,.55);
        }
        break;
    }
  }

  activeText(now) {
    return this.items.filter(item=>item.claimed && item.until>now).map(({gift,until,ready})=>{
      const detail=ready>now?`Recharging ${Math.ceil(ready-now)}s`:gift.effect;
      return `${gift.label} · ${Math.ceil(until-now)}s · ${detail}`;
    }).join('\n');
  }

  dispose() {
    for (const item of this.items) item.art?.dispose();
    this.items.length=0;
  }
}
