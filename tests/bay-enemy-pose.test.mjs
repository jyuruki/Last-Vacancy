import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {enemyRig} from '../src/bay/bell-enemies.js';
import {createEnemy,regionAttack} from '../src/bay/bell-foes.js';
import {attackMotion} from '../src/bay/bell-motion.js';
import {dispose} from '../src/bay/kit.js';

const ctx={fillRect(){},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement:()=>({getContext:()=>ctx})};

for(const [kind,key,length,reach] of [
  ['warden','cut',1.188,1.95],['warden','cleave',1.188,1.95],['lancer','lance',3.635,4.25],
  ['executioner','whirl',.856,2.61],['captain','cleave',.871,1.94]
])test(kind+' '+key+' reaches the centerline on the first damage tick',t=>{
  const p=new Group(),cam=new PerspectiveCamera(),mob=enemyRig(p,kind);
  t.after(()=>dispose(p));
  const e=createEnemy({kind,x:0,y:0,z:0},'court'),tool=mob.root.getObjectByName('weapon');
  for(const hz of [30,60,120]){
    const a=e.attack=regionAttack(e,key,{p:{x:0,z:2}},{x:0,z:0,w:22,d:23});
    e.yaw=a.yaw;
    const first=Math.ceil(hz*a.wind);
    const tip=i=>{
      a.t=i/hz;a.started=a.t>=a.wind;
      mob.animate(e,a.t,1/hz,cam,false);
      const lengths=tool.parent.children.filter(o=>o.geometry?.type==='CylinderGeometry').map(o=>o.scale.y);
      assert.ok(lengths.every(n=>n<.44));
      return tool.localToWorld(new Vector3(0,length,0));
    };
    const high=tip(first-Math.floor(.23*hz)),at=tip(first);
    assert.ok(Math.abs(at.x)<.129);
    assert.ok(at.z>reach);
    assert.ok(at.y>.88&&at.y<1.86);
    assert.ok(high.y>at.y+.77);
  }
});

test('a parry between rendered frames completes the strike then recoils instead of snapping to idle',()=>{
  const frame=attackMotion();
  const a={key:'cut',type:'arc',t:.935,wind:1,live:.117};
  const anticipation=frame(a,0);
  assert.ok(anticipation.lift>0&&anticipation.drive>.5);
  assert.ok(frame(null,.066,1).drive>.95);
  assert.ok(frame(null,.2,1).drive<.4);
  assert.equal(frame(null,.37,1),null);
});
