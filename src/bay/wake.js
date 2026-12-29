import {BufferAttribute,BufferGeometry,Mesh,MeshBasicMaterial,DoubleSide,DynamicDrawUsage} from 'three';
import {SEA} from './fish-data.js';
import {clamp,dist} from './math.js';

// Water stays behind at the point of displacement. Keep two seconds of
// keel positions in world coordinates, even after returning to neutral.
const period=.047,lifetime=2.128,count=48;
const vertices=count*11*6;
export class Wake{
  constructor(parent){
    this.traces=Array.from({length:count},()=>({at:-10}));
    this.last=-1;this.index=0;this.serial=-1;this.num=0;this.n=0;
    this.pos=new Float32Array(vertices*3);this.color=new Float32Array(vertices*4);
    const geo=this.geo=new BufferGeometry();
    geo.setAttribute('position',new BufferAttribute(this.pos,3).setUsage(DynamicDrawUsage));
    geo.setAttribute('color',new BufferAttribute(this.color,4).setUsage(DynamicDrawUsage));
    const foam=this.foam=new Mesh(geo,new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,side:DoubleSide}));
    foam.frustumCulled=false;foam.renderOrder=2;foam.visible=false;parent.add(foam);
  }
  reset(){
    for(const q of this.traces)q.at=-10;
    this.foam.visible=false;this.last=-1;this.n=this.num=this.index=0;
  }
  record(b,t){
    if(t-this.last<period)return;
    const q=this.traces[this.index];
    this.index=(this.index+1)%count;
    q.at=t;q.x=b.x;q.z=b.z;q.turn=b.turn;
    q.cos=Math.cos(b.yaw);q.sin=Math.sin(b.yaw);q.speed=Math.abs(b.v);q.dir=Math.sign(b.v);
    this.last=t;this.num++;
  }
  dab(q,side,ahead,width,length,y,tilt,opacity){
    const x=q.x+q.cos*side+q.sin*ahead,z=q.z+q.sin*side-q.cos*ahead;
    const c=q.cos-q.sin*tilt,s=q.sin+q.cos*tilt;
    const u=c*width,v=s*width,dx=s*length,dz=-c*length;
    const a=this.pos,h=this.color;
    const i=this.n*3;
    a[i]=x+dx;a[i+1]=y;a[i+2]=z+dz;
    a[i+3]=x-u;a[i+4]=y;a[i+5]=z-v;
    a[i+6]=x-dx;a[i+7]=y;a[i+8]=z-dz;
    a[i+9]=x+u;a[i+10]=y;a[i+11]=z+v;
    a[i+12]=x+dx;a[i+13]=y;a[i+14]=z+dz;
    a[i+15]=x-dx;a[i+16]=y;a[i+17]=z-dz;
    for(let k=this.n*4;k<(this.n+6)*4;k+=4){
      h[k]=.543;h[k+1]=.931;h[k+2]=.893;h[k+3]=opacity;
    }
    this.n+=6;
  }
  render(b,t,eye){
    if(this.serial!==b.serial||this.last>t||dist(b,eye)>70){
      if(this.num)this.reset();this.serial=b.serial;
      if(dist(b,eye)>70)return;
    }
    if(Math.abs(b.v)>.65)this.record(b,t);
    if(!this.num||t-this.last>=lifetime){this.foam.visible=false;this.n=0;return;}
    this.n=0;
    for(let i=0;i<count;i++){
      const q=this.traces[i],age=t-q.at;
      if(age<0||age>=lifetime)continue;
      const f=age/lifetime,power=clamp(q.speed*.115),strength=(1-f)**1.44*power,dir=q.dir;
      const size=.086+q.speed*.037;
      for(let side=-1;side<=1;side+=2){
        const spread=(1.19+age*(1.171+1.36*power))*side;
        const a=.673*dir-.414*age*dir;
        const shimmer=Math.sin(i*8.57+side+age*4.6);
        const tilt=side*dir*(-.209+shimmer*.091);
        const y=SEA+.037+.024*shimmer;
        this.dab(q,spread,a,.197+.127*f,size*1.18,y,tilt,strength*.564);
        this.dab(q,spread+side*(.094+f*.336),a+.101*shimmer,(.063+f*.06)*(1+shimmer*.341),size*.873,y+.022,tilt,strength*.888);
        this.dab(q,spread+side*shimmer*.48,a-.416*dir,.102*(1-f),.23,y+.027,tilt,strength*.656);
        this.dab(q,.345*side+shimmer*(.162+age*.302),-dir*3.237,.149+.274*f,size*(1-f),y+.021,tilt*.563,strength*.647);
        if(age<.274)this.dab(q,spread+.155*side,a+.322*dir,.054,.081,SEA+.035+3.142*age*power-11.26*age**2,tilt,strength);
      }
      this.dab(q,q.turn*.517,-dir*3.576,.578+.351*f,size*1.593,SEA+.043,q.turn*.317,strength*.432);
    }
    this.foam.visible=this.n>0;
    this.geo.setDrawRange(0,this.n);
    for(const key of ['position','color']){
      const a=this.geo.attributes[key];a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*this.n);a.needsUpdate=true;
    }
  }
}
