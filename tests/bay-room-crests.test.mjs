import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {WebSocket} from 'ws';
import {attachRooms,PROTOCOL} from '../server/rooms.mjs';
import {crests,embroider} from '../src/bay/heraldry.js';
import {Group} from 'three';
import {bake,dispose} from '../src/bay/kit.js';

test('Four colors and four geometric cape crests each bake into one draw',()=>{
  assert.equal(new Set(crests.map(c=>c.color)).size,4);
  assert.equal(new Set(crests.map(c=>c.glyph)).size,4);
  const patterns=new Set();
  for(let i=0;i<4;i++){
    const cape=new Group();
    embroider(cape,i,'#fed181','#873750');
    bake(cape);
    assert.equal(cape.children.length,1);
    patterns.add(cape.children[0].geometry.attributes.position.array.join(','));
    dispose(cape);
  }
  assert.equal(patterns.size,4);
});

test('Room assigns unique crests and keeps them through departures, replacements and reversed rejoin order',{timeout:10000},async t=>{
  const http=createServer();
  attachRooms(http);http.listen(0,'127.0.0.1');await once(http,'listening');
  const all=new Set();
  t.after(async()=>{
    for(const socket of all)socket.terminate();
    await new Promise(done=>http.close(done));
  });
  let code,host;
  const roster=client=>new Promise((resolve,reject)=>{
    function receive(data){
      const m=JSON.parse(data);
      if(m.type==='welcome')code=m.code;
      if(m.type==='error')reject(new Error(m.reason));
      if(m.type==='roster'){
        client.off('message',receive);
        resolve(Object.fromEntries(m.players.map(p=>[p.name,p.crest])));
      }
    }
    client.on('message',receive);
  });
  async function connect(name,expected){
    const c=new WebSocket('ws://127.0.0.1:'+http.address().port+'/rooms');
    all.add(c);await once(c,'open');const result=roster(c),confirmed=host&&roster(host);
    c.send(JSON.stringify({type:code?'join':'host',id:'player-'+name,code,version:PROTOCOL,name,crest:0}));
    assert.deepEqual(await result,expected);
    if(confirmed)assert.deepEqual(await confirmed,expected);
    return c;
  }
  host=await connect('h',{h:0});
  async function leave(c,expected){
    const result=roster(host);
    c.send(JSON.stringify({type:'leave'}));
    assert.deepEqual(await result,expected);
  }
  const a=await connect('a',{h:0,a:1});
  const b=await connect('b',{h:0,a:1,b:2});
  await connect('c',{h:0,a:1,b:2,c:3});
  await leave(a,{h:0,b:2,c:3});
  await leave(b,{h:0,c:3});
  await connect('b',{h:0,c:3,b:2});
  const d=await connect('d',{h:0,c:3,b:2,d:1});
  await leave(d,{h:0,c:3,b:2});
  await connect('a',{h:0,c:3,b:2,a:1});
});
