import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Party} from '../src/bay/net.js';
import {blank} from '../src/bay/save.js';
import {Saltglass} from '../src/bay/fishing.js';
import {wharf} from '../src/bay/boating.js';

function room(){
  const g={s:blank(),elapsed:0,world:{id:'town'},p:{...wharf},people:()=>[]};
  const guest={id:'pal',space:'town',...wharf,held:''},pilot={id:'skipper',space:'town',...wharf,held:''};
  const party=g.net=new Party(g),dock=new Saltglass(g);
  party.actors.set(guest.id,guest);party.actors.set(pilot.id,pilot);
  return {g,guest,pilot,dock,party};
}
test('unconfirmed passengers cannot be carried off or leave behind a permanent seat',()=>{
  const {g,party,dock,pilot,guest}=room();
  assert.ok(dock.sail(pilot,{act:'board'}).ok);
  assert.ok(dock.sail(guest,{act:'board',ticket:3}).ok);
  assert.ok(!dock.sail(pilot,{act:'anchor'}).ok);
  assert.ok(!dock.access.decline(guest.id,2).ok);
  g.elapsed=4.7;dock.access.expire();
  assert.equal(dock.seat(guest.id),-1);assert.equal(party.ownership.slots.size,1);
  assert.ok(dock.sail(pilot,{act:'anchor'}).ok);
});
test('only a matching seat intent commits a reservation, decline leaves a seated pilot in charge',()=>{
  const {party,dock,guest}=room();
  const channel=party.channels.get('salt');
  dock.sail(guest,{act:'board',ticket:12});
  for(const packet of [{ticket:4},null,{ticket:13}]){
    channel.anchor(guest,{held:'angler'},packet);
    assert.ok(dock.access.boarding());assert.ok(!channel.allows(guest,'cast'));
  }
  channel.anchor(guest,{held:'angler'},{ticket:12});assert.ok(!dock.access.boarding());
  assert.ok(!dock.access.decline(guest.id,12).ok);
  assert.ok(dock.fish(guest,{act:'begin',place:'boat',rod:'cane',ticket:13}).ok);
  assert.equal(dock.boat.pilot,'');assert.ok(dock.access.decline(guest.id,13).ok);
  assert.equal(dock.boat.pilot,guest.id);assert.ok(dock.boat.anchor);assert.equal(party.ownership.slots.size,1);
});
test('an old declined shore request cannot release a newer rod',()=>{
  const {g,party,dock,guest}=room();Object.assign(guest,{x:139.5,z:35.2});
  const take=ticket=>dock.fish(guest,{act:'begin',place:'head',rod:'cane',ticket});
  assert.ok(take(1).ok);g.elapsed=5;dock.access.expire();
  assert.equal(dock.lines.size,0);assert.equal(party.ownership.slots.size,0);
  assert.ok(take(2).ok);assert.ok(!dock.access.decline(guest.id,1).ok);
  assert.equal(dock.lines.size,1);dock.leave(guest.id);
  assert.equal(dock.access.held.size,0);assert.equal(party.ownership.slots.size,0);
});
