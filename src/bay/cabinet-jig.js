import {box,cyl,group,soft,ring,lit,adjustable,join,bake,label} from './kit.js';
import {ink,oak,brass,wood,cream} from './props.js';
import {Lead,pinAt,anchor,clip,socket} from './cabinet-leads.js';

const H=Math.PI/2;
const colors=['#fa7358','#58d8e5','#ffc347'];
const navy='#203045',teal='#276662',green='#96ffd6',edge='#608680';
const symbol=(p,i,x,y,z,c)=>{
 if(!i)return ring(p,x,y,z,.037,.009,c,0,0,0,10);
 if(i===1)return box(p,x,y,z,.068,.068,.012,c,0,H*.5);
 box(p,x,y,z,.082,.024,.012,c);box(p,x,y,z,.024,.082,.012,c);
};
function slider(p,x,y,z,w,h,d,c,travel=1){
 const a=box(p,x,y,z,w,h,d,c),update=adjustable(a,travel);
 return (dx,dy,dz)=>{a.position.set(x+dx,y+dy,z+dz);update();};
}
function cable(p,i){
 const lead=new Lead(i),a=anchor(i),hole=socket(i);
 const c=colors[i];
 // Three unlike badges are legible without distinguishing the wire colours.
 cyl(p,hole.x,hole.y,.106,.129,.073,brass,12,1,H);
 cyl(p,hole.x,hole.y,.149,.112,.018,ink,12,1,H);
 ring(p,hole.x,hole.y,.159,.104,.008,lit(c),0,0,0,12);
 symbol(p,i,hole.x,hole.y,.162,lit(c));
 cyl(p,a.x,a.y,.088,.038,.085,navy,8,1,H);
 cyl(p,a.x,a.y,.124,.022,.033,c,8,1,H);
 const start=pinAt(null,i);
 const plug=group(p,start.x,start.y,start.z);
 cyl(plug,0,0,-.029,.079,.055,navy,10,1,H);
 cyl(plug,0,0,.003,.094,.046,c,10,1,H);
 cyl(plug,0,0,.023,.073,.021,lit(c),10,1,H);
 symbol(plug,i,0,0,.038,ink);
 bake(plug);plug.userData.mobile=true;
 const segments=lead.points.slice(1).map((q,k)=>{
   const body=cyl(p,0,0,0,.013,.1,c,6);
   join(body,lead.points[k],q,.013);
   const update=adjustable(body,1.4);
   return ()=>{join(body,lead.points[k],q,.013);update();};
 });
 const light=slider(p,hole.x,1.739,.081,.132,.029,.013,lit(green),.129);
 let end=start,t=0;
 return {
   set(panel){
     const to=pinAt(panel,i);
     if(to.x!==end.x||to.y!==end.y)t=.8;
     end=to;
     const connected=!!(panel?.[0]&(1<<i));
     light(0,0,connected?.012:-.043);
     plug.position.set(end.x,end.y,end.z-(connected?.027:0));
   },
   tick(dt){
     if(t<=0)return;
     t-=dt;lead.tick(end,dt);
     for(const move of segments)move();
   }
 };
}
function latch(p,i){
 const {x,y}=clip(i);
 soft(p,x,y,.124,.194,.453,.115,navy);
 box(p,x,y,.183,.092,.361,.023,brass);
 const bar=slider(p,x,y,.211,.151,.164,.048,cream,.28);
 const line=slider(p,x,y,.239,.086,.026,.011,navy,.28);
 const lamp=slider(p,x,y-.28,.148,.128,.047,.014,lit(green),.122);
 const prompt=slider(p,x,y+.276,.148,.128,.047,.014,lit('#ffe48e'),.122);
 soft(p,x,y+.276,.127,.155,.069,.072,ink);
 soft(p,x,y-.28,.127,.155,.069,.072,ink);
 return panel=>{
   const mask=panel?.[0]||0,on=!!(mask&(8<<i));
   const wired=(mask&7)===7;
   bar(0,on?-.093:.093,0);line(0,on?-.093:.093,0);
   lamp(0,0,on?.023:-.043);prompt(0,0,wired&&!on?.023:-.043);
 };
}
const pixel=[
 '     x     ',
 '    xx     ',
 '   xxx x   ',
 '  xxxx xx  ',
 ' xxxxx xxx ',
 '     x     ',
 'xxxxxxxxxxx',
 '  xxxxxxx  '
];
export function cabinetJig(p){
 const a=group(p);
 soft(a,0,1.383,-.117,1.765,1.117,.341,wood);
 box(a,0,1.383,.052,1.671,1.033,.034,teal);
 soft(a,0,1.844,.064,1.647,.184,.084,navy);
 label(a,'P I X E L   T I D E',0,1.842,.111,1.127,.149,cream,navy,0,'Headland');
 const rows=[];
 for(const side of [-1,1]){
   box(a,side*.86,1.387,.01,.049,1.089,.248,oak);
   for(let i=0;i<3;i++)box(a,side*.855,1.061+i*.354,.141,.037,.116,.022,brass);
   for(let i=0;i<6;i++)box(a,side*.469,1.166+.028*i,.079,.104,.01,.014,edge);
   const sprite=group(a,side*.667,1.835,.124);
   pixel.forEach((row,j)=>[...row].forEach((s,i)=>{
     if(s==='x')box(sprite,(i-5)*.014,(3.5-j)*.014,0,.014,.014,.01,lit(green));
   }));
   bake(sprite);sprite.userData.mobile=true;rows.push(sprite);
 }
 for(let i=-1;i<=1;i++){
   box(a,i*.391,1.739,.072,.17,.041,.029,ink);
   box(a,i*.391,1.069,.073,.206,.227,.052,navy);
   for(const x of [-1,1])box(a,i*.391+x*.126,1.069,.087,.014,.184,.028,brass);
 }
 const cords=[0,1,2].map(i=>cable(a,i)),clips=[0,1].map(i=>latch(a,i));
 bake(a);a.userData.mobile=true;
 let on=false,age=0;
 return {
   set(u,t,v,panel){
     for(const c of cords)c.set(panel);
     for(const l of clips)l(panel);
     on=panel?.[0]===31;
     for(const s of rows)s.visible=on;
   },
   tick(dt){
     for(const c of cords)c.tick(dt);
     if(on){
       age+=dt;
       rows.forEach((s,i)=>{s.position.y=1.84+Math.sin(age*9+Math.PI*i)*.017;});
     }
   }
 };
}
