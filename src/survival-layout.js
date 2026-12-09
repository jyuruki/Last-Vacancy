// v39 scenery is selected once per capture. Positions, bounds and facing use
// the native centimetre/Z-up convention used by the map worker and physics.
import { scenerySeed } from './world-data.js';
import { dressInteriors } from './survival-interiors.js';
import { dressTimberline } from './survival-timberline.js';
import { dressMetro } from './survival-metro.js';

export function stage(data) {
  const lots=data.scenery=[];
  return {
    place(r,group,match,position,size,yaw=0,key=r.districtSeed,extra={}) {
      const index=lots.length;
      lots.push({room:r.id,group,match,position,size,yaw,key:key>>>0,...extra});
      // Terminal Zero must not appear unfurnished while the model library is
      // downloading (or if a model is unavailable on iOS/WebXR). The renderer
      // removes this proxy only after the corresponding original GLB is ready.
      if(data.venue==='TerminalZero'&&size.every(v=>Number.isFinite(v)&&v>0)){
        const [depth,width,height]=size;
        const finish=group==='Transit'?14:group==='Street'?17:group==='Food'?10:group==='Market'?3:8;
        data.shapes.push([0,finish,position[0],position[1],position[2]+height*.38,
          Math.max(14,width*.72),Math.max(14,depth*.72),Math.max(14,height*.76),
          0,yaw,0,false,r.id,true,'',index]);
      }
    },
    box(r,finish,p,size,yaw=0,solid=false,pitch=0) {
      data.shapes.push([0,finish,...p,...size,pitch,yaw,0,solid,r.id,true,'']);
    },
    label(r,text,p,yaw,height=9) {
      data.texts.push({room:r.id,text,position:p,yaw,rotation:[0,yaw,0],height,color:[239,215,167]});
    }
  };
}
const at=(r,x,y,z)=>[r.center[0]+x,r.center[1]+y,r.center[2]+z];
// The retained generator has already reserved fixtures and placed machines.
// Keep all replayed walking lanes and check new footprints against usable pads.
function clear(data,r,p,w,d){
  const [x,y]=p,loX=x-w/2-40,hiX=x+w/2+40,loY=y-d/2-40,hiY=y+d/2+40;
  const inside=(a,b)=>a>loX&&a<hiX&&b>loY&&b<hiY;
  if(data.interiors[r.id]?.obstacles?.some(([[a,b],[c,e]])=>c>=loX&&a<=hiX&&e>=loY&&b<=hiY))return false;
  if(data.stations.some(s=>s.room===r.id&&[s.approach,s.use,s.position].some(q=>q&&inside(q[0],q[1]))))return false;
  if(data.entrances.some(e=>e.room===r.id&&[e.exit,e.threshold].some(q=>q&&inside(q[0],q[1]))))return false;
  if(data.passages.some(e=>(e.a===r.id||e.b===r.id)&&e.path.some(q=>inside(q[0],q[1]))))return false;
  return !inside(...r.center);
}
const programs={
  play:[['SunshineSlide|PastelBallPool|CloudSoftPlayTunnel',-125,0,240,220,90],['MoonBugRide|CarouselPony|MiniLocalRide|LoopBeadTable',125,0,205,208,0]],
  music:[['VelvetDrumKit',0,51,182,121,0],['CroonerMicrophone',42,-68,49,48,0],['TouringSpeakerStack',-188,45,94,90,0],['ListeningStation|MoonriseJukebox',174,24,99,112,0]],
  cinema:[['MidnightPictureMarquee',-174,56,147,79,0],['ProjectionBoothReels',-171,-60,116,55,0],['BalconyCinemaSeats',12,25,198,75,0],['MarqueePopcornCart',186,-13,120,92,0]]
};
function mall(data,r,g) {
  const seed=scenerySeed(r.districtSeed,r.id+7919);
  if(r.role<=0||seed%3)return;
  const program=r.zone===2?'cinema':(seed>>>4)%2?'music':'play';
  for(const side of [-1,1])for(const u of [.2,-.2,0,.56,-.56]) {
    const p=at(r,u*r.half[0],side*.52*r.half[1],0);
    if(!clear(data,r,p,526,240))continue;
    const inside=data.interiors[r.id], yaw=side>0?-90:90;
    inside?.obstacles.push([[p[0]-263,p[1]-120],[p[0]+263,p[1]+120]]);
    g.box(r,{music:3,play:10,cinema:16}[program],[p[0],p[1],p[2]+1.5],[522,236,3]);
    for(const [match,x,y,w,d,turn] of programs[program]){
      const foot=[p[0]+side*x,p[1]+side*y,p[2]+3];
      g.place(r,'Leisure',match,foot,[d,w,230],yaw+turn,scenerySeed(seed,Math.round(x)));
      g.box(r,program==='cinema'?16:3,[foot[0],foot[1],foot[2]+9],[w*.76,d*.70,18],0,true);
    }
    return;
  }
}
function inbetween(data,r,g) {
  for(const edge of data.passages) {
    const first=edge.a===r.id;
    if(!first&&edge.b!==r.id)continue;
    const dest=data.rooms[first?edge.b:edge.a],pt=edge.path[first?0:edge.path.length-1];
    const delta=[pt[0]-r.center[0],pt[1]-r.center[1]],side=Math.abs(delta[0])/r.half[0]>Math.abs(delta[1])/r.half[1]?0:1;
    const dir=delta[side]<0?1:-1,yaw=side?(dir>0?90:-90):(dir>0?0:180);
    const key=scenerySeed(data.nativeSeed,dest.districtSeed);
    const p=[pt[0],pt[1],pt[2]+273];p[side]+=dir*103;
    g.box(r,3,p,[174,178,12],yaw);g.box(r,4,[p[0],p[1],p[2]+6],[174,178,2],yaw);
    g.place(r,key%2?'Oddities':'Dreamscapes','',[p[0],p[1],p[2]+7],[164,170,Math.min(209,r.height-284)],yaw,key,{maxScale:2.5,selectionSize:[164,170,209]});
  }
  const museum=scenerySeed(r.districtSeed,0x4c4f5354),lost=museum%3===0;
  for(let k=0;k<2;k++) {
    const sx=k?-1:1,p=at(r,sx*r.half[0]*.64,((museum&4)?1:-1)*r.half[1]*.62,0);
    if(!clear(data,r,p,134,134))continue;
    g.box(r,3,[p[0],p[1],p[2]+28],[134,134,56],0,true);
    g.box(r,4,[p[0],p[1],p[2]+57.5],[138,138,3]);const yaw=Math.atan2(r.center[1]-p[1],r.center[0]-p[0])*180/Math.PI;
    g.place(r,lost?'Lost Property':k?'Oddities':'Dreamscapes','',[p[0],p[1],p[2]+59],[150,150,Math.min(156,r.height*.23)],yaw,scenerySeed(museum,k),{collectionKey:museum,maxScale:lost?1000:1.1});
    if(lost){
      const plaque=[p[0]+Math.cos(yaw*Math.PI/180)*70,p[1]+Math.sin(yaw*Math.PI/180)*70,p[2]+39];
      g.label(r,'LOST PROPERTY',plaque,yaw,7);
      data.scenery[data.scenery.length-1].labelPlaque={position:[plaque[0],plaque[1],plaque[2]-10],yaw};
    }
  }
}
function vertigo(data,r,g) {
  const seed=r.districtSeed>>>0,roof=r.district===18;
  const groups=roof?['HelipadWindsock','WeatherDish|RoofChillerTwinFans|DuctGooseneck','RoofObstructionBeacon|RooftopCistern']:
    ['DuplexFloorCopier|ArchitectPlanBin|MailSortingCart|BreakroomWaterCooler','BoardroomConferenceTable','AnalystCornerStation'];
  for(const side of [-1,1]) {
    const p=at(r,side*r.half[0]*.60,(seed&1?1:-1)*r.half[1]*.60,0);
    if(!clear(data,r,p,216,132))continue;
    g.place(r,'Offices',groups[seed%3],p,[132,216,roof?260:165],-90,seed);
    g.box(r,23,[p[0],p[1],p[2]+35],[160,92,70],0,true);break;
  }
  if(roof||r.zone%4!==1||/corridor|lobby/i.test(r.name))return;
  for(const [nx,ny] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=r.center[0]+nx*(r.half[0]+74),y=r.center[1]+ny*(r.half[1]+74);
    if(data.rooms.some(q=>q!==r&&q.zone===r.zone&&Math.abs(q.center[0]-x)<q.half[0]+80&&Math.abs(q.center[1]-y)<q.half[1]+80))continue;
    const yaw=Math.atan2(-ny,-nx)*180/Math.PI,z=r.center[2]+57;
    g.place(r,'Offices','WindowWashCradle',[x,y,z],[94,282,349],yaw);
    for(const s of [-1,1])g.box(r,23,[x+s*ny*126,y+s*nx*126,z+412],[2,2,155]);
    break;
  }
}
function ferry(data,g){
  const r=data.rooms.find(q=>/Boarding Concourse/i.test(q.name));
  if(!r)return;
  const facilities=['SignalTower','LiftingDavit','NetRack','TicketHut','Beacon|TideGauge'];
  const equipment=['TwinMooringBitts|SignalFlagLocker','LobsterPot','CoiledDockLine|TwinMooringBitts','FishMarketIceBox|BoardingClock','PierRescueStation|PierBinoculars'];
  const shipX=2500; // Native ferry lies east of the boarding concourse.
  g.box(r,23,at(r,4680,0,-169),[520,9220,56]);
  for(let i=0;i<5;i++){
    const y=(i-2)*2010,key=scenerySeed(data.nativeSeed,i);
    const add=(group,match,x,along,z,size,yaw=180)=>g.place(r,group,match,at(r,x,y+along,z),size,yaw,key);
    add('Waterfront',facilities[i],4730,0,-141,[344,495,870]);
    add('Harbor',equipment[i],4480,194,-141,[90,132,190]);
    add('Watercraft','',4120,0,-355,[510,1390,1130],i%2?0:180);
    add('Waterfront','MooringPost',4454,-295,-141,[85,105,126]);add('Waterfront','FenderWall',4412,0,-328,[25,260,176]);
    for(const side of [-1,1])add('Harbor','TireFender',4405,side*201,-298,[34,89,152]);
    if(i===4)continue;
    add('Waterfront','Pontoon',4310,992,-348,[232,314,178]);
    if(i===2)add('Waterfront','BeachShower',4770,992,-141,[255,316,330]);
    for(const s of [-1,1])add('Harbor','BreakwaterTetrapod',5060,s*241,-382,[222,222,185],key%360);
  }
  for(const s of [-1,1])g.place(r,'Harbor','MarineVent',at(r,shipX+s*344,1625,194),[74,74,140],s<0?180:0);
  const wheel=data.rooms.find(q=>q.name==='Wheelhouse');
  if(wheel){
    const p=at(wheel,232,-316,0);
    // The base capture builds the old telegraph in five shapes at this point.
    data.shapes=data.shapes.filter(s=>!(s[12]===wheel.id&&Math.abs(s[2]-p[0])<22&&Math.abs(s[3]-p[1])<25&&s[4]-p[2]<145&&s[4]-p[2]>0));
    g.place(wheel,'Harbor','WheelhouseTelegraph',p,[60,62,152],90);g.box(wheel,4,[p[0],p[1],p[2]+48],[35,35,96],0,true);
  }
}
export function addSurvivalScenery(data){
  if(data.worldVersion===4)return data;
  data.worldVersion=4;
  const g=stage(data),parts=new Map();
  for(const s of data.shapes){if(!parts.has(s[12]))parts.set(s[12],[]);parts.get(s[12]).push(s);}
  if(data.venue==='TerminalZero')dressMetro(data,g);
  else if(data.venue==='Nature')dressTimberline(data,g);
  else {
    if(data.venue==='Ferry')ferry(data,g);
    for(const r of data.rooms){
      if(data.venue==='Mall')mall(data,r,g);
      if(data.venue==='Inbetween')inbetween(data,r,g);
      if(data.venue==='Vertigo')vertigo(data,r,g);
      dressInteriors(data,r,g,parts.get(r.id)||[]);
    }
  }
  data.signature='v39-'+data.signature;
  data.nativeVersion='PC 0.39.0 scenery / '+data.nativeVersion;
  return data;
}
