import test from 'node:test';
import assert from 'node:assert/strict';
import {crossPassage,passCamera,guardCamera} from '../src/bay/passage.js';
import {localToWorld,inFrame} from '../src/bay/space.js';
import {Input} from '../src/bay/input.js';
import {wrap} from '../src/bay/math.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} ≠ ${b}`);
function frame(dir=0,e=0){
  return {x:1,y:.04,z:-6,width:1.82,height:2.58,dir,open:true,ready:true,t:1,preview:true,
    exit:{x:-4,y:1.8,z:8,dir:e},dest:{}};
}
test('sideways, backward and airborne velocity and view round trip with no displacement through rotated frames',()=>{
  for(const a of [0,Math.PI,-1.113])for(const b of [0,Math.PI,1.514]){
    const d=frame(a,b),back={...frame(),...d.exit,dir:b+Math.PI,exit:{...d,dir:d.dir+Math.PI}};
    for(const x of [-.48,0,.48])for(const [vx,vz] of [[.41,-5.12],[3.26,.31],[-2.282,1.74]]){
      const old=localToWorld(d,x,.38,.035),p={...localToWorld(d,x,.38,-.018),vx,vz,yaw:1.81,pitch:-.07,
        air:true,walk:.882,phase:1.42,vy:1.32,duck:0,eye:1.51};
      const through=crossPassage(d,old,p);assert.ok(through);
      near(Math.hypot(through.vx,through.vz),Math.hypot(vx,vz));
      near(inFrame(d.exit,through).x,x);near(inFrame(d.exit,through).z,-.018);
      const arrived=crossPassage(back,through,{...through,...localToWorld(back,-x,.38,-.037)});
      for(const k of ['vx','vz','pitch','yaw','phase','vy','eye','walk'])near(arrived[k],p[k]);
      near(inFrame(d,arrived).z,.037);near(inFrame(d,arrived).x,x);assert.equal(arrived.air,true);
      const mode=passCamera(2,.139,d,'town','foyer');near(mode.orbit,wrap(.139+b-a));assert.equal(mode.cameraMode,2);
    }
  }
});
test('a passage only accepts a crossing from its front inside the frame when ready',()=>{
  const d=frame(),a=localToWorld(d,0,0,.048),p={...localToWorld(d,0,0,-.048),yaw:0};
  for(const change of [{ready:false},{t:.8},{open:false},{dest:null}])assert.equal(crossPassage({...d,...change},a,p),undefined);
  assert.equal(crossPassage(d,p,a),undefined);assert.equal(crossPassage(d,p,p),undefined);
  assert.equal(crossPassage(d,{...a,x:2},{...p,x:2}),undefined);
  assert.equal(crossPassage(d,{...a,y:1.1},{...p,y:1.1}),undefined);
  assert.ok(crossPassage(d,{...a,y:1.1},{...p,y:1.1,duck:true}));
  assert.equal(passCamera(0,0,d,'foyer','bell').cameraMode,1);
  assert.equal(passCamera(1,0,d,'motel','survival').cameraMode,0);
});
test('the near plane stays on the viewing side under first person lead and third person trailing',()=>{
  for(const dir of [0,.329,Math.PI,-1.279]){
    const d=frame(dir),p={...localToWorld(d,0,0,.006),eye:1.59},w={portals:[d]};
    const cam=localToWorld(d,0,1.59,-.091);
    assert.equal(guardCamera(w,p,cam),false);near(inFrame(d,cam).z,.061);
    const third=localToWorld(d,0,2.13,-3.164);
    assert.equal(guardCamera(w,p,third),true);near(inFrame(d,third).z,.061);
    const away=localToWorld(d,0,1.59,2.383);
    assert.equal(guardCamera(w,p,away),false);near(inFrame(d,away).z,2.383);
  }
});
test('crossing keeps stick, look and movement keys but cancels every held action and work gesture',()=>{
  const history=[],stick={type:'stick',max:47},look={type:'look',max:2};
  const h=Object.assign(Object.create(Input.prototype),{
    g:{action:(...a)=>history.push(a),pointer:k=>history.push([k])},keys:new Set(['KeyF','KeyW','ShiftLeft','ArrowRight','Space']),
    held:new Map([['main',{at:0,source:3}]]),pointers:new Map([[1,stick],[2,look],[3,{type:'button'}],[4,{type:'work'}]]),
    stickID:1,lookID:2,stick:{x:1,y:0},lastTap:{at:1},turnX:41,turnY:-7
  });
  h.reset(true);
  assert.deepEqual([...h.keys],['KeyW','ShiftLeft','ArrowRight']);assert.deepEqual([...h.pointers.keys()],[1,2]);
  assert.equal(h.held.size,0);assert.equal(h.stick.x,1);assert.ok(look.max>10);assert.equal(h.lastTap,null);
  assert.equal(history[0][0],'cancel');assert.deepEqual(history[1].slice(0,2),['main','cancel']);
});
