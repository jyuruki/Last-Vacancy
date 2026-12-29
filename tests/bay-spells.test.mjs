import assert from 'node:assert/strict';
import test from 'node:test';
import {Space} from '../src/bay/space.js';
import {spellContact,glassRadius} from '../src/bay/bell-spells.js';

function setup(t){
  const w=new Space({},'bell');
  t.after(()=>w.free());
  const knight=(z=0,wide=false)=>({
    slot:1,guard:true,panes:0,stats:{panes:3,has:k=>k==='brine'&&wide},
    p:{x:0,y:0,z,yaw:0,pitch:0}
  });
  const cast=(heroes,yaw=0,side=0,y=1.28)=>{
    const x=Math.sin(yaw),z=-Math.cos(yaw);
    const shot={x:x*2-z*side,y,z:z*2+x*side,vx:-x*4,vy:0,vz:-z*4};
    const contact=spellContact(w,shot,heroes,1);
    return {contact,shot};
  };
  return {w,knight,cast};
}

test('a glass pane does not enlarge the body behind the knight or along the floor',t=>{
  const {knight,cast}=setup(t);
  const h=knight();
  assert.equal(cast([h],Math.PI,.673).contact,null);
  assert.equal(cast([h],Math.PI).contact.pane,false);
  assert.equal(cast([h],0,.652,.192).contact,null);
  assert.equal(cast([h],0,.652).contact.pane,true);
  h.panes=h.stats.panes;
  assert.equal(cast([h],0,.652).contact,null);
  assert.equal(cast([h]).contact.pane,false);
});

test('Brine catches a flanking spell outside the normal arc but leaves the rear open',t=>{
  const {knight,cast}=setup(t);
  const base=knight(),wide=knight(0,true);
  assert.ok(cast([base],1.32).contact.pane);
  assert.equal(cast([base],1.79).contact.pane,false);
  assert.equal(cast([wide],1.79).contact.pane,true);
  assert.equal(cast([wide],2.2).contact.pane,false);
  wide.p.yaw=Math.PI;
  assert.equal(cast([wide],Math.PI).contact.pane,true);
});

test('the nearest pane can shield a companion regardless of join order',t=>{
  const {knight,cast}=setup(t);
  const back=knight(.4),front=knight(-.3);
  for(const players of [[back,front],[front,back]]){
    const {contact,shot}=cast(players);
    assert.equal(contact.pane,true);assert.equal(contact.hero,front);
    assert.ok(Math.abs(shot.z-front.p.z+glassRadius)<1e-6);
  }
});

test('solid cover protects both body and projecting glass',t=>{
  const {w,knight,cast}=setup(t);
  const h=knight();
  w.solid(0,1.26,-.38,2,2,.028);
  const {contact,shot}=cast([h]);
  assert.equal(contact.hero,null);assert.ok(shot.z<-.38);
});

test('the two batches for a ward show five or seven facets and keep each knight’s tint local',async t=>{
  const {Group}=await import('three');
  const {glassWard}=await import('../src/bay/bell-glass.js');
  const {dispose}=await import('../src/bay/kit.js');
  const parent=new Group();
  t.after(()=>dispose(parent));
  const one=glassWard(parent,false),two=glassWard(parent,true);
  const frame=r=>r.children[0].children[0],panes=r=>r.children[1];
  for(const [ward,n] of [[one,5],[two,7]]){
    assert.equal(ward.children.length,2);
    assert.equal(ward.children[0].children.length,1);
    assert.equal(panes(ward).geometry.attributes.position.count,n*6);
  }
  const bright=frame(two).material.color.getHex();
  one.setFull(true);two.inside(true);
  assert.notEqual(frame(one).material.color.getHex(),bright);
  assert.equal(frame(two).material.color.getHex(),bright);
  assert.ok(frame(two).material.opacity<.5);
  assert.equal(frame(one).material.opacity,1);
  one.setFull(false);assert.equal(frame(one).material.color.getHex(),bright);
});
