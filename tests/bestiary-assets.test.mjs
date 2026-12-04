import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyBestiary } from '../scripts/verify-bestiary.mjs';

test('all source bestiary bodies and captured resident uniforms retain their recorded geometry and clothing',async()=>{
  assert.deepEqual(await verifyBestiary(),{originalBodies:131,capturedUniforms:44,banks:8});
});
