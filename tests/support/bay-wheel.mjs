import {wrap,bearing,clamp,dist,project} from '../../src/bay/math.js';
import {coast,along} from '../../src/bay/geography.js';
import {returnRoad} from '../../src/bay/rally.js';
import {highStreet} from '../../src/bay/race-guidance.js';

// Test driver only. Reads the centreline and sends the same bounded steering
// and pedal intent as a thumb. Never sets a position, speed or crossing.
export function driver(track,branch){
  const nodes=[...coast.start,...coast[branch].slice(1),...coast.end.slice(1)];
  if(track==='circuit')nodes.push(...returnRoad.slice(1),...coast.start.slice(3,8));
  let next=1;
  function target(c,ahead){
    let i=next,p=project(c,nodes[i-1],nodes[i]);
    while(i<nodes.length-1&&p.t>.999){i++;p=project(c,nodes[i-1],nodes[i]);}
    next=i;
    while(i<nodes.length-1&&dist(p,nodes[i])<ahead){ahead-=dist(p,nodes[i]);p=nodes[i++];}
    return along([p,nodes[i]],Math.min(1,ahead/Math.max(.0001,dist(p,nodes[i]))));
  }
  return c=>{
    const s=Math.abs(c.v),look=clamp(2.5+s*.562,3,14);
    const near=target(c,look),far=target(c,look+12+s*.65);
    const yaw=bearing(c,near),a=wrap(yaw-c.yaw),curvature=Math.abs(wrap(bearing(near,far)-yaw));
    const limit=clamp(Math.sqrt(88/(curvature+.025)),6.97,22);
    // The final right angle needs a held turn-in speed. Use the same town
    // advisory as the player and release the brake as the road straightens.
    const turn=track==='circuit'?highStreet(c):null;
    const pace=Math.min(limit,turn?.limit??Infinity);
    return {steer:clamp(a*(2.34+s*.113)-c.turn*.233,-1,1),gas:s<pace?1:0,
      brake:s>limit+.7?.9:turn&&s>turn.limit+.28?.82:0,slide:false,reverse:false};
  };
}
