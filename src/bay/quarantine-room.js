import {group,box,cyl,ring,soft,blob,label,lit,bake,dispose,print,canvasMat} from './kit.js';
import {cream,wood,ink} from './props.js';
import {lanes,rails,railX,railZ,colours,targetPose,length} from './quarantine-data.js';

const H=Math.PI/2,dark='#1b2833',steel='#415766',mustard='#e5a047',ice='#87f5d1';
const spans=[[-7.118,-1.084,1],[1.096,13.216,1],[-7.118,-6.038,-1],[-4.062,-1.084,-1],[1.096,13.216,-1]];
export function officePanel(p,x,z,w,side,palette){
  const a=group(p,x,0,z,side<0?0:Math.PI);
  box(a,0,.553,.159,w,.813,.073,palette.wall);
  for(const y of [.132,.988,3.38]){
    const high=y>1;
    box(a,0,y,.182,w,high?.156:.106,.128,palette.trim);
    box(a,0,y+.021,.246,w,high?.036:.018,.007,palette.stripe);
  }
  for(let i=0;i<Math.floor(w/.444);i++){
    const u=(i-(Math.floor(w/.444)-1)*.5)*.444;
    box(a,u,.545,.198,.023,.712,.017,palette.trim);
  }
}
export function officeShell(g,w,wall){
  const a=w.fixed;
  for(const [left,right,side] of spans)w.block((right+left)/2,1.85,side*6.99,right-left,3.7,.289,wall);
  w.block(-5.05,3.163,-6.99,1.977,1.074,.289,wall);
  for(const side of [-1,1])box(a,0,3.134,side*6.987,2.22,1.11,.283,wall);
  const swatch=group(a,-2.668,1.579,-6.685);
  soft(swatch,0,0,0,1.78,.952,.094,dark);
  label(swatch,'MOTEL  TRIM',0,.263,.06,1.408,.214,cream);
  for(const [i,palette] of colours.entries()){
    const x=(i-1.5)*.381;
    box(swatch,x,-.114,.063,.318,.427,.048,palette.wall);
    box(swatch,x,-.114,.088,.339,.081,.014,palette.stripe,0,.316);
  }
  w.focus('motelTrim',-2.668,1.58,-6.524,'Motel trim',()=>g.galleryRange.decor(),{r:2.62,size:.513});
  let last=-1,panel;
  function paint(){
    const key=g.galleryRange.style().trim;
    if(last===key)return;
    last=key;
    if(panel)dispose(panel);
    panel=group(w.dynamic);
    const palette=colours[key];
    for(const [l,r,side] of spans)officePanel(panel,(l+r)/2,side*6.99,r-l,side,palette);
    for(const i of [-1,1]){
      box(panel,i*1.036,.047,3.828,.053,.012,4.668,palette.stripe);
      box(panel,i*1.036,.044,-3.582,.053,.012,5.657,palette.stripe);
      for(const j of [-1,1])box(panel,i*1.167,1.343,j*6.67,.047,2.631,.074,lit(palette.glow));
    }
    bake(panel);w.lodgePanel=panel;
  }
  paint();w.update.push(paint);
}
function card(p,shield){
  const a=group(p),material=shield?'#156e68':'#953f36',stripe=lit(shield?ice:'#ffc769');
  box(a,0,.389,0,.072,.829,.051,steel);
  soft(a,0,1.18,0,.823,.968,.053,material);
  cyl(a,0,1.884,0,.246,.046,material,12,1,H);
  box(a,0,1.487,.034,.684,.026,.01,stripe);
  for(const s of [-1,1])box(a,s*.364,1.231,.034,.023,.709,.01,stripe);
  if(shield){
    for(const angle of [0,H])box(a,0,1.192,.047,.144,.468,.015,stripe,0,angle);
    box(a,0,1.896,.027,.376,.079,.012,lit(cream));
  }else{
    ring(a,0,1.207,.039,.223,.019,cream,0,0,0,16);
    cyl(a,0,1.207,.042,.168,.01,stripe,16,1,H);
    cyl(a,0,1.207,.052,.067,.012,dark,12,1,H);
    ring(a,0,1.885,.032,.194,.02,stripe,0,0,0,16);
    for(const s of [-1,1])box(a,s*.066,1.884,.038,.087,.039,.012,lit(cream),0,s*.39);
  }
  box(a,0,.751,.036,.799,.052,.013,stripe);
  return bake(a);
}
function scoreBoard(p){
  const mat=canvasMat(768,112,()=>{},{transparent:false,depthWrite:true});
  const c=mat.map.image.getContext('2d');
  print(p,mat,-5.05,3.267,-16.758,5.214,.76);
  let prior;
  return d=>{
    const time=!d?'READY':d.t>=length?'DONE':d.t<0?'IN '+Math.ceil(-d.t):Math.ceil(length-d.t)+' s';
    const score=(d?.score||0).toString().padStart(5,'0'),key=time+score;
    if(prior===key)return;
    prior=key;c.fillStyle='#101f2a';c.fillRect(0,0,768,112);
    c.textAlign='center';c.textBaseline='middle';
    c.font='900 49px Bay,sans-serif';c.fillStyle='#ffe2a3';c.fillText('QUARANTINE',193,59,342);
    c.fillStyle=ice;c.font='900 60px Bay,sans-serif';c.fillText(score,497,59,208);
    c.fillStyle='#f29a77';c.fillText(time,680,59,149);
    mat.map.needsUpdate=true;
  };
}
export function rangeRooms(g,w){
  const sim=g.galleryRange,open=()=>sim.style().open,front=p=>(p||g.p).z>-7;
  const door=w.door('quarantineDoor',-5.05,0,-6.942,0,{name:'Quarantine range',width:1.97,height:2.63,color:'#255254',
    badge:'QUARANTINE',auto:7,trim:mustard,locked:p=>!open()&&front(p),before:()=>{
      if(!open()&&front(g.p)){sim.welcome();return false;}
    }});
  door.focus.sub=()=>open()?'Four firing stations':g.net.guest?'Host level 3':'Opens at level 3';
  const a=group(w.dynamic),f=group(a);
  box(f,-5.05,-.08,-14.801,10.096,.16,15.61,'#414d57');
  box(f,-5.05,3.815,-14.801,10.096,.143,15.61,'#263240');
  for(const [x,z,width,depth] of [[-8.59,-6.99,2.947,.262],[-10.05,-14.799,.18,15.742],[-.05,-15.333,.18,14.596],
    [-1.267,-7.589,.234,1.316],[-.602,-8.182,1.448,.234],[-5.05,-22.526,10.094,.244]]){
    box(f,x,1.868,z,width,3.736,depth,steel);w.solid(x,1.868,z,width,3.736,depth);
  }
  for(const j of [-1,1]){
    const x=-5.05+j*4.882;
    for(const y of [.217,2.979])box(f,x,y,-15.389,.084,.094,14.01,y<1?mustard:lit(ice));
    for(let i=0;i<6;i++)box(f,x,1.562,-9.94-i*2.33,.098,3.152,.138,dark);
    box(f,-5.05+j*1.402,1.359,-7.144,.104,2.694,.091,lit('#ffca68'));
    box(f,-5.05+j*2.447,.007,-9.473,3.629,.013,.038,mustard);
  }
  label(f,'OFFICE',-5.05,3.133,-7.152,2.091,.405,cream,null,Math.PI);
  for(const z of [-9.1,-13.2,-16.864,-20.521]){
    box(f,-5.05,3.666,z,9.84,.177,.191,dark);
    for(const x of [-8.14,-5.05,-1.96])box(f,x,3.557,z,2.119,.039,.097,lit('#c0e9e7'));
  }
  box(f,-5.05,3.287,-16.828,5.403,.917,.12,dark);
  const board=scoreBoard(f);
  box(f,-5.05,.439,-11.539,9.798,.875,.35,dark);
  box(f,-5.05,.891,-11.539,9.836,.074,.55,wood);
  box(f,-5.05,.786,-11.352,9.763,.037,.026,mustard);
  w.solid(-5.05,1.645,-16.878,9.894,3.29,11.181);
  for(const [i,l] of lanes.entries()){
    for(const j of [-1,1])box(f,l.x+j*.791,.011,-10.692,.073,.019,1.12,mustard);
    box(f,l.x,.012,-10.148,1.644,.02,.072,mustard);
    box(f,l.x,1.115,-11.451,.697,.399,.092,dark);
    label(f,'0'+(i+1),l.x,1.115,-11.39,.393,.285,ice);
    for(const s of [-1,1])box(f,l.x+s*.281,1.116,-11.386,.019,.301,.03,lit(mustard));
    w.focus('booth'+i,l.x,1.155,-11.328,'Booth 0'+(i+1),()=>sim.menu(i),{size:.443,r:2.293,sub:()=>sim.boothName(i)});
  }
  const carriers=[];
  for(let i=0;i<rails;i++){
    const x=railX(i),z=railZ(i);
    box(f,x,.049,z,1.438,.094,.37,dark);
    for(const n of [-1,1])box(f,x,.1,z+.126*n,1.413,.019,.017,steel);
    for(let j=0;j<4;j++)box(f,x,j*.88+.443,-22.347,1.432,.837,.136,ink);
    box(f,x,.133,-22.271,1.34,.044,.031,lit('#eb8354'));
    const carrier=group(a),turn=group(carrier);
    soft(carrier,0,.069,0,.474,.111,.291,steel);
    const red=card(turn,false),safe=card(turn,true);
    const impact=blob(turn,0,0,0,.051,.051,.016,lit('#ffffda'),true);
    carriers.push({carrier,turn,red,safe,impact});
  }
  bake(f);w.practiceBay=a;
  const animate=()=>{
    a.visible=door.t>.001||g.world===w&&g.p.z<-6.89;
    if(!a.visible)return;
    const d=sim.round,t=sim.now();
    board(d);
    for(const c of carriers)c.carrier.visible=false;
    for(const o of d?.picks||[]){
      const c=carriers[o.slot],pos=targetPose(o,t);
      c.carrier.visible=true;c.carrier.position.set(pos.x,0,pos.z);
      c.turn.position.y=pos.y;c.turn.rotation.x=pos.tilt;
      c.red.visible=!o.shield;c.safe.visible=!!o.shield;
      c.impact.visible=!!o.mark;
      if(o.mark)c.impact.position.set(...o.mark,.073);
    }
    if(!d||t>=length){
      for(const [i,c] of carriers.entries()){
        c.carrier.visible=true;c.carrier.position.set(railX(i),0,railZ(i));
        c.turn.rotation.x=-1.56;c.turn.position.y=.112;
        c.red.visible=true;c.safe.visible=c.impact.visible=false;
      }
    }
  };
  animate();w.update.push(animate);
}
