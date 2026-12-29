import {group,box,blob,cyl,bake,rod,join,v3,paint} from './kit.js';
import {clamp,damp,mix} from './math.js';
import {skins,garment,longSleeves} from './people.js';
import {doughSlots,containers,baseRadius} from './pizza-plan.js';

const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const armStart=v3(),wrist=v3(),aim=v3(),joint=v3();
const rest=(s,y=.13,z=1.083)=>[s*.536,y,z,.133,s*.163];
// Local right on the pizza board or packing bench is +X.
// Negative local Z is away from the cook. Keep fingers separate at contact.
function hand(parent,s,avatar){
  const root=group(parent),palm=group(root),middle=group(root,0,-.004,-.041);
  const thumb=group(root,-s*.042,-.008,.017);
  const tone=skins[avatar.body.skin],light=paint(tone,1.149),crease=paint(tone,.884);
  const look=avatar.clothes,coated=longSleeves(look),cover=garment[look.outer||look.top]?.color||'#336c72';
  blob(palm,0,.005,0,.067,.033,.078,tone);
  blob(palm,-s*.024,-.003,.031,.046,.031,.057,tone);
  blob(palm,s*.006,0,.062,.051,.036,.034,tone);
  for(let i=0;i<4;i++){
    const x=s*(i-1.5)*.029,d=[.081,.093,.084,.065][i],r=.0146-i*.00063;
    const dx=(i-1.32)*s*.006;
    blob(palm,x,.002,-.039,r*1.1,r*1.36,.033,tone,true);
    rod(middle,[x,.004,.002],[x+dx,.006,-d*.543],r,tone,7,.929);
    rod(middle,[x+dx,.006,-d*.52],[x+dx*1.4,-.003,-d*.979],r*.94,tone,7,.89);
    blob(middle,x+dx*1.4,-.004,-d*.954,r*.838,.012,.014,tone,true);
    blob(middle,x+dx*1.35,.009,-d*.864,r*.613,.003,.011,light,true);
  }
  rod(thumb,[0,0,0],[-s*.034,-.012,-.032],.023,tone,8,.847);
  blob(thumb,-s*.034,-.012,-.032,.018,.019,.024,tone,true);
  rod(thumb,[-s*.034,-.012,-.032],[-s*.047,-.021,-.074],.0175,tone,7,.839);
  blob(thumb,-s*.047,-.021,-.074,.015,.015,.015,tone,true);
  blob(thumb,-s*.05,-.008,-.069,.01,.003,.012,light,true);
  for(const o of [palm,thumb,middle])bake(o);
  root.scale.setScalar(1.292);
  const skin=cyl(parent,0,0,0,1,1,tone,10,1.438),sleeve=cyl(parent,0,0,0,1,1,cover,10,1.327);
  const cuff=cyl(parent,0,0,0,1,1,paint(cover,.774),10,1.057);
  const band=group(parent);
  if(s===-1&&look.wrist){
    const watch=look.wrist==='watch';
    cyl(band,0,-.024,0,.069,watch?.049:.021,watch?'#c58a45':'#bf4736',12);
    if(watch){
      cyl(band,0,-.024,.063,.034,.012,'#ffc978',12,1,0,Math.PI/2);
      cyl(band,0,-.024,.071,.027,.006,'#1d3539',12,1,0,Math.PI/2);
      box(band,.006,-.023,.076,.014,.003,.003,'#fff0c1');
      box(band,0,-.034,.076,.003,.021,.003,'#fff0c1');
    }
  }else cyl(band,0,0,0,.058,.004,crease,11);
  bake(band);
  let initialized=false;
  function pose([x,y,z,curl,angle,tilt=-.138],dt,live){
    const rate=initialized&&!live?1-Math.exp(-dt*21):1;
    if(!initialized){root.position.set(x,y,z);initialized=true;}
    root.position.lerp(aim.set(x,y,z),rate);
    root.rotation.set(mix(root.rotation.x,tilt,rate),mix(root.rotation.y,angle,rate),.1*s,'YXZ');
    middle.rotation.x=damp(middle.rotation.x,-curl,30,dt);
    thumb.rotation.z=damp(thumb.rotation.z,s*curl*.784,28,dt);
    thumb.rotation.y=damp(thumb.rotation.y,-s*curl*.489,28,dt);
    wrist.set(.004*s,.001,.073).applyQuaternion(root.quaternion).add(root.position);
    // Enter from below the near edge of the work surface. Allow the arm to
    // open toward the outside of the working hand, away from the ticket.
    armStart.set(mix(wrist.x,s*.763,.685)+s*.123,.463,1.937);
    const reach=wrist.distanceTo(armStart);
    const length=coated?.184:clamp(reach*.65,.44,.686);
    joint.copy(wrist).lerp(armStart,clamp(length/reach,.24,.88));
    band.position.copy(wrist).lerp(joint,clamp(.12/Math.max(.01,wrist.distanceTo(joint))));
    join(skin,wrist,joint,.054);
    join(sleeve,joint,armStart,.091);
    aim.copy(joint).lerp(wrist,.061/wrist.distanceTo(joint));
    join(cuff,aim,joint,.096);
    band.quaternion.copy(skin.quaternion);band.rotateY(Math.PI);
  }
  return {pose};
}

export function workCursor(o){
  const pt=o.cursor||[0,0];
  const x=pt[0]*baseRadius,z=-pt[1]*baseRadius,d=Math.max(1,Math.hypot(x,z)/.733);
  return {x:x/d,z:z/d};
}
export function doughPose(o,t){
  const v=smooth(t/.235);
  return {x:doughSlots[o.slot??1]*(1-v),y:mix(-.423,.236,v)+.264*Math.sin(v*Math.PI),z:mix(1.322,.524,v)};
}
export function tabAngle(s,fraction){
  return s*mix(.121,3.105,clamp(fraction));
}
export function lidEdge(fold){
  const a=-2.414*(1-fold);
  return {z:-.457+Math.cos(a)*.934,y:.133-Math.sin(a)*.934};
}
export class WorkingHands{
  constructor(parent,avatar){
    this.root=group(parent);
    this.sides=[-1,1].map(s=>hand(this.root,s,avatar));
    this.tool='';this.age=0;this.cursor=v3();this.pull=0;
    this.closing=[0,0];
  }
  update(m,o,a,dt,toss){
    const key=o.tool,touch=a.touch,aiming=touch?.mode==='draw';
    const target=workCursor(o);
    if(key!==this.tool){
      const bin=containers.find(b=>b.id===key);
      if(bin)this.cursor.set(bin.x,.176,-bin.z);
      this.age=0;this.tool=key;
    }
    this.age+=dt;
    const sides=[rest(-1),rest(1)];
    let live=aiming;
    if(o.wanted&&m.held){
      const p=doughPose(o,this.age);
      m.held.position.set(p.x,p.y,p.z);
      m.held.rotation.set(0,0,0);m.held.visible=true;m.aim.visible=true;m.aim.position.set(0,.077,0);
      for(let i=0;i<2;i++){
        const s=i*2-1;
        sides[i]=[p.x+s*.168,p.y+.149,p.z+.073,.669,s*.579,-.352];
      }
      live=true;
    }else if(!o.pie.placed){
      this.pull=damp(this.pull,o.drawer?1:0,20,dt);
      sides[1]=[.234,-.212,1.058+this.pull*.619,1.056,.034,-.344];
      sides[0]=rest(-1,.087,.964);
    }else if(key==='stretch'){
      if(o.toss){
        const t=toss,pulse=Math.sin(t*Math.PI),reach=clamp((t-.726)/.274);
        for(let i=0;i<2;i++){
          const s=i*2-1;
          sides[i]=[s*(.236+.282*pulse),.18+.267*pulse+.232*Math.sin(Math.PI*reach),.376+.265*pulse,.154,s*.32,.232];
        }
      }else if(aiming&&o.cursor){
        const side=target.x<-.018?0:1,s=side*2-1;
        sides[side]=[target.x+s*.029,.158,target.z+.098,.14,s*.211,-.273];
        sides[1-side]=[-s*.414,.189,.533,.304,-s*.347,-.333];
      }else{
        sides[0]=rest(-1,.141,.844);sides[1]=rest(1,.139,.844);
      }
    }else if(m.held){
      const sauce=key==='sauce',erasing=a.erase;
      const r=this.cursor,soften=1-Math.exp(-dt*(aiming?65:24));
      const to=aiming?aim.set(target.x,sauce&&!erasing?.117:.175,target.z):aim.set(.642,.221,.584);
      const lift=!aiming?.119*Math.sin(Math.PI*clamp(this.age/.155)):0;
      if(aiming)r.copy(to);else r.lerp(to,soften);
      const roll=aiming?-.261:0;
      m.held.visible=!erasing;
      m.held.position.set(r.x,r.y+lift,r.z);
      m.held.rotation.set(0,sauce?-1.741:0,sauce?roll:0,'YXZ');
      m.aim.visible=aiming;
      m.aim.position.set(r.x,.158,r.z);
      if(sauce&&!erasing){
        const handle=aim.set(.208,.283,-.29).applyQuaternion(m.held.quaternion).add(m.held.position);
        sides[1]=[handle.x+.054,handle.y+.05,handle.z+.041,1.292,.577,-.246];
      }else{
        sides[1]=[r.x+.034,r.y+lift+(erasing?.016:.198),r.z+.066,erasing?.326:1.021,.456,-.517];
      }
      sides[0]=rest(-1,.143,.916);
    }
    for(let i=0;i<2;i++)this.sides[i].pose(sides[i],dt,live);
  }
  fold(box,o,a,dt){
    const live=a.touch;
    for(let i=0;i<2;i++){
      const bit=i+1,s=i*2-1;
      let pose=rest(s,.138,.731);
      const tab=live?.tab===bit;
      const goal=o.flaps&bit?1:tab?clamp(live.preview||0):0;
      this.closing[i]=damp(this.closing[i],goal,tab?46:28,dt);
      const angle=box.flaps[i].rotation.z=tabAngle(s,this.closing[i]);
      if(tab||Math.abs(this.closing[i]-goal)>.045){
        pose=[s*(.471+.152*Math.cos(angle)),.2+s*.152*Math.sin(angle),.234,.52,s*.373,-.512];
      }else if(live?.tab===3){
        const edge=lidEdge(a.fold);
        pose=[s*.297,edge.y+.092,edge.z+.054,.723,s*.046,-.285];
      }
      this.sides[i].pose(pose,dt,!!live);
    }
  }
}
