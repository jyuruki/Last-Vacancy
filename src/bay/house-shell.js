import * as T from 'three';
import {group,box,cyl,rod,lit,glow,bake,paint} from './kit.js';
import {windowPane,roof,bed,shelf,table,computer,rug,art,oak,pine,cream,bone,brass,wood} from './props.js';
import {updateLightPools,localLamp} from './home-light.js';
import {fixture} from './house-access.js';
import {finishes} from './catalogue.js';
import {clamp,within,dist} from './math.js';
import {lampStyles,survey} from './survey.js';
import {homeSpawn,shellPlan} from './plan.js';

const H=Math.PI/2;
const wallPaint=(a,h)=>finishes.paint[a?.style.paint||h.paint][1];
const floorShade=(a,h)=>finishes.floor[a?.style.floor||h.floor][1];
function trim(a,b,color,ground=0){
  const isX=b.w>b.d;
  if(b.y-b.h/2<ground+.11){
    box(a,b.x,ground+.123,b.z,b.w+(isX?0:.05),.193,b.d+(isX?.051:0),bone);
    box(a,b.x,ground+.231,b.z,b.w+(isX?0:.065),.032,b.d+(isX?.064:0),oak);
    if(b.h>2.49){
      box(a,b.x,ground+.758,b.z,b.w+(isX?0:.024),1.072,b.d+(isX?.023:0),paint(color,.77));
      box(a,b.x,ground+1.269,b.z,b.w+(isX?0:.052),.076,b.d+(isX?.052:0),bone);
      const len=Math.max(b.w,b.d);
      for(let i=.21;i<len;i+=.572){
        const x=isX?b.x-len/2+i:b.x,z=isX?b.z:b.z-len/2+i;
        box(a,x,ground+.725,z,isX?.023:.198,1.029,isX?.198:.023,paint(color,.87));
      }
    }
  }
  if(b.y+b.h/2>ground+2.94&&b.y<ground+3.18)box(a,b.x,ground+2.944,b.z,b.w+(isX?0:.11),.155,b.d+(isX?.11:0),cream);
}
function plaster(a,b,h,chart,base){
  const vertical=b.w<b.d,y=b.y-b.h/2>3.11?3.22:0;
  for(const side of [-1,1]){
    if((vertical?b.ex:b.ez)===side)continue;
    for(const s of chart.spans(b,vertical,.248*side,y+.04)){
      const chosen=wallPaint(s.area,h);
      if(chosen===base||!s.area?.style.paint)continue;
      const x=vertical?b.x+.084*side:s.at,z=vertical?s.at:b.z+.084*side;
      box(a,x,b.y,z,vertical?.009:s.len,b.h,vertical?s.len:.009,chosen);
      if(b.y-b.h/2<y+.11&&b.h>2.49)
        box(a,x+(vertical?.012*side:0),y+.753,z+(vertical?0:.012*side),vertical?.006:s.len,.983,vertical?s.len:.006,paint(chosen,.788));
    }
  }
}
function floorBoards(w,a,r,h,plan,chart){
  const upper=r.y>3,garage=r.id==='garage',gap=plan.stairs.gap;
  const choices=h.styles?.some(q=>q.floor);
  const n=Math.ceil(r.d/.32);
  if(garage&&!choices)box(a,r.x,r.y-.04,r.z,r.w,.08,r.d,'#acaa9b');
  else for(let j=0;j<n;j++){
    const z=r.z-r.d/2+(j+.5)*r.d/n;
    const cut=upper&&z<-1.193&&z>-4.888,amount=cut?r.x+r.w/2-(gap.x-gap.w/2):0;
    const x=r.x-amount/2,width=r.w-amount,depth=r.d/n;
    if(upper)box(a,x,r.y-.089,z,width,.019,depth+.0008,cream);
    const spans=choices?chart.spans({x,z,w:width,d:depth},false,0,r.y):[{len:width,at:x}];
    for(const s of spans){
      const floor=garage&&!s.area?.style.floor?'#acaa9b':floorShade(s.area,h);
      box(a,s.at,r.y-.04,z,s.len,.08,depth+.0001,paint(floor,.925+(j*7%11)*.013));
      for(let k=0;k<Math.floor(s.len/3);k++){
        const px=s.at-s.len/2+((j*2.352+k*3.72)%s.len);
        box(a,px,r.y+.002,z,.009,.003,depth,paint(floor,.68));
      }
    }
  }
  if(upper)w.floor(r.x,r.y,r.z,r.w,r.d,(x,z)=>within({x,z},gap,.017)?-4:r.y);
  else w.floor(r.x,r.y,r.z,r.w,r.d);
}
function secondFloor(g,w,a,s){
  const mid=group(a,s.x,.04,s.start);
  const run=s.start-s.end,n=17;
  for(let i=0;i<n;i++){
    const top=(i+1)*3.22/n,z=-(i+.5)*run/n;
    box(mid,0,top-.086,z,s.width,.172,run/n+.017,oak);
    box(mid,0,top-.023,z+run/n*.47,s.width+.028,.049,.021,brass);
    if(i%2===0)box(mid,-.728,top+.417,z,.052,.866,.051,wood);
  }
  rod(mid,[-.735,1,-.02],[-.735,4.072,-run+.03],.046,wood,7);
  w.floor(s.x,.04,s.z,s.width+.092,run+.142,(x,z)=>.04+clamp((s.start-z)/run)*3.22);
  // An ordinary walk can ascend the ramp only from its foot. The room
  // floor next to the rail starts 3.22 metres higher.
  for(const side of [-1,1])w.solid(s.x+side*.777,2.211,s.z,.096,4.291,run+.01);
  for(let i=0;i<=8;i++)box(a,5.266,3.71,s.start-i*run/8,.065,.922,.062,wood);
  box(a,5.266,4.169,s.z,.089,.074,run+.086,oak);
  box(a,s.x,3.693,s.start,s.width+.11,.919,.046,wood);
  box(a,s.x,4.175,s.start,s.width+.13,.061,.084,oak);
  w.solid(s.x,3.689,s.start,s.width+.135,.865,.078);
  const loft=group(a,0,3.26,0);
  bed(loft,-4.18,-3.77);shelf(loft,2.04,-5.68,2.19);
  table(loft,3.26,.478,2.41);computer(loft,3.26,.79,.31);
  art(loft,-.121,1.734,2.361,2.17,1.439,-H,1);
  rug(loft,-3.69,.39,3.861,3.128,'#95727e');
  rug(loft,3.384,2.831,3.021,2.031,'#496766');
  fixture(w,'study','House computer',()=>g.computer());
}
function houseLights(w,cover,h,chart){
  const specs=[[-3.99,-3.119],[-3.53,3.811],[3.737,2.493],[3.64,-3.5],[0,0],[11.011,.913]];
  for(const a of chart.areas){
    if(!specs.some(([x,z,y=.04])=>chart.at(x,z,y)===a))specs.push([a.center.x,a.center.z,a.center.y]);
  }
  const lights=[];
  for(const [x,z,y=.04] of specs){
    const a=chart.at(x,z,y);if(!a)continue;
    const tone=lampStyles[a.style.light]||lampStyles.warm,base=y>1?3.124:.04;
    const bulb=group(cover,x,base,z);
    cyl(bulb,0,2.98,0,.124,.11,brass,12);
    rod(bulb,[0,2.571,0],[0,3.002,0],.017,wood);
    cyl(bulb,0,2.637,0,.282,.187,x===0?brass:pine,12,.47);
    cyl(bulb,0,2.544,0,.245,.022,tone.power?lit(tone.color):tone.color,12);
    if(tone.power){
      const s=glow(bulb,0,2.482,0,.632,tone.color);s.material.opacity=.52*tone.power;
      lights.push({x,y:base+2.44,z,tone,a});
    }
  }
  // One local light follows the nearest active fixture in this room.
  // Keep the shader count fixed as the house gains more rooms.
  const lamp=new T.PointLight(0xffda93,0,5.95,1.67);cover.add(lamp);
  w.update.push((dt,eye)=>{
    lamp.intensity=0;
    updateLightPools(w.homeStuff,w.night,Math.abs(eye.x)<28&&Math.abs(eye.z+5)<27);
    if(!cover.visible||w.g?.opt?.power||Math.abs(eye.x)>15||eye.z>6||eye.z< -18)return;
    const area=chart.near(eye.x,eye.z,eye.y>3.18?3.26:.04)||null;
    let nearest=null,d=5.83;
    for(const o of lights){
      if(o.a!==area)continue;
      const l=dist(o,eye);if(l<d){nearest=o;d=l;}
    }
    nearest=localLamp(w.homeStuff,area,eye,nearest,d);
    if(!nearest)return;
    lamp.position.copy(nearest);lamp.color.set(nearest.tone.color);
    lamp.intensity=nearest.tone.power*(w.night?8.284:4.721);
  });
}
export function houseShell(g,w,h,a){
  const plan=shellPlan(h),chart=survey(plan,h.styles);
  const wallColor=finishes.paint[h.paint][1],facade=finishes.outside[h.outside][1];
  const covers=w.covers=group(w.dynamic);
  w.homePlan=plan;w.rooms=chart;w.spawn={...homeSpawn};
  for(const b of plan.walls){
    const base=b.x>7?'#c3bca9':wallColor;
    box(a,b.x,b.y,b.z,b.w,b.h,b.d,base);
    w.solid(b.x,b.y,b.z,b.w,b.h,b.d);
    trim(a,b,base,b.y-b.h/2>3.11?3.21:0);
    if(h.styles?.length)plaster(a,b,h,chart,base);
    if(b.ex||b.ez){
      const x=b.x+b.ex*.121,z=b.z+b.ez*.121;
      box(a,x,b.y,z,b.ex?.056:b.w,b.h,b.ex?b.d:.056,facade);
      for(let y=Math.ceil((b.y-b.h/2)/.264)*.264+.08;y<b.y+b.h/2-.03;y+=.264)
        box(a,x,y,z,b.ex?.08:b.w,.027,b.ex?b.d:.082,paint(facade,.72));
    }
  }
  for(const b of plan.windows){
    windowPane(a,b.x,b.y,b.z,b.w,b.h,b.dir,b.curtains);
    w.solid(b.x,b.y,b.z,Math.abs(Math.cos(b.dir))*b.w+.01,b.h,Math.abs(Math.sin(b.dir))*b.w+.01,{noSight:true});
  }
  for(const r of plan.rooms){
    floorBoards(w,a,r,h,plan,chart);
    const top=r.y>3?6.19:3.171;
    if(!(plan.upper&&r.x===0&&r.y<3))box(covers,r.x,top,r.z,r.w+.22,.127,r.d+.23,cream);
    if(r.id&&r.id!=='garage'&&r.id!=='loft'){
      const west=r.x< -7,north=r.id==='winggarden';
      roof(covers,r.x-(west?.12:0),3.235,r.z-(north?.183:0),r.w+(west?.17:.287),r.d+(north?.112:.307),'#415a60',.154);
    }
  }
  if(plan.upper)secondFloor(g,w,a,plan.stairs);
  roof(covers,0,plan.upper?6.27:3.23,0,14.66,12.97,'#395357',.233);
  roof(covers,11.1,3.24,0,8.11,12.81,'#40535a',.189);
  houseLights(w,covers,h,chart);bake(covers);
  return plan;
}
