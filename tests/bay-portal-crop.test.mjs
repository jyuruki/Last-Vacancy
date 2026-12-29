import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Space,localToWorld,transformFrame} from '../src/bay/space.js';
import {previewCamera} from '../src/bay/portal-view.js';
import {aperture,cropPreview,needsPreview,markPreview} from '../src/bay/portal-crop.js';

function setup(){
  const w=new Space({},'foyer');
  const d=w.door('hole',-2,0,3,.73,{exit:{x:6,y:1.14,z:4,dir:-.99},portal:'home',width:1.82,height:2.58});
  d.sill.material=new T.ShaderMaterial({uniforms:{windowMap:{value:new T.Vector4()}}});
  d.target=new T.WebGLRenderTarget(320,180);
  const cam=new T.PerspectiveCamera(70,2.16,.032,100);
  function place(x,z,a){
    const p=localToWorld(d,x,1.59,z);
    cam.position.set(p.x,p.y,p.z);cam.rotation.set(-.081,-d.dir+a,0,'YXZ');
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  }
  place(0,2,0);
  return {d,cam,place,free:()=>{w.free();d.target.dispose();}};
}
test('cropped previews preserve each projected point across pitch, offset, portrait, landscape and reduced resolution',()=>{
  const {d,cam,place,free}=setup();
  for(const [width,height] of [[641,296],[296,641],[1311,604],[1200,882]])for(const power of [true,false]){
    cam.aspect=width/height+1e-4;
    for(const [x,z,a] of [[0,1.82,0],[1.39,2.11,.63],[-.67,1.4,-.39],[0,8.92,.023],[0,.047,.34]]){
      place(x,z,a);
      const view=previewCamera(d,cam),area=aperture(d,cam,width,height);
      assert.ok(area);
      cropPreview(d,view,width,height,area,power);
      const {target:t}=d,v=t.viewport,uv=d.sill.material.uniforms.windowMap.value;
      assert.ok(v.z*v.w<=width*height*(power?.39:.73)**2);
      assert.ok(t.scissorTest&&t.scissor.equals(v));
      assert.ok(v.z<=t.width&&v.w<=t.height);
      for(const [left,high,away] of [[.08,1.33,-2],[-.44,.31,-1],[.789,2.43,-3],[0,1.41,-4.591]]){
        const p=localToWorld(d,left,high,away),rel=transformFrame(d,d.exit,p);
        const src=new T.Vector3(p.x,p.y,p.z).project(cam);
        const dest=new T.Vector3(rel.x,rel.y,rel.z).project(view);
        const dx=((src.x+1)*width/2-uv.x)*uv.z*t.width,dy=((src.y+1)*height/2-uv.y)*uv.w*t.height;
        assert.ok(Math.abs(dx-(dest.x+1)*v.z/2)<1e-6);
        assert.ok(Math.abs(dy-(dest.y+1)*v.w/2)<1e-6);
      }
    }
  }
  free();
});
test('offscreen views are rejected, a moving camera is never stale and a still camera has a bounded refresh rate',()=>{
  const {d,cam,place,free}=setup(),g={elapsed:1,camera:cam,viewWidth:641,viewHeight:296,opt:{power:true}};
  place(0,2,Math.PI);assert.equal(aperture(d,cam,641,296),undefined);
  place(8,1,0);assert.equal(aperture(d,cam,641,296),undefined);
  place(0,2,0);assert.ok(needsPreview(d,g,2));
  d.rendered=true;d.lastRender=g.elapsed;markPreview(d,g);
  g.elapsed+=.061;assert.ok(!needsPreview(d,g,2));g.elapsed+=.024;assert.ok(needsPreview(d,g,2));
  assert.ok(!needsPreview(d,g,7));cam.position.x+=.008;assert.ok(needsPreview(d,g,7));
  markPreview(d,g);cam.rotateY(.002);assert.ok(needsPreview(d,g,7));
  markPreview(d,g);d.moving=true;assert.ok(needsPreview(d,g,7));free();
});
