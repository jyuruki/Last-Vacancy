#!/usr/bin/env python3
"""Build the deterministic native map capture with a host C++20 compiler."""
import argparse, concurrent.futures, hashlib, json, os, subprocess, tempfile
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--output',default='/tmp/last-vacancy-metro-capture');p.add_argument('--jobs',type=int,default=4);args=p.parse_args()
root=Path(__file__).resolve().parent
sources=json.loads((root/'sources.json').read_text())['sources']
build=Path(tempfile.gettempdir())/'last-vacancy-native-objects';build.mkdir(exist_ok=True)
headers=b''.join(f.read_bytes() for f in sorted(root.rglob('*')) if f.suffix in ('.h','.inl'))
base=['c++','-std=c++20','-fno-exceptions','-fno-rtti','-O1','-ffunction-sections','-fdata-sections','-I'+str(root/'shim'),'-I'+str(root/'generated')]
def compile_one(name):
 path=root/name;key=hashlib.sha256(headers+path.read_bytes()+b' '.join(x.encode() for x in base)).hexdigest();obj=build/(path.stem+'-'+key[:16]+'.o')
 if obj.exists():return obj
 result=subprocess.run(base+['-c',str(path),'-o',str(obj)],capture_output=True,text=True)
 if result.returncode:raise RuntimeError(name+'\n'+result.stderr)
 return obj
errors=[];objects=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
 for future in concurrent.futures.as_completed([pool.submit(compile_one,s) for s in sources]):
  try:objects.append(future.result())
  except Exception as e:errors.append(str(e))
if errors:
 print('\n'.join(errors));raise SystemExit(1)
subprocess.run(['c++','-Wl,--gc-sections',*[str(o) for o in objects],'-o',args.output],check=True)
print(f'Built {len(objects)} native translation units: {args.output}')
