import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreOptions,DEFAULTS} from '../src/bay/options.js';

test('damaged options recover independently with fresh mutable settings',()=>{
  for(const value of [null,[],false,9,'?',{audio:null,offsets:'bad',arcadePads:[],scale:'1',fps:5,shake:Infinity,render:0,ghost:'false'}]){
    const p=restoreOptions(value);
    assert.deepEqual(p,DEFAULTS);
    for(const k of ['audio','offsets','arcadePads'])assert.notEqual(p[k],DEFAULTS[k]);
  }
});
test('valid preference fields survive unrelated corruption and numeric fields obey the controls',()=>{
  const p=restoreOptions({sense:1.74,invert:true,southpaw:true,autoFire:true,stats:true,scale:70,fps:45,
    shake:-3,chase:-7,render:'low',sprint:0,effects:.33,music:2,ambience:-1,shotDelay:111,calibration:-500,
    audio:{town:{effects:1.5,music:.06,ambience:'?'},motel:{music:'loud'},bell:{effects:0},invalid:null}});
  assert.equal(p.sense,1.74);assert.equal(p.fps,45);assert.equal(p.render,'low');
  assert.ok(p.invert&&p.southpaw&&p.autoFire&&p.stats&&p.sprint);
  assert.equal(p.shake,0);assert.equal(p.chase,.5);assert.equal(p.scale,1.38);
  assert.equal(p.shotDelay,110);assert.equal(p.calibration,-150);
  assert.deepEqual(p.audio,{town:{effects:1,music:.06,ambience:0},bell:{effects:0,music:1,ambience:0}});
  assert.deepEqual(restoreOptions(p),p);
});
test('only finite coordinate pairs can reach play and cabinet controls',()=>{
  const raw={offsets:{view:[-.38,.29],use:'',main:[1,null],alt:[NaN,2],menu:42,extra:[1,2,3],tool:[-3,9]},
    arcadePads:{'claw-wide-right':{grab:[.58,.8],slide:[-1,2]},invalid:9,unknown:null}};
  const p=restoreOptions(raw);
  assert.deepEqual(p.offsets,{view:[-.38,.29],tool:[-1,1]});
  assert.deepEqual(p.arcadePads,{'claw-wide-right':{grab:[.58,.8],slide:[0,1]}});
  p.offsets.view[0]=.5;assert.equal(raw.offsets.view[0],-.38);
});