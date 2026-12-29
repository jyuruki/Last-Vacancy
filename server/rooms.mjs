import {randomInt} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode=()=>Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('');
const safeId=value=>typeof value==='string'&&/^[a-z0-9-]{8,60}$/i.test(value);
const send=(connection,payload)=>{
  if(connection?.readyState!==WebSocket.OPEN||connection.bufferedAmount>450000)return false;
  connection.send(JSON.stringify(payload));return true;
};
// Four heraldic marks per room. Keep a returning player's mark when
// available and never renumber the remaining party as someone leaves.
function takeCrest(room,id){
  const slots=room.crests;
  let i=slots.indexOf(id);
  if(i<0)i=slots.findIndex(key=>!key);
  if(i<0)i=slots.findIndex(key=>!room.peers.has(key));
  slots[i]=id;
  return i;
}
export const PROTOCOL=2;
export function attachRooms(server,{prefix='/rooms'}={}){
  const ws=new WebSocketServer({noServer:true,maxPayload:160*1024,perMessageDeflate:false});
  const rooms=new Map();
  const broadcast=(room,message,except)=>{
    for(const client of room.peers.values())if(client!==except)send(client,message);
  };
  function list(room){
    broadcast(room,{type:'roster',players:[...room.peers.values()].map(p=>p.identity),locked:room.locked,host:room.host.identity.id});
  }
  function leave(socket){
    const room=socket.room;if(!room)return;
    socket.room=null;
    if(room.peers.get(socket.identity.id)!==socket)return;
    room.peers.delete(socket.identity.id);
    if(room.host===socket){
      rooms.delete(room.code);
      for(const guest of room.peers.values()){
        guest.room=null;send(guest,{type:'ended',reason:'The host closed the room.'});
        guest.close(1000,'Host left');
      }
      room.peers.clear();return;
    }
    room.allowed.add(socket.identity.id);list(room);
  }
  function receive(s,m){
    if(!m||typeof m.type!=='string')return;
    const room=s.room;
    if(!room){
      const fail=reason=>{send(s,{type:'error',reason});s.close(1008);};
      if(m.version!==PROTOCOL)return fail('Refresh both games to the same version.');
      if(!['host','join'].includes(m.type)||!safeId(m.id))return fail('Invalid player identity.');
      const profile={id:m.id,name:String(m.name||'Guest').trim().slice(0,18)||'Guest'};
      let r;
      if(m.type==='host'){
        if(rooms.size>=64)return fail('This local server is full.');
        let code;do{code=makeCode();}while(rooms.has(code));
        r={code,locked:false,crests:Array(4).fill(null),allowed:new Set(),peers:new Map(),host:s};rooms.set(code,r);
      }else{
        r=rooms.get(String(m.code).toUpperCase().trim());
        if(!r)return fail('Room not found on this server.');
        if(r.locked&&!r.allowed.has(m.id))return fail('The host locked this room.');
        if(r.peers.size>=4)return fail('All four places are taken.');
        if(r.peers.has(m.id))return fail('This household is already in the room.');
      }
      profile.crest=takeCrest(r,m.id);
      s.identity=profile;s.room=r;r.peers.set(m.id,s);
      send(s,{type:'welcome',code:r.code,host:r.host.identity.id,version:PROTOCOL});list(r);return;
    }
    const host=room.host===s,from=s.identity.id;
    if(m.type==='leave'){leave(s);s.close(1000);return;}
    if(m.type==='lock'&&host){room.locked=!!m.value;list(room);return;}
    if(m.type==='boot'&&host&&m.to!==from){
      const guest=room.peers.get(m.to);if(!guest)return;
      send(guest,{type:'ended',reason:'You left the party.'});leave(guest);room.allowed.delete(m.to);guest.close(1000);return;
    }
    if(m.type==='pose'){
      if(!host)send(room.host,{type:'pose',from,data:m.data});
      return;
    }
    if(m.type==='request'&&!host){
      send(room.host,{type:'request',from,seq:m.seq,op:m.op,data:m.data});return;
    }
    if(m.type==='ack'&&!host){send(room.host,{type:'ack',from,key:m.key});return;}
    if(host&&['frame','result','event','receipt','setup'].includes(m.type)){
      if(m.to)send(room.peers.get(m.to),m);else broadcast(room,m,s);
    }
  }
  const upgrade=(req,socket,head)=>{
    const url=req.url?.split('?')[0]||'';
    if(url!==prefix&&!url.endsWith('/rooms'))return;
    if(req.headers.origin){
      try{if(new URL(req.headers.origin).host!==req.headers.host)return socket.destroy();}
      catch{return socket.destroy();}
    }
    ws.handleUpgrade(req,socket,head,conn=>ws.emit('connection',conn,req));
  };
  server.on('upgrade',upgrade);
  ws.on('connection',s=>{
    s.alive=true;s.windowStart=Date.now();s.packets=0;
    s.on('pong',()=>s.alive=true);
    s.on('message',(payload,binary)=>{
      if(binary)return;
      const now=Date.now();
      if(now-s.windowStart>=1000){s.windowStart=now;s.packets=0;}
      if(++s.packets>160)return;
      try{receive(s,JSON.parse(payload.toString('utf8')));}catch{s.close(1008,'Invalid packet');}
    });
    s.on('close',()=>leave(s));s.on('error',()=>leave(s));
  });
  const timer=setInterval(()=>{
    for(const c of ws.clients){
      if(!c.alive){c.terminate();continue;}
      c.alive=false;c.ping();
    }
  },15000);timer.unref?.();
  const close=()=>{clearInterval(timer);server.off('upgrade',upgrade);for(const client of ws.clients)client.terminate();ws.close();};
  server.once('close',close);
  return {rooms,close};
}
