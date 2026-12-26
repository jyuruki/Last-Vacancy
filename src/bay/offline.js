import {el,line,button,bodyText,title,bar} from './interface.js';
const mb=v=>(v/1048576).toFixed(1)+' MB';
let installing=null;
export function installStorage(g){
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installing=e;});
  g.offline=()=>{
    const p=g.open('Play offline',{pause:true,back:g.menu});
    if(installing)p.body.append(line('Install Briar Bay','Keep a shortcut on this device',async()=>{const e=installing;installing=null;await e.prompt();},'Install'));
    else if(!matchMedia('(display-mode: standalone)').matches)p.body.append(bodyText('Use Add to Home Screen in the browser’s Share or menu controls. Keep using the same address and browser for this household.'));
    if(import.meta.env.DEV){p.body.append(bodyText('The development server needs a connection. Use the built preview for offline storage.'));return;}
    if(!window.isSecureContext||!('serviceWorker' in navigator)){
      p.body.append(bodyText('You can play while connected here. Offline installation requires HTTPS or localhost in a compatible browser.'));return;
    }
    const note=el('div'),box=el('div'),action=button('Save all maps',()=>{});
    note.textContent='Checking this device…';action.disabled=true;
    p.body.append(note,box,bodyText('Town and game code are saved first. Add all survival locations, original artwork and audio for solo play without a connection. Private rooms need the host server.'));
    p.footer.append(action);
    let done=false;
    const receive=e=>{
      const q=e.data;if(q?.type!=='bayStorage'||g.panel!==p)return;
      done=true;
      note.textContent=q.error||(q.ready?'Ready for offline play':'Saved on this device');
      box.innerHTML=bar(mb(q.bytes)+' / '+mb(q.total),q.bytes/(q.total||1));
      action.disabled=!!q.ready;action.textContent=q.ready?'Saved':q.busy?'Pause':q.bytes?'Save remaining files':'Save all maps';
      action.onclick=async()=>{
        const r=await navigator.serviceWorker.ready;if(!r.active)return;
        if(!q.busy)navigator.storage?.persist?.().catch(()=>{});
        r.active.postMessage({kind:q.busy?'pause':'download'});
      };
    };
    navigator.serviceWorker.addEventListener('message',receive);
    navigator.serviceWorker.ready.then(r=>r.active?.postMessage({kind:'status'}));
    const timer=setTimeout(()=>{if(!done)note.textContent='Storage is still starting. Check your connection or try reopening the game.';},10400);
    p.cleanup=()=>{clearTimeout(timer);navigator.serviceWorker.removeEventListener('message',receive);};
  };
}
