export const rods={
  cane:{name:'Harbour cane',cost:0,length:1.874,range:21,wind:2.75,drag:.814,spring:.708,strength:1,sweep:1,color:'#d69953',note:'Soft through the tip. Forgiving around the pilings.'},
  tide:{name:'Tideline spinner',cost:85,length:2.111,range:26,wind:3.465,drag:.772,spring:.764,strength:1.12,sweep:1.417,color:'#579e95',note:'A quick reel for darts, jumps and sudden slack.'},
  surf:{name:'Gull Light surf',cost:135,length:2.492,range:34,wind:3.061,drag:.793,spring:.673,strength:1.16,sweep:1.172,color:'#efb555',note:'Reaches the outer shoals from shore. Lifts a deep fish.'},
  channel:{name:'Bellwater boat rod',cost:184,length:1.774,range:20,wind:3.116,drag:.758,spring:.695,strength:1.395,sweep:1.238,color:'#ab5a6c',note:'A short lever with heavy drag for offshore runs.'}
};
export const waters=[
  {name:'Sheltered docks',hint:'Try the dark water close to the timber pilings.',color:'#65c2a9'},
  {name:'Rocky shallows',hint:'Find kelp, pale foam and black rocks south of the landing.',color:'#d4aa69'},
  {name:'Open water',hint:'Aim beyond the green marker or follow diving gulls in the launch.',color:'#74abdf'}
];
export const presentations=['Let it rest','Slow retrieve','Twitch and pause','Lift from deep'];
// The first four columns determine the economy and presentation. Remaining
// data drives a shared in-water model, a journal illustration and tank motion.
export const shoal=[
  ['silver','Bay silverside',10,21,6,'dart','Bright shoals flicker under the dock. Give them a moment to settle.','#92d8c6','#f6edba','#3e8a90',.181,'stripe',.217],
  ['perch','White perch',16,32,9,'turn','Wind a little line along the outer pilings. Follow the striped flank.','#9eb7b3','#fff3c7','#54706f',.329,'bars',.167],
  ['scup','Rose scup',20,35,11,'dart','A short, sharp twitch tempts the pink fins near the steps.','#cf8e74','#ffe4ae','#995c62',.418,'fleck',.194],
  ['flat','Winter flounder',22,45,14,'deep','Let the lure settle to the sand for a few seconds, then lift once.','#ae8a55','#e6c492','#6f5b36',.397,'spot',.061],
  ['cunner','Kelp cunner',14,26,9,'dive','Leave the line still beside kelp. Watch for a quick dive.','#8fab66','#ffd28b','#517559',.333,'bars',.095],
  ['black','Black sea bass',23,47,15,'deep','Wind slowly past rock ledges. Keep the tip up when the fish digs in.','#668595','#b2ded9','#354865',.362,'fleck',.189],
  ['tog','Tautog',25,56,18,'turn','Tap twice along the reef. A broad, dark tail turns hard in the weeds.','#73847d','#d4c5a3','#384548',.338,'spot',.067],
  ['striper','Striped bass',35,79,23,'run','Sink the lure at the outside edge of the kelp, then twitch it free.','#a0b2a7','#f4deb0','#35556a',.272,'lines',.183],
  ['mackerel','Atlantic mackerel',24,44,13,'dart','Rest just outside the green buoy. Look for ripples in a tight circle.','#3d9cad','#d4efdf','#214e6b',.219,'wave',.213],
  ['blue','Bluefish',36,73,21,'jump','A steady retrieve under the gulls draws a flash of blue. Let a jumper run.','#6397b6','#d6e6e8','#305478',.227,'stripe',.201],
  ['bonito','Atlantic bonito',37,76,24,'run','Two lively twitches past the current line tempt a fast silver runner.','#5e99a9','#eae8d5','#315885',.247,'slant',.245],
  ['tunny','Little tunny',43,92,30,'jump','Sink first, then pop the lure up. Look for a burst of white water.','#4f9c99','#ebedde','#24516b',.274,'wave',.277]
].map(([key,name,min,max,base,style,hint,back,belly,fin,depth,pattern,fork],index)=>({
  key,name,min,max,base,style,hint,back,belly,fin,depth,pattern,fork,index,habitat:Math.floor(index/4),presentation:index%4,
  power:.78+(index%4)*.081+Math.floor(index/4)*.167,
  bulk:pattern==='spot'?.018:depth>.3?.016:.01
}));
export const species=Object.fromEntries(shoal.map(a=>[a.key,a]));
export const tanks=[
  {name:'Window',spots:5,max:36,scale:1,cost:0},
  {name:'Reef',spots:8,max:62,scale:1.321,cost:126},
  {name:'Panorama',spots:12,max:105,scale:1.718,cost:274}
];
export function tankShape(a){
  const def=tanks[(a?.size||1)-1]||tanks[0];
  return {x:def.scale,z:def.scale,y:1+(def.scale-1)*.325};
}
export const tankSize=f=>tanks.findIndex(t=>t.max>=f.length)+1;
export const themes=[
  {name:'Seagrass',frame:'#243443',back:'#206071',sand:'#e1b479',weed:'#3d8a6d'},
  {name:'Sunset rock',frame:'#d8a559',back:'#404667',sand:'#ca906b',weed:'#d26e61'},
  {name:'Moon cove',frame:'#566e88',back:'#172d51',sand:'#95b3c7',weed:'#6ed2ce'}
];
