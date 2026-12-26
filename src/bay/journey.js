import * as T from 'three';
import {Space,inFrame,transformFrame} from './space.js';
import {group,box,rod,ring,cyl,label,bake,lit,paint,glow,dispose,v3,blob} from './kit.js';
import {wood,brass,cream,ink} from './props.js';
import {clamp,dist,forward,rng} from './math.js';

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
    [0,5.75,Math.PI,'goHome','town','Home','#785842','#ffeaa3',{x:0,y:.04,z:-5.957,dir:Math.PI}],
    [-3.04,-3.44,0,'red','motel','Last Vacancy','#982f33','#ffc89e',{x:0,y:0,z:6.8,dir:0}],
    [3.04,-3.44,0,'blue','bell','Bellgrave','#203f87','#aeddff',{x:0,y:0,z:9.82,dir:0}]
  ]){
    const d=w.door(id,x,0,z,dir,{width:1.824,height:2.58,name:badge,badge,color,ink:inkColor,trim:paint(color,1.42),portal,exit});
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
  constructor(g){this.g=g;this.spaces=new Map();this.epoch=0;this.hold=0;this.loading=new Map();this.targets=new Map();}
  async space(id){
    if(this.spaces.has(id))return this.spaces.get(id);
    if(this.loading.has(id))return this.loading.get(id);
    const epoch=this.epoch;
    const pending=(async()=>{
      try{
        const w=await this.g.buildWorld(id);
        if(epoch!==this.epoch){w.free();return null;}
        this.spaces.set(id,w);return w;
      }finally{this.loading.delete(id);}
    })();
    this.loading.set(id,pending);return pending;
  }
  async prepare(d){
    const g=this.g;
    try{
      const w=await this.space(d.portal);
      if(!w||!d.preview)return;
      d.dest=w;d.ready=true;
      if(!d.target){
        const t=new T.WebGLRenderTarget(320,180,{depthBuffer:true});
        t.texture.colorSpace=T.SRGBColorSpace;t.texture.userData.shared=true;
        const m=new T.ShaderMaterial({
          uniforms:{view:{value:t.texture},size:{value:new T.Vector2()}},
          vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:`uniform sampler2D view;uniform vec2 size;
            void main(){gl_FragColor=texture2D(view,gl_FragCoord.xy/size);
            #include <colorspace_fragment>
            }`});
        d.sill.material=m;d.target=t;this.targets.set(d,t);
      }
    }catch(e){console.error(e);d.set(false);g.tell('Could not open that door. Try again.');}
  }
  check(dt,old){
    const g=this.g,p=g.p;
    this.hold=Math.max(0,this.hold-dt);
    if(this.hold||g.activity?.noPortal||g.seated)return;
    for(const d of g.world.portals){
      const loc=inFrame(d,p),last=inFrame(d,old);
      if(d.ready&&d.open&&d.t>.77&&last.z>=0&&loc.z<0&&Math.abs(loc.x)<d.width/2-.145&&Math.abs(loc.y)<1){
        const next=transformFrame(d,d.exit,p),f=forward(d.exit.dir);
        next.x+=f.x*.344;next.z+=f.z*.344;
        this.hold=.45;g.sound.play('portal');g.change(d.dest,next,d);return;
      }
    }
  }
  render(){
    const g=this.g,r=g.renderer,cam=g.camera;
    let hum=0;
    for(const d of g.world.portals){
      if(!d.ready||!d.preview||!d.target||!d.dest)continue;
      const pos=inFrame(d,cam.position),len=dist(d,cam.position);
      if(pos.z<=-.045||len>18)continue;
      const dot=(d.x-cam.position.x)*Math.sin(g.p.yaw)-(d.z-cam.position.z)*Math.cos(g.p.yaw);
      if(dot<-.25&&len>1.45)continue;
      const t=d.target;
      const size=r.getDrawingBufferSize(new T.Vector2());
      d.sill.material.uniforms.size.value.copy(size);
      const scale=g.opt.power?.39:len>5?.45:.73;
      t.setSize(Math.max(96,Math.floor(size.x*scale)),Math.max(60,Math.floor(size.y*scale)));
      hum=Math.max(hum,.025/(1+len));
      if(g.frame%3!==0&&len>3.4&&d.rendered)continue;
      const view=cam.clone();view.clear();
      const p=transformFrame(d,d.exit,{...cam.position,yaw:0,pitch:0});
      view.position.set(p.x,p.y,p.z);view.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(v3(0,1,0),d.dir-d.exit.dir));
      view.near=.025;view.updateProjectionMatrix();view.updateMatrixWorld(true);
      const dest=d.dest,reciprocal=dest.portals.find(a=>a.portal===g.world.id);
      const backup=reciprocal?.root.visible;
      if(reciprocal)reciprocal.root.visible=false;
      const f=forward(d.exit.dir);
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(v3(f.x,0,f.z),v3(d.exit.x,0,d.exit.z).addScaledVector(v3(f.x,0,f.z),.04));
      const old=r.getRenderTarget(),prev=r.clippingPlanes;
      dest.lighting(view.position,false);
      dest.peek?.(1/30,view);
      r.clippingPlanes=[plane];r.setRenderTarget(t);r.clear();r.render(dest.scene,view);r.setRenderTarget(old);r.clippingPlanes=prev;
      if(reciprocal)reciprocal.root.visible=backup;
      d.rendered=true;
    }
    g.sound.hum('beyond',72,hum,true);
  }
  drop(id){
    const w=this.spaces.get(id);if(!w)return;
    for(const d of w.portals){d.target?.dispose();this.targets.delete(d);}
    for(const other of this.spaces.values())for(const d of other.portals)if(d.dest===w){d.ready=false;d.dest=null;d.open=false;d.preview=false;d.t=0;d.sync();d.sill.visible=false;}
    w.free();this.spaces.delete(id);
  }
  clear(){this.epoch++;for(const id of [...this.spaces.keys()])this.drop(id);}
}
