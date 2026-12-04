import { trades39 } from './survival-metro.js';
import {point} from './metro-geometry.js';
import {MetroRandom} from './metro-plan.js';

const DISTRICTS=['High-rise centre','Neon quarter','Old town','Residential','Mountain village','Blossom valley'];
const BRANDS=['Mega Tanuki','Pika Plaza','Doki Mart','Neko Max','Baku Box','Maru Land','Kuma King','Mochi Mega'];
const TRADES=[['Records','Listening bar'],['Books','Reading library'],['Kissa','Tea room'],['Guitars','Listening bar'],['Gallery','Exhibition'],['Manga','Reading library'],['Antiques','Collection'],['Ramen','Dining booths']];
const trim=[35,16,2,12,3,14];

// The side passage and shop share a second door. Courtyards and workrooms
// connect to that passage, so a survivor or a pursuer can circle the block.
function sideExit(g, station, plaza, shop, sign, side, department, variant) {
  const half = 2.6, sideId = side > 0 ? 1 : 0;
  const alley = g.room(station,'Side alley',shop.x+side*(shop.hx+half+.25),15,shop.z,half,shop.hz,3.1,'street');
  g.floor(alley,8);
  g.join(plaza,alley,sign>0?3:2,alley.x,1.75);
  const doorZ = shop.z + sign * shop.hz * .54;
  let exitRoom = alley;
  if(department || variant===0) {
    g.join(shop,alley,sideId,doorZ,1.32);
  } else {
    const h = 3.3, name = variant===1?'Courtyard':'Annex workroom';
    exitRoom = g.room(station,name,shop.x+side*(shop.hx-2.65),15,shop.z+sign*(shop.hz+h+.22),2.65,h,3.1,variant===1?'plaza':'shop');
    const turn = g.room(station,'Service walk',alley.x,15,exitRoom.z,half,h,3.1,'street');
    g.floor(exitRoom,variant===1?6:9);g.floor(turn,8);
    g.join(shop,exitRoom,sign>0?3:2,exitRoom.x,1.22);
    g.join(exitRoom,turn,sideId,exitRoom.z,1.22);
    g.join(alley,turn,sign>0?3:2,alley.x,1.6);
    if(variant===2) {
      g.box(exitRoom,25,exitRoom.x,18.2,exitRoom.z,2*exitRoom.hx+.25,.2,2*h+.25,true);
      g.label(shop,'ANNEX',exitRoom.x,17.65,shop.z+sign*(shop.hz-.18),sign>0?-90:90,.25);
      g.lamp(exitRoom,exitRoom.x,17.7,exitRoom.z);
    }
    for(let wall=0;wall<4;wall++)g.wall({...exitRoom,height:variant===1?.85:3.1},wall,8,12);
    for(let wall=0;wall<4;wall++)g.wall({...turn,height:.85},wall,8,12);
  }
  for(let wall=0;wall<4;wall++)g.wall({...alley,height:.84},wall,8,12);
  return exitRoom.id;
}

function shop(g,s,plaza,local,dx,sign,department,serial) {
  const district=s.district, trade=(g.trades||TRADES)[local.pick((g.trades||TRADES).length)],levels=department?local.integer(3,5):2;
  const name=department?BRANDS[serial%8]+(serial>=8?' '+(1+Math.floor(serial/8)):''):s.name+' '+trade[0];
  const hx=department?12:7.2,hz=department?12.5:9.6,x=plaza.x+dx,z=plaza.z+sign*(plaza.hz+hz+.55);
  const floors=[];let old=null,sideRoom=null;
  const variant=g.trades?local.pick(3):0;
  for(let f=0;f<levels;f++) {
    const base=15+f*3.4,caption=f===0?name:department?name+' / '+(f+1)+'F':trade[1];
    const room=g.room(s,caption,x,base,z,hx,hz,3.08,'shop');
    const lane=(f%2===1?-1:1)*(hx-2.1),stairRun=department?6.8:5.76,flightHalf=1.11;
    const bottom=point(x+lane,base-3.4,z-stairRun/2),top=point(x+lane,base,z+stairRun/2);
    if (old && department && g.trades) {
      const flights=[-1,1].map(side=>{
        // Keep each stack parallel from floor to floor. Reversing a flight
        // directly above the last one wedges the survivor under its underside
        // before reaching the landing.
        const cx=x+side*(hx-2.1), run=stairRun*side;
        return [point(cx,base-3.4,z-run/2),point(cx,base,z+run/2)];
      });
      g.floorWithStairwells(room,f%2?3:8,flights.map(([a,b])=>[a.x-flightHalf,a.x+flightHalf,Math.min(a.z,b.z),Math.max(a.z,b.z)]));
      for(const [a,b] of flights){
        g.link(old,room,[a,b],flightHalf,room,{rails:true,finish:3});
        g.block(old,a.x,z,2*flightHalf,stairRun);
      }
    } else if(old) {
      g.floor(room,f%2?3:8,[top.x-flightHalf,top.x+flightHalf,bottom.z,top.z]);
      g.link(old,room,[bottom,top],flightHalf,room,{rails:true,finish:3});
      g.block(old,top.x,z,2*flightHalf,stairRun);
    } else {
      g.floor(room,9);g.join(plaza,room,sign>0?3:2,x,department?2.05:1.35);
      if(g.trades)sideRoom=sideExit(g,s,plaza,room,sign,dx>0?-1:1,department,variant);
    }
    for(let side=0;side<4;side++)g.wall(room,side,department?8:7,trim[district]);
    // A central island leaves an aisle all the way around. Each floor uses
    // the same collision and obstacle footprint for displays and pursuit.
    const islandW=department?4.4:2.55,islandD=department?4.1:2.0;
    g.box(room,department?17:2,x,base+.48,z,islandW,.96,islandD,true);
    g.block(room,x,z,islandW,islandD);
    if(!g.trades)for(let j=0;j<4;j++) {
      const dx=(j-1.5)*islandW*.205;
      g.box(room,[4,10,14,35][(f+j)%4],x+dx,base+1.18,z,islandW*.16,.45,.37);
    }
    const front=z-sign*hz;
    if(f===0) {
      g.box(room,trim[district],x,base+2.76,front-sign*.13,hx*1.62,.64,.27);
      g.label(room,name,x,base+2.79,front-sign*.29,sign>0?-90:90,.34);
    }else {
      for(const side of [-1,1])g.box(room,35,x+side*hx*.57,base+1.53,front-sign*.11,hx*.6,1.61,.05);
      g.label(room,caption,x,base+2.15,z+sign*(hz-.17),sign>0?-90:90,.38);
    }
    g.box(room,21,x,base+2.89,z,3.9,.075,.36);g.lamp(room,x,base+2.67,z);
    floors.push(room.id);old=room;
  }
  g.box(old,25,x,old.y+3.26,z,2*hx+.5,.26,2*hz+.5,true);
  s.shops.push({name,trade:department?'Department store':trade[0],upper:department?'Department store':trade[1],floors,...(g.trades?{sideRoom}: {})});
}
function plazaDecor(g,s,p) {
  for(const dx of [-1,1])for(const dz of [-1,1]) {
    const x=p.x+dx*(p.hx-4),z=p.z+dz*(p.hz-4);
    if(s.district>=4) {
      g.box(p,2,x,17.1,z,.48,4.2,.48,false,1);
      g.box(p,s.district===5?14:10,x,19.7,z,4.8,4,4.8,false,2);
    }else{
      g.box(p,23,x,17.6,z,.16,5.2,.16,false,1);
      g.box(p,21,x,20.25,z,.86,.26,.86);
    }
  }
}
function road(g,s,a,b,axis) {
  const horizontal=axis==='x',start=horizontal?a.x+a.hx:a.z+a.hz,end=horizontal?b.x-b.hx:b.z-b.hz;
  if(end<=start)return;
  const across=horizontal?a.z:a.x,mid=(start+end)/2,len=end-start;
  const r=g.room(s,s.districtName+' / Station road',horizontal?mid:across,15,horizontal?across:mid,horizontal?len/2:8,horizontal?8:len/2,5.5,'street');
  g.floor(r,23);
  // Include a strip of pavement, lighting and buildings between hubs. The
  // road's render group spans the whole leg and stays visible from its middle.
  for(const side of [-1,1]) {
    const offset=across+side*6.45;
    g.box(r,8,horizontal?mid:offset,15.035,horizontal?offset:mid,horizontal?len:3.0,.07,horizontal?3.0:len,true);
    const edge=across+side*8.1;
    g.box(r,17,horizontal?mid:edge,15.48,horizontal?edge:mid,horizontal?len:.18,.96,horizontal?.18:len,true);
    const count=Math.floor(len/54);
    for(let i=0;i<count;i++) {
      const along=start+(i+.5)*len/count, setback=across+side*16.5;
      const px=horizontal?along:setback,pz=horizontal?setback:along;
      if(s.district<4) {
        const h=5+(i*7+s.id)%17;
        g.box(r,[7,8,12,17][(s.id+i)%4],px,15+h/2,pz,horizontal?21:15,h,horizontal?15:21);
        g.box(r,35,horizontal?along:setback-side*7.52,17.75,horizontal?setback-side*7.52:along,horizontal?16:.06,1.35,horizontal?.06:16);
      }else{
        g.box(r,2,px,17.1,pz,.65,4.2,.65,false,1);g.box(r,s.district===5?14:10,px,20,pz,7.2,6.4,7.2,false,2);
      }
      const sign=across+side*7.3;
      g.box(r,23,horizontal?along:sign,17.6,horizontal?sign:along,.14,5.2,.14);
      g.box(r,21,horizontal?along:sign,20.25,horizontal?sign:along,.95,.19,.78);
    }
  }
  const side=horizontal?1:3;
  // Join at the road boundaries; a short apron on each side avoids a
  // zero-length normal for native navigation.
  const at=(u)=>horizontal?point(u,15,across):point(across,15,u);
  g.cut(a,side,across,7.8);g.cut(b,side^1,across,7.8);
  g.link(a,r,[at(start-.2),at(start+.2)],7.8,r);
  g.link(r,b,[at(end-.2),at(end+.2)],7.8,r);
  g.entrance(r,horizontal?mid:across,15,horizontal?across:mid);
}
export function city(g,plan,stationHalls,worldVersion=3) {
  if(worldVersion===4)g.trades=[...TRADES,...trades39];
  const draw=new MetroRandom(plan.seed^0x63100a4);
  const districts=[0,1,5,4,2,3];
  while(districts.length<plan.stations.length)districts.push(draw.pick(6));
  districts.length=plan.stations.length;draw.shuffle(districts);
  const plazas=[],corners=[];let serial=draw.pick(8);
  for(const s of plan.stations) {
    s.district=districts[s.id];s.districtName=DISTRICTS[s.district];s.shops=[];
    const candidates=s.halls.filter(h=>!h.gz).sort((a,b)=>a.x-b.x),exit=g.rooms[candidates[0].roomId];
    const wall=exit.x-exit.hx,z=exit.z,landingX=wall-40.8;
    const landing=g.room(s,'A1 / '+s.name,landingX-3,15,z,3,3.5,4,'street');
    const a=point(wall,0,z),b=point(wall-3,0,z),c=point(wall-38.3,15,z),d=point(landingX,15,z);
    g.cut(exit,0,z,2.55);g.link(exit,landing,[a,b,c,d],2.45,exit,{rails:true});
    g.floor(landing,8);
    g.box(landing,trim[s.district],landing.x,18.45,z,5.34,.8,.2);
    g.label(landing,'A1  '+s.name,landing.x,18.45,z+.13,90,.46);
    g.label(exit,'A1  ↑  '+s.districtName,wall+.19,3.1,z,0,.44);
    s.exit={hallRoom:exit.id,roomId:landing.id,wall:a,landing:d};
    // The station streets share an aligned grid; a short side street keeps
    // their pavement clear of each stairwell even when the annex is elongated.
    const crossZ=s.z+84;
    const corner=g.room(s,s.name+' / A1 junction',landing.x,15,crossZ,4.3,4.3,5,'street');
    const plaza=g.room(s,s.name+' / '+s.districtName,s.x,15,crossZ,34,19,5,'plaza');
    plazas.push(plaza);corners.push(corner);s.plazaRoom=plaza.id;
    g.floor(corner,8);g.floor(plaza,8);plazaDecor(g,s,plaza);
    const lane=(a,b,axis)=>{
      const isX=axis==='x',first=isX?a.x+a.hx:a.z+a.hz,last=isX?b.x-b.hx:b.z-b.hz,mid=(first+last)/2,span=last-first;
      if(span<=0)return;
      const x=isX?mid:a.x,z=isX?a.z:mid,side=isX?1:3;
      const street=g.room(s,s.name+' / A1 approach',x,15,z,isX?span/2:2.75,isX?2.75:span/2,5,'street');
      g.floor(street,8);
      for(const [start,end,u] of [[a,street,first],[street,b,last]]) {
        const cross=isX?z:x;
        const p=isX?point(u-.18,15,cross):point(cross,15,u-.18);
        const q=isX?point(u+.18,15,cross):point(cross,15,u+.18);
        g.link(start,end,[p,q],2.60,street);g.cut(start,side,cross,2.75);g.cut(end,side^1,cross,2.75);
      }
      for(const side of (isX?[2,3]:[0,1]))g.wall({...street,height:.89},side,17,23);
    };
    lane(landing,corner,'z');lane(corner,plaza,'x');
    g.entrance(plaza,plaza.x+4,15,plaza.z+4);
    shop(g,s,plaza,draw,-19,1,false,serial);
    if(s.district<=1)shop(g,s,plaza,draw,21,-1,true,serial++);
    else shop(g,s,plaza,draw,21,-1,false,serial);
  }
  for(const line of plan.lines)for(let i=1;i<line.stops.length;i++){
    const a=line.stops[i-1],b=line.stops[i];road(g,plan.stations[a.stationId],plazas[a.stationId],line.axis==='x'?corners[b.stationId]:plazas[b.stationId],line.axis);
  }
  for(const r of plazas)for(let side=0;side<4;side++)g.wall({...r,height:.89},side,17,23);
}
