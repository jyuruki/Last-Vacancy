// Deterministic, immediately visible architectural detailing for Terminal Zero.
// These are native-centimetre primitives, not optional streamed library props.
// Draw-only trims deliberately do not enter the native collision graph.
const FINISH={stone:8,tile:9,metal:17,cream:3,accent:14,light:21,glass:35,track:23};
const box=(g,r,finish,x,y,z,w,h,d,type=0)=>g.box(r,finish,x,y,z,w,h,d,false,type);
function axisBox(g,r,finish,along,cross,y,length,width,height,axis='x'){
  const horizontal=axis==='x';
  box(g,r,finish,horizontal?along:cross,y,horizontal?cross:along,horizontal?length:width,height,horizontal?width:length);
}
function surfaceTiles(g,r,spacing=3.6){
  // Fine floor seams are a built-in fallback when the asynchronous GLB catalog
  // has not loaded or the browser is offline.
  const y=r.y+.017,limitX=Math.floor((2*r.hx-.8)/spacing),limitZ=Math.floor((2*r.hz-.8)/spacing);
  const stepX=2*r.hx/(limitX+1),stepZ=2*r.hz/(limitZ+1);
  for(let i=1;i<=Math.min(limitX,35);i++){
    const x=r.x-r.hx+i*stepX;
    box(g,r,FINISH.stone,x,y,r.z,.027,.018,r.hz*2-.7);
  }
  for(let j=1;j<=Math.min(limitZ,35);j++){
    const z=r.z-r.hz+j*stepZ;
    box(g,r,FINISH.stone,r.x,y,z,r.hx*2-.7,.018,.027);
  }
}
function hall(g,r,theme){
  surfaceTiles(g,r,4.1);
  const top=r.y+r.height;
  // Perimeter columns never consume the central corridors or the doorways.
  for(const sign of [-1,1])for(let i=-2;i<=2;i++){
    const z=r.z+i*(r.hz-2.4)/2.6;
    const side=sign>0?1:0;
    if(r.openings[side].some(([lo,hi])=>z>=lo-2.2&&z<=hi+2.2))continue;
    const x=r.x+sign*(r.hx-.67);
    box(g,r,FINISH.metal,x,r.y+1.53,z,.40,3.06,.40);
    box(g,r,FINISH.cream,x,r.y+.15,z,.86,.30,.86);
    box(g,r,FINISH.light,x,top-.35,z,.88,.12,.68);
  }
  for(let i=-2;i<=2;i++){
    const x=r.x+i*(r.hx-2)/2.7;
    const z=r.z-r.hz*.74;
    box(g,r,FINISH.metal,x,top-.29,r.z,1.35,.19,r.hz*1.67);
    box(g,r,FINISH.light,x,top-.44,z,.75,.07,2.2);
  }
  // Continuous wall bands and readable wayfinding above the floor.
  for(const side of [-1,1]){
    const z=r.z+side*(r.hz-.27);
    box(g,r,theme%2?FINISH.accent:FINISH.metal,r.x,r.y+2.76,z,r.hx*1.68,.22,.08);
    box(g,r,FINISH.cream,r.x,r.y+2.35,z,r.hx*.6,.48,.09);
  }
}
function platform(g,r,p,face){
  const horizontal=p.axis==='x',axis=p.axis,along=horizontal?r.x:r.z,cross=horizontal?r.z:r.x;
  const length=p.halfAlong*2,outer=face>0?12.6:15.4;
  // Each platform has a permanent tiled floor, high-contrast edge markings,
  // benches and station identity even before source assets stream in.
  for(let i=-9;i<=9;i++){
    const u=i*(p.halfAlong-2)/10;
    axisBox(g,r,i%5===0?FINISH.cream:FINISH.stone,along+u,cross,r.y+.019, .035, Math.max(.7,r.hx*0+((outer-3.27)-.8)),.018,axis);
  }
  const edge=face*(3.27+.60),cx=horizontal?p.z+edge:p.x-edge;
  axisBox(g,r,FINISH.accent,along,cx,r.y+.046,length-.8,.38,.035,axis);
  for(let j=-7;j<=7;j++){
    const u=j*(p.halfAlong-4)/8,base=face*(outer-1.1),cc=horizontal?p.z+base:p.x-base;
    if(j%3===0){
      axisBox(g,r,FINISH.metal,along+u,cc,r.y+.28,1.65,.58,.48,axis);
      axisBox(g,r,FINISH.cream,along+u,cc,r.y+.58,1.65,.56,.12,axis);
      axisBox(g,r,FINISH.metal,along+u-.67,cc,r.y+.68,.13,.56,.18,axis);
      axisBox(g,r,FINISH.metal,along+u+.67,cc,r.y+.68,.13,.56,.18,axis);
    }
    const cc2=horizontal?p.z+face*(outer-1.35):p.x-face*(outer-1.35);
    axisBox(g,r,FINISH.light,along+u,cc2,r.y+r.height-.31,2.0,1.04,.08,axis);
  }
}
function shop(g,r,store,floor){
  surfaceTiles(g,r,3.2);
  const wallHeight=Math.min(2.3,r.height-.55);
  // Interior merchandise shelves against side and rear walls; the centre and
  // stair flights remain visually and physically free.
  for(const side of [-1,1])for(let i=-2;i<=2;i++){
    const z=r.z+i*(r.hz-2.8)/3;
    const x=r.x+side*(r.hx-.44);
    box(g,r,FINISH.metal,x,r.y+wallHeight/2,z,.52,wallHeight,1.72);
    for(let shelf=0;shelf<3;shelf++){
      box(g,r,FINISH.cream,x-side*.04,r.y+.5+shelf*.59,z,.78,.075,1.62);
      for(const dz of [-.47,0,.47]){
        box(g,r,[FINISH.accent,FINISH.glass,FINISH.stone][(i+shelf+5)%3],x-side*.11,r.y+.66+shelf*.59,z+dz,.34,.28,.30);
      }
    }
  }
  const back=r.z+(store.trade==='Department store'?1:-1)*(r.hz-.40);
  box(g,r,FINISH.metal,r.x,r.y+1.18,back,r.hx*.60,2.2,.16);
  box(g,r,FINISH.light,r.x,r.y+2.31,back,r.hx*.35,.12,.21);
  // Additional independently visible storefront trim.
  if(floor===0){
    for(const sign of [-1,1]){
      const x=r.x+sign*r.hx*.78;
      box(g,r,FINISH.glass,x,r.y+1.52,r.z-r.hz+.12,r.hx*.26,2.6,.08);
      box(g,r,FINISH.metal,x,r.y+2.90,r.z-r.hz+.12,r.hx*.30,.12,.12);
    }
  }
}
function plaza(g,r){
  surfaceTiles(g,r,5);
  for(const side of [-1,1])for(let i=-2;i<=2;i++){
    const x=r.x+i*(r.hx-4)/2.6,z=r.z+side*(r.hz-1.5);
    box(g,r,FINISH.metal,x,r.y+1.65,z,.18,3.3,.18);
    box(g,r,FINISH.light,x,r.y+3.37,z,.85,.12,.85);
    box(g,r,FINISH.cream,x,r.y+.07,z,1.1,.14,1.1);
  }
  for(const side of [-1,1]){
    const z=r.z+side*(r.hz-1.1);
    box(g,r,FINISH.accent,r.x,r.y+.03,z,r.hx*1.73,.055,.18);
  }
}
function street(g,r){
  if(r.name.endsWith('Station road')){
    const alongX=r.hx>r.hz,half=alongX?r.hx:r.hz,along=alongX?r.x:r.z,cross=alongX?r.z:r.x;
    const count=Math.min(45,Math.max(2,Math.floor(half/4.2)));
    for(let i=-count;i<=count;i++){
      if(i%2)continue;
      const u=along+i*(half-3)/(count+.5);
      axisBox(g,r,FINISH.cream,u,cross,r.y+.026,1.65,.13,.021,alongX?'x':'z');
    }
    for(const side of [-1,1]){
      const cc=cross+side*5.8;
      axisBox(g,r,FINISH.accent,along,cc,r.y+.022,half*2-.8,.11,.021,alongX?'x':'z');
    }
  } else if(r.hx<8&&r.hz<8) {
    surfaceTiles(g,r,1.7);
  }
}
export function detailMetroArchitecture(g,plan){
  for(const s of plan.stations){
    for(const h of s.halls)hall(g,g.rooms[h.roomId],s.theme);
    for(const p of s.platforms){
      platform(g,g.rooms[p.roomId],p,1);
      platform(g,g.rooms[p.returnRoomId],p,-1);
    }
    for(const store of s.shops)for(const [i,id] of store.floors.entries())shop(g,g.rooms[id],store,i);
    plaza(g,g.rooms[s.plazaRoom]);
  }
  for(const r of g.rooms){
    if(r.kind==='street')street(g,r);
    if(r.kind==='underpass'){
      surfaceTiles(g,r,1.8);
      for(const side of [-1,1]){
        const z=r.z+side*(r.hz-.2);
        box(g,r,FINISH.accent,r.x,r.y+1.1,z,r.hx*1.75,.16,.08);
      }
    }
  }
}
