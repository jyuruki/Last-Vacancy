import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aimLine,drawCast,hook,newLine,releaseCast,stepLine} from '../src/bay/angling.js';
import {stands} from '../src/bay/fish-data.js';
import {range} from '../src/bay/math.js';
import {publicLine,restoreLine,liftGuest,RodPreview} from '../src/bay/rod-sync.js';
const ready=()=>newLine('abc','sam','head','cane',stands.head);
const move=(s,n)=>{for(let i=0;i<n;i++)stepLine(s,1/60);};
function dip(){
  const s=ready();drawCast(s);move(s,28);releaseCast(s,.47);
  for(let i=0;i<550&&s.phase!=='bite';i++)move(s,1);
  assert.equal(s.phase,'bite');return s;
}
test('snapshots omit hidden catches, timings, forces and receipts even when the host decorates the line',()=>{
  const s=dip();s.privateData='123';s.spot.name='456';s.fish.extra='789';
  const o=publicLine(s);
  assert.equal(o.fish,null);assert.equal(o.spot.name,undefined);
  for(const field of ['privateData','biteLife','biteAt','wait','dips','deep','lastTwitch'])assert.equal(o[field],undefined);
  assert.ok(JSON.stringify(o).length<390);
  assert.ok(hook(s));move(s,36);const f=publicLine(s);
  assert.deepEqual(Object.keys(f.fish).sort(),['id','kind','length','mark']);
  assert.ok(JSON.stringify(f).length<700);assert.ok(restoreLine(f).hooked);
});
test('a late acknowledgement cannot erase a new backswing, flick or cancellation',()=>{
  const host=ready(),client=restoreLine(publicLine(host)),p=new RodPreview();
  const o={yaw:host.yaw,seconds:.161,flick:.93};
  const first=p.start(client,'draw',o);
  assert.equal(client.phase,'draw');
  const abort=p.start(client,'cancel',o);
  first();assert.equal(client.phase,'ready');
  drawCast(host);move(host,2);p.merge(client,publicLine(host),true);assert.equal(client.phase,'ready');
  p.start(client,'draw',o);abort();p.step(client,.161,o);
  const done=p.start(client,'cast',o);assert.equal(client.phase,'air');
  p.merge(client,publicLine(host),true);assert.equal(client.phase,'air');
  done();assert.equal(p.pending,null);
});
for(const hz of [30,60])test('predicted air path and one splash at '+hz+' Hz with 333 ms lag',()=>{
  const host=ready(),client=restoreLine(publicLine(host)),p=new RodPreview(),o={yaw:1.472,seconds:.51,flick:0};
  const dt=1/hz;
  const drawn=p.start(client,'draw',o);drawCast(host);aimLine(host,o.yaw);
  const delay=Math.round(hz/3),queue=[];
  for(let i=0;i<hz*.5;i++){stepLine(host,dt);p.step(client,dt,o);}
  const done=p.start(client,'cast',o);drawn();assert.ok(releaseCast(host,o.seconds,o.flick));
  let splashes=0;
  for(let i=0;i<hz*1.9;i++){
    stepLine(host,dt);queue.push(publicLine(host));
    const phase=client.phase,t=client.t;
    if(i===delay)done();
    if(queue.length>delay)p.merge(client,queue.shift(),true);
    p.step(client,dt,o);
    if(phase==='air'&&client.phase==='soak')splashes++;
    if(client.phase==='air')assert.ok(t<client.t&&phase==='air');
    if(host.phase==='air')assert.ok(range(client.lure,host.lure)<.007);
  }
  assert.equal(splashes,1);assert.equal(client.phase,'soak');
});
test('lift grace is scoped to the exact dip and expires in a third of a second',()=>{
  const s=dip(),o={nonce:s.nonce,bite:s.serial};
  while(s.phase==='bite')move(s,1);
  move(s,11);
  assert.ok(!liftGuest(s,{...o,nonce:o.nonce-1}));
  assert.ok(!liftGuest(s,{...o,bite:o.bite-1}));
  const late=structuredClone(s);move(late,12);assert.ok(!liftGuest(late,o));
  assert.ok(liftGuest(s,o));assert.equal(s.phase,'fight');assert.ok(!liftGuest(s,o));
});
test('guest thumb response can never generate a catch, award or replace host tension',()=>{
  const s=dip();hook(s);move(s,40);const o=publicLine(s),p=new RodPreview();
  const copy=restoreLine(o),tension=copy.tension;
  for(let i=0;i<57;i++)p.step(copy,1/60,{x:-1,y:1,reel:true});
  assert.equal(copy.tension,tension);assert.equal(copy.energy,o.energy);
  assert.ok(copy.side<-.98&&copy.lift>.98);assert.equal(copy.phase,'fight');
  p.merge(copy,{...o,tension:.94},true);
  assert.ok(copy.side<-.98);assert.equal(copy.tension,.94);
});
