#!/usr/bin/env python3
"""Record pinned PC inputs and retained portable helpers without modifying either."""
from pathlib import Path
import argparse
import hashlib
import json

p = argparse.ArgumentParser()
p.add_argument('source', type=Path, help='The pinned v0.39.0 Source/MotelNight directory')
a = p.parse_args()
root = Path(__file__).resolve().parent
legacy = root.parent / 'native-port'
aliases = json.loads((root / 'source-map.json').read_text())
previous = json.loads((legacy / 'source-provenance.json').read_text())
inherited = {record['generated']: record for record in previous['inputs']}
ref = 'd46861c557ef88723b915b6ad84b325d40f01f7f'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def original_record(name):
    path = a.source / name
    if not path.is_file():
        raise SystemExit(f'Missing pinned PC input: {path}')
    content = path.read_bytes()
    return {
        'input': 'work/MotelNight/Source/MotelNight/' + name,
        'inputSha256': hashlib.sha256(content).hexdigest(),
        'inputGitBlob': hashlib.sha1(b'blob ' + str(len(content)).encode() + b'\0' + content).hexdigest(),
        'inputBytes': len(content),
    }

records = []
for generated in sorted((root / 'generated').iterdir()):
    if not generated.is_file() or generated.name == 'native-library-data.h':
        continue
    relative = str(generated.relative_to(root))
    current_hash = digest(generated)
    old = inherited.get(relative)
    if old and current_hash == old['generatedSha256']:
        record = dict(old)
        record['inputVersion'] = previous['nativeProjectVersion']
        record['origin'] = 'retained shared portable helper; unchanged from scripts/native-port'
    else:
        record = original_record(aliases.get(generated.name, generated.name))
        record.update({'inputVersion': '0.39.0', 'inputRef': ref, 'origin': 'pinned PC source'})
    record.update({'generated': relative, 'generatedSha256': current_hash, 'generatedBytes': generated.stat().st_size})
    records.append(record)

adapters = []
for name, originals in {
    'native-city.cpp': ['MotelCityRender.cpp', 'MotelCityLoftRoutes.cpp', 'MotelCityDepartmentRoutes.cpp'],
    'native-rail.cpp': ['MotelStationTrains.cpp'],
    'native-library.cpp': ['MotelLibrary.cpp', 'MotelInteriorObjects.cpp'],
}.items():
    adapters.append({'generated': name, 'generatedSha256': digest(root / name),
                     'inputVersion': '0.39.0', 'inputRef': ref,
                     'inputs': [original_record(name) for name in originals]})

catalog = json.loads((root.parent / 'library-source-provenance.json').read_text())
data = {
    'format': 'last-vacancy-metro-source-provenance-v1',
    'repository': 'jyuruki/Last-Vacancy-PC',
    'nativeProjectVersion': '0.39.0',
    'nativeRef': ref,
    'scope': 'Generation-39 Terminal Zero only; saved world versions 1-4 retain the legacy binary.',
    'inputs': records,
    'adapters': adapters,
    'library': {
        'catalogGitBlob': catalog['catalogBlob'],
        'catalogRuntimeSha256': catalog['runtimeCatalogSHA256'],
        'boundsHeaderSha256': digest(root / 'generated/native-library-data.h'),
        'provenance': '../library-source-provenance.json',
    },
    'adaptations': [
        'Engine-only headers, UObject reflection, audits and runtime replication methods outside capture scope are omitted.',
        'Selected layout, art and placement functions are extracted; source-map.json names their original files.',
        'Unreal containers and math are implemented by the explicit shim, including .first/.second map entries and raw material pointers.',
        'Full v39 BuildAtlas preserves the original random-draw prelude before BuildMetro. Nonmetro seeds fail explicitly.',
        'The rail adapter preserves source service, track and portal construction; browser MetroService owns moving trains.',
        'The city adapter preserves permanent collision/skyline and source tier-1/tier-2 block passes, exposed as separate commands.',
        'Collision and navigation metadata are captured in centimetres; city block owners use -(blockId+2).',
        'Shared portable helpers retained verbatim from generation 24 are individually labelled; no unverified v39 derivation is assigned to them.',
        'Original C++ random expressions remain intact. Cross-compiler argument order and Unreal engine query differences preclude a certified Windows replay claim.',
    ],
}
(root / 'source-provenance.json').write_text(json.dumps(data, indent=2) + '\n')
print(f'Recorded {len(records)} generated inputs and {len(adapters)} native adapters')
