import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Group,Vector3} from 'three';
import {mirrorSlot,placeMirror} from '../src/bay/rear-view.js';

const overlap=(a,b)=>a.x+a.w>b.x&&b.x+b.w>a.x&&a.y+a.h>b.y&&b.y+b.h>a.y;
for(const timed of [true,false])test((timed?'racing':'free drive')+' • the mirror fits outside the controls, speed, clock and camera cutout',()=>{
  for(const [width,height,l] of [[568,320,10],[640,360,25],[812,375,44],[852,393,59],[1024,768,12],[1280,720,22]]){
    const t=8,r=width-l,bounds={l,r,t,b:height-22};
    const controls=[{x:r-155,y:t,w:155,h:44}];
    const plan={width,height,bounds,slots:controls,fixed:[]};
    const slot=mirrorSlot(plan,null,timed);
    assert.ok(slot,'no mirror at '+width);
    assert.ok(slot.x>=l&&slot.y>=t&&slot.x+slot.w<=r&&slot.y+slot.h<height*.322);
    assert.ok(!controls.some(v=>overlap(slot,v)));
    assert.ok(!overlap(slot,{x:l,y:t,w:151,h:39}));
    if(timed)assert.ok(!overlap(slot,{x:width/2-101,y:t,w:202,h:87}));
    const cam=new PerspectiveCamera(80,width/height,.034,500),screen=new Group();
    cam.position.set(150,12,299);cam.rotation.set(.265,-1.724,.083,'YXZ');cam.updateMatrixWorld();
    placeMirror(screen,cam,slot,width,height);
    for(const x of [0,1])for(const y of [0,1]){
      const uv=screen.localToWorld(new Vector3(x-.5,.5-y,0)).project(cam);
      assert.ok(Math.abs((uv.x+1)*width/2-(slot.x+x*slot.w))<1e-6);
      assert.ok(Math.abs((1-uv.y)*height/2-(slot.y+y*slot.h))<1e-6);
    }
  }
});

test('an edited button moves the mirror and a blocked mirror skips the extra render',()=>{
  const plan={width:844,height:390,bounds:{l:34,r:810,t:8,b:369},fixed:[],slots:[]};
  const before=mirrorSlot(plan,null,true),buttons=new Map([['Moved',before]]);
  assert.ok(!overlap(mirrorSlot(plan,buttons,true),before));
  buttons.set('Editing',{x:0,y:0,w:844,h:390});
  assert.equal(mirrorSlot(plan,buttons,true),null);assert.equal(mirrorSlot(null),null);
});
