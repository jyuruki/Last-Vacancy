import * as T from 'three';
import {nativePosition,nativeQuaternion} from '../native-collision.js';

const font='bold 40px Arial,sans-serif',step=48,gap=5;
const up=new T.Vector3(0,1,0),orient=new T.Quaternion().setFromAxisAngle(up,Math.PI/2);
const measure=({text,color})=>text+'|'+color.join();
const widthFor=area=>area<328000?512:area<1100000?1024:2048;

// Repeated prices, aisle cards and adverts share one painted rectangle.
// One or more 2k-bounded sheets belong solely to the block so unloading a
// district can release both GPU and canvas memory immediately.
export function citySigns(parent,labels,record=false){
  const meshes=[];
  if(!labels.length)return meshes;
  const ctx=document.createElement('canvas').getContext('2d');
  ctx.font=font;
  const runs=new Map();let area=0;
  for(const r of labels){
    const key=measure(r);
    let item=runs.get(key);
    if(!item){
      const lines=String(r.text).split('\n'),height=step*lines.length;
      const width=Math.min(720,Math.ceil(Math.max(...lines.map(line=>ctx.measureText(line).width)))+8);
      item={lines,width,height,color:r.color,list:[]};runs.set(key,item);
      area+=(width+gap*2)*(height+gap*2);
    }
    item.list.push(r);
  }
  const maxWidth=Math.max(widthFor(area),...Array.from(runs.values(),r=>r.width+gap*2));
  const queue=[...runs.values()].sort((a,b)=>b.height-a.height||b.width-a.width);
  while(queue.length){
    const cells=[];
    let x=gap,y=gap,row=0;
    while(queue.length){
      const cell=queue[0];
      if(x+cell.width+gap>maxWidth){x=gap;y+=row+gap*2;row=0;}
      if(y+cell.height+gap>2048&&cells.length)break;
      cells.push(queue.shift());cell.x=x;cell.y=y;
      x+=cell.width+gap*2;row=Math.max(row,cell.height);
    }
    const canvas=document.createElement('canvas');
    canvas.width=maxWidth;canvas.height=y+row+gap;
    const c=canvas.getContext('2d');
    c.font=font;c.textBaseline='middle';c.textAlign='center';
    const positions=[],uv=[],indices=[],spans=[],v=new T.Vector3(),temp=new T.Quaternion();
    for(const cell of cells){
      const {x,y,width,height,lines}=cell;
      c.fillStyle='rgb('+cell.color.join(',')+')';
      for(let i=0;i<lines.length;i++)c.fillText(lines[i],x+width/2,y+(i+.53)*step,width-6);
      for(const raw of cell.list){
        const origin=nativePosition(raw.position);
        const rotation=nativeQuaternion(...(raw.rotation||[0,raw.yaw,0]));
        temp.copy(rotation).multiply(orient);
        const h=raw.height*.01*lines.length;
        const w=h*width/height;
        const fit=raw.maxWidth>0?Math.min(1,raw.maxWidth*.01/w):1;
        const base=positions.length/3;
        if(record)spans.push({room:raw.room,height:h*fit});
        for(const [s,t] of [[0,0],[0,1],[1,1],[1,0]]){
          v.set((s-.5)*w*fit,(.5-t)*h*fit,0).applyQuaternion(temp).add(origin);
          positions.push(v.x,v.y,v.z);
          uv.push((x+s*width)/canvas.width,1-(y+t*height)/canvas.height);
        }
        indices.push(base,base+1,base+2,base,base+2,base+3);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
    const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,forceSinglePass:true,toneMapped:false,alphaTest:.21});
    const mesh=new T.Mesh(geometry,material);mesh.name='Street lettering';parent.add(mesh);meshes.push(mesh);
    if(record)mesh.userData.spans=spans;
  }
  return meshes;
}
