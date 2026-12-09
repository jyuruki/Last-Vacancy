// PC v0.39.0 MotelMetroWayside.cpp: profile-driven rail-bore scenery.
// The browser retains the existing collision and boarding geometry; this
// layer recreates source-authored tunnel arch surfaces and fixtures as
// static, vertex-coloured, non-colliding native procedural meshes.
// Source reference: jyuruki/Last-Vacancy-PC@d46861c5.
const ARCH=[[-386,-110],[-386,177],[-339,272],[-228,341],[0,372],[228,341],[339,272],[386,177],[386,-110]];
const CONCRETE=[[101,91,80],[80,85,88]];
const IRON=[70,78,79];
const LINE_COLORS=[[30,154,141],[208,73,45],[142,81,155],[55,129,184],[209,145,45]];
const rgb=(c,shade=1)=>[...c.map(n=>Math.min(1,n/255*shade)),1];
function meshWriter(){
  const pos=[],colors=[],indices=[];
  function quad(a,b,c,d,color,shade=1){
    const offset=pos.length/3,values=rgb(color,shade);
    for(const p of [a,b,c,d]){pos.push(p[0],p[1],p[2]);colors.push(...values);}
    indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
  }
  function block(c,size,color){
    const [x,y,z]=c,[dx,dy,dz]=size.map(v=>v/2);
    const X=[dx,0,0],Y=[0,dy,0],Z=[0,0,dz];
    const p=(a,b,d)=>[x+a*dx,y+b*dy,z+d*dz];
    quad(p(-1,-1,1),p(1,-1,1),p(1,1,1),p(-1,1,1),color);
    quad(p(-1,-1,-1),p(1,-1,-1),p(1,-1,1),p(-1,-1,1),color,.8);
    quad(p(-1,1,-1),p(-1,1,1),p(1,1,1),p(1,1,-1),color,.59);
    quad(p(-1,-1,-1),p(-1,-1,1),p(-1,1,1),p(-1,1,-1),color,.72);
    quad(p(1,-1,-1),p(1,1,-1),p(1,1,1),p(1,-1,1),color,.89);
    quad(p(-1,-1,-1),p(-1,1,-1),p(1,1,-1),p(1,-1,-1),color,.44);
  }
  function finish(tag){
    return {vertexCount:pos.length/3,indexCount:indices.length,positionArray:new Float32Array(pos),
      indexArray:new Uint32Array(indices),colorArray:new Float32Array(colors),uvArray:new Float32Array(0),
      tag,material:'M_MetroWayside',texture:'',color:[255,255,255],solid:false,visible:true,room:-1};
  }
  return {quad,block,finish};
}
// Along/cross/height source coordinates are centimetres. Convert them to
// native XYZ: a vertical service line uses Across=(-1,0,0).
function nativeFrame(line,stop){
  const origin=line.axis==='x'?[0,stop.z*100]:[stop.x*100,0];
  return (along,cross,z)=>{
    if(line.axis==='x')return [along,origin[1]+cross,stop.y*100+z];
    return [origin[0]-cross,along,stop.y*100+z];
  };
}
function tunnel(w,frame,start,end,lineId){
  const length=end-start;
  if(length<=0)return;
  const color=CONCRETE[lineId%2];
  const profile=(along,k,inset=0)=>{
    const [across,z]=ARCH[k];
    return frame(along,across*(1-inset/386),z-inset*.42);
  };
  // The eight-sided haunched tunnel is the v39 PC profile, not an
  // enclosing rectangular placeholder.
  for(let k=0;k<ARCH.length-1;k++){
    w.quad(profile(start,k),profile(end,k),profile(end,k+1),profile(start,k+1),
      color,(k===0||k===7)?.48:.34);
  }
  const block=(u,v,z,a,b,c,ink)=>w.block(frame(u,v,z),[a,b,c],ink);
  const mid=(start+end)/2;
  for(const side of [-1,1]){
    block(mid,side*359,-22,length,36,24,[101,102,95]);
    for(let row=0;row<3;row++)block(mid,side*361,56+row*13,length,7,5,IRON);
  }
  const bays=Math.max(1,Math.round(length/770));
  for(let bay=0;bay<bays;bay++){
    const u=start+(bay+.5)*length/bays;
    for(let k=0;k<ARCH.length-1;k++)
      w.quad(profile(u-9,k,7),profile(u+9,k,7),profile(u+9,k+1,7),profile(u-9,k+1,7),IRON,.44);
    const side=bay%2?1:-1;
    block(u,side*351,186,115,13,15,[168,170,153]);
    block(u,side*341,186,100,5,8,[238,224,182]);
    if(bay%5===2){
      block(u+85,side*370,84,48,16,76,[80,105,95]);
      block(u+85,side*360,101,24,3,5,[229,169,81]);
    }
    if(bay%9===4){
      const v=-side*378;
      block(u,v,85,118,11,196,[92,104,98]);
      block(u,v+side*7,83,101,6,185,[60,82,81]);
      block(u,v+side*9,137,52,5,26,[131,152,134]);
      block(u+37,v+side*13,76,12,7,5,[192,191,167]);
      block(u,v+side*6,201,79,10,18,[141,208,157]);
    }
  }
}
function sourceTrack(w,frame,start,end){
  const length=end-start,mid=(start+end)/2;
  const block=(u,v,z,a,b,c,color)=>w.block(frame(u,v,z),[a,b,c],color);
  block(mid,0,-100,length+1,744,24,[78,78,72]);
  for(const side of [-1,1]){
    const across=side*172;
    for(const sign of [-1,1]){
      block(mid,across+73*sign,-54,length+1,8,35,[109,116,118]);
      block(mid,across+73*sign,-37,length+1,12,4,[180,180,172]);
    }
    // Original PC spacing is 87 cm. Rendering every sleeper throughout a
    // large network is costly on phones; use a source-aligned 3x spacing
    // with preserved rail gauge and geometry, documented as LOD.
    for(let u=start+130;u<end;u+=261)
      block(u,across,-78,21,230,18,[110,99,86]);
  }
}
function viaduct(w,frame,start,end,service){
  const length=end-start,mid=(start+end)/2,accent=LINE_COLORS[service%5];
  const block=(u,v,z,a,b,c,color)=>w.block(frame(u,v,z),[a,b,c],color);
  block(mid,0,-146,length,863,70,[164,160,153]);
  block(mid,0,-195,length,631,30,[79,99,104]);
  for(const sign of [-1,1]){
    block(mid,sign*424,-119,length,23,100,[164,160,153]);
    block(mid,sign*437,-107,length,4,12,accent);
    block(mid,sign*431,-167,length,14,8,[79,99,104]);
    block(mid,sign*412,-39,length,40,136,[164,160,153]);
    block(mid,sign*412,34,length,46,10,[79,99,104]);
    block(mid,sign*342,13,length,6,5,[237,192,83]);
    block(mid,sign*172,300,length,2,2,[79,99,104]);
    block(mid,sign*172,351,length,3,3,[79,99,104]);
  }
  const bays=Math.max(1,Math.round(length/2100));
  for(let bay=0;bay<bays;bay++){
    const u=start+(bay+.5)*length/bays;
    for(const sign of [-1,1]){
      block(u,sign*403,181,15,14,380,[79,99,104]);
      block(u,sign*403,85,27,24,12,accent);
      block(u,sign*355,326,16,116,18,[79,99,104]);
      block(u,sign*172,329,6,6,61,[79,99,104]);
    }
    block(u,0,362,18,835,17,[79,99,104]);
    block(u,0,-199,68,805,20,[164,160,153]);
  }
}
/** Render source-faithful rail bores and viaducts as procedural vertex-color
 * geometry, keeping the old static solids for collision and train physics.
 * One mesh per rail leg makes culling independent of the entire map extent.
 */
export function buildSourceMetroWayside(data,plan){
  let count=0;
  for(const line of plan.lines)for(let i=1;i<line.stops.length;i++){
    const first=line.stops[i-1],last=line.stops[i],along=line.axis;
    const a=(first[along]+first.halfAlong)*100;
    const b=(last[along]-last.halfAlong)*100;
    if(b-a<=1)continue;
    const frame=nativeFrame(line,first),w=meshWriter();
    sourceTrack(w,frame,a,b);tunnel(w,frame,a,b,line.id);
    const bridge=line.bridges.find(x=>x.leg===i);
    if(bridge){
      // The bridge uses world elevation rather than the underground track
      // datum. This is a separate native frame so the track stays aligned.
      const above=(u,v,z)=>{
        const p=frame(u,v,z);
        p[2]=(bridge.y*100)+z;
        return p;
      };
      viaduct(w,above,(bridge.start-56.5)*100,(bridge.end+56.5)*100,line.id);
    }
    const mesh=w.finish('MetroWayside/PC39/'+line.name+'/'+i);
    if(mesh.vertexCount>0){data.meshes.push(mesh);count++;}
  }
  return count;
}
