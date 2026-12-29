import {group,bake,lit,glass,rod,face,blob} from './kit.js';
import {glassRadius,glassAngle} from './bell-spells.js';

const cyan='#91eefc',gold='#ffb65d';
const point=(angle,y,rad=glassRadius-.079)=>[Math.sin(angle)*rad,y,Math.cos(angle)*rad];

// Each facet faces the direction from which it can catch a spell.
// Fill and leading share two draws across the whole guard.
export function glassWard(parent,wide){
  const root=group(parent,0,1.225,0),leading=group(root);
  const count=wide?7:5,arc=glassAngle(wide),step=arc*2/count;
  const vertices=[],indices=[],edge=lit('#ffffff');
  for(let i=0;i<count;i++){
    const a=step*(i-(count-1)/2),b=step*.471;
    const corners=[point(a,.602),point(a+b,.417),point(a+b,-.401),point(a,-.602),point(a-b,-.401),point(a-b,.417)];
    const start=vertices.length;
    vertices.push(...corners);
    for(let j=1;j<5;j++)indices.push(start,start+j,start+j+1);
    for(let j=0;j<6;j++)rod(leading,corners[j],corners[(j+1)%6],.008,edge,4);
    for(const s of [-1,1]){
      rod(leading,point(a-b,s*.406),point(a,s*.293),.007,edge,4);
      rod(leading,point(a,s*.293),point(a+b,s*.406),.007,edge,4);
    }
    blob(leading,...point(a,.487),.026,.053,.026,edge,true);
  }
  const panes=face(root,vertices,glass(cyan),indices);
  bake(leading);
  const frame=leading.children[0];
  frame.material=frame.material.clone();
  frame.material.userData.shared=false;
  frame.material.transparent=true;frame.material.depthWrite=false;
  frame.renderOrder=1;
  root.inside=close=>{frame.material.opacity=close?.456:1;};
  let full;
  root.setFull=filled=>{
    if(filled===full)return;
    full=filled;
    const color=full?gold:cyan;
    frame.material.color.set(color);
    panes.material=glass(color);
  };
  root.setFull(false);
  return root;
}
