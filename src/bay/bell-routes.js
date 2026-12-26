import {rng,shuffled,hash,clamp,id,dist,pick,clone,within} from './math.js';

export const LAYOUT=1;
export const routes={
  quay:{side:-1,place:'Drowned Quay',dungeon:'Tidevault',color:'#53caf5',wall:'#385667',cloth:'#326d8e',metal:'#a1ddd6',boss:'Leviathan',rituals:['sluice','prism','escort'],
    paths:['Salt embankment','Flooded terrace','Lantern pier','Drowned street','Mist causeway','Cistern steps','Pearl stair'],
    rooms:['The water gallery','Poet’s transept','Mariners’ choir','Drowned chantry','Quayside cloister','The brass aqueduct','Pool of stars']},
  ward:{side:1,place:'Cinder Ward',dungeon:'Iron Abbey',color:'#ff7757',wall:'#6b4243',cloth:'#922c35',metal:'#ffc26f',boss:'The Executioner',rituals:['anvil','ladle','hammer'],
    paths:['Slag lane','Coalers’ way','Burning stair','Smiths’ passage','The moulding floor','Keel alley','Gilders’ street'],
    rooms:['Cold furnace','Chapter forge','Watchmakers’ hall','The black foundry','Coalhouse chapel','Charred nave','Great casting hall']},
  spire:{side:0,place:'High Cathedral',dungeon:'Last Belfry',color:'#ffce66',wall:'#4e4866',cloth:'#685381',metal:'#fae2a1',boss:'The Bellkeeper',rituals:['chimes'],
    paths:['Processional stair','Broken gallery','Pendulum walk','West crossing','High passage','East choir','The upper tower'],
    rooms:['Pilgrims’ porch','Nave of Hours','Bell foundry','Basilica of Glass','The long choir','Mechanism shrine','Clock crown']}
};
export const rituals={
  sluice:['The three sluices','Turn both handles on each wheel. Pause under cover while the sluice sprays.'],
  prism:['Chapel of refraction','Turn the mirrors until both beams meet the crystal.'],
  escort:['Parish of lost souls','Wake a wandering soul and walk with it to the tall arch of light.'],
  anvil:['The white anvil','Strike as the metal flashes white. Temper three links.'],
  ladle:['Procession of brass','Take the ladle to the mould. Cross the grates after their flames die back.'],
  hammer:['Drop forge','Release the hammer and roll off the impact ring.'],
  chimes:['Choir of three','Read the gold bars. Ring the single bar first, then two, then three.']
};
export const isBell=space=>space==='bell'||space?.startsWith('route:');
export const keyFor=space=>space?.slice(6);
export const bossRoom=r=>r.layout.rooms.find(room=>room.kind==='guardian');
export const startRoom=r=>r.layout.rooms.find(room=>room.kind==='entry');
export const roomById=(r,id)=>r.layout.rooms.find(room=>room.id===id);
export const archetypes={
  street:[12,20],aisle:[15,23],octagon:[21,21],chapel:[18,20],terrace:[22,16],gallery:[23,14],
  vault:[13,13],crossing:[19,19],court:[22,22],sanctum:[17,16],guardian:[26,26],cistern:[23,23]
};
export function graph(key,seed){
  const ref=routes[key],random=rng(key+'/'+seed+'/'+LAYOUT);
  const rooms=[],links=[],rows=[],choices=shuffled(ref.rituals,random),high=key==='spire';
  const stories=high?[0,3.336,6.681,10.018,13.36,16.712,20.063]:[0,0,1.74,1.74,1.74,3.413,3.413];
  const cell=high?33:31.8;
  function make(row,col,kind,shape,primary=true){
    const [width,depth]=archetypes[shape];
    const serial=rooms.length,ritual=rituals[kind];
    const names=shape==='street'||shape==='gallery'?ref.paths:ref.rooms;
    const suffix=String.fromCharCode(65+col);
    const name=kind==='guardian'?ref.boss:kind==='entry'?ref.dungeon+' · Threshold':ritual?ritual[0]:kind==='treasury'?'Hidden reliquary '+(row+1):kind==='rest'?'Sanctuary of lamps':
      names[(serial+Math.floor(random()*5))%names.length]+' '+(row+1)+suffix;
    const style=Math.floor(random()*5),mobs=[];
    if(['ambush','hunt','combat','lock'].includes(kind)){
      mobs.push(pick(row<2?['warden','cantor']:['warden','cantor','lancer'],random));
      if(row>1||kind==='ambush')mobs.push(pick(['warden','cantor','hound'],random));
      if(row>=4&&kind==='ambush')mobs.push('hound');
      if(kind==='hunt')mobs[0]='captain';
    }
    if(kind==='guardian')mobs.push(key==='quay'?'leviathan':key==='ward'?'executioner':'bellkeeper');
    if(ritual&&kind!=='chimes')mobs.push(kind==='escort'||kind==='ladle'?'hound':row>2?'cantor':'warden');
    const room={id:key+'-'+(row+1)+suffix,number:serial+1,row,col,name,kind,shape,primary,style,
      w:width,d:depth,x:(col-1)*cell,z:row?-row*cell:0,y:stories[row],mobs,neighbors:[],seed:hash(seed+'room'+serial)};
    rooms.push(room);return room;
  }
  const connect=(a,b,gate='')=>{
    if(!a||!b||a.neighbors.includes(b.id))return;
    a.neighbors.push(b.id);b.neighbors.push(a.id);
    links.push({id:a.id+'_'+b.id,a:a.id,b:b.id,gate});
  };
  const passage=()=>pick(['street','gallery','aisle','crossing','court','terrace','chapel','octagon'],random);
  if(high){
    const group=['entry','combat','chimes','ambush','rest','lock','guardian'];
    let floor=0,column=1;
    const side=pick([-1,1],random),out=pick([1,2,3],random),back=out===3?5:pick([4,5],random);
    for(let i=0;i<7;i++){
      if(i===out)column+=side;
      else if(i===back)column-=side;
      else if(i)floor++;
      const r=make(floor,column,group[i],['sanctum',passage(),'chapel',passage(),'sanctum','aisle','guardian'][i]);
      rows.push([r]);if(i)connect(rooms[i-1],r,i-1===2?'chimes':rooms[i-1].mobs.length?rooms[i-1].id:'');
    }
  }else{
    let incoming=1;
    for(let row=0;row<7;row++){
      // Every tier has a cross street, a guaranteed staircase to the next,
      // and optional loops. No random exit may bypass an unfinished seal.
      const leaving=row===6?1:row===5?pick([0,2],random):incoming===1?pick([0,2],random):1;
      const b=[];
      for(let col=0;col<3;col++){
        const primary=col===incoming||col===leaving;
        let kind=primary?'combat':pick(['treasury','hunt','ambush','treasury'],random),shape=passage();
        if(row===0&&col===1){kind='entry';shape='sanctum';}
        else if(row===6&&col===1){kind='guardian';shape='guardian';}
        else if(row===6){kind=col===incoming?'rest':'treasury';shape=kind==='rest'?'sanctum':'vault';}
        else if(row%2===1&&col===leaving){kind=choices[(row-1)/2];shape=({sluice:'cistern',prism:'chapel',escort:'aisle',anvil:'octagon',ladle:'court',hammer:'crossing'})[kind];}
        else if(row===2&&col===leaving){kind='rest';shape='sanctum';}
        else if(row===4&&col===leaving){kind='lock';shape='crossing';}
        else if(!primary&&row===0){kind='treasury';shape='vault';}
        else if(kind==='treasury')shape='vault';
        else if(primary&&row>0&&random()<.356)kind='ambush';
        b.push(make(row,col,kind,shape,primary));
      }
      rows.push(b);
      const rowGate=row===6?'all':'';
      connect(b[0],b[1],rowGate);connect(b[1],b[2],rowGate);
      if(row){
        const last=rows[row-1],ritual=last.find(r=>rituals[r.kind]),lock=last.find(r=>r.kind==='lock');
        const gate=ritual?.kind||lock?.id||'';
        connect(last[incoming],b[incoming],gate);
        if(row<6&&random()<.711){
          const alt=pick([0,1,2].filter(i=>i!==incoming),random);
          connect(last[alt],b[alt],gate);
        }
      }
      incoming=leaving;
    }
  }
  return {version:LAYOUT,seed,key,rooms,links,levels:stories};
}
export function expedition(key,seed=id()){
  const layout=graph(key,seed);
  return {id:id(),key,seed,version:LAYOUT,layout,checkpoint:startRoom({layout}).id,cleared:[],solved:{},discovered:[],claimed:{},contributions:{},chests:[],victory:false};
}
export function layoutOK(r){
  if(!r||!r.layout||!Object.hasOwn(routes,r.key)||r.layout.key!==r.key||r.layout.version!==r.version)return false;
  const {rooms,links}=r.layout;if(!Array.isArray(rooms)||rooms.length!==(r.key==='spire'?7:21)||!Array.isArray(links))return false;
  const ids=new Set(rooms.map(q=>q.id));
  return ids.size===rooms.length&&ids.has(r.checkpoint)&&links.every(l=>ids.has(l.a)&&ids.has(l.b))&&!!startRoom(r)&&!!bossRoom(r);
}
export function gateOpen(r,key){
  if(!key||r.victory)return true;
  if(key==='all')return routes[r.key].rituals.every(k=>r.solved[k]?.complete);
  if(rituals[key])return !!r.solved[key]?.complete;
  return r.cleared.includes(key);
}
export function checkpoint(r){
  const q=roomById(r,r.checkpoint)||startRoom(r);
  return {x:q.x,y:q.y,z:q.z+(q.kind==='entry'?q.d*.27:.63),yaw:0,pitch:-.09};
}
export function roomAt(r,p,pad=0){
  return r?.layout?.rooms.find(q=>Math.abs(p.x-q.x)<q.w*.5+pad&&Math.abs(p.z-q.z)<q.d*.5+pad);
}
export function trackEvent(r,room,who,count=1){
  const map=r.contributions[room]??={};map[who]=(map[who]||0)+Math.max(0,count);
}
export function eligible(r,room,who){return !!r.contributions?.[room]?.[who];}
export function recordClear(r,room){
  const d=roomById(r,room);if(!d||r.cleared.includes(room))return false;
  r.cleared.push(room);if(!r.discovered.includes(room))r.discovered.push(room);
  if(d.kind==='guardian')r.victory=true;
  const old=roomById(r,r.checkpoint);if(!old||d.row>=old.row&&d.primary&&d.kind!=='guardian')r.checkpoint=room;
  return true;
}
export function accessible(r,from){
  if(!r)return [];
  const seen=new Set([from]);let n=0;
  do{
    n=seen.size;
    for(const l of r.layout.links)if(gateOpen(r,l.gate)&&(seen.has(l.a)||seen.has(l.b))){seen.add(l.a);seen.add(l.b);}
  }while(n!==seen.size);
  return [...seen];
}
// A guest receives stable geometry and public progress, never private contribution records.
export function publicRoute(r){
  const {id,key,seed,version,layout,checkpoint,cleared,solved,discovered,chests,victory}=r;
  return {id,key,seed,version,layout,checkpoint,cleared,solved,discovered,chests,victory};
}
export function publicCity(bell){
  return {cityId:bell.cityId,watch:bell.watch,cityCleared:bell.cityCleared,districts:bell.districts,
    routes:Object.fromEntries(Object.entries(bell.routes).filter(([,r])=>layoutOK(r)).map(([k,r])=>[k,publicRoute(r)]))};
}
export const bellOpen=h=>!!h?.districts?.quay?.done&&!!h?.districts?.ward?.done;
export const sideName=sign=>sign<0?'quay':'ward';
export function cityEncounter(p){
  const a=Math.abs(p.x);
  if(a<=12.412&&Math.abs(p.z)<12.672)return 'watch';
  const key=sideName(p.x);
  if(a>29&&a<49.52&&p.z< -7.665)return key+'-captain';
  if(a>31&&a<50&&p.z>6.7)return key+'-hunt';
  return '';
}
export function cityFoes(key){
  if(key==='watch')return [{kind:'warden',x:-1.713,y:0,z:1.5},{kind:'cantor',x:3.171,y:0,z:-5.679}];
  const s=key.startsWith('quay')?-1:1;
  if(key.endsWith('captain'))return [{kind:'captain',x:39*s,y:0,z:-14.7},{kind:'cantor',x:45*s,y:0,z:-17.4}];
  if(key.endsWith('hunt'))return [{kind:'lancer',x:38*s,y:0,z:10.63},{kind:'hound',x:44*s,y:0,z:11.537}];
  return [];
}
export function cityExit(key){
  const s=routes[key].side;
  return {x:s*48.597,y:0,z:s?-.01:-8.782,yaw:s?-s*Math.PI/2:Math.PI,pitch:-.07};
}
