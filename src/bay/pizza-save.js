import {BOTH,SPOKES,ingredients,evaluate,menu} from './pizza-food.js';
import {kitchen,spacing} from './pizza-plan.js';
import {stateName} from './drone-flight.js';
import {residences} from './geography.js';
import {paymentKey} from './wallet-save.js';

const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const time=n=>Number.isFinite(n)&&n>=0;
const recipe=k=>typeof k==='string'&&Object.hasOwn(menu,k);
const seat=(i,list)=>count(i)&&i<list.length;
const numbers=(o,...names)=>names.every(k=>Number.isFinite(o[k]));
const array=(v,size,test)=>Array.isArray(v)&&v.length===size&&v.every(test);
const stages={
  board:['raw'],oven:['baking'],rack:['baked','boxed'],fold:['baked'],
  held:['raw','baked','boxed'],throw:['raw','baked','boxed'],set:['raw','baked','boxed'],
  meal:['slices'],take:['boxed'],cargo:['boxed']
};
const visiting=['arrive','enter','line','order','waiting','collect','receive','leave','out','street'];
function check(value){if(!value)throw Error('Incomplete Pier Pizza record');}
function reserve(set,value){
  check(!set.has(value));set.add(value);
}
function checkPie(o){
  const p=o.pie;
  check(record(p)&&typeof p.placed==='boolean'&&count(p.tosses)&&count(p.catches)&&p.catches<=p.tosses);
  check(array(p.shape,SPOKES,v=>Number.isFinite(v)&&v>0&&v<=1.2));
  check(array(p.layers,ingredients.length,v=>count(v)&&v<=BOTH));
  // Unfinished or incorrect boards are playable. A pan which has already
  // left a board must still pass one complete recipe orientation.
  if(o.stage!=='board')check(evaluate(p,o.recipe).correct);
  check(record(o.effort)&&Object.entries(o.effort).every(([who,steps])=>
    paymentKey(who)&&Array.isArray(steps)&&steps.every(paymentKey)));
}
function checkDrone(p,i,order){
  check(record(p)&&p.index===i&&Object.hasOwn(stateName,p.state)&&
    numbers(p,'x','y','z','vx','vy','vz','yaw','pitch','lean','bank')&&time(p.t)&&time(p.dist));
  if(!order){check(!p.order&&(p.state==='rest'||p.state==='return'));return;}
  check(p.order===order.id);
  if(order.stage==='cargo')check(p.state!=='rest'&&p.state!=='return'&&p.home===order.home);
  else check(p.state==='rest');
}

// Validate across tickets as well as within each one. Dropping a mismatched
// order would orphan paid work, reserved pads or customers already waiting.
export function checkKitchen(s){
  if(s==null)return;
  check(record(s)&&s.version===1&&paymentKey(s.session)&&count(s.issued)&&count(s.serial)&&time(s.t)&&
    count(s.arrivals)&&count(s.served)&&count(s.revision)&&time(s.nextGuest)&&
    typeof s.walk==='boolean'&&typeof s.online==='boolean'&&array(s.kitchens,kitchen.prep.length,count));
  check(record(s.deck)&&paymentKey(s.deck.seed)&&count(s.deck.round)&&Array.isArray(s.deck.stack)&&s.deck.stack.every(recipe));
  check(Array.isArray(s.orders)&&s.orders.length<=9&&Array.isArray(s.people)&&s.people.length<=8&&
    Array.isArray(s.pads)&&s.pads.length===kitchen.pads.length&&Array.isArray(s.history));
  const ids=new Set(),tickets=new Set(),boards=new Set(),boxes=new Set(),waits=new Set(),tables=new Set();
  const homes=new Set(),pads=new Map(),people=new Map(),belt=[];
  const identify=id=>{
    check(paymentKey(id)&&id.startsWith(s.session+'-'));
    const suffix=id.slice(s.session.length+1);
    const n=parseInt(suffix,36);
    check(n>0&&n<=s.issued&&n.toString(36)===suffix);
    reserve(ids,id);
  };
  for(const q of s.history){
    check(record(q)&&count(q.number)&&q.number<=s.serial&&count(q.cash));
    identify(q.id);reserve(tickets,q.number);
  }
  if(s.offer!=null){
    check(record(s.offer)&&recipe(s.offer.recipe)&&seat(s.offer.home,residences));
    identify(s.offer.id);reserve(homes,s.offer.home);
  }
  for(const p of s.people){
    check(record(p)&&recipe(p.recipe)&&visiting.includes(p.step)&&time(p.clock)&&
      numbers(p,'x','z','yaw','phase','walk')&&count(p.look)&&count(p.seq));
    identify(p.id);people.set(p.id,p);
  }
  let pickup=false,sharing=0;
  for(const o of s.orders){
    check(record(o)&&count(o.number)&&o.number<=s.serial&&recipe(o.recipe)&&time(o.since)&&
      Object.hasOwn(stages,o.stage)&&stages[o.stage].includes(o.form));
    identify(o.id);reserve(tickets,o.number);
    checkPie(o);
    if(o.form==='raw'){check(seat(o.board,kitchen.prep));reserve(boards,o.board);}
    else check(o.board===-1);
    if(o.stage==='oven'){check(time(o.start));belt.push(o.start);}
    if(o.stage==='fold'){
      check(seat(o.box,kitchen.boxes)&&count(o.flaps)&&o.flaps<=3);reserve(boxes,o.box);
    }
    if(o.kind==='counter'){
      const c=people.get(o.customer);
      check(c&&c.order===o.id&&c.number===o.number&&c.recipe===o.recipe&&c.wait===o.wait&&seat(o.wait,kitchen.waits));
      reserve(waits,o.wait);people.delete(o.customer);
      if(o.stage==='take'){check(!pickup&&['collect','receive'].includes(c.step));pickup=true;}
      else check(c.step==='waiting');
    }else if(o.kind==='online'){
      check(seat(o.home,residences)&&seat(o.pad,s.pads)&&!pads.has(o.pad));
      reserve(homes,o.home);pads.set(o.pad,o);
    }else check(o.kind==='table'&&++sharing<=2);
    if(o.stage==='cargo')check(o.kind==='online');
    if(o.stage==='take')check(o.kind==='counter');
    if(o.stage==='meal'){
      check(o.kind==='table'&&seat(o.table,kitchen.tables)&&count(o.slices)&&o.slices>=1&&o.slices<=6);
      reserve(tables,o.table);
    }
  }
  for(const p of people.values())check(!['waiting','collect','receive'].includes(p.step));
  check(belt.length<=3);
  belt.sort((a,b)=>a-b);
  for(let i=1;i<belt.length;i++)check(belt[i]-belt[i-1]>=spacing-.001);
  for(let i=0;i<s.pads.length;i++)checkDrone(s.pads[i],i,pads.get(i));
}
