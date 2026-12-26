import {TAU,clamp,wrap,dist,rng,shuffled,id,hash} from './math.js';

export const ingredients=[
 ['sauce','Sauce','#c32c25','Tomato sauce'],['cheese','Mozzarella','#ffe0a2','Mozzarella'],
 ['pep','Pepperoni','#cf4130'],['basil','Basil','#478a3d'],['tomato','Tomato','#ea3725'],
 ['mush','Mushroom','#dac196'],['green','Green pepper','#4fa54b'],['onion','Red onion','#c07398'],
 ['olive','Olive','#40323c'],['pine','Pineapple','#ffcc49']
].map(([id,name,color,tool],n)=>({id,name,color,tool:tool||name,n}));
export const food=Object.fromEntries(ingredients.map(i=>[i.id,i]));
const recipes=[
 ['pepperoni','Pepperoni','pep'],
 ['margherita','Margherita','basil tomato'],
 ['mushroom','Mushroom','mush'],
 ['hot','Hot honey','pep green'],
 ['island','Island time','pep pine'],
 ['garden','Garden','tomato green onion'],
 ['tide','Black tide','olive mush onion'],
 ['peaks','Three peaks','pep mush green'],
 ['capri','Capri','tomato olive basil'],
 ['sky','Red sky','pep tomato onion'],
 ['sunset','Sunset','pine onion green'],
 ['forester','Forester','basil mush onion'],
 ['odd','Odd Couple','pep','mush'],
 ['high','High tide','basil tomato','pep olive'],
 ['ferry','The ferry','mush onion','green'],
 ['tourist','Tourist','pep pine','mush olive'],
 ['north','North pier','pep mush','basil tomato'],
 ['ice','Fire & ice','green onion','pine'],
 ['side','Side street','pep olive','green mush'],
 ['sundown','Sundown','pep tomato green','basil pine'],
 ['bells','Six bells','pep onion olive','basil tomato mush'],
 ['chef','Chef’s choice','','']
];
export const LEFT=63,RIGHT=LEFT<<6,BOTH=LEFT|RIGHT;
export const eachSide=['Left','Right'];
export const allRecipes=recipes.map(([key,name,left,right])=>{
 const parts=s=>s?s.split(' '):[];
 const a=parts(left),b=parts(right??left);
 const required=ingredients.map(i=>i.n<2?BOTH:(a.includes(i.id)?LEFT:0)|(b.includes(i.id)?RIGHT:0));
 return {key,name,split:!!right,chef:key==='chef',halves:[a,b],required};
});
export const menu=Object.fromEntries(allRecipes.map(i=>[i.key,i]));
export const namedHalf=a=>a.map(k=>food[k].name).join(' + ');
export function recipeText(key){
 const r=menu[key];
 return r.chef?'Sauce, mozzarella, your own toppings':namedHalf(r.halves[0])+(r.split?'  /  '+namedHalf(r.halves[1]):'');
}
// The first pie teaches one topping and the next one teaches halves. The
// remainder is a seeded shuffle shared by the dining and delivery queues.
export function nextTicket(deck){
 if(!deck.stack?.length){
   const random=rng(deck.seed+'/'+(deck.round||0));
   const whole=shuffled(allRecipes.filter(a=>!a.split&&!a.chef).map(a=>a.key),random);
   const split=shuffled(allRecipes.filter(a=>a.split).map(a=>a.key),random);
   const order=[];
   if(!deck.round){whole.splice(whole.indexOf('pepperoni'),1);split.splice(split.indexOf('odd'),1);order.push('pepperoni','odd');}
   while(whole.length||split.length){
    if(whole.length)order.push(whole.pop());
    if(split.length)order.push(split.pop());
    if(whole.length>split.length+1&&random()>.49)order.push(whole.pop());
    if(order.length%7<2&&order.at(-1)!=='chef')order.push('chef');
   }
   if(!order.includes('chef'))order.splice(5,0,'chef');
   if(order[0]===deck.last)[order[0],order[1]]=[order[1],order[0]];
   deck.stack=order;deck.round=(deck.round||0)+1;
 }
 return deck.last=deck.stack.shift();
}
export const SPOKES=24;
export const emptyPie=()=>({placed:false,shape:Array(SPOKES).fill(.336),layers:Array(ingredients.length).fill(0),tosses:0,catches:0});
export const radii=pie=>{
  let total=0,min=2,max=0;
  for(const r of pie.shape){total+=r;min=Math.min(min,r);max=Math.max(max,r);}
  const avg=total/pie.shape.length;
  return {avg,min,max,stretched:pie.placed&&min>=.679&&avg>=.845,round:avg>=.938&&max-min<.253};
};
export const shapeAt=(pie,angle)=>{
  const f=((angle/TAU)%1+1)%1*SPOKES,i=Math.floor(f);
  return pie.shape[i%SPOKES]*(1-(f-i))+pie.shape[(i+1)%SPOKES]*(f-i);
};
export const pointsN=mask=>{
 let bits=mask&4095,n=0;while(bits){bits&=bits-1;n++;}return n;
};
export const reverse=bits=>((bits&LEFT)<<6)|((bits&RIGHT)>>6);
export function tossDough(pie,caught=false){
 if(!pie.placed||pie.layers.some(Boolean))return false;
 pie.tosses++;if(caught)pie.catches++;
 const {avg}=radii(pie);
 pie.shape=pie.shape.map((r,i)=>clamp(.754*r+.246*avg+(caught?.191:.026)+Math.cos(i*TAU/SPOKES*2+pie.tosses)*.021,.292,1.057));
 return true;
}
// A drag has to begin on dough. Pulls carry adjacent dough with them. The
// edge farthest from a finger never follows it as if it were a rubber sheet.
export function stretch(pie,from,to){
 if(!pie.placed||pie.layers.some(Boolean))return false;
 const a=Math.hypot(from.x,from.z),b=Math.hypot(to.x,to.z);
 const dir=Math.atan2(to.z,to.x),d=Math.min(b,1.197)-Math.min(a,1.197);
 if(!Number.isFinite(d)||d<.002||a>shapeAt(pie,Math.atan2(from.z,from.x))+.233)return false;
 let changed=false;
 for(let i=0;i<SPOKES;i++){
   const angle=wrap(TAU*i/SPOKES-dir);
   const weight=Math.exp(-angle*angle/.991)*.873+.095;
   const prev=pie.shape[i];
   const radius=clamp(prev+d*1.211*weight,.32,1.062);
   pie.shape[i]=radius;changed||=radius>prev+.00001;
 }
 return changed;
}
// Each half has three wedges and two radial bands. The opposed half is an
// exact half turn, including the order of the sample points in the mask.
export const samples=Array.from({length:12},(_,i)=>{
 const side=i>=6?1:0,row=Math.floor(i%6/2),band=i%2;
 const angle=(side?0:Math.PI)+(row-1)*Math.PI/3,r=band?.716:.332;
 return {i,bit:1<<i,x:Math.cos(angle)*r,z:Math.sin(angle)*r,angle,band,side,row};
});
export function brushMask(a,b=a,radius=.379){
 const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
 let cover=0;
 for(const s of samples){
   const u=clamp(((s.x-a.x)*dx+(s.z-a.z)*dz)/(len||1));
   const x=a.x+u*dx,z=a.z+u*dz;
   if(s.side===0&&x>.058||s.side===1&&x<-.058)continue;
   if((s.x-x)**2+(s.z-z)**2<radius*radius)cover|=s.bit;
 }
 return cover;
}
export function sweep(pie,key,from,to=from,erase=false){
 const layer=food[key]?.n;
 if(!Number.isInteger(layer)||!radii(pie).stretched)return false;
 const mask=brushMask(from,to,layer<2?.432:.391);
 if(!mask)return false;
 const before=pie.layers[layer];
 pie.layers[layer]=erase?before&~mask:before|mask;
 return pie.layers[layer]!==before;
}
export function sideStats(mask){
 const l=pointsN(mask&LEFT),r=pointsN(mask&RIGHT);
 return [l,r];
}
export const oriented=(r,rotated)=>rotated?r.required.map(reverse):r.required;
function check(pie,r,rotated){
 const need=oriented(r,rotated);
 const missing=[],extra=[],thin=[],counts=[];
 let cost=0,covered=0,total=0;
 for(const item of ingredients){
   const i=item.n,mask=pie.layers[i],countsHere=sideStats(mask);
   counts[i]=countsHere;
   for(const side of [0,1]){
     const n=countsHere[side],want=(r.chef&&i>=2?n>0:!!(need[i]&(side?RIGHT:LEFT)));
     const data={item:item.id,side,n};
     if(want){
       total+=6;covered+=n;cost+=Math.max(0,5-n);
       if(n<4)missing.push(data);else if(n<5)thin.push(data);
     }else if(n>0){extra.push(data);cost+=n*3+3;}
   }
 }
 const stretched=radii(pie);
 const correct=stretched.stretched&&!missing.length&&!extra.length;
 return {rotated,correct,cost,missing,extra,thin,counts,covered,total,stretch:stretched};
}
export function evaluate(pie,key){
 const r=menu[key],first=check(pie,r,false);
 if(!r.split)return first;
 const second=check(pie,r,true);
 return second.cost<first.cost?second:first;
}
export function nextStep(pie,key){
 if(!pie.placed)return 'Put the dough on the board';
 const r=evaluate(pie,key);
 if(!r.stretch.stretched)return 'Pull the dough out to the guide ring';
 if(r.extra.length){
   const first=r.extra[0];
   return 'Remove '+food[first.item].name.toLowerCase()+' on the '+eachSide[first.side].toLowerCase();
 }
 if(r.missing.length){
   const next=r.missing[0],whole=r.missing.some(a=>a.item===next.item&&a.side!==next.side);
   return (next.n?'Spread ':'Add ')+food[next.item].name.toLowerCase()+(whole?'':' on the '+eachSide[next.side].toLowerCase());
 }
 if(r.thin.length)return 'Ready · A little more '+food[r.thin[0].item].name.toLowerCase()+' for even coverage';
 return 'Ready to lift';
}
export function discovery(pie,key){
 if(key!=='chef')return key;
 return allRecipes.find(a=>!a.chef&&evaluate(pie,a.key).correct)?.key||'chef';
}
export function payment(pie,key,finish=false){
 const recipe=menu[key],state=evaluate(pie,key);
 const goodDough=state.stretch.round&&pointsN(pie.layers[0])>=11;
 const even=state.thin.length===0&&state.covered>=state.total*.853;
 const stars=state.correct?+goodDough+(+even)+(+finish):0;
 const found=discovery(pie,key);
 const split=recipe.split||recipe.chef&&pie.layers.some((mask,i)=>i>1&&sideStats(mask).includes(0)&&mask!==0);
 return {correct:state.correct,goodDough,even,finish:!!finish,stars,base:split?15:10,amount:state.correct?(split?15:10)+stars*2:0,found};
}
