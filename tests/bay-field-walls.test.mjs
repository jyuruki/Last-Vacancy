import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {behindWall} from '../src/bay/field-walls.js';
import {fixture} from './support/bay-site.mjs';
import {Trip} from '../src/bay/trip.js';
import {hash} from '../src/bay/math.js';
import {installPursuit} from '../src/bay/field-pursuit.js';
import {EnemyDirector} from '../src/enemies.js';

const v=(x,z,y=0)=>new Vector3(x,y,z);
test('Printworks rejects isolated corners while still admitting a full opening Chaos wave',t=>{
  const seed='283376047',venue='Motel';
  const {n,run,local:m}=fixture(t,venue,true,seed);
  m.position.set(-46.92,0,-3.26);m.forward.set(-1,0,.032).normalize();
  assert.equal(n.roomAt(m.position).name,'Motor league printworks');
  const d=run.director=new EnemyDirector(n.scene,n,{mutationSeed:hash(seed+':strains')});
  t.after(()=>d.dispose());
  Object.assign(run,{time:0,wave:1,plan:{venue,seed,chaos:true},closest:Trip.prototype.closest,steps:0});
  const h=installPursuit(run,d);
  for(const p of [v(-47.57,4.11),v(-51.91,6.32)]){
    assert.ok(n.canMove(p.x,p.z,p.y,.303));
    assert.ok(n.path(p,m.position).length);
    assert.equal(h.approach.viable(p,m),false);
  }
  const seen=new Set();
  d.startWave(1);d.pending+=2;
  for(let i=0;i<60*40&&!d.waveComplete;i++){
    const dt=1/60;run.time+=dt;m.time=run.time;d.update(dt,run.time,m);h.watch();
    for(const e of d.enemies)if(e.alive){
      const p=e.position;
      if(!seen.has(e.id))seen.add(e.id);
      if(e.wakeUntil>m.time||p.distanceTo(m.position)>13.5)continue;
      const eye=v(m.position.x,m.position.z,1.54);
      const ray=p.clone().sub(m.position);
      const distance=ray.length();
      if(n.raycastDistance(eye,ray.normalize(),distance)>distance-.21)d.damage(e,1e5,{});
    }
  }
  assert.equal(seen.size,7);assert.equal(d.remaining,0);assert.equal(h.evacuated,0);
});
test('Side panels stop only a route through their actual height and span',()=>{
  const data={rooms:[{id:0,height:300,module:64}],shapes:[[0,17,100,0,150,300,2,300,0,90,0,true,0]]};
  assert.ok(behindWall(data,0,v(0,0),[v(2,0)]));
  assert.ok(behindWall(data,0,v(0,0),[v(.1,0),v(1,0),v(2,0)]));
  assert.ok(!behindWall(data,0,v(0,0),[v(0,2),v(2,2),v(2,0)]));
  assert.ok(!behindWall(data,0,v(0,0,4),[v(2,0,4)]));
  assert.ok(!behindWall(data,1,v(0,0),[v(2,0)]));
});
