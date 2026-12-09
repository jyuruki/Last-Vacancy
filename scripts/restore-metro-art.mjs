// Restore the exact, unmodified PC v0.39 metro mural atlas without network
// access. The original source binary is split only because the GitHub file
// connector caps individual write payloads; all nine parts live in Git.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.join(root,'scripts/source-art');
const destination=path.join(root,'public/assets/textures/MetroMurals.png');
const expected='1a1e9520f41748dc92a730aeb7d16518b65ac49c';
const parts=[];
for(let i=0;i<9;i++){
  const file=path.join(source,`MetroMurals.part${String(i).padStart(2,'0')}.b64`);
  const part=(await readFile(file,'ascii')).trim();
  if(!part||part.length%4)throw Error('Invalid MetroMurals source chunk '+i);
  parts.push(part);
}
const encoded=parts.join('');
if(!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))throw Error('Invalid original source base64 content.');
const bytes=Buffer.from(encoded,'base64');
const marker=Buffer.from(`blob ${bytes.length}\0`,'ascii');
const gitSha=createHash('sha1').update(marker).update(bytes).digest('hex');
if(gitSha!==expected)throw Error('PC v0.39 metro source integrity mismatch: '+gitSha);
let current=null;
try{current=await readFile(destination);}catch(error){if(error.code!=='ENOENT')throw error;}
if(!current?.equals(bytes)){
  await mkdir(path.dirname(destination),{recursive:true});
  await writeFile(destination,bytes);
}
console.log(`Restored source MetroMurals.png (${bytes.length} bytes; Git SHA ${gitSha})`);

// The v39 generator also emits the original city advertising sheets, station
// menus and bilingual shop signs. Verify direct PNGs as well as split images so
// an incomplete source recovery cannot silently produce a textureless map.
const manifest=JSON.parse(await readFile(path.join(source,'metro-v39.json'),'utf8'));
let restored=0;
for(const asset of manifest.assets){
  const target=path.join(root,asset.destination);
  let original;
  if(asset.parts){
    const pieces=[];
    for(const partPath of asset.parts){
      const part=(await readFile(path.join(source,partPath),'ascii')).trim();
      if(!part||part.length%4)throw Error('Invalid metro source chunk '+partPath);
      pieces.push(part);
    }
    const base64=pieces.join('');
    if(!/^[A-Za-z0-9+/]*={0,2}$/.test(base64))throw Error('Invalid source base64 for '+asset.name);
    original=Buffer.from(base64,'base64');
  }else original=await readFile(target);
  const actual=createHash('sha1').update(Buffer.from(`blob ${original.length}\0`)).update(original).digest('hex');
  if(original.length!==asset.bytes||actual!==asset.sourceBlob)throw Error('PC v0.39 source integrity mismatch: '+asset.name);
  if(asset.parts){
    let existing=null;
    try{existing=await readFile(target);}catch(error){if(error.code!=='ENOENT')throw error;}
    if(!existing?.equals(original)){
      await mkdir(path.dirname(target),{recursive:true});
      await writeFile(target,original);
    }
    restored++;
  }
}
console.log(`Verified ${manifest.assets.length} original metro/city textures (${restored} restored from source chunks).`);
