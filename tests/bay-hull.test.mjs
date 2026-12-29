import {test} from 'node:test';
import assert from 'node:assert/strict';
import {launch,fitsBoat,hullSections,stepBoat,pierDecks} from '../src/bay/boating.js';
import {markers,supports} from '../src/bay/hull-fit.js';
import {dist,offset} from '../src/bay/math.js';
import {rocks} from '../src/bay/fish-data.js';

const pilot=(x,z,yaw,v=0)=>({...launch(),x,z,yaw,pilot:'pilot',anchor:false,v});
const deck=Array.from(hullSections,([z,x])=>[z,x+.067]);
deck.push([-3.044,1.041],[-3.437,.323],[-1.19,1.355],[-.281,1.355]);
const points=b=>deck.flatMap(([z,x])=>[-1,1].map(side=>offset(b,b.yaw,x*side,z)));
test('the propeller, outer transom and fenders stay off the pier throughout a turn',()=>{
  assert.equal(fitsBoat(pilot(134.5,43.5,Math.PI)),false);
  let valid=0;
  for(const pier of pierDecks)for(const side of [-1,1])for(let n=0;n<96;n++)for(let j=0;j<95;j++){
    const b=pilot(pier.x+6,pier.z+side*(pier.d*.5+j*.05),Math.PI*n/48);
    if(!fitsBoat(b))continue;
    valid++;
    for(const p of points(b))if(Math.abs(p.x-pier.x)<pier.w*.5)assert.ok((p.z-pier.z)*side>pier.d*.5+.16);
  }
  assert.ok(valid>11000);
});
test('hard reverse into each dock stops with room for the motor then releases without a reset',()=>{
  for(const dock of pierDecks)for(const hz of [30,60]){
    const side=Math.sign(dock.z),edge=dock.z+side*dock.d*.5,b=pilot(dock.x+6,edge+side*7,side===1?Math.PI:0,-3.7);
    for(let i=0;i<hz*2;i++){stepBoat(b,{y:-1},1/hz);assert.ok(fitsBoat(b));}
    assert.equal(b.v,0);assert.ok((b.z-edge)*side>3.56&&(b.z-edge)*side<4);
    for(let i=0;i<hz*2;i++){stepBoat(b,{y:1},1/hz);assert.ok(fitsBoat(b));}
    assert.ok((b.z-edge)*side>7&&b.v>4);
  }
});
test('even maximum speed and a hard rudder cannot tunnel through a piling, buoy, rock or wharf',()=>{
  let paths=0,hits=0;
  for(const o of [...rocks,...supports,...markers.map(([x,z,w])=>({x,z,r:w*.395})),...pierDecks]){
    for(let k=0;k<8;k++){
      const yaw=k*Math.PI/4,start=offset(o,yaw,0,-(o.w?10:6));
      const b=pilot(start.x,start.z,yaw,10.68);
      if(!fitsBoat(b))continue;
      paths++;let hit=false;
      for(let n=0;n<38;n++){
        stepBoat(b,{x:k%2?1:0,y:1},1/30);
        assert.ok(fitsBoat(b));if(b.bump>0)hit=true;
        if(!o.w)for(const p of points(b))assert.ok(dist(p,o)>o.r*.529);
      }
      if(hit)hits++;
    }
  }
  assert.ok(paths>130&&hits>100,JSON.stringify({paths,hits}));
});
test('all four edges stop the whole craft and still allow escape by reversing',()=>{
  for(const [x,z,yaw] of [[92,173,-Math.PI/2],[352,476,Math.PI/2],[230,-85,0],[217,510,Math.PI]]){
    const b=pilot(x,z,yaw,10.68);
    for(let i=0;i<25;i++)stepBoat(b,{y:1},1/30);
    const p=points(b);assert.equal(b.v,0);
    for(const q of p)assert.ok(q.x>87&&q.x<357&&q.z> -90&&q.z<515);
    for(let i=0;i<48;i++)stepBoat(b,{y:-1},1/30);
    assert.ok(b.v< -2.3);
  }
});
