import test from 'node:test';
import assert from 'node:assert/strict';
import {joinShopFloors} from '../src/bay/station-floors.js';
import {fixture,prepareMetro} from './support/bay-site.mjs';

test('the entire floor meets at Aoyagi on both axes, including sub-centimetre steps',async t=>{
  await prepareMetro();
  const {n,open}=fixture(t,'TerminalZero',true,'6789125');open();
  assert.ok(Math.abs(n.groundY(1216,25.44,0))<1e-6);
  const axes=new Set();let count=0;
  for(const {A,B,width} of n.doors){
    if(A.distanceTo(B)>.081)continue;
    const east=Math.abs(A.x-B.x)>.04;
    axes.add(east);
    for(const u of [-.45,-.21,0,.21,.45]){
      for(let i=0;i<=32;i++){
        const p=A.clone().lerp(B,i/32);
        p[east?'z':'x']+=u*width;
        assert.ok(Math.abs(n.groundY(p.x,p.z,p.y)-p.y)<1e-6,'support at '+p.toArray().join(','));
      }
    }
    count++;
  }
  assert.equal(count,5);assert.equal(axes.size,2);
  assert.equal(joinShopFloors(n.nativeData),0);
});

test('a room with two connections keeps its outer edges and skips wider gaps and changes of level',()=>{
  const rooms=[0,1,2].map(id=>({id,center:[id*508,0,0],half:[250,200]}));
  const shapes=rooms.map(({id})=>[0,5,id*508,0,-17,506,406,34,0,0,0,true,id,true]);
  const passages=[0,1].map(a=>({a,b:a+1,path:[[a*508+250,0,0],[a*508+258,0,0]]}));
  const data={rooms,shapes,passages};
  for(const [index,value] of [[7,32],[5,500],[6,410],[8,-45],[11,false]]){
    const copy=structuredClone(data);copy.shapes[1][index]=value;
    const before=structuredClone(copy);
    assert.equal(joinShopFloors(copy),0);assert.deepEqual(copy,before);
  }
  assert.equal(joinShopFloors(data),2);
  assert.deepEqual(shapes.map(s=>[s[2]-s[5]/2,s[2]+s[5]/2]),[[-253,254],[254,762],[762,1269]]);
  assert.equal(joinShopFloors(data),0);
});
