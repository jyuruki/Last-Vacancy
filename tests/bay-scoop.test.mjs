import * as T from 'three';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LineArt,fishingHands,netHands} from '../src/bay/fish-art.js';
import {newLine,stepLine,scoop,resetLine} from '../src/bay/angling.js';
import {netRig,lifting} from '../src/bay/landing-net.js';
import {stands,SEA,shoal} from '../src/bay/fish-data.js';
import {launch,rodOrigin} from '../src/bay/boating.js';
import {range,offset,dist} from '../src/bay/math.js';

const close=(a,b,eps=.000001)=>assert.ok(range(a,b)<eps,JSON.stringify([a,b]));
function line(pos,fish){
  const s=newLine('pole','lou','head','cane',pos);
  s.lure=offset(pos,pos.yaw,.312,2.733);s.lure.y=SEA-.48;
  Object.assign(s,{fish:{id:'fish',kind:fish.key,mark:142,length:fish.max},energy:.062,hooked:true,phase:'reach'});
  return s;
}
const toWorld=(v,p,yaw,tilt)=>new T.Vector3(...v).applyEuler(new T.Euler(...tilt)).applyAxisAngle(new T.Vector3(0,1,0),Math.PI-yaw).add(p);

for(const boat of [false,true])for(const coOp of [false,true]){
  test('both grips track the lift and the hoop fits all species '+(boat?'at sea':'on the wharf')+(coOp?' with help':' solo'),()=>{
    const tilt=boat?[.071,0,-.041]:[0,0,0];
    for(const f of shoal){
      const s=line(boat?rodOrigin(launch(),2):stands.head,f);
      const p=coOp?{...offset(s.spot,s.spot.yaw,.942,.586),boat,name:'Do not broadcast'}:s.spot;
      const art=new LineArt({dynamic:new T.Group()},'cane');
      assert.equal(scoop(s,p,coOp?'sam':'lou'),true);
      assert.equal(s.netter.name,undefined);
      const yaw=coOp?s.netter.yaw:s.yaw;
      for(let i=0;i<75;i++){
        const prev={...s.lure};stepLine(s,1/60);assert.ok(range(prev,s.lure)<.139);
        const n=netRig(s);art.apply(s,s.t);art.root.updateMatrixWorld(true);
        const hands=netHands(s,tilt,p,yaw,fishingHands(s,tilt));
        close(toWorld(hands[coOp?0:1],p,yaw,tilt),n.base);
        if(coOp)close(toWorld(hands[1],p,yaw,tilt),n.front);
        close(art.net.localToWorld(new T.Vector3(0,0,-1.234)),n.center);
        const mouth=art.fish.trunk.localToWorld(new T.Vector3(.496,0,0)),geo=art.twine.line.geometry;
        close(mouth,new T.Vector3().fromBufferAttribute(geo.attributes.position,geo.drawRange.count-1),.00002);
        if(i>14){
          assert.ok(dist(n.center,s.lure)<.0001&&n.center.y>s.lure.y);
          assert.ok(dist(n.center,mouth)<.303*n.size);
        }
      }
      assert.ok(dist(s.lure,p)<1.331);
      stepLine(s,.174);art.apply(s,s.t);assert.ok(!lifting(s)&&!art.grip.visible&&!art.fish.root.visible);
      art.free();resetLine(s);assert.ok(!s.netter&&!s.helper&&!s.netStart);
    }
  });
}
