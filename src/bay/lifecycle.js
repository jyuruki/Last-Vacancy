// The page, the tab and the GL context resume independently. Don't tick,
// accept new gestures or rejoin a room until all three are ready.
export function bindLifecycle(g,page=window,doc=document){
  let away=false;
  g.contextLost=false;g.suspended=false;
  function update(){
    const blocked=away||doc.hidden||g.contextLost;
    if(blocked===g.suspended)return;
    g.suspended=blocked;
    g.input.reset();
    g.cadence.reset();g.quality.reset();
    g.ui.hud.inert=g.ui.panels.inert=g.ui.editnote.inert=blocked;
    if(blocked){
      g.sound.pause();
      if(g.reloadingHousehold)return;
      g.net?.suspend();
      g.activity?.suspend?.();g.panel?.suspend?.();
      g.save();
      return;
    }
    g.camReset=true;g.resize();
    if(g.reloadingHousehold)return;
    if(g.net?.sleeping)g.net.resume();
    if(g.sound.ctx)g.sound.unlock();
  }
  doc.addEventListener('visibilitychange',update);
  page.addEventListener('pagehide',()=>{away=true;update();});
  page.addEventListener('pageshow',()=>{away=false;update();});
  g.ui.bay.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    g.contextLost=true;
    g.ui.graphics.hidden=false;
    update();
  });
  g.ui.bay.addEventListener('webglcontextrestored',()=>{
    if(!g.contextLost)return;
    g.travel.resetScreens();
    const worlds=new Set(g.travel.spaces.values());
    if(g.world)worlds.add(g.world);
    for(const w of worlds)w.reflection?.release();
    g.renderer.shadowMap.needsUpdate=true;
    g.contextLost=false;
    g.ui.graphics.hidden=true;
    update();
    g.tell('Graphics restored');
  });
  return update;
}