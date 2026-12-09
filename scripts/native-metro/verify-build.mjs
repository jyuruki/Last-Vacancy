// Check that the shipped command was built from the currently reviewed sources.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root=import.meta.dirname,repository=path.resolve(root,'../..');
const receipt=JSON.parse(await fs.readFile(path.join(root,'build-info.json'),'utf8'));
const digest=async file=>createHash('sha256').update(await fs.readFile(file)).digest('hex');
const failures=[];
for(const header of receipt.headers){
  const relative=header.path.replace(/^native\//,'');
  if(await digest(path.join(root,relative))!==header.sha256)failures.push(relative);
}
for(const unit of receipt.units){
  if(await digest(path.join(root,unit.file))!==unit.sourceSha256)failures.push(unit.file);
}
const manifest=JSON.parse(await fs.readFile(path.join(root,'sources.json'),'utf8')).sources;
if(JSON.stringify(manifest)!==JSON.stringify(receipt.units.map(unit=>unit.file)))failures.push('sources.json');
const artifact=path.join(repository,'public/assets/native/terminal-zero-v39.wasm');
if(await digest(artifact)!==receipt.wasmSha256)failures.push('terminal-zero-v39.wasm');
if(failures.length)throw new Error(`Native metro build is stale: ${failures.join(', ')}. Run npm run build:metro.`);
console.log(JSON.stringify({verified:true,units:receipt.units.length,headers:receipt.headers.length,bytes:receipt.wasmBytes,sha256:receipt.wasmSha256}));
