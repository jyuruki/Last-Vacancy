import * as T from 'three';
import {crossPassage} from './passage.js';
import {Space} from './space.js';
import {aperture,cropPreview,needsPreview,markPreview} from './portal-crop.js';
import {viewSide,previewCamera,drawPassage} from './portal-view.js';
import {box,lit,paint,glow,blob} from './kit.js';
import {dist,rng} from './math.js';

export function foyer(g){
  const w=new Space(g,'foyer');w.bounds=[-14,14,-14,14];
  box(w.fixed,0,-.086,0,42,.169,42,'#181823');
  for(let i=-7;i<=7;i++){
    box(w.fixed,0,.001,i*1.728,26,.005,.014,'#25242f');
    box(w.fixed,i*1.728,.001,0,.014,.005,26,'#25242f');
  }
  const random=rng(771);
  for(let i=0;i<125;i++)blob(w.fixed,random()*24-12,random()*7.4,random()*20-10,.012,.012,.012,lit(i%2?'#726798':'#6f5245'),true);
  for(const [x,z,dir,id,portal,badge,color,inkColor,exit] of [
    [0,5.75,Math.PI,'goHome','town','Home','#785842','#ffeaa3',{x:0,y:.04,z:-6,dir:Math.PI}],
    [-3.04,-3.44,0,'red','motel','Last Vacancy','#982f33','#ffc89e',{x:0,y:0,z:6.816,dir:0}],
    [3.04,-3.44,0,'blue','bell','Bellgrave','#203f87','#aeddff',{x:0,y:0,z:9.82,dir:0}]
  ]){
    w.door(id,x,0,z,dir,{width:1.824,height:2.58,name:badge,badge,color,ink:inkColor,trim:paint(color,1.42),portal,exit});
    for(const s of [-1,1]){
      const xx=x+s*1.049;
      box(w.fixed,xx,1.298,z,.04,2.602,.065,lit(inkColor));
      w.solid(xx,1.302,z,.188,2.684,.213);
    }
    box(w.fixed,x,2.708,z,2.124,.051,.225,lit(inkColor));
    for(let j=0;j<3;j++)box(w.fixed,x,.013,z+(dir?-1:1)*(.3+j*.57),1.98-j*.34,.011,.041,lit(paint(color,1.084)));
    const light=new T.PointLight(color,12,5.56,1.65);light.position.set(x,2.39,z+(dir?-1.354:1.354));w.scene.add(light);
    glow(w.fixed,x,2.813,z,1.84,inkColor);
    if(id==='blue')for(let i=0;i<8;i++){
      const t=(i+.5)*Math.PI/8;
      box(w.fixed,x+Math.cos(t)*.709,2.693+Math.sin(t)*.676,z,.127,.325,.236,color,0,t);
    }
  }
  w.spawn={x:0,y:0,z:4.88,yaw:0,pitch:-.06};return w.finish();
}
export class Travel{
  constructor(g){
    this.g=g;this.spaces=new Map();this.loading=new Map();this.targets=new Map();this.trimAt=0;
  }
  async space(id){
    if(this.spaces.has(id))return this.spaces.get(id);
    if(this.loading.has(id))return this.loading.get(id);
    // Register first, even if a synchronous factory throws. A cancelled
    // request cannot delete a newer load or install a late copy of a room.
    const pending=Promise.resolve().then(()=>{
      if(this.loading.get(id)===pending)return this.g.buildWorld(id);
    }).then(w=>{
      if(!w)return null;
      const current=this.spaces.get(id),cancelled=this.loading.get(id)!==pending;
      if(cancelled||current){
        if(current!==w)w.free();
        return cancelled?null:current;
      }
      this.spaces.set(id,w);return w;
    },err=>{
      if(this.loading.get(id)===pending)throw err;
      return null;
    }).finally(()=>{if(this.loading.get(id)===pending)this.loading.delete(id);});
    this.loading.set(id,pending);return pending;
  }
  async prepare(d){
    const g=this.g;
    if(!d.preview||d.pending||d.focus?.removed)return;
    d.pending=true;
    try{
      const w=this.spaces.get(d.portal)||await this.space(d.portal);
      if(!w||!d.preview||d.focus?.removed||this.spaces.get(d.portal)!==w)return;
      d.dest=w;d.ready=true;
    }catch(e){
      if(!d.preview||d.focus?.removed)return;
      console.error(e);d.set(false);
      if(g.world?.portals?.includes(d))g.tell('Could not open that door. Try again.');
    }finally{d.pending=false;}
  }
  screen(d){
    if(d.target)return;
    const t=d.target=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
    t.texture.colorSpace=T.SRGBColorSpace;t.texture.userData.shared=true;
    d.cover=d.sill.material;
    d.sill.material=new T.ShaderMaterial({
      uniforms:{view:{value:t.texture},windowMap:{value:new T.Vector4()}},
      vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform sampler2D view;uniform vec4 windowMap;
        void main(){gl_FragColor=texture2D(view,(gl_FragCoord.xy-windowMap.xy)*windowMap.zw);
        #include <colorspace_fragment>
        }`});
    this.targets.set(d,t);
  }
  release(d){
    if(!d.target)return;
    d.target.dispose();this.targets.delete(d);d.target=null;
    d.sill.material.dispose();d.sill.material=d.cover;d.sill.visible=false;
    d.rendered=false;d.seen=null;d.lastRender=0;
    if(d.preview){d.back.visible=true;d.leaf.visible=false;}
  }
  resetScreens(){
    for(const d of this.targets.keys())this.release(d);
  }
  trim(){
    const g=this.g;if(g.elapsed<this.trimAt)return;
    this.trimAt=g.elapsed+.5;
    for(const d of this.targets.keys()){
      if(g.elapsed-d.lastRender>(g.opt.power?1.72:3.4))this.release(d);
    }
  }
  check(old){
    const g=this.g;
    if(g.activity?.noPortal||g.seated)return;
    for(const d of g.world.portals){
      const next=crossPassage(d,old,g.p);
      if(!next)continue;
      g.sound.play('portal');g.change(d.dest,next,d);return;
    }
  }
  render(){
    const g=this.g,cam=g.camera;
    this.trim();
    for(const d of g.world.portals){
      if(!d.preview||!viewSide(d,cam.position))continue;
      const len=dist(d,cam.position);
      if(len>18||!d.root.visible)continue;
      const rect=aperture(d,cam,g.viewWidth,g.viewHeight);
      if(!d.ready||!d.dest){
        if(d.open&&!d.pending&&(len<3.3||rect))this.prepare(d);
        continue;
      }
      if(!rect){d.seen=null;continue;}
      this.screen(d);
      if(!needsPreview(d,g,len))continue;
      const view=previewCamera(d,cam);
      cropPreview(d,view,g.viewWidth,g.viewHeight,rect,g.opt.power,len>5);
      drawPassage(g,d,view);markPreview(d,g);
      viewSide(d,cam.position);
    }
  }
  drop(id){
    this.loading.delete(id);
    const w=this.spaces.get(id);if(!w)return;
    for(const d of w.portals){d.preview=false;d.ready=false;d.dest=null;this.release(d);}
    for(const other of this.spaces.values())for(const d of other.portals)if(d.dest===w){this.release(d);d.ready=false;d.dest=null;d.open=false;d.moving=false;d.t=0;d.sync();d.hide();}
    w.free();this.spaces.delete(id);
  }
  clear(){this.loading.clear();for(const id of [...this.spaces.keys()])this.drop(id);}
}
