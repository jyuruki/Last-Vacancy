import {InstancedMesh,OctahedronGeometry,MeshBasicMaterial,DynamicDrawUsage,Matrix4,Color} from 'three';
import {firstImpact} from './tray-flight.js';

const trace=new Color('#ffdf94'),edge=new Color('#ff8964'),land=new Color('#87f4c7');
const transform=new Matrix4();
export class TrayGuide{
 constructor(w){
   this.w=w;this.next=0;
   const mesh=this.mesh=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial({toneMapped:false}),52);
   mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.name='Pie toss';
   mesh.instanceMatrix.setUsage(DynamicDrawUsage);w.dynamic.add(mesh);
 }
 update(g,power,boxed){
   const m=this.mesh;
   if(m.visible&&g.elapsed<this.next)return;
   this.next=g.elapsed+(g.opt.power||g.opt.render==='low'?.093:.045);
   const a=g.p,path=firstImpact(this.w,a,boxed,power);
   this.note='Aim · Release to toss';
   let n=0;
   const dot=(p,k,c,rx=0,rz=0)=>{
     const d=Math.hypot(p.x-a.x,p.z-a.z);
     const scale=k*(.012+.005*d);
     transform.makeScale(scale,scale,scale);transform.setPosition(p.x+rx,p.y+.061,p.z+rz);
     m.setMatrixAt(n,transform);m.setColorAt(n,c);n++;
   };
   for(const p of path.points)dot(p,1,trace);
   if(path.end){
     const {kind,x,z}=path.end,clear=kind==='land';
     this.note=(clear?'Landing':kind==='overhead'?'Overhead':'Obstruction')+' · '+Math.hypot(x-a.x,z-a.z).toFixed(1)+' m';
     if(clear){
       for(let i=0;i<14;i++){
         const t=Math.PI/7*i,r=boxed?.493:.423;
         dot(path.end,1.04,land,r*Math.cos(t),r*Math.sin(t));
       }
     }
     dot(path.end,2.13,clear?land:edge);
   }
   m.count=n;m.visible=n>0;
   m.instanceMatrix.needsUpdate=true;
   if(m.instanceColor)m.instanceColor.needsUpdate=true;
 }
 hide(){this.mesh.visible=false;this.note=null;}
 dispose(){
   const m=this.mesh;
   m.removeFromParent();m.dispose();m.geometry.dispose();m.material.dispose();
 }
}
