import * as T from 'three';
import {box,cyl,group,bake,v3,lit} from './kit.js';
import {cream,wine,brass} from './props.js';

const H=Math.PI/2,hinge=.39,face=-2.863,cap=.058,back=-3.052;
const right=v3(),forward=v3(),point=v3(),offset=v3();

function instances(root,max,build){
  const art=group();build(art);bake(art);
  const mesh=art.children[0],set=new T.InstancedMesh(mesh.geometry,mesh.material,max);
  set.instanceMatrix.setUsage(T.DynamicDrawUsage);
  set.boundingSphere=new T.Sphere(v3(0,1.6,face),6.55);
  set.receiveShadow=true;
  root.add(set);
  return set;
}
// Shared between the visible rack and the room host, which may be
// in another world with no copy of the scene loaded.
export function plateCenters(x,z,yaw){
  const plates=[];
  for(let j=0;j<3;j++){
    const y=.748+.869*j;
    for(let i=0;i<4;i++){
      const lx=(i-1.5)*1.793+(j%2?.511:-.23);
      const center=v3(x+Math.cos(yaw)*lx-Math.sin(yaw)*(face+cap),y,z+Math.sin(yaw)*lx+Math.cos(yaw)*(face+cap));
      plates.push({lx,center,index:plates.length,hit:false});
    }
  }
  return plates;
}
export function firingLine(x,z,yaw){
  return {x:x-Math.sin(yaw)*3.412,y:.055,z:z+Math.cos(yaw)*3.412,yaw};
}
export function resetRack(r){
  r.rack?.reset();
  for(const c of r.centers){
    c.hit=c.rest=false;c.speed=0;c.node.rotation.x=0;
    r.rack?.write(c);
  }
}
export function plateRack(w,fixed,x,z,yaw){
  const root=group(w.dynamic,x,0,z,-yaw);
  const plates=instances(root,12,p=>{
    cyl(p,0,hinge,0,.371,.065,cream,20,1,H);
    cyl(p,0,hinge,.035,.273,.01,wine,20,1,H);
    cyl(p,0,hinge,.045,.158,.01,cream,20,1,H);
    cyl(p,0,hinge,.055,.077,.01,wine,16,1,H);
    cyl(p,0,hinge,-.036,.325,.012,'#465964',16,1,H);
    box(p,0,.041,0,.11,.065,.052,'#33353d');
  });
  const marks=instances(root,16,p=>{
    cyl(p,0,0,0,.06,.006,lit('#f7bf6e'),7,1,H);
    cyl(p,0,0,.004,.043,.007,lit('#271c20'),7,1,H);
  });
  marks.count=0;
  const centers=plateCenters(x,z,yaw);
  for(const c of centers){
    const {lx,center:{y},index}=c;
    if(index%4===0)box(fixed,0,y-hinge,back,11.92,.032,.033,'#745438');
    const node=c.node=group(null,lx,y-hinge,face);
    box(fixed,lx,y-hinge,face-.09,.24,.078,.213,'#49565b');
    cyl(fixed,lx,y-hinge,face,.045,.27,brass,10,1,0,H);
    node.updateMatrix();plates.setMatrixAt(index,node.matrix);
  }
  let mark=0;
  const transform=new T.Matrix4();
  return {
    centers,reset(){marks.count=mark=0;},
    miss(ray){
      // Measure on the actual backstop so the mark stays attached as the
      // shooter pans or switches optics, including in the east-facing hall.
      right.set(Math.cos(yaw),0,Math.sin(yaw));
      forward.set(-right.z,0,right.x);
      const dot=ray.direction.dot(forward);
      if(dot>=-.01)return;
      offset.set(x,0,z).sub(ray.origin);
      const t=(back+offset.dot(forward))/dot;
      if(t<=0)return;
      ray.at(t,point);point.x-=x;point.z-=z;
      const u=right.dot(point),y=point.y;
      if(Math.abs(u)>6.025||y<.06||y>3.104)return;
      transform.makeRotationZ(mark*1.1);transform.setPosition(u,y,back+.02+mark*.00039);
      marks.setMatrixAt(mark,transform);
      marks.count=Math.min(marks.count+1,marks.instanceMatrix.count);
      marks.instanceMatrix.needsUpdate=true;
      mark=(mark+1)%marks.instanceMatrix.count;
      return true;
    },
    write(c){
      c.node.updateMatrix();plates.setMatrixAt(c.index,c.node.matrix);
      plates.instanceMatrix.needsUpdate=true;
    }
  };
}

export function plateContact(r,ray){
  forward.set(-Math.sin(r.yaw),0,Math.cos(r.yaw));
  const d=ray.direction.dot(forward);
  if(d>=-.01||!r.centers.length)return null;
  const t=offset.subVectors(r.centers[0].center,ray.origin).dot(forward)/d;
  if(t<0)return null;
  ray.at(t,point);
  for(const plate of r.centers)if(!plate.hit){
    const dist=point.distanceToSquared(plate.center);
    if(dist<=.392**2)return {plate,inner:dist<=.158**2};
  }
  return null;
}

// The impact releases a catch and gives the disc an initial kick.
// Gravity pulls it against the rubber stop with a short rebound.
export function tipPlate(c,dt){
  if(c.rest)return false;
  let angle=c.node.rotation.x;
  c.speed+=Math.sin(angle)*18*dt;
  angle+=c.speed*dt;
  if(angle>=H){
    angle=H;
    c.speed*=-.22;
    if(c.speed>-.42){c.speed=0;c.rest=true;}
  }
  c.node.rotation.x=angle;
  return true;
}
