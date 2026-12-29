import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {Person} from '../src/bay/people.js';
import {acrossView} from '../src/bay/bell-sight.js';
import {knightPose,knightLook} from '../src/bay/bell-arms.js';
import {blank} from '../src/bay/save.js';
import {ensureKnight,makeLoadout,readLoadout} from '../src/bay/bell-data.js';

const ctx={fillRect(){},fillText(){},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement(){return {getContext(){return ctx;}};}};

test('A knight crossing the camera arm fades on either shoulder, without fading a companion ahead',()=>{
  const torso={x:0,y:1.262,z:4.32};
  for(const s of [-1,1]){
    const eye={x:1.032*s,y:2.623,z:8.215};
    const rear={x:.373*s,y:0,z:5.22};
    assert.ok(acrossView(eye,torso,rear,false,true));
    assert.ok(!acrossView(eye,torso,rear,true,true));
    for(const offset of [{x:-1.2*s},{z:3.475},{z:9},{y:2.5},{y:-1}]){
      assert.ok(!acrossView(eye,torso,{...rear,...offset},false,true));
    }
    assert.ok(!acrossView(torso,torso,rear,false,true));
  }
});
test('Drawing and focus follow the camera to the target and leave the space behind solid',()=>{
  for(const eye of [{x:0,y:1.61,z:0},{x:-.985,y:1.79,z:2.1},{x:.985,y:1.79,z:2.1}]){
    const mark={x:1.4,y:1.1,z:-10},cross={x:(eye.x+mark.x)/2,z:(eye.z+mark.z)/2,y:0};
    assert.ok(acrossView(eye,mark,cross));
    assert.ok(!acrossView(eye,mark,{...cross,z:-12}));
    assert.ok(!acrossView(eye,mark,{...cross,x:cross.x+1}));
    assert.ok(!acrossView(eye,mark,{...cross,y:-1}));
  }
});
test('Changing a weapon and filling a Stormglass ward restore the correct materials',()=>{
  const load=readLoadout(makeLoadout(ensureKnight(blank().bell))),look=knightLook(load);
  const actor=new Person(new Group(),look.body,look.clothes,look.kind,look.options);
  const h={slot:0,guard:false,draw:0,action:'',hit:0};
  const pose=()=>knightPose(actor,h,0,{walk:0,pitch:0},load);
  pose();actor.silhouette(true);
  h.slot=1;h.guard=true;
  pose();assert.equal(actor.fade,null);
  actor.silhouette(true);
  h.full=true;pose();assert.equal(actor.fade,null);
  const meshes=[];
  actor.armsKit.pane.traverse(o=>{if(o.isMesh)meshes.push([o,o.material]);});
  assert.ok(meshes.length>1);actor.silhouette(true);pose();
  for(const [part] of meshes)assert.equal(part.material,actor.fade.material);
  actor.silhouette(false,.23);
  for(const [part,mat] of meshes)assert.equal(part.material,mat);
  actor.free();
});

import {Vector3} from 'three';
import {drinkTime,lip,sipAt} from '../src/bay/bell-flask.js';

test('Walking with any weapon keeps the flask rim at the actual visor while drinking',()=>{
  const load=readLoadout(makeLoadout(ensureKnight(blank().bell))),look=knightLook(load);
  const actor=new Person(new Group(),look.body,look.clothes,look.kind,look.options);
  for(const slot of [0,1,2,3])for(const pitch of [-.77,0,.82])for(let k=-4;k<=4;k++){
    const progress=sipAt+k/(30*drinkTime),t=progress*drinkTime;
    const p={pitch,walk:.77,phase:t*6};
    const h={slot,action:'flask',progress,draw:0,hit:0};
    const pose=knightPose(actor,h,t,p,load);
    actor.animate({t,phase:p.phase,...pose});actor.root.updateMatrixWorld(true);
    const flask=actor.armsKit.drink;
    const rim=flask.localToWorld(new Vector3(0,lip,0));
    const visor=actor.head.localToWorld(new Vector3(0,-.118,.225));
    assert.ok(rim.distanceTo(visor)<.009,JSON.stringify({slot,progress,rim,visor}));
    assert.ok(flask.position.distanceTo(actor.arms[0].hand.position)<.0001);
    assert.ok(flask.position.distanceTo(new Vector3(-.268,actor.head.position.y-.241,0))<.6);
  }
  actor.free();
});

import {aidStance,riseTime} from '../src/bay/bell-aid.js';
import {stepToGrip} from '../src/bay/bell-contact.js';

test('A rescue can start from overlapping feet or at full reach, even with Mercy',()=>{
 const w={move(p,dx,dz){p.x+=dx;p.z+=dz;}};
 for(const hz of [30,60])for(const time of [1.324,2.353])for(const distance of [0,.58,1.421,2.388]){
  const p={x:0,z:distance,y:0,yaw:0,walk:0,phase:0};
  const o={type:'aid',x:0,y:0,z:0,yaw:Math.PI};
  for(let i=0;i<hz*time;i++)stepToGrip(w,p,{action:'aid',progress:i/(hz*time)},o,1/hz);
  assert.ok(Math.abs(p.z-aidStance(p,o))<.013);
  assert.ok(Math.abs(p.x)<.001);
 }
});
test('Two kneeling rigs plant boots, keep helmets apart and grip the turned armor over a full circle',()=>{
 const load=readLoadout(makeLoadout(ensureKnight(blank().bell))),look=knightLook(load),root=new Group();
 const [a,b]=[1,2].map(()=>new Person(root,look.body,look.clothes,'bell',look.options));
 const world=o=>o.getWorldPosition(new Vector3());
 const p={x:0,z:0,y:0,yaw:0};
 const down={slot:0,down:true,wait:0,hit:0,action:''};
 for(const progress of [.398,.533,.66,.79,.88,.92])for(let i=0;i<72;i++){
  const o={x:0,y:0,z:-1,yaw:i*Math.PI/36,type:'aid'};o.z=-aidStance(p,o);
  const h={slot:0,action:'aid',progress,draw:0,hit:0};
  const r=knightPose(a,h,0,p,load,o);
  a.animate(r);b.animate(knightPose(b,down,0,o,load));a.place(p,r.yaw);b.place(o);
  root.updateMatrixWorld(true);
  assert.ok(world(a.head).distanceTo(world(b.head))>.61);
  for(const [idx,arm] of a.arms.entries()){
   assert.ok(arm.top.scale.y+arm.low.scale.y<.59);
   const {x,z}=b.torso.worldToLocal(world(arm.hand));
   const gap=Math.max(Math.abs(x)-(idx?.453:.358),Math.abs(z)-(idx?.233:.221));
   assert.ok(Math.abs(gap)<.022,'lost grip at '+i+' by '+gap);
  }
  for(const rig of [a,b])for(const l of rig.legs){
   assert.ok(Math.abs(world(l.foot).y-.009)<.001);
   assert.ok(world(l.shin).y*2-.126>.12);
  }
 }
 let y=0;
 for(let i=10;i>=0;i--){
  b.animate(knightPose(b,{...down,down:false,rising:riseTime*i/10},0,p,load));
  const height=world(b.head).y;
  assert.ok(height>=y);y=height;
 }
 assert.ok(y>1.58);a.free();b.free();
});

import {knightStatus} from '../src/bay/bell-aid.js';

test('The party readout tracks a fall in the active space using actual camera heading and no private equipment',()=>{
 const actors=new Map([
  ['oak',{space:'bell',x:0,y:3,z:-4,name:'A <Knight>'}],
  ['elm',{space:'bell',x:0,y:0,z:0,name:'Elm'}],
  ['town',{space:'town',name:'Other'}]
 ]);
 const friends=[{id:'me'},{id:'oak',hp:0,max:100,down:true,look:[['secret']]},
   {id:'elm',hp:17,max:118},{id:'town',down:true}];
 const g={s:{id:'me'},world:{id:'bell'},p:{x:0,y:0,z:0,yaw:.5},camera:{rotation:{y:-Math.PI/2}},
   net:{members:new Map([['oak',{crest:1}],['elm',{crest:2}]]),actor:id=>actors.get(id)}};
 const hud=()=>knightStatus(g,friends);
 assert.match(hud(),/A &lt;Knight&gt;/);assert.match(hud(),/▲5m/);
 assert.match(hud(),/rotate\(-1\.57rad\)/);
 assert.match(hud(),/Down/);assert.match(hud(),/17 HP/);assert.match(hud(),/hurt/);
 assert.doesNotMatch(hud(),/Other|secret/);
 Object.assign(friends[2],{action:'aid',channel:'oak',progress:.4615});
 assert.match(hud(),/50%/);
 actors.get('oak').away=true;
 assert.match(hud(),/Away/);assert.doesNotMatch(hud(),/5m|50%/);
 actors.clear();assert.equal(hud(),undefined);
});
