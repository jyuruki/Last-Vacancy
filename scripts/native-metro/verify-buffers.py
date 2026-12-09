#!/usr/bin/env python3
"""Verify native lossless geometry blocks against raw captures using liblz4."""
from pathlib import Path
import argparse,base64,ctypes,ctypes.util,json
p=argparse.ArgumentParser();p.add_argument('compressed',type=Path);p.add_argument('reference',type=Path);args=p.parse_args()
library=ctypes.util.find_library('lz4')
if not library:raise SystemExit('Independent validation requires system liblz4.')
lz4=ctypes.CDLL(library);lz4.LZ4_decompress_safe.argtypes=[ctypes.c_void_p,ctypes.c_void_p,ctypes.c_int,ctypes.c_int];lz4.LZ4_decompress_safe.restype=ctypes.c_int
compressed=json.loads(args.compressed.read_text());reference=json.loads(args.reference.read_text())
checks=decoded_bytes=encoded_bytes=0
def verify(actual,expected,path):
 global checks,decoded_bytes,encoded_bytes
 if isinstance(actual,dict) and actual.get('codec')=='lz4':
  original=base64.b64decode(expected);block=base64.b64decode(actual['data']);size=actual['byteLength']
  assert size==len(original),(path,'decoded byte length')
  if size:
   output=ctypes.create_string_buffer(size);count=lz4.LZ4_decompress_safe(block,output,len(block),size)
   assert count==size,(path,'liblz4 error',count);result=output.raw
  else:
   assert not block,(path,'empty attribute');result=b''
  if actual.get('shuffle'):
   assert actual['shuffle']==4 and size%4==0,(path,'unsupported shuffle')
   unshuffled=bytearray(size);count=size//4
   for lane in range(4):unshuffled[lane::4]=result[lane*count:(lane+1)*count]
   result=bytes(unshuffled)
  assert result==original,(path,'byte-for-byte mismatch')
  checks+=1;decoded_bytes+=size;encoded_bytes+=len(block);return
 if isinstance(actual,dict):
  for key,value in actual.items():
   if key=='buffers':
    for attribute,buffer in value.items():verify(buffer,expected[key][attribute],path+'.buffers.'+attribute)
   elif isinstance(value,(dict,list)) and key!='buffers':verify(value,expected.get(key),path+'.'+key)
 elif isinstance(actual,list) and isinstance(expected,list):
  for i,value in enumerate(actual):
   if isinstance(value,(dict,list)):verify(value,expected[i],path+f'[{i}]')
verify(compressed,reference,'world')
print(json.dumps({'buffersVerified':checks,'decodedBytes':decoded_bytes,'compressedBytes':encoded_bytes,'ratio':round(encoded_bytes/max(decoded_bytes,1),4)}))
