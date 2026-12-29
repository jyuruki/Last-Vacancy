import test from 'node:test';
import assert from 'node:assert/strict';
import {Space} from '../src/bay/space.js';
import {bearing} from '../src/bay/math.js';
import {forecastArrow} from '../src/bay/bell-arrows.js';
import {clearStep} from '../src/bay/bell-sight.js';

test('at the Cinder Ward arch the bow needs more clearance than the archer’s eyes',t=>{
  const w=new Space(null,'bell');t.after(()=>w.free());
  w.solid(32.833,2.6,-10.614,1.342,5.544,1.12);
  const p=Object.freeze({x:31.86,z:-11.16,y:0,yaw:1.07,pitch:-.04});
  const e=Object.freeze({x:35.75,z:-13.3,y:0,hp:58,kind:'cantor',id:'wand'});
  assert.equal(w.sight({...p,y:1.365},{...e,y:1.184},.045),1);
  for(const draw of [.4,.75,1]){
    assert.equal(forecastArrow(w,p,draw,[e]).surface,true);
    assert.equal(clearStep(w,p,draw,[e]),'left');
  }
  const q={...p};
  w.move(q,-.723*Math.cos(q.yaw),-.723*Math.sin(q.yaw));
  q.yaw=bearing(q,e);
  assert.equal(forecastArrow(w,q,1,[e]).enemy,e);
  assert.equal(clearStep(w,p,1,[{...e,shield:true}]),'');
  w.solid(33.55,1.3,-12.07,.23,2.6,2.66);
  assert.equal(clearStep(w,p,1,[e]),'');
});

test('a sidestep needs room, footing and a firing lane clear of the attack and hazard zones',t=>{
  const w=new Space(null,'bell');t.after(()=>w.free());
  const p={x:0,y:0,z:0,pitch:0,yaw:0},e={x:0,y:0,z:-8,hp:58,kind:'cantor',id:'wand'};
  w.solid(.44,1.2,-1.33,.42,2.4,.337);
  const pool={life:1,r:.11,x:-.73,z:0};
  assert.ok(forecastArrow(w,p,1,[e]).surface);
  assert.equal(clearStep(w,p,1,[e],[pool]),'right');
  e.attack={type:'circle',r:.93,x:.8,z:0};
  assert.equal(clearStep(w,p,1,[e],[pool]),'');
  assert.equal(clearStep(w,p,1,[e],[{...pool,life:0}]),'left');
  w.land=x=>x<-.3?-1.05:0;
  assert.equal(clearStep(w,p,1,[e]),'');
  w.land=()=>0;w.solid(-1,1,0,.41,2,.81);
  assert.equal(clearStep(w,p,1,[e]),'');
});
