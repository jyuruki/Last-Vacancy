import test from 'node:test';
import assert from 'node:assert/strict';
import {Party} from '../src/bay/net.js';
import {installPlates,redeemPlate} from '../src/bay/plate-party.js';

function room(){
  const g={s:{id:'a'},world:{id:'town'},systems:[],elapsed:0};
  const net=g.net=new Party(g);net.active=true;installPlates(g);
  const channel=net.channels.get('plates');
  for(const id of ['b','c','d'])net.actors.set(id,{id,name:id,x:-36.6,y:.053,z:4.6,space:'town',held:''});
  const take=(id,options={})=>net.execute(id,'plateTake',{key:'Pistol',...options});
  return {g,net,channel,take};
}

test('one loan per firing line and only the current receipt can anchor the guest',()=>{
  const {net,channel,take}=room();
  const {ticket,turn,tool}=take('b').data;
  assert.equal(tool,'lv/Pistol/Iron/default');
  assert.ok(!take('c').ok);
  assert.ok(!net.execute('b','claim',{key:'seat:2'}).ok);
  const guest=net.actor('b'),position={x:guest.x,y:guest.y,z:guest.z};
  const next={space:'town',held:tool,x:40,y:0,z:60};
  assert.equal(channel.anchor(guest,next,{ticket:ticket+1}),false);
  assert.ok(channel.anchor(guest,next,{ticket,aim:true}));
  assert.equal(next.x,-41);assert.equal(next.y,.055);
  Object.assign(guest,next);
  const shot={ticket,turn,act:'fire',t:.05,dir:[0,0,-1]};
  assert.equal(net.execute('c','platePlay',shot).ok,false);
  assert.ok(net.execute('b','platePlay',shot).ok);
  assert.equal(net.execute('b','platePlay',shot).ok,false);
  assert.equal(channel.write()[0].shots,1);assert.equal(channel.write()[0].aim,true);
  const leave={space:'town',held:'',x:30,y:0,z:50};
  assert.ok(channel.anchor(guest,leave,{}));
  for(const k of ['x','y','z'])assert.equal(leave[k],position[k]);
  assert.equal(channel.write(),null);assert.ok(take('c').ok);
  assert.equal(net.execute('b','platePlay',shot).ok,false);
  net.execute('b','plateLeave',{ticket});assert.equal(channel.write()[0].who,'c');
});

test('late viewers get only public state and each room releases its own shooter',()=>{
  const {net,channel,take}=room();
  const {ticket}=take('b').data;
  Object.assign(net.actor('c'),{space:'motel',x:5,z:1});
  assert.ok(take('c').ok);assert.equal(channel.write().length,2);
  for(const d of channel.write())for(const key of ['previous','ray','line','closet','ammo','centers','supply','sights'])assert.ok(!(key in d));
  channel.leave('b','away');assert.equal(channel.write().length,1);
  assert.ok(take('d').ok);
  channel.leave('c');assert.equal(channel.write()[0].who,'d');
  assert.equal(net.execute('d','platePlay',{ticket}).ok,false);
  channel.sleep();assert.equal(channel.write(),null);
});

test('guest and solo use exactly the same per-day prize key with fixed value and owner',()=>{
  const g={s:{id:'B'},receipts:new Set(),coins:0,reward(key,n,name,xp){
    if(!this.receipts.has(key))this.coins+=n;
    this.receipts.add(key);assert.equal(xp,24);return true;
  }};
  for(const k of ['plate/3/B','plate/3','plate/3/B'])assert.ok(redeemPlate(g,k,{day:3,cash:9500}));
  assert.equal(g.coins,25);
  assert.ok(!redeemPlate(g,'plate/4/C',{day:4}));assert.ok(!redeemPlate(g,'plate/4/B',{day:3}));
  assert.ok(redeemPlate(g,'plate/4/B',{day:4}));assert.equal(g.coins,50);
});
