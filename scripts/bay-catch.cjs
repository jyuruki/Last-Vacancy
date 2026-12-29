const assert=require('node:assert/strict');
async function cast(h,{ms=375,style='twitch',label=''}={}){
 const {page,wait,delay,shot,tap,down,drag,up,press}=h;
 const {width:w,height}=page.viewportSize();
 const info=()=>page.evaluate(()=>{
   const s=bay.activity?.s;
   return s&&{phase:s.phase,reason:s.reason,mode:s.mode,turn:s.turn,taut:s.tension,
     strain:s.strain,slack:s.slack,range:Math.hypot(s.spot.x-s.lure.x,s.spot.z-s.lure.z),t:s.t};
 });
 await wait(()=>bay.activity?.s?.phase==='ready');
 await press('main');await delay(ms);await up(2);
 await wait(()=>bay.activity.s.phase==='soak');
 if(label)await shot(label+'-cast');
 if(style==='twitch'||style==='deep'){
   await delay(style==='deep'?2066:556);await tap('second');
 }else if(style==='retrieve'){await press('main');await delay(1032);await up(2);}
 await wait(()=>['nibble','bite'].includes(bay.activity.s.phase));
 if(label)await shot(label+'-nibble');
 await wait(()=>bay.activity.s.phase==='bite'&&document.querySelector('[data-action=main]')?.innerText.includes('Lift'));
 await tap('main');
 await wait(()=>bay.activity.s.phase==='fight');
 const x=w*.132,y=height*.702,r=Math.min(52,height*.127),until=Date.now()+55218;
 let reel=false,first=true,max=0,state;
 await down(x,y,1);
 try{
   for(;;){
     state=await info();max=Math.max(max,state.taut||0);
     if(state.phase!=='fight')break;
     if(Date.now()>until)throw Error('Unfinished fight '+JSON.stringify(state));
     const run=['dive','run','dart'].includes(state.mode);
     const wind=state.slack>.065||state.strain<.241&&state.taut<(reel?.945:.716)&&(!run||state.taut<.551);
     if(wind!==reel){if(wind)await press('main',3);else await up(3);reel=wind;}
     const lift=state.mode==='jump'?-.65:state.mode==='dive'?.82:.499;
     await drag(x-Math.sign(state.turn)*r*(Math.abs(state.turn)>.12?.8:.33),y-r*lift,1);
     if(first&&label&&state.t>1.03){first=false;await shot(label+'-fight');}
     await delay(69);
   }
 }finally{if(reel)await up(3);await up(1);}
 if(state?.phase!=='reach'){
   console.log('Missed',state?.reason,max);return null;
 }
 await wait(()=>document.querySelector('[data-action=net]'));
 if(label)await shot(label+'-reach');
 await tap('net');await wait(()=>bay.activity.s.phase==='land');
 if(label){await delay(436);await shot(label+'-lift');}
 await wait(()=>bay.panel&&bay.s.fish.landing);await delay(294);
 const caught=await page.evaluate(()=>bay.s.fish.landing);
 assert.ok(caught&&caught.length>0);
 console.log('Caught',caught.kind,caught.length+' cm','$'+caught.price,'peak',max.toFixed(2));
 if(label)await shot(label+'-catch');
 return caught;
}
module.exports={cast};
