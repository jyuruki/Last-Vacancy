const query=new URLSearchParams(location.search);
const headset=/OculusBrowser|Quest|PicoBrowser|Wolvic/i.test(navigator.userAgent);
const classic=query.has('classic')||query.has('vr')||headset&&!query.has('bay');
if(classic){
  document.title='Last Vacancy';
  document.querySelector('#startup-shell h1').textContent='Last Vacancy';
  import('./main.js');
}else{
  import('./bay/main.js').then(m=>m.startBay()).catch(error=>{
    console.error(error);
    document.documentElement.dataset.startup='failed';
    const node=document.querySelector('#startup-shell .failed');
    if(node)node.textContent='Briar Bay could not start. '+error.message;
  });
}
if(import.meta.env.PROD&&'serviceWorker' in navigator&&window.isSecureContext){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./bay-worker.js').catch(()=>{}));
}
