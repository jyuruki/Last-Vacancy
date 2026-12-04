// Reuse complete native fixture assemblies as the low-detail drawing. Their
// original collision and the navigation graph both persist while their source
// library replacements stream in and out.
function bindShapes(data,shapes,place,choose){
  const covered=shapes.filter(s=>s.length<16&&choose(s));
  if(!covered.length)return;
  const index=data.scenery.length;place();
  for(const s of covered)s[15]=index;
}
const rad=Math.PI/180;
function guestRoom(data,g,r,shapes) {
  const [x,y,z]=r.center,sx=r.half[0]/770,sy=r.half[1]/540;
  const local=(a,b,h)=>[x+a*sx,y+b*sy,z+h];
  for(const u of [-406,305]){
    const p=local(u,326,1),classic=u>0&&(r.districtSeed&3)===0;
    if(!shapes.some(s=>s[11]&&Math.abs(s[2]-p[0])<1&&Math.abs(s[3]-p[1])<1&&s[7]===43))continue;
    bindShapes(data,shapes,()=>g.place(r,classic?'GuestRoom':'Beds',classic?'SunsetQueenBed|IronBunkBeds':'',p,[240*sy,220*sx,252],-90,r.districtSeed+u,{maxScale:1.35}),
      s=>Math.abs(s[2]-p[0])<75*sx&&Math.abs(s[3]-p[1])<130*sy&&s[4]>z&&s[4]<z+112&&s[5]<=225*sx&&s[6]<=241*sy);
  }
  const p=local(-461,-410,81);
  if(shapes.some(s=>s[11]&&Math.abs(s[2]-p[0])<1&&Math.abs(s[3]-p[1])<1&&s[7]===80)){
    bindShapes(data,shapes,()=>g.place(r,'GuestRoom','WalnutTubeTelevision',local(-483,-410,81),[54*sy,86*sx,87],90),
      s=>Math.abs(s[2]-p[0])<46*sx&&Math.abs(s[3]-p[1])<40*sy&&s[4]>z+81&&s[4]<z+210&&s[5]<101*sx);
    g.place(r,'GuestRoom','FlipAlarmClock|DeskFan|CassetteBoombox|TurntablePlayer',local(-413,-410,81),[41*sy,49*sx,53],86);
  }
}
function diner(g,r,s){
  if(s[0]!==0||s[8]||s[10])return;
  const [,,,,z,l,w,h,,yaw]=s,dx=Math.cos(yaw*rad),dy=Math.sin(yaw*rad);
  const pos=(u,v,t)=>[s[2]+u*dx-v*dy,s[3]+u*dy+v*dx,z+h*.5+t];
  if(h===5&&Math.abs(z-r.center[2]-89)<1&&l>60&&w>24){
    for(const side of [-1,1])g.place(r,'Tableware',side<0?'TablePlace|CupService|ServingTray':'BreadBasket|Pitcher|DessertStand|SpiceSet',pos(l*.26*side,0,.1),[w*.82,l*.43,37],yaw-90,r.districtSeed+Math.round(s[2])+side);
  }else if(h===8&&Math.abs(z-r.center[2]-100)<1&&l>96&&w>54){
    g.place(r,'Appliances','CoffeeMaker|WaterBoiler|Blender|Toaster|RiceCooker|Microwave',pos(-l*.36,0,.1),[w*.82,l*.23,51],yaw-90);
    g.place(r,'Tableware','Kettle|Casserole|UtensilCrock|ServingTray',pos(l*.36,0,.1),[w*.82,l*.23,40],yaw-90);
  }
}
function washer(data,g,r,shapes,base){
  const [, ,x,y,z,w,d,h,,yaw]=base;
  const ang=yaw*rad,dx=Math.cos(ang),dy=Math.sin(ang);
  const p=[x,y,z-h/2+.5];
  bindShapes(data,shapes,()=>g.place(r,'Service','CoinLaundryWasher',p,[d,w,h],yaw-90,r.districtSeed,{maxScale:1.3}),
    s=>{
      const u=dx*(s[2]-x)+dy*(s[3]-y),v=-dy*(s[2]-x)+dx*(s[3]-y);
      return Math.abs(u)<w*.54&&Math.abs(v)<d*.69&&s[4]>=p[2]&&s[4]<p[2]+h+8&&Math.max(s[5],s[6],s[7])<=Math.max(w,d,h)*1.07;
    });
}
// Attach merchandise to actual shelves. Location derives from the captured
// front, depth and top of each counter rather than the room's centre.
function shelves(data,g,r,shapes,group){
  const candidates=shapes.filter(s=>s[0]===0&&!s[8]&&!s[10]&&s[5]>=56&&s[5]<330&&s[6]>=25&&s[6]<200&&s[7]<17&&s[4]-r.center[2]>70&&s[4]-r.center[2]<175);
  const used=[];
  for(const s of candidates){
    const [, ,x,y,z,l,w,h,,yaw]=s;
    if(used.some(p=>Math.hypot(p[0]-x,p[1]-y)<180))continue;
    const base=z+h*.5+.2,dx=Math.cos(yaw*rad),dy=Math.sin(yaw*rad),key=r.districtSeed+Math.round(x);
    if(data.stations.some(t=>t.room===r.id&&Math.hypot(t.position[0]-x,t.position[1]-y)<170))continue;
    const items=shapes.filter(o=>o!==s&&o[4]-o[7]*.5<base+32&&o[4]+o[7]*.5>base+1&&Math.abs(o[2]-x)<l*.46&&Math.abs(o[3]-y)<w*.49);
    if(items.some(o=>o[11]||Math.max(o[5],o[6])>Math.max(w,l)*.57))continue;
    const stock=(p,offset=0)=>g.place(r,group,'',p,[w*.86,l*.48,48],yaw-90,key+offset);
    if(items.length)bindShapes(data,items,()=>stock([x-dx*l*.22,y-dy*l*.22,base]),()=>true);
    else stock([x-dx*l*.22,y-dy*l*.22,base]);
    stock([x+dx*l*.22,y+dy*l*.22,base],1);
    used.push([x,y]);if(used.length===2)return;
  }
}
const collections=[
  [/motel|reception|office|front desk/i,'Reception'],[/baggage|passenger|customs/i,'Bags'],
  [/guitar|music|rhythm/i,'MusicShop'],[/record|audio|sound|amp/i,'AudioShop'],[/music|arcade|games/i,'TableGames'],
  [/surf|sail|bike|sports|runway|club/i,'SportsShop'],[/book|paper|writer|library/i,'Stationery'],
  [/flower|garden|bird|orchid/i,'Florist'],[/market|produce|citrus/i,'Greengrocer'],[/tea|coffee/i,'TeaRoom'],
  [/grill|supper|noodle|food/i,'Food'],[/glass|paint|studio|artist/i,'ArtStudio'],
  [/store|outfit|fashion/i,'Outfits'],[/shoe|skate/i,'Shoes'],[/watch|clock|signal/i,'Gadgets']
];
export function dressInteriors(data,r,g,shapes){
  if(data.venue==='Motel'){
    if(r.module===3)guestRoom(data,g,r,shapes);
    if(r.module===1)for(const s of shapes.filter(s=>s[11]&&s[0]===0&&s[7]===129&&s[5]>68&&s[6]>50))washer(data,g,r,shapes,s);
    if(r.module===6)for(const s of shapes)diner(g,r,s);
  }
  if(!['Mall','Ferry','Motel'].includes(data.venue))return;
  const collection=collections.find(([pattern])=>pattern.test(r.name))?.[1]||(['Mall','Ferry'].includes(data.venue)?'Accessories':null);
  if(collection)shelves(data,g,r,shapes,collection);
}
