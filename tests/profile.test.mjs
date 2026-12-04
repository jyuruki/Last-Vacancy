import test from 'node:test';
import assert from 'node:assert/strict';
import { ProfileStore, rollItem, threshold, level } from '../src/profile.js';
import { makeWeapon, weaponStats, upgradeWeapon, maxHealth, newRecord, recordKill } from '../src/rules.js';
import { WEAPONS, PERKS } from '../src/data.js';

const KEY='last-vacancy-web-profile-1';
class MemoryStorage {
  constructor(initial=null){this.values=new Map(initial===null?[]:[[KEY,initial]]);this.writes=[];this.failWrites=false;this.failReads=false;}
  getItem(key){if(this.failReads)throw new Error('storage read denied');return this.values.get(key)??null;}
  setItem(key,value){if(this.failWrites)throw new Error('QuotaExceededError');this.values.set(key,String(value));this.writes.push({key,value:String(value)});}
}
const baseline=extra=>JSON.stringify({version:1,items:[],cases:Array(9).fill(0),...extra});
const record=(id='match-1',extra={})=>({...newRecord({id,venue:'TerminalZero',size:1,seed:'12345'}),wave:7,completedWaves:6,kills:10,heads:4,specials:3,mutants:2,weapons:{Pistol:{kills:10,heads:4,specials:3,mutants:2}},...extra});

test('older headset saves survive reload and roll back failed nested edits without structuredClone', t => {
  const clone = globalThis.structuredClone;
  t.after(() => { globalThis.structuredClone = clone; });
  globalThis.structuredClone = undefined;
  const storage = new MemoryStorage();
  const store = new ProfileStore(storage);
  store.settings({venue:'Motel'});
  store.checkpoint(record());
  storage.failWrites = true;
  assert.throws(() => store.settings({venue:'Mall'}), /could not save/);
  assert.equal(store.data.settings.venue, 'Motel');
  const restored = new ProfileStore(storage);
  assert.equal(restored.data.settings.venue, 'Motel');
  assert.equal(restored.data.checkpoint.id, 'match-1');
});

test('case debit, item mint and pending reveal persist in one atomic write',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage);store.commit(p=>p.cases[8]=2);storage.writes=[];
  const item=store.openCase(8);assert.equal(storage.writes.length,1);
  const saved=JSON.parse(storage.writes[0].value);assert.equal(saved.cases[8],1);assert.equal(saved.items.length,1);assert.equal(saved.items[0].id,item.id);assert.equal(saved.pendingReveal,item.id);
  assert.equal(store.data.pendingReveal,item.id);assert.deepEqual(saved.items[0],store.data.items[0]);
});

test('closing during a reveal and reopening cannot debit another case or mint another item',()=>{
  const storage=new MemoryStorage(),first=new ProfileStore(storage);first.commit(p=>{p.cases[8]=2;p.cases[0]=2;});const prize=first.openCase(8);
  const reloaded=new ProfileStore(storage);assert.equal(reloaded.error,null);const again=reloaded.openCase(0);
  assert.equal(again.id,prize.id);assert.equal(reloaded.data.items.length,1);assert.equal(reloaded.data.cases[8],1);assert.equal(reloaded.data.cases[0],2,'pending reveal has priority over a different selected case');
  reloaded.revealDone();assert.equal(new ProfileStore(storage).data.pendingReveal,null);
  const next=reloaded.openCase(0);assert.notEqual(next.id,prize.id);assert.equal(reloaded.data.items.length,2);assert.equal(reloaded.data.cases[0],1);
});

test('quota failure while opening leaves both existing inventory and storage untouched',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage);store.commit(p=>p.cases[5]=1);const before=structuredClone(store.data),reference=store.data,disk=storage.getItem(KEY);
  storage.failWrites=true;assert.throws(()=>store.openCase(5),/could not save/);assert.strictEqual(store.data,reference);assert.deepEqual(store.data,before);assert.equal(storage.getItem(KEY),disk);
  storage.failWrites=false;const reward=store.openCase(5);assert.equal(reward.weaponId,'Knife');assert.equal(store.data.cases[5],0);assert.equal(store.data.items.length,1);
});

test('finish uses source XP weights, completed waves and a single persisted reward transaction',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage),r=record();store.checkpoint(r);storage.writes=[];
  const finished=store.finish(r),expected=10*18+4*9+3*32+2*20+6*65;
  assert.equal(finished.xp,expected);assert.equal(store.data.xp,expected);assert.equal(store.data.runs,1);assert.equal(store.data.kills,10);assert.equal(store.data.heads,4);assert.equal(store.data.bestWave,7);assert.equal(store.data.checkpoint,null);assert.equal(store.data.cases[8],1);assert.equal(storage.writes.length,1);
  assert.deepEqual(store.data.mastery.Pistol,{kills:10,heads:4,specials:3,mutants:2,bestWave:7});
  const disk=storage.getItem(KEY);assert.equal(store.finish(r),null);assert.equal(storage.getItem(KEY),disk);
  const reloaded=new ProfileStore(storage);assert.equal(reloaded.finish(r),null);assert.equal(storage.getItem(KEY),disk);assert.equal(reloaded.data.history.length,1);
});

test('an unfinished first wave earns no completed-wave XP; older records retain their fallback',()=>{
  const store=new ProfileStore(new MemoryStorage());
  assert.equal(store.finish(record('zero',{kills:0,heads:0,specials:0,mutants:0,wave:1,completedWaves:0,weapons:{}})).xp,0);
  assert.equal(store.finish(record('partial',{kills:0,heads:0,specials:0,mutants:0,wave:9,completedWaves:0,weapons:{}})).xp,0,'explicit zero is not replaced by wave minus one');
  const legacy=record('legacy',{kills:0,heads:0,specials:0,mutants:0,wave:4,weapons:{}});delete legacy.completedWaves;assert.equal(store.finish(legacy).xp,3*65);
});

test('failed match finalization keeps checkpoint and can be retried exactly once',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage),r=record('retry',{kills:100,heads:40,weapons:{Pistol:{kills:100,heads:40,specials:3,mutants:2}}});store.checkpoint(r);const disk=storage.getItem(KEY),before=structuredClone(store.data);
  storage.failWrites=true;assert.throws(()=>store.finish(r),/could not save/);assert.deepEqual(store.data,before);assert.equal(storage.getItem(KEY),disk);assert.equal(store.data.checkpoint.id,'retry');
  storage.failWrites=false;const result=store.finish(r);assert.ok(result.newItems.length>0,'mastery cosmetics are part of successful commit');assert.equal(store.data.runs,1);assert.equal(store.data.checkpoint,null);
  assert.equal(new ProfileStore(storage).finish(r),null);assert.equal(store.data.items.filter(i=>i.award==='Service ribbon').length,1);
});

test('malformed saved bytes remain exportable and normal actions refuse to overwrite them',()=>{
  for(const bytes of ['{broken-json',JSON.stringify({version:99,items:[],cases:[]})]){
    const storage=new MemoryStorage(bytes),store=new ProfileStore(storage);assert.ok(store.error);assert.equal(store.export(),bytes);
    assert.throws(()=>store.settings({sound:0}),/unreadable/);assert.equal(storage.getItem(KEY),bytes);assert.equal(storage.writes.length,0);
    assert.throws(()=>store.import('{also-broken'));assert.equal(store.export(),bytes);assert.equal(storage.getItem(KEY),bytes);
    store.import(baseline({xp:123}));assert.equal(store.error,null);assert.equal(store.data.xp,123);assert.equal(new ProfileStore(storage).data.xp,123);
  }
});

test('a failed import preserves both the previously readable save and its in-memory profile',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage);store.settings({sound:.4});const disk=storage.getItem(KEY),before=structuredClone(store.data);storage.failWrites=true;
  assert.throws(()=>store.import(baseline({xp:999})));assert.deepEqual(store.data,before);assert.equal(storage.getItem(KEY),disk);
});

test('import clamps cosmetic variations, drops invalid definitions and removes broken equipment links',()=>{
  const valid={id:'one',weaponId:'Knife',caseIndex:5,rarity:5,wear:4.2,shape:99,pattern:-200,favorite:1},low={id:'two',weaponId:'Carbine',caseIndex:0,rarity:1,wear:-4,shape:-2,pattern:9999999};
  const store=new ProfileStore(new MemoryStorage());store.import(baseline({items:[valid,low,{...valid,id:'bad-weapon',weaponId:'NoSuchWeapon'},{...valid,id:'bad-rarity',rarity:42}],cases:[-3,1.9,99999999],equipped:{Knife:'one',Carbine:'one',Pistol:'absent'},pendingReveal:'absent'}));
  assert.equal(store.data.items.length,2);assert.equal(store.data.items[0].wear,1);assert.equal(store.data.items[0].shape,5);assert.equal(store.data.items[0].pattern,1);assert.equal(store.data.items[0].favorite,true);
  assert.equal(store.data.items[1].wear,0);assert.equal(store.data.items[1].shape,0);assert.equal(store.data.items[1].pattern,999999);assert.deepEqual(store.data.cases.slice(0,3),[0,1,1000000]);assert.equal(store.data.cases.length,9);
  assert.deepEqual(store.data.equipped,{Knife:'one'});assert.equal(store.data.pendingReveal,null);
});

test('equipping, favoriting and changing cosmetic rarity/wear never changes match capabilities',()=>{
  const store=new ProfileStore(new MemoryStorage()),perks=new Set(PERKS.map(p=>p.id));
  store.commit(p=>{p.items=WEAPONS.map((w,n)=>({id:`skin-${n}`,weaponId:w.id,caseIndex:0,rarity:n%6,wear:n/WEAPONS.length,shape:n%6,pattern:n+1}));p.items.push({id:'knife',weaponId:'Knife',caseIndex:5,rarity:5,wear:1,shape:5,pattern:999999});});
  for(const w of WEAPONS){const gun=makeWeapon(w.id),before=weaponStats(gun,perks,'Heavy Hand'),copy=structuredClone(gun);store.equip(store.data.items.find(i=>i.weaponId===w.id).id);store.favorite(store.equipped(w.id).id);
    assert.deepEqual(weaponStats(gun,perks,'Heavy Hand'),before);assert.deepEqual(gun,copy,'skin does not mutate current weapon');
    assert.deepEqual(weaponStats({...gun,...{rarity:5,wear:1,pattern:999999,shape:5}},perks,'Heavy Hand'),before,'cosmetic fields are ignored even if present on a weapon object');
    assert.deepEqual(makeWeapon(w.id),copy,'next-run starter has unchanged stats');
  }
  store.equip('knife');assert.equal(maxHealth(new Set()),100);assert.equal(maxHealth(perks),200);
  const gun=makeWeapon('Pistol');upgradeWeapon(gun,'Electrical');assert.ok(weaponStats(gun).damage>weaponStats(makeWeapon('Pistol')).damage,'only a current-match upgrade changes damage');
});

test('kill bookkeeping separates firearm mastery from environmental kills',()=>{
  const r=newRecord({id:'stats',venue:'Vertigo',size:0,seed:'x'});recordKill(r,{type:'carrier',mutations:['Armored']},{headshot:true,weaponId:'Carbine'});recordKill(r,{type:'normal',mutations:[]},{weaponId:'Trap'});recordKill(r,{type:'boss',mutations:[]},{weaponId:'Knife'});
  assert.equal(r.kills,3);assert.equal(r.heads,1);assert.equal(r.specials,2);assert.equal(r.mutants,1);assert.equal(r.bosses,1);assert.equal(r.weapons.Carbine.kills,1);assert.equal(r.weapons.Knife.kills,1);assert.equal(r.weapons.Trap,undefined);
});

test('account level thresholds are cosmetic-only deterministic milestones',()=>{assert.equal(level(0),1);assert.equal(level(threshold(2)-1),1);assert.equal(level(threshold(2)),2);assert.equal(level(threshold(100)),100);});

test('legacy level-100 profiles do not prestige automatically and imported counters normalize safely',()=>{
  const bytes=baseline({xp:threshold(100)+1200,kills:123,settings:{autoFire:false}}),storage=new MemoryStorage(bytes),store=new ProfileStore(storage);
  assert.equal(store.data.prestige,0);assert.equal(store.data.xp,threshold(100)+1200);assert.equal(store.data.kills,123);assert.equal(store.data.settings.autoFire,false);
  assert.equal(storage.getItem(KEY),bytes);assert.equal(storage.writes.length,0,'opening an old profile never rewrites or spends its XP');
  for(const [value,expected] of [[undefined,0],[-4,0],['bad',0],['Infinity',0],[3.8,3],['4',4]]){
    store.import(baseline({xp:threshold(100),prestige:value}));
    assert.equal(store.data.prestige,expected);assert.equal(store.data.xp,threshold(100));
    assert.equal(new ProfileStore(storage).data.prestige,expected);
  }
});

test('explicit prestige consumes the native level-100 threshold and preserves the whole collection and career',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage),item={id:'keepsake',weaponId:'Pistol',caseIndex:0,rarity:2,wear:.12,shape:0,pattern:34,favorite:true};
  store.saveLayout(record('layout'),'Favorite route');
  store.commit(p=>{
    Object.assign(p,{xp:threshold(100)+threshold(5),prestige:2,kills:12345,heads:456,bestWave:70,runs:80,items:[item],equipped:{Pistol:item.id},mastery:{Pistol:{kills:12345,heads:456,specials:90,mutants:40,bestWave:70}},history:[record('old')],finalized:['old'],achievements:['Pistol.Veteran'],pendingReveal:item.id,dust:25,checkpoint:record('checkpoint'),gallery:{stands:[4,1,0],items:[item.id,'','']}});
    p.cases[8]=3;p.settings.autoFire=false;p.settings.sights.Pistol='Magnified';
  });
  const before=structuredClone(store.data);storage.writes=[];
  assert.equal(threshold(100),3999600);
  assert.deepEqual(store.prestige(),{prestige:3,level:5,xp:threshold(5)});
  assert.equal(storage.writes.length,1,'the debit and counter become durable together');
  assert.deepEqual({...store.data,xp:before.xp,prestige:before.prestige},before,'prestige grants no new rewards and changes no unrelated profile fields');
  const restored=new ProfileStore(storage);assert.equal(restored.data.prestige,3);assert.equal(restored.data.xp,threshold(5));
  const imported=new ProfileStore(new MemoryStorage());imported.import(store.export());assert.equal(imported.data.prestige,3);assert.equal(imported.data.xp,threshold(5));
});

test('prestige requires level 100 and each explicit action exchanges exactly one threshold',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage);
  store.import(baseline({xp:threshold(100)-1}));const before=store.export(),disk=storage.getItem(KEY),writes=storage.writes.length;
  assert.throws(()=>store.prestige(),/level 100/);assert.equal(store.export(),before);assert.equal(storage.getItem(KEY),disk);assert.equal(storage.writes.length,writes);
  store.import(baseline({xp:2*threshold(100)}));
  assert.deepEqual(store.prestige(),{prestige:1,level:100,xp:threshold(100)});
  assert.deepEqual(store.prestige(),{prestige:2,level:1,xp:0});
  assert.throws(()=>store.prestige(),/level 100/);assert.equal(store.data.prestige,2);
});

test('a failed prestige write preserves XP and the counter and a retry charges once',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage);store.import(baseline({xp:threshold(100)+321,prestige:4}));
  const before=structuredClone(store.data),reference=store.data,disk=storage.getItem(KEY);storage.failWrites=true;
  assert.throws(()=>store.prestige(),/could not save/);assert.strictEqual(store.data,reference);assert.deepEqual(store.data,before);assert.equal(storage.getItem(KEY),disk);
  storage.failWrites=false;assert.deepEqual(store.prestige(),{prestige:5,level:1,xp:321});
  const restored=new ProfileStore(storage);assert.equal(restored.data.prestige,5);assert.equal(restored.data.xp,321);
});

test('salvaging a pending reward cannot leave case opening stuck on a missing item',()=>{
  const store=new ProfileStore(new MemoryStorage());store.commit(p=>p.cases[0]=2);const item=store.openCase(0);store.salvage(item.id);
  assert.equal(store.data.pendingReveal,null,'removing the unrevealed item clears its pending reference');assert.equal(store.data.cases[0],1);const next=store.openCase(0);assert.ok(next);assert.notEqual(next.id,item.id);
});

test('invalid crafting indices cannot consume cosmetic currency',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage);store.commit(p=>p.dust=100);const disk=storage.getItem(KEY);
  for(const invalid of [-1,9,1.5,NaN]){assert.throws(()=>store.craftCase(invalid));assert.equal(store.data.dust,100);assert.equal(storage.getItem(KEY),disk);}
});

test('a storage read error cannot silently replace an unreadable existing profile with a fresh one',()=>{
  const storage=new MemoryStorage(baseline({xp:12345}));storage.failReads=true;const store=new ProfileStore(storage);assert.ok(store.error);storage.failReads=false;
  const disk=storage.getItem(KEY);assert.throws(()=>store.settings({sound:.2}));assert.equal(storage.getItem(KEY),disk);assert.throws(()=>store.export(),/did not allow.*save to be read/,'fresh defaults must not masquerade as a backup of inaccessible data');
});

test('auto-fire defaults on for new and legacy profiles without changing existing settings',()=>{
  assert.equal(new ProfileStore(new MemoryStorage()).data.settings.autoFire,true);
  const old=baseline({settings:{sensitivity:1.7,sound:.3,venue:'Motel'}}),storage=new MemoryStorage(old),store=new ProfileStore(storage);
  assert.equal(store.data.settings.autoFire,true);assert.equal(store.data.settings.sensitivity,1.7);assert.equal(store.data.settings.sound,.3);assert.equal(store.data.settings.venue,'Motel');
  assert.equal(storage.getItem(KEY),old,'reading a legacy profile does not overwrite its stored bytes');
  store.import(old);assert.equal(store.data.settings.autoFire,true);assert.equal(JSON.parse(storage.getItem(KEY)).settings.autoFire,true);
});

test('auto-fire off persists across reload and backup restore, and switching on persists too',()=>{
  const storage=new MemoryStorage(),store=new ProfileStore(storage);store.settings({autoFire:false});
  assert.equal(store.data.settings.autoFire,false);assert.equal(new ProfileStore(storage).data.settings.autoFire,false);
  const backup=store.export(),restored=new ProfileStore(new MemoryStorage());restored.import(backup);
  assert.equal(restored.data.settings.autoFire,false);assert.equal(JSON.parse(restored.export()).settings.autoFire,false);
  restored.settings({autoFire:true});assert.equal(new ProfileStore(restored.storage).data.settings.autoFire,true);
});
