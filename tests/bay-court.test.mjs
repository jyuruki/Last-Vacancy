import assert from 'node:assert/strict';
import test from 'node:test';
import {bearing,offset,wrap,dist,range,rng} from '../src/bay/math.js';
import {court,hoops,rack,liveActor,inside,rimSide,valueAt,attackingHoop,newBall,fireBall,ballSpeed,ballStep,sweptMake,sweptReach} from '../src/bay/court-physics.js';
import {shotTime,halfWindow,startShot,shoot,finishChoice,beginFinish,finishPose,releaseFinish,footwork,context,blockAt,blockHands,shotMotion,velocity} from '../src/bay/court-skill.js';
import {Court,newCourt,recordBasket,points,passTarget,stickPose,athletePose} from '../src/bay/court-game.js';

const player=(id='a')=>({id,name:'Cook '+id,x:53,y:court.y,z:32.8,vx:0,vz:0,yaw:0,space:'town',pitch:0});
const place=(p,h,d,x=0)=>{p.x=h.x+x;p.z=h.z+d*h.dir;p.yaw=bearing(p,h);return p;};
function fromRack(){
 const made=[],events=[],s=newCourt(),game=new Court(s,{fx:e=>events.push(e),make:e=>made.push(e)});
 const a={...player(),x:rack.x+.493,z:rack.z},b=player('b'),players=[a];
 const tick=t=>{for(let n=0;n<Math.round(60*t);n++)game.tick(1/60,players);};
 const use=(p,type,data={})=>game.interact(p,{...data,type});
 const success=(p,type,data)=>{const r=use(p,type,data);assert.equal(r.ok,true,r.reason||type);return r.data;};
 tick(.1);success(a,'grab');
 const take=(p,offset=0)=>{
   const act=success(p,'gather',{mobile:true});
   tick(act.point+offset*act.window);
   return success(p,'release',{held:act.point+offset*act.window});
 };
 return {a,b,s,players,made,events,game,tick,use,success,take};
}
function fly(shot,dt=1/60){
 const b=fireBall(newBall(),shot.start,shot.velocity,shot.spin);
 const events=[];
 for(let t=0;t<4;t+=dt){
   ballStep(b,dt,e=>events.push(e.kind));if(b.landed)break;
 }
 return {b,events,goals:events.filter(e=>e==='goal').length};
}
test('Court dimensions, corner threes, arc boundaries, overhead and directional crossings',()=>{
 assert.equal(court.rim,.238);assert.equal(court.ball,.12);
 for(const h of hoops){
   assert.equal(h.y-court.y,3.04);
   const p=player();
   assert.equal(valueAt(place(p,h,6.75),h),2);
   assert.equal(valueAt(place(p,h,6.8),h),3);
   assert.equal(valueAt(place(p,h,-1.41,6.571),h),2);
   assert.equal(valueAt(place(p,h,-1.41,6.662),h),3);
   assert.equal(valueAt(place(p,h,1.81,6.568),h),3);
   const top={...h,y:5,x:h.x-.3},bottom={...h,y:1.228,x:h.x+.3};
   assert.ok(sweptMake(top,bottom,h));assert.ok(!sweptMake(bottom,top,h));
   assert.ok(!sweptMake({...top,x:h.x+2},bottom,h));
 }
});
test('Continuous rim, glass, floor, net and fence collisions resolve at 30, 60 and 120 Hz',()=>{
 for(const dt of [1/30,1/60,1/120]){
   for(const h of hoops){
     const p=player();
     for(const d of [1.5,4.5,6.832,10,21]){
       place(p,h,d);
       const shot=startShot(p,0,true);
       assert.equal(shot.goal,h.i);
       const result=fly(shoot(p,shot,shot.point),dt);
       assert.equal(result.goals,1,'clean '+d+'m shot');
       assert.ok(result.b.landed);
       p.yaw+=.293;
       const miss=fly(shoot(p,shot,shot.point),dt);
       assert.equal(miss.goals,0,'misaligned at '+d);
     }
     for(const [x,y,z,velocity,kind] of [
       [h.x,6.23,h.z,{x:0,y:-132,z:0},'goal'],
       [h.x+.238,6.23,h.z,{x:0,y:-132,z:0},'rim'],
       [h.x+.632,3.627,h.z+2*h.dir,{x:0,y:0,z:-161*h.dir},'glass'],
       [55,1.237,35,{x:0,y:-127,z:0},'floor'],[60,1.855,32,{x:238,y:0,z:0},'fence']
     ]){
       const ball=fireBall(newBall(),{x,y,z},velocity);
       const events=[];
       for(let j=0;j<.089/dt;j++)ballStep(ball,dt,f=>events.push(f.kind));
       assert.equal(events[0],kind);assert.ok(inside(ball));assert.ok(ball.y>=court.y+court.ball-.0001);
     }
   }
 }
});
test('Reach sweep covers a fast-moving arm between updates and rolling shots eventually stop in bounds',()=>{
 assert.ok(sweptReach({x:2,y:4,z:5},{x:5,y:3,z:4},{x:4,y:4,z:4},{x:4,y:3,z:4.58},.29));
 const random=rng('floor');
 for(let j=0;j<46;j++){
   const b=fireBall(newBall(),{x:53,y:1+random()*7,z:38},{x:(random()-.5)*53,y:random()*16,z:(random()-.5)*61},11);
   for(let i=0;i<2400&&!b.rest;i++){
     ballStep(b,1/60);
     assert.ok(inside(b,-.119)&&b.y>court.y+.119&&b.y<44);
   }
   assert.ok(b.rest);
 }
});
test('Measured release timestamps retain distance and mobile windows including samples between render frames',()=>{
 assert.deepEqual([1.5,4.5,7,20].map(halfWindow),[.09,.054,.036,.022]);
 assert.ok(shotTime(7).window>shotTime(7,false).window);
 const h=hoops[0],a=place(player(),h,7);
 const act=startShot(a,12,true);
 const early=shoot(a,act,act.point-2.71*act.window);
 const late=shoot(a,act,act.point+2.71*act.window);
 const clean=shoot(a,act,act.point);
 assert.equal(early.timing,'Early');assert.equal(late.timing,'Late');assert.equal(clean.timing,'Pure');
 assert.ok(early.peak>clean.peak&&clean.peak>late.peak);
 assert.equal(fly(early).goals,0);assert.equal(fly(late).goals,0);
 for(const dt of [1/24,1/30,1/60,1/90,1/120]){
   const v=shoot(a,act,act.point+.003);assert.equal(v.timing,'Pure');assert.equal(fly(v,dt).goals,1);
 }
});
test('A pull-up, side-step and fade are different. Stopping and reversing take real distance',()=>{
 const p={...player(),vz:-6.1};
 assert.equal(shotMotion(p),'pullup');
 const first=p.vz;
 footwork(p,{x:0,y:-1,sprint:true},1/60);
 assert.ok(p.vz>first&&p.vz< -5.2);
 const initial=p.z;
 for(let i=0;i<25;i++){footwork(p,{x:0,y:0},1/60);p.z+=p.vz/60;}
 assert.equal(p.vz,0);assert.ok(initial-p.z>.872);assert.equal(shotMotion(p),'plant');
 assert.equal(shotMotion(p,{fast:true}),'pullup');
 p.vx=2;assert.equal(shotMotion(p),'drift');p.vz=2.63;assert.equal(shotMotion(p),'fade');
});
test('All running finishes use reachable, distinct release paths at both ends. Dunks require real approach speed and distance',()=>{
 for(const h of hoops){
   for(const [x,d,mode,v] of [[0,1.3,'dunk',5],[.74,1.16,'roll',3],[0,.8,'scoop',2],[1.33,1.718,'bank',3],[.31,-.4,'reverse',4],[.5,3.39,'floater',3]]){
     const p=place(player(),h,d,x);p.vz=-v*h.dir;
     if(mode==='reverse')p.yaw=h.dir>0?0:Math.PI;
     const c=finishChoice(p,mode==='dunk'?'dunk':'layup',{pressure:0});
     assert.equal(c.motion,mode);
     const act=beginFinish(p,c,0,{pressure:0});
     const end=finishPose(act,act.release);
     if(mode==='dunk')assert.ok(end.ball.y>h.y+.238&&end.jump>1.01);
     const result=fly(releaseFinish(act,{pressure:0},712));
     assert.equal(result.goals,1,mode+' on '+h.name);
     if(mode==='bank')assert.equal(result.events[0],'glass');
   }
   for(const d of [.887,1.34,1.93]){
     const p=place(player(),h,d);
     assert.ok(!finishChoice(p,'dunk').ok);p.vz=-4*h.dir;
     assert.equal(finishChoice(p,'dunk').ok,d===1.34);
   }
 }
});
test('Idle dribble, switch, shield, early fake, committed fake, pivot, return, duplicate release and one credit',()=>{
 const {s,a,tick,use,success,events,made,take}=fromRack();
 const h=hoops[0];place(a,h,7.261);tick(1.35);
 assert.ok(events.some(e=>e.type==='bounce'));
 a.vx=-2.3;tick(1.12);assert.equal(s.dribble.hand,-1);
 a.vx=0;success(a,'shield',{on:true});assert.ok(s.dribble.shield);
 success(a,'gather');tick(.13);success(a,'cancel',{held:.139});tick(.296);assert.ok(!s.pivot);
 success(a,'gather');tick(.28);success(a,'fake',{held:.28});tick(.281);assert.ok(s.pivot);
 assert.equal(use(a,'finish',{dunk:false}).ok,false);
 const result=take(a);assert.equal(result.timing,'Pure');assert.ok(!use(a,'release',{held:.538}).ok);
 success(a,'call');tick(5.661);
 assert.equal(s.owner,a.id);assert.equal(made.length,1);assert.equal(points(s.board[0]),3);assert.equal(s.board[1].threes,0);
 const p={stats:{shots:0,longest:0}};
 assert.ok(recordBasket(p,{basket:made[0]}));assert.equal(p.stats.shots,1);assert.ok(p.stats.longest>7.26);
});
test('Exclusive pickup, handoff, lead pass, contested shot, block, possession loss on exit and rack recovery',()=>{
 const {s,a,b,players,game,events,tick,use,success}=fromRack();
 const h=hoops[0];place(a,h,6.55);place(b,h,5.46);b.yaw=Math.PI;
 players.push(b);tick(.127);
 assert.ok(!use(b,'grab').ok);assert.equal(passTarget(a,players).id,b.id);
 success(a,'pass');assert.equal(s.owner,b.id);
 place(a,h,9.662);success(b,'pass');tick(.737);assert.equal(s.owner,a.id);
 assert.ok(!use(b,'reset').ok);
 place(b,h,8.952);b.yaw=Math.PI;
 const normal=context(a,h,players,s.guard,s.t);
 success(b,'jump');tick(.33);
 const pressure=context(a,h,players,s.guard,s.t);assert.ok(pressure.pressure>normal.pressure);
 assert.ok(athletePose(s,b).pos.y>court.y+.43);
 success(a,'drop');
 const old=blockHands(b,s.guard[b.id],s.t)[0];
 fireBall(s.ball,{...old,z:old.z+.327},{x:0,y:1,z:-36});
 tick(.052);
 assert.ok(events.some(e=>e.type==='block'));
 tick(1.94);game.rack();Object.assign(a,{x:rack.x+.81,z:rack.z});success(a,'grab');
 game.leave(a.id);assert.equal(s.owner,'');assert.equal(s.mode,'loose');
 Object.assign(b,{x:rack.x+.822,z:rack.z});success(b,'reset');assert.equal(s.mode,'rack');
});

test('A clean launch has a fair window at each distance on either hand, with independent horizontal aim',()=>{
 for(const h of hoops)for(const hand of [-1,1])for(const d of [1.5,3,4.5,6.75,7,9,12,16,21]){
   const p=place(player(),h,d*.97,d*.243);
   for(const mobile of [true,false]){
     const action=startShot(p,0,mobile);
     for(const q of [-.74,-.41,.06,.43,.74]){
       const shot=shoot(p,action,action.point+action.window*q,{hand});
       assert.equal(fly(shot).goals,1,h.name+' '+d+' m, '+hand+' timing '+q);
     }
     const wide=shoot({...p,yaw:p.yaw+hand*.309},action,action.point,{hand});
     assert.equal(wide.timing,'Pure');assert.equal(fly(wide).goals,0);
   }
 }
});
test('A full local touch between two renders keeps its duration and only one release, remote timestamps remain bounded',()=>{
 const {game,s,a,success,use,tick,made}=fromRack();
 place(a,hoops[0],7.021);tick(.35);game.io.now=()=>42.522;
 game.io.local=a.id;
 const v=success(a,'gather',{token:83,mobile:true});
 assert.equal(success(a,'release',{token:83,held:v.point}).timing,'Pure');
 assert.ok(!use(a,'release',{token:83,held:v.point}).ok);tick(3);
 assert.equal(made.length,1);assert.equal(s.board[0].threes,1);
 game.own(a);game.io.local='host';
 const remote=success(a,'gather',{token:104,mobile:true});
 assert.equal(success(a,'release',{token:104,held:remote.point}).timing,'Early');
});
test('A floor gather, crossover and moving release keep the same physical ball through contact',()=>{
 for(const hz of [30,60,120]){
   const {s,a,game,success,events}=fromRack();
   place(a,hoops[0],2.833);a.vx=-2.841;a.vz=-2.263;
   for(let j=0;j<hz*3;j++)game.tick(1/hz,[a]);
   for(const event of events.filter(e=>e.type==='bounce')){
     assert.ok(Math.abs(event.y-court.y-court.ball)<.0001);assert.ok(event.speed>3.9);
   }
   assert.ok(events.filter(e=>e.type==='bounce').length>=5);
   const d=s.dribble;Object.assign(d,{phase:.5,prior:1,hand:-1,wait:0});
   const low=stickPose(s,a);assert.ok(dist(low.ball,a)>.424&&low.ball.y<.195);
   assert.ok(low.palm.y-low.ball.y>.439);
   Object.assign(s.ball,low.ball);
   const act=success(a,'finish',{dunk:false});
   assert.equal(range(finishPose(act,0).ball,low.ball),0);
   let last=low.ball;
   for(let i=1;i<=hz*act.release;i++){
     const v=finishPose(act,i/hz);
     assert.ok(v.ball.y>=court.y+court.ball-.000001);
     assert.ok(range(v.ball,last)*hz<15.9);last=v.ball;
   }
 }
});
test('Shielding draws the dribble away smoothly, including changes of hand, and a high bounce meets the palm',()=>{
 const {s,a,b,players,game,success,tick}=fromRack();
 Object.assign(a,{x:53,z:34,yaw:0});Object.assign(b,{x:53.69,z:33.17,yaw:Math.PI});
 players.push(b);tick(.4);
 const d=s.dribble;Object.assign(d,{phase:0,prior:1,hand:1,wait:.076});
 const start=stickPose(s,a);assert.ok(Math.abs((start.palm.y-start.ball.y)-.155)<.001);
 success(a,'shield',{on:true});assert.equal(range(start.ball,stickPose(s,a).ball),0);
 let last=start.ball;
 for(let j=0;j<116;j++){
   game.tick(1/60,players);assert.ok(range(s.ball,last)<.243);
   last={...s.ball};
 }
 assert.equal(d.hand,-1);assert.equal(d.cover,1);assert.ok(s.ball.z>a.z-.071);
});
test('Handoffs share the ball at contact, long passes load then leave the hands and a departing target cancels the push',()=>{
 const {s,a,b,game,players,tick,success,use,events}=fromRack();
 place(a,hoops[0],5.26);place(b,hoops[0],4.088);b.yaw=Math.PI;
 players.push(b);tick(.777);
 const start={...s.ball};success(a,'pass');
 assert.equal(s.owner,b.id);assert.equal(s.receive.from,a.id);assert.equal(range(s.ball,start),0);
 assert.ok(!use(a,'pass').ok);
 tick(.166);assert.ok(range(s.ball,s.receive.meet)<.05);
 assert.ok(athletePose(s,a).hands.some(Boolean));assert.ok(athletePose(s,b).hands.every(Boolean));
 tick(.231);assert.ok(!s.receive);
 place(a,hoops[0],10.683);tick(.116);success(b,'pass');
 assert.equal(s.action.kind,'pass');assert.equal(s.mode,'hold');
 tick(.106);assert.equal(s.owner,b.id);assert.ok(athletePose(s,b).hands.every(Boolean));
 tick(.065);assert.equal(s.pass.to,a.id);assert.equal(s.mode,'pass');assert.ok(ballSpeed(s.ball)>6);
 tick(.897);assert.equal(s.owner,a.id);assert.ok(events.filter(e=>e.type==='catch').length>=3);
 success(a,'pass');players.pop();tick(.196);
 assert.equal(s.owner,a.id);assert.ok(!s.action&&!s.pass);
 game.leave(a.id);assert.ok(!s.owner&&!s.receive);
});
test('Only an exposed bounce within actual fingertip reach comes loose. A shield blocks the front but leaves a flank.',()=>{
 function attempt(side,shield,phase,hz){
   const {s,a,b,game,players,use,events}=fromRack();
   place(a,hoops[0],6.855);players.push(b);
   Object.assign(b,{x:a.x+.431,z:a.z-1.148,yaw:Math.PI});
   if(side==='flank')Object.assign(b,{x:a.x+1.198,z:a.z+.122,yaw:-Math.PI/2});
   if(side==='back')Object.assign(b,{x:a.x+.019,z:a.z+1.131,yaw:0});
   game.tick(1/hz,players);
   s.receive=null;Object.assign(s.dribble,{hand:1,phase,prior:1,shield,cover:+shield,wait:0,cycle:4});
   Object.assign(s.ball,stickPose(s,a).ball);
   assert.ok(use(b,'reach').ok);assert.ok(!use(b,'reach').ok);assert.ok(!use(b,'jump').ok);
   for(let j=0;j<hz*.361;j++){
     game.tick(1/hz,players);
     if(!s.owner){
       assert.equal(s.mode,'loose');assert.ok(ballSpeed(s.ball)>3);
       assert.ok(!use(a,'grab').ok&&!use(b,'grab').ok);
       assert.equal(events.filter(e=>e.type==='strip').length,1);return true;
     }
   }
   return false;
 }
 for(const side of ['front','flank','back'])for(const shield of [true,false]){
   const outcomes=[30,60,120].map(hz=>Array.from({length:33},(_,j)=>attempt(side,shield,j/33,hz)));
   assert.deepEqual(outcomes[0],outcomes[1]);assert.deepEqual(outcomes[1],outcomes[2]);
   if(side==='back'||side==='front'&&shield)assert.ok(!outcomes[0].some(Boolean));
   else assert.ok(outcomes[0].some(Boolean)&&outcomes[0].some(v=>!v));
 }
});
test('Moving into a defender loses forward speed. Sideways footwork is available and a spectator cannot impede play.',async()=>{
 const {pressBodies}=await import('../src/bay/court-defense.js');
 const a=player(),b={...player('b'),z:a.z-.481};
 const w={move:(p,x,z)=>{p.x+=x;p.z+=z;}};
 a.vx=2;a.vz=-5;pressBodies(w,a,[b],1/60);
 assert.ok(dist(a,b)>.49);assert.equal(a.vx,2);assert.equal(a.vz,0);
 b.away=true;a.vz=-4;pressBodies(w,a,[b],1/60);assert.equal(a.vz,-4);
});
test('An airborne catch keeps the jump and the same ball all the way to a two-handed landing',()=>{
 for(const hz of [30,60,120]){
   const {a,b,game,s,players,events,success,use}=fromRack();
   const step=()=>game.tick(1/hz,players);
   place(a,hoops[0],6.122);place(b,hoops[0],4.335);b.yaw=Math.PI;players.push(b);
   success(a,'drop');success(b,'jump');
   for(let i=0;i<hz*.372;i++)step();
   const high=athletePose(s,b).pos.y;
   const palm=blockHands(b,s.guard[b.id],s.t)[1];
   fireBall(s.ball,{...palm,y:palm.y+.041},{x:0,y:-1.197,z:0});step();
   assert.equal(s.owner,b.id);assert.ok(s.receive.leap&&s.guard[b.id]);
   assert.ok(Math.abs(athletePose(s,b).pos.y-high)<.046);
   assert.equal(use(b,'gather').ok,false);
   for(let j=0;j<hz*.148;j++)step();
   assert.ok(athletePose(s,b).hands.every(Boolean));assert.ok(s.ball.y>1.739);
   let last={...s.ball};
   for(let j=0;j<hz*.673;j++){
     step();assert.ok(range(last,s.ball)*hz<10.66);last={...s.ball};
   }
   assert.equal(events.filter(e=>e.type==='rebound').length,1);
   assert.ok(!s.guard[b.id]&&!s.receive);assert.equal(s.owner,b.id);
   assert.equal(athletePose(s,b).pos.y,b.y);
 }
});
test('Local jump, dunk and shot previews anticipate a delayed reply without modifying possession or scoring',async()=>{
 const {courtPreview,advancePreview,previewState}=await import('../src/bay/court-preview.js');
 const {s,a,b,tick,game,success}=fromRack();
 const initial=structuredClone(s);
 const jump=courtPreview(s,b,[a],{type:'jump'});
 assert.ok(advancePreview(jump,s,s.t,.219));assert.ok(previewState(jump,s,s.t).guard[b.id]);
 assert.deepEqual(s,initial);
 place(a,hoops[0],1.391);a.vz=-5.72;tick(.436);
 const dunk=courtPreview(s,a,[],{type:'finish',dunk:true});assert.ok(dunk);
 for(let j=0;j<12;j++)assert.ok(advancePreview(dunk,s,s.t,1/60));
 assert.equal(previewState(dunk,s,s.t).air.motion,'dunk');assert.equal(s.air,null);
 success(a,'finish',{dunk:true});
 let z=a.z,pending=true;
 for(let i=0;i<32;i++){
   tick(1/60);
   pending=pending&&advancePreview(dunk,s,s.t,1/60);
   const pose=athletePose(pending?previewState(dunk,s,s.t):s,a);
   assert.ok(pose.pos.z<=z+.00001);z=pose.pos.z;
 }
 assert.ok(!pending);tick(1);assert.equal(s.board[0].twos,1);
 place(a,hoops[0],7.019);a.vz=0;game.own(a);tick(.38);
 const attempt=success(a,'gather',{mobile:true,token:45});tick(attempt.point);
 const shot=courtPreview(s,a,[],{type:'release',held:attempt.point},attempt),at={...s.ball};
 for(let j=0;j<17;j++)assert.ok(advancePreview(shot,s,s.t,1/60));
 assert.equal(previewState(shot,s,s.t).owner,'');assert.equal(s.owner,a.id);
 assert.ok(shot.ball.y>3.23);assert.deepEqual(s.ball,at);assert.equal(s.board[0].threes,0);
 success(a,'release',{token:45,held:attempt.point});pending=true;z=shot.ball.z;
 for(let i=0;i<55;i++){
   tick(1/60);pending=pending&&advancePreview(shot,s,s.t,1/60);
   const ball=pending?shot.ball:s.ball;assert.ok(ball.z<=z+.146);z=ball.z;
 }
 assert.ok(!pending);tick(2);assert.equal(s.board[0].threes,1);
});