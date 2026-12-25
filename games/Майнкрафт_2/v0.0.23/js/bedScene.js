import {ARM_LENGTH,holdHips,playerBody,placeBody,braceLegs,positionFromTip} from './body.js';
import {sceneConfig,previewPeak} from './profiles.js';
import {poses} from './poses.js';
import {Vector3, Euler, MathUtils, PointLight} from 'three';
import {camera, settings, controls} from './engine.js';
import {middleArm, playerArms, leftArm, rightArm} from './player.js';
import {reachAt, resetContact} from './contact.js';
import {updateNpcAnimations} from './animations.js';

const origin=new Vector3();
const aim = new Vector3();
const midpoint = new Vector3(), other = new Vector3();
function contactPoint(a){
  const rig=a.npc.rig;
  a.contact.getWorldPosition(aim);
  if(a.centered && rig.cheekL && rig.cheekR){
    rig.cheekL.getWorldPosition(midpoint);
    rig.cheekR.getWorldPosition(other);
    midpoint.lerp(other,.5);
    aim.lerp(midpoint,.74);
  }
  return aim;
}
const fill = new PointLight(0xffe6ce, .68, 3.6, 1.35);
fill.visible = false;
camera.add(fill);

const view = new Euler(0,0,0,'YXZ');

const bedUp = new Vector3(0,1,0);

export function prepareBedScene(a) {
  const {npc, bed, kind} = a;
  const pose = poses[kind];
  bed.occupant = npc;
  fill.position.set(-.63, .56, -.35);
  fill.visible = true;
  const wrapper = npc.modelWrapper;
  a.saved = [camera, npc.pivot, wrapper, playerArms, middleArm, leftArm, rightArm].map(obj => ({
    obj, position:obj.position.clone(), rotation:obj.rotation.clone(), scale:obj.scale.clone(), visible:obj.visible
  }));
  npc.pivot.position.copy(bed.sleepPos);
  npc.pivot.position.y += pose.height;
  a.restPivot=npc.pivot.position.clone();
  npc.pivot.rotation.set(-Math.PI/2, bed.rotY, 0, 'YXZ');
  wrapper.position.set(0, -1.16, 0);
  wrapper.rotation.y = npc.basePivotRotY + pose.turn + (settings.flipModelFacing ? Math.PI : 0);
  // The player stands on the bed's longitudinal axis, at the foot end.
  const offset = new Vector3(...pose.eye);
  camera.position.copy(bed.sleepPos).add(offset.applyAxisAngle(bedUp,bed.rotY));
  a.eye = camera.position.clone();
  a.forward = new Vector3(0,0,-1).applyAxisAngle(bedUp,bed.rotY);
  a.right = new Vector3(1,0,0).applyAxisAngle(bedUp,bed.rotY);
  a.base = a.eye.clone();
  a.centered=kind==='prone'||kind==='rear';
  a.base.y -= kind === 'rear' ? .54 : .59;
  playerArms.visible = middleArm.visible = true;
  playerArms.position.set(0,0,0);
  for(const arm of [leftArm,rightArm]){
    arm.rotation.x=0;
    arm.position.z=kind==='prone'||kind==='side' ? -.33 : -.41;
    arm.position.y=-.33;
  }
  updateNpcAnimations(npc, .5);
  a.contact = npc.rig.bedTarget;
  const target = contactPoint(a);
  if(a.centered){
    const correction=other.subVectors(target,a.eye).dot(a.right);
    a.eye.addScaledVector(a.right,correction);
    camera.position.copy(a.eye);
    a.base.copy(target).addScaledVector(a.forward,-.66);
    a.base.y-=.145;
  }
  camera.lookAt(target.x, target.y+pose.focus, target.z);
  a.focus=new Vector3(target.x,target.y+pose.focus,target.z);
  a.view = new Euler().setFromQuaternion(camera.quaternion,'YXZ');
  updateBedScene(a);
}

export function updateBedScene(a,dt=0) {
  const config=sceneConfig(a.kind);
  const offsetKey=[config.right,config.up,config.forward].join('/');
  if(a.offsetKey!==offsetKey){
    // Keep the same subject framed when changing camera height or distance.
    view.setFromQuaternion(camera.quaternion,'YXZ');
    const pitch=view.x-a.view.x, yaw=view.y-a.view.y;
    camera.position.copy(a.eye).addScaledVector(a.right,config.right/100).addScaledVector(a.forward,config.forward/100);
    camera.position.y+=config.up/100;
    camera.lookAt(a.focus);
    a.view.setFromQuaternion(camera.quaternion,'YXZ');
    view.set(MathUtils.clamp(a.view.x+pitch,-1.53,1.53),a.view.y+yaw,0,'YXZ');
    camera.quaternion.setFromEuler(view);
    a.offsetKey=offsetKey;
  }
  // PointerLockControls handles sensitivity. Limit the view relative to this bed.
  if (controls.isLocked) {
    view.setFromQuaternion(camera.quaternion,'YXZ');
    const delta = view.y-a.view.y;
    view.y = a.view.y + MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.65,.65);
    view.x = MathUtils.clamp(view.x,Math.max(-1.5,a.view.x-.65),a.view.x+.65);
    view.z = 0;
    camera.quaternion.setFromEuler(view);
  }
  const reach = previewPeak() ? 1 : a.phase === 'return' ? MathUtils.smoothstep(a.remaining, 0, 1)
    : reachAt(a.timer, a.phase === 'release');
  const sway = settings.viewBobbing ? 1 : 0;
  const m=a.motion;
  a.zoom=MathUtils.damp(a.zoom,a.wide?1:0,7,dt);
  const breath=Math.sin(a.time*1.74);
  // Absolute offset from rest. The configured distance is reached at the peak.
  const pull=config.pull*.01*reach;
  a.npc.pivot.position.copy(a.restPivot).addScaledVector(a.forward,-pull);
  a.npc.pivot.position.y+=.17*pull;
  const drift=.008*breath+.012*(m.chest-m.lag)-.014*(m.pulse||0);
  camera.position.copy(a.eye)
    .addScaledVector(a.right,config.right/100)
    .addScaledVector(a.forward,config.forward/100)
    .addScaledVector(a.forward, sway*(.006*(m.eye-reach)+.025*((m.pulse||0)-(m.echo||0)))-.39*a.zoom)
    .addScaledVector(a.right,sway*(.01*m.eye*m.accent+.004*breath));
  camera.position.y += config.up/100+.13*a.zoom+sway*(drift-.024*m.eye);

  playerArms.position.set(0,.024*reach,.036*reach+.016*m.lag);
  leftArm.rotation.x=.048*m.chest+.012*m.lag;
  rightArm.rotation.x=.048*m.chest-.012*m.lag;
  view.setFromQuaternion(camera.quaternion,'YXZ');
  const turn=(a.turn||0)+.52*(MathUtils.euclideanModulo(view.y-a.view.y+Math.PI,2*Math.PI)-Math.PI);
  const pitch=(a.pitch||0)+view.x-a.view.x;
  origin.copy(a.base).addScaledVector(a.right,config.right*.007)
    .addScaledVector(a.forward,config.forward*.006-.14*a.zoom);
  origin.y+=config.up*.006;
  placeBody(origin,a.bed.rotY+turn,reach,1,m,pitch);
  const target = contactPoint(a);
  if(a.centered)target.y+=(a.kind==="rear"?.016:.023)*reach;
  positionFromTip(target,MathUtils.lerp(a.centered?-.025:-.04,config.depth*.01,reach),1,config.back*.01);
  braceLegs(a.bed.sleepPos.y-.02);
  holdHips(a,reach);
  // Use the solved displacement, including NPC movement and the depth setting.
  const along=playerBody.position.dot(a.forward)+ARM_LENGTH;
  a.restAlong??=along;
  const advance=along-a.restAlong+config.back*.01+(.49-ARM_LENGTH)*.45;
  camera.position.addScaledVector(a.forward,MathUtils.clamp(advance,-.30,.42));
}

export function releaseBedScene(a) {
  fill.visible = false;

  if (a.bed.occupant === a.npc) a.bed.occupant = a.npc.sleepingBed===a.bed?a.npc:null;
  for (const {obj, position, rotation, scale, visible} of a.saved) {
    obj.position.copy(position);
    obj.rotation.copy(rotation);
    obj.scale.copy(scale);
    obj.visible = visible;
  }
  resetContact();
  a.npc.rig.torso.position.y=0;
  updateNpcAnimations(a.npc, .5);
}

