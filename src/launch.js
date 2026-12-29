const query=new URLSearchParams(location.search);
const headset=/OculusBrowser|Quest|PicoBrowser|Wolvic/i.test(navigator.userAgent);
const classic=query.has('classic')||query.has('vr')||headset&&!query.has('bay');
let boot;
if(classic){
  document.title='Last Vacancy';
  document.querySelector('#startup-shell h1').textContent='Last Vacancy';
  boot=import('./main.js');
}else{
  boot=import('./bay/main.js').then(m=>m.startBay()).catch(error=>{
    console.error(error);
    document.documentElement.dataset.startup='failed';
    const node=document.querySelector('#startup-shell .failed');
    if(node)node.textContent='Briar Bay could not start. '+error.message;
  });
}
if(import.meta.env.PROD&&'serviceWorker' in navigator&&window.isSecureContext){
  // Module loading continues past the window load event. Let fonts and
  // code finish arriving before asking the worker for the offline shell.
  const loaded=document.readyState==='complete'?Promise.resolve():new Promise(ok=>window.addEventListener('load',ok,{once:true}));
  Promise.allSettled([loaded,boot]).then(()=>navigator.serviceWorker.register('./bay-worker.js').catch(()=>{}));
}
