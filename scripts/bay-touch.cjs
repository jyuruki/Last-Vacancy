// Optional browser playthroughs use Playwright from the developer's tools.
// No profile injection, game method calls, keyboard commands or position writes.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

async function touchPhone(label='walk',options={}){
  const address=new URL(process.env.BAY_URL||'http://127.0.0.1:4188/');
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(address.hostname));
  address.searchParams.set('lab',label);address.searchParams.set('walk','1');
  const w=options.w||Number(process.env.BAY_W||844),h=options.h||Number(process.env.BAY_H||390);
  const browser=options.browser||await chromium.launch({channel:process.env.BAY_CHROME||'chrome',headless:true,args:[
    '--mute-audio','--enable-unsafe-swiftshader',...(process.env.BAY_SOFT?['--use-angle=swiftshader','--use-gl=angle']:[])]});
  try{
    const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:w,height:h},deviceScaleFactor:1});
    const page=await context.newPage(),errors=[];
    const wait=(fn,arg,timeout=8000)=>page.waitForFunction(fn,arg,{timeout});
    const delay=t=>page.waitForTimeout(t);
    const boot=()=>wait(()=>window.bay?.world&&window.bay.frame>2,null,30000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
    await page.goto(String(address),{waitUntil:'domcontentloaded'});await boot();
    const cdp=await context.newCDPSession(page);
    const points=new Map();
    const emit=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const push=(type,x,y,id=1)=>{
      points.set(id,{id,x,y,force:1,radiusX:4,radiusY:4});
      return emit(type,[...points.values()]);
    };
    const down=(x,y,id)=>push('touchStart',x,y,id),drag=(x,y,id)=>push('touchMove',x,y,id);
    const up=async(id=1)=>{
      const point=points.get(id);
      if(points.delete(id))await emit('touchEnd',points.size?[point]:[]);
    };
    const cancel=async()=>{points.clear();await emit('touchCancel',[]);};
    const press=async(key,id=2)=>{
      const r=await page.locator('[data-action="'+key+'"]').boundingBox({timeout:2500});
      assert.ok(r,'Missing action '+key);
      await down(r.x+r.width*.5,r.y+r.height*.5,id);
    };
    const swipe=async(a,b,n=7,gap=14)=>{
      await down(...a);
      try{
        for(let j=1;j<=n;j++){
          if(gap)await delay(gap);
          await drag(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n);
        }
      }finally{await up();}
      await delay(103);
    };
    // Project a known point on the physical work surface using read-only
    // camera matrices. The test still has to hit it through the touchscreen.
    const point=(x,y,z)=>page.evaluate(at=>{
      const camera=bay.camera;
      function apply(m,v){
        return [0,1,2,3].map(k=>v[0]*m[k]+v[1]*m[4+k]+v[2]*m[8+k]+v[3]*m[12+k]);
      }
      const [x,y,,w]=apply(camera.projectionMatrix.elements,apply(camera.matrixWorldInverse.elements,[...at,1]));
      return [Math.round((x/w+1)*innerWidth*.5),Math.round((1-y/w)*innerHeight*.5)];
    },[x,y,z]);
    const read=()=>page.evaluate(()=>{
      const {p,activity,focus,world,s,frame}=window.bay;
      return {x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,eye:p.eye,seat:p.seat,frame,space:world.id,
        focus:focus?.id,action:document.querySelector('#interact:not([hidden])')?.innerText,
        activity:activity?.id,carry:activity?.source?.id,door:activity?.door?.id,
        reason:activity?.reason,next:activity?.next,walked:s.stats.distance,level:s.xp,cash:s.cash};
    });
    const shot=async name=>{
      if(process.env.BAY_SHOTS)await page.screenshot({path:path.join(process.env.BAY_SHOTS,name+'.png')});
    };
    const tap=async key=>{
      await page.locator('[data-action="'+key+'"]').tap({timeout:4000});await delay(138);
    };
    const use=async id=>{
      if(id)await wait(key=>bay.focus?.id===key,id,3100);
      await delay(98);await tap('use');
    };
    // Look with one or more drags, using the normal starting sensitivity.
    const look=async(yaw,pitch=-.18)=>{
      for(let turns=0;turns<7;turns++){
        const a=await read(),s=Math.max(290,Math.min(620,h))/2.35;
        // A look drag that starts on a tall ghost piece would drag the item.
        const carry=a.activity==='place';
        const dx=clamp(wrap(yaw-a.yaw)*s,-.58*w,(carry?.21:.397)*w),dy=clamp((a.pitch-pitch)*s,-.41*h,.52*h);
        if(Math.hypot(dx,dy)<2.53)return;
        const x=w*(carry?.769:dx>0?.549:.681),y=h*(dy>0?.32:.55);
        await down(x,y);
        const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/65));
        for(let j=1;j<=n;j++)await drag(x+dx*j/n,y+dy*j/n);
        await up();await delay(96);
      }
      throw Error('Look drag missed the requested bearing');
    };
    const face=async(x,z,y)=>{
      const p=await read();
      await look(Math.atan2(x-p.x,p.z-z),y==null?-.17:Math.atan2(y-p.y-p.eye,Math.hypot(x-p.x,z-p.z)-.093));
    };
    // Steer the floating stick toward a waypoint. Slow before the waypoint
    // and allow a short coast on release. No input goes through the game API.
    const walk=async(x,z,tolerance=.16)=>{
      const begin=Date.now(),r=Math.min(53,h*.125),u=w*.132,v=h*.714;
      let remaining=Infinity,progress=Date.now();
      for(let step=0;step<4;step++){
        await down(u,v);
        try{
          while(true){
            const p=await read(),dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
            if(d<remaining-.055){remaining=d;progress=Date.now();}
            if(d<tolerance*.76)break;
            if(Date.now()-progress>2600||Date.now()-begin>23000)throw Error('Blocked on the way to '+[x,z]);
            const c=Math.cos(p.yaw),s=Math.sin(p.yaw),k=(.09+.91*clamp(d*1.07,.137,1))*r/d;
            await drag(u+(dx*c+dz*s)*k,v-(dx*s-dz*c)*k);
            await delay(34);
          }
        }finally{await up();}
        await delay(234);
        const p=await read();
        if(Math.hypot(x-p.x,z-p.z)<tolerance)return p;
      }
      throw Error('Could not settle at '+[x,z]);
    };
    const passage=async(id,open=true)=>wait(([id,target])=>bay.world.doors.find(d=>d.id===id)?.t===target,[id,+open]);
    return {browser,context,page,errors,wait,delay,read,shot,tap,use,walk,look,face,passage,boot,down,drag,up,cancel,press,swipe,point};
  }catch(e){if(!options.browser)await browser.close();throw e;}
}
module.exports={touchPhone};
