import { hashSeed } from './world-data.js';
import { addNativeCityNavigation } from './metro-native-navigation.js';

const LINE_NAMES = ['Nami','Akane','Kiku','Sora','Hikari'];
const LANDMARKS = ['Suspended kitefish','Clock hall','Timber parasols','Lantern arcade','Folded peaks','Orbital court'];
const metres = p => ({x:p[0]/100,y:p[2]/100,z:p[1]/100});

/** v39 reserves 0x3a/0x3b for the sized metro. An earlier standard-map seed
 * still selects a standard site, but is never passed to the old generator for
 * a new v5 run. Saved v1–v4 runs retain their own generator and namespace.
 */
export function metroSeedFor(size, seed) {
  size=Math.max(0,Math.min(3,Math.floor(Number(size)||0)));
  const text=String(seed),number=/^-?\d+$/.test(text)?Number(text):NaN;
  const numeric=Number.isSafeInteger(number),bits=numeric?number>>>0:hashSeed(text);
  const tag=bits>>>24;
  if(numeric&&(tag===0x3a||tag===0x3b)&&((bits>>>22)&3)===size)return bits|0;
  const standard=numeric&&(tag===0x2c||tag===0x3a);
  return (((standard?0x3a:0x3b)<<24)|(size<<22)|(bits&0x3fffff))|0;
}

function requireRoom(room) {
  if(!Number.isInteger(room.id)||!Array.isArray(room.slot)||room.slot.length!==2||
      ![0,1].includes(room.railAxis)||!Number.isInteger(room.railLine)||room.railLine<0||room.railLine>=LINE_NAMES.length||
      !Number.isInteger(room.stationId)||room.stationId<0||!Array.isArray(room.center)||room.center.length!==3||
      !room.center.every(Number.isFinite)||!Array.isArray(room.half)||room.half.length!==2||
      !room.half.every(v=>Number.isFinite(v)&&v>0)||!Number.isInteger(room.metroTheme)||room.metroTheme<0||room.metroTheme>=6)
    throw new Error('Terminal Zero native capture is missing its v39 station metadata.');
}

/** Service metadata is a projection of the captured source layout. It does
 * not draw another station, reroll a room, move a platform, or replace a route.
 */
export function nativeMetroPlan(data) {
  const grouped=new Map(),lines=new Map();
  for(const room of data.rooms) {
    if(room.navigationOnly)continue;
    requireRoom(room);
    let station=grouped.get(room.stationId);
    if(!station){
      station={id:room.stationId,name:room.stationName||room.name,theme:room.metroTheme,
        landmark:LANDMARKS[room.metroTheme],lines:[],halls:[],platforms:[],shops:[]};
      grouped.set(station.id,station);
    }
    if(room.slot[1]!==0){
      const center=metres(room.center);
      station.halls.push({...center,roomId:room.id,hx:room.half[0]/100,hz:room.half[1]/100,
        height:room.height/100,districtSeed:room.districtSeed,main:room.metroMain});
      if(room.metroMain||station.hallRoom===undefined){station.hallRoom=room.id;Object.assign(station,center);}
      continue;
    }
    if(room.railForm!==1)throw new Error('Terminal Zero v39 requires a captured island platform.');
    const axis=room.railAxis===1?'z':'x',acrossHalf=room.half[1-room.railAxis];
    // MotelRail::ScheduledTrack: the paired track is 10% of the room's
    // across-half from the source origin. It is not the room centre itself.
    const track=acrossHalf*.10,origin=room.center.slice();
    origin[room.railAxis===1?0:1]+=room.railAxis===1?-track:track;
    const stop={...metres(origin),stationId:station.id,name:station.name,axis,lineId:room.railLine,
      roomId:room.id,returnRoomId:room.id,halfAlong:room.half[room.railAxis]/100,
      height:room.height/100,districtSeed:room.districtSeed,ordinal:room.railOrdinal,
      sourceCenter:room.center.slice(),sourceTrackOffset:track};
    station.platforms.push(stop);station.lines.push(room.railLine);
    let line=lines.get(room.railLine);
    if(!line){line={id:room.railLine,name:LINE_NAMES[room.railLine],axis,level:room.railLevel,stops:[],bridges:[]};lines.set(line.id,line);}
    if(line.axis!==axis||line.level!==room.railLevel)throw new Error('Terminal Zero capture contains an inconsistent rail service.');
    line.stops.push(stop);
  }
  for(const line of lines.values()){
    line.stops.sort((a,b)=>a.ordinal-b.ordinal);
    if(line.stops.length<2)throw new Error('Terminal Zero capture contains an incomplete rail service.');
    for(let i=1;i<line.stops.length;i++)if(line.stops[i][line.axis]<=line.stops[i-1][line.axis])
      throw new Error('Terminal Zero native platform order does not match its track coordinates.');
  }
  for(const bridge of data.city?.bridges||[]){
    const line=lines.get(bridge.service);
    if(!line||!Number.isInteger(bridge.leg)||bridge.leg<1||bridge.leg>=line.stops.length||
      ![bridge.start,bridge.end,bridge.floor].every(Number.isFinite)||bridge.end<=bridge.start)
      throw new Error('Terminal Zero native viaduct has invalid service metadata.');
    line.bridges.push({leg:bridge.leg,start:bridge.start/100,end:bridge.end/100,y:bridge.floor/100});
  }
  const start=data.rooms[data.startingRoom];
  const station=grouped.get(start?.stationId);
  if(!station||!station.halls.length)throw new Error('Terminal Zero native starting gallery is missing.');
  return {version:39,source:'native-cpp',seed:data.nativeSeed??data.seed,target:data.rooms.length,
    stations:[...grouped.values()].sort((a,b)=>a.id-b.id),lines:[...lines.values()].sort((a,b)=>a.id-b.id),
    startingStation:station.id,startGallery:station.halls.findIndex(h=>h.roomId===data.startingRoom)};
}

export function adaptNativeMetroCapture(data) {
  if(data.venue!=='TerminalZero')return data;
  if(data.worldVersion===5&&data.metroPlan?.source==='native-cpp')return data;
  const metroPlan=nativeMetroPlan(data);
  for(const room of data.rooms)room.metroKind=room.slot[1]===0?'platform':'hall';
  return {...addNativeCityNavigation(data,metroPlan),worldVersion:5,metroPlan};
}
