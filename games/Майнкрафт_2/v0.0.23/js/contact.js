import {sceneConfig,previewPeak} from './profiles.js';
import {Euler, Vector3, MathUtils} from 'three';
import {camera, settings} from './engine.js';
import {playerState} from './player.js';
import {holdHead,releaseHands,ARM_LENGTH,groundStance,clearLipPlane,positionFromTip,placeBody,walkBody} from './body.js';
import {THRUST_CONFIG, thrustBell} from './motion.js';

const target=new Vector3();
const framing = new Euler(0,0,0,"YXZ");
const base = new Vector3();

export function reachAt(timer, holding) {
  const phase = 1 - timer / THRUST_CONFIG.duration;
  return thrustBell(holding ? Math.min(phase, THRUST_CONFIG.riseFrac) : phase);
}

export function resetContact(){
  releaseHands();
  clearLipPlane();
  walkBody(playerState,0);
}

// Apply the constraint after the head has animated, before rendering.
export function alignRitual(w,dt=1/60) {
  releaseHands();
  clearLipPlane();
  if (!w || !settings.mutationThirdArm) return;
  const phase = w.cleaningPhase;
  const m=w.ritualMotion;
  if(!m || !w.initialEye)return;
  m.restTorso??=w.rig.torso.position.clone();
  w.rig.torso.position.copy(m.restTorso);
  camera.position.copy(w.initialEye);
  walkBody(playerState,dt);
  const pass = phase === 'pulling' ? MathUtils.smoothstep(w.cleaningPullingTimer, 0, 1.15) : 0;
  const blend = MathUtils.smoothstep(w.cleaningKneelTimer, .2, 1.1) *
    (1 - MathUtils.smoothstep(pass, .55, 1));
  const mesh = w.rig?.expr?.mouthSurprised[0] || w.rig?.expr?.mouthNormal[0];
  if (!mesh || phase === 'cooldown') return;
  if (!blend) {
    if (phase === 'pulling' && w.initialView) camera.quaternion.copy(w.initialView);
    return;
  }
  const yaw=w.lockedPlayerYaw;
  const config=sceneConfig('mouth');
  const depth=Math.min(ARM_LENGTH,config.depth*.01);
  const drive=previewPeak()?1:phase==='pulling'?1-pass:reachAt(w.cleaningThrustAnimTimer,phase==='releasing');
  m.idleMix=MathUtils.damp(m.idleMix||0,phase==='thrusting'&&settings.npcAnimations?1:0,9,dt);
  const idle=m.idleMix ?
    m.idleMix*MathUtils.smoothstep(w.cleaningTimer,1.2,1.85)*(.5-.5*Math.cos(w.cleaningTimer*3.55+.31*Math.sin(w.cleaningTimer*1.9))) : 0;
  m.nod=idle*(1-drive);
  const reach=drive+.20*m.nod;
  // Offset the upper body in world space, keeping the knees planted.
  const pull=blend*((depth+.018)*.20*m.nod+config.pull*.01*drive);
  const trunk=w.rig.torso;
  trunk.getWorldPosition(target);
  target.x+=Math.sin(yaw)*pull;
  target.z+=Math.cos(yaw)*pull;
  trunk.position.copy(trunk.parent.worldToLocal(target));
  if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
  mesh.geometry.boundingBox.getCenter(target);
  mesh.localToWorld(target);
  const sway=settings.viewBobbing ? 1 : 0;
  m.zoom=MathUtils.damp(m.zoom,m.wide?1:0,7,dt);
  // Feedback compensates for different neck lengths without scaling either rig.
  const floor=w.initialEye.y-playerState.eyeHeight;
  if(blend>.98&&dt>0){
    const error=target.y-floor-.88;
    m.bend=MathUtils.clamp((m.bend||0)+error*Math.min(1,dt*6),-.36,.48);
  }
  const lean=blend*(depth*reach*.96+.018*sway*((m.pulse||0)-(m.echo||0))-.20*m.zoom+config.forward/100);
  // Follow the mount in the horizontal plane throughout the stroke.
  const axial=(w.initialEye.x-target.x)*Math.sin(yaw)+(w.initialEye.z-target.z)*Math.cos(yaw);
  const follow=lean+blend*(axial-ARM_LENGTH-.06);
  camera.position.x+=Math.cos(yaw)*config.right*.01*blend;
  camera.position.z-=Math.sin(yaw)*config.right*.01*blend;
  camera.position.y+=config.up*.01*blend;
  camera.position.x-=Math.sin(yaw)*follow;
  camera.position.z-=Math.cos(yaw)*follow;
  camera.position.y+=blend*(.04*m.zoom+sway*(.005*Math.sin(w.cleaningTimer*1.8)-.014*m.eye-.012*(m.pulse||0)));
  if(phase!=='pulling'){
    const angle=Math.atan2(target.y+.11-camera.position.y,
      Math.max(.29,Math.hypot(target.x-camera.position.x,target.z-camera.position.z)));
    const previous=framing.setFromQuaternion(camera.quaternion,'YXZ').x;
    if(phase!=='kneeling'&&m.lastPitch!==undefined){
      m.look=MathUtils.clamp((m.look||0)+previous-m.lastPitch,-.48,.48);
    }
    framing.setFromQuaternion(w.initialView,'YXZ');
    framing.x=MathUtils.lerp(framing.x,MathUtils.clamp(angle+(m.look||0),-1.49,.4),blend);
    m.lastPitch=framing.x;
    camera.quaternion.setFromEuler(framing);
  } else {
    if(!m.exitView)m.exitView=camera.quaternion.clone();
    camera.quaternion.copy(w.initialView).slerp(m.exitView,blend);
  }
  base.copy(w.initialEye).lerp(camera.position,.55*blend);
  base.y-=playerState.eyeHeight-.86;
  placeBody(base,yaw+(m.turn||0),reach,blend,m,m.pitch||0);
  positionFromTip(target, MathUtils.lerp(-.018,depth,reach)-.09*pass,blend,config.back*.01,true);
  groundStance(floor,drive,blend);
  if(blend>.04)holdHead(w.rig.head,target,yaw,blend,drive);
}
