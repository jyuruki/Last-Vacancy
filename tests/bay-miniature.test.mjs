import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {blank} from '../src/bay/save.js';
import {shellPlan} from '../src/bay/plan.js';
import {segments,place,places,paths,roadSection,coast,deckAt} from '../src/bay/geography.js';
import {dist,range} from '../src/bay/math.js';
import {mapPoint,mapWorld,mapPlane,mapGesture,alignCamera,tiltAngle,vertical,framePath} from '../src/bay/map-projection.js';
import {hitPlace,pointPin} from '../src/bay/map-overlay.js';
import {townModel,roofHeight} from '../src/bay/mini-town.js';
import {trailGeometry} from '../src/bay/miniature.js';

const near=(actual,expected,limit=.00001)=>assert.ok(Math.abs(actual-expected)<limit,actual+' vs '+expected);
const turns=[-2.86,-1.57,-.284,0,.749,2.89];
test('Miniature and labels share the camera through rotation, height, tilt, sidebar and portrait',()=>{
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,1800);
  for(const [width,height,w,h] of [[844,390,565,390],[390,844,390,456],[667,320,410,320],[1180,820,821,820]]){
    for(const pitch of [vertical,tiltAngle])for(const turn of turns){
      const v={x:51,y:7,z:25,k:3.65,pitch,turn};
      alignCamera(camera,v,w/2,h/2,width,height);
      for(const p of places){
        const pixel=mapPoint(v,p,w,h),projected=new T.Vector3(p.x,p.y,p.z).project(camera);
        near(pixel.x,(1+projected.x)*width/2);near(pixel.z,(1-projected.y)*height/2);
        near(range(mapPlane(v,pixel,w,h,p.y),p),0);
      }
    }
  }
});

test('Double tap meets the first surface on both banked roads and the suspension bridge',()=>{
  const w=545,h=390;
  let exposed=0,overlap=0;
  for(const pitch of [vertical,tiltAngle])for(const turn of turns){
    const v={x:300,y:4,z:120,k:3.4,pitch,turn};
    for(const s of segments)for(const d of [-4,0,4]){
      const [x,y,z]=roadSection(s,0)(d,0),p={x,y,z};
      const q=mapPoint(v,p,w,h),r=mapWorld(v,q,w,h);
      near(dist(mapPoint(v,r,w,h),q),0);
      if(range(p,r)<.027){exposed++;continue;}
      assert.ok(r.y>p.y,'a tap fell below the displayed surface');
      near(deckAt(r.x,r.z,r.y).y,r.y,.04);
      overlap++;
    }
  }
  assert.ok(exposed>8900);assert.ok(overlap>10);
  const v={x:341,z:114,pitch:vertical,k:3,turn:1.7};
  assert.ok(pointPin(v,{x:w/2,z:h/2},w,h).y>20);
  const low=coast.narrows[15];
  assert.ok(pointPin(v,mapPoint(v,low,w,h),w,h).y<4);
});

test('Pinch and rotation hold the line of sight on a raised deck',()=>{
  for(const pitch of [vertical,tiltAngle])for(const turn of turns){
    const v={x:place.ridge.x,y:place.ridge.y,z:place.ridge.z,k:4.22,pitch,turn};
    const a={x:254,z:204,len:155,ang:2.69},b={x:282,z:172,len:246,ang:-2.89};
    const original=mapWorld(v,a,515,400);
    mapGesture(v,a,b,515,400,original.y);
    near(dist(mapPoint(v,original,515,400),b),0);
    near(v.k,4.22*246/155);
    mapGesture(v,b,a,515,400,original.y);
    near(range(mapWorld(v,a,515,400),original),0);
  }
});

test('Fit route preserves the endpoints and every curve on narrow screens',()=>{
  for(const [w,h] of [[410,320],[375,412],[290,283],[808,744]])for(const pitch of [vertical,tiltAngle]){
    for(const p of places){
      const route=[place.home,...paths.route(place.home.enter,p.enter),p],view={pitch};
      framePath(view,route,w,h);
      for(const {x,z} of route.map(p=>mapPoint(view,p,w,h))){
        assert.ok(x>21&&x<w-21&&z>31&&z<h-31,p.id);
      }
    }
  }
});

test('Roofs and labels select their real door even when the category changes',()=>{
  const v={x:-12,z:31,k:6.3,turn:.82,pitch:tiltAngle};
  for(const p of places.filter(l=>l.w)){
    const tap=mapPoint(v,{...p,y:roofHeight(p)},612,341);
    assert.equal(hitPlace(v,tap,612,341,[]),p,p.name);
  }
  const label={x:14,z:20,w:83,d:21};
  assert.equal(hitPlace(v,{x:38,z:23},612,341,[{place:place.bridge,label}]),place.bridge);
  const tap={x:544,y:0,z:244},pin=pointPin(v,tap,612,341);
  near(range(paths.nearest(pin.tap),pin),0);
});

test('Single indexed batch shows the exterior only and stays in the 16-bit index budget',()=>{
  const h=blank().home,model=()=>townModel(h,shellPlan(h)).geometry;
  const bare=model();
  assert.ok(bare.attributes.position.count<65535);
  assert.equal(bare.index.array.BYTES_PER_ELEMENT,2);
  assert.equal(bare.groups.length,0);
  for(const a of Object.values(bare.attributes))assert.ok(a.array.every(Number.isFinite));
  assert.ok(bare.index.array.every(i=>i<bare.attributes.position.count));
  h.items=[];h.walls=[];h.floor='ink';
  assert.deepEqual(model().attributes.position.array,bare.attributes.position.array);
  h.additions.push('upper');
  const taller=model();
  assert.notDeepEqual(taller.attributes.position.array,bare.attributes.position.array);
  assert.ok(taller.attributes.position.count<65535);
  const trail=trailGeometry([place.home,place.bridge,place.ridge],2);
  assert.equal(trail.attributes.position.count,2);
  near(trail.attributes.position.getY(0),.231);
  assert.ok(trail.attributes.position.getY(1)>30);
});
