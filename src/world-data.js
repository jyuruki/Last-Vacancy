/** Source-derived venue rosters and browser layout rules. UE centimetres become metres.
 * Layout generation is versioned separately from the native game: a browser seed replays
 * this layout, not the original Unreal FRandomStream layout. */
export const WORLD_VERSION = 1;
export const SIZE_RANGES = [[8,12],[18,25],[35,50],[60,100]];
export const SIZE_NAMES = ['Compact','Standard','Large','Massive'];
export const STATIONS = ['Hoshino','Shiokawa','Midorizaka','Akebono','Futamori','Nishihara','Asahibashi','Kawatsuki','Sakuragawa','Yunomori','Higashino','Shirogane'];
export const VENUES = {
  Inbetween: { name:'The Inbetween', subtitle:'A hotel outside reality', color:0xc89452, sky:0x15121b, fog:0x19171d, wonder:'RealityFracture', boss:'The Other',
    rooms:['Reception','Guest wing','Grand ballroom','Winter garden','Looking glass gallery','Dining room','Library','Service laundry','Velvet lounge','Indoor baths','Chapel of stars','Clock gallery','Conference suite','Housekeeping','Bell lobby','Projection theatre','Supper club','Portrait corridor','Astral court'],
    rare:['Room 000','Infinite Ballroom','Observation Room','Red Corridor','False Lobby'], quest:['Guest register','Missing room record','Mirror switchboard'] },
  Vertigo: { name:'Vertigo', subtitle:'One building. No way down.', color:0x86b8c9, sky:0x142337, fog:0x1a293d, wonder:'GravityBreaker', boss:'The Fallen',
    rooms:['Sky lobby','Trading floor','Executive offices','Data centre','Mechanical plant','Staff canteen','Security control','Residential suites','Observation gallery','Parking deck','Construction floor','Clinic','Sky pool','Boardroom','Electrical distribution','Fitness club','Penthouse terrace','Wind garden','Helipad'],
    rare:['Executive Vault','Hidden Penthouse','Black Server','Missing Floor','Observation Suite'], quest:['Freefall control','Engineering pass','Rooftop telemetry'] },
  TerminalZero: { name:'Terminal Zero', subtitle:'The last service never arrived.', color:0x52b394, sky:0x071419, fog:0x122026, wonder:'Railstorm', boss:'The Conductor',
    rooms:['Island platform','Station concourse','Ticket hall','Kissa coffee shop','Transfer passage','Coin lockers','Ramen counter','Signal room','Station office','Train depot','Shopping passage','News stand','Lost property','Electrical substation','Carriage works','Bicycle entrance','Local platform','Ventilation gallery','Last train siding'],
    rare:['Platform 0','The Last Train','Forgotten Station','Underground Arcade','Central Control'], quest:['Stationmaster intercom','Timetable archive','Signal repeater'] },
  Motel: { name:'Sundown Motor Lodge', subtitle:'Leave the light on.', color:0xdf9860, sky:0x252033, fog:0x292334, wonder:'Singularity', boss:'The Butcher',
    rooms:['Reception','Guest wing','Diner','Pool terrace','Service laundry','Main breaker','Garage workshop','Ice house','Arcade','Linen store','Drive-in','Coin laundry','Grand ballroom','Observatory','Night Owl lounge','Wedding garden','Staff kitchen','Delivery yard','Guest courtyard'], rare:['The Vault','Experimental Laboratory','Sacrificial Chamber','Black Market','The Anomaly'], quest:['Abandoned radio','Maintenance record','Containment switch'] },
  Ferry: { name:'Blackwater Ferry', subtitle:'No departures until morning.', color:0x70afb2, sky:0x102535, fog:0x192e3b, wonder:'Horizon', boss:'The Collector',
    rooms:['Departure hall','Baggage room','Shore power','Boarding gate','Mail shed','Customs','Passenger deck','Engine room','Wheelhouse','Pilot chart room','Graving dock hall','Cabin corridor','Harbour office','Upper promenade','Loading bay','Lifeboat deck','Ticket hall','Crew quarters','Signal station'], rare:['The Vault','Experimental Laboratory','Sacrificial Chamber','Black Market','The Anomaly'], quest:['Harbour broadcast','Captain’s ledger','Shore transmitter'] },
  Mall: { name:'Palm Court Galleria', subtitle:'Open late. Closed forever.', color:0xe49b91, sky:0x39404b, fog:0x3b4249, wonder:'Harvester', boss:'The Puppeteer',
    rooms:['Citrus Exchange','Sunday Flower Market','The Spice Arcade','Bakers’ Steps','Lantern Night Market','Harvest Weigh House','Tea Garden Bazaar','Orchard Conservatory','Picnic Basket Alley','Caffe Corso','Brick Oven Terrace','Lemon Ice Piazza','Drive-In Diner','Boardwalk Grill','Rooftop Noodle Counter','Midnight Espresso Steps','Pie Social','Pepper Lane Cantina','Velvet Ribbon Atelier','Sole Exchange','The Listening Yard','Bandstand Walk','Piano Conservatory','Vinyl After Dark'], rare:['The Vault','Experimental Laboratory','Sacrificial Chamber','Black Market','The Anomaly'], quest:['Security announcement','Service receipt','Atrium console'] },
  Nature: { name:'Timberline Reserve', subtitle:'Something is moving between the trees.', color:0xb9bc7c, sky:0x365762, fog:0x3b5559, wonder:'PatientZero', boss:'The Abomination',
    rooms:['Cascade Falls','Cathedral Grove','Lupine Meadow','Eagle Crag','Aspen Hollow','Otter Creek','Lookout Spur','Fern Canyon','Deer Camp','Glacier Garden','Ranger Station','Marmot Moraine'], rare:['Survivor shelter','Abandoned research cabin','Old shrine','Ranger cache','The Clearing'], quest:['Rescue radio','Trail survey','Lookout repeater'] },
};
export function hashSeed(value){
  const s=String(value); let h=2166136261;
  for(let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619);
  return h>>>0;
}
export function randomFor(value){
  let t=typeof value==='number'?value>>>0:hashSeed(value);
  return ()=>{t=(t+0x6d2b79f5)>>>0; let r=Math.imul(t^t>>>15,t|1);r^=r+Math.imul(r^r>>>7,r|61);return ((r^r>>>14)>>>0)/4294967296;};
}
export function shuffle(values,rng){for(let i=values.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[values[i],values[j]]=[values[j],values[i]];}return values;}

/** Serializable layout; no renderer/DOM dependency, so connectivity can be tested headlessly. */
export function generateLayout(venue='Inbetween',size=1,seed='last-vacancy'){
  if(!VENUES[venue])venue='Inbetween';size=Math.max(0,Math.min(3,Number(size)||0));
  const random=randomFor(`${WORLD_VERSION}:${venue}:${size}:${seed}`),def=VENUES[venue];
  const [lo,hi]=SIZE_RANGES[size],target=lo+Math.floor(random()*(hi-lo+1));
  const names=shuffle(def.rooms.map((_,i)=>i),random),rooms=[],edges=[];
  const add=(x,y,z,w,d,level=0,design=-1)=>{const id=rooms.length,kind=design<0?names[id%names.length]:design;
    rooms.push({id,x,y,z,w,d,level,design:kind,name:def.rooms[kind%def.rooms.length],height:venue==='Inbetween'&&[2,10,18].includes(kind)?6.3:4.1,rare:false,decorSeed:Math.floor(random()*2**31)});return id;};
  const link=(a,b)=>{if(a!==b&&!edges.some(e=>e.a===a&&e.b===b||e.b===a&&e.a===b))edges.push({id:edges.length,a,b});};
  const grow=(count)=>{
    const cells=[[0,0]],parents=[-1],keys=new Set(['0,0']);
    // A real loop in every layout, then seeded frontier growth.
    const initial=[[1,0],[1,1],[0,1]];
    for(const c of initial.slice(0,count-1)){parents.push(cells.length-1);cells.push(c);keys.add(c.join(','));}
    let attempts=0;
    while(cells.length<count&&attempts++<10000){const p=Math.floor(random()*cells.length),dir=[[1,0],[-1,0],[0,1],[0,-1]][Math.floor(random()*4)],c=[cells[p][0]+dir[0],cells[p][1]+dir[1]];if(keys.has(c.join(',')))continue;parents.push(p);cells.push(c);keys.add(c.join(','));}
    return {cells,parents};
  };
  let start=0,groups=1;
  if(venue==='Vertigo'){
    groups=Math.max(2,Math.min(18,Math.round(target/5)));const floorRooms=[],floorWidths=[];
    for(let g=0;g<groups;g++){
      const n=Math.floor(target/groups)+(g<target%groups?1:0),ids=[],width=n<=4?2:3;
      for(let j=0;j<n;j++){
        const col=j%width,row=Math.floor(j/width),x=g%2?24+col*16.8:-col*16.8;
        const id=add(x,g*5.4,row*16.8,14.2,14.2,g,g===groups-1&&j===0?18:-1);ids.push(id);
        if(col)link(id-1,id);if(row)link(ids[j-width],id);
      }
      floorRooms.push(ids);floorWidths.push(width);
      if(g){const back=g%2&&ids.length>width&&floorRooms[g-1].length>floorWidths[g-1];link(floorRooms[g-1][back?floorWidths[g-1]:0],ids[back?width:0]);}
    }
    start=floorRooms[0][Math.floor(random()*Math.min(3,floorRooms[0].length))];
  }else if(venue==='TerminalZero'){
    groups=Math.max(2,Math.min(12,Math.round(target/7)));
    const width=Math.max(2,Math.ceil(Math.ceil(target/groups)/2)),stationRooms=[];
    const {cells,parents}=grow(groups),stepX=width*19.2+8,stepZ=2*17.8+8;
    for(let g=0;g<groups;g++){
      const n=Math.floor(target/groups)+(g<target%groups?1:0),ids=[];
      for(let j=0;j<n;j++){
        const col=j%width,row=Math.floor(j/width),id=add(cells[g][0]*stepX+col*19.2,row*.74,cells[g][1]*stepZ+row*17.8,16.5,14.2,g,j===0?(g%3===1?16:0):-1);ids.push(id);
        if(col)link(ids[j-1],id);if(row)link(ids[j-width],id);
      }stationRooms.push(ids);
    }
    const joinStations=(ga,gb)=>{let best=null,bestDistance=Infinity;for(const a of stationRooms[ga])for(const b of stationRooms[gb]){const A=rooms[a],B=rooms[b];if(Math.abs(A.x-B.x)>.01&&Math.abs(A.z-B.z)>.01)continue;const dd=Math.abs(A.x-B.x)+Math.abs(A.z-B.z);if(dd<bestDistance){bestDistance=dd;best=[a,b];}}if(best)link(...best);};
    for(let g=1;g<groups;g++)joinStations(parents[g],g);
    for(let g=0;g<groups;g++)for(let j=g+1;j<groups;j++)if(Math.abs(cells[g][0]-cells[j][0])+Math.abs(cells[g][1]-cells[j][1])===1&&(g<4&&j<4||random()<.55))joinStations(g,j);
    start=stationRooms[0][0];
  }else{
    const {cells,parents}=grow(target),cols=new Map(),rows=new Map();
    for(const [x,z] of cells){if(!cols.has(x))cols.set(x,(venue==='Nature'?23:venue==='Ferry'?19:15)+random()*5);if(!rows.has(z))rows.set(z,(venue==='Nature'?23:venue==='Ferry'?12:14)+random()*4);}
    const position=(n,sizes)=>{let pos=0;for(let i=0;i<Math.abs(n);i++){const a=n>0?i:-i,b=n>0?i+1:-i-1;pos+=(sizes.get(a)??18)/2+(sizes.get(b)??18)/2+(venue==='Nature'?5:3);}return n<0?-pos:pos;};
    for(const [x,z] of cells)add(position(x,cols),0,position(z,rows),cols.get(x),rows.get(z),0);
    for(let i=1;i<target;i++)link(parents[i],i);
    for(let i=0;i<target;i++)for(let j=i+1;j<target;j++)if(Math.abs(cells[i][0]-cells[j][0])+Math.abs(cells[i][1]-cells[j][1])===1&&(i<4&&j<4||random()<.5))link(i,j);
    start=Math.floor(random()*Math.min(target,8));
  }
  // Per-map rolls, never per-room odds that scale with map size.
  [.05,.032,.022,.035,.009].forEach((chance,i)=>{if(random()<chance){const r=rooms[Math.floor(random()*rooms.length)];if(r.id!==start&&!r.rare){r.rare=true;r.name=def.rare[i];r.design=19+i;}}});
  const order=[start],seen=new Set(order),depth=Array(rooms.length).fill(0);
  for(let i=0;i<order.length;i++)for(const e of edges){const n=e.a===order[i]?e.b:e.b===order[i]?e.a:-1;if(n>=0&&!seen.has(n)){seen.add(n);depth[n]=depth[order[i]]+1;order.push(n);}}
  for(const room of rooms){room.opened=room.id===start;room.depth=depth[room.id];room.address=venue==='Vertigo'?`L${String(room.level+1).padStart(2,'0')} / ${room.name}`:venue==='TerminalZero'?`${'RBG'[room.level%3]}${String(1+Math.floor(room.level/3)).padStart(2,'0')} ${STATIONS[room.level%12]} / ${room.name}`:venue==='Inbetween'?`${101+room.id} / ${room.name}`:room.name;}
  return {version:WORLD_VERSION,venue,size,seed,target,groups,start,order,rooms,edges};
}

export function scenerySeed(a,b) {
  let n = Math.imul((a^b) >>> 0, 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}

