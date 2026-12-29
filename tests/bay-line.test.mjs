import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {linePath} from '../src/bay/fishing-line.js';
import {range,offset} from '../src/bay/math.js';
import {launch} from '../src/bay/boating.js';
import {rocks} from '../src/bay/fish-data.js';
import {newLine,rodState} from '../src/bay/angling.js';
import {LineArt} from '../src/bay/fish-art.js';

const rock=rocks[0];
for(const [edge,a,b,boat] of [
  ['Rock',{x:rock.x,z:rock.z-4,y:1},{x:rock.x,z:rock.z+4,y:-1}],
  ['Pier',{x:132,y:1,z:37},{x:132,y:-1,z:41}],
  ['Rail',{x:134.662,y:.611,z:42.29},{x:134.662,y:-1,z:44.54},launch()]
]){
 test(edge+' • line is longer on contact and clears when lifted',()=>{
   const path=linePath(a,b,boat);
   assert.equal(path.edge,edge);
   assert.ok(path.length>range(a,b)+.005);
   const back=linePath(b,a,boat);
   assert.ok(Math.abs(back.length-path.length)<1e-6);
   const nodes=path.nodes;
   assert.ok(nodes.every((n,i)=>!i||n.t>nodes[i-1].t));
   for(let i=1;i<nodes.length-1;i++){
     const p=nodes[i-1],q=nodes[i],r=nodes[i+1];
     assert.ok((q.y-p.y)/(q.t-p.t)>(r.y-q.y)/(r.t-q.t));
   }
   assert.equal(linePath({...a,y:6},b,boat),null);
 });
}
test('rotating the deck rotates the contact and changing roll moves the lip',()=>{
 const b={...launch(),x:180,z:52};
 for(let i=0;i<24;i++){
   b.yaw=i*.273;
   const a=offset(b,b.yaw,.28,.37,1.126),q=offset(b,b.yaw,2.51,.37,-.24);
   const first=linePath(a,q,b);assert.equal(first.edge,'Rail');
   const second=linePath(a,q,{...b,roll:.136});
   assert.ok(second.length>first.length);
 }
});
test('the rendered line actually touches the contacts used for tension',()=>{
 const s=newLine('a','a','a','cane',{x:132,y:.03,z:37,yaw:Math.PI});
 s.phase='soak';s.lure={x:132,y:-.86,z:40.54};
 const path=linePath(rodState(s).tip,s.lure);assert.equal(path.edge,'Pier');
 const art=new LineArt({dynamic:new T.Group()},'cane');
 art.apply(s,.1);const geo=art.twine.line.geometry;
 assert.equal(geo.drawRange.count,path.nodes.length);
 path.nodes.forEach((p,i)=>assert.ok(new T.Vector3().fromBufferAttribute(geo.attributes.position,i).distanceTo(p)<.00002));
 s.lure.z+=10;art.apply(s,.2);assert.equal(geo.drawRange.count,21);
 art.free();
});
