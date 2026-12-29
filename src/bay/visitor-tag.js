import {canvasMat,print,v3} from './kit.js';

// The texture can be as wide as a long name. Only the actual caption
// gets a background, so three nearby guests do not form a long banner.
const W=640,H=128,height=.254;
export function visitorTag(root,sign,name){
 const color=sign?.color||'#fff0cd',mark=sign?sign.glyph+' ':'';
 let width;
 const material=canvasMat(W,H,(c,w,h)=>{
   c.font='850 87px Bay,sans-serif';c.textAlign='center';c.textBaseline='middle';
   const chars=Array.from(name);
   let shown=mark+name;
   while(c.measureText(shown).width>w-76&&chars.length>1){
     chars.pop();shown=mark+chars.join('')+'…';
   }
   const span=Math.ceil(c.measureText(shown).width+74);
   width=span*height/H;
   c.fillStyle='#16333cf5';
   if(c.roundRect){c.beginPath();c.roundRect((w-span)/2,3,span,h-6,41);c.fill();}
   else c.fillRect((w-span)/2,3,span,h-6);
   c.fillStyle=color;c.fillText(shown,w*.5,h*.531,w-72);
 });
 const plate=print(root,material,0,2.062,0,height*W/H,height);
 plate.castShadow=false;plate.userData.width=width;
 return plate;
}

// Project the three feet-to-name distances into a common scale. Prefer
// the closest guest, raising a farther label only where it overlaps.
const point=v3();
export function spaceTags(camera,rigs){
 const queue=[];
 for(const rig of rigs.values()){
   if(!rig.root.visible||!rig.name.visible)continue;
   const data=rig.name.userData;
   point.copy(rig.root.position);point.y+=rig.name.position.y;
   point.applyMatrix4(camera.matrixWorldInverse);
   if(point.z>-.263)continue;
   data.depth=-point.z;data.x=point.x/data.depth;data.y=point.y/data.depth;
   data.w=(data.width+.036)/data.depth;data.h=(height+.027)/data.depth;
   queue.push(rig.name);
 }
 if(queue.length<2)return;
 queue.sort((a,b)=>a.userData.depth-b.userData.depth);
 for(let i=1;i<queue.length;i++){
   const obj=queue[i],a=obj.userData;
   for(let row=0;row<i;row++){
     let raise=0;
     for(let j=0;j<i;j++){
       const b=queue[j].userData;
       if(Math.abs(b.x-a.x)<(a.w+b.w)*.5&&Math.abs(a.y-b.y)<(a.h+b.h)*.5)
         raise=Math.max(raise,b.y-a.y+(a.h+b.h)*.531);
     }
     if(!raise)break;
     const dy=Math.min(.362,raise*a.depth);
     obj.position.y+=dy;a.y+=dy/a.depth;
   }
 }
}
