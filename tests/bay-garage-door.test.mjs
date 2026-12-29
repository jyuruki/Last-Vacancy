import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {blank} from '../src/bay/save.js';
import {Party} from '../src/bay/net.js';
import {Fleet} from '../src/bay/motors.js';
import {installGate,doorwayOccupied,panelAt,acrossGate,gateMotion,snapshotGate} from '../src/bay/garage-door.js';
import {car,models,stepCar,garageBay,cleanInput} from '../src/bay/driving.js';

function setup(t){
  const people=[],alerts=[];
  const g={s:blank(),p:{x:10.9,y:0,z:8.4},sound:{play(){}},people:()=>people,tell:msg=>alerts.push(msg)};
  const w=g.world=new Space(g,'town');g.travel={spaces:new Map([['town',w]])};
  g.net=new Party(g);
  installGate(g,w,w.fixed);
  const use=()=>w.objects.get('garageGate').use();
  t.after(()=>w.free());
  return {w,g,people,alerts,use};
}
test('hinge motion, chamber headroom and the physical handle track the same panel at all lifts',t=>{
  const {w}=setup(t),door=w.garageDoor,handle=w.objects.get('garageGate');
  for(let i=0;i<=120;i++){
    const amount=i/120;
    door.receive({open:true,amount},true);
    const p=panelAt(amount,3),rails=w.nearby(10.9,5,2).filter(b=>b.owner==='garageGate');
    assert.equal(rails.length,8);assert.equal(handle.y,p.y);assert.equal(handle.z,p.z);
    for(const [j,b] of rails.entries()){
      const pos=panelAt(amount,j);
      assert.equal(b.y,pos.y);assert.equal(b.z,pos.z);
      assert.ok(b.y-b.h/2>=.038&&b.y+b.h/2<2.88);
      assert.ok(b.angle>=-Math.PI/2&&b.angle<=0);
    }
    assert.equal(w.safe({x:10.9,y:0,z:6}),amount*2.967+.04>=1.73);
  }
  assert.equal(w.safe({x:10.9,y:1.23,z:4.12}),false);
  const p={x:10.9,y:0,z:7.6};w.move(p,0,-3);assert.ok(p.z<4.7);
  door.receive({open:false,amount:0},true);w.move(p,0,3);assert.ok(p.z<5.69);
});
test('a closing gate reverses for a crossing and remains open if asked to shut on a person or door leaf',t=>{
  const {g,w,use,people,alerts}=setup(t);
  use();for(let i=0;i<135;i++)w.tick(1/60,g.p);assert.equal(w.garage.amount,1);
  use();w.tick(.23,g.p);const before=w.garage.amount;assert.ok(before<1);
  const p={x:13.675,z:6.26,y:0};people.push(p);w.tick(.06,g.p);assert.ok(w.garage.open&&w.garage.amount>before);
  use();assert.ok(w.garage.open);assert.equal(alerts.length,2);
  p.away=true;const leaf=w.solid(12.6,.95,5.861,.27,.33,.23,{carDoor:true,dynamic:true});
  use();assert.ok(w.garage.open);leaf.removed=true;
  assert.equal(doorwayOccupied(people,[],w.moving),false);use();assert.equal(w.garage.open,false);
});
for(const type of Object.keys(models)){
  test(type+' • occupied vehicle is stopped by the panels until the roof or rider fits',t=>{
    const {w}=setup(t),gas=cleanInput({gas:1});
    const c=car('personal',type,garageBay);
    c.driver='me';
    const height=type==='finch'?1.862:models[type].height;
    w.garageDoor.receive({open:true,amount:(height-.13)/2.967},true);
    for(let i=0;i<160;i++)stepCar(c,gas,1/60,{world:w,cars:[]});
    assert.ok(c.z<6-models[type].length/2+.1,c.z);
    assert.ok(acrossGate(c));
    w.garageDoor.receive({open:true,amount:(height+.129)/2.967},true);
    for(let i=0;i<119;i++)stepCar(c,gas,1/60,{world:w,cars:[]});
    assert.ok(c.z>9.5,c.z);
  });
}
test('threshold tests use actual orientation, projected speed and storage',()=>{
  const c=car('key','breaker',{x:14.88,z:5.99,yaw:Math.PI/2});
  assert.equal(acrossGate(c),true);
  c.yaw=0;assert.equal(acrossGate(c),false);
  c.x=10.9;c.z=8.6;c.v=9;
  assert.ok(!acrossGate(c,0)&&acrossGate(c));c.storage=true;assert.equal(acrossGate(c),false);
  c.storage=false;c.v=0;c.yaw=Math.PI/2;c.z=7.74;assert.equal(acrossGate(c),false);
});
test('a passenger cannot operate the homeowner remote and a guest cannot toggle the switch',t=>{
  const {g,w,use}=setup(t),f=new Fleet(g),c=f.cars.find(o=>o.type==='pippin');
  f.world=w;Object.assign(c,garageBay,{driver:g.s.id,rider:'other'});
  const request=g.net.handlers.get('gateRemote');
  assert.equal(request({id:'other'}).ok,false);assert.ok(!w.garage.open);
  assert.equal(request({id:g.s.id}).ok,true);assert.ok(w.garage.open);
  g.net.guest=true;use();assert.ok(w.garage.open);
});
test('room arrival and delayed packets initialize and correct the moving gate without guest reversals',()=>{
  const host={amount:.264,open:true},guest={amount:0,open:false};
  const a=gateMotion(host,()=>false,()=>{},()=>{});
  const b=gateMotion(guest,()=>true,()=>assert.fail('client side reversal'),()=>{});
  const send=initial=>b.receive(snapshotGate({garage:host}),initial);
  send(true);assert.deepEqual(host,guest);
  for(let i=0;i<250;i++){
    if(i===101)host.open=false;
    if(i%4===0)send(false);
    a.tick(1/60);b.tick(1/60,true);
    // The reversal happens one tick after a packet. The guest cannot know
    // until tick 104. Catch up smoothly in the next two samples.
    const delay=i>=101&&i<113;
    assert.ok(Math.abs(host.amount-guest.amount)<(delay?.027:.003));
  }
  host.amount=.42;host.open=true;send(true);for(let i=0;i<180;i++)b.tick(1/60,true);
  assert.ok(guest.amount<.51);host.amount=1;send(false);assert.deepEqual(host,guest);
  b.receive({open:false});for(let i=0;i<124;i++)b.tick(1/60,true);assert.equal(guest.amount,0);
});
