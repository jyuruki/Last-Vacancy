import test from 'node:test';
import assert from 'node:assert/strict';
import {weaponDistance} from '../src/bay/turntable.js';

test('every weapon angle stays clear of shop controls in portrait, landscape and split views',()=>{
  for(const [width,height,top,vh] of [[248,320,43,320],[388,364,47,390],[390,393,86,844],[740,830,48,840]]){
    for(const [radius,h] of [[.534,.142],[.223,.265],[.534,.265],[.334,.037]]){
      for(let i=0;i<=12;i++){
        const pitch=-.159+1.249*i/12,s=Math.sin(pitch),c=Math.cos(pitch);
        const d=weaponDistance(radius,h,-.057,pitch,width,height,top,vh,34);
        const focal=vh/(2*Math.tan(17*Math.PI/180));
        let occupancy=0;
        for(let j=0;j<72;j++){
          const t=Math.PI*j/36,x=radius*Math.cos(t),z=radius*Math.sin(t);
          for(const y of [-h-.057,h-.057]){
            const scale=focal/(d-y*s-z*c),px=x*scale,py=(y*c-z*s)*scale;
            assert.ok(scale>0);
            assert.ok(Math.abs(px)<=width*.5-10);
            assert.ok(py>=12-height*.5-.01&&py<=height*.5-top-4);
            occupancy=Math.max(occupancy,Math.abs(px)/(width*.5-11),py/(height*.5-top-5),-py/(height*.5-12));
          }
        }
        // The closest edge should nearly touch the margin unless at the
        // minimum viewing distance for small sidearms.
        if(d>1.56)assert.ok(occupancy>.99);
      }
    }
  }
});
