import * as T from 'three';
import {TAU} from './math.js';

// The map has no live room interiors, texture atlas or extra WebGL context.
// Assemble vertex-coloured faces into one indexed draw, with daylight baked
// into the faces. A second small mesh is used for route dots.
export class ModelBoard{
  constructor(){
    this.positions=[];this.colors=[];this.faces=[];this.tones=new Map();
  }
  tone(color){
    if(!this.tones.has(color))this.tones.set(color,new T.Color(color));
    return this.tones.get(color);
  }
  face(points,color,shade=1){
    const tone=this.tone(color);
    const r=Math.min(255,Math.round(tone.r*shade*255)),g=Math.min(255,Math.round(tone.g*shade*255)),b=Math.min(255,Math.round(tone.b*shade*255));
    const at=this.positions.length/3;
    for(const p of points){this.positions.push(p[0],p[1],p[2]);this.colors.push(r,g,b);}
    for(let j=2;j<points.length;j++)this.faces.push(at,at+j-1,at+j);
  }
  corners(x,z,w,d,y,angle){
    const s=Math.sin(angle)*.5,c=Math.cos(angle)*.5,dx=w*c,dz=w*s,ux=-d*s,uz=d*c;
    return [[x-dx-ux,y,z-dz-uz],[x+dx-ux,y,z+dz-uz],[x+dx+ux,y,z+dz+uz],[x-dx+ux,y,z-dz+uz]];
  }
  rect(x,z,w,d,y,color,angle=0){this.face(this.corners(x,z,w,d,y,angle),color);}
  box(x,z,w,d,y,h,color,angle=0){
    const a=this.corners(x,z,w,d,y,angle),b=this.corners(x,z,w,d,y+h,angle);
    this.face(b,color);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      this.face([a[i],a[j],b[j],b[i]],color,[.694,.573,.864,.927][i]);
    }
  }
  disc(x,z,r,y,color,n=10,rz=r){
    const a=[];
    for(let i=0;i<n;i++){const angle=i*TAU/n;a.push([x+Math.cos(angle)*r,y,z+Math.sin(angle)*rz]);}
    this.face(a,color);
  }
  drum(x,z,r,y,h,color,n=8,top=r){
    const a=[],b=[];
    for(let i=0;i<n;i++){
      const angle=i*TAU/n,dx=Math.cos(angle),dz=Math.sin(angle);
      a.push([x+dx*r,y,z+dz*r]);b.push([x+dx*top,y+h,z+dz*top]);
    }
    if(top>.001)this.face(b,color);
    // Smooth lighting on round sides shares both rings and keeps this
    // whole town small enough for a 16-bit index buffer.
    const at=this.positions.length/3,tone=this.tone(color);
    for(let i=0;i<n;i++){
      const light=(.778-.215*Math.cos(i*TAU/n+.667))*255;
      const red=Math.round(tone.r*light),green=Math.round(tone.g*light),blue=Math.round(tone.b*light);
      this.positions.push(...a[i],...b[i]);
      this.colors.push(red,green,blue,red,green,blue);
      const j=at+2*i,k=at+2*((i+1)%n);
      this.faces.push(j,k,k+1);if(top>.001)this.faces.push(j,k+1,j+1);
    }
  }
  roof(x,z,w,d,y,h,color){
    const [a,b,c,e]=this.corners(x,z,w,d,y,0);
    const l=[x-w*.5,y+h,z],r=[x+w*.5,y+h,z];
    this.face([a,b,r,l],color,.789);this.face([l,r,c,e],color,1.12);
    this.face([e,l,a],color,.85);this.face([b,r,c],color,.562);
    this.box(x,z,w+.023,.222,y+h-.036,.168,color);
  }
  strip(a,b,width,y,color){
    this.rect((a.x+b.x)*.5,(a.z+b.z)*.5,width,Math.hypot(a.x-b.x,a.z-b.z)+.042,y,color,Math.atan2(a.x-b.x,b.z-a.z));
  }
  cable(a,b,w,color){
    const right=[w*.5,0,0],up=[0,w*.5,0],side=[0,0,w*.5];
    const add=(p,v)=>[p[0]+v[0],p[1]+v[1],p[2]+v[2]],sub=(p,v)=>[p[0]-v[0],p[1]-v[1],p[2]-v[2]];
    for(const axis of [Math.abs(a[0]-b[0])>Math.abs(a[2]-b[2])?side:right,up])this.face([add(a,axis),add(b,axis),sub(b,axis),sub(a,axis)],color);
  }
  build(){
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    geom.setAttribute('color',new T.Uint8BufferAttribute(this.colors,3,true));
    geom.setIndex(this.faces);geom.computeBoundingSphere();
    const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    return new T.Mesh(geom,mat);
  }
}
