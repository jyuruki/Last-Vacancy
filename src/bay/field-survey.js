import {MapSurvey} from '../map-survey.js';
import {clamp,dist} from './math.js';

// Room.level is a sorted list of room origin heights. It is not a floor
// number in the reserve, or in a room with a mezzanine / station underpass.
export function deckAt(n,room,point){
  if(!room)return null;
  const v=n.venue,base=room.y,level=room.level;
  if(v==='Nature')return {key:'reserve',name:'Trails',height:0};
  const interior=n.physics?.interiors?.get(room.id);
  const lower=interior?.islandUnderpass&&point.y<base-2.21;
  if(v==='TerminalZero'){
    if(['shop','street','plaza'].includes(room.metroKind)){
      const street=n.rooms.find(r=>r.metroKind==='street')?.level??level;
      const floor=level-street+1;
      return {key:'street/'+floor,height:base,name:floor<=1?'Street':'Shop floor '+floor};
    }
    const height=base-(lower?4.72:0);
    return {key:'metro/'+height,height,name:lower?'Underpass':room.metroKind==='hall'?'Concourse':base<-16?'Lower platform':'Platform'};
  }
  const upper=interior?.platforms?.find(p=>p.min.y>base+1.22&&point.y>(base+p.min.y)*.5);
  const height=upper?.min.y??base;
  if(v==='Motel')return {key:upper?'upper':'ground',height,name:upper?'Loft':'Ground'};
  if(v==='Ferry')return {key:height< -1?'hold':height>1.42?'bridge':'deck',height,name:height< -1?'Lower deck':height>1.42?'Upper deck':'Main deck'};
  return {key:'floor/'+level,height,name:'Floor '+(level+1)};
}

export function surveyed(chart,p){
  return !!chart?.rows.get(Math.floor(p.z/3))?.has(Math.floor(p.x/3));
}
export function deckList(survey){
  return [...survey.decks.values()].sort((a,b)=>a.height-b.height||a.name.localeCompare(b.name));
}
export class FieldSurvey extends MapSurvey{
  constructor(world){
    super(world);this.decks=new Map();this.deck=null;this.version=0;
  }
  chartKey(){return this.deck.key;}
  observe(p,room,riding=false){
    if(!room||riding)return;
    const info=deckAt(this.world,room,p);
    let deck=this.decks.get(info.key);
    if(!deck){
      deck={...info,rooms:new Map(),track:[],last:{},cells:new Map(),revision:0};
      this.decks.set(info.key,deck);
    }
    const entering=this.deck!==deck||room.id!==deck.last.room;
    if(!entering&&Math.hypot(p.x-this.lastX,p.z-this.lastZ)<1.15)return;
    if(entering)this.lastX=Infinity;
    this.deck=deck;
    super.observe(p,room,false);
    deck.chart=this.current;deck.rooms.set(room.id,info.height);
    const prev=deck.track[deck.track.length-1];
    if(!prev||dist(p,prev)>.71){
      deck.track.push({x:p.x,z:p.z,from:!!prev&&dist(p,prev)<5.8});
      if(deck.track.length>212)deck.track.splice(0,32);
    }
    Object.assign(deck.last,{x:p.x,y:p.y,z:p.z,room:room.id});
    if(info.key==='reserve'){
      // Record the actual trail altitude alongside its surveyed cells. Avoid
      // querying hundreds of terrain triangles every time the map is drawn.
      const x=Math.floor(p.x/3),z=Math.floor(p.z/3);
      for(let i=x-5;i<=x+5;i++)for(let j=z-5;j<=z+5;j++){
        const d=(i*3+1.5-p.x)**2+(j*3+1.5-p.z)**2;
        if(d>220)continue;
        const key=i+','+j,old=deck.cells.get(key);
        if(!old||d<old.d)deck.cells.set(key,{x:i*3,z:j*3,d,y:p.y});
      }
    }
    deck.revision=++this.version;
  }
  onDeck(deck,room,pos){
    return !!room&&deckAt(this.world,room,pos)?.key===deck.key&&surveyed(deck.chart,pos);
  }
  nearbyShapes(deck,x,z,width,depth){
    const {bins,cell,shapes}=this.world.physics;
    const chart=deck.chart,ids=new Set();
    const left=Math.floor(Math.max(x-width,chart.minX)/cell),right=Math.floor(Math.min(x+width,chart.maxX)/cell);
    const top=Math.floor(Math.max(z-depth,chart.minZ)/cell),bottom=Math.floor(Math.min(z+depth,chart.maxZ)/cell);
    const add=(ix,iz)=>{
      const bin=bins.get(ix+','+iz);
      if(bin)for(const id of bin)ids.add(id);
    };
    if((bottom-top+1)*(right-left+1)>5000){
      // A full-city zoom may contain thousands of empty spatial bins.
      for(const [iz,row] of chart.rows)for(const ix of row){
        const a=Math.floor(ix*3/cell),b=Math.floor(iz*3/cell);
        add(a,b);add(a+1,b);add(a,b+1);add(a+1,b+1);
      }
    }else{
      for(let ix=left;ix<=right;ix++)for(let iz=top;iz<=bottom;iz++)add(ix,iz);
    }
    const result=[];
    for(const i of ids){
      const s=shapes[i];if(s.type===3||s.reference?.enabled===false||s.pawnOnly)continue;
      const floor=deck.rooms.get(s.roomId)??deck.height;
      if(s.max.y<floor+.42||s.min.y>floor+1.39||s.max.y-s.min.y<.145)continue;
      const half=s.half;
      if(Math.max(half.x,half.z)<.135)continue;
      const wall=s.max.y>floor+1.72&&Math.max(half.x,half.z)>.65;
      result.push({s,wall});
    }
    return result;
  }
}

export function mapFit(chart,w,h,margin=46){
  if(!chart||!Number.isFinite(chart.minX))return {x:0,z:0,k:7};
  return {x:(chart.minX+chart.maxX)/2,z:(chart.minZ+chart.maxZ)/2,
    k:clamp(Math.min(Math.max(50,w-margin*2)/Math.max(3,chart.maxX-chart.minX),
                     Math.max(50,h-margin*1.48)/Math.max(3,chart.maxZ-chart.minZ)),.055,31)};
}
export function zoomAt(view,factor,dx,dz){
  const old=view.k;view.k=clamp(old*factor,.055,31);
  view.x+=dx*(1/old-1/view.k);view.z+=dz*(1/old-1/view.k);
}
