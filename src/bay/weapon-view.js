import {WEAPON_BY_ID} from '../data.js';
import {attachSight,drawSight,scopeBlend} from '../sights.js';
import {clamp,damp,esc,mix} from './math.js';
import {group,blob,lit,dispose} from './kit.js';
import {fingers,makeSupplies,poseSupply,armTo,wristInRig,timed,PHASE} from './weapon-hands.js';
import {rigWeapon,operate,shortArm,opticMount} from './weapon-parts.js';
import {gunArt,knifeArt} from './weapon-shapes.js';
import {finishFor} from './career.js';
import {poseTonic} from './tonic.js';

const readyHeight={Pistol:.128,Carbine:.173};
const amber='#fff39c';
function heldOnly(obj){obj.traverse(o=>{o.castShadow=false;o.receiveShadow=false;});}

export function ammoWidget(name,loaded,reserve,previous='',charge=null){
  const mag=typeof loaded==='number'?String(loaded).padStart(2,'0'):String(loaded);
  const before=String(previous).padStart(mag.length,'0');
  const digits=[...mag].map((n,i)=>{
    const old=before[i];
    const flip=previous!==''&&old!==n&&/\d/.test(old)&&/\d/.test(n);
    return '<b'+(flip?' class="turn" data-from="'+old+'"':'')+'><span>'+esc(n)+'</span></b>';
  }).join('');
  const toll=charge==null?'':'<span class="toll t'+charge+'" role="img" aria-label="'+charge+' of 3 shots charged"><em></em><em></em><em></em></span>';
  return '<div class="ammo'+(loaded===0?' empty':'')+'"><small>'+esc(name)+'</small><div><strong aria-label="'+esc(mag)+' loaded">'+digits+
    '</strong><i><small>Reserve</small>'+esc(String(reserve))+'</i></div>'+toll+'</div>';
}

// Never use the visible barrel for hit selection. The player's camera ray,
// simulated ammunition and signal times govern both the view and the world.
export class FirstPersonKit{
  constructor(g,id,options={}){
    this.g=g;this.root=group(g.world.dynamic);this.root.name='Working hands';
    this.gunSlot=group(this.root);
    this.right=fingers(this.root,g.avatar,1);this.left=fingers(this.root,g.avatar,-1);
    this.items=makeSupplies(this.root);
    this.flash=group(this.root);
    blob(this.flash,0,0,0,.043,.042,.131,lit(amber),true);
    blob(this.flash,0,0,0,.071,.012,.072,lit('#ffba68'),true);
    heldOnly(this.root);this.flash.visible=false;this.recoil=0;this.kick=0;this.aim=0;this.shotAge=2;this.pump=0;
    this.change(id,options.sight,options.tune);
  }
  counter(gun,free=false){
    const mag=gun.mag,charge=gun.id==='Harvester'?gun.charge||0:null;
    if(charge!==this.charge||gun.id!==this.lastId||mag!==this.mag||free!==this.training||this.reserve!==gun.free+gun.paid-mag){
      this.training=free;this.reserve=gun.free+gun.paid-mag;
      this.meter=ammoWidget(WEAPON_BY_ID[gun.id].name,mag,free?'∞':this.reserve,this.lastId===gun.id?this.mag:'',charge);
      this.charge=charge;
      this.mag=mag;this.lastId=gun.id;
    }
    return this.meter;
  }
  release(){
    if(!this.gun)return;
    dispose(this.mountArt);this.mountArt=null;
    if(this.detailedArt){
      this.gun.removeFromParent();this.gun.userData.dispose();
    }else{
      this.gun.userData.optic?.userData.dispose();
      dispose(this.gun);
    }
    this.gun=null;this.detailedArt=false;
  }
  mount(gun,id,detailed){
    this.release();this.gun=gun;this.detailedArt=detailed;
    gun.userData.finish=this.finish;
    this.gunSlot.add(gun);
    if(id!=='Knife'){
      this.rig=rigWeapon(gun,id,this.sight);
      const builtIn=id==='Marksman'&&this.sight==='Magnified';
      attachSight(gun,id,builtIn?'Iron':this.sight);
      this.mountArt=opticMount(gun,id,this.sight);
      const muzzle=gun.userData.muzzlePosition;
      if(muzzle)this.flash.position.copy(muzzle);
      else this.flash.position.set(0,.06,-(gun.userData.barrel||.291));
      this.flash.position.z-=.058;
      this.rail=gun.userData.sightHeight+(this.sight==='Iron'?.004:0);
      if(this.sight==='Iron'&&readyHeight[id])this.rail=readyHeight[id];
      if(detailed)gun.traverse(o=>{
        if(!o.isMesh||o.userData.nativeOptic)return;
        for(const m of [].concat(o.material))if(m.emissive&&!m.userData.shared){
          m.emissive.setHex(0x10141b);
        }
      });
    }else{this.rig={};this.rail=.12;}
    heldOnly(gun);
  }
  async detailed(id,stamp){
    const g=this.g;
    if(id!=='Knife'&&(g.opt.power||g.opt.render==='low'))return;
    try{
      const models=await import('../models.js');
      const packed=this.tune===3,finish=this.finish;
      if(id!=='Knife'||finish!=='default')await models.prepareWeaponArt(id,finish,{packed});
      if(stamp!==this.stamp||this.closed)return;
      if(id==='Knife'){
        const blade=models.createKnife(finish);
        // Grip along local Y, edge on the leading side.
        blade.rotation.set(Math.PI/2,0,0);
        blade.position.y=.015;
        blade.traverse(o=>{
          const m=o.material;
          if(o.isMesh&&m.metalness>.68){
            m.metalness=.24;m.roughness=.36;
            m.emissive.setHex(m.color.r>.4?0x627587:0x293b4a);
          }
        });
        this.mount(blade,id,true);
      }else this.mount(models.createGun(id,finish,{packed}),id,true);
    }catch(error){
      if(!this.closed&&stamp===this.stamp)this.artIssue=error.message;
    }
  }
  change(id,sight,tune){
    this.stamp=(this.stamp||0)+1;
    const g=this.g;
    const quick=this.id==='Knife'||id==='Knife';
    this.id=id;this.sight=id==='Knife'?'Iron':sight||g.s.sights[id]||'Iron';
    this.tune=tune??g.s.tuning[id]??0;
    this.swap=quick?.084:.224;
    this.finish=finishFor(g.s,id);
    this.mount(id==='Knife'?knifeArt(this.finish):gunArt(id,this.sight,true,this.finish,true),id,false);
    this.kick=this.recoil=0;this.shotAge=2;
    this.aim=0;this.detailed(id,this.stamp);
  }
  fire(scale=1){
    this.recoil=clamp(this.recoil+.123*scale,0,.217);this.kick=.065;this.shotAge=0;
  }
  optic(aim){
    const g=this.g,alpha=scopeBlend(this.sight,aim);
    if(alpha>.002){
      if(!this.scope){
        const canvas=this.scope=document.createElement('canvas');
        canvas.className='lvscope';canvas.setAttribute('aria-hidden','true');g.ui.hud.before(canvas);
      }
      const c=this.scope,r=Math.min(2,devicePixelRatio,Math.sqrt(1320000/(innerWidth*innerHeight)));
      const w=Math.round(innerWidth*r),h=Math.round(innerHeight*r);
      if(w!==c.width||h!==c.height||!this.lens){
        c.width=w;c.height=h;
        // Paint the reticle once at this viewport's resolution. The compositor
        // moves the eyepiece on approach, even when rendering at 30 fps.
        drawSight(c,'Magnified',1);this.lens=true;
      }
      c.hidden=false;
      c.style.opacity=alpha.toFixed(3);
      c.style.transform='scale('+(1.06-.06*alpha).toFixed(3)+')';
    }else if(this.scope&&!this.scope.hidden)this.scope.hidden=true;
    const sight=aim>.846?this.sight:'';
    if(sight!==this.lastSight){
      this.lastSight=sight;g.ui.reticle.dataset.sight=sight;
    }
    return alpha;
  }
  armPose(rig,visible){
    if(!visible){
      for(const a of rig.arms){
        a.top.visible=a.low.visible=a.hand.visible=false;
        if(a.cuff)a.cuff.visible=false;
        if(a.knuckle)a.knuckle.visible=false;
      }
      return null;
    }
    const a=wristInRig(this.right,this.root,rig),b=wristInRig(this.left,this.root,rig);
    const low=clamp(-rig.torso.position.y/.38);
    armTo(rig,0,a,low,this.g.p.pitch);armTo(rig,1,b,low,this.g.p.pitch);
    return [a.toArray(),b.toArray()];
  }
  render(dt,{ads=false,reload=0,slash=0,inspect=0,grenade=0,aid=0,tonic,sip=0,hidden=false}={}){
    const g=this.g,cam=g.camera,p=g.p,rig=g.avatar;
    const knife=this.id==='Knife',short=shortArm(this.id),recover=timed(reload,0,.219,.749,1);
    this.swap=Math.max(0,this.swap-dt);this.kick=Math.max(0,this.kick-dt);this.shotAge+=dt;
    this.pump=timed(this.shotAge,.068,.244,.28,.419);
    this.recoil=damp(this.recoil,0,16,dt);
    const target=ads&&!knife&&!inspect&&!reload&&!slash&&!grenade&&!aid&&!hidden;
    const a=this.aim=damp(this.aim,+target,21,dt),r=this.recoil;
    const level=this.optic(hidden?0:a);
    this.root.visible=!hidden&&!g.seated&&level<.926;
    if(hidden){
      for(const arm of rig.arms){
        if(arm.cuff)arm.cuff.visible=false;
        if(arm.knuckle)arm.knuckle.visible=false;
      }
      return null;
    }
    if(!this.root.visible)return this.armPose(rig,false);

    const check=timed(inspect,0,.212,.708,1),turn=Math.sin(inspect*Math.PI*2)*check;
    const sway=(1-a)*Math.sin(p.phase)*p.walk*.009*g.opt.shake;
    const raise=timed(slash,0,.097,.123,PHASE.contact);
    const strike=timed(slash,.082,.397,.513,1);
    const reach=timed(slash,.077,PHASE.contact,.324,.791);
    const hip=short?.167:knife?.202:.18,distance=short?.421:knife?.407:.403;
    let x=mix(hip,0,a)+sway-.105*recover+.068*raise-.419*strike-.099*check;
    let y=mix(knife?-.149:short?-.157:-.183,-this.rail,a)+Math.abs(sway)+r*.078+
      .123*recover+.105*check-.903*this.swap+.052*raise+.08*reach-.091*strike;
    let z=-mix(distance,short?.517:.467,a)+r*.32+.027*check-.036*recover-.122*reach;
    const yaw=(this.id==='Coach'?1.16:.615)*recover+check*1.023+turn*.458+.059*raise+.796*strike;
    const pitch=(knife?-.827:0)+r*(1-.59*a)+recover*.352+check*.179+.467*raise-.641*strike;
    const roll=.485*recover+check*.349+turn*.514+.598*strike-.313*raise+(knife?.221:0);
    operate(this,reload,strike,check);
    const supply=poseSupply(this,grenade,aid);
    this.gunSlot.visible=!supply;
    if(supply)x=y=z=0;
    this.root.position.set(x,y,z).applyQuaternion(cam.quaternion).add(cam.position);
    this.root.quaternion.copy(cam.quaternion);
    if(!supply){
      this.root.rotateY(yaw);this.root.rotateX(pitch);this.root.rotateZ(roll);
      if(knife){
        // Keep the off hand near the torso during a slash or inspection.
        const off=this.left.root;
        off.quaternion.copy(this.root.quaternion).invert().multiply(cam.quaternion);
        off.position.set(-.225-x,-.218-y-.085*strike,-.353-z).applyQuaternion(off.quaternion);
        off.rotateY(-.62);off.rotateZ(.53);
      }
    }
    if(sip||this.bottle?.visible)poseTonic(this,tonic,!ads&&!supply&&this.shotAge>.089?sip:0,{x,y,z,camera:cam.quaternion});
    this.flash.visible=this.kick>.021&&!knife&&!supply;
    if(this.flash.visible)this.flash.rotation.z+=dt*54;
    if(reload>0&&reload<1){
      if(this.reloadAt<.19&&reload>=.19)g.sound.play('tap',.371,.79);
      if(this.reloadAt<PHASE.insert&&reload>=PHASE.insert){
        g.sound.play('clank',.436,1.48);g.sound.vibrate(8);
      }
    }
    this.reloadAt=reload;
    return this.armPose(rig,true);
  }
  free(){
    this.closed=true;this.release();dispose(this.root);
    this.scope?.remove();delete this.g.ui.reticle.dataset.sight;
    for(const a of this.g.avatar.arms){
      if(a.cuff){dispose(a.cuff);delete a.cuff;}
      if(a.knuckle){dispose(a.knuckle);delete a.knuckle;}
    }
  }
}
