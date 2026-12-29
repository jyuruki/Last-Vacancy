import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {arrowFlight,advanceArrow,forecastArrow} from '../src/bay/bell-arrows.js';
import {Vector3,Group} from 'three';
import {knightPose} from '../src/bay/bell-arms.js';
import {dispose} from '../src/bay/kit.js';

const actor={x:0,y:0,z:0,yaw:0,pitch:0};
const foe=(z,id='target')=>({id,kind:'warden',hp:100,x:0,y:0,z});
function world(t){
  const w=new Space({},'bell');t.after(()=>w.free());return w;
}
function flight(w,p,pull,foes,hz=60,pierce=1){
  const m=arrowFlight(w,p,pull),contacts=[];m.pierce=pierce;
  let impact;
  for(let i=0;i<2*hz;i++){
    impact=advanceArrow(w,m,foes,1/hz,(e,high)=>contacts.push([e.id,high]));
    if(impact||m.life<=0)break;
  }
  return {m,contacts,impact};
}
test('the nock on the posed knight is the launch point at all draw lengths and bearings',t=>{
  const w=world(t),rig={rig:new Group()};
  t.after(()=>dispose(rig.rig));
  for(const yaw of [-2.7,-.5,0,1.83])for(const pitch of [-1,.031,.723])for(const draw of [0,.39,1]){
    const p={...actor,x:-2,y:3,z:5,yaw,pitch},m=arrowFlight(w,p,draw);
    knightPose(rig,{slot:3,drawing:true,draw},0,p);
    const nock=rig.armsKit.arrow.position.clone().applyQuaternion(rig.rig.quaternion)
      .applyAxisAngle(new Vector3(0,1,0),Math.PI-yaw).add(p);
    assert.ok(nock.distanceTo(m)<.0001);
  }
});

test('a thin panel blocks the nock offset, the extended shaft and a high-speed shot behind the panel',t=>{
  for(const z of [-.04,-.53,-3.81]){
    const w=world(t);w.solid(0,1.47,z,2,2,.013);
    const target=foe(z-.38),foes=[target];
    for(const hz of [30,60]){
      const {contacts,impact}=flight(w,actor,1,foes,hz);
      assert.deepEqual(contacts,[]);
      assert.equal(impact,'surface');
      assert.equal(forecastArrow(w,actor,1,foes).surface,true);
    }
  }
});

test('piercing crosses in physical order, hits once per foe and stops at solid cover',t=>{
  const w=world(t);w.solid(0,1,-4,2,3,.14);
  const list=[foe(-4.7,'third'),foe(-2.933,'second'),foe(-2.813,'first')];
  for(const hz of [30,60,120]){
    const {contacts,impact}=flight(w,actor,1,list,hz,3);
    assert.deepEqual(contacts.map(([k])=>k),['first','second']);
    assert.equal(impact,'surface');
    assert.equal(forecastArrow(w,actor,1,list).enemy.id,'first');
  }
});

test('static aim forecast matches release at both step rates, including a head-height arc and a falling miss',t=>{
  const w=world(t);
  const cases=[[0,1,-13],[.035,.71,-9],[-.23,.3,-10],[.107,1,-4]];
  for(const [pitch,pull,z] of cases){
    const p={...actor,pitch},foes=[foe(z)],forecast=forecastArrow(w,p,pull,foes);
    for(const hz of [30,60]){
      const {m,impact,contacts}=flight(w,p,pull,foes,hz);
      assert.ok(Math.abs(m.y-forecast.y)<.001);
      assert.ok(Math.abs(m.z-forecast.z)<.01);
      assert.equal(impact==='surface',forecast.surface);
      assert.equal(contacts[0]?.[0],forecast.enemy?.id);
      assert.equal(contacts[0]?.[1]||false,forecast.high);
    }
  }
});
