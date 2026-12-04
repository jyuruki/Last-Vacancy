export const RAIL = Object.freeze({
  cars:8, pitch:14.12, carHalf:6.41, halfWidth:1.46, trackOffset:1.72,
  doorCenter:2.98, doorHalf:1.20, gap:.09, endPocket:162,
  dwell:10, turnaround:20, gangwayHalf:.75, ceiling:2.20,
});
export const LINE_COLORS = [0x1e9a8d,0xd0492d,0x8e519b,0x3781b8,0xd1912d];
export const consistHalf = (RAIL.cars-1)*RAIL.pitch/2+RAIL.carHalf;
export const carCenter = car => (car-(RAIL.cars-1)/2)*RAIL.pitch;
export const gangwayCenter = i => carCenter(i)+RAIL.pitch/2;
export const along = (line,p) => line.axis==='z'?p.z:p.x;
export const across = (line,p) => line.axis==='z'?-p.x:p.z;
function mod(n,d) {
  const r=((n%d)+d)%d;
  // Snap a representationally noisy cycle boundary to the following call.
  return d-r<1e-9?0:r;
}
function smooth(a,b,value) {
  const t=Math.max(0,Math.min(1,(value-a)/(b-a)));
  return t*t*(3-2*t);
}
export function carAt(u) {
  return Math.max(0,Math.min(RAIL.cars-1,Math.round(u/RAIL.pitch+(RAIL.cars-1)/2)));
}
export function doorDistance(u) {
  return Math.abs(Math.abs(u-carCenter(carAt(u)))-RAIL.doorCenter);
}

// Both ends have an arrival on each track. Even fleet spacing preserves
// headway around the clock boundary without storing per-train timers.
export function createLine(source,spawn) {
  const stops=source.stops;
  const calls=stops.map((_,i)=>i).concat(stops.map((_,i)=>stops.length-i-1));
  const arrivals=[];
  let cycle=0, nearest=0;
  for (let i=0;i<calls.length;i++) {
    const here=calls[i], next=calls[(i+1)%calls.length];
    arrivals.push(cycle);
    const distance=Math.abs(along(source,stops[next])-along(source,stops[here]));
    cycle+=RAIL.dwell+(here===next?RAIL.turnaround:3.4+distance/21.7);
  }
  if (spawn) for (let i=1;i<stops.length;i++) {
    if (Math.abs(along(source,stops[i])-along(source,spawn))<
        Math.abs(along(source,stops[nearest])-along(source,spawn))) nearest=i;
  }
  const fleet=Math.max(2,Math.round(cycle/60));
  return {...source,calls,arrivals,cycle,fleet,interval:cycle/fleet,offset:mod(arrivals[nearest]-24-2*source.id,cycle)};
}

export function sampleTrain(line,ordinal,clock,out={}) {
  const {calls,arrivals,stops}=line;
  const phase=mod(clock+line.offset+ordinal*line.interval,line.cycle);
  let call=arrivals.length-1;
  while (call && phase+1e-9<arrivals[call]) call--;
  const here=calls[call], next=calls[(call+1)%calls.length];
  const start=stops[here], end=stops[next], age=phase-arrivals[call];
  const face=call<stops.length?1:-1, turning=here===next, docked=age<RAIL.dwell;
  const leg=(arrivals[call+1]??line.cycle)-arrivals[call]-RAIL.dwell;
  const t=Math.max(0,(age-RAIL.dwell)/leg), progress=smooth(0,1,t);
  let u=along(line,start), v=across(line,start), level=start.y;
  if (turning) {
    u+=face*RAIL.endPocket*smooth(0,1,1-Math.abs(2*t-1));
    v+=face*RAIL.trackOffset*(1-2*smooth(.36,.64,t));
  } else {
    u+=(along(line,end)-u)*progress;
    v+=(across(line,end)-v)*progress+face*RAIL.trackOffset;
    level+=(end.y-level)*progress;
  }
  for (const b of line.bridges||[]) if (u>=b.start&&u<=b.end) level=b.y;
  out.x=line.axis==='z'?-v:u; out.z=line.axis==='z'?u:v;
  out.y=level; out.here=here; out.next=next; out.face=face; out.age=age;
  out.turning=turning; out.docked=docked;
  out.open=docked?smooth(.18,1.17,age)*(1-smooth(8.4,9.55,age)):0;
  return out;
}

export function scheduledArrival(line,stop,face,clock) {
  const call=face>0?stop:line.calls.length-1-stop;
  const age=mod(clock+line.offset-line.arrivals[call],line.interval);
  return age<RAIL.dwell?0:Math.ceil(line.interval-age-1e-9);
}
