import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {liftPose,advanceLift,liftTime,gripTime,startLift,receiveLift} from '../src/bay/carton-lift.js';
import {heldCarton,gripCarton} from '../src/bay/cartons.js';
import {shelfCell,shelfOrder} from '../src/bay/shelf-grid.js';
import {dispose} from '../src/bay/kit.js';
import {cartonScale} from '../src/bay/catalogue.js';

const player={x:9.54,y:.04,z:-1.786,yaw:-Math.PI/2,pitch:-.08};
const floor={id:'table',x:9,y:.04,z:-1.86,kind:'carton',rot:Math.PI*.5};
function actor(p){
  const root=new T.Group();root.position.copy(p);root.rotation.y=Math.PI-p.yaw;
  const box=heldCarton(root);
  return {root,box};
}
function xyz(box){return box.getWorldPosition(new T.Vector3());}

test('a shelf pickup starts in its own cell and slides out before clearing the board',()=>{
  for(const slot of shelfOrder){
    const at=shelfCell(slot),p={...player,z:at.z+.13},lift=startLift(p,null,slot),{root,box}=actor(p);
    gripCarton(box,p,1,lift);
    assert.ok(xyz(box).distanceTo(at)<1e-6);
    let x=at.x;
    for(let i=0;i<10;i++){
      advanceLift(lift,.0097);gripCarton(box,p,.0097,lift);
      const pos=xyz(box);assert.ok(pos.x>=x);x=pos.x;
      assert.ok(Math.abs(pos.y-at.y)<1e-6);
      assert.ok(Math.abs(pos.z-at.z)<1e-6);
    }
    assert.ok(x-.28*cartonScale>7.949);
    dispose(root);
  }
});
test('floor and rack contacts land once, with bounded arms and both grips locked at every rate',()=>{
  for(const slot of [0,19,44,undefined])for(const hz of [15,24,30,45,60,90,120]){
    const p={...player,z:slot===undefined?floor.z:shelfCell(slot).z,pitch:slot>40?-.96:0};
    const {root,box}=actor(p),lift=startLift(p,floor,slot);
    let hits=0;
    for(let frame=0;frame<=hz;frame++){
      if(advanceLift(lift,frame?1/hz:0)){
        hits++;assert.ok(frame/hz>=gripTime&&frame/hz<=gripTime+1/hz);
      }
      const arms=gripCarton(box,p,frame?1/hz:1,lift);
      const {kneeDip:k=0,bendForward:b=0}=liftPose(lift)||{};
      for(const [i,hand] of arms.entries()){
        const s=i?1:-1,shoulder=new T.Vector3(s*.236,1.349-k-.473*(1-Math.cos(b)),.473*Math.sin(b));
        assert.ok(shoulder.distanceTo(new T.Vector3(...hand))<.64);
        if(lift.time>=gripTime){
          assert.ok(Math.abs(hand[0]-box.position.x-s*(.341*cartonScale+.035))<1e-7);
          assert.ok(Math.abs(hand[1]-box.position.y-.306*cartonScale)<1e-7);
          assert.ok(Math.abs(hand[2]-box.position.z+.027)<1e-7);
        }
      }
    }
    assert.equal(hits,1);assert.equal(lift.time,liftTime);assert.equal(box.rotation.y,0);
    assert.equal(liftPose(lift),undefined);dispose(root);
  }
});
test('a visitor reconstructs mid-lift from a public cell or installed carton without replay on arrival',()=>{
  const rig={},a={...player,rackSlot:19,held:'place',liftMs:144},room={objects:new Map([['item:table',{edit:floor}]])};
  const m=receiveLift(rig,a,room,.02);assert.equal(m.time,.144);assert.equal(m.origin.z,shelfCell(19).z);
  assert.equal(receiveLift(rig,a,room,.02),m);assert.ok(m.time>.16);
  a.liftMs=211;receiveLift(rig,a,room,.02);assert.equal(m.time,.211);
  a.liftMs=undefined;assert.equal(receiveLift(rig,a,room,.02),undefined);
  assert.equal(rig.lift,null);
  a.rackSlot=undefined;a.held='box:table';a.liftMs=116;
  const n=receiveLift(rig,a,room,.02);assert.equal(n.origin,floor);
  assert.ok(liftPose(n).kneeDip>.08);a.liftMs=0;
  assert.notEqual(receiveLift(rig,a,room,.02),n);
  assert.equal(startLift({...player,yaw:Math.PI/2},null,19).origin,null);
});