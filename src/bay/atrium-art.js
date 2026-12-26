import {atrium as A} from './atrium-plan.js';
import {group,box,rod,label,lit,bake,beam,dispose,canvasMat} from './kit.js';
import {range} from './math.js';

const ink='#172735',blue='#325468',gold='#c5995c',bright=lit('#ffe0a1'),trim='#784f39',ivory='#f8e7bb';
const h=A.far+1.39;
export const floorCode=floor=>'L'+String(floor+1).padStart(2,'0');
// Bake skylight and the brass rail's warm bounce into the existing vertices.
// The tower stays legible from underneath without dozens of dynamic lights.
function skylight(root){
  const flat=lit('#ffffff').clone();
  flat.userData.shared=false;flat.vertexColors=true;
  root.traverse(mesh=>{
    if(!mesh.userData.batched||!mesh.material.isMeshLambertMaterial)return;
    const {normal:n,color:c}=mesh.geometry.attributes;
    for(let i=0;i<n.count;i++){
      const y=n.getY(i),side=n.getX(i)*.086+n.getZ(i)*.046;
      const scale=.467+side+.388*Math.max(0,y)+Math.min(y,0)*.154;
      c.setXYZ(i,c.getX(i)*scale+.004,c.getY(i)*scale+.006,c.getZ(i)*scale+.008);
    }
    mesh.material=flat;mesh.castShadow=false;
  });
}
export function decorateAtrium(w,world,plan){
  const root=group(w.dynamic),panels=[];
  for(const f of plan.floors){
    const layer=group(root),y=f.y,name=floorCode(f.index);
    f.sourceLabel=f.source.name.split('/').at(-1).trim();
    const motif=lit(f.color);
    const bay=group(layer,0,y,0);
    for(const [x,y,z,dx,dy,dz,color,angle,glow] of f.art)box(layer,x,y,z,dx,dy,dz,glow?lit(color):color,0,angle);
    // Capped bronze posts and alternating pearl lights trace the loop even
    // from the far side of the well. Vertical slots stay clear of the car.
    for(const x of [A.west+.25,A.east-.25]){
      for(const z of [A.north+.25,A.south-.25]){
        box(bay,x,2.56,z,.36,5.6,.36,ink);
        box(bay,x,2.5,z,.391,.2,.397,gold);
        box(bay,x,2.07,z,.401,.64,.402,motif);
      }
      const side=x>A.x?1:-1;
      const hatch=group(bay,x+side*.251,0,-15.83,-side*Math.PI/2);
      box(hatch,0,1.642,0,3.25,3.28,.21,ink);
      for(let j=0;j<11;j++)box(hatch,0,.312+j*.218,.137,2.54,.143,.114,j%3?blue:trim,0,0,.28);
      for(const s of [-1,1])box(hatch,1.429*s,1.39,.12,.099,2.69,.15,gold);
      box(hatch,0,2.965,.115,1.481,.114,.14,motif);
    }
    for(const z of [A.near+.278,A.far-.279]){
      box(bay,A.x,.012,z,A.right-A.left+.52,.023,.077,gold);
      for(const sign of [-1,1])for(let j=0;j<4;j++)
        box(bay,A.x+sign*(3.27+j*1.575),.014,z,.638,.03,.085,motif);
    }
    for(const x of [A.left-.311,A.right+.311]){
      box(bay,x,.011,(A.near+A.far)*.5,.094,.022,A.near-A.far+.55,gold);
      box(bay,x,.013,(A.near+A.far)*.5,.101,.026,1.14,motif);
    }
    const portal=group(bay,f.x,0,A.south);
    for(const s of [-1,1]){
      const plaque=group(portal,0,3.013,s*.217,s>0?0:Math.PI);
      label(plaque,s>0?'SKY COURT   •   '+name:f.sourceLabel.toUpperCase(),0,0,.001,2.399,.255,ivory,ink);
    }
    for(const side of [-1,1]){
      const x=A.x+side*4.53;
      const p=group(bay,x,0,A.far-.031,Math.PI);
      box(p,0,1.815,0,2.583,3.612,.28,blue);
      box(p,0,1.93,.14,2.298,2.87,.075,ink);
      box(p,0,.37,.14,2.46,.056,.117,motif);
      box(p,0,3.367,.139,2.24,.06,.12,gold);
      for(const z of [-1,1])box(p,z*1.142,1.932,.167,.05,2.94,.055,gold);
      label(p,name,0,2.193,.19,1.78,.898,f.color,ink);
      label(p,side===(f.x>A.x?1:-1)?'HOTEL':'FIRE STAIRS',0,1.41,.191,1.724,.319,ivory,ink);
      label(p,name,0,2.021,-.155,1.99,1.043,f.color,ink,Math.PI);
      // Luminous floor chevrons mark the direction of the hotel door.
      for(let j=0;j<3;j++)for(const s of [-1,1])
        box(p,s*.177,.015,1.427+j*.53,.1,.03,.456,motif,-s*.971);
    }
    for(const x of [A.left-2.35,A.right+2.35])for(const z of [A.far-1.09,A.near+1.08]){
      box(bay,x,4.86,z,3.1,.138,.332,ink);
      box(bay,x,4.777,z,2.973,.027,.238,bright);
    }
    // A broad luminous art-deco fascia on the hotel side can be read while
    // ascending the lift or the opposite stair, without floating signage.
    const frieze=group(bay,A.x,0,A.south-.142,Math.PI);
    box(frieze,0,2.094,0,7.568,4.19,.273,ink);
    for(let i=-7;i<=7;i++){
      const height=3.58-Math.abs(i)*.187;
      box(frieze,i*.469,height*.5+.32,.213,.081,height,.11,i%3?gold:motif);
    }
    box(frieze,0,2.12,.326,3.819,1.97,.144,blue);
    label(frieze,name,0,2.207,.405,3.435,1.651,f.color,ink);
    for(const s of [-1,1])box(frieze,0,2.12+s*.989,.399,3.94,.071,.035,gold);
    bake(layer);panels.push({layer,f});
  }
  const shaft=group(root,A.x,0,h),height=plan.floors.at(-1).y+5.13;
  for(const x of [-1.556,1.556])for(const z of [-1.379,1.429]){
    box(shaft,x,height*.5-1.959,z,.134,height+4.4,.142,ink);
    box(shaft,x,height*.5-1.916,z+.077,.059,height+4.4,.037,gold);
  }
  for(const x of [-1.694,1.694]){
    box(shaft,x,height*.5-.353,0,.128,height+2,.698,blue);
    for(const z of [-.4,.4])box(shaft,x,height*.5-.687,z,.076,height+3,.045,gold);
  }
  for(const x of [A.left+.422,A.right-.422])for(const z of [A.far+.417,A.near-.417]){
    box(root,x,height*.5-1.73,z,.404,height+5.14,.427,blue);
    box(root,x,height*.5-1.73,z+.218,.136,height+5,.048,gold);
  }
  const ceiling=group(root,A.x,height,-17.362);
  for(let j=-3;j<=3;j++){
    const x=5.987*j;
    beam(ceiling,[x,0,-10.26],[x,1.35,0],.251,.261,ink);
    beam(ceiling,[x,1.35,0],[x,0,10.26],.251,.261,ink);
    if(!(j%2))box(ceiling,x,1.167,0,.161,.15,2.409,bright);
  }
  box(ceiling,0,1.411,0,36.25,.279,.38,blue);
  box(root,A.x,-4.532,-17.1,22.4,.08,12.8,ink);
  for(const x of [37.57,51.33])box(root,x,-4.441,-16.89,.293,.08,10.723,lit('#398681'));
  bake(shaft);bake(ceiling);bake(root);skylight(root);
  w.update.push((dt,p)=>{
    const visible=p.z<1||range(p,{x:A.x,y:8,z:A.south})<32;
    root.visible=visible;
    if(visible)for(const {layer,f} of panels)layer.visible=Math.abs(p.y-f.y)<24;
  });
  // A legacy station has permanently painted blue doors. Retain its reach
  // and collision target, use the physical sliding leaves for the facade.
  for(const i of world.interactables)if(i.type==='transit')i.model?.removeFromParent();
}

function indicator(parent){
  const material=canvasMat(256,80,()=>{},{transparent:false});
  box(parent,0,2.735,.234,1.36,.32,.021,material);let old='';
  return (message,lit)=>{
    if(old===message)return;old=message;const c=material.map.image,ctx=c.getContext('2d');
    ctx.fillStyle='#10212d';ctx.fillRect(0,0,c.width,c.height);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=lit?'#b9ffdc':'#f39076';ctx.font='900 62px Bay';ctx.fillText(message,128,43,240);
    material.map.needsUpdate=true;
  };
}
function slidingDoor(p,sign){
  const g=group(p,0,0,.039);
  box(g,0,1.274,0,1.167,2.536,.106,'#445565');
  box(g,0,1.313,.061,1.051,2.276,.019,'#273f4a');
  box(g,0,1.543,.078,.683,1.282,.035,'#4e6976');
  for(const s of [-1,1]){
    box(g,s*.393,1.561,.09,.041,1.546,.029,gold);
    box(g,0,1.546+s*.724,.089,.839,.039,.033,gold);
    box(g,s*.492,.53,.081,.032,.609,.029,gold);
  }
  for(const s of [-1,1])box(g,0,1.574+s*.162,.106,.441,.042,.031,bright,0,sign*s*.749);
  box(g,-sign*.55,1.262,.067,.052,2.48,.063,gold);
  return bake(g);
}
export function buildCar(w,stops){
  const root=group(w.dynamic),frames=[];
  for(const stop of stops){
    const p=group(root,A.x,stop.y,A.far,Math.PI);
    const frame=group(p);
    for(const s of [-1,1]){
      box(frame,s*1.384,1.57,.039,.4,3.145,.285,ink);
      box(frame,s*1.217,1.287,.181,.097,2.574,.083,gold);
      box(frame,s*1.468,1.477,.174,.169,.817,.056,'#886745');
      box(frame,s*1.468,1.477,.205,.08,.254,.035,bright);
    }
    box(frame,0,2.896,.021,3.2,.705,.371,blue);
    box(frame,0,2.561,.192,2.46,.068,.065,gold);
    box(frame,0,3.279,.126,3.27,.089,.218,gold);
    box(frame,0,2.511,.101,2.232,.021,.254,bright);
    box(frame,0,.012,.07,2.39,.021,.214,gold);
    for(let i=0;i<6;i++)box(frame,0,.015,.239+i*.037,2.367,.024,.018,i%2?ink:gold);
    const panels=[slidingDoor(p,-1),slidingDoor(p,1)];
    const show=indicator(frame);bake(frame);
    frames.push({stop,p,panels,show});
  }
  const car=group(root,A.x,0,h);
  box(car,0,-.091,0,3.02,.182,2.834,trim);
  box(car,0,.01,0,2.822,.023,2.717,'#5a5651');
  for(let j=-4;j<=4;j++)box(car,j*.297,.024,0,.014,.013,2.633,gold);
  box(car,0,2.555,0,3.045,.212,2.813,ink);
  box(car,0,2.431,0,2.12,.046,1.581,gold);
  box(car,0,2.407,0,1.964,.037,1.427,lit('#ffedc9'));
  for(const side of [-1,1]){
    box(car,side*1.447,.401,0,.105,.79,2.755,blue);
    box(car,side*1.447,.752,0,.126,.107,2.755,gold);
    rod(car,[side*1.339,.974,-1.208],[side*1.339,.974,1.204],.041,gold);
    for(const z of [-1.303,1.303])box(car,side*1.439,1.238,z,.13,2.46,.129,trim);
    box(car,side*1.343,1.201,1.361,.116,2.425,.149,gold);
    box(car,side*1.085,-.145,0,.238,.145,2.794,bright);
  }
  box(car,0,.377,1.334,2.89,.769,.117,blue);box(car,0,.765,1.332,2.89,.095,.127,trim);
  for(const x of [-.95,.95])rod(car,[x,.758,1.213],[x,.962,1.213],.037,gold);
  rod(car,[-1.35,.974,1.213],[1.35,.974,1.213],.042,gold);
  box(car,0,2.326,1.365,2.94,.12,.14,gold);
  box(car,0,.155,1.411,2.941,.081,.088,bright);
  bake(car);
  const rails=group(root,A.x,0,h);
  for(const x of [-.13,.13])box(rails,x,0,0,.083,1,.091,'#2d3f43');
  bake(rails);skylight(root);
  return {
    update(y,open,powered,description,eye){
      const top=stops.at(-1).y+5.38,bottom=y+2.65;
      car.position.y=y;rails.scale.y=top-bottom;rails.position.y=bottom+(top-bottom)/2;
      for(const {stop,p,panels,show} of frames){
        const slide=open(stop);
        p.visible=range(p.position,eye)<60;
        panels[0].position.x=-(.583+1.186*slide);panels[1].position.x=-panels[0].position.x;
        if(p.visible)show(description,powered);
      }
    },
    dispose(){dispose(root);}
  };
}
