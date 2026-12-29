import {group,lit,box,soft,join,cyl,v3,bake,blob} from './kit.js';
import {clamp} from './math.js';
import {gripHeight} from './wall-grip.js';
import {skins} from './wardrobe.js';

const amber='#ffba45',rubber='#253541';
export function tapeMarks(ghost,length){
  const tape=group(ghost,0,.038,0),w=length/2;
  box(tape,0,0,0,length,.029,.169,lit(amber));
  for(let i=0;i<=length*4;i++)box(tape,-w+i*.25,.02,0,i%4?.014:.032,.009,i%4?.064:.145,lit(rubber));
  for(const s of [-1,1])box(tape,s*w,.044,0,.065,.113,.191,lit(rubber));
  bake(tape);
}

// All parts are attached to the current preview scene. The physical aim
// line ends at the nearest obstruction even for an invalid placement.
export function handMeter(person,w){
  const handle=group(person.rig),skin=skins[person.body.skin];
  soft(handle,0,.048,.031,.107,.125,.196,rubber);
  soft(handle,0,.079,.039,.114,.091,.211,amber);
  box(handle,0,.124,.017,.087,.009,.142,rubber);
  box(handle,0,.13,.039,.073,.005,.071,lit('#98f9d2'));
  for(let j=-1;j<=1;j++)box(handle,j*.02,.134,.041,.009,.004,.037,rubber);
  box(handle,0,.134,-.023,.049,.013,.026,'#d45b36');
  box(handle,0,.079,.154,.091,.064,.023,rubber);
  box(handle,0,.079,.17,.029,.029,.011,lit('#ff7359'));
  // Wrap around the base of the meter. The actual wrist still follows
  // the standard elbow solver, matching the colour of the owner's hand.
  soft(handle,-.053,.018,.011,.078,.123,.14,skin,0,.186);
  for(let i=0;i<4;i++){
    soft(handle,.001,-.014,i*.026-.028,.127,.027,.025,skin);
    soft(handle,.055,.012,i*.026-.028,.022,.064,.025,skin,0,.177);
  }
  soft(handle,-.066,.08,-.038,.039,.106,.048,skin,0,-.147);
  soft(handle,-.039,.133,-.032,.083,.036,.039,skin,0,.286);
  bake(handle);
  const ray=cyl(w.dynamic,0,0,0,.0018,1,lit('#ff9174'),5);
  const dot=blob(w.dynamic,0,0,0,.024,.024,.024,lit('#fff7c3'));
  const source=v3(),target=v3();
  return (p,wall)=>{
    handle.visible=ray.visible=dot.visible=!!wall;
    if(!wall)return;
    person.arms[0].hand.visible=false;
    const hand=gripHeight(p);
    handle.position.set(...hand);
    handle.rotation.x=-clamp(p.pitch+.12,-1,.47);
    handle.localToWorld(source.set(0,.079,.17));
    target.set(wall.x,wall.y+1.151,wall.z);
    const f=w.sight(source,target,.004,wall.id);
    dot.position.lerpVectors(source,target,clamp(f-.003));
    join(ray,source,dot.position,.0019);
  };
}
