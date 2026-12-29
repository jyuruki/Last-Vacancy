import * as T from 'three';
import {group,box,rod,soft,blob,cyl,ring,lit,glass,bake,shadow,paint,mesh,dispose} from './kit.js';
import {clamp,mix,offset,wrap,TAU} from './math.js';
import {models,paints,seatPos} from './driving.js';
import {ramp,doorAngle,doorShape,doorPoint,shellPoint,gripPoint,bar as grips,column,shiftAngle,barAngle} from './car-fit.js';

const ink='#202932',rubber='#22242b',cream='#ffe9bc',ivory='#f8edd7',alloy='#bbc7c7',chrome='#e0eae5',orange='#eb9739',red='#c4323e',seat='#925336',H=Math.PI/2;
const flash=c=>lit(c);
const up=new T.Vector3(0,1,0);
export function ridePose(c,index,step=null,first=false,look=0){
  const m=models[c.type],finch=c.type==='finch',full=seatPos(c,index),t=step?.t??1;
  const f=finch?ramp(.179,.768,t):ramp(.384,.743,t),s=step?.side||(index?1:-1);
  const settle=ramp(finch?.31:.452,.765,t),near=ramp(0,finch?.282:.168,t);
  const yaw=step?wrap(c.yaw-s*(finch?.891:1.173)*(1-ramp(finch?.213:.379,finch?.694:.667,t))):c.yaw;
  const tilt=new T.Quaternion().setFromEuler(new T.Euler(-c.pitch*f,0,-c.roll*f));
  tilt.multiply(new T.Quaternion().setFromEuler(new T.Euler(-c.delta*.0046*f,0,-c.lean*f)));
  const v=new T.Euler().setFromQuaternion(tilt),vehicleTilt=[v.x,v.y,v.z];
  const pos={...full};
  const duck=step&&!finch?ramp(.045,.15,t)*(1-ramp(.261,.412,t)):0;
  const cross=step?.cross?1-ramp(1,1.368,t):0;
  if(cross){
    const other=seatPos(c,1-index);
    for(const key of ['x','y','z'])pos[key]=mix(pos[key],other[key],cross);
    pos.y+=.106*Math.sin(cross*Math.PI);
  }
  if(step){
    const at=step.pos,open=doorAngle(t)/1.126;
    const behind=.72+.179*ramp(.153,.225,t)-.511*ramp(.243,.391,t);
    const place=offset(c,c.yaw,s*(m.width/2+(finch?.343:.412+.118*open)),m.ahead-(finch?.136:behind),.017);
    for(const key of ['x','y','z'])pos[key]=mix(mix(at[key],place[key],near),pos[key],f);
    pos.y+=Math.sin(f*Math.PI)*(finch?.302:.082);
  }
  // Invert the actual seated transform. This also works while the actor
  // faces across the car to open a door or swings a leg over the scooter.
  const inverse=tilt.invert();
  const local=part=>{
    const p=shellPoint(c,part);
    return new T.Vector3(p.x-pos.x,p.y-pos.y,p.z-pos.z).applyAxisAngle(up,yaw-Math.PI).applyQuaternion(inverse).toArray();
  };
  const hands=[-1,1].map(side=>{
    const grip=local(gripPoint(c,m,side));
    const atWheel=index?0:step?.cross?ramp(1.238,1.38,t):finch?ramp(.349,.704,t):ramp(.522,.754,t);
    const idle=[side*mix(.303,.181,settle),mix(.872,.607,settle),mix(.077,.321,settle)];
    let reach=0,point=idle;
    if(step&&!finch&&side===-s){
      const shut=t>.481;
      reach=shut?ramp(.55,.735,t)*(1-ramp(.944,1,t)):ramp(.086,.159,t)*(1-ramp(.244,.371,t));
      point=local(doorPoint(m,s,t,shut));
    }
    return idle.map((start,i)=>mix(mix(start,grip[i],atWheel),point[i],reach));
  });
  const carFeet=finch?null:{floor:.329-m.lift,brake:!index&&c.braking?1:0};
  return {pos,yaw,first,seat:t>.175,sitFraction:settle,straddle:finch,
    bendForward:.393*duck,kneeDip:(c.type==='breaker'?.135:.071)*duck,
    stepOver:.114-Math.sin(f*Math.PI)*.317,boardSide:s,carFeet,vehicleTilt,
    headYaw:clamp(-look,-1.31,1.31),pitch:0,walk:t<.185?.54:0,phase:t*25.61,wave:0,action:0,noShadow:true,hands};
}
function tyre(p,x,y,z,r,w,rim,side,cheap=false){
  const a=group(p,x,y,z);
  cyl(a,0,0,0,r,w,rubber,cheap?9:18,1,0,H);
  if(cheap){
    cyl(a,0,0,0,r*.639,w+.019,alloy,9,1,0,H);
    return a;
  }
  for(const s of side?[side]:[-1,1]){
    const at=s*(w/2+.003);
    cyl(a,at,0,0,r*.711,.016,alloy,16,1,0,H);
    cyl(a,at+s*.011,0,0,r*.602,.018,rim===0?ivory:ink,16,1,0,H);
    if(rim===0)cyl(a,at+s*.023,0,0,r*.423,.048,chrome,12,.86,0,s*H);
    else for(let i=0;i<(rim===1?8:15);i++){
      const t=i*TAU/(rim===1?8:15);
      box(a,at+s*.024,Math.cos(t)*r*.374,Math.sin(t)*r*.374,.021,r*.515,r*(rim===1?.122:.044),rim===1?cream:alloy,0,0,t+(rim===1?.23:-.18));
    }
    cyl(a,at+s*.036,0,0,r*.187,.045,rim===1?orange:ink,9,1,0,H);
    cyl(a,at+s*.062,0,0,r*.093,.01,alloy,7,1,0,H);
  }
  return a;
}
function dial(p,x,y,z,r,top=80){
  const base=group(p,x,y,z);
  base.rotation.x=-.311;
  cyl(base,0,0,0,r,.023,chrome,22,1,H);
  cyl(base,0,0,.013,r*.916,.012,ink,22,1,H);
  for(let i=0;i<=16;i++){
    const angle=-2.083+i*.259;
    box(base,Math.sin(angle)*r*.747,Math.cos(angle)*r*.747,.024,r*.067,r*(i%2?.114:.226),.008,i>13?flash('#fa7f49'):flash('#f9e2ad'),0,-angle);
  }
  const needle=group(base,0,0,.032);
  box(needle,0,r*.278,0,.005,r*.889,.006,flash('#ff5138'));cyl(needle,0,0,.003,r*.127,.01,cream,8,1,H);
  needle.userData.max=top;return needle;
}
function steering(p,m,art){
  const a=group(p,-m.hip,m.lift+column.up,-m.ahead-column.ahead);a.rotation.x=column.pitch;
  const wheel=group(a);
  ring(wheel,0,0,0,column.radius,.023,ink,0,0,0,28);
  for(const i of [-1,1]){
    box(wheel,i*.107,.014,0,.116,.045,.033,seat,0,i*.283);
    box(wheel,i*.108,.017,.018,.071,.012,.007,alloy,0,i*.283);
  }
  box(wheel,0,-.116,0,.05,.105,.027,alloy);
  cyl(wheel,0,0,0,.065,.058,ink,12,1,H);
  cyl(wheel,0,0,.036,.036,.02,alloy,9,1,H);
  box(wheel,0,0,.048,.032,.021,.009,orange,0,.829);
  cyl(a,0,0,-.136,.034,.27,ink,7,1,H);art.wheel=wheel;
  art.dials.push(dial(p,-m.hip,m.lift+.911,-m.ahead-.703,.089,80),dial(p,-m.hip+.165,m.lift+.884,-m.ahead-.702,.062,0));
  box(p,.194,m.lift+.778,-m.ahead-.688,.361,.112,.044,ink);
  for(let i=0;i<3;i++)cyl(p,.09+i*.094,m.lift+.779,-m.ahead-.651,.026,.029,i===2?orange:alloy,10,1,H);
  rod(p,[0,m.lift+.4,.011],[0,m.lift+.55,.048],.017,alloy);blob(p,0,m.lift+.566,.048,.048,.041,.037,ink);
}
function scooter(shell,art,c,color,m){
  const r=m.wheel;
  box(shell,0,.168,-.054,.441,.093,.748,color);
  box(shell,0,.22,-.058,.381,.022,.656,rubber);
  rod(shell,[0,.178,.135],[0,.463,.446],.157,color,8);
  soft(shell,0,.496,.411,.467,.328,.801,color);
  soft(shell,0,.697,.319,.419,.167,.652,seat);
  soft(shell,0,.623,.324,.429,.053,.636,cream);
  for(const s of [-1,1]){
    rod(shell,[s*.207,.582,.222],[s*.207,.582,.735],.022,cream);
    rod(shell,[s*.123,.323,.459],[s*.123,r,.663],.031,ink);
    rod(shell,[s*.144,.621,.706],[s*.144,.704,.835],.019,alloy);
  }
  rod(shell,[-.151,.704,.835],[.151,.704,.835],.022,alloy);
  rod(shell,[.198,.254,.467],[.198,.242,.884],.058,ink,10);rod(shell,[.213,.278,.496],[.213,.275,.822],.042,alloy,10);
  box(shell,0,.529,.824,.179,.093,.043,red);box(art.brake,0,.529,.85,.179,.079,.022,flash('#ff4337'));
  box(shell,0,.42,.821,.198,.104,.013,cream);
  soft(shell,0,.58,-.426,.498,.734,.162,color,0,0,.184);
  box(shell,0,.633,-.524,.069,.579,.021,cream,0,0,.184);
  for(const s of [-1,1])cyl(shell,s*.133,.735,-.52,.049,.076,orange,8,.72,H);
  for(let i=0;i<4;i++)box(shell,0,.783-i*.053,-.562+i*.01,.089,.019,.026,ink);
  const fork=group(shell,0,0,-m.axle/2);art.fork=fork;
  for(const s of [-1,1]){
    rod(fork,[s*.081,.219,0],[s*.081,.658,.041],.021,chrome);
    rod(fork,[s*.081,.218,0],[s*.081,.402,.017],.034,ink);
  }
  soft(fork,0,.471,-.049,.221,.098,.468,color,0,0,-.098);
  const bar=group(shell,0,grips.y,grips.z);art.bar=bar;
  rod(shell,[0,.672,-.444],[0,1.116,-.285],.05,alloy);
  for(const s of [-1,1]){
    rod(bar,[0,-.058,0],[s*.346,0,0],.023,chrome);
    rod(bar,[s*.241,0,0],[s*.367,0,0],.03,rubber);
    rod(bar,[s*.19,.007,0],[s*.293,.166,-.043],.009,chrome,6);
    blob(bar,s*.298,.175,-.046,.069,.047,.023,ink);
    blob(bar,s*.298,.175,-.037,.06,.041,.023,'#a5c1ca');
  }
  cyl(bar,0,-.017,-.076,.132,.214,color,14,1,H);
  cyl(bar,0,-.017,-.187,.108,.029,cream,14,1,H);
  cyl(art.lights,0,1.096,-.493,.097,.021,flash('#ffefa3'),14,1,H);
  art.dials.push(dial(bar,0,.003,.045,.077,40));
  art.tires.push(tyre(fork,0,r,0,r,.122,c.rim,0),tyre(shell,0,r,m.axle*.5,r,.135,c.rim,0));
}
// Loft the nose and rear deck from bevelled cross sections. The cabin stays
// open between the two halves with separately hinged panels on both sides.
function metalwork(p,rows,color){
  const vertices=[],indices=[];
  for(const [z,base,top,r] of rows){
    const pts=[[-r*.82,base],[r*.82,base],[r,base+.081],[r,top-.087],[r*.916,top-.023],[r*.745,top],[-r*.745,top],[-r*.916,top-.023],[-r,top-.087],[-r,base+.081]];
    for(const [x,y] of pts)vertices.push(x,y,z);
  }
  const n=10;
  for(let i=1;i<rows.length;i++)for(let j=0;j<n;j++){
    const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;indices.push(a,b,b+n,a,b+n,a+n);
  }
  for(let i=1;i<n-1;i++){
    const last=(rows.length-1)*n;indices.push(0,i+1,i,last,last+i,last+i+1);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
  return mesh(p,geo,color,0,0,0);
}
function auto(shell,art,c,color,m){
  const small=c.type==='pippin',r=m.width/2,z=m.length/2,trim=small?cream:ink;
  const door=doorShape(m),y=door.height,front=m.ahead+.698,rear=m.ahead-.616,deck=small?.899:.676;
  const dash=-front,back=-rear;
  box(shell,0,.232,0,m.width*.91,.193,m.length*.865,ink);
  metalwork(shell,[[-z,.327,deck-.064,r*.804],[-z+.138,.295,deck+.01,r*.952],[-m.axle/2,.288,deck+.098,r*.986],[dash-.013,.228,y,r*.985]],color);
  metalwork(shell,[[back+.011,.226,y,r*.98],[m.axle/2,.269,y+.014,r],[z-.127,.286,y-.076,r*.957],[z,.344,y-.14,r*.831]],color);
  box(shell,0,m.lift+.604,dash+.002,m.width*.911,.446,.177,ink);
  box(shell,0,m.lift+.733,dash+.063,m.width*.833,.035,.118,seat);
  box(shell,0,m.lift+.788,dash-.036,m.width*.92,.107,.221,ink);
  box(shell,0,m.lift+.272,-m.ahead,.148,.214,1.187,ink);
  box(shell,0,.398,z+.012,m.width*.877,.115,.093,trim);
  box(shell,0,.39,-z-.007,m.width*.866,.108,.104,trim);
  box(shell,0,deck-.259,-z-.041,m.width*.444,.128,.032,ink);
  for(let j=0;j<3;j++)box(shell,0,deck-.291+j*.036,-z-.059,.57,.011,.014,alloy);
  box(shell,0,.573,z+.017,.448,.151,.025,cream);box(shell,0,.576,z+.036,.31,.038,.009,ink);
  box(shell,0,deck-.1,-z-.024,.077,.077,.021,chrome,0,Math.PI*.25);
  for(const s of [-1,1]){
    const x=s*m.hip;
    soft(shell,x,m.lift+.348,-m.ahead,.566,.162,.583,seat);
    soft(shell,x,m.lift+.647,-m.ahead+.201,.552,.693,.158,seat,0,0,.168);
    soft(shell,x,m.lift+1.065,-m.ahead+.27,.311,.223,.158,seat,0,0,.123);
    for(const k of [-1,1]){
      box(shell,x+.221*k,m.lift+.66,-m.ahead+.116,.028,.586,.027,cream,0,0,.168);
      rod(shell,[x+.091*k,m.lift+.938,-m.ahead+.255],[x+.091*k,m.lift+1.058,-m.ahead+.27],.016,chrome);
    }
    box(shell,s*(r-.062),.247,0,.128,.19,m.axle-.12,color);
    box(shell,s*(r-.004),.277,0,.053,.067,m.axle-.248,trim);
    // Door opens away from its driver, hinged on the front jamb.
    const a=group(shell,s*door.x,0,door.z);art.doors.push(a);
    const L=door.length;
    soft(a,0,(y+.287)/2,L/2,.107,y-.29,L,color);
    box(a,-s*.067,.702,L*.502,.067,.371,L*.931,seat);
    box(a,-s*.109,.658,L*.481,.117,.078,L*.423,ink);
    box(a,s*.041,y-.026,L/2,.04,.049,L*.985,trim);
    const {latch,pull}=door;
    box(a,s*latch.x,latch.y,latch.z,.052,.047,.198,chrome);
    box(a,s*pull.x,pull.y,pull.z,.053,.047,.182,chrome);
    for(const dz of [-.083,.083])box(a,s*(pull.x+.043),pull.y,pull.z+dz,.092,.042,.037,ink);
    box(a,s*.049,.414,L/2,.027,.027,L-.026,paint(color,.612));
    rod(a,[0,y+.007,.116],[s*.178,y+.081,.088],.029,ink);
    soft(a,s*.206,y+.108,.09,.171,.106,.144,color);
    box(a,s*.206,y+.111,.165,.132,.079,.017,'#86aaba');
    if(small){
      box(a,0,1.312,L-.041,.069,.665,.065,ink);
      box(shell,s*(r-.081),1.314,z-.399,.074,.667,.162,color,0,0,-.394);
      box(shell,s*(r-.096),1.301,1.087,.032,.514,.586,glass('#536f77'));
      box(shell,s*(r-.042),y-.099,1.278,.033,.068,.198,alloy);
      cyl(shell,s*.491,deck-.188,-z-.014,.145,.072,chrome,16,1,H);
      cyl(shell,s*.491,deck-.188,-z-.056,.119,.065,ivory,16,1,H);
      cyl(art.lights,s*.491,deck-.188,-z-.092,.119,.021,flash('#fff2b7'),14,1,H);
    }else{
      box(shell,s*.587,.606,-z-.007,.399,.115,.082,chrome,s*-.073,s*.064);
      box(art.lights,s*.587,.615,-z-.066,.341,.073,.022,flash('#fff5c7'),s*-.073,s*.064);
      box(shell,s*.163,.786,-m.axle/2,.139,.027,.519,ink,0,0,-.19);
      ring(shell,x,.989,back+.168,.247,.047,ink,0,0,0,18);
      box(shell,s*.633,.998,z-.204,.059,.183,.053,ink);
    }
    const yy=small?.775:.638;
    box(shell,s*.541,yy,z+.018,.273,.129,.079,red);
    box(art.brake,s*.541,yy,z+.067,.241,.097,.027,flash('#ff4f3e'));
    box(shell,s*.612,yy-.109,z+.038,.133,.053,.062,orange);
    box(shell,s*.493,yy-.109,z+.038,.077,.053,.062,ivory);
    cyl(shell,s*.545,.305,z,.065,.171,chrome,11,1,H);cyl(shell,s*.545,.307,z+.089,.045,.017,ink,10,1,H);
    const ty=m.wheel,fx=r-.051;
    for(const n of [-1,1]){
      art.tires.push(tyre(art.base,s*fx,ty,n*m.axle/2,ty,.201,c.rim,s));
      for(let j=0;j<=7;j++){
        const a=j*Math.PI/8+.196;
        box(shell,s*(r-.015),ty+Math.sin(a)*(ty+.056),n*m.axle/2+Math.cos(a)*(ty+.056),.153,.171,.074,small?paint(color,.77):ink,0,0,-a);
      }
    }
  }
  const h=small?1.629:1.483,diff=small?.29:.377;
  for(const s of [-1,1])rod(shell,[s*(r-.047),y-.052,dash-.145],[s*(r-.116),h,dash+diff],.044,small?color:chrome,6);
  const top=dash+diff,bottom=dash-.146;
  box(shell,0,(y+h)/2,(top+bottom)/2,m.width-.238,Math.hypot(h-y,top-bottom),.012,glass('#bee9ee'),0,0,Math.atan2(top-bottom,h-y));
  box(shell,0,h,top,m.width-.176,.068,.069,trim);
  box(shell,0,h-.063,top+.014,.182,.061,.037,ink);
  box(shell,0,h-.058,top,.026,.146,.026,ink);
  if(small){
    soft(shell,0,1.65,.502,m.width-.071,.15,1.745,cream);
    box(shell,0,1.327,z-.366,m.width-.219,.653,.03,glass('#85bac3'),0,0,-.434);
    box(shell,0,1.571,z-.428,.693,.048,.081,red);
    box(art.brake,0,1.57,z-.381,.567,.035,.022,flash('#ff4d35'));
  }else{
    soft(shell,0,1.087,z-.194,m.width*.92,.083,.164,ink);
    box(shell,0,.883,z+.007,.335,.024,.042,chrome);
  }
  steering(shell,m,art);
}
function cheapModel(p,c,color,m){
  const compact=c.type==='pippin',small=c.type==='finch',z=m.length*.5,r=m.width*.5;
  if(small){
    box(p,0,.512,.348,.423,.361,.781,color);
    box(p,0,.607,-.428,.432,.846,.163,color,0,0,.175);
    box(p,0,1.093,-.339,.624,.137,.152,alloy);
    box(p,0,.686,.289,.459,.144,.593,ink);
    for(const s of [-1,1])tyre(p,0,m.wheel,s*m.axle/2,m.wheel,.153,0,0,true);
  }else{
    box(p,0,.574,0,m.width,.605,m.length,color);
    box(p,0,.854,.077,m.width-.069,.261,m.length-.526,color);
    if(compact){
      box(p,0,1.217,.424,m.width-.225,.685,1.856,'#4a6f7b');box(p,0,1.631,.504,m.width-.135,.151,1.672,cream);
    }else box(p,0,1.129,-.354,m.width-.238,.486,.104,'#4a6f7b',0,0,.52);
    for(const s of [-1,1]){
      for(const n of [-1,1])tyre(p,s*(r-.04),m.wheel,n*m.axle/2,m.wheel,.168,0,s,true);
      box(p,s*.562,.681,-z,.279,.154,.067,ivory);box(p,s*.56,.686,z,.318,.126,.059,red);
    }
  }
  return bake(p);
}

// Keep moving meshes out of the parent batch while still baking each one.
function movingPart(o){if(o){bake(o);o.userData.mobile=true;}}
export function carArt(parent,c,detailed=true,ghost=false){
  const m=models[c.type],color=paints[c.paint]?.[1]||paints[0][1];
  const root=group(parent),base=group(root),shell=group(base);
  const art={root,base,shell,tires:[],doors:[],dials:[],lights:group(shell),brake:group(shell),material:null};
  if(!ghost)shadow(base,0,.053,m.width*1.98,m.length*1.494,.052);
  if(!detailed){
    cheapModel(shell,c,color,m);
  }else{
    if(c.type==='finch')scooter(shell,art,c,color,m);else auto(shell,art,c,color,m);
    for(const o of [...art.dials,...art.tires,...art.doors,art.wheel,art.bar,art.fork,art.lights,art.brake])movingPart(o);
    bake(shell);
  }
  if(ghost){
    art.material=new T.MeshBasicMaterial({color:'#9de0ee',transparent:true,opacity:.26,depthWrite:false});
    shell.traverse(o=>{if(o.isMesh){o.material=art.material;o.castShadow=o.receiveShadow=false;}});
  }
  art.apply=(p,steps={},night=false)=>{
    root.position.set(p.x,p.y,p.z);root.rotation.y=-p.yaw;
    base.rotation.set(p.pitch||0,0,p.roll||0,'YXZ');
    shell.rotation.x=(p.delta||0)*.0046;shell.rotation.z=p.lean||0;shell.position.y=p.lift||0;
    if(!detailed)return;
    art.brake.visible=p.braking;
    art.lights.visible=night;
    const steer=p.steer*m.turn;
    for(const [i,o] of art.tires.entries()){
      o.rotation.set(-p.spin,i%2===0&&!art.fork?-steer:0,0,'YXZ');
    }
    for(const [i,o] of art.doors.entries()){
      const step=steps?.[i?1:-1]||null;
      o.rotation.y=(i?1:-1)*doorAngle(step?.t);
    }
    if(art.wheel)art.wheel.rotation.z=shiftAngle(p.steer);
    if(art.fork){art.fork.rotation.y=-steer;art.bar.rotation.y=barAngle(p.steer,m.turn);}
    for(const needle of art.dials){
      const max=needle.userData.max;
      needle.rotation.z=2.08-clamp(max?Math.abs(p.v)*3.6/max:p.rev)*4.146;
    }
  };
  art.apply(c);
  art.free=()=>dispose(root);
  return art;
}
