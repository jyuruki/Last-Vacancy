import {clamp,mix} from './math.js';

export const drinkTime=1.13,sipAt=.59;
export const lip=.204;
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
export const drinkingTilt=v=>smooth((v-.317)/.276)*smooth((.773-v)/.149);
const curve=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));

// The bottle's +Y axis points out through the lip. During a sip pivot
// around the lower grill of the moving helmet, solving back to the palm.
// This keeps contact even when the knight is walking and looking up.
export function drinkPose(t,v,p){
  const bob=Math.abs(Math.sin(p.phase||0))*.041*(p.walk||0)+Math.sin(t*2.1)*.004;
  const hold=smooth(v/.105)*smooth((1-v)/.115);
  const lift=smooth((v-.111)/.331)*smooth((.893-v)/.179);
  const tip=drinkingTilt(v);
  const duck=.143*hold-.127*tip;
  const pitch=mix((p.pitch||0)*.426,-.162,hold)+.623*tip;
  const theta=lift*1.142+tip*.927,side=lift*.348;
  const y=1.59+bob-duck*.38;
  const mouth=[0,y-.118*Math.cos(pitch)+.225*Math.sin(pitch),.118*Math.sin(pitch)+.225*Math.cos(pitch)];
  const forward=Math.sin(theta)*lip;
  const grip=[-Math.sin(side)*forward,mouth[1]-lip*Math.cos(theta),mouth[2]+Math.cos(side)*forward];
  const rest=[-.367,1.047+bob,.258],hip=[-.274,.915+bob-duck*.38,.142];
  const palm=curve(curve(rest,hip,hold),grip,lift);
  const arc=lift*(1-lift);
  palm[0]-=.334*arc;palm[2]+=.267*arc;
  const support=curve([.351,1.12+bob,.261],[.193,.946+bob,.237],hold);
  support[2]+=.153*lift;
  return {duck,pitch,palm,support,rx:-theta,ry:-side,scale:hold,tilt:-1.46-.69*lift};
}
