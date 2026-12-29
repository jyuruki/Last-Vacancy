// Reusable motions for solo runs and two independent cooks. The addresses
// are world-space waypoints and projected touches on the regular worktop.
const assert=require('node:assert/strict');
function kitchen(h,air=false,prefix='walk'){
  const {page,wait,delay,use,walk,face,tap,point,swipe}=h;
  const shot=label=>h.shot(prefix+'-'+label);
  const press=async(name,timeout=5400)=>{await page.getByRole('button',{name}).first().tap({timeout});await delay(167);};
  const ticket=()=>page.evaluate(()=>bay.activity?.order);
  const active=()=>page.evaluate(()=>({
    open:bay.pizza.state.walk,cash:bay.s.cash,form:bay.activity?.order?.form,kind:bay.activity?.kind,
    tickets:bay.pizza.state.orders.map(o=>[o.number,o.recipe,o.stage,o.form,o.board]),
    history:bay.pizza.state.history?.map(o=>[o.number,o.stars]),panel:bay.panel?.name
  }));
  const take=async letter=>{
    await face(32.97,31.732,1.303);await use('till0');await press('Take on board '+letter,27000);
    await wait(()=>!bay.panel);console.log('Ticket '+letter,await active());
  };
  const prep=async (i,beforeLift)=>{
    const base=[39.096,34.799][i];
    await face(base,38.4);await walk(base,38.56,.22);await face(base,40.19,1.326);
    await use('prep'+i);await wait(()=>bay.activity?.kind==='prep');await delay(485);
    const spot=(x,z,up=.138)=>point(base-x,1.033+up,40.809+z);
    const pick=async(x,z,up)=>{await page.touchscreen.tap(...await spot(x,z,up));await delay(124);};
    const draw=async(x,z,a,b)=>swipe(await spot(x,z),await spot(a,b));
    await shot('board-'+i);await tap('main');await delay(255);await pick(-.588,-1.318,-.204);
    assert.ok((await ticket()).wanted);await pick(0,0);assert.ok((await ticket()).pie.placed);
    for(const [x,z] of [[.597,0],[0,-.604],[-.626,0],[0,.612]])await draw(0,0,x,z);
    const topping=async(tool,x,z,side=2)=>{
      await pick(x,z);assert.equal((await ticket()).tool,tool);
      if(side!==1)await draw(-.279,-.49,-.279,.49);
      if(side!==0)await draw(.279,.49,.279,-.49);
    };
    await topping('sauce',-1.196,-.48);await topping('cheese',1.196,-.48);
    if(i===1)await topping('pep',-1.051,.083);
    else{
      await topping('pep',-1.051,.083,1);
      await topping('mush',-1.622,.083,0);
    }
    await shot('pie-'+i);if(beforeLift)await beforeLift();
    await tap('main');await wait(()=>bay.activity?.order?.stage==='held');
    await face(30.91,38.55);await walk(30.91,38.55,.22);await face(28.947,38.797,1.263);
    await shot('load-'+i);await use('load0');await wait(()=>!bay.activity);
    console.log('Loaded',await active());
  };
  const rack=async n=>{
    await face(30.87,33.746);await walk(30.87,33.746,.19);await face(28.845,33.611,1.295);
    const key=await page.evaluate(num=>'ready:'+bay.pizza.state.orders.find(o=>o.number===num).id,n);
    await wait(k=>bay.world.objects.has(k),key);
    const tag=await page.evaluate(k=>{const {x,y,z}=bay.world.objects.get(k);return [x,z,y];},key);
    await face(...tag);
    await wait(k=>bay.focus?.id===k,key);await shot('ready-'+n);await use(key);
    await wait(()=>bay.activity?.order?.form==='baked');
    assert.equal((await ticket()).number,n);
  };
  const box=async(fromOven=true)=>{
    if(fromOven){await face(30.95,37.52);await walk(30.95,37.52);}
    await face(33.356,37.52);await walk(33.356,37.52,.22);await face(33.356,35.704,1.025);
    await use('box0');await wait(()=>bay.activity?.kind==='box');await delay(449);
    for(const s of [-1,1])await swipe(await point(33.356+s*.618,1.178,35.704),await point(33.356+s*.309,1.178,35.704),4);
    assert.equal((await ticket()).flaps,3);await shot('flaps');
    await swipe(await point(33.356,1.661,35.704-.993),await point(33.356,1.158,35.704+.378),8);
    assert.equal((await ticket()).form,'boxed');
  };
  const serve=async n=>{
    await face(37.6,37.53);await walk(37.6,37.53);await face(37.6,33.46);await walk(37.6,33.46);
    await face(36.317,31.732,1.281);await shot('box');await use('pickup0');await shot('pickup');
    await press(new RegExp('^#'+n+'\\b'));await wait(()=>!bay.activity&&!bay.panel);
    await wait(k=>bay.pizza.state.history.some(o=>o.number===k),n,18000);
    console.log('Served',n,await active());await shot('pay-'+n);
  };
  const deliver=async n=>{
    await rack(n);await box();
    if(!air)await serve(n);
  };
  return {press,ticket,active,take,prep,deliver,rack,box,serve};
}
module.exports={kitchen};
