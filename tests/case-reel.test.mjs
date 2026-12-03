import test from 'node:test';
import assert from 'node:assert/strict';
import { caseStrip, reelPosition } from '../src/case-reel.js';
import { WEAPONS } from '../src/data.js';
import { ProfileStore } from '../src/profile.js';

test('every reel shows only possible case contents and stops on the exact persisted finish', () => {
  const values = new Map();
  const storage = {getItem:key=>values.get(key) || null,setItem:(key,value)=>values.set(key,value)};
  const profile = new ProfileStore(storage);
  profile.commit(p=>p.cases.fill(1));
  for (let ci = 0; ci < 9; ci++) {
    const award = profile.openCase(ci), saved = [...values.values()][0];
    const {cards,winnerIndex} = caseStrip(award);
    assert.strictEqual(cards[winnerIndex], award);
    assert.ok(winnerIndex > 6 && winnerIndex < cards.length-1);
    const pool = ci===5 ? [] : Array.from({length:6},(_,j)=>WEAPONS[(ci+5*j)%WEAPONS.length].id);
    if(ci>=5)pool.push('Knife');
    for(const item of cards){
      assert.ok(pool.includes(item.weaponId));
      assert.equal(item.caseIndex,ci);
    }
    assert.equal([...values.values()][0], saved, 'cosmetic preview must not write to the profile');
    assert.equal(profile.data.cases[ci],0);
    assert.equal(profile.data.items.length,ci+1);
    assert.deepEqual(new ProfileStore(storage).openCase(ci),award);
    profile.revealDone();
  }
});

test('the center marker lands on the winner and stays there through the reveal hold', () => {
  const winningIndex=18;
  const early=reelPosition(600,winningIndex)-reelPosition(300,winningIndex);
  const late=reelPosition(2700,winningIndex)-reelPosition(2400,winningIndex);
  assert.ok(early > late && late>0);
  assert.equal(reelPosition(3000,winningIndex),winningIndex);
  assert.equal(reelPosition(3750,winningIndex),winningIndex);
  assert.equal(reelPosition(0,winningIndex,true),winningIndex);
});
