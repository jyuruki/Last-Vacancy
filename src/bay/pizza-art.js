import * as T from 'three';
import {group,box,soft,cyl,blob,ring,lit,rod,beam,face,mesh,bake,shadow,dispose,clearGroup,paint,label,v3} from './kit.js';
import {TAU,clamp,wrap,rng,mix} from './math.js';
import {cream,brass,bone,wood,oak,maple,wine,ink,pine} from './props.js';
import {ingredients,food,shapeAt,emptyPie,samples,BOTH,menu} from './pizza-food.js';
import {baseRadius} from './pizza-plan.js';

export const red='#c83732',sauce='#c6341d',milk='#fff1bd',board='#e0a360',crust='#ebaa59',hot='#ac532c',dough='#fcd895',boxcard='#d3965d',boxpaper='#ffe8bb',teal='#286364',steel='#9eabae',rail='#49565e',lime='#6b913e';
const H=Math.PI/2;
const circle=(p,x,y,z,r,c,h=.008,n=12)=>cyl(p,x,y,z,r,h,c,n);
const chip=(p,x,y,z,r,c)=>blob(p,x,y,z,r,r*.479,r*.769,c,true);
export function morsel(parent,key,x=0,y=0,z=0,yaw=0,scale=1,cooked=false,cheap=false){
  const p=group(parent,x,y,z,yaw),light=food[key]?.color||milk;
  p.scale.setScalar(scale);
  const c=cooked?paint(light,.817):light;
  if(key==='pep'){
    circle(p,0,.013,0,.084,'#98231f',.024,12);circle(p,0,.026,0,.075,c,.011,12);
    if(!cheap)for(const [x,z] of [[-.033,.025],[.019,.042],[.027,-.021],[-.029,-.031]])chip(p,x,.031,z,.012,'#ffb079');
  }else if(key==='basil'){
    const a=blob(p,0,.02,0,.059,.017,.107,c,true);a.rotation.y=.372;
    rod(p,[-.04,.024,-.099],[.04,.03,.089],.007,'#9eb455',5);
    if(!cheap){
      const l=blob(p,-.061,.024,.057,.047,.013,.074,paint(c,.72),true);l.rotation.y=-1.047;
      rod(p,[-.027,.028,.049],[-.093,.036,.065],.004,'#a4c569',5);
    }
  }else if(key==='tomato'){
    circle(p,0,.016,0,.089,c,.025);circle(p,0,.033,0,.068,'#fa7752',.011);
    if(!cheap)for(let i=0;i<3;i++){
      const a=group(p,0,0,0,i*TAU/3);
      blob(a,0,.038,-.035,.027,.006,.022,'#d73b25',true);
      blob(a,.006,.044,-.045,.009,.005,.012,'#ffc983',true);
    }
  }else if(key==='mush'){
    soft(p,0,.019,.032,.065,.039,.099,'#f4d9ac');
    const top=blob(p,0,.021,-.024,.099,.034,.073,c,true);
    blob(p,0,.045,-.007,.079,.013,.046,cooked?'#925536':'#a17048',true);
    box(p,0,.056,.018,.041,.007,.08,'#efd2a8');
  }else if(key==='green'||key==='onion'){
    const color=key==='green'?'#44994e':'#b55680';
    const n=key==='green'?7:6,angle=key==='green'?TAU:4.341;
    let last;
    for(let j=0;j<=n;j++){
      const a=angle*j/n,r=key==='green'?.079*(j%2?.871:1.157):.089;
      const pt=[Math.sin(a)*r,.021,Math.cos(a)*r*.854];
      if(last){
        rod(p,last,pt,key==='green'?.022:.016,color,5);
        if(!cheap&&j%2===0)rod(p,[last[0],.031,last[2]],[pt[0],.031,pt[2]],.009,key==='green'?'#9abc57':'#efb5d0',4);
      }
      last=pt;
    }
  }else if(key==='olive'){
    for(const s of [-1,1]){
      ring(p,s*.036,.017,s*.031,.035,.015,'#342935',H,0,0,8);
      if(!cheap)chip(p,s*.036+.014,.03,s*.031+.031,.011,'#756958');
    }
  }else if(key==='pine'){
    for(const s of [-1,1])cyl(p,s*.041,.031,s*.025,.059,.061,s===1?'#ffa726':'#ffdc68',5,.811).rotation.y=s*.712;
  }else if(key==='cheese'){
    for(let i=0;i<5;i++)box(p,Math.cos(i*2.3)*.067,.012+i*.004,Math.sin(i*2.3)*.052,.026,.027,.113,i%2?milk:'#f9bf68',i*1.826);
  }else if(key==='sauce')circle(p,0,.012,0,.076,sauce,.02);
  return p;
}
export function scattered(p,key,x,y,z,w,d,seed=33){
  const rand=rng(seed+key),s=(w+d)/2;
  if(key==='sauce'){
    circle(p,x,y,z,w*.493,sauce,.031,18);
    for(let j=0;j<9;j++)chip(p,x+(rand()-.5)*w*.573,y+.014,z+(rand()-.5)*w*.467,.02+rand()*.021,j%3===1?'#fa7051':'#961b18');
  }else if(key==='cheese'){
    box(p,x,y-.022,z,w,.071,d,'#ffd282');
    for(let j=0;j<58;j++)box(p,x+(rand()-.5)*(w-.093),y+rand()*.068,z+(rand()-.5)*(d-.094),.024,.022,.097+rand()*.042,pickCheese(j),rand()*6,rand()*.28);
  }else{
    for(let j=0;j<8;j++){
      const r=rand()*TAU,spot=group(p,x+(rand()-.5)*(w-.152),y+.009*j,z+(rand()-.5)*(d-.147));
      spot.rotation.x=(rand()-.5)*.431;
      morsel(spot,key,0,0,0,r,.724+rand()*.318,false,true);
    }
  }
}
function pickCheese(j){return ['#ffebb0','#fff4cc','#ffda87','#ffd46e'][j%4];}
export function emblemPizza(p,x,y,z,r=.441,ry=0,rx=0){
  const o=group(p,x,y,z,ry);o.rotation.x=rx;
  cyl(o,0,0,0,r,.022,'#cd6132',20,1,H);
  cyl(o,0,0,.016,r*.893,.017,'#ffc668',20,1,H);
  for(let j=0;j<7;j++){
    const a=j*TAU/7;
    cyl(o,Math.cos(a)*r*.661,Math.sin(a)*r*.661,.032,r*.142,.015,red,9,1,H);
    if(j%2===1)cyl(o,Math.cos(a)*r*.311,Math.sin(a)*r*.313,.032,r*.089,.014,lime,7,1,H);
  }
  return o;
}
function coat(p,inner,outer,y0,y1,arr,segments,colors,shape,start=0,arc=TAU){
  const positions=[],rgb=[],indices=[];
  for(let j=0;j<=segments;j++){
    const a=start+arc*j/segments;
    const radius=baseRadius*(shape?shapeAt(shape,a):1);
    const x=Math.cos(a)*radius,z=-Math.sin(a)*radius;
    const row=arr||[[inner,y0],[outer,y1]];
    for(const [k,[rad,y]] of row.entries()){
      const col=colors[k%colors.length],mult=1+.04*Math.sin(j*3.173+k);
      positions.push(x*rad,y,z*rad);
      rgb.push(col.r*mult,col.g*mult,col.b*mult);
      if(j&&k){
        const k1=j*row.length+k;
        indices.push(k1-row.length-1,k1-row.length,k1-1,k1-row.length,k1,k1-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(indices);geo.computeVertexNormals();
  const m=new T.Mesh(geo,crustMat);m.receiveShadow=true;m.castShadow=false;p.add(m);return m;
}
const crustMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});crustMat.userData.shared=true;
const colors=(...hex)=>hex.map(k=>new T.Color(k));
const raw=colors('#ffe3a8','#fcd697','#ffdda2','#ffd191','#f4bb75','#be7a46');
const baked=colors('#ecac61','#ffba58','#efa848','#cd7333','#c1662c','#8d4025');
const redLayer=colors('#db3724','#bb221b'),creamLayer=colors('#ffdb7d','#f8c967');
const hotLayer=colors('#ffc057','#f3a449');
export function doughBall(p,x,y,z,r=.161){
  const a=group(p,x,y,z);
  blob(a,0,.074,0,r,r*.721,r*.983,'#f3c588');blob(a,0,.107,0,r*.946,r*.624,r*.911,'#ffdda4');
  return a;
}
function crustGeometry(a,pie,cooked,segments=48){
  const size=pie.shape.reduce((n,r)=>n+r,0)/24;
  const deep=clamp((.8-size)*.234);
  const rows=[[0,.047+deep],[.603,.046+deep*.697],[.826,.05+deep*.327],[.915,.092],[1,.054],[.981,.001]];
  return coat(a,0,1,0,.04,rows,segments,cooked?baked:raw,pie);
}
export function wedge(p,s,cooked,isCheese,pie){
  const r=s.band?.514:0,b=s.band?.862:.522,v=isCheese?.061:.052;
  const n=s.band?10:7;
  return coat(p,r,b,v,v+.002,null,n,isCheese?cooked?hotLayer:creamLayer:redLayer,pie,s.angle-Math.PI/6-.008,Math.PI/3+.016);
}
export class PieArt{
  constructor(parent,cooked=false,low=false){
    this.root=group(parent);this.cooked=cooked;this.low=low;
    this.key='';this.shape='';this.nodes=new Map();
  }
  draw(pie){
    if(!pie?.placed){this.root.visible=false;return;}
    this.root.visible=true;
    const id=pie.shape.map(n=>Math.round(n*512)).join(',');
    const layers=pie.layers.join(',');
    const shapeChanged=id!==this.shape;
    if(!shapeChanged&&layers===this.key)return;
    if(shapeChanged){
      if(this.base)dispose(this.base);
      this.base=group(this.root);crustGeometry(this.base,pie,this.cooked,this.low?28:48);
      if(this.cooked&&!this.low){
        const random=rng('sourdough');
        for(let j=0;j<33;j++){
          const a=j*TAU/33,r=baseRadius*shapeAt(pie,a)*(.894+random()*.046);
          chip(this.base,Math.cos(a)*r,.094,-Math.sin(a)*r,.014+random()*.017,j%2?'#f7b755':'#9f5023');
        }
        bake(this.base);
      }
      this.shape=id;
    }
    this.key=layers;
    for(const i of ingredients){
      const mask=pie.layers[i.n],last=this.nodes.get(i.id);
      if(!shapeChanged&&last?.mask===mask)continue;
      if(last){dispose(last.obj);this.nodes.delete(i.id);}
      if(!mask)continue;
      const obj=group(this.root),rand=rng('pie/'+i.id);
      const level=i.n<2?0:i.n*.007;
      for(const s of samples){
        const spin=rand()*TAU,off=rand()*.267-.132;
        if(!(mask&s.bit))continue;
        const theta=s.angle+off+(i.n===2||i.n===4?-.152:(i.n%3)*.117);
        const r=baseRadius*shapeAt(pie,theta)*((s.band?.692:.346)+(i.n%3-1)*.052);
        const x=Math.cos(theta)*r,z=-Math.sin(theta)*r;
        if(i.n<2){
          wedge(obj,s,this.cooked,i.n===1,pie);
          if(i.n===1&&!this.low){
            const flecks=group(obj);
            if(!this.cooked)morsel(flecks,'cheese',x,.067,z,spin,.857);
            for(let j=0;j<5;j++){
              const ang=s.angle+rand()*.851-.426,r=baseRadius*shapeAt(pie,ang)*((s.band?.56:.143)+rand()*.233);
              if(this.cooked)chip(flecks,Math.cos(ang)*r,.065,-Math.sin(ang)*r,.016+rand()*.028,j%2?'#c8742d':'#ffdc84');
              else box(flecks,Math.cos(ang)*r,.071,-Math.sin(ang)*r,.022,.018,.076,pickCheese(j),rand()*6.24);
            }
          }
        }else morsel(obj,i.id,x,.068+level,z,spin,i.n===2?.993:.86,this.cooked,this.low);
      }
      bake(obj);this.nodes.set(i.id,{obj,mask});
    }
  }
  free(){dispose(this.root);}
}
export function pan(p,r=.48,hotPan=false){
  const o=group(p);
  cyl(o,0,-.024,0,r,.05,hotPan?'#694d42':rail,28);
  ring(o,0,.009,0,r*.987,.021,hotPan?'#bf8462':steel,H,0,0,28);
  return bake(o);
}
export function pieOnPan(p,pie,cooked=false,r=.426){
  const o=group(p);pan(o,r,cooked);
  const art=new PieArt(o,cooked,true);art.draw(pie);art.root.scale.setScalar(r*.904/baseRadius);
  return o;
}
export function sixSlices(p,pie,n=6){
  const a=group(p);
  const r=.372;
  circle(a,0,0,0,r+.034,'#fff0d3',.036,28);
  ring(a,0,.023,0,r+.027,.018,teal,H,0,0,28);
  for(let j=0;j<n;j++){
    const angle=TAU*j/6,part=group(a,Math.cos(angle)*.016,.063,-Math.sin(angle)*.016);
    const t=TAU/12-.017,u=angle-t,v=angle+t;
    const x=Math.cos(angle),z=-Math.sin(angle);
    face(part,[[0,0,0],[Math.cos(u)*r,0,-Math.sin(u)*r],[x*r,0,z*r],[Math.cos(v)*r,0,-Math.sin(v)*r]],'#ffbd52');
    for(const b of [u,v])rod(part,[Math.cos(b)*r,.012,-Math.sin(b)*r],[x*r,.012,z*r],.027,hot,6);
    const toppings=ingredients.filter(i=>i.n>1&&pie.layers[i.n]);
    const k=toppings[j%toppings.length]?.id||'basil';
    morsel(part,k,x*.213,.011,z*.213,j*.936,.715,true,true);
  }
  return bake(a);
}
export function carton(p,closed=false){
  const root=group(p),base=group(root),lid=group(root,0,.106,-.457),flaps=[];
  const w=.942,d=.928;
  box(base,0,.009,0,w,.031,d,boxpaper);
  box(base,0,.068,-d*.5,w,.118,.032,boxcard);
  box(base,0,.058,d*.5,w,.101,.027,boxcard);
  box(base,0,.077,d*.51,.176,.058,.026,cream);
  for(const s of [-1,1]){
    box(base,s*w/2,.066,0,.031,.118,d,boxcard);
    const tab=group(root,s*w/2,.124,0);
    box(tab,s*.091,0,0,.185,.023,d*.944,boxpaper);
    box(tab,s*.122,.014,0,.023,.01,d*.928,boxcard);
    for(const t of [-1,1])box(tab,s*.18,0,t*.319,.073,.022,.115,boxcard);
    flaps.push(bake(tab));
  }
  box(lid,0,.033,.467,.969,.032,.957,boxpaper);
  for(const s of [-1,1]){
    box(lid,s*.457,.058,.464,.046,.017,.94,red);
    box(lid,0,.058,.462+s*.449,.936,.014,.038,red);
    box(lid,s*.483,-.023,.464,.022,.117,.916,boxcard);
  }
  box(lid,0,-.004,.94,.366,.111,.021,boxcard);
  emblemPizza(lid,0,.059,.476,.269,0,-H);
  for(let i=0;i<10;i++)for(const s of [-1,1]){
    box(lid,s*.381,.052,.071+i*.088,.076,.019,.084,i%2?red:cream);
  }
  bake(base);bake(lid);
  const kit={root,lid,flaps,set(fold,amount){
    lid.rotation.x=-2.414*(1-amount);
    for(const [i,tab] of flaps.entries())tab.rotation.z=(i?1:-1)*(fold&(i+1)?3.105:.121);
  }};
  kit.set(closed?3:0,closed?1:0);return kit;
}
export function prepTool(p,key){
  const a=group(p);
  if(key==='sauce'){
    rod(a,[.168,.241,-.236],[0,.054,.003],.021,steel);
    rod(a,[.172,.253,-.246],[.26,.331,-.359],.033,wood,8);
    cyl(a,0,.042,0,.061,.066,steel,10,1.655);circle(a,0,.078,0,.09,sauce);
  }else if(key==='ball')doughBall(a,0,.053,0,.163);
  else if(key==='stretch'){
    const m=group(a);for(let j=0;j<3;j++)box(m,.031*j,0,0,.022,.009,.042,cream);
  }else if(food[key])morsel(a,key,0,.088,0,-.281,1.139);
  return bake(a);
}
