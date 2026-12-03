// Rebuild the portable native map generator. Compiler stays a development dependency;
// only the resulting WebAssembly command and its small WASI host reach the phone.
import fs from 'node:fs/promises';
import path from 'node:path';
import { writePortableWasm } from './portable-wasm.mjs';
import { createToolchain, CLANG_DRIVER_DEFAULT_ARGS, compilerDiagnostics } from '@live-codes/clang-wasm/toolchain';

const root=path.resolve(import.meta.dirname,'..');
const nativeRoot=process.env.LV_NATIVE_SOURCE_ROOT?path.resolve(process.env.LV_NATIVE_SOURCE_ROOT):path.join(root,'scripts/native-port');
const entry=process.argv[2]||'layout-driver.cpp';
const destination=path.resolve(root,process.argv[3]||'public/assets/native/motel-world.wasm');
const toolchain=await createToolchain();
async function mount(directory,prefix){
  for(const item of await fs.readdir(directory,{withFileTypes:true})){
    const disk=path.join(directory,item.name),virtual=`${prefix}/${item.name}`;
    if(item.isDirectory())await mount(disk,virtual);
    else if(/\.(h|hpp|inl)$/.test(item.name))toolchain.addFile(virtual,await fs.readFile(disk));
  }
}
try{
  await mount(nativeRoot,'native');
  const source=await fs.readFile(path.join(nativeRoot,entry),'utf8');
  const manifest=JSON.parse(await fs.readFile(path.join(nativeRoot,'sources.json'),'utf8'));
  const files=Array.isArray(manifest)?manifest:manifest.sources;
  if(!Array.isArray(files))throw new Error('sources.json must list native C++ translation units.');
  const workspaceFiles=[];
  for(const file of files){
    if(file===entry)continue;
    workspaceFiles.push({path:`units/${path.basename(file)}`,content:await fs.readFile(path.join(nativeRoot,file),'utf8')});
  }
  const started=performance.now();
  const built=await toolchain.lock(()=>toolchain.captureCompilerOutput(()=>toolchain.runtime.compileArtifact(source,{
    language:'CPP',fileName:'last-vacancy-native.cpp',workspaceFiles,
    // Some headset browsers reject even an unused v128 local.
    compileArgs:[...CLANG_DRIVER_DEFAULT_ARGS,'-std=gnu++20','-fno-rtti','-O2','-target-feature','-simd128','-Inative','-Inative/shim','-Inative/generated'],
  })));
  if(built.error){
    const errors=compilerDiagnostics(built.raw);
    throw new Error(errors.length?errors.join('\n'):String(built.error));
  }
  const bytes=await writePortableWasm(built.result.bytes,destination);
  console.log(JSON.stringify({output:path.relative(root,destination),bytes,compileSeconds:Math.round((performance.now()-started)/100)/10}));
}finally{toolchain.dispose();}
