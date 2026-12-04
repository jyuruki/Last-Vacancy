import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const projectRoot=fileURLToPath(new URL('../',import.meta.url));

// The original hashes were extracted from the pinned PC Bestiary.lvb after
// verifying its Git blob ID. No Unreal installation or private source download
// is needed to verify the complete shipped cast against that record.
export async function verifyBestiary(root=projectRoot){
  const [index,provenance]=await Promise.all([
    readFile(resolve(root,'src/bestiary-index.json'),'utf8').then(JSON.parse),
    readFile(resolve(root,'scripts/bestiary-provenance.json'),'utf8').then(JSON.parse)
  ]);
  assert.equal(provenance.format,1,'Unknown bestiary provenance format');
  const originals=provenance.originalBodies,uniforms=provenance.capturedUniforms.bodies;
  assert.equal(Object.keys(originals).length,provenance.source.bodyCount);
  const expected=new Map([
    ...Object.entries(originals),...Object.entries(uniforms).map(([id,row])=>[id,row.sha256])
  ]);
  assert.equal(expected.size,Object.keys(originals).length+Object.keys(uniforms).length,'Overlapping provenance sets');
  const seen=new Set();
  for(const [bank,rows] of Object.entries(index)){
    const packet=await readFile(resolve(root,'public/assets/bestiary',bank+'.pack'));
    let cursor=0;
    for(const [id,[offset,length,decoded]] of Object.entries(rows).sort((a,b)=>a[1][0]-b[1][0])){
      assert.ok(expected.has(id),'Unrecorded cast body '+id);
      assert.ok(!seen.has(id),'Duplicate cast body '+id);
      assert.equal(offset,cursor,'Gap or overlap in '+bank);
      assert.ok(Number.isSafeInteger(length)&&length>0&&offset+length<=packet.length,'Truncated '+bank+' body '+id);
      assert.ok(Number.isSafeInteger(decoded)&&decoded>=8&&decoded<=128*1024*1024,'Invalid decoded size for '+id);
      const body=gunzipSync(packet.subarray(offset,offset+length),{maxOutputLength:decoded});
      assert.equal(body.length,decoded,'Decoded size mismatch for '+id);
      assert.equal(body.readInt32LE(0),Number(id),'Body ID mismatch');
      assert.equal(createHash('sha256').update(body).digest('hex'),expected.get(id),'Source content mismatch for '+id);
      seen.add(id);cursor+=length;
    }
    assert.equal(cursor,packet.length,'Unindexed content in '+bank);
  }
  assert.deepEqual([...seen].sort(),[...expected.keys()].sort(),'Missing source cast bodies');
  return {originalBodies:Object.keys(originals).length,capturedUniforms:Object.keys(uniforms).length,banks:Object.keys(index).length};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=await verifyBestiary();
  console.log('Verified '+result.originalBodies+' original PC bodies and '+result.capturedUniforms+' captured resident uniforms across '+result.banks+' packages.');
}
