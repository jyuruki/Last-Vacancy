// Check every packed street corner and rail segment against its own
// generated source. Run separately from the browser performance test.
import assert from 'node:assert/strict';
import {BufferGeometry,BufferAttribute} from 'three';
import {prepareMetro} from '../tests/support/bay-site.mjs';
import {generateNativeWorld} from '../src/native-runtime.js';
import {freshPlan} from '../src/bay/survival-data.js';
import {hash} from '../src/bay/math.js';
import {packMetroView} from '../src/bay/metro-pack.js';
await prepareMetro();
const samples=process.argv.slice(2);
const bytes=m=>Object.values(m).reduce((sum,v)=>sum+(v?.byteLength||0),0);
const mib=n=>+(n/1048576).toFixed(2);
for(const seed of samples.length?samples:['6789123']){
  const plan=freshPlan('TerminalZero',false,seed);
  const data=generateNativeWorld({...plan,facilitySeed:hash('facilities/TerminalZero/'+seed)});
  let shapes=0,vertices=0,triangles=0,oldBytes=0,newBytes=0,maxShift=0,tint=0,light=0,shade=0;
  for(const m of data.meshes){
    const old={...m};packMetroView(m);
    if(!m.bayStreet){assert.deepEqual(m,old);continue;}
    const p=old.positionArray,v=m.positionArray,i=m.indexArray;
    assert.equal(m.solid,false);assert.equal(m.uvArray,old.uvArray);
    assert.equal(v.length,p.length);assert.equal(i.length,old.indexArray.length);
    assert.equal(m.colorArray.length,old.colorArray.length);
    for(let n=0;n<i.length;n++)if(i[n]!==old.indexArray[n])throw Error('Changed index '+n);
    const {x=0,y=0,z=0,step=.01}=m.renderOrigin||{},offset=[x,z,y];
    for(let n=0;n<v.length;n++)maxShift=Math.max(maxShift,Math.abs(p[n]*.01-v[n]*step-offset[n%3]));
    const scale=m.colorArray.BYTES_PER_ELEMENT===2?65535:255;
    for(let n=0;n<m.colorArray.length;n++){
      const difference=Math.abs(m.colorArray[n]/scale-old.colorArray[n]);
      if(scale===255)tint=Math.max(tint,difference);else light=Math.max(light,difference);
    }
    if(m.bayStreet==='surface'){
      const g=new BufferGeometry();
      g.setAttribute('position',new BufferAttribute(p,3));g.setIndex(new BufferAttribute(old.indexArray,1));
      g.computeVertexNormals();
      const a=g.attributes.normal.array;
      assert.equal(a.length,m.normalArray.length);
      for(let k=0;k<a.length;k++)shade=Math.max(shade,Math.abs(a[k]-m.normalArray[k]/127));
      g.dispose();
    }
    oldBytes+=bytes(old)+p.byteLength;newBytes+=bytes(m);
    vertices+=p.length/3;triangles+=i.length/3;shapes++;
  }
  console.log({seed,shapes,vertices,triangles,oldMiB:mib(oldBytes),newMiB:mib(newBytes),savedMiB:mib(oldBytes-newBytes),
    maxShiftMm:+(maxShift*1000).toFixed(5),maxTint:tint,maxLight:light,maxNormal:shade});
  assert.ok(shapes>100&&vertices>500000&&newBytes<oldBytes*.65);
  assert.ok(maxShift<.001251&&tint<.001961&&light<.00000764&&shade<.00394);
}
