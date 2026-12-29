import * as T from 'three';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LineArt,fishingHands} from '../src/bay/fish-art.js';
import {newLine,stepLine,drawCast,releaseCast,rodState,resetLine,hook} from '../src/bay/angling.js';
import {stands,rods,SEA} from '../src/bay/fish-data.js';
import {launch,rodOrigin} from '../src/bay/boating.js';
import {range} from '../src/bay/math.js';

const dt=1/60;
const move=(s,n,input)=>{for(let i=0;i<n;i++)stepLine(s,dt,input)};
const close=(a,b,limit=1e-6)=>assert.ok(range(a,b)<limit,JSON.stringify([a,b]));
const raised=(type='cane',n=50)=>{
 const s=newLine('harbor-'+type,'jo','head',type,stands.head);
 drawCast(s);move(s,n);return s;
};

for(const type of Object.keys(rods)){
  test(type+' • no teleport on release and gravity from the rod tip at 30, 60 and 120 Hz',()=>{
    for(const n of [1,9,55])for(const rate of [30,60,120]){
      const s=raised(type,n),tip=rodState(s).tip,from={...s.lure};
      assert.ok(releaseCast(s,n/60));
      close(s.lure,from);close(s.origin,from);
      close(rodState(s).tip,tip);
      let velocity=null,flight=0;
      while(s.phase==='air'&&flight++<230){
        const p={...s.lure};
        stepLine(s,1/rate);
        assert.ok(range(s.lure,p)*rate<42);
        if(s.phase!=='air')break;
        assert.ok(range(s.lure,s.tip)<=s.paid+.0001);
        if(s.t>.124+1/rate){
          const v=(s.lure.y-p.y)*rate;
          if(velocity!=null)assert.ok(Math.abs(rate*(v-velocity)+9.81)<1e-6);
          velocity=v;
        }
      }
      assert.equal(s.phase,'soak');close(s.lure,s.destination);
      assert.ok(Math.abs(s.lure.y-SEA)<1e-6);
    }
  });
  test(type+' • actual crank and handle meet hands through draw, sweep, winding and boat roll',()=>{
    const art=new LineArt({dynamic:new T.Group()},type);
    for(const deck of [false,true]){
      const spot=deck?rodOrigin(launch(),2):stands.head;
      const s=newLine('deck','jo','head',type,spot);
      const tilt=deck?[.054,0,-.112]:null;
      for(const phase of ['ready','draw','fight','soak'])for(let i=0;i<31;i++){
        Object.assign(s,{phase,side:i/15-1,lift:Math.sin(i*.75),t:i/60,tension:i/30,crank:i*.481});
        art.apply(s,s.t);
        const hands=fishingHands(s,tilt).map(point=>{
          const v=new T.Vector3(...point);
          if(tilt)v.applyEuler(new T.Euler(...tilt));
          return v.applyAxisAngle(new T.Vector3(0,1,0),Math.PI-s.yaw).add(s.spot);
        });
        close(hands[0],art.handle.localToWorld(new T.Vector3()));
        close(hands[1],art.reel.localToWorld(new T.Vector3(-.091,-.079,0)));
        close(art.sticks.at(-1).localToWorld(new T.Vector3(0,.5,0)),rodState(s).tip);
      }
    }
    art.free();
  });
}
test('the crank stops under automatic drag and can resume without a jump',()=>{
  const s=raised('cane');releaseCast(s,.8);move(s,85);
  assert.ok(s.spool<0);assert.equal(s.crank,0);
  move(s,25,{reel:true});const at=s.crank;assert.ok(at>0);
  while(s.phase!=='bite'&&s.life<10)stepLine(s,dt);
  assert.ok(hook(s));s.paid-=2;
  const before=s.spool;
  stepLine(s,dt);
  assert.ok(s.slip>0&&s.spool<before);assert.equal(s.crank,at);
  stepLine(s,dt,{reel:true});assert.ok(s.crank>at);
  resetLine(s);assert.equal(s.side,0);assert.equal(s.speed,0);
  close(s.lure,{...s.tip,y:s.tip.y-.633});
});
