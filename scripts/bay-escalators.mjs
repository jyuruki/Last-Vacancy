// Headless collision and pursuit test. Each resident is removed after its
// first windup. No weapons, damage to the player, rendering or save changes.
import assert from 'node:assert/strict';
import {EnemyDirector} from '../src/enemies.js';
import {Trip} from '../src/bay/trip.js';
import {installPursuit} from '../src/bay/field-pursuit.js';
import {fixture,prepareMetro} from '../tests/support/bay-site.mjs';

const round=p=>p.toArray().map(x=>+x.toFixed(2));
// Add --islands to include the lower walk between boarding platforms.
const seeds=process.argv.slice(2).filter(a=>a!=='--islands');
const hz=Number(process.env.BAY_HZ||30),wave=Number(process.env.BAY_WAVE||10);
await prepareMetro();
let missed=0;
for(const seed of seeds.length?seeds:['283376046']){
  const undo=[],venue='TerminalZero';
  const {n,run,local:m,open}=fixture({after:fn=>undo.push(fn)},venue,true,seed);
  const stats={seed,hz,wave,flights:0,encounters:0,walkers:0,attacks:0,resets:0,longest:0};
  open();
  Object.assign(run,{time:0,wave,plan:{venue,seed,chaos:false},closest:Trip.prototype.closest,steps:0});
  function check(id,k,target,start,underpass=false){
    const attacking=new Set();
    const d=run.director=new EnemyDirector(n.scene,n,{onEvent:o=>{if(o.type==='enemy-attack')attacking.add(o.enemy.id);}});
    const pursuit=installPursuit(run,d);
    m.position.copy(target);run.time=m.time=0;stats.encounters++;
    try{
      const all=start.map((q,ordinal)=>d.spawn(underpass&&ordinal>=3&&ordinal<6?'stalker':'normal',q,{wave,ordinal}));
      assert.ok(all.every(Boolean));stats.walkers+=all.length;
      const dt=1/hz;
      for(let i=0;i<hz*93&&attacking.size<all.length;i++){
        run.time+=dt;m.time=run.time;d.update(dt,run.time,m);pursuit.watch();
        for(const e of all)if(e.alive&&attacking.has(e.id))d.damage(e,1e6,{});
      }
      for(const [i,e] of all.entries())if(!attacking.has(e.id)){
        missed++;
        if(missed<12)console.log('stalled',JSON.stringify([id,k,round(m.position),round(start[i]),round(e.position),e.path.slice(e.pathIndex,e.pathIndex+3).map(round)]));
      }
      stats.resets+=pursuit.evacuated;stats.attacks+=attacking.size;
      stats.longest=Math.max(stats.longest,+run.time.toFixed(2));
    }finally{d.dispose();}
  }
  try{
    for(const a of n.physics.passages){
      if(a.navigationOnly||n.rooms[a.a].metroKind!=='hall'||n.rooms[a.b].metroKind!=='platform')continue;
      stats.flights++;
      function lane(fraction,k){
        const q=a.path[1].clone().lerp(a.path[2],fraction);
        const off=k*a.width*2/3;
        q.x-=off*a.normal.z;q.z+=off*a.normal.x;
        q.y=n.groundY(q.x,q.z,q.y);
        assert.ok(Number.isFinite(q.y)&&n.canMove(q.x,q.z,q.y,.3),JSON.stringify([a.id,fraction,k,round(q)]));
        return q;
      }
      for(const k of [-1,0,1]){
        const fraction=k<0?.75:k>0?.32:.55;
        const start=[];
        for(const side of [0,1])for(const j of [-1,0,1]){
          start.push(lane(side,j).addScaledVector(a.normal,side?1.39:-1.39));
        }
        for(const j of [-1,0,1])if(j!==k)start.push(lane(fraction,j));
        check(a.id,k,lane(fraction,k),start);
      }
    }
    if(process.argv.includes('--islands')){
      stats.underpasses=0;
      for(const [id,i] of n.physics.interiors){
        if(!i.islandUnderpass)continue;
        stats.underpasses++;
        for(const stair of i.stairs){
          const [a,b,c]=stair.path,dir=a.clone().sub(c).setY(0).normalize();
          const other=i.stairs.find(o=>o!==stair);
          const side=dir.clone().set(-dir.z,0,dir.x);
          const sign=Math.sign(a.clone().sub(i.origin).dot(side));
          const target=c.clone().addScaledVector(dir,38).addScaledVector(side,3.7*sign);
          target.y=n.groundY(target.x,target.z,target.y);
          assert.ok(n.canMove(target.x,target.z,target.y,.34),'platform '+id);
          const start=[];
          for(const k of [-1,0,1])for(const entry of [b,other.path[1],other.access.clone().addScaledVector(dir,-2.24)]){
            const q=entry.clone().addScaledVector(side,k*1.62);
            q.y=n.groundY(q.x,q.z,q.y);
            assert.ok(n.canMove(q.x,q.z,q.y,.34));
            start.push(q);
          }
          check('island '+id,sign,target,start,true);
        }
      }
      assert.ok(stats.underpasses);
    }
    assert.ok(stats.flights);console.log(JSON.stringify(stats));
  }finally{for(const f of undo)f();}
}
assert.equal(missed,0);
