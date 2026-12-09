// Source-guided reconstruction of the PC v0.39.0 MetroArchitecture pass.
// Reference: MotelNight/Source/MotelNight/MotelMetroArchitecture.cpp
// All added objects are non-colliding draw geometry; authoritative navigation,
// stairwells and door openings remain governed by the generated room plan.
const FINISH={coal:0,darkWood:1,walnut:2,oak:3,brass:4,tileAlt:6,cream:8,white:9,rust:14,petrol:12,steel:23,blueGlass:18,moon:19,neon:20,bulb:21};
const FRAMES=[FINISH.petrol,FINISH.rust,FINISH.walnut,16,FINISH.oak,FINISH.brass];
const PANELS=[FINISH.blueGlass,FINISH.tileAlt,FINISH.cream,FINISH.darkWood,FINISH.white,FINISH.petrol];
const PI=Math.PI;
const v=(x=0,y=0,z=0)=>({x,y,z});
const add=(a,b)=>v(a.x+b.x,a.y+b.y,a.z+b.z);
const sub=(a,b)=>v(a.x-b.x,a.y-b.y,a.z-b.z);
const mul=(a,t)=>v(a.x*t,a.y*t,a.z*t);
const len=a=>Math.hypot(a.x,a.y,a.z);
const normalize=a=>mul(a,1/(len(a)||1));
const cross=(a,b)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
const rotY=(a,rad)=>v(a.x*Math.cos(rad)+a.z*Math.sin(rad),a.y,-a.x*Math.sin(rad)+a.z*Math.cos(rad));
function frame(g,r,finish,p,w,h,d,type=0,pitch=0,yaw=0,roll=0){
  g.box(r,finish,p.x,p.y,p.z,w,h,d,false,type,pitch,yaw,roll);
}
function beam(g,r,finish,a,b,width,height){
  const diff=sub(b,a),span=Math.hypot(diff.x,diff.z),length=len(diff);
  const yaw=Math.atan2(diff.z,diff.x)*180/PI;
  const pitch=Math.atan2(diff.y,span)*180/PI;
  frame(g,r,finish,mul(add(a,b),.5),length+.01,height,width,0,pitch,yaw);
}
function pipe(g,r,finish,a,b,diameter){
  if(len(sub(a,b))<1e-5)return;
  beam(g,r,finish,a,b,diameter,diameter);
}
function sphere(g,r,finish,p,width,height,depth){frame(g,r,finish,p,width,height,depth,2);}
function disc(g,r,finish,p,diameter,thickness,rotation=0){
  frame(g,r,finish,p,diameter,thickness,diameter,1,0,rotation);
}
function ring(g,r,finish,center,x,y,radius,diameter){
  const at=t=>add(center,mul(add(mul(x,Math.cos(t)),mul(y,Math.sin(t))),radius));
  for(let i=0;i<32;i++)pipe(g,r,finish,at(i*PI/16),at((i+1)*PI/16),diameter);
}
function lamp(g,r,p,color=[255,237,207],reach=14.3){
  g.lamp(r,p.x,p.y,p.z,color,reach);
}
function platformCanopy(g,r,s,p,face){
  const theme=s.theme%6,along=p.axis==='x'?v(1,0,0):v(0,0,1),across=p.axis==='x'?v(0,0,1):v(-1,0,0);
  const side=mul(across,face),u=p.halfAlong,span=(face>0?12.6:15.4)-3.27;
  const edge=face*3.27,axis=mul(across,edge+face*span*.5),frameFinish=FRAMES[theme];
  const glow=[0,4,5].includes(theme)?FINISH.moon:FINISH.bulb;
  const bays=Math.ceil(2*u/9.90);
  const at=(p0,t)=>add(v(r.x,r.y,r.z),add(p0,v(0,t,0)));
  for(let bay=0;bay<bays;bay++){
    const c=at(add(axis,mul(along,((2*bay+1)*u/bays-u))),r.height-.18);
    const drop=theme===0?.55+.35*Math.sin(bay*.93):theme===4?1.12:.65;
    for(const sign of [-1,1]){
      const rim=add(c,mul(side,sign*span*.45));
      const mid=add(c,v(0,theme===2?-drop:0,0));
      const end=add(rim,v(0,theme===2?0:-drop,0));
      pipe(g,r,frameFinish,mid,end,.22);
      pipe(g,r,glow,add(mid,v(0,-.13,0)),add(end,v(0,-.13,0)),.05);
      if(theme===1){
        pipe(g,r,frameFinish,add(mid,v(0,-drop,0)),rim,.11);
        pipe(g,r,frameFinish,add(mid,v(0,-drop,0)),end,.10);
      }
      if(theme===2||theme===4)pipe(g,r,frameFinish,mid,add(rim,v(0,.16,0)),.12);
    }
    if(theme===3||theme===5){
      pipe(g,r,frameFinish,c,add(c,v(0,-.87,0)),.04);
      sphere(g,r,theme===3&&bay%2?FINISH.neon:glow,add(c,v(0,-1.03,0)),.52,theme===3?.72:.52,.52);
      disc(g,r,frameFinish,add(c,v(0,-.74,0)),.34,.10);
    }
  }
}
function hallRoof(g,r,s){
  const theme=s.theme%6,frameFinish=FRAMES[theme],glow=[0,4,5].includes(theme)?FINISH.moon:FINISH.bulb;
  const longX=r.hx>=r.hz;
  const along=longX?v(1,0,0):v(0,0,1);
  const across=longX?v(0,0,1):v(-1,0,0);
  const u=Math.max(r.hx,r.hz),w=Math.min(r.hx,r.hz),h=r.height;
  const at=(x,z,y)=>add(v(r.x,r.y,r.z),add(add(mul(along,x),mul(across,z)),v(0,y,0)));
  const panels=theme===4?8:16;
  function roof(k){
    const t=2*k/panels-1;
    const dip=[()=>1.68*t*t,()=>1.58*Math.abs(t),()=>k%2?.56:0,()=>.75*Math.abs(t),()=> (k%2?1.15:0)+.62*Math.abs(t),()=>1.65*(1-Math.sqrt(Math.max(0,1-t*t)))][theme]();
    return at(0,w*t,h-.16-dip);
  }
  const ribs=Math.ceil(u/2.85);
  for(let k=0;k<panels;k++){
    const a=roof(k),b=roof(k+1);
    beam(g,r,PANELS[theme],a,b,2*u+.03,.15);
    for(let j=0;j<ribs;j++){
      const offset=add(mul(along,(2*j+1)*u/ribs-u),v(0,-.21,0));
      const p=add(a,offset),q=add(b,offset);
      beam(g,r,frameFinish,p,q,.28,.32);
      if(theme===1){
        beam(g,r,frameFinish,add(p,v(0,-.83,0)),add(q,v(0,-.83,0)),.17,.13);
        pipe(g,r,frameFinish,add(p,v(0,k%2?-.83:0,0)),add(q,v(0,k%2?0:-.83,0)),.11);
      }
    }
    if(k%2===0||theme===2){
      const center=add(mul(add(a,b),.5),v(0,-.10,0));
      beam(g,r,theme===2?FINISH.oak:glow,add(center,mul(along,-u)),add(center,mul(along,u)),theme===2?.25:.12,.06);
    }
  }
  for(const sign of [-1,1]){
    const signPos=at(sign*u*.78,0,3.81);
    frame(g,r,frameFinish,signPos,.14,.65,3.97);
    frame(g,r,FINISH.brass,add(signPos,v(0,-.32,0)),.17,.04,3.98);
    const name=s.name.toUpperCase();
    for(const hand of [-1,1]){
      const textPos=add(signPos,mul(along,hand*.08));
      g.label(r,name,textPos.x,textPos.y,textPos.z,Math.atan2(along.x,along.z)*180/PI+(hand<0?180:0),.31,[255,246,220]);
      const tie=add(signPos,mul(across,hand*1.67));
      pipe(g,r,FINISH.steel,tie,v(tie.x,r.y+h,tie.z),.03);
    }
  }
  for(const axis of [0,1]){
    const run=axis?across:along,side=axis?along:across,half=axis?w:u,span=axis?u:w;
    const bays=Math.ceil(2*half/9.25),step=2*half/bays;
    for(let j=0;j<bays;j++){
      const p=mul(run,(j+.5)*step-half);
      if(!axis||Math.abs((j+.5)*step-half)>4.8)lamp(g,r,add(at(0,0,3.8),p));
      for(const hand of [-1,1]){
        const l=add(at(0,0,3.42),add(p,mul(side,(span-1.44)*hand)));
        beam(g,r,frameFinish,add(l,mul(run,-step*.32)),add(l,mul(run,step*.32)),.29,.10);
        beam(g,r,glow,add(l,mul(run,-step*.305)),add(l,mul(run,step*.305)),.17,.04);
        for(const sign of [-1,1]){
          const tie=add(l,mul(run,sign*step*.25));
          pipe(g,r,FINISH.steel,tie,v(tie.x,r.y+h,tie.z),.03);
        }
        lamp(g,r,add(l,v(0,-.47,0)),[234,237,227],13.2);
      }
    }
  }
  const crown=at(0,0,5.32);
  lamp(g,r,add(crown,v(0,-1.15,0)),[255,231,190],15.4);
  lamp(g,r,add(crown,v(0,.70,0)),[240,231,216],15.3);
  if(theme===0){
    for(let k=-8;k<=8;k++){
      const t=k*.29,fish=at(k*1.05,1.42*Math.sin(t),5.05+.84*Math.cos(t)+.24*(k&1));
      const dir=normalize(add(add(along,mul(across,.4*Math.cos(t))),v(0,-.23*Math.sin(t),0)));
      sphere(g,r,k%3?FINISH.white:FINISH.moon,fish,1.19,.41,.29);
      for(const hand of [-1,1])beam(g,r,FINISH.blueGlass,add(fish,mul(dir,-.45)),add(add(fish,mul(dir,-.81)),v(0,hand*.21,0)),.09,.15);
      pipe(g,r,FINISH.steel,fish,v(fish.x,r.y+h,fish.z),.016);
    }
  }else if(theme===1){
    frame(g,r,FINISH.coal,crown,2.11,2.17,2.11);
    for(const sign of [-1,1])frame(g,r,FINISH.brass,add(crown,v(0,sign*1.11,0)),2.34,.09,2.34);
    pipe(g,r,frameFinish,add(crown,v(0,1.1,0)),at(0,0,h),.24);
    for(const normal of [along,across,mul(along,-1),mul(across,-1)]){
      const dial=add(crown,mul(normal,1.08));
      sphere(g,r,FINISH.bulb,dial,1.92,1.92,.05);
      const tangent=cross(v(0,1,0),normal);
      for(let k=0;k<12;k++){
        const d=add(mul(v(0,1,0),Math.cos(k*PI/6)),mul(tangent,Math.sin(k*PI/6)));
        pipe(g,r,FINISH.coal,add(add(dial,mul(normal,.04)),mul(d,.73)),add(add(dial,mul(normal,.04)),mul(d,.89)),.07);
      }
    }
  }else if(theme===2){
    for(let j=-1;j<=1;j++){
      const c=at(j*5.85,j?.68:-.68,j?4.64:5.49);
      pipe(g,r,FINISH.walnut,c,v(c.x,r.y+h,c.z),.10);
      for(let k=0;k<3;k++)ring(g,r,k===1?FINISH.bulb:FINISH.oak,add(c,v(0,-k*.35,0)),along,across,.72+k*.87,k===1?.23:.10);
      for(let k=0;k<16;k++)pipe(g,r,FINISH.walnut,c,add(add(c,mul(rotY(along,k*PI/8),2.46)),v(0,-.7,0)),.07);
    }
  }else if(theme===3){
    for(let j=-6;j<=6;j++){
      const x=j*u*.135;let prev=null;
      for(let k=-3;k<=3;k++){
        const p=at(x,k*.75,5.06+k*k*.09+.21*(j&1));
        if(prev)pipe(g,r,FINISH.coal,prev,p,.03);
        if(Math.abs(k)===3)pipe(g,r,FINISH.steel,p,v(p.x,r.y+h,p.z),.04);
        sphere(g,r,(j+k)%3?FINISH.rust:FINISH.bulb,add(p,v(0,-.39,0)),.49,.67,.49);
        for(const sign of [-1,1])disc(g,r,FINISH.coal,add(p,v(0,-(.39+sign*.31),0)),.30,.08);
        prev=p;
      }
    }
  }else if(theme===4){
    for(let j=-4;j<=4;j++){
      const peak=at(j*2.08,.91*Math.sin(j*1.34),5.76+.39*Math.cos(j));
      pipe(g,r,FINISH.steel,peak,v(peak.x,r.y+h,peak.z),.04);
      for(const sign of [-1,1]){
        const eave=at(j*2.08,sign*2.97,4.09+(j&1)*.45);
        beam(g,r,sign>0?FINISH.cream:FINISH.white,peak,eave,1.54,.18);
        beam(g,r,FINISH.moon,add(peak,mul(along,-.78)),add(eave,mul(along,-.78)),.06,.09);
        beam(g,r,FINISH.oak,add(peak,mul(along,.78)),add(eave,mul(along,.78)),.07,.14);
      }
    }
  }else{
    pipe(g,r,FINISH.brass,crown,at(0,0,h),.09);
    sphere(g,r,FINISH.moon,crown,1.24,1.24,1.24);
    for(let k=0;k<4;k++){
      const x=rotY(along,k*PI/4),axis=rotY(across,(k*19-27)*PI/180);
      const radius=1.37+k*.36;
      ring(g,r,FINISH.brass,crown,x,axis,radius,.09);
      sphere(g,r,k%2?FINISH.bulb:FINISH.rust,add(crown,mul(x,radius)),.32,.32,.32);
    }
  }
}
export function buildSourceMetroArchitecture(g,plan){
  for(const station of plan.stations){
    for(const hall of station.halls)hallRoof(g,g.rooms[hall.roomId],station);
    for(const p of station.platforms){
      platformCanopy(g,g.rooms[p.roomId],station,p,1);
      platformCanopy(g,g.rooms[p.returnRoomId],station,p,-1);
    }
  }
}
