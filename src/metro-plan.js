// PC 0.38 BuildMetro topology in metres. Two lines meet at each shared grid
// coordinate. Walkers change between their two different underground levels.
const ROOTS=['Kawase','Aoyagi','Asahibashi','Shirogane','Mizuhara','Shiokawa','Wakaba','Kogane','Sakuragawa','Tsukimi','Futamori','Yanagicho','Hoshino','Takezawa','Sumire','Sengoku','Kiyose','Yunomori','Hibari','Akebono','Hanazono','Kasumi','Sakuraba','Midorizaka'];
const PREFIX=['','Shin-','Higashi-','Nishi-','Kita-'];
const LINE_NAMES=['Nami','Akane','Kiku','Sora','Hikari'];
// MotelMetroArchitecture.cpp maps theme 0 to silver fish and theme 1 to the four-faced clock.
const THEMES=['Suspended kitefish','Clock hall','Timber parasols','Lantern arcade','Folded peaks','Orbital court'];
const WIDTH=[28.6,24.3,22,31,25.6,25.4], DEPTH=[19.1,24.7,22.9,17.6,19.4,26.2];
const sequence=n=>Array.from({length:n},(_,i)=>i);
export class MetroRandom {
  constructor(seed) { this.seed=seed>>>0; }
  fraction() { this.seed=(Math.imul(this.seed,196314165)+907633515)>>>0;return (this.seed>>>9)/0x800000; }
  pick(n) { return n>0?Math.min(n-1,Math.floor(Math.fround(this.fraction()*Math.fround(n)))):0; }
  integer(lo,hi) { return lo+this.pick(hi-lo+1); }
  shuffle(items) {
    for(let i=items.length-1;i>0;i--) { const j=this.pick(i+1); [items[i],items[j]]=[items[j],items[i]]; }
    return items;
  }
}
function metroSeed(data) {
  const supplied=Number(data.requestedSeed)>>>0,tag=supplied>>>24;
  if ((tag===0x3a||tag===0x3b)&&((supplied>>>22)&3)===data.size) return supplied;
  return (((data.nativeSeed>>>24)===0x2c?0x3a000000:0x3b000000)|(data.size<<22)|(data.nativeSeed&0x3fffff))>>>0;
}
export function makeMetroPlan(data) {
  const seed=metroSeed(data),size=data.size,standard=(seed>>>24)===0x3a;
  const span=[5,8,16,41][size],low=[8,18,35,60][size];
  const target=Math.max(11,low+(standard?Math.floor(span/2):(Math.imul(seed,2654435761)>>>0)%span));
  const draw=new MetroRandom(standard?0x430122+2*997+size*131:seed);
  draw.shuffle(sequence(19)); // BuildAtlas shuffles the common programs first.
  const count=target>=60?5:target>=35?4:target>=21?3:2;
  const colors=draw.shuffle(sequence(count)),firstAxis=draw.pick(2),deepAxis=draw.pick(2),crossings=[0,0];
  const lines=colors.map((id,i)=>{
    const axis=(firstAxis+i)%2;
    if (i>2) draw.pick(2);
    return {id,name:LINE_NAMES[id],axis:axis?'z':'x',cross:crossings[axis]++,level:axis===deepAxis?2:1,miles:[],stops:[]};
  });
  const stations=[],grid=new Map();
  function stop(line,mile) {
    const lot=line.axis==='x'?[mile,line.cross]:[line.cross,mile],key=lot.join(',');
    let station=grid.get(key);
    if(!station) {
      station={id:stations.length,grid:lot,lines:[],galleries:[[0,0]],halls:[],platforms:[]};
      stations.push(station);grid.set(key,station);
    }
    station.lines.push(line.id);line.miles.push(mile);
  }
  let platforms=0;
  for(const line of lines) for(let mile=-1;mile<=crossings[line.axis==='x'?1:0];mile++){stop(line,mile);platforms++;}
  const budget=Math.round(target*Math.fround(.68+Math.fround(.14*draw.fraction())));
  while(stations.length+platforms+2<=budget) {
    const line=lines[draw.pick(count)];stop(line,draw.pick(2)?Math.max(...line.miles)+1:Math.min(...line.miles)-1);platforms++;
  }
  function coordinates(axis) {
    const miles=stations.map(s=>s.grid[axis]),lo=Math.min(...miles),hi=Math.max(...miles),pos=[0];
    for(let i=lo;i<hi;i++) pos.push(pos[pos.length-1]+draw.integer(46500,79500));
    return mile=>(pos[mile-lo]-pos[-lo])/100;
  }
  const x=coordinates(0),z=coordinates(1),themes=draw.shuffle(sequence(6));
  const names=new MetroRandom(seed^0x7af3e781).shuffle(sequence(Math.max(24,stations.length+18)));
  for(const s of stations) {
    const n=names[s.id],theme=themes[s.id%6],scale=s.lines.length>1?1.14:1;
    s.name=PREFIX[Math.floor(n/24)]+ROOTS[n%24];s.theme=theme;s.landmark=THEMES[theme];
    s.x=x(s.grid[0]);s.y=0;s.z=z(s.grid[1]);
    s.half=[Math.min(33.4,WIDTH[theme]*scale+draw.integer(-165,165)/100),Math.min(33.4,DEPTH[theme]*scale+draw.integer(-165,165)/100)];
    if(lines.findIndex(l=>l.id===s.lines[0])%2)s.half.reverse();
  }
  for(let spare=target-platforms-stations.length;spare>0;spare--) {
    const s=stations[draw.pick(stations.length)],taken=new Set(s.galleries.map(p=>p.join(','))),choices=new Map();
    for(const [gx,gz] of s.galleries)for(const [dx,dz] of [[-1,0],[1,0],[0,1],[0,-1]]) {
      const next=[gx+dx,gz+dz],key=next.join(',');
      if(next[0]<=0&&next[1]>=0&&!taken.has(key))choices.set(key,next);
    }
    s.galleries.push([...choices.values()][draw.pick(choices.size)]);
  }
  for(const s of stations) {
    s.halls=s.galleries.map(([gx,gz],i)=>{
      const district=i===0?(s.lines.length>1?0:1):draw.integer(1,4);
      const height=(district===0?668+draw.integer(0,140):draw.integer(464,594))+(i===0?265:0);
      return {gx,gz,x:s.x+(gx?gx*29.48-(s.half[0]-14.7):0),z:s.z+(gz?gz*29.48+(s.half[1]-14.7):0),
        hx:gx?14.7:s.half[0],hz:gz?14.7:s.half[1],height:Math.min(10.1,height/100),districtSeed:draw.pick(0x7fffffff)};
    });
    for(const id of s.lines) {
      const line=lines.find(l=>l.id===id),vertical=line.axis==='z',acrossX=vertical?-1:0,acrossZ=vertical?0:1;
      const districtSeed=draw.pick(0x7fffffff),height=draw.integer(570,703)/100,halfAlong=56.48+draw.integer(490,870)/100;
      // Exact v39 C++ placement: Hub - Across * (4950 + Depth * 2.23).
      // The previous browser reconstruction incorrectly subtracted another 1.4 m.
      const y=-line.level*10.3,shift=49.5-y*2.23;
      const platform={stationId:s.id,name:s.name,x:s.x-acrossX*shift,y,z:s.z-acrossZ*shift,
        axis:line.axis,lineId:id,halfAlong,height,districtSeed,stairHalf:draw.integer(270,325)/100};
      line.stops.push(platform);s.platforms.push(platform);
    }
  }
  for(const line of lines) {
    line.stops.sort((a,b)=>a[line.axis]-b[line.axis]);
    line.bridges=[];
    for(let leg=1;leg<line.stops.length;leg++) {
      const a=line.stops[leg-1],b=line.stops[leg];
      const roll=new MetroRandom(seed^(61*line.id+leg+0x9e3779b9+(seed<<6)+(seed>>>2))).fraction();
      if((line.id!==0||leg!==1)&&roll>=.39)continue;
      const start=a[line.axis]+a.halfAlong+81,end=b[line.axis]-b.halfAlong-81;
      if(end>start)line.bridges.push({leg,start,end,y:line.axis==='x'?23.5:29.5});
    }
  }
  const arrival=stations[draw.pick(stations.length)];
  return {version:38,seed,target,stations,lines,startingStation:arrival.id,startGallery:draw.pick(arrival.halls.length)};
}
