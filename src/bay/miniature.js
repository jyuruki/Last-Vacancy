import * as T from 'three';
import {clamp} from './math.js';
import {townGround} from './geography.js';
import {dispose} from './kit.js';
import {townModel} from './mini-town.js';
import {alignCamera} from './map-projection.js';

function trailMaterial(){
  const icon=document.createElement('canvas');
  icon.width=icon.height=48;
  const c=icon.getContext('2d');
  for(const [r,fill] of [[24,'#663625'],[17,'#ffcf51'],[9,'#ffeb9a']]){
    c.fillStyle=fill;c.beginPath();c.arc(24,24,r,0,Math.PI*2);c.fill();
  }
  const texture=new T.CanvasTexture(icon);texture.colorSpace=T.SRGBColorSpace;
  return new T.PointsMaterial({map:texture,size:7,sizeAttenuation:false,transparent:true,depthWrite:false});
}
export function trailGeometry(dots,interval){
  const array=new Float32Array(Math.ceil(dots.length/interval)*3);
  for(let i=0,k=0;i<dots.length;i+=interval){
    const {x,z,y}=dots[i],walk=townGround(x,z,y);
    array[k++]=x;array[k++]=(walk< -1?y:walk)+.231;array[k++]=z;
  }
  return new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(array,3));
}
// The normal renderer and its existing canvas are used for the whole map.
// This keeps a single WebGL context even on a relayout in iOS standalone.
export function openMiniature(g){
  const w=g.world;
  if(w.miniature?.plan===w.homePlan&&w.miniature)return w.miniature;
  if(w.miniature)dispose(w.miniature.scene);
  else w.cleanup.push(()=>{dispose(w.miniature?.scene);w.miniature=null;});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,1800);
  scene.background=new T.Color('#59aeb8');
  const trail=new T.Points(new T.BufferGeometry(),trailMaterial());
  trail.frustumCulled=false;
  scene.add(townModel(g.homeData(),w.homePlan),trail);
  let previous=null,step=0;
  w.miniature={scene,plan:w.homePlan,draw(view,cx,cy){
    alignCamera(camera,view,cx,cy,innerWidth,innerHeight);
    const dots=g.guidance?.dots||null,interval=Math.max(1,Math.ceil(3.31/view.k));
    if(previous!==dots||step!==interval){
      trail.geometry.dispose();previous=dots;step=interval;
      trail.geometry=trailGeometry(dots||[],interval);
    }
    trail.visible=!!dots?.length;
    trail.material.size=clamp(view.k*1.16,5.8,10)*g.viewWidth/innerWidth;
    g.renderer.render(scene,camera);
  }};
  return w.miniature;
}
