import {v3} from './kit.js';
import {el} from './interface.js';
import {forecastArrow} from './bell-arrows.js';
import {bearing,dist} from './math.js';
import {enemyDef,insideAttack} from './bell-foes.js';

// Intersect the actual camera-to-body or camera-to-reticle segment with
// a moving companion. A friend beyond the endpoint should stay solid.
export function acrossView(eye,end,loc,low=false,body=false){
  const dx=end.x-eye.x,dz=end.z-eye.z,d2=dx*dx+dz*dz;
  if(d2<.03)return false;
  const x=loc.x-eye.x,z=loc.z-eye.z;
  const t=(x*dx+z*dz)/d2;
  if(t<0||t>=1)return false;
  const side=x*dz-z*dx,r=.441+(body?.139*t:.054);
  if(side*side>r*r*d2)return false;
  const height=eye.y+(end.y-eye.y)*t-loc.y;
  return height>=-.08&&height<=(low?1.362:2.109);
}

// A view past an arch does not guarantee a clear release. Suggest a short
// sidestep only when re-aiming from there can actually reach a visible foe.
// Never change the shot, grant penetration or fire from the camera.
export function clearStep(w,p,draw,foes,hazards=[]){
  const right=Math.cos(p.yaw),south=Math.sin(p.yaw);
  let target,best=19.32;
  for(const e of foes){
    if(!e.hp||e.dormant||e.shield)continue;
    const dx=e.x-p.x,dz=e.z-p.z,d=dx*south-dz*right;
    if(d<1.42||d>=best||Math.abs(dx*right+dz*south)>enemyDef[e.kind][3]+.296)continue;
    const y=p.y+1.365+d*Math.tan(p.pitch);
    if(y<e.y-.047||y>e.y+enemyDef[e.kind][4]+.142)continue;
    if(w.sight({x:p.x,y:p.y+1.365,z:p.z},{x:e.x,y,z:e.z},.023)<.994)continue;
    best=d;target=e;
  }
  if(!target)return '';
  for(const sign of [-1,1]){
    const v={x:p.x,y:p.y,z:p.z,pitch:p.pitch};
    if(w.move(v,.723*right*sign,.723*south*sign)||Math.abs(v.y-p.y)>.38||!w.safe(v)||
       Math.abs(w.ground(v.x,v.z,v.y)-v.y)>.18)continue;
    if(hazards.some(a=>a.life>0&&dist(v,a)<a.r+.51)||
       foes.some(e=>e.hp>0&&(dist(v,e)<enemyDef[e.kind][3]+.615||e.attack&&insideAttack(e.attack,v))))continue;
    v.yaw=bearing(v,target);
    const shot=forecastArrow(w,v,draw,foes,dist(v,target)+1.25);
    if(shot.enemy===target)return sign<0?'left':'right';
  }
  return '';
}

export class BowSight{
  constructor(mode){
    this.mode=mode;
    this.point=v3();this.world=v3();
    this.node=el('div','bow-sight');
    this.node.hidden=true;mode.g.ui.hud.append(this.node);
  }
  hide(){
    if(this.node.hidden)return;
    this.node.hidden=true;
    this.mode.g.ui.hud.classList.remove('bow-held');
    this.blocked=this.shield=false;this.side='';this.nextStep=0;
  }
  draw(h,foes){
    const {g,w}=this.mode;
    if(!h?.drawing||g.panel||this.mode.swapOpen||g.cameraMode===2)return this.hide();
    // Use the actual arrow path in the current snapshot, not a ray from
    // behind the shoulder. Manual aim and assisted aim share the same sight.
    const hit=forecastArrow(w,g.p,h.draw,foes);
    const close=hit.surface&&dist(g.p,hit)<2.27;
    const obscured=hit.enemy&&w.sight(g.camera.position,hit,.024)<.995;
    this.shield=!!(hit.enemy?.shield&&!obscured);
    this.blocked=!!(close||obscured);
    if(!close||h.draw<.33){this.side='';this.nextStep=0;}
    else if(!(g.elapsed<this.nextStep)){
      this.nextStep=g.elapsed+.125;
      this.side=clearStep(w,g.p,h.draw,foes,this.mode.state.hazards);
    }
    const tone=this.blocked?'cover':this.shield?'shield':hit.high?'high':hit.enemy?'hit':'aim';
    this.world.copy(hit);
    const o=this.point.copy(hit).project(g.camera),n=this.node;
    // At a flush wall the collision can fall behind the near plane.
    const projected=o.z<=1&&o.z>=-1&&Math.abs(o.x)<.95&&Math.abs(o.y)<.93;
    const x=projected?(.5+.5*o.x)*innerWidth:innerWidth*.5;
    const y=projected?(.5-.5*o.y)*innerHeight:innerHeight*.5;
    if(n.hidden){n.hidden=false;g.ui.hud.classList.add('bow-held');}
    n.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0) translate(-50%,-50%)';
    const fill=h.draw>=.968?360:Math.round(h.draw*360);
    if(this.fill!==fill){
      n.style.setProperty('--draw',fill+'deg');this.fill=fill;
      n.classList.toggle('full',fill===360);
    }
    if(n.dataset.contact!==tone)n.dataset.contact=tone;
  }
  free(){this.hide();this.node.remove();}
}
