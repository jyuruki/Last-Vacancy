// Shared by static save validation, the office and the active trip.
export const ammoTypes={
  pistol:{name:'Pistol',size:36,price:9},shell:{name:'Shells',size:15,price:15},rifle:{name:'Rifle',size:42,price:19},
  heavy:{name:'Heavy',size:16,price:20},cell:{name:'Flux cells',size:12,price:24}
};
export const caliber=id=>['Pistol','SMG','MachinePistol'].includes(id)?'pistol':['Scattergun','Coach'].includes(id)?'shell':['Carbine','Burst','Drum'].includes(id)?'rifle':['Magnum','Marksman'].includes(id)?'heavy':'cell';
export const partsLabels={copper:'Copper scrap',bars:'Copper bars',quartz:'Quartz',tissue:'Samples',steel:'Steel',cloth:'Cloth',core:'Cores',glass:'Glass'};

export const destinations=[
  ['Motel','Sundown Motor Lodge',4,'A ringing phone draws walkers away.'],
  ['Ferry','Blackwater Ferry Terminal',5,'Use the washdown valves to push a crowd.'],
  ['Mall','Palm Court Galleria',6,'Shutters buy a few seconds.'],
  ['Nature','Timberline Reserve',7,'Rescue lines work in both directions.'],
  ['Inbetween','The Inbetween',8,'A brass anchor can hold a shifting route.'],
  ['Vertigo','Vertigo',10,'Restore power to call the lift.'],
  ['TerminalZero','Terminal Zero',10,'A1 leads up to the streets.']
].map(([id,name,waves,hint],i)=>({id,name,waves,hint,index:i}));
export const venueInfo=Object.fromEntries(destinations.map(d=>[d.id,d]));
export const freshPlan=(venue='Motel',chaos=false,seed='')=>({venue,chaos,seed:seed||Math.floor(100000000+Math.random()*899999999).toString(),size:1,worldVersion:venue==='TerminalZero'?5:4});
export function lockReason(s,v,chaos=false){
  const map=venueInfo[v];if(!Object.hasOwn(venueInfo,v))return 'Unknown destination';
  if(chaos&&(s.lv.best.TerminalZero||0)<10)return 'Clear 10 at Terminal Zero for Chaos';
  if(!map.index)return '';
  const prev=destinations[map.index-1];
  return (s.lv.best[prev.id]||0)<prev.waves?'Clear '+prev.waves+' at '+prev.name:'';
}

export const knownPlan=p=>p&&typeof p.venue==='string'&&Object.hasOwn(venueInfo,p.venue)&&
  typeof p.seed==='string'&&/^[a-zA-Z0-9_-]{1,26}$/.test(p.seed)&&typeof p.chaos==='boolean'&&
  p.size===1&&Number.isSafeInteger(p.worldVersion)&&p.worldVersion>=1&&p.worldVersion<=5;
