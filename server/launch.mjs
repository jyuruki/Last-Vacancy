import {spawn} from 'node:child_process';
const mobile=process.argv.includes('--lan');
const port=mobile?4190:4188;
const url='http://127.0.0.1:'+port+'/';
async function open(){
  if(process.platform==='win32')spawn('explorer.exe',[url],{windowsHide:true,detached:true,stdio:'ignore'}).unref();
}
async function available(){
  try{
    const response=await fetch(url,{signal:AbortSignal.timeout(1500)});
    return response.ok&&(await response.text()).includes('<title>Briar Bay</title>');
  }catch{return false;}
}
if(await available()){
  console.log('Already running at '+url);
  if(!mobile)await open();
}else{
  process.argv.push(String(port));
  if(mobile)console.log('Use a trusted Wi-Fi network. Open a Same network address in your phone browser. Keep this window open while playing.');
  await import('./preview.mjs');
  if(!mobile&&await available())await open();
  console.log('Press Ctrl+C to stop this preview.');
}
