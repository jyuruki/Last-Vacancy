#!/usr/bin/env python3
"""Record immutable handoff inputs and generated source hashes after an explicit port edit."""
from pathlib import Path
import argparse,hashlib,json
p=argparse.ArgumentParser();p.add_argument('source',type=Path,help='original Source/MotelNight folder');a=p.parse_args()
root=Path(__file__).resolve().parent;aliases=json.loads((root/'source-map.json').read_text());records=[]
for generated in sorted((root/'generated').iterdir()):
 if not generated.is_file():continue
 original=a.source/aliases.get(generated.name,generated.name)
 if not original.is_file():raise SystemExit(f'Missing handoff input: {original.name}')
 records.append({'generated':str(generated.relative_to(root)),'input':'Source/MotelNight/'+original.name,'inputSha256':hashlib.sha256(original.read_bytes()).hexdigest(),'generatedSha256':hashlib.sha256(generated.read_bytes()).hexdigest(),'inputBytes':original.stat().st_size,'generatedBytes':generated.stat().st_size})
data={'format':'last-vacancy-source-provenance-v1','nativeProjectVersion':'0.24.0','nativeEngineVersion':'5.7.4','inputs':records,'adaptations':['Engine-only includes, reflection declarations, audits and gameplay/replication methods outside capture scope are omitted.','Selected draw/layout/placement functions are split into separate translation units; source-map.json lists their original files.','std::map compatibility uses .first/.second in place of Unreal .Key/.Value, and material raw pointers replace selected TObjectPtr.Get calls.','Capture exposes interior routing data and adds room-owner instrumentation around landmark draws.','Original C++ random expressions retain their original argument ordering; C++ argument evaluation order is unspecified across compilers.','CoreMinimal.h and NativeRender.h are compatibility adapters, not Unreal Engine source.']}
(root/'source-provenance.json').write_text(json.dumps(data,indent=2)+'\n');print(f'Recorded {len(records)} source inputs')
