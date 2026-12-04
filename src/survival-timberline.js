import crossings from './creek-crossings.json' with { type: 'json' };
import { scenerySeed } from './world-data.js';

// Sample exactly the same triangles as the captured terrain. WildGround and
// WildSnow share this regular vertex grid; only their selected indices differ.
function terrainFloor(data){
  const a=data.meshes.find(m=>m.tag==='TimberlineWildGround'||m.tag==='TimberlineWildSnow')?.positionArray;
  if(!a?.length)return null;
  const ox=a[0],oy=a[1],step=a[3]-ox;
  let columns=1;while(columns*3<a.length&&a[3*columns+1]===oy)columns++;
  if(step<=0||columns<2)return null;
  const rows=a.length/(3*columns);
  return (x,y)=>{
    const cx=(x-ox)/step,cy=(y-oy)/step,i=Math.floor(cx),j=Math.floor(cy);
    if(i<0||j<0||i>=columns-1||j>=rows-1)return NaN;
    const k=(j*columns+i)*3+2,s=cx-i,t=cy-j;
    const A=a[k],B=a[k+3],C=a[k+columns*3],D=a[k+columns*3+3];
    return s+t<1?A*(1-s-t)+B*s+C*t:D*(s+t-1)+B*(1-t)+C*(1-s);
  };
}
function creekSections(data,r,yaw){
  const a=data.meshes.find(m=>m.tag==='TimberlineWildCreek')?.positionArray;
  if(!a)return [];
  const axis=Math.abs(Math.cos(yaw*Math.PI/180))>.5?0:1,cross=axis^1,slices=new Map();
  for(let i=0;i<a.length;i+=3){
    const x=a[i],y=a[i+1];
    if(Math.abs(x-r.center[0])>r.half[0]||Math.abs(y-r.center[1])>r.half[1])continue;
    const along=a[i+axis],trans=a[i+cross],key=Math.round(along*10);
    const s=slices.get(key);
    if(!s)slices.set(key,{along,lo:trans,hi:trans,water:a[i+2]});
    else {s.lo=Math.min(s.lo,trans);s.hi=Math.max(s.hi,trans);}
  }
  return [...slices.values()].filter(s=>s.hi-s.lo>70).map(s=>{
    const mid=(s.lo+s.hi)/2;
    return {x:axis?mid:s.along,y:axis?s.along:mid,water:s.water,dx:axis?1:0,dy:axis?0:1,width:s.hi-s.lo};
  }).sort((a,b)=>Math.hypot(a.x-r.center[0],a.y-r.center[1])-Math.hypot(b.x-r.center[0],b.y-r.center[1]));
}
function crossing(data,g,r,ground,sections,pad,seed){
  const style=seed%4,group=['Camp','Sanctuaries','TrailWorks','Outcrops'][style];
  const models=crossings[group], [name,w,d,h]=models[(seed>>>6)%models.length];
  const rope=style===0,arch=style===1,ford=style===3;
  const bounds=rope?[560,230,200]:[ford?390:255,620,200];
  const scale=Math.min(1,bounds[0]/(d*100),bounds[1]/(w*100),bounds[2]/(h*100));
  const span=arch?285*scale:(rope?d:w)*49*scale;
  const width=ford?102:arch?184*scale:(rope?w:d)*93*scale;
  const sag=(arch?-49:rope?25:ford?0:43)*scale,seat=(arch?68:rope?8:ford?35:13)*scale;
  for(const {x,y,water,dx,dy} of sections){
    if(ground(x,y)>water-27||Math.hypot(x-pad[0],y-pad[1])<span+280)continue;
    const z0=ground(x-dx*span,y-dy*span),z1=ground(x+dx*span,y+dy*span);
    if(!Number.isFinite(z0+z1)||Math.abs(z0-z1)>17||Math.max(z0,z1)>water+39)continue;
    const hw=dx?span+110:width*.5+66,hd=dy?span+110:width*.5+66;
    if(data.interiors[r.id]?.obstacles.some(([[a,b],[c,d]])=>x+hw>a&&x-hw<c&&y+hd>b&&y-hd<d))continue;
    const center=Math.max(water+6,Math.max(z0,z1)+6-sag);
    const axis=Math.atan2(dy,dx)*180/Math.PI;
    g.place(r,group,name,[x,y,center-seat],bounds,rope?axis:axis-90,seed);
    const deck=u=>[x+dx*span*u,y+dy*span*u,center+sag*u*u];
    const walk=(a,b)=>{
      const xx=b[0]-a[0],yy=b[1]-a[1],zz=b[2]-a[2],dist=Math.hypot(xx,yy);
      g.box(r,ford?17:2,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2-6],
        [Math.hypot(dist,zz)+2,width,9],Math.atan2(yy,xx)*180/Math.PI,true,Math.atan2(zz,dist)*180/Math.PI);
    };
    for(let k=-5;k<5;k++)walk(deck(k/5),deck((k+1)/5));
    for(const s of [-1,1]){
      const end=deck(s),a=end[0]+s*dx*115,b=end[1]+s*dy*115;walk(end,[a,b,ground(a,b)-2]);
    }
    return;
  }
}
function timberRoom(data,g,r,ground,sign){
  const [x,y,z]=r.center,seed=scenerySeed(data.nativeSeed,r.districtSeed);
  const yaw=sign?.yaw||0,ang=yaw*Math.PI/180,dx=Math.cos(ang),dy=Math.sin(ang);
  const pad=sign?[sign.position[0]+dx*34,sign.position[1]+dy*34,sign.position[2]-200]:r.center;
  const rear=[pad[0]-dx*144,pad[1]-dy*144,pad[2]],alpine=/ALPINE/.test(sign?.text||'');
  const shelf=(s,h)=>[rear[0]-dy*s,rear[1]+dx*s,rear[2]+h];
  if(!alpine&&seed%6===0)g.place(r,'Blooms','StoneTrough',rear,[65,146,92],yaw+180,seed);
  else{
    g.box(r,2,shelf(0,64),[58,157,7],yaw,true);
    for(const s of [-1,1]){
      g.box(r,3,shelf(s*63,28),[48,9,66],yaw);
      const garden=!alpine&&seed%3===0;
      g.place(r,garden?'Blooms':'Camp',garden?'NurseryPot':s<0?'TrailCooler|ExpeditionPack':'StormLantern|EnamelCoffeePot',shelf(s*39,67.5),[55,69,96],yaw+180,seed+s);
    }
    if(alpine&&seed%4===0)g.place(r,'Camp','AlpineSkiRack|AvalancheDepthPole',shelf(133,0),[64,94,215],yaw+180,seed);
  }
  const sections=creekSections(data,r,yaw);
  if(sections.length){
    crossing(data,g,r,ground,sections,pad,seed);
    for(let k=0;k<sections.length;k+=Math.max(1,Math.floor(sections.length/6))){
      const {x,y,water,dx,dy,width}=sections[k],bx=x+dx*(width*.5+26),by=y+dy*(width*.5+26),bz=ground(bx,by);
      if(!Number.isFinite(bz))continue;
      g.place(r,'Highlands','RiverPebbles',[bx,by,bz-4],[87,83,17],yaw,seed+k);
      g.place(r,'Understory','Cattails',[bx+dx*22,by+dy*22,bz-5],[78,81,136],yaw,seed+k);
      if((k&1)&&ground(x,y)<water-8)g.place(r,'Blooms','WaterLotus',[x,y,water-3],[85,48,39],yaw,seed+k);
    }
  }
  const wooded=/aspen|grove|fern|forest|hollow/i.test(r.name),ridge=/summit|peak|lookout|tor|ridge/i.test(r.name);
  for(let k=0;k<9;k++){
    const key=scenerySeed(seed,k),theta=(key%6283)/1000;
    const tx=x+Math.cos(theta)*r.half[0]*(k<6?.7:1.02),ty=y+Math.sin(theta)*r.half[1]*(k<6?.7:1.02),tz=ground(tx,ty);
    if(!Number.isFinite(tz)||Math.hypot(tx-pad[0],ty-pad[1])<380)continue;
    if(sections.some(s=>Math.hypot(s.x-tx,s.y-ty)<360))continue;
    if(data.passages.some(e=>(e.a===r.id||e.b===r.id)&&e.path.some(p=>Math.hypot(p[0]-tx,p[1]-ty)<320)))continue;
    const p=[tx,ty,tz],face=key%360;
    if(k<2){
      const group=k===0?'Trees':wooded?'ValleyTrees':'RidgeTrees';
      const match=k===0?(alpine?'SnowSpruce|SnowBentLarch|FrostSapling':wooded?'WhiteBirch|CopperMaple|YoshinoCherry|WeepingSakura|GinkgoFan|RiverWillow|OrchardPersimmon':'AlpineFir|BlackPine|StormSnag|BareLightningTree'):wooded?'Forked|Solitary|GaleBent|OrchardPruned':'TwinLeader|SnowLoaded|Mature';
      g.place(r,group,match,p,[780,780,965],face,key);
    }else if(k<5)g.place(r,k===2?'Understory':'Blooms',k===2?(wooded?'Hydrangea|BambooGrass|BambooGrove|DwarfPine':'Sunflowers|RedSpiderLily|AlpineLupine|MeadowDaisies'):k===3?'Spray|Drift':'FootpathEdge',p,[115,115,wooded?142:87],face,key);
    else if(k===5){
      const group=ridge||alpine?'Camp':key%3?'TrailWorks':'Sanctuaries';
      const kind=group==='Camp'?'RangerWeatherGauge|AlpineSkiRack|TrailJunction|StoneFireCircle':group==='TrailWorks'?'FireCircle|TrailMarker|LeanTo|Trailhead':'WayShrine|BellFrame|StoneBasin|OfferingSteps|PilgrimGate';
      const corners=[[-100,-100],[100,100],[-100,100],[100,-100]].map(([a,b])=>ground(tx+a,ty+b));
      if(Math.max(...corners)-Math.min(...corners)<55)g.place(r,group,kind,p,[250,250,298],face,key);
    }else if(k===6&&ridge)g.place(r,'Highlands','SummitCairn',p,[80,80,110],face,key);
    else if(k===7)g.place(r,'Highlands','SlateShelf|TalusFan|LichenBoulder|GraniteErratic',p,[490,600,680],face,key);
    else if(k===8){
      const stone=alpine?'Ice':wooded?'Moss':['Basalt','Limestone','RedSand'][key%3];
      const form=['Needles','Tors','Spine','Overhang','SplitGate','SeaArch','Crater','Cascade','Cairn'][(key>>>4)%9];
      g.place(r,'Outcrops',stone+form,[tx,ty,tz-(form==='Cairn'?21:92)],[980,1060,1210],face,key,{maxScale:2.2});
    }
  }
}
export function dressTimberline(data,g){
  // Remove both the visual boundary and its separate invisible pawn curtain.
  const closures=new Set(data.trailClosures.flatMap(c=>c.meshes));
  data.meshes=data.meshes.filter((_,i)=>!closures.has(i));data.trailClosures=[];
  data.stations=data.stations.filter(s=>s.kind!==1);
  data.openEdges=data.passages.map((_,i)=>i);data.roomOpen=data.rooms.map(()=>true);
  const ground=terrainFloor(data);if(!ground)return;
  const signs=data.texts.filter(t=>/ALPINE RESCUE CACHE|NATIONAL FOREST.*TRAIL CACHE/.test(t.text));
  for(const r of data.rooms){
    const sign=signs.find(t=>Math.abs(t.position[0]-r.center[0])<=r.half[0]&&Math.abs(t.position[1]-r.center[1])<=r.half[1]);
    timberRoom(data,g,r,ground,sign);
  }
}
