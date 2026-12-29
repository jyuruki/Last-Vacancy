import {group,cyl,blob,rod,ring,face,bake,dispose,v3} from './kit.js';
import {clamp,mix,TAU,wrap,dist} from './math.js';
import {ingredients,LEFT,RIGHT} from './pizza-food.js';
import {kitchen as K,seatKeys} from './pizza-plan.js';
import {morsel,hot,teal} from './pizza-art.js';

const r=.372,spread=TAU/12-.018,tip=.016,grip=.326;
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
export const sliceAngle=j=>TAU*j/6;
export function sliceToppings(layers,index){
  const mask=Math.cos(sliceAngle(index))>0?RIGHT:LEFT;
  return ingredients.filter(i=>i.n>1&&(layers[i.n]&mask)!==0).map(i=>i.id);
}
function point(angle,r,h=0){return [Math.cos(angle)*r,h,-Math.sin(angle)*r];}
function triangle(p,a,b,c,color){face(p,[a,b,c],color,[0,1,2]);}
function sliceModel(parent,layers,j,bite=0){
  const cut=bite===0?0:bite===1?.119:.238;
  const p=group(parent),sauce='#c5522f',cheese='#ffc568',crust='#e39546';
  const top=[],inner=[];
  for(let k=0;k<=4;k++){
    const angle=spread*(k/2-1);
    top.push(point(angle,r));
    inner.push(point(angle,cut===0?0:cut+[.009,.029,.016,.023,-.002][k]));
  }
  const under=a=>[a[0],-.027,a[2]];
  const edge=(a,b)=>face(p,[a,b,under(b),under(a)],crust);
  for(let i=1;i<5;i++){
    const a=top[i-1],b=top[i],u=inner[i-1],v=inner[i];
    triangle(p,u,a,b,cheese);triangle(p,under(u),under(b),under(a),hot);
    if(cut){triangle(p,u,b,v,cheese);triangle(p,under(u),under(v),under(b),hot);edge(v,u);}
    edge(a,b);
    const l=spread*((i-1)/2-1),n=spread*(i/2-1);
    rod(p,point(l,r-.025,.003),point(n,r-.025,.003),.012,sauce,6);
    rod(p,point(l,r,.006),point(n,r,.006),.026,crust,7);
    rod(p,point(l,r,.021),point(n,r,.021),.013,'#faaf5a',7);
  }
  edge(inner[0],top[0]);edge(top[4],inner[4]);
  const items=sliceToppings(layers,j);
  // Use the prepared half, including a pie that was made upside down.
  // A plain cheese slice stays plain.
  const bits=[[.243,-.062],[.251,.054],[.157,-.003],[.305,.009]];
  for(let i=0;i<Math.min(items.length+1,4)&&items.length;i++){
    const [x,z]=bits[i];if(x<cut+.044)continue;
    const item=items[(j+i)%items.length];
    morsel(p,item,x,.004,z,.672*(i+j),i===3?.277:.527,true,true);
  }
  for(const [x,z] of [[.287,.068],[.076,-.009],[.21,.064],[.31,-.061],[.174,-.042]]){
    if(x>cut+.026)blob(p,x,.002,z,.013,.006,.011,'#ec9041',true);
  }
  return p;
}
export function sixSlices(p,pie,n=6){
  const a=group(p);
  cyl(a,0,0,0,r+.035,.036,'#fff0d3',28);
  ring(a,0,.023,0,r+.027,.018,teal,Math.PI/2,0,0,28);
  for(let j=0;j<n;j++){
    const theta=sliceAngle(j),part=group(a,...point(theta,tip,.053),theta);
    sliceModel(part,pie.layers,j);
  }
  return bake(a);
}
function foodInHand(rig,action){
  const pivot=group(rig.rig);
  const stages=[0,1,2].map(step=>{
    const shape=sliceModel(pivot,action.layers,action.slice,step);
    shape.position.x=-grip;
    return bake(shape);
  });
  return {pivot,stages};
}
export const mealDuration=1.427;
const temp=v3();
export function bitePose(action,rig,actor,t,first=false){
  const {pivot,stages}=action.obj,table=K.tables[action.table];
  const theta=sliceAngle(action.slice),seated=!!actor.seat;
  const seat=actor.seat===seatKeys(action.table,1)?0:actor.seat===seatKeys(action.table,-1)?Math.PI:null;
  const yaw=seat??actor.yaw;
  const rise=smooth(t/.283),start=mix(1,0,rise);
  const bite=smooth((t-.274)/.211)-smooth((t-.523)/.106)+smooth((t-.62)/.138)-smooth((t-.786)/.134);
  const rest=smooth((t-.861)/.139);
  const reach=mix(.56,first?.47:.485,bite),settle=seated?.35:0;
  const x0=table.x+(tip+grip)*Math.cos(theta),z0=table.z-(tip+grip)*Math.sin(theta);
  const x=x0-actor.x,z=z0-actor.z,c=Math.cos(yaw),s=Math.sin(yaw);
  const anchor=temp.set(-x*c-z*s,table.y+.053-actor.y,x*s-z*c);
  const side=anchor.x>.236?1:-1;
  const palm=v3(side*(.232-.135*bite),1.199-settle+.205*bite-.245*rest,reach-.321*rest);
  const contact=palm.clone().lerp(anchor,clamp(start*1.041-.024));
  contact.y+=Math.sin(Math.PI*rise)*.119;
  const hand=contact.clone();
  // Standers reach as far as a normal arm. A seated cook can draw a
  // slice from the far side of the plate without pulling their shoulder.
  const shoulder=v3(side*.226,1.34-settle,0);
  hand.sub(shoulder).clampLength(0,.745).add(shoulder);
  pivot.position.copy(contact);pivot.position.y+=.034*rise;
  const spin=theta+Math.PI+yaw;
  pivot.rotation.set(.069*Math.sin(t*14)*rise,spin+wrap(-Math.PI/2+side*.351-spin)*rise,-.239*bite-.081*rise,'YXZ');
  pivot.scale.setScalar(1-(first?.177:.073)*rise);
  pivot.visible=t<.853;
  const phase=t<.497?0:t<.765?1:2;
  for(let i=0;i<3;i++)stages[i].visible=i===phase;
  const custom={hands:side<0?[hand.toArray(),null]:[null,hand.toArray()],lean:.233*start};
  if(seat!==null){
    custom.yaw=seat;custom.pos=actor;custom.headYaw=wrap(seat-actor.yaw);
  }
  return custom;
}

// Only a successful host-side take produces the transient hand prop.
// The plate and rewards are already authoritative when this starts.
export class Meals{
  constructor(g){this.g=g;this.actions=new Map();}
  has(who){return this.actions.has(who);}
  start(data){
    if(!Number.isInteger(data.slice)||data.slice<0||data.slice>5||
      !Array.isArray(data.layers)||!K.tables[data.table])return;
    this.drop(data.who);
    this.actions.set(data.who,{...data,began:this.g.elapsed,bites:0,obj:null});
  }
  drop(id){
    const a=this.actions.get(id);
    if(a?.obj)dispose(a.obj.pivot);
    this.actions.delete(id);
  }
  tick(){
    const g=this.g;
    for(const [id,a] of this.actions){
      const t=(g.elapsed-a.began)/mealDuration,local=id===g.s.id;
      if(t>=1||g.world.id!=='town'||(local?g.activity:!g.net.actor(id))){
        this.drop(id);continue;
      }
      if(a.bites<2&&t>=(a.bites?.765:.497)){
        const volume=local?.648:.416*clamp(1-dist(K.tables[a.table],g.p)/7);
        if(volume>0)g.sound.play('bite',volume,a.bites?1.218:.956);
        if(local&&a.bites===0)g.sound.vibrate(11);
        a.bites++;
      }
    }
  }
  pose(actor,rig,id,first=false){
    const action=this.actions.get(id);if(!action)return;
    if(action.obj?.pivot.parent!==rig.rig){
      if(action.obj)dispose(action.obj.pivot);
      action.obj=foodInHand(rig,action);
    }
    return bitePose(action,rig,actor,clamp((this.g.elapsed-action.began)/mealDuration),first);
  }
}
