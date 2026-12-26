import {installStorage} from './offline.js';
import {Household} from './save.js';
import {Bay} from './runtime.js';
import {installMap} from './map.js';
import {installParty} from './net.js';
import {installIdentity} from './studio.js';
import {installShops} from './shops.js';
import {installArsenal} from './arsenal.js';
import {installMotel} from './motel.js';
import {installCourt} from './court.js';
import {installFishing} from './fishing.js';
import {installArchitect} from './architect.js';
import {installArcade} from './pixel/index.js';
import {installMotors} from './motors.js';
import {installPizza} from './pizza.js';
import {installBell} from './bell.js';
import {installMenus} from './menus.js';

export async function startBay(){
  const query=new URLSearchParams(location.search);
  const lab=location.hostname==='127.0.0.1'||location.hostname==='localhost'||location.hostname==='[::1]';
  const slot=lab&&query.has('lab')?'.test-'+(query.get('lab')||'1').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,35):'';
  const store=await new Household(slot).open();
  const g=new Bay(store,!!slot);
  installMenus(g);installStorage(g);installMap(g);installParty(g);installIdentity(g);installShops(g);installArsenal(g);installMotel(g);
  installBell(g);installPizza(g);installCourt(g);installMotors(g);installFishing(g);installArchitect(g);installArcade(g);
  await g.start();
}
