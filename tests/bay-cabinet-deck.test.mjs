import test from 'node:test';
import assert from 'node:assert/strict';
import {Triangle,Vector3} from 'three';
import {group,bake,box,dispose} from '../src/bay/kit.js';
import {Person} from '../src/bay/people.js';
import {cabinetDeck,arcadeFit,homeFit,cabinetPose} from '../src/bay/pixel/deck.js';
import {advance,start,silent,KEY,encode,pushTape,replay} from '../src/bay/pixel/core.js';
import {thirdBell} from '../src/bay/pixel/third.js';

function controls(room,fit){
  return cabinetDeck(room,fit,'red','blue',['yellow','white','green']);
}
test('a six-frame input packet moves an actual stick and keeps quick taps visible for spectators',()=>{
  const r=start(thirdBell,81),copy=structuredClone(r);
  const packet={from:r.t,runs:[]};
  for(let i=0;i<6;i++){
    const move={...silent,x:-1,hit:i===0?KEY.main:0,held:KEY.alt};
    pushTape(packet.runs,encode(move));advance(thirdBell,r,move);
  }
  assert.ok(replay(thirdBell,copy,packet));
  assert.deepEqual(copy.controls,r.controls);
  assert.ok(copy.controls.x<-.96);assert.deepEqual(copy.controls.keys,[3,0,8]);
  for(let i=0;i<16;i++)advance(thirdBell,r,silent);
  assert.deepEqual(r.controls.keys,[0,0,0]);assert.equal(r.controls.x,0);
});

test('joystick and button deformation stays in one merged batch and does not rewrite adjacent cabinets',()=>{
  const world=group(),room=group(world,-31,7.5,59,1.4);
  const cabinet=group(room,1.6,3,-4,-Math.PI/2);
  const deck=controls(cabinet,arcadeFit);
  const other=controls(group(room,2,1,3),arcadeFit);
  box(room,6,2,7,4,4,4,'black');
  bake(room);
  const meshes=[];room.traverse(o=>{if(o.isMesh)meshes.push(o);});
  assert.equal(meshes.length,1);
  const {position:p,normal:n}=meshes[0].geometry.attributes;
  const old=p.array.slice(),before=n.array.slice();
  const first=deck.arm.geometry.attributes.position.count,cap=deck.knob.geometry.attributes.position.count;
  const boundary=first+cap+3*deck.pads[0].button.geometry.attributes.position.count;
  let time=0;
  for(let i=0;i<120;i++){
    const a=i*Math.PI/60;
    deck.sample({controls:{x:Math.cos(a),y:Math.sin(a),keys:[6,0,0],finger:0}},time+=1/60);
    const expected=deck.knob.position.clone().applyMatrix4(cabinet.matrix);
    const center=new Vector3(),v=new Vector3();
    for(let j=first;j<first+cap;j++)center.add(v.fromBufferAttribute(p,j));
    assert.ok(expected.distanceTo(center.divideScalar(cap))<1e-5);
    assert.ok(p.updateRanges.length<=3&&n.updateRanges.length<=3);
  }
  assert.notDeepEqual(p.array,old);assert.notDeepEqual(n.array,before);
  assert.deepEqual(p.array.slice(boundary*3),old.slice(boundary*3));assert.equal(other.knob.position.x,arcadeFit.base[0]);
  for(let i=0;i<42;i++)deck.sample(null,time+=1/60);
  assert.ok(p.array.every((v,i)=>Math.abs(v-old[i])<1e-6));
  assert.ok(n.array.every((v,i)=>Math.abs(v-before[i])<1e-6));
  dispose(world);
});

test('fingertips meet the live key tops and polygonal joystick on public and repaired cabinets',t=>{
  const prior=globalThis.document;
  const ctx={createRadialGradient:()=>({addColorStop(){}}),fillRect(){}};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document;});
  const room=group(),rig=new Person(room),point=new Vector3(),dir=new Vector3(),tri=new Triangle();
  for(const fit of [arcadeFit,homeFit]){
    const panel=group(room),deck=controls(panel,fit);bake(panel);
    const m={x:3,y:.052,z:-4,rot:0,deck,practice:fit===homeFit};
    const faces=[],v=deck.knob.geometry.attributes.position;
    for(let i=0;i<v.count;i+=3){
      tri.setFromAttributeAndIndices(v,i,i+1,i+2);tri.getNormal(dir);
      faces.push([dir.clone(),dir.dot(tri.a)*fit.radius]);
    }
    let time=0;
    for(let i=0;i<8;i++)for(let j=0;j<3;j++){
      m.rot=(i%4)*Math.PI*.5;panel.position.set(m.x,m.y,m.z);panel.rotation.y=m.rot;
      const controls={x:Math.sin(i*Math.PI/4),y:Math.cos(i*Math.PI/4),keys:[0,0,0],finger:j};
      controls.keys[j]=8;
      let pose;
      for(let k=0;k<3;k++)pose=cabinetPose(m,{controls},{safe:()=>true},time+=.2);
      rig.place(pose.pos,pose.yaw);rig.animate(pose);room.updateMatrixWorld(true);
      const gap=[Infinity,Infinity],local=panel.matrixWorld.clone().invert(),button=deck.pads[j].button;
      for(const [side,arm] of rig.arms.entries()){
        assert.ok(arm.low.scale.y+arm.top.scale.y<.60);
        arm.hand.traverse(child=>{
          if(!child.isMesh)return;
          const vertices=child.geometry.attributes.position;
          for(let k=0;k<vertices.count;k++){
            point.fromBufferAttribute(vertices,k).applyMatrix4(child.matrixWorld).applyMatrix4(local);
            if(side===0){
              point.sub(button.position);
              if(point.x**2+point.z**2<button.scale.x**2)gap[0]=Math.min(gap[0],point.y-fit.cap*.5);
            }else{
              point.sub(deck.knob.position);let distance=-Infinity;
              for(const [n,h] of faces)distance=Math.max(distance,n.dot(point)-h);
              gap[1]=Math.min(gap[1],distance);
            }
          }
        });
      }
      assert.ok(gap.every(q=>Math.abs(q)<.002),'contact in metres '+gap);
    }
  }
  dispose(room);
});

import {PerspectiveCamera} from 'three';
import {screenVisible,cabinetFrustum,rise,slot} from '../src/bay/pixel/hall.js';
test('cabinet screen uploads respect viewing direction, walls, the gallery opening and both floors',()=>{
  const camera=new PerspectiveCamera(66,2,.03,60);
  for(let n=1;n<=16;n++){
    const m=slot(n),w={ground:()=>rise+.052,sight:()=>1};
    m.y+=.052;m.key='machine';
    const x=Math.sin(m.rot),z=Math.cos(m.rot),target=new Vector3(m.x,m.y+1.54,m.z);
    function show(depth,up=0,front=true){
      const eye=camera.position.set(m.x+x*depth,m.y+1.56+up,m.z+z*depth);
      camera.lookAt(front?target:eye.clone().add(new Vector3(x,0,z)));
      camera.updateMatrixWorld(true);
      return screenVisible(w,m,eye,cabinetFrustum(camera));
    }
    assert.equal(show(3),true,n+' front');
    assert.equal(show(-3),false,n+' rear');
    assert.equal(show(3,0,false),false,n+' other direction');
    const dy=n<=8?rise:-rise;
    assert.equal(show(3,dy),false,n+' floor');
    w.ground=()=>.05;assert.equal(show(3,dy),true,n+' atrium');
    w.sight=()=>.42;assert.equal(show(3),false,n+' solid wall');
    w.sight=(_,p)=>Math.abs((p.x-m.x)*z-(p.z-m.z)*x)>.44?1:.4;
    assert.equal(show(3),true,n+' partially obscured');
  }
});
