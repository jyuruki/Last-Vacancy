import {v3,join} from './kit.js';
import {clamp,mix} from './math.js';

const half=.753,tip=-.217,shorten=.064,bend=.127;
const up=v3(0,1,0),front=v3(0,0,1);
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const restY=.061,restX=-.043;

export function rigBow(item){
  // Give each of the baked color batches one static bend target. Shortening
  // the span as the tips recede keeps the stave and string close to length.
  for(const piece of item.children){
    const geo=piece.geometry,base=geo.attributes.position,bent=base.clone();
    for(let i=0;i<base.count;i++){
      const y=base.getY(i);
      const flex=clamp((Math.abs(y)-.119)/(half-.119))**1.66;
      bent.setY(i,y-Math.sign(y)*shorten*flex);
      bent.setZ(i,base.getZ(i)-bend*flex);
    }
    geo.morphAttributes.position=[bent];
    geo.computeBoundingSphere();
    piece.updateMorphTargets();
  }
}
export function bowShape(strength){
  const strain=clamp(strength)**2;
  const y=half-shorten*strain,z=tip-bend*strain;
  return {strain,y,z,depth:Math.sqrt(Math.max(0,half**2-y**2))-z};
}
const maxDraw=bowShape(1).depth;
// Coordinates in the knight's frame, before turning the shoulders.
export function nockPoint(pitch,draw=1){
  const high=Math.sin(pitch),advance=draw===1?0:maxDraw-bowShape(draw).depth;
  return v3(-.244,1.445-Math.max(0,high)*.083+high*advance,.065+Math.cos(pitch)*advance);
}
export function poseBow(k,h,p,move){
  const item=k.u,a=h.action,v=h.progress||0;
  const shot=a==='shot',ready=a==='nock',drawing=h.drawing;
  if(!shot)k.heldDraw=h.draw||0;
  const easeOff=shot?ease((v-.173)/.827):0;
  const recovery=shot?1-easeOff:0;
  const lift=drawing?1:recovery;
  const strength=shot?(k.heldDraw||0)*(1-ease(v/.126)):h.draw||0;
  const {strain,y,z,depth}=bowShape(strength);
  for(const piece of item.children)piece.morphTargetInfluences[0]=strain;
  const twist=-.849*lift;
  const bringing=ready?ease(v*2.53):h.nock?1:0;
  const cant=mix(.391,.251,bringing);
  // Stance turns the shoulders. Counter-rotate the bow so the shaft still
  // points at the chosen bearing, even at steep pitches and full draw.
  item.rotation.set(mix(.347*bringing,-(p.pitch||0),lift),-twist,mix(cant,-.059,lift),'YXZ');
  const grip=item.position.set(mix(.34,.094,bringing),1.046+move+.127*bringing,mix(.297,.532,bringing));
  const cheek=nockPoint(p.pitch||0).applyAxisAngle(up,-twist);
  const extended=v3(-restX,-restY,maxDraw).applyQuaternion(item.quaternion).add(cheek);
  grip.lerp(extended,lift);
  const string=v3(restX,restY,-depth).applyQuaternion(item.quaternion).add(grip);
  for(let j=0;j<2;j++){
    const point=v3(0,j?y:-y,z).applyQuaternion(item.quaternion).add(grip);
    k.strings[j].visible=true;join(k.strings[j],string,point,.0054);
  }
  const hand=v3(-.31,.964+move,.222);
  const arrow=k.arrow;
  arrow.visible=!!(drawing||h.nock||ready&&v>.21);
  arrow.position.copy(string);arrow.quaternion.copy(item.quaternion);
  if(drawing||h.nock)hand.copy(string);
  if(drawing)(k.lastAnchor??=v3()).copy(string);
  else if(!shot)k.lastAnchor=null;
  if(ready){
    const n=ease((v-.219)/.61);
    hand.lerp(v3(-.372,1.676,-.132),ease(v/.215)).lerp(string,n);
    arrow.position.copy(hand);
    const direction=v3(.113,-.944,-.162).normalize().lerp(front.clone().applyQuaternion(item.quaternion),n).normalize();
    arrow.quaternion.setFromUnitVectors(front,direction);
  }
  if(shot){
    const recoil=Math.sin(clamp(v/.49)*Math.PI);
    const follow=(k.lastAnchor||cheek).clone().add(v3(-.109*recoil,-.019*recoil,-.117*recoil));
    hand.lerp(follow,recovery);
  }
  return {L:grip.toArray(),R:hand.toArray(),twist};
}
