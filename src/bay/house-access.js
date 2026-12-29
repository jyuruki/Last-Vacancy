import {segmentBox} from './math.js';

// The editor checks the same targets the reticle uses at walking height.
const mark=(x,y,z,r=2.12,opts={})=>({x,y,z,r,...opts});
export const fixtures={
  report:mark(-6.12,.911,-4.555,2.3),
  dresser:mark(-2.265,.803,-5.045),
  wardrobe:mark(-6.01,1.239,-1.128),
  mirror:mark(-4.47,1.21,-.294,2.55,{size:.77}),
  desk:mark(-2.41,1.25,.914,2.79,{occlusion:.51}),
  radio:mark(1.98,1.06,5.438,2.418,{size:.52}),
  keyRack:mark(13.994,1.279,2.594),
  garageSwitch:mark(13.994,1.32,5.71,2.472,{id:'garageSwitch5.71'}),
  store:mark(8.046,1.14,-3.36,2.34,{id:'store-3.36',size:.66,owner:'bays',bias:.116}),
  study:mark(3.29,4.38,.83),
  forge:mark(-11.886,1.13,3,2.12,{owner:'workshop'}),
  lab:mark(11,1.35,-16.791,2.12,{owner:'research'})
};
export function fixture(w,key,title,fn){
  const {id=key,x,y,z,...opts}=fixtures[key];
  return w.focus(id,x,y,z,title,fn,opts);
}

export function visibleFrom(p,key,obstacles){
  const target=fixtures[key];
  const dx=p.x-target.x,dz=p.z-target.z;
  if(dx*dx+dz*dz>target.r*target.r)return false;
  const eye={x:p.x,z:p.z,y:p.y+1.59};
  const l=Math.min(p.x,target.x),r=Math.max(p.x,target.x);
  const t=Math.min(p.z,target.z),b=Math.max(p.z,target.z);
  const owner=target.owner||key;
  for(const v of obstacles){
    if(v.id===owner||v.x+v.w/2<l||v.x-v.w/2>r||v.z+v.d/2<t||v.z-v.d/2>b)continue;
    if(segmentBox(eye,target,v)<.999)return false;
  }
  return true;
}
