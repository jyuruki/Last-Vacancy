import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,Household,pack,unpack,recover} from '../src/bay/save.js';
import {group,dispose} from '../src/bay/kit.js';
import {start,end,result} from '../src/bay/pixel/core.js';
import {lineup,bankResult,collectResult,resultState,redeem} from '../src/bay/pixel/lineup.js';
import {collectPose,printTickets,ticketMotion} from '../src/bay/pixel/tickets.js';

const round=(spec=lineup[0],practice=false)=>{
  const r=start(spec,5,[],practice);r.score=300;r.engaged=180;
  end(r,true,'Perfect','',12);
  return {kind:'tide',record:true,...result(spec,r)};
};
test('only valid cabinet options write a personal best and no practice result can award tickets',()=>{
  for(const spec of lineup){
    const p=blank(),v=round(spec),before=structuredClone(p);
    for(const bad of [{game:'missing'},{game:['claw']},{board:'prototype'},{board:'__proto__'},{board:spec.id+'-999'},
      {practice:'false'},{practice:true},{opt:[-1]},{opt:[100]},{tickets:-2},{score:0.1},{tickets:200},{won:'true'}]){
      assert.equal(bankResult(p,{...v,...bad}),false);
    }
    assert.deepEqual(p,before);
    bankResult(p,round(spec,true));assert.equal(p.tickets,0);assert.equal(p.arcade.bests[v.board],300);
    bankResult(p,v);assert.equal(p.tickets,12);assert.equal(p.arcade.plays,1);
  }
});
test('an award becomes spendable once even with a pending write, duplicate or previous guest envelope',async()=>{
  const store=new Household('-award');store.data=blank();
  const p=store.data,v=round(),key='tide-first',guest=key+'/'+p.id;
  let complete;
  store.save=function(){
    const rev=++this.rev;
    this.tail=new Promise(resolve=>{complete=()=>{this.durable=rev;resolve(true);};});
    return this.tail;
  };
  assert.equal(resultState(store,'first'),'pending');
  for(const data of [{record:false},{xp:1},{cash:1},{parts:{copper:12}}])
    assert.equal(collectResult(store,key,{...v,...data}),false);
  assert.equal(collectResult(store,'tide-first/wrong',v),false);
  assert.equal(collectResult(store,'landing/first',v),false);
  const one=collectResult(store,guest,v),again=collectResult(store,key,v);
  assert.equal(p.tickets,12);assert.equal(resultState(store,'first'),'saving');
  store.issue='full';assert.equal(resultState(store,'first'),'blocked');
  store.issue='';complete();assert.deepEqual(await Promise.all([one,again]),[true,true]);
  assert.equal(resultState(store,'first'),'saved');assert.equal(p.arcade.plays,1);
  assert.equal(redeem(p,'shell','gift'),'');assert.equal(p.tickets,0);
  assert.ok(await collectResult(store,guest,v));assert.equal(p.tickets,0);
  const old=unpack(pack(p,8));old.receipts[guest]=1;delete old.receipts[key];
  store.data=old;assert.ok(await collectResult(store,key,v));assert.equal(old.tickets,0);
  assert.equal(resultState(store,'first'),'saved');
});
test('a damaged arcade record falls back and a prize ID cannot duplicate a box waiting for a free shelf',()=>{
  const p=blank();p.home.setAside=[{id:'old',kind:'bear'}];p.tickets=72;
  assert.ok(redeem(p,'bear','old'));assert.equal(p.tickets,72);
  const clean=pack(p,11);
  for(const bad of [{bests:{lock:3.4}},{redeemed:2},{plays:-5},{total:null,choice:1}]){
    const restored=recover([clean,pack({...p,arcade:{...p.arcade,...bad}},12)]);
    assert.equal(restored.recovered,true);assert.equal(restored.data.tickets,72);
  }
});
test('only a completed public round feeds the dispenser, once, and the strip meets the player',()=>{
  const spec=lineup[0],room=group(),m={panel:group(room),spec};
  const run={r:start(spec,42),token:'a'};
  printTickets(m,run,0);assert.ok(!m.strip);
  end(run.r,true,'',null,7);printTickets(m,run,1);assert.ok(!m.strip);
  run.r=start(spec,42,[],true);run.r.engaged=9;run.token='b';end(run.r,true,'',null,7);
  printTickets(m,run,2);assert.ok(!m.strip);
  run.r=start(spec,42);run.r.engaged=9;run.token='c';end(run.r,true,'',null,7);
  printTickets(m,run,3);
  const strip=m.strip;assert.equal(strip.amount,7);
  const hands=[[-.247,1.26,.46],[.43,1.34,.323]];
  for(let i=1;i<155;i++){
    const elapsed=i/60,t=3+elapsed;
    printTickets(m,run,t);
    const pair=collectPose(hands,m.strip,t,1.127);
    assert.deepEqual(pair[1],hands[1]);
    if(elapsed>=.9&&elapsed<1.65){
      assert.ok(strip.root.visible);
      assert.ok(Math.abs(strip.root.position.x+pair[0][0])<1e-5);
      assert.ok(Math.abs(strip.root.position.y-pair[0][1])<.01);
      assert.ok(Math.abs(strip.root.position.z-(1.127-pair[0][2]-.122))<1e-5);
    }
    assert.ok(ticketMotion(elapsed).draw<=1);
  }
  assert.ok(!m.strip);assert.equal(room.children.length,1);
  printTickets(m,run,7);assert.ok(!m.strip);dispose(room);
});
