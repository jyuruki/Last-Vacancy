import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {fixture,prepareMetro} from './support/bay-site.mjs';
import {metroFooting,stationChase} from '../src/bay/metro-pursuit.js';
import {Approaches} from '../src/bay/approaches.js';
import {joinUpperLandings} from '../src/bay/station-floors.js';
import {followFloor,installPursuit} from '../src/bay/field-pursuit.js';
import {EnemyDirector} from '../src/enemies.js';
import {MetroService} from '../src/metro-service.js';
import {RAIL,carCenter} from '../src/metro-rail.js';

test('Clock Court and the other metro escalators have continuous support at both ends of all three lanes',async t=>{
  await prepareMetro();
  const {n,open}=fixture(t,'TerminalZero',true,'283376046');open();
  assert.equal(joinUpperLandings(n.nativeData),0);
  let flights=0,joins=0;
  for(const flight of n.physics.passages){
    const path=flight.path;
    const isMetro=n.rooms[flight.a].metroKind==='hall'&&n.rooms[flight.b].metroKind==='platform';
    if(isMetro)flights++;
    for(let k=1;k<path.length;k++){
      const a=path[k-1],b=path[k];
      if(Math.abs(b.y-a.y)<.27)continue;
      const dir=b.clone().sub(a).setY(0),length=dir.length();
      if(length<1)continue;
      const slope=(b.y-a.y)/length;
      dir.normalize();
      for(const lane of isMetro?[-1,0,1]:[0])for(const upper of [false,true]){
        const offset=lane*flight.width*2/3;
        const origin=(upper?b:a).clone();
        origin.x-=offset*dir.z;origin.z+=offset*dir.x;
        for(let i=-15;i<=15;i++){
          const d=i*.004,x=origin.x+dir.x*d,z=origin.z+dir.z*d;
          const y=origin.y+slope*(upper?Math.min(0,d):Math.max(0,d));
          const floor=n.groundY(x,z,y);
          // Shop stairs begin with an authored 18.9 cm riser.
          const tolerance=flight.navigationKind==='shop-stairs'?.2:.06;
          assert.ok(Math.abs(floor-y)<tolerance,'floor in passage '+flight.id+' at '+[x,y,z]);
          if(isMetro)assert.ok(n.canMove(x,z,floor,.32),'player blocked at '+[x,y,z]);
        }
        joins++;
      }
    }
  }
  assert.equal(flights,10);assert.ok(joins>250);
  let stairs=0;
  for(const i of n.physics.interiors.values())if(i.islandUnderpass){
    for(const flight of i.stairs){
      const [a,,b]=flight.path,dir=b.clone().sub(a).setY(0).normalize();
      for(const lane of [-1.62,0,1.62])for(const edge of [a,b]){
        for(let j=-15;j<=15;j++){
          const q=edge.clone().addScaledVector(dir,j*.004);
          q.x-=lane*dir.z;q.z+=lane*dir.x;
          const y=n.groundY(q.x,q.z,q.y);
          assert.ok(Math.abs(y-q.y)<.055&&n.canMove(q.x,q.z,y,.32),'underpass at '+q.toArray());
        }
      }
      stairs++;
    }
  }
  assert.equal(stairs,20);
  const target=new Vector3(2.27,-6.844269312536069,-41.91),wrong=target.clone();
  wrong.x=0;
  const route=stationChase(n,wrong,target);
  assert.equal(route.length,3);assert.ok(route[0].z>-22);assert.ok(route[1].x>1.5);
  assert.deepEqual(route.at(-1),target);
  let cursor=wrong;
  for(const point of route){
    const end=followFloor(n,cursor,point);
    assert.ok(end&&end.distanceTo(point)<.06);
    cursor=end;
  }
  const same=target.clone();same.z+=1;same.y=n.groundY(same.x,same.z,same.y);
  assert.deepEqual(stationChase(n,same,target),[target]);
  const returnUp=stationChase(n,target,new Vector3(0,0,-19));
  assert.ok(returnUp[0].x>1.5&&returnUp[0].z>-22);
});
test('Landing repair only touches the intended sloped entry and preserves the outer edge',()=>{
  const flat=[0,6,72.5,0,-12,148,622,24,0,0,0,true,-1,true,''];
  const ramps={passages:[{path:[[0,0,0],[145,0,0],[2540,0,-1030],[2685,0,-1030]],a:0,b:1,width:309}],
    rooms:[{metroKind:'hall'},{metroKind:'platform'}],shapes:[flat]};
  for(const [i,value] of [[0,1],[1,4],[2,68],[3,7],[5,156],[7,22],[8,2],[9,90],[11,false],[12,0]]){
    const copy=structuredClone(ramps);copy.shapes[0][i]=value;
    assert.equal(joinUpperLandings(copy),0);
  }
  const start=flat[2]-flat[5]/2;
  assert.equal(joinUpperLandings(ramps),1);
  assert.ok(flat[5]>148&&flat[5]<153);
  assert.equal(flat[2]-flat[5]/2,start);
  assert.equal(joinUpperLandings(ramps),0);
});

test('a ceiling slab beside a rider never becomes an entrance, even with only one landing nearby',async t=>{
  await prepareMetro();
  const {n,local:m,run}=fixture(t,'TerminalZero',true,'283376046');
  const a=new Approaches(run,{enemies:[],random:()=>.5});
  // A street-height probe downhill of a rider used to select the roof.
  // A legal headroom and a non-empty path to the nearest room are not
  // sufficient. This led to an unreachable resident at Kawase in wave 8.
  m.position.set(38.25,n.groundY(38.25,-.09,-1.58),-.09);
  const q=new Vector3(45.65,n.groundY(45.65,-.09,m.position.y),-.09);
  assert.ok(n.canMove(q.x,q.z,q.y,.36)&&Math.abs(q.y-m.position.y)<.5);
  assert.equal(n.roomAt(q),n.roomAt(m.position));
  assert.ok(n.path(q,m.position).length);
  assert.ok(q.y-n.groundY(q.x,q.z,-5)>3);
  assert.equal(a.viable(q,m),false);
  assert.ok(!a.shelter(m,[m]).some(c=>c.q.distanceTo(q)<.05));
  let samples=0;
  for(const p of n.physics.passages){
    if(p.navigationOnly||n.rooms[p.a].metroKind!=='hall'||n.rooms[p.b].metroKind!=='platform')continue;
    for(const lane of [-1,0,1])for(const progress of [.01,.1,.22,.41,.49,.51,.66,.85,.93,.99]){
      const rider=m.position.copy(p.path[1]).lerp(p.path[2],progress);
      const side=lane*p.width*2/3;
      rider.x-=side*p.normal.z;rider.z+=side*p.normal.x;
      rider.y=n.groundY(rider.x,rider.z,rider.y);
      assert.ok(metroFooting(n,n.roomAt(rider),rider));
      const roof=rider.clone();roof.y=n.groundY(roof.x,roof.z,roof.y+3.77);
      assert.ok(roof.y-rider.y>3&&Number.isFinite(roof.y));
      assert.equal(metroFooting(n,n.roomAt(roof),roof),false);
      const ok=a.list(m,[m]).filter(c=>a.viable(c.q,m));
      assert.ok(ok.length>=3,JSON.stringify([p.id,lane,progress,ok.length]));
      assert.ok(ok.every(c=>c.q.distanceTo(rider)>=4.85));
      samples++;
    }
  }
  assert.equal(samples,300);
  checkPlatform(n,m,run);
});

function checkPlatform(n,m,run){
  // Aoyagi after the player steps off. The docked car is walkable but
  // cannot carry an approaching resident or supply its emergence point.
  m.position.set(63.384,-10.3,435.755);m.time=0;run.plan={venue:'TerminalZero',chaos:false};
  const d=new EnemyDirector(n.scene,n,{}),h=installPursuit(run,d);
  const service=new MetroService(n,null,m);
  try{
    const t=service.trains.find(t=>t.line.id===1&&t.ordinal===0);
    const arrival=t.line.arrivals[t.line.calls.indexOf(2)]-t.line.offset+3;
    service.update(arrival);
    assert.equal(t.pose.open,1);
    const door=new Vector3(t.pose.x,t.pose.y,t.pose.z+carCenter(0)-RAIL.doorCenter);
    assert.equal(n.groundY(door.x,door.z,door.y),door.y);
    assert.ok(n.canMove(door.x,door.z,door.y,.32));
    assert.ok(n.path(door,m.position).length);
    assert.equal(new Approaches(run,d).viable(door,m),false);
    assert.equal(h.approach.viable(door,m),false);
    assert.equal(d.world.groundY(door.x,door.z,door.y),-Infinity);
    const e=d.spawn('normal',new Vector3(66.8,door.y,door.z),{wave:10,ordinal:0});
    for(let k=0;k<65;k++)d._move(e,.062,0,1/60);
    assert.ok(e.position.x<67.81);
    service.update(arrival+12);
    assert.equal(n.groundY(e.position.x,e.position.z,e.position.y),e.position.y);
    for(let k=0;k<38;k++)d._move(e,-.062,0,1/60);
    assert.ok(e.position.x<66);
  }finally{service.dispose();d.dispose();}
}
