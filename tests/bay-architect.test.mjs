import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,migrate,pack,unpack,recover} from '../src/bay/save.js';
import {additions,product} from '../src/bay/catalogue.js';
import {rollCatch} from '../src/bay/fish-data.js';
import {shellPlan,extension,validateLayout,moveSet,placedValid,homeSpawn,mountWall} from '../src/bay/plan.js';
import {survey} from '../src/bay/survey.js';
import {design,Draft,quote,settlePlan,revision,finishRoom,transition,refitHome,collectRepairs} from '../src/bay/construction.js';

function part(x,z,len=3,kind='wall',vertical=false,id='stud-A',y=0){
  return {id,x,z,y,vertical,len,kind,offset:0};
}
const divider=()=>part(-3.375,3.5,2.75);
test('wall art can reach the plaster, change height and stay clear of glazing, corners and stairs',()=>{
  const h=blank().home,p=shellPlan(h),eye={x:-4,z:4.7};
  for(const kind of ['print','neon','fold','lift','rail']){
    const spec=product[kind],mount=(x,z)=>mountWall(p,spec,eye,{x,z},.04);
    assert.equal(mount(-7,3),null);
    const north=mount(-7,4.48),south=mount(-7,5.99);
    assert.ok(north.z>=4.14+spec.w/2);assert.ok(south.z<=5.886-spec.w/2);
    assert.equal(north.rot,Math.PI/2);
    for(const chosen of [north,south]){
      const a={id:'wall',kind,...chosen,y:1.24};
      assert.equal(placedValid(h,a),'');
      assert.equal(validateLayout({...h,items:[a]}),'');
      assert.notEqual(placedValid(h,{...a,z:3}),'');
      assert.notEqual(placedValid(h,{...a,x:-6.957}),'');
      assert.notEqual(placedValid(h,{...a,x:-6.35}),'');
      assert.match(placedValid(h,{...a,y:2.54}),/ceiling/);
      assert.ok(placedValid({...h,items:[a]},{...a,id:'other'}));
    }
  }
  h.additions.push('upper');
  const floor=shellPlan(h),aim={x:7,z:-.68};
  const loft=mountWall(floor,product.neon,{x:4,z:-1},aim,3.26);
  assert.equal(loft.rot,-Math.PI/2);
  assert.ok(placedValid(h,{kind:'neon',...loft,y:4.36})); // the stairwell
});
const nook=(offset=0,kind='door')=>[
  {...part(-4.125,4.25,5.75,kind),offset},
  part(-1.25,5.125,1.75,'window',true,'stud-B')
];
const item=(kind,x,z,id=kind,y=.04,rot=0)=>({id,kind,x,z,y,rot});
const deskWatcher={x:-2.39,y:.04,z:2.611};

test('Every combination of the six standard upgrades has paths to all essential fixtures and exits',()=>{
  const h=blank().home;
  for(let mask=0;mask<64;mask++){
    const list=additions.filter((_,i)=>mask&(1<<i)),chosen=list.map(a=>a[0]);
    const q=quote(h,{...design(h),additions:chosen},[homeSpawn,deskWatcher]);
    assert.equal(q.error,'',chosen.join(' '));
    assert.equal(q.cost,list.reduce((s,v)=>s+v[2],0));
    const plan=shellPlan(q.h);
    assert.equal(plan.doors.some(d=>d.id==='guestRoom'),chosen.includes('upper'));
    if(plan.upper)assert.ok(plan.access.some(t=>t.y===3.26));
  }
});
test('Extensions have real bounds and access. An occupied site and a blocked rear exit fail',()=>{
  const h=blank().home;
  for(const bay of ['west','porch','garden']){
    const z=extension(bay,4.5,5);
    const q=quote(h,{...design(h),zones:[{...z,x:523,z:-88}],additions:['upper']});
    assert.equal(q.error,'');assert.equal(q.cost,3150+620);
    assert.deepEqual(q.h.zones,[z]);
    const plan=shellPlan(q.h);
    assert.ok(plan.doors.some(d=>d.id==='wing'+bay+'Door'));
    assert.ok(survey(plan).at(z.x,z.z));
  }
  for(const [bay,other] of [['west','trophy'],['porch','workshop']]){
    assert.match(quote(h,{...design(h),zones:[extension(bay,4,5)],additions:[other]}).error,/site/);
  }
  assert.match(quote(h,{...design(h),zones:[extension('garden',5,9)],additions:['research']}).error,/lab/);
  assert.ok(quote(h,{...design(h),zones:[extension('garden',5.35,5)]}).error);
});
test('Doors divide rooms for decorating and connect them for walking. Window walls block passage',()=>{
  const h=blank().home,areas=survey(shellPlan(h)).areas;
  assert.equal(areas.length,3);
  for(const k of ['wall','window'])assert.match(quote(h,{...design(h),walls:nook(0,k)}).error,/doorway/);
  const q=quote(h,{...design(h),walls:nook()});
  assert.equal(q.error,'');assert.equal(q.cost,141);
  const next=survey(shellPlan(q.h));
  assert.equal(next.areas.length,4);
  assert.notEqual(next.at(-5,5),next.at(-5,3));
  assert.ok(next.at(-5,5).area>7);
  assert.equal(quote(q.h,design(q.h),[{x:-4.125,y:.04,z:4.24}]).error,'');
  assert.match(quote(h,{...design(h),walls:nook(),additions:['upper']}).error,/swing/);
  assert.equal(quote(h,{...design(h),walls:nook(-1.125),additions:['upper']}).error,'');
});
test('Wall endpoints may join at a corner but may not cut a stair, door, bed, arch or one another',()=>{
  const h=blank().home,base={...design(h),additions:['upper']};
  for(const walls of [
    [part(6,-3,1,'wall',true)],[part(0,4.75)],[part(-4.23,-4.22,2.12)],
    [part(-1.15,-1.73,1,'wall',true)],[divider(),{...divider(),id:'stud-B'}],
    [divider(),part(-3.39,3.5,2.5,'wall',true,'stud-B')],
    [part(6.07,-2.1,1,'wall',true,'stud-B',3.22)],
    [part(-11,-1,2.25)],[{...divider(),kind:'door',offset:1.1}],
    [{...divider(),x:NaN}],[{...divider(),len:1e6}],[{...divider(),y:1.34}]
  ])assert.ok(quote(h,{...base,walls}).error,JSON.stringify(walls));
});
test('An edited room retains independent paint and light. A finish shared by two rooms costs once',()=>{
  const p=blank(),h=p.home,d=new Draft(h);
  p.cash=250;
  d.edit(v=>v.walls=nook());
  const v=d.home,areas=survey(shellPlan(v));
  for(const x of [-5,-3])assert.ok(finishRoom(v,areas.at(x,x===-5?5:-2),'paint','sage'));
  assert.ok(finishRoom(v,areas.at(-5,5),'light','off'));
  d.push(design(v));
  const q=settlePlan(p,d.start,d.data);assert.equal(q.error,'');assert.equal(q.cost,141+65);
  assert.equal(p.cash,44);assert.deepEqual(q.h.finishes,['paint:sage']);
  const loaded=unpack(pack(p,5)).home,rooms=survey(shellPlan(loaded),loaded.styles);
  assert.equal(rooms.at(-5,5).style.light,'off');assert.equal(rooms.at(-3,-2).style.paint,'sage');
  assert.equal(rooms.at(3,2).style.paint,undefined);
  assert.equal(quote(loaded,design(loaded)).pay.length,0);
});
test('A tab preview is disposable and editing after undo branches the draft',()=>{
  const h=blank().home,d=new Draft(h),preview=d.home;
  preview.additions.push('yard');preview.walls.push(divider());preview.zones.push(extension('garden',4.5,4));
  assert.equal(d.changed,false);assert.deepEqual(d.home,h);
  d.edit(v=>v.additions.push('upper'));d.edit(v=>v.walls.push(divider()));
  assert.equal(d.undo(),true);assert.deepEqual(d.home.walls,[]);assert.equal(d.redo(),true);
  assert.equal(d.undo(),true);d.edit(v=>v.additions.push('yard'));assert.equal(d.redo(),false);
  assert.deepEqual(h.additions,[]);assert.deepEqual(d.home.additions,['upper','yard']);
});
test('An owner rechecks the quoted price, occupants and revision before paying a visitor proposal',()=>{
  const p=blank(),h=p.home,d=new Draft(h);
  d.edit(v=>v.walls.push(divider()));
  const malicious={...d.data,items:[item('vase',0,0)],storage:[],finishes:['paint:sage'],cash:30000,cost:-500};
  const q=quote(h,malicious,[deskWatcher],true);
  assert.equal(q.cost,33);assert.equal(q.error,'');assert.equal(q.h.storage.length,3);assert.deepEqual(q.h.items,[]);
  assert.deepEqual(q.h.finishes,[]);assert.deepEqual(h.walls,[]);
  const late=settlePlan(p,d.start,malicious,[{x:-3.3,y:.04,z:3.49}],true);
  assert.match(late.error,/standing|move clear/);assert.equal(p.cash,95);assert.equal(p.ledger.length,0);
  p.cash=14;assert.match(settlePlan(p,d.start,malicious,[],true).error,/19 more/);
  assert.equal(p.home,h);assert.equal(p.cash,14);
  p.cash=95;assert.equal(settlePlan(p,d.start,malicious,[deskWatcher],true).cost,33);
  assert.ok(settlePlan(p,d.start,malicious,[deskWatcher],true).error);
  assert.equal(p.cash,62);assert.equal(p.ledger.length,1);assert.equal(p.stats.builds,1);
  const erase={...design(p.home),walls:[]};
  assert.match(quote(p.home,erase,[],true).error,/owner/);
  assert.equal(settlePlan(p,revision(p.home),erase).cost,0);assert.equal(p.cash,62);
});
test('Removing a room waits for everyone to leave. Visitors cannot erase rooms or paid upgrades',()=>{
  const h=blank().home;h.additions=['upper'];h.zones=[extension('west',4,5)];
  const remove={...design(h),zones:[]},at={x:-9,z:-3,y:.04};
  assert.match(quote(h,remove,[at]).error,/still in that room/);
  assert.match(quote(h,remove,[],true).error,/owner/);
  assert.match(quote(h,{...design(h),additions:[]}).error,/must stay/);
  assert.ok(quote(h,{...design(h),zones:[extension('west',6,6)]},[{x:-13,y:.04,z:-2}]).error);
  assert.equal(quote(h,remove,[]).error,'');
});
test('A rug can sit under furniture, a loose object rides a turned table, occupied seats stay put',()=>{
  const h=blank().home,table=item('table',-4,3.5),fern={...item('fern',-3.7,3.5,'plant',.52),parent:table.id};
  h.items=[table,fern,item('rug',-4,3.5)];assert.equal(validateLayout(h),'');
  const next={...table,x:3,rot:Math.PI/2},items=moveSet(h.items,table,next);
  assert.equal(items[1].x,3);assert.equal(items[1].z,3.2);assert.equal(items[1].rot,Math.PI/2);
  assert.equal(validateLayout({...h,items}),'');
  assert.match(placedValid(h,{...fern,x:-2.928}),/tabletop/);
  assert.match(placedValid(h,item('chair',-4,3.5)),/occupied/);
  const chair=item('chair',2.38,4.04);h.items.push(chair);
  const sitting={x:chair.x,z:chair.z,y:chair.y,seat:'item:'+chair.id};
  assert.match(transition(h,{...h,items},[sitting]),/seat/);
  assert.equal(validateLayout(h,[sitting]),'');
});
test('The spawn, computer, street and magic door remain reachable after furnishing',()=>{
  const h=blank().home;
  assert.match(validateLayout({...h,items:[item('chair',homeSpawn.x,homeSpawn.z)]}),/spawn/);
  assert.match(validateLayout({...h,items:[item('table',-2.44,2.425)]}),/computer/);
  for(const z of [-4.481,4.52])assert.ok(validateLayout({...h,items:[item('table',0,z)]}));
  assert.match(placedValid(h,item('print',0,1.157,'canvas',1.096)),/clear wall/);
});

test('An old house keeps paid additions and fish while incompatible furniture waits behind a full garage',()=>{
  const p=blank(),h=p.home;
  h.additions=['upper','trophy','workshop','research'];
  h.storage=Array.from({length:48},(_,i)=>({id:'box'+i,kind:'fern'}));
  const tank={...item('tank',6.08,-3.152),aquarium:{fish:[rollCatch('myfish',0,0,9000)],size:1,theme:0}};
  h.items=[item('table',-3.816,3.49),tank];
  const fixed=refitHome(p);
  assert.equal(fixed.packed,1);assert.equal(fixed.credit,0);
  assert.deepEqual(p.home.additions,h.additions);
  assert.equal(p.home.storage.length,48);
  assert.deepEqual(p.home.items,[h.items[0]]);
  assert.equal(p.home.setAside[0].aquarium.fish[0].id,'myfish');assert.equal(validateLayout(p.home),'');
  const again=unpack(pack(p,7));
  assert.equal(refitHome(again),null);
  again.home.storage.shift();assert.equal(collectRepairs(again.home),1);assert.equal(again.home.storage.length,48);
  assert.equal(collectRepairs(again.home),0);assert.deepEqual(again.home.storage.at(-1).aquarium,tank.aquarium);
  assert.equal(p.cash,95);
});
test('A fit housing bank remains identical. Damaged house data falls back, and a lost wall never refunds twice',()=>{
  const p=blank();p.home.walls=[divider()];const saved=pack(p,4);
  assert.equal(refitHome(p),null);assert.deepEqual(pack(p,4),saved);
  const broken=structuredClone(p);broken.home.walls='old';
  assert.equal(recover([saved,pack(broken,5)]).recovered,true);
  broken.home.walls=[part(6.05,-3.23,1.5,'wall',true)];broken.home.additions.push('upper');
  const old=migrate(broken);
  assert.equal(refitHome(old).credit,22);assert.equal(old.cash,117);assert.equal(refitHome(old),null);
  assert.equal(old.cash,117);assert.equal(validateLayout(old.home),'');
});
