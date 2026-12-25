import * as T from 'three';
import {scene, camera, settings, renderer} from './engine.js';

export const playerBody=new T.Group();
playerBody.name='PlayerBody';
scene.add(playerBody);
const joint=(parent,name,x,y,z)=>{
  const g=new T.Group();
  g.name=name;g.position.set(x,y,z);parent.add(g);return g;
};
const mats=new Map();
function box(parent,color,w,h,d,x,y,z){
  if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color}));
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mats.get(color));
  mesh.position.set(x,y,z);
  mesh.castShadow=true;mesh.receiveShadow=true;
  parent.add(mesh);return mesh;
}
const coat=0x315755, trim=0x204443, leather=0x674332, brass=0xc8a363, pants=0x344047;
const pelvis=joint(playerBody,'Pelvis',0,0,0);
const torso=joint(pelvis,'Torso',0,.14,0);
box(pelvis,pants,.47,.25,.31,0,.01,0);
box(pelvis,leather,.49,.083,.33,0,.13,0);
box(pelvis,brass,.115,.069,.022,0,.13,-.172);
box(pelvis,leather,.068,.034,.026,0,.13,-.174);
box(torso,coat,.48,.41,.31,0,.217,0);
box(torso,coat,.55,.21,.338,0,.51,0);
box(torso,trim,.07,.57,.02,0,.313,-.161);
for(let i=0;i<4;i++)box(torso,brass,.03,.03,.02,0,.095+i*.127,-.178);
const legs=[];
for(const sign of [-1,1]){
  const thigh=joint(pelvis,'Thigh',sign*.123,0,0);
  const shin=joint(thigh,'Shin',0,-.43,0);
  box(thigh,pants,.225,.456,.267,0,-.202,0);
  box(shin,pants,.204,.31,.231,0,-.123,0);
  box(shin,leather,.218,.195,.254,0,-.29,0);
  box(shin,0x483128,.225,.12,.348,0,-.37,-.046);
  box(shin,0x292526,.232,.038,.355,0,-.411,-.046);
  legs.push({sign,thigh,shin});
}
export const socket=joint(pelvis,'ThirdArmSocket',0,0,-.152);
export const middleArm=joint(socket,'ThirdArm',0,0,0);
const material=new T.MeshStandardMaterial({color:0xd9779f,roughness:.82});
// Root to end is invariant in every pose. Only the socket can move.
export let ARM_LENGTH=settings.armLength/100;
// Clip only the submerged geometry. Both cameras share the same world plane.
renderer.localClippingEnabled=true;
const lipPlane=new T.Plane(new T.Vector3(0,1,0),1000);
material.clippingPlanes=[lipPlane];
export function clearLipPlane(){lipPlane.constant=1000}
const center=ARM_LENGTH-.053;
const shaft=new T.Mesh(new T.CapsuleGeometry(.05,center-.05,10,24),material);
const cap=new T.Mesh(new T.SphereGeometry(.053,24,16),material);
shaft.position.y=-(center-.05)/2;
cap.position.y=-center;
middleArm.add(shaft,cap);
export const nozzleEnd=new T.Vector3(0,-ARM_LENGTH,0);
export function resizeArm(cm){
  if(ARM_LENGTH===cm/100)return;
  ARM_LENGTH=cm/100;
  const length=ARM_LENGTH-.103;
  shaft.geometry.dispose();
  shaft.geometry=new T.CapsuleGeometry(.05,length,10,24);
  shaft.position.y=-length/2;
  cap.position.y=.053-ARM_LENGTH;
  nozzleEnd.y=-ARM_LENGTH;
}
// One rigid mount in pelvis space, shared by walking and every scene.
middleArm.rotation.x=1.64;
middleArm.visible=settings.mutationThirdArm;

const outer=joint(torso,'ThirdPerson',0,0,0);
outer.visible=false;
const skin=0xe7b690,hair=0x50362c;
const head=joint(outer,'Head',0,.63,0);
box(head,skin,.398,.42,.4,0,.185,0);
box(head,hair,.428,.114,.432,0,.375,0);
box(head,hair,.416,.27,.086,0,.219,.177);
box(head,hair,.15,.08,.044,-.132,.3,-.194);
box(head,0xa7624c,.105,.022,.012,0,.074,-.203);
const arms=[];
for(const sign of [-1,1]){
  box(head,hair,.043,.153,.28,.194*sign,.269,.035);
  box(head,0xfaf6e9,.093,.044,.016,.096*sign,.19,-.202);
  box(head,0x294443,.043,.049,.018,.081*sign,.19,-.204);
  box(head,hair,.092,.023,.018,.095*sign,.24,-.201);
  const shoulder=joint(outer,'Shoulder',sign*.345,.523,0);
  const elbow=joint(shoulder,'Elbow',0,-.36,0);
  box(shoulder,coat,.177,.408,.181,0,-.139,0);
  box(elbow,leather,.17,.127,.17,0,-.035,0);
  box(elbow,brass,.175,.023,.175,0,-.082,0);
  box(elbow,skin,.153,.29,.158,0,-.231,0);
  arms.push({sign,shoulder,elbow});
}
function upperPose(step,lean,pulse,lag,roll){
  head.rotation.set(-.23*lean+.11*lag,0,-roll*.7);
  for(const {sign,shoulder,elbow} of arms){
    shoulder.rotation.set(-sign*step+.59*lean+.18*pulse,0,sign*(.095+.08*lean));
    elbow.rotation.x=.12+.54*lean-.23*lag;
  }
}
const look=new T.Euler(0,0,0,'YXZ');
let stride=0;
function stance(bend,spread,step){
  for(const {sign,thigh,shin} of legs){
    const swing=sign*step;
    thigh.rotation.set(bend+swing,0,sign*spread);
    shin.rotation.set(-2*bend-.32*Math.max(0,swing),0,0);
  }
}
export function walkBody(state,dt,movement=0,pet=0){
  playerBody.visible=!state.isSleeping;
  if(state.isSleeping)return;
  look.setFromQuaternion(camera.quaternion,'YXZ');
  const squat=T.MathUtils.clamp((1.8-state.eyeHeight)/.65,0,1);
  stride=T.MathUtils.damp(stride,movement,14,dt);
  const step=Math.sin(state.walkPhase)*stride;
  const bend=.99*squat+(state.onGround?0:.33);
  const height=.86*Math.cos(bend)*Math.cos(step)*Math.cos(.075+.27*squat);
  pelvis.rotation.set(0,0,0);
  torso.rotation.set(0,0,0);
  playerBody.rotation.y=look.y;
  playerBody.position.copy(camera.position);
  playerBody.translateZ(.207+.052*squat);
  playerBody.position.y+=height-state.eyeHeight;
  torso.rotation.x=.14-.15*squat;
  torso.scale.y=1-.34*squat;
  stance(bend,.075+.27*squat,step);
  upperPose(step,squat*.3,pet,0,0);
  head.rotation.x=T.MathUtils.clamp(look.x-torso.rotation.x,-.8,.68);
  middleArm.visible=settings.mutationThirdArm;
}

const tip=new T.Vector3(), correction=new T.Vector3(), axis=new T.Vector3();
export function placeBody(origin,yaw,reach,blend=1,m={},pitch=0){
  const weight=(m.weight||0)*blend, chest=(m.chest||0)*blend;
  const lag=(m.lag||0)*blend, rebound=(m.recoil||0)*blend;
  const roll=.046*(m.accent||0)*chest;
  playerBody.visible=true;
  playerBody.rotation.y=yaw;
  playerBody.position.copy(origin);
  playerBody.translateZ(.152-.105*reach*blend);
  playerBody.position.y+=.022*reach*blend;
  pelvis.rotation.set(.14*weight-.065*lag,roll*.5,roll);
  torso.scale.y=1-.08*blend;
  torso.rotation.set(-.12*blend-.19*chest+.13*lag+.055*rebound+pitch*.3,-roll,-roll*.76);
  upperPose(0,blend,weight,lag,roll);
  head.rotation.x+=pitch*.65;
  stance((.26+.19*weight-.09*lag)*blend,.37*blend,.045*rebound);
  middleArm.visible=settings.mutationThirdArm;
}
export function positionFromTip(anchor,depth,blend,back,mouth=false){
  middleArm.localToWorld(tip.copy(nozzleEnd));
  socket.getWorldPosition(axis);
  axis.sub(tip).normalize();
  if(mouth && blend>.98){
    lipPlane.setFromNormalAndCoplanarPoint(axis,anchor);
    lipPlane.constant+=.017-.022*T.MathUtils.smoothstep(depth,ARM_LENGTH-.05,ARM_LENGTH);
  }else clearLipPlane();
  correction.subVectors(anchor,tip).addScaledVector(axis,-depth);
  playerBody.position.addScaledVector(correction,blend);
  playerBody.translateZ(back*blend);
}

// Bend the shins back first, then lower the hips into a kneeling pose.
// Heights are measured from the top of the mattress in world space.
export function groundStance(floor,reach,blend){
  const height=playerBody.position.y-floor;
  const spread=.24+.15*reach;
  const bend=Math.acos(T.MathUtils.clamp((height-.025)/(.86*Math.cos(spread)),0,1));
  for(const {sign,thigh,shin} of legs){
    thigh.rotation.z=sign*spread*blend;
    thigh.rotation.x=Math.max(0,bend-pelvis.rotation.x)*blend;
    shin.rotation.x=-2*bend*blend;
  }
  torso.rotation.x+=reach*.17*blend;
}
export function braceLegs(surface){
  const clearance=playerBody.position.y-surface;
  const spread=.37+.34*(1-T.MathUtils.smoothstep(clearance,.32,.72));
  const thighLength=.43*Math.cos(spread);
  const minimum=Math.acos(T.MathUtils.clamp((clearance-.145)/thighLength,0,1));
  for(const {sign,thigh,shin} of legs){
    const flex=Math.max(minimum,thigh.rotation.x+pelvis.rotation.x);
    const remaining=clearance-thighLength*Math.cos(flex);
    const lower=Math.acos(T.MathUtils.clamp(remaining/.449,0,1))+.29;
    thigh.rotation.set(flex-pelvis.rotation.x,0,sign*spread);
    shin.rotation.x=-flex-Math.min(Math.PI/2,lower);
  }
}

// Connect the first-person forearms to the shoulders without changing the hand controls.
const start=new T.Vector3(), end=new T.Vector3(), zAxis=new T.Vector3(0,0,1);
const sleeves=[-1,1].map(sign=>({sign,mesh:box(torso,coat,.155,.155,1,0,0,0)}));
export function connectSleeves(left,right){
  if(!playerBody.visible)return;
  for(const {sign,mesh} of sleeves){
    const arm=sign<0?left:right;
    start.set(sign*.31,.505,0);
    end.set(0,0,.166);
    arm.localToWorld(end);
    torso.worldToLocal(end);
    mesh.position.lerpVectors(start,end,.5);
    mesh.scale.z=start.distanceTo(end)+.065;
    mesh.quaternion.setFromUnitVectors(zAxis,end.sub(start).normalize());
  }
}

export function outsideView(enabled,inScene=false,closeUp=false){
  // Keep the mount visible but remove geometry between the eye and the face.
  for(const child of pelvis.children){
    if(child!==socket && child!==torso)child.visible=enabled||!closeUp||child.isMesh;
  }
  torso.visible=enabled||!inScene;
  outer.visible=enabled;
  for(const arm of arms){
    arm.upper.visible=enabled||closeUp;
    if(!holdingNPC||closeUp)continue;
    // Keep the same palm anchor. Bring the elbows outside the first-person frustum.
    jointPos.copy(arm.elbowWorld);
    if(!enabled){
      jointPos.set(arm.sign*.52,arm.overLeg?-.045:-.29,-.24);
      camera.localToWorld(jointPos);
    }
    forearm(arm,jointPos,arm.palm.position);
  }
  for(const {mesh} of sleeves)mesh.visible=!enabled;
}

// World-space two-link arms are shared by both views.
export let holdingNPC=false;
const grip=new T.Group();
scene.add(grip);
grip.visible=false;
for(const a of arms){
  a.elbowWorld=new T.Vector3();
  a.upper=box(grip,coat,.166,.166,1,0,0,0);
  a.lower=box(grip,skin,.135,.135,1,0,0,0);
  a.band=box(grip,leather,.153,.153,.083,0,0,0);
  a.trim=box(grip,brass,.156,.156,.018,0,0,0);
  a.palm=box(grip,skin,.104,.16,.181,0,0,0);
  box(a.palm,skin,.061,.066,.108,-a.sign*.048,-.032,.071);
}
const hand=new T.Vector3(),jointPos=new T.Vector3(),root=new T.Vector3();
const dir=new T.Vector3(),pole=new T.Vector3(),delta=new T.Vector3();
const gripRotation=new T.Quaternion(),vertical=new T.Vector3(0,1,0);
function segment(mesh,a,b){
  delta.subVectors(b,a);
  mesh.position.lerpVectors(a,b,.5);
  mesh.scale.z=delta.length()+.047;
  mesh.quaternion.setFromUnitVectors(zAxis,delta.normalize());
}
export function releaseHands(){
  holdingNPC=grip.visible=false;
  for(const a of arms)a.shoulder.visible=true;
}
export function holdHead(skull,mouth,yaw,blend,drive){
  if(!skull)return;
  skull.getWorldQuaternion(gripRotation);
  const side=dir.set(1,0,0).applyQuaternion(gripRotation);
  const flip=side.x*Math.cos(yaw)-side.z*Math.sin(yaw)<0?-1:1;
  solveGrip(mouth,yaw,blend,drive,flip,.265,.123,-flip*.214);
}

const hips=new T.Vector3(),otherHip=new T.Vector3();
export function holdHips(sceneAction,drive){
  const {npc,bed,kind}=sceneAction;
  const r=npc.rig;
  (r.legL||r.pelvis).getWorldPosition(hips);
  (r.legR||r.pelvis).getWorldPosition(otherHip);
  hips.lerp(otherHip,.5);
  const lateral=kind==='side';
  const raised=kind==='seated'||kind==='supine';
  gripRotation.setFromAxisAngle(vertical,bed.rotY);
  solveGrip(hips,bed.rotY,1,drive,1,lateral?.266:raised?.342:.31,lateral?.175:raised?.15:.108,-.06,lateral);
}
function solveGrip(center,yaw,blend,drive,flip,width,height,offset,lateral=false){
  holdingNPC=grip.visible=true;
  for(const a of arms){
    const sign=a.sign;
    a.shoulder.visible=false;
    a.shoulder.getWorldPosition(root);
    a.overLeg=lateral&&sign>0;
    hand.set(sign*flip*width,height,offset);
    if(a.overLeg)hand.set(.105,.355,-.105);
    hand.applyQuaternion(gripRotation).add(center);
    delta.set(sign*.04,-.55,-.19).applyAxisAngle(vertical,yaw).add(root);
    hand.lerp(delta,1-T.MathUtils.smoothstep(blend,.04,.94));
    a.palm.position.copy(hand);
    a.palm.quaternion.copy(gripRotation);
    if(flip<0)a.palm.rotateY(Math.PI);
    if(a.overLeg)a.palm.rotateZ(Math.PI/2);
    dir.subVectors(hand,root);
    const span=dir.length();
    dir.normalize();
    pole.set(sign*(.72+.16*drive),-1,.21).applyAxisAngle(vertical,yaw);
    pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    jointPos.lerpVectors(root,hand,.5).addScaledVector(pole,Math.sqrt(Math.max(.003,.39**2-span*span*.25)));
    if(a.overLeg)jointPos.y=Math.max(jointPos.y,hand.y+.145);
    segment(a.upper,root,jointPos);
    a.elbowWorld.copy(jointPos);
    forearm(a,jointPos,hand);
  }
}
function forearm(a,jointPos,hand){
    segment(a.lower,jointPos,hand);
    for(const band of [a.band,a.trim]){
      band.position.lerpVectors(jointPos,hand,band===a.band?.54:.64);
      band.quaternion.copy(a.lower.quaternion);
    }
}
