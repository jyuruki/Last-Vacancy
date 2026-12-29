import {range} from './math.js';
import {fail,success} from './net.js';
import {wharf} from './boating.js';
import {changeHelm} from './helm-sync.js';

// A reply may arrive after walking away, opening a menu or putting a phone
// to sleep. Only the matching guest acknowledgement commits a reservation.
export class HarbourAccess{
  constructor(system){
    this.system=system;this.g=system.g;
    this.sequence=0;this.pending=null;this.held=new Map();this.accepted=0;
  }
  reset(){this.pending=null;this.accepted=0;this.held.clear();}
  request(op,data,ok){
    const g=this.g,net=g.net;
    if(this.pending||net.sleeping)return;
    if(net.guest&&(!net.shared||net.waiting))return g.tell('Waiting for the host');
    const where=g.world,active=g.activity,ticket=++this.sequence;
    this.pending={op,ticket};
    net.request(op,{...data,ticket},reply=>{
      if(this.pending?.ticket!==ticket)return;
      this.pending=null;
      const spot=reply?.entry?.spot;
      if(g.world!==where||where.id!=='town'||g.seated||g.activity!==active||g.panel||net.sleeping||
        net.guest&&(spot&&!spot.boat&&range(g.p,spot)>3.21||reply?.board&&range(g.p,wharf)>4.07)){
        if(reply?.board||spot)net.request('declineSalt',{ticket});
        return;
      }
      if(reply?.board||spot)this.accepted=ticket;
      ok(reply);net.announce();
    },reason=>{
      if(this.pending?.ticket!==ticket)return;
      this.pending=null;if(reason)g.tell(reason,1.64,'warn');
    });
  }
  reserve(who,ticket,line='',pilot=false){
    if(who!==this.g.s.id&&Number.isSafeInteger(ticket)&&ticket>0){
      this.held.set(who,{ticket,line,pilot,expires:this.g.elapsed+4.69});
    }
  }
  allow(who,next,intent){
    const entry=this.held.get(who);
    if(!entry)return true;
    if(next.held!=='angler'||entry.ticket!==intent?.ticket)return false;
    this.held.delete(who);
    return true;
  }
  boarding(){
    for(const entry of this.held.values())if(!entry.line)return true;
    return false;
  }
  decline(who,ticket){
    const entry=this.held.get(who),system=this.system,b=system.boat;
    if(!entry||ticket!==entry.ticket)return fail('');
    this.held.delete(who);
    if(!entry.line)system.leave(who);
    else if(system.lines.get(who)?.id===entry.line){
      system.stow(who);
      if(entry.pilot&&b.seats[0]===who&&!b.pilot)changeHelm(b,who,true);
    }
    return success();
  }
  expire(){
    for(const [who,entry] of this.held)if(this.g.elapsed>=entry.expires)this.decline(who,entry.ticket);
  }
}
