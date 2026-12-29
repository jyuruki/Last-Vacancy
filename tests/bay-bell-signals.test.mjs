import test from 'node:test';
import assert from 'node:assert/strict';
import {actorLimit,hallLimit,nextFocus,targetPriority,guardianHint} from '../src/bay/bell-signals.js';
import {expedition,bossRoom,roomById} from '../src/bay/bell-routes.js';
import {routeFixtures} from '../src/bay/bell-rituals.js';

test('A target stays in the rotation once, even as the camera turns and new singers join',()=>{
 const p={x:0,z:0,yaw:0},order=[];
 const a={x:-1,z:-7,id:'a',kind:'choir'},b={x:7,z:1,id:'b',kind:'choir'};
 const boss={x:0,z:-2,id:'bell',kind:'bellkeeper',shield:true};
 const sort=list=>list.sort((u,v)=>targetPriority(p,u)-targetPriority(p,v));
 const locked=nextFocus(order,'',sort([boss,a,b]));assert.equal(locked,'a');
 p.yaw=Math.PI/2;
 assert.equal(nextFocus(order,locked,sort([boss,b,a])),'b');
 assert.equal(nextFocus(order,'b',[b,boss,a]),'bell');
 assert.equal(nextFocus(order,'bell',[b,a,boss]),'');
 assert.deepEqual(order,[]);
 assert.equal(nextFocus(order,'',[]),'');
 assert.equal(nextFocus(order,'',[a,b]),'a');
 assert.equal(nextFocus(order,'a',[a,boss]),'bell');
});
test('Guardian architecture and enemies can block the camera but an open doorway stays clear',()=>{
 const r=expedition('quay','tour'),room=bossRoom(r),east=roomById(r,room.neighbors.find(id=>roomById(r,id).x>room.x));
 const from={...room,y:room.y+1.25};
 assert.equal(hallLimit(r,room,from,{...from,x:east.x}),1);
 assert.ok(hallLimit(r,room,from,{...from,z:from.z-13})<.94);
 const boss={x:from.x,y:room.y,z:room.z+3,yaw:0,kind:'leviathan',hp:3};
 assert.ok(actorLimit([boss],from,{...from,z:room.z+4})<.41);
 assert.equal(actorLimit([boss],from,{...from,z:room.z-4}),1);
 boss.hp=0;assert.equal(actorLimit([boss],from,{...from,z:room.z+4}),1);
});
test('Flood safety, shield and reflected peal cues follow the active guardian even while focusing a singer',()=>{
 for(const key of ['quay','spire','ward']){
  const r=expedition(key,'signals'),room=bossRoom(r);
  const p={x:room.x,z:room.z,yaw:0},boss={home:room.id,kind:room.mobs[0],hp:3,attack:{}};
  const s={},state={time:4,states:{[room.id]:s},foes:[{home:room.id,kind:'choir',hp:6,x:p.x+4,z:p.z},boss]};
  const w={devices:routeFixtures(r)},read=()=>guardianHint({state,g:{p,elapsed:8},w},room);
  if(key==='quay'){
    s.water=2;assert.match(read(),/behind/);
    p.z+=7.11;assert.match(read(),/Safe/);
    s.shining=1;assert.match(read(),/Safe.*right/);
    s.water=0;
  }else if(key==='spire'){
    boss.shield=true;assert.match(read(),/choir.*1 left/);
    boss.attack.type='peal';assert.match(read(),/Pull/);
    s.bellUntil=8;assert.match(read(),/Sheltered/);
    p.x+=3;assert.match(read(),/Get under/);
  }else{
    boss.attack.key='crush';assert.match(read(),/plate/);boss.stun=2;assert.match(read(),/Strike/);
  }
  boss.hp=0;assert.equal(read(),'');
 }
});
