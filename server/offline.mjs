import {readFile,readdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';

export const versioned=name=>/^assets\/[^/]+-[\w-]{8}\.(?:css|js|woff2)$/.test(name);

// Every URL remains relative, including when hosted below /Last-Vacancy/.
// Cache only build outputs. Save banks, room traffic and user input stay out.
export function offlinePack(){
  return {
    name:'briar-bay-offline',apply:'build',
    async writeBundle(options,bundle){
      const out=path.resolve(options.dir);
      const files=await readdir(out,{recursive:true,withFileTypes:true});
      const names=files.filter(f=>f.isFile()&&f.name!=='bay-worker.js').map(f=>path.relative(out,path.join(f.parentPath,f.name)).replaceAll('\\','/')).sort();
      const code=await readFile(path.resolve(import.meta.dirname,'../src/bay/cache-worker.js'),'utf8');
      const all=[],hash=createHash('sha256').update(code);
      for(const name of names){
        const data=await readFile(path.join(out,name));
        const revision=createHash('sha256').update(data).digest('hex').slice(0,18);
        hash.update(name).update(revision);
        const start=name==='index.html'||name==='manifest.webmanifest'||/^bay-/.test(name)||/\.(?:css|js|woff2)$/.test(name);
        all.push([name,data.length,revision,start,versioned(name)&&Object.hasOwn(bundle,name)]);
      }
      const revision=hash.digest('hex').slice(0,16);
      await writeFile(path.join(out,'bay-worker.js'),'const EDITION='+JSON.stringify(revision)+', FILES='+JSON.stringify(all)+';\n'+code);
    }
  };
}
