import {group,box,ring,cyl,bake,paint,label,lit,rod} from './kit.js';
import {preview,choice,swatches} from './studio.js';
import {button,line,title,bodyText,tabs,row,grid} from './interface.js';
import {art,plant,wood,pine,cream,bone,ink,brass,oak} from './props.js';
import {money} from './math.js';
import {car,models,paints,rims} from './driving.js';
import {courses,raceKey,watchTime} from './rally.js';
import {carArt} from './car-art.js';
import {Person} from './people.js';

export function showroom(fleet,w,l,p){
  if(l.id!=='auto')return;
  const g=fleet.g;
  box(p,0,.008,0,l.w-.3,.013,l.d-.3,'#777f7e');
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
    box(p,i*2.347,.019,j*2.128,2.324,.017,2.107,(i+j)%2?'#e2dabf':'#d0cec2');
  }
  for(let j=0;j<2;j++)for(const s of [-1,1]){
    box(p,0,2.39+j*.183,s*9.835,20.928,.083,.085,j?brass:pine);
    box(p,s*10.81,2.39+j*.183,0,.085,.083,19.735,j?brass:pine);
  }
  box(p,0,1.32,-9.78,8.11,2.629,.186,pine);
  label(p,'CEDAR  MOTORS',0,1.87,-9.668,6.389,.69,cream,null,0,'Headland');
  box(p,0,.552,-7.138,4.412,1.092,1.089,wood);
  box(p,0,1.103,-7.138,4.52,.113,1.224,bone);
  box(p,0,.574,-6.572,4.297,.937,.055,ink);
  for(const s of [-1,1]){
    plant(p,s*9.114,0,-8.315,1.882,oak);
    plant(p,s*9.327,0,8.101,1.477,cream);
    art(p,s*10.738,1.651,-.041,5.367,2.069,-s*Math.PI*.5,s===1?2:0);
    for(let i=0;i<5;i++){
      const x=s*(4.849+i*1.192);
      box(p,x,1.335,-9.677,1.031,1.761,.135,paints[i+(s<0?5:0)][1]);
    }
  }
  for(let j=0;j<3;j++)for(const s of [-1,1]){
    box(p,s*4.136,3.531,(j-1)*5.311,5.229,.077,.245,lit('#fff9cb'));
  }
  const clerk=new Person(p,{skin:3,hair:2},{top:'salt',bottom:'jeans',outer:'jacket'});
  clerk.root.position.set(0,.03,-8.263);clerk.root.userData.mobile=true;
  w.solid(l.x,.586,l.z-7.138,4.52,1.18,1.224,{owner:'autoDesk'});
  w.focus('autoDesk',l.x,1.092,l.z-6.511,'Cedar Motors',()=>g.motors(false),{r:3.04,size:1.342});
  for(const [i,[type,x,z,yaw,col,rim]] of [
    ['finch',0,2.789,Math.PI+.726,0,0],
    ['pippin',-6.272,-1.553,Math.PI-.561,3,1],
    ['breaker',6.272,-1.553,Math.PI+.561,2,2]
  ].entries()){
    const m=models[type],rad=i?2.643:1.662;
    cyl(p,x,.093,z,rad,.117,ink,24);ring(p,x,.161,z,rad-.104,.029,brass,Math.PI/2,0,0,24);
    const c=car('display'+i,type,{x,z,yaw},col,rim);c.y=.163;
    const a=carArt(p,c,true);a.root.userData.mobile=true;
    const key='display'+i;
    const front=z+rad;
    box(p,x,.508,front,1.721,.692,.126,pine);
    label(p,m.name,x,.594,front+.069,1.418,.358,cream,null,0,'Headland');
    label(p,money(m.cost),x,.318,front+.071,1.216,.202,bone);
    w.solid(l.x+x,.453,l.z+z,rad*1.611,.884,rad*1.591,{owner:key});
    w.solid(l.x+x,.451,l.z+front,1.725,.923,.135,{owner:key});
    const see=()=>g.motors(false,type);
    w.focus(key,l.x+x,.771,l.z+front,'Inspect '+m.name,see,{r:2.423,size:1.125,owner:key,sub:money(m.cost)});
    for(let j=1;j<8;j++){
      const v=j/4*Math.PI;
      w.focus(key+'side'+j,l.x+x+Math.sin(v)*rad*.793,1,l.z+z+Math.cos(v)*rad*.793,'Inspect '+m.name,see,{r:2.648,size:1,owner:key,sub:money(m.cost)});
    }
  }
  return true;
}
export function shopCars(fleet,rack=false,type){
  const g=fleet.g,garage=g.s.garage,keys=garage.keys,all=Object.keys(models);
  if(rack&&g.net.guest)return g.tell('These keys belong to the host · Visit Cedar Motors for your own');
  if(rack&&!all.some(k=>keys[k])){
    const p=g.open('Garage keys');p.body.append(bodyText('Buy a key at Cedar Motors on High Street. Call your vehicle home or change its paint and wheels here.'),line('Loaners','Try a Pippin or Breaker by the front path. Find three Finches at Pier Pizza.'));
    p.footer.append(button('Open map',()=>g.map(),'primary','map'));return;
  }
  const list=rack?all.filter(k=>keys[k]):all;
  type=list.includes(type)?type:list.includes(garage.active)?garage.active:list[0];
  const opts={label:money(g.s.cash),plain:true,range:type==='finch'?4.83:8.34,pitch:.211,yaw:2.407,focus:.873};
  const v=preview(g,rack?'Garage keys':'Cedar Motors',opts),p=v.panel;
  const draft={};
  for(const [i,k] of all.entries())draft[k]={...(keys[k]||{paint:[0,3,2][i],rim:i})};
  const near=button('Detail',()=>{close=!close;near.textContent=close?'Full view':'Detail';frame();},'','view');
  let close=false;
  v.buttons.append(near,button('Front',()=>v.angle(Math.PI)),button('Rear',()=>v.angle(0)));
  function frame(){
    v.aim(close?.687:.857,(type==='finch'?4.379:type==='pippin'?7.513:8.297)*(close?.615:1));
  }
  function update(){
    const m=models[type],view=draft[type],own=!!keys[type];
    frame();
    const a=carArt(null,car('preview',type,{x:0,y:0,z:0,yaw:0},view.paint,view.rim),true);
    v.set(a.root);v.tag('Drag to rotate  ·  '+m.top+' km/h');
    const scroll=p.body.scrollTop;
    p.body.replaceChildren(tabs(list.map(k=>models[k].name),list.indexOf(type),i=>{type=list[i];p.body.scrollTop=0;update();}),
      line(m.style,m.seats===1?'One seat':'Driver & passenger',null,own?'Key owned':money(m.cost)),
      title('Paint · '+paints[view.paint][0]),swatches(paints.map(v=>v[1]),view.paint,i=>{view.paint=i;update();},paints.map(v=>v[0])),
      title('Wheels'),choice(rims,view.rim,i=>{view.rim=i;update();},'row'));
    if(own){
      for(const c of Object.values(courses)){
        const best=garage.bests[raceKey(c.id,type)];
        if(best)p.body.append(line(c.name,'Personal best',null,watchTime(best.time)));
      }
    }
    if(g.net.guest)p.body.append(bodyText('Your key and paint will be waiting at your own house.'));
    p.body.scrollTop=scroll;
    const save=summon=>{
      if(!keys[type]&&!g.spend(m.cost,m.name+' key'))return;
      keys[type]={...view};
      const ok=!g.net.guest&&fleet.storeKey(type,summon||!garage.active);
      if(g.net.guest&&!garage.active)garage.active=type;
      g.save();g.close();
      if(g.net.guest)g.tell(m.name+' saved for home',2,'reward');
      else if(ok===true)g.tell(m.name+' · '+(garage.active===type?'In your garage':'Saved'),2,'reward');
      else if(ok==='paint')g.tell(m.name+' · Appearance saved',2,'reward');
      else g.tell('Key saved · Clear the bay and use your garage rack',3.1);
    };
    p.footer.replaceChildren();
    if(own){
      p.footer.append(button('Save look',()=>save(false),'','check'));
      if(rack)p.footer.append(button('Call home',()=>save(true),'primary','home'));
    }else{
      p.footer.append(button('Buy · '+money(m.cost),()=>{
        if(g.s.cash<m.cost)return g.tell('Need '+money(m.cost-g.s.cash)+' more',2,'warn');
        g.confirm('Buy '+m.name+'?',paints[view.paint][0]+' · '+rims[view.rim]+' · permanent garage key',()=>save(!g.net.guest),'Pay '+money(m.cost),()=>shopCars(fleet,rack,type));
      },'primary','steer'));
    }
  }
  update();
}
