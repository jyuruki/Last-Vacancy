import test from 'node:test';
import assert from 'node:assert/strict';
import { ProfileStore } from '../src/profile.js';
import { canExhibit } from '../src/gallery-state.js';

function storage() {
  let value = null;
  return {getItem: () => value, setItem(_key, next) { value = next; }};
}
const finish = {id:'collected-finish',weaponId:'Pistol',rarity:2,caseIndex:0,shape:0,wear:.12,pattern:34};

test('older profiles acquire three empty display choices without changing their cosmetics, history or controls', () => {
  const store = storage(), profile = new ProfileStore(store);
  const old = {...profile.data, items:[finish], equipped:{Pistol:finish.id}};
  delete old.gallery;
  old.settings.autoFire = false;
  profile.import(JSON.stringify(old));
  assert.deepEqual(profile.data.gallery,{stands:[1,0,0],items:['','','']});
  assert.equal(profile.data.settings.autoFire,false);
  assert.equal(profile.equipped('Pistol').id,finish.id);
  assert.deepEqual(profile.data.history,old.history);
  assert.deepEqual(new ProfileStore(store).data.gallery,profile.data.gallery);
});

test('gallery decoration persists independently of equipment and rolls back when storage cannot save', () => {
  const store = storage(), profile = new ProfileStore(store);
  profile.import(JSON.stringify({...profile.data,items:[finish],runs:1}));
  profile.display(2,{style:2,itemId:finish.id});
  assert.deepEqual(new ProfileStore(store).data.gallery,{stands:[1,0,2],items:['','',finish.id]});
  assert.equal(profile.equipped('Pistol'),null);
  assert.equal(profile.data.xp,0);
  assert.equal(profile.data.runs,1);
  const before=profile.export();
  store.setItem=()=>{throw Error('Quota exceeded');};
  assert.throws(()=>profile.display(2,{style:0,itemId:''}),/could not save/);
  assert.equal(profile.export(),before);
});

test('locked awards and absent finishes cannot be installed, and broken imported display links are removed', () => {
  const profile=new ProfileStore(storage());
  assert.throws(()=>profile.display(0,{style:3}),/not been earned/);
  assert.throws(()=>profile.display(0,{itemId:'absent'}),/not in your collection/);
  assert.throws(()=>profile.display(3,{style:0}),/three gallery stands/);
  profile.import(JSON.stringify({...profile.data,gallery:{stands:[99,-1,2],items:['deleted']}}));
  assert.deepEqual(profile.data.gallery,{stands:[1,0,2],items:['','','']});
  assert.ok(canExhibit({...profile.data,bestWave:10},3));
  assert.ok(canExhibit({...profile.data,mastery:{Pistol:{specials:50}}},5));
  assert.ok(canExhibit({...profile.data,achievements:['Knife.Breaker of crowns']},7));
  assert.ok(canExhibit({...profile.data,history:[{questComplete:true}]},8));
});

test('salvaging a displayed finish clears every selected reference in the same saved transaction', () => {
  const store=storage(),profile=new ProfileStore(store),other={...finish,id:'other-finish',weaponId:'Knife',caseIndex:5};
  profile.import(JSON.stringify({...profile.data,items:[finish,other],equipped:{Pistol:finish.id,Knife:other.id},pendingReveal:finish.id,gallery:{stands:[1,2,3],items:[finish.id,finish.id,other.id]}}));
  const before=profile.export(),disk=store.getItem(),save=store.setItem;
  store.setItem=()=>{throw Error('Quota exceeded');};
  assert.throws(()=>profile.salvage(finish.id),/could not save/);assert.equal(profile.export(),before);assert.equal(store.getItem(),disk);
  store.setItem=save;profile.salvage(finish.id);
  assert.deepEqual(profile.data.gallery,{stands:[1,2,3],items:['','',other.id]});
  assert.deepEqual(profile.data.items.map(item=>item.id),[other.id]);assert.deepEqual(profile.data.equipped,{Knife:other.id});assert.equal(profile.data.pendingReveal,null);assert.equal(profile.data.dust,15);
  assert.deepEqual(new ProfileStore(store).data.gallery,profile.data.gallery);
});
