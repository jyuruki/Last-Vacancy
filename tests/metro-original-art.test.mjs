import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeMetroPlan} from '../src/metro-plan.js';
import {upgradeMetroCapture} from '../src/metro-layout.js';
import {TEXTURES} from '../src/assets-manifest.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const sha=data=>crypto.createHash('sha1').update(Buffer.from('blob '+data.length+'\0')).update(data).digest('hex');

test('source PC v39 metro textures are exact provenance-verified source bytes',()=>{
  const source=fs.readFileSync(path.join(root,'public/assets/textures/MetroMurals.png'));
  const poster=fs.readFileSync(path.join(root,'public/assets/textures/T_KasumiRail.png'));
  assert.equal(sha(source),'1a1e9520f41748dc92a730aeb7d16518b65ac49c');
  assert.equal(sha(poster),'0636e0cb4962f6e964e4f884ec60e9d0889fbd6f');
  assert.ok(TEXTURES.MetroMurals.endsWith('/assets/textures/MetroMurals.png'));
  assert.ok(TEXTURES.T_KasumiRail.endsWith('/assets/textures/T_KasumiRail.png'));
});

test('original PC murals populate every boarding platform in source-theme order',()=>{
  for(const seed of [989863237,994057541,0x3b800321,0x3bffffff]){
    const plan=makeMetroPlan({venue:'TerminalZero',requestedSeed:String(seed),nativeSeed:seed,size:(seed>>>22)&3});
    const data=upgradeMetroCapture({venue:'TerminalZero',requestedSeed:String(seed),nativeSeed:seed,size:(seed>>>22)&3,stations:[]},4);
    const images=data.meshes.filter(m=>m.tag?.startsWith('PC39/MetroMural/')||m.tag?.startsWith('PC39/RailPoster/'));
    const expected=plan.stations.reduce((n,s)=>n+s.platforms.length*6,0);
    assert.equal(images.length,expected,'two murals and one poster per platform face');
    for(const s of data.metroPlan.stations)for(const p of s.platforms)for(const roomId of [p.roomId,p.returnRoomId]){
      const local=images.filter(m=>m.room===roomId);
      assert.equal(local.length,3,'each boarding face has exactly three source prints');
      const murals=local.filter(m=>m.texture.endsWith('/MetroMurals'));
      assert.equal(murals.length,2);
      const poster=local.find(m=>m.texture.endsWith('/T_KasumiRail'));
      assert.ok(poster);
      const targetCol=s.theme%2,targetRow=Math.floor(s.theme/2);
      for(const mural of murals){
        const u=mural.uvArray[0],v=mural.uvArray[5];
        assert.ok(u>=targetCol/2&&u<(targetCol+1)/2);
        assert.ok(v>=targetRow/3&&v<(targetRow+1)/3);
      }
    }
    for(const image of images){
      assert.equal(image.solid,false);
      assert.equal(image.positionArray.length,12);
      assert.equal(image.uvArray.length,8);
      assert.deepEqual([...image.indexArray],[0,1,2,0,2,3]);
    }
  }
});
