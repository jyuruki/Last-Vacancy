import {createServer} from 'node:http';
import {stat,readFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import {networkInterfaces} from 'node:os';
import {versioned} from './offline.mjs';
import {attachRooms} from './rooms.mjs';

const base=path.resolve(import.meta.dirname,'../dist');
const args=process.argv.slice(2),lan=args.includes('--lan'),port=Number(args.find(a=>/^\d{2,5}$/.test(a))||4188);
const types={'.js':'text/javascript; charset=utf-8','.css':'text/css','.html':'text/html; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.wasm':'application/wasm','.mp3':'audio/mpeg','.woff2':'font/woff2','.glb':'model/gltf-binary'};
await stat(path.join(base,'index.html')).catch(()=>{console.error('Build the mobile game with npm run build first.');process.exit(1);});
const server=createServer(async(req,res)=>{
  try{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
    const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    const file=path.resolve(base,'.'+(name==='/'?'/index.html':name));
    if(!file.startsWith(base+path.sep)||file.includes('\0'))throw Error();
    const info=await stat(file);if(!info.isFile())throw Error();
    const headers={'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':info.size,
      'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Cache-Control':versioned(name.slice(1))?'public, max-age=31536000, immutable':'no-cache','Referrer-Policy':'same-origin'};
    const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
    const n=info.size;
    let streamOptions;
    if(m&&req.method==='GET'&&n){
      const start=m[1]?+m[1]:Math.max(0,n-Number(m[2])),end=m[1]&&m[2]?Math.min(n-1,+m[2]):n-1;
      if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+n});return res.end();}
      headers['Content-Length']=end-start+1;headers['Content-Range']='bytes '+start+'-'+end+'/'+n;
      streamOptions={start,end};
    }
    res.writeHead(streamOptions?206:200,headers);
    if(req.method==='HEAD')return res.end();
    const stream=createReadStream(file,streamOptions);stream.on('error',()=>res.destroy());stream.pipe(res);
  }catch{res.writeHead(404);res.end('Not found');}
});
attachRooms(server);
server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
  console.log('Briar Bay Mobile   http://127.0.0.1:'+port+'/');
  if(lan)for(const adapters of Object.values(networkInterfaces()))for(const a of adapters||[]){
    if(a.family==='IPv4'&&!a.internal)console.log('Same network   http://'+a.address+':'+port+'/');
  }
});
