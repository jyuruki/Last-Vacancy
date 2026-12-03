import * as THREE from 'three';

const rad = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;
const TAU = 2 * Math.PI;
const V = () => new THREE.Vector3();
const v = (x,y,z) => new THREE.Vector3(x,y,z);

// MotelStalkerCrawl.cpp: a fixed world-space contact carries weight until the
// next step; travel and turning advance the gait rather than a looping clock.
export class StalkerCrawl {
  constructor(rig) {
    this.rig = rig;
    this.phase = .08;
    this.drive = 0;
    this.lastYaw = null;
    this.previous = V(); this.heading = V();
    this.forward = V(); this.right = V(); this.home = V(); this.point = V();
    this.start = V(); this.to = V(); this.pole = V(); this.bend = V(); this.joint = V();
    this.x = V(); this.y = V(); this.z = V();
    this.basis = new THREE.Matrix4(); this.rotation = new THREE.Quaternion();
    this.parentRotation = new THREE.Quaternion(); this.footEuler = new THREE.Euler(0,0,0,'YXZ');
    this.contacts = [];
    this.hitRegions = [
      [rig.head, v(0,.13,.04), .135,'head'],
      [rig.torso,v(0,.35,.025),.18,'torso'],[rig.torso,v(0,.16,0),.145,'torso'],
      [rig.hips,v(0,.025,0),.14,'torso']
    ];
    for (const front of [true,false]) for (const side of [-1,1]) {
      const name = side < 0 ? 'left' : 'right';
      const region = name+(front?'Arm':'Leg'), upper = rig.limbs[region];
      const lower = (front ? rig.elbows : rig.knees)[name];
      const end = lower.getObjectByName(name+(front?'Hand':'Foot'));
      this.contacts.push({front, side, upper, lower, end, a:lower.position.length(), b:end.position.length(),
        planted:V(), takeoff:V(), landing:V(), progress:1, edge:false, apex:false});
      this.hitRegions.push([upper,v(0,-.14,0),front?.080:.093,region],
        [lower,v(0,-.13,0),front?.073:.082,region]);
    }
    rig.group.scale.setScalar(1);
  }

  pose(enemy, dt, world, breath, attack, windup, flinch, fold = 0) {
    const {group,hips,torso,head} = this.rig;
    const yaw = group.rotation.y;
    const turn = this.lastYaw === null ? 0 : Math.atan2(Math.sin(yaw-this.lastYaw), Math.cos(yaw-this.lastYaw));
    this.to.subVectors(group.position, this.previous).y = 0;
    const distance = this.to.length();
    const reset = this.lastYaw === null || distance > 1.35 || Math.abs(turn)>rad(80);
    const travel = reset ? 0 : distance, arc = travel+(reset ? 0 : Math.abs(turn)*.36);
    this.forward.set(Math.sin(yaw),0,Math.cos(yaw)); this.right.set(this.forward.z,0,-this.forward.x);
    if (reset) this.heading.copy(this.forward);
    else if (travel>.0015) this.heading.copy(this.to).normalize();
    const speed = dt > .001 ? arc / dt : 0;
    this.drive += ((enemy.alive ? Math.min(1,speed/1.60) : 0)-this.drive)*Math.min(1,dt*12);
    const stride = .93+.31*Math.min(1,speed/6.5);
    if (reset) this.phase = .08;
    if (enemy.alive) this.phase = (this.phase+arc/stride)%1;
    this.previous.copy(group.position); this.lastYaw=yaw;
    const pull=Math.sin(TAU*this.phase)*this.drive, compression=Math.cos(2*TAU*this.phase)*this.drive;
    hips.position.set(.0145*pull, .23+.0135*compression+.004*breath+.11*attack-.14*fold,
      -.27+.021*compression+.08*attack);
    hips.rotation.set(rad(2.8*compression),rad(6*pull),rad(-2*pull-17*fold),'YXZ');
    torso.rotation.set(rad(76-29*attack+8*windup-10*flinch+12*fold),rad(-10*pull),rad(5*pull-10*fold),'YXZ');
    head.rotation.set(rad(-69+24*attack-1.5*breath+24*fold),rad(3.5*pull),rad(-2.4*pull),'YXZ');
    group.updateWorldMatrix(true,true);

    for (const c of this.contacts) {
      const {front,side} = c, pad = front?.051:.047;
      const beat=(this.phase+(front?(side<0?0:.5):(side<0?.39:.89)))%1;
      const stance=front?.59:.65, recovery=stride*(1-stance);
      this.home.copy(group.position).addScaledVector(this.forward,front?.21:-.55)
        .addScaledVector(this.right,side*(front?.36:.27));
      this.home.y+=pad;
      c.upper.getWorldPosition(this.start);
      if (reset) {
        c.planted.copy(this.home).addScaledVector(this.forward,side<0?.05:-.05);
        this.ground(c.planted,group.position.y,pad,world);
        c.progress=1;c.edge=false;
      }
      if (enemy.alive && arc>.00015 && c.progress>=1 && ((beat>stance&&!c.edge) ||
          this.start.distanceTo(c.planted)>c.a+c.b-.05)) {
        c.takeoff.copy(c.planted); c.progress=0; c.apex=false;
        this.plan(c,0,stride,stance,travel,pad,world,group.position.y);
      }
      c.edge=beat>stance;
      this.point.copy(c.planted);
      let lift=0;
      if (c.progress<1) {
        c.progress=Math.min(1,c.progress+Math.max(arc/recovery,dt*3.8));
        if (!c.apex && c.progress>=.38) {
          this.plan(c,c.progress,stride,stance,travel,pad,world,group.position.y); c.apex=true;
        }
        const u=c.progress;
        lift=Math.sin(Math.PI*u);
        this.point.lerpVectors(c.takeoff,c.landing,u*u*(3-2*u)).addScaledVector(this.right,side*lift*(front?.035:.085));
        if (!front) this.point.addScaledVector(this.forward,.12*lift*(1-u));
        this.point.y+=lift*(front?.12:.06);
        if (u===1) c.planted.copy(c.landing);
      }
      if (front && attack>0 && side===(enemy.attackCount%2 ? 1 : -1)) {
        this.point.addScaledVector(this.forward,attack*.38);
        this.point.y+=attack*.28;
      }
      this.solve(c,lift,yaw);
    }
  }

  ground(point,feet,pad,world) {
    const ground=world.groundY?.(point.x,point.z,feet);
    if (Number.isFinite(ground)&&Math.abs(ground-feet)<=.48) point.y=ground+pad;
  }

  plan(c,u,stride,stance,travel,pad,world,feet) {
    c.landing.copy(this.home);
    if (travel>.001) c.landing.addScaledVector(this.heading,stride*((1-stance)*(1-u)+stance*.47)*this.drive);
    this.ground(c.landing,feet,pad,world);
  }

  aimBone(bone,end,start) {
    this.y.subVectors(start,end).normalize();
    this.x.crossVectors(this.y,this.forward);
    if (this.x.lengthSq()<1e-8) this.x.copy(this.right);
    else this.x.normalize();
    this.z.crossVectors(this.x,this.y);
    this.rotation.setFromRotationMatrix(this.basis.makeBasis(this.x,this.y,this.z));
    bone.parent.getWorldQuaternion(this.parentRotation);
    bone.quaternion.copy(this.parentRotation.invert()).multiply(this.rotation);
    bone.updateWorldMatrix(false,false);
  }

  solve(c,lift,yaw) {
    const {a,b,front,side} = c;
    this.to.subVectors(this.point,this.start);
    const distance=this.to.length(), reach=clamp(distance,Math.abs(a-b)+.0025,a+b-.0025);
    if (distance<.0001) this.to.set(0,-1,0); else this.to.multiplyScalar(1/distance);
    const along=(a*a+reach*reach-b*b)/(2*reach);
    this.pole.copy(this.forward).multiplyScalar(front?-.70:.65).addScaledVector(this.right,side*(front?.72:.84));
    this.pole.y=front?.25:.88;
    this.bend.copy(this.pole).addScaledVector(this.to,-this.pole.dot(this.to)).normalize();
    this.joint.copy(this.start).addScaledVector(this.to,along).addScaledVector(this.bend,Math.sqrt(Math.max(0,a*a-along*along)));
    this.point.copy(this.start).addScaledVector(this.to,reach);
    this.aimBone(c.upper,this.joint,this.start);
    this.aimBone(c.lower,this.point,this.joint);
    this.rotation.setFromEuler(this.footEuler.set(rad(front?-56+27*lift:-4-20*lift),
      yaw+rad(side*(front?9:-8)),rad(-side*lift*10),'YXZ'));
    c.lower.getWorldQuaternion(this.parentRotation);
    c.end.quaternion.copy(this.parentRotation.invert()).multiply(this.rotation);
  }
}
