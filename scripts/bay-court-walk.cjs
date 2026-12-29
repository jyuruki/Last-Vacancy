// Walk from a fresh bedroom to Cedar Court. Only send real touch input.
// See bay-home-walk.cjs for invocation. In-game state is read for assertions
// and to measure a hold against the same set point used by the visible dial.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
(async()=>{
  const {browser,page,errors,wait,delay,read,shot,use,walk,look,face,passage,boot,tap,down,up}=await touchPhone('court-walk');
  const press=async name=>{await page.getByRole('button',{name}).first().tap({timeout:5200});await delay(148);};
  const record=()=>page.evaluate(()=>({
    score:bay.s.stats.basketPoints||0,best:bay.s.stats.longest,board:bay.court.state.board,
    recent:bay.court.recent.map(v=>[v.result,v.distance,v.delay,v.angle,v.made])
  }));
  const shoot=async early=>{
    const a=await page.locator('[data-action="main"]').boundingBox();
    await down(a.x+a.width/2,a.y+a.height/2);
    try{
      await wait(m=>{const g=bay.activity;return g.gather&&g.nowHeld()>=g.gather.point-m;},early,2100);
    }finally{await up();}
    await wait(()=>!bay.court.me&&bay.court.state.mode==='shot');
    await wait(()=>document.querySelector('[data-action="main"]')?.innerText.includes('Return'));
    await tap('main');await wait(()=>bay.court.me,null,9400);await delay(302);
    return record();
  };
  try{
    await look(Math.PI/2);await walk(.03,-1.6);await look(Math.PI);await walk(0,4.39);
    await tap('map');await press('Activities');await press(/^Cedar Court/);await press(/^Track Cedar Court/);
    const route=await page.evaluate(()=>bay.guidance?.points.map(({x,z})=>[x,z]));
    console.log('Route',route);assert.ok(route?.length>2);await shot('walk-court-map');await press('Close map');
    await use('front');await passage('front');
    for(const [x,z] of route){await face(x,z);await walk(x,z,.2);}
    await wait(()=>!bay.guidance);
    console.log('At gate',await read());await face(46,22,1.36);await shot('walk-gate');
    await use('cedarGate');await passage('cedarGate');
    await walk(46,25.21,.26);await wait(()=>bay.activity?.id==='cedar');
    await face(44.457,25.191,.995);await shot('walk-rack');await use('courtRack');await wait(()=>bay.court.me);
    await face(53,30.6);await walk(53,30.6,.29);
    await face(53,25.575,3.114);await delay(443);await shot('walk-aim');
    console.log('At the line',await read());
    const miss=await shoot(.161);
    console.log('Early release',miss);
    assert.equal(miss.recent.length,1);assert.equal(miss.score,0);assert.ok(miss.recent[0][2]<-65);
    let result=miss;
    for(let j=0;j<4&&!result.score;j++)result=await shoot(.019);
    console.log('After return',result);
    assert.ok(result.score>0);assert.ok(result.recent[0][4]);assert.equal(result.board[0].twos,1);
    await tap('book');await press(/Review your shots/);await shot('walk-review');
    await press(/Play ½/);await delay(820);await shot('walk-arc');await press(/^Pause$/);
    await press(/^Back$/);await press(/^Close$/);
    assert.deepEqual(await record(),result);
    await page.reload({waitUntil:'domcontentloaded'});await boot();
    const after=await record();assert.deepEqual(after,{...result,recent:[]});
    assert.deepEqual(errors,[]);console.log('Passed walk, miss, return, score, review and reload',after);
  }catch(e){
    console.error(await read(),await record());await shot('court-walk-block');throw e;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
