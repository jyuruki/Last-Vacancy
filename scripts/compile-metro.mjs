// The generation-39 command has its own source and artifact. Cache translation
// units so a city/rail capture edit does not recompile all source geometry.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { createToolchain, CLANG_DRIVER_DEFAULT_ARGS, compilerDiagnostics } from '@live-codes/clang-wasm/toolchain';
import { writePortableWasm } from './portable-wasm.mjs';

const root=path.resolve(import.meta.dirname,'..'), nativeRoot=path.join(import.meta.dirname,'native-metro');
const destination=path.join(root,'public/assets/native/terminal-zero-v39.wasm');
const cacheRoot=path.join(os.tmpdir(),'last-vacancy-metro-wasm-objects');
const flags=[...CLANG_DRIVER_DEFAULT_ARGS,'-std=gnu++20','-fno-rtti','-O2','-target-feature','-simd128','-Inative','-Inative/shim','-Inative/generated'];
const compiler=JSON.parse(await fs.readFile(path.join(root,'node_modules/@live-codes/clang-wasm/package.json'),'utf8'));
const core=JSON.parse(await fs.readFile(path.join(root,'node_modules/@wasm-idle/llvm-core/package.json'),'utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const toolchain=await createToolchain();
const headers=[];
async function mount(directory,prefix){
  const entries=(await fs.readdir(directory,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name));
  for(const item of entries){
    const disk=path.join(directory,item.name),virtual=`${prefix}/${item.name}`;
    if(item.isDirectory())await mount(disk,virtual);
    else if(/\.(h|hpp|inl)$/.test(item.name)){
      const bytes=await fs.readFile(disk);toolchain.addFile(virtual,bytes);headers.push({path:virtual,sha256:hash(bytes)});
    }
  }
}
async function checked(work){
  const captured=await toolchain.captureCompilerOutput(work);
  if(captured.error){const lines=compilerDiagnostics(captured.raw);throw new Error(lines.length?lines.join('\n'):String(captured.error));}
  return captured.result;
}

try{
  await fs.mkdir(cacheRoot,{recursive:true});
  await mount(nativeRoot,'native');
  const manifest=JSON.parse(await fs.readFile(path.join(nativeRoot,'sources.json'),'utf8'));
  const files=Array.isArray(manifest)?manifest:manifest.sources;
  if(!Array.isArray(files)||!files.includes('layout-driver.cpp'))throw new Error('Invalid metro translation-unit manifest.');
  const identity=JSON.stringify({headers,flags,compiler:compiler.version,core:core.version});
  const units=[],objects=[],started=performance.now();let compiled=0;
  await toolchain.lock(async()=>{
    for(const [index,file] of files.entries()){
      const code=await fs.readFile(path.join(nativeRoot,file),'utf8');
      const sourceSha256=hash(code),key=hash(identity+'\n'+file+'\n'+code);
      const object=`metro-objects/${index.toString().padStart(3,'0')}.o`,cached=path.join(cacheRoot,key+'.o');
      let bytes;try{bytes=await fs.readFile(cached);}catch(error){if(error.code!=='ENOENT')throw error;}
      if(bytes?.length){toolchain.addFile(object,bytes);console.log(`[${index+1}/${files.length}] cached ${file}`);}
      else{
        console.log(`[${index+1}/${files.length}] compiling ${file}`);
        toolchain.addFile(object,new Uint8Array());
        await checked(()=>toolchain.runtime.compile({input:`units/${path.basename(file)}`,code,obj:object,language:'CPP',compileArgs:flags}));
        bytes=Uint8Array.from(toolchain.runtime.memfs.getFileContents(object));
        if(!bytes.length)throw new Error(`Compiler produced no object for ${file}.`);
        await fs.writeFile(cached,bytes);compiled++;
      }
      objects.push(object);units.push({file,sourceSha256,objectSha256:hash(bytes)});
    }
    console.log(`Linking ${objects.length} native translation units`);
    const output='terminal-zero-v39.raw.wasm';toolchain.addFile(output,new Uint8Array());
    await checked(()=>toolchain.runtime.link(objects,output,'none','CPP'));
    const bytes=Uint8Array.from(toolchain.runtime.memfs.getFileContents(output));
    if(!bytes.length)throw new Error('Linker produced an empty metro command.');
    await writePortableWasm(bytes,destination);
  });
  const artifact=await fs.readFile(destination);
  const receipt={format:'last-vacancy-metro-build-v1',nativeVersion:'0.39.0',
    compiler:`@live-codes/clang-wasm@${compiler.version}`,core:`@wasm-idle/llvm-core@${core.version}`,
    flags,headers,units,wasmSha256:hash(artifact),wasmBytes:artifact.length};
  await fs.writeFile(path.join(nativeRoot,'build-info.json'),JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify({output:path.relative(root,destination),bytes:artifact.length,sha256:receipt.wasmSha256,
    compiled,cached:units.length-compiled,compileSeconds:Math.round((performance.now()-started)/100)/10}));
}finally{toolchain.dispose();}
