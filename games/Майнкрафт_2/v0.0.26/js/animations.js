import {poseBody,sampleMotion} from './poses.js';

import * as THREE from 'three';
import { settings, camera, voiceTime, sound } from './engine.js';

export function dampValue(cur, target, lambda, dt) {
  return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
}
export function dampRot(obj, rx, ry, rz, lambda, dt) {
  if (!obj) return;
  obj.rotation.x = dampValue(obj.rotation.x, rx, lambda, dt);
  obj.rotation.y = dampValue(obj.rotation.y, ry, lambda, dt);
  obj.rotation.z = dampValue(obj.rotation.z, rz, lambda, dt);
}

const STRIP_NUM = /_\d+$/;
function cleanName(raw) { return (raw || '').replace(STRIP_NUM, '').toLowerCase(); }

function getAncestorChain(mesh) {
  const chain = [];
  let cur = mesh;
  while (cur) {
    const n = cleanName(cur.name);
    if (n && !n.startsWith('object_') && n !== 'sketchfab_model' && n !== 'root' && n !== 'gltf_scenerootnode') {
      chain.push(n);
    }
    cur = cur.parent;
  }
  return chain;
}

export function classifyMeshPart(mesh) {
  const chain = getAncestorChain(mesh);
  const has = (name) => chain.includes(name);
  const hasRe = (re) => chain.some((c) => re.test(c));

  let exprTag = null;
  if (has('blush')) exprTag = 'blush';
  else if (has('heart')) exprTag = 'heart';
  else if (has('closedl') || has('closedlashl')) exprTag = 'closedL';
  else if (has('closedr') || has('closedlashr')) exprTag = 'closedR';
  else if (has('openl') || has('lashl') || has('innerlashl') || has('outerlashl') || has('innereyel') || has('irisl') || has('irsisface') || has('whitespotl') || has('whitel')) exprTag = 'openL';
  else if (has('openr') || has('lashr') || has('innerlashr') || has('outerlashr') || has('innereyer') || has('irisr') || has('irsisface') || has('whitespotr') || has('whiter')) exprTag = 'openR';
  else if (has('browl')) exprTag = 'browL';
  else if (has('browr')) exprTag = 'browR';
  else if (has('normalsmile')) exprTag = 'mouthNormal';
  else if (has('widesmugsmile2')) exprTag = 'mouthWideSmug';
  else if (has('smugsmile2')) exprTag = 'mouthSmug';
  else if (has('tonguesmile2') || has('tonguesmile')) exprTag = 'mouthHappy';
  else if (has('worryed')) exprTag = 'mouthWorried';
  else if (has('suprisedpikatchu')) exprTag = 'mouthSurprised';
  else if (has('mouththingdown')) exprTag = 'mouthDown';
  else if (has('cum')) exprTag = 'hiddenExtra';

  if (has('hairback')) return { slot: 'hairBack', named: true, exprTag };
  if (has('hair') || has('flower')) return { slot: 'hair', named: true, exprTag };
  if (has('head') || has('eyes') || has('mouth') || has('blush') || has('heart')) return { slot: 'head', named: true, exprTag };
  if (has('neck') || has('choker') || has('bell')) return { slot: 'neck', named: true, exprTag };
  if (has('lowerarmr') || has('ellbow')) return { slot: 'forearmR', named: true, exprTag };
  if (has('lowerarml') || has('ellbowl')) return { slot: 'forearmL', named: true, exprTag };
  if (has('armr') || has('brooch')) return { slot: 'armR', named: true, exprTag };
  if (has('arml')) return { slot: 'armL', named: true, exprTag };
  if (has('boobl')) return { slot: 'boobL', named: true, exprTag };
  if (has('boobr')) return { slot: 'boobR', named: true, exprTag };
  if (has('boobs')) return { slot: 'torso', named: true, exprTag };
  if (has('upperbodyl')) return { slot: 'upperBodyL', named: true, exprTag };
  if (has('upperbodyr')) return { slot: 'upperBodyR', named: true, exprTag };
  if (has('hipbend')) return { slot: 'hipbend', named: true, exprTag };
  if (has('shinr')) return { slot: 'shinR', named: true, exprTag };
  if (has('shinl')) return { slot: 'shinL', named: true, exprTag };
  if (has('kneer') || hasRe(/^fsider|^bsider/)) return { slot: 'kneeR', named: true, exprTag };
  if (has('kneel') || hasRe(/^fsidel|^bsidel/)) return { slot: 'kneeL', named: true, exprTag };
  if (has('curvesr')) return { slot: 'curvesR', named: true, exprTag };
  if (has('curvesl')) return { slot: 'curvesL', named: true, exprTag };
  if (has('legr')) return { slot: 'legR', named: true, exprTag };
  if (has('legl')) return { slot: 'legL', named: true, exprTag };
  if (has('cheekl')) return { slot: 'cheekL', named: true, exprTag };
  if (has('cheekr')) return { slot: 'cheekR', named: true, exprTag };
  if (has('hip') || has('sider') || has('sidel') || has('booty') || has('vagina')) return { slot: 'hip', named: true, exprTag };
  if (has('torso') || has('bone7') || has('bone8') || has('upperbody') || has('body')) return { slot: 'torso', named: true, exprTag };
  if (hasRe(/shin.*r|r.*shin|calf.*r|foot.*r|boot.*r/)) return { slot: 'shinR', named: true, exprTag };
  if (hasRe(/shin.*l|l.*shin|calf.*l|foot.*l|boot.*l/)) return { slot: 'shinL', named: true, exprTag };
  if (hasRe(/leg.*r|thigh.*r|r.*leg/)) return { slot: 'legR', named: true, exprTag };
  if (hasRe(/leg.*l|thigh.*l|l.*leg/)) return { slot: 'legL', named: true, exprTag };
  if (hasRe(/forearm.*r|lowerarm.*r|hand.*r|wrist.*r/)) return { slot: 'forearmR', named: true, exprTag };
  if (hasRe(/forearm.*l|lowerarm.*l|hand.*l|wrist.*l/)) return { slot: 'forearmL', named: true, exprTag };
  if (hasRe(/arm.*r|shoulder.*r|sleeve.*r|r.*arm/)) return { slot: 'armR', named: true, exprTag };
  if (hasRe(/arm.*l|shoulder.*l|sleeve.*l|l.*arm/)) return { slot: 'armL', named: true, exprTag };
  return { slot: 'unknown', named: false, exprTag };
}

export const ANIMATION_CLIPS = [
  { id: 'idle', label: 'Ожидание' },
  { id: 'idle-look', label: 'Осмотр по сторонам' },
  { id: 'stretch', label: 'Потягивание' },
  { id: 'walk', label: 'Прогулка' },
  { id: 'follow-walk', label: 'Следование' },
  { id: 'talk', label: 'Разговор' },
  { id: 'wave', label: 'Приветствие' },
  { id: 'shy', label: 'Смущение' },
  { id: 'pet-happy', label: 'Радость (погладили)' },
  { id: 'cool-react', label: 'Реакция на пену' },
  { id: 'level-up', label: 'Повышение дружбы' },
  { id: 'sleep', label: 'Сон' },
  { id: 'clean-arm', label: '18+ рот' }
];

export function triggerNpcAnimation(w, clipName, duration = 2.0) {
  if (!w) return;
  w.forcedAnim = clipName;
  w.forcedAnimTimer = Math.max(duration, 0.2);
}

function setMeshesVisible(list, visible) {
  if (!list || list.length === 0) return;
  for (let i = 0; i < list.length; i++) list[i].visible = visible;
}

export function applyFacialExpression(rig, state) {
  const expr = rig.expr;
  if (!expr) return;
  const enabled = settings.npcAnimations && settings.animExpressions !== false;

  if (!enabled) {
    setMeshesVisible(expr.blush, false);
    setMeshesVisible(expr.heart, false);
    setMeshesVisible(expr.closedL, false);
    setMeshesVisible(expr.closedR, false);
    setMeshesVisible(expr.openL, true);
    setMeshesVisible(expr.openR, true);
    setMeshesVisible(expr.mouthNormal, true);
    setMeshesVisible(expr.mouthWideSmug, false);
    setMeshesVisible(expr.mouthSmug, false);
    setMeshesVisible(expr.mouthHappy, false);
    setMeshesVisible(expr.mouthWorried, false);
    setMeshesVisible(expr.mouthSurprised, false);
    setMeshesVisible(expr.mouthDown, false);
    return;
  }

  const eyesClosed = !!state.blink;
  setMeshesVisible(expr.closedL, eyesClosed);
  setMeshesVisible(expr.closedR, eyesClosed);
  setMeshesVisible(expr.openL, !eyesClosed);
  setMeshesVisible(expr.openR, !eyesClosed);

  setMeshesVisible(expr.blush, !!state.blush);
  setMeshesVisible(expr.heart, !!state.heart);

  const m = state.mouth || 'normal';
  setMeshesVisible(expr.mouthNormal, m === 'normal');
  setMeshesVisible(expr.mouthWideSmug, m === 'wideSmug');
  setMeshesVisible(expr.mouthSmug, m === 'smug');
  setMeshesVisible(expr.mouthHappy, m === 'happy');
  setMeshesVisible(expr.mouthWorried, m === 'worried');
  setMeshesVisible(expr.mouthSurprised, m === 'surprised');
  setMeshesVisible(expr.mouthDown, m === 'down');
}

function resetRigPose(rig, dt, lambda = 12) {
  const basePelvisY = rig.pelvis.userData.baseY || 0.95;
  rig.pelvis.position.y = dampValue(rig.pelvis.position.y, basePelvisY, lambda, dt);
  rig.pelvis.position.x = dampValue(rig.pelvis.position.x, 0, lambda, dt);
  rig.pelvis.position.z = dampValue(rig.pelvis.position.z, 0, lambda, dt);
  dampRot(rig.pelvis, 0, 0, 0, lambda, dt);
  dampRot(rig.hip, 0, 0, 0, lambda, dt);
  dampRot(rig.hipbend, 0, 0, 0, lambda, dt);
  dampRot(rig.torso, 0, 0, 0, lambda, dt);
  dampRot(rig.upperBodyL, 0, 0, 0, lambda, dt);
  dampRot(rig.upperBodyR, 0, 0, 0, lambda, dt);
  dampRot(rig.neck, 0, 0, 0, lambda, dt);
  dampRot(rig.head, 0, 0, 0, lambda, dt);
  dampRot(rig.hair, 0, 0, 0, lambda, dt);
  dampRot(rig.hairBack, 0, 0, 0, lambda, dt);
  dampRot(rig.armL, 0, 0, 0, lambda, dt);
  dampRot(rig.armR, 0, 0, 0, lambda, dt);
  dampRot(rig.forearmL, 0, 0, 0, lambda, dt);
  dampRot(rig.forearmR, 0, 0, 0, lambda, dt);
  dampRot(rig.legL, 0, 0, 0, lambda, dt);
  dampRot(rig.legR, 0, 0, 0, lambda, dt);
  dampRot(rig.shinL, 0, 0, 0, lambda, dt);
  dampRot(rig.shinR, 0, 0, 0, lambda, dt);
  dampRot(rig.kneeL, 0, 0, 0, lambda, dt);
  dampRot(rig.kneeR, 0, 0, 0, lambda, dt);
  dampRot(rig.boobL, 0, 0, 0, lambda, dt);
  dampRot(rig.boobR, 0, 0, 0, lambda, dt);
  dampRot(rig.cheekL, 0, 0, 0, lambda, dt);
  dampRot(rig.cheekR, 0, 0, 0, lambda, dt);
  if (rig.curvesL && rig.curvesL.userData.basePos) {
    rig.curvesL.position.y = dampValue(rig.curvesL.position.y, rig.curvesL.userData.basePos.y, lambda, dt);
    dampRot(rig.curvesL, 0, 0, 0, lambda, dt);
  }
  if (rig.curvesR && rig.curvesR.userData.basePos) {
    rig.curvesR.position.y = dampValue(rig.curvesR.position.y, rig.curvesR.userData.basePos.y, lambda, dt);
    dampRot(rig.curvesR, 0, 0, 0, lambda, dt);
  }
}

export function updateNpcAnimations(w, dt) {
  const rig = w.rig;
  if (!rig) return;
  const basePelvisY = rig.pelvis.userData.baseY || 0.95;

  // Scale the expression about its own centre so the contact anchor stays stable.
  if (rig.lipMotion) {
    const lips=rig.lipMotion;
    const motion=w.ritualMotion;
    const open=motion && settings.npcAnimations && settings.animExpressions ?
      THREE.MathUtils.smoothstep(w.cleaningKneelTimer,.3,1)*(1+.6*(motion.weight||0)) : 0;
    lips.scale.set(1+.46*open,1+.75*open,1);
  }
  rig.pelvis.position.z=0;
  rig.dress?.(!w.undressed && !w.sceneAction && !w.cleaningArm);
  if (w.sceneAction?.bed) {
    w.animState = w.sceneAction.kind;
    resetRigPose(rig, 1, 60);
    applyFacialExpression(rig,poseBody(w,settings,dt));
    return;
  }

  if (!settings.npcAnimations && !w.cleaningArm) {
    w.animState = 'static (выкл)';
    resetRigPose(rig, dt, 12);
    applyFacialExpression(rig, { blink: false, blush: false, heart: false, mouth: 'normal' });
    return;
  }

  const spd = settings.animSpeed;
  const amp = settings.npcAnimations ? settings.animIntensity : 0;
  const secOn = settings.animSecondary !== false;
  const reactOn = settings.animReactions;

  w.idlePhase += dt * spd;
  if (w.petAnimTimer > 0) w.petAnimTimer = Math.max(0, w.petAnimTimer - dt);
  if (w.coolAnimTimer > 0) w.coolAnimTimer = Math.max(0, w.coolAnimTimer - dt);
  if (w.talkNodTimer > 0) w.talkNodTimer = Math.max(0, w.talkNodTimer - dt);
  if (w.forcedAnimTimer > 0) {
    w.forcedAnimTimer = Math.max(0, w.forcedAnimTimer - dt);
    if (w.forcedAnimTimer <= 0) w.forcedAnim = null;
  }

  if (w.blinkTimer === undefined) {
    w.blinkTimer = 2.0 + Math.random() * 3.5;
    w.blinkDuration = 0;
  }
  if (w.blinkDuration > 0) w.blinkDuration = Math.max(0, w.blinkDuration - dt);
  else {
    w.blinkTimer -= dt;
    if (w.blinkTimer <= 0) {
      w.blinkDuration = 0.12 + Math.random() * 0.05;
      w.blinkTimer = 2.4 + Math.random() * 4.0;
    }
  }
  const isBlinking = w.blinkDuration > 0;

  if (w.ambientTimer === undefined) {
    w.ambientTimer = 6 + Math.random() * 8;
    w.ambientClip = null;
    w.ambientActiveTimer = 0;
  }

  if (w.sleepingBed && !w.cleaningArm) {
    w.animState = w.bedAwake?'rest':'sleep';
    const breath = (reactOn && settings.animTorsoBreath) ? Math.sin(w.idlePhase * 1.35) * 0.032 * amp : 0;
    rig.pelvis.position.y = dampValue(rig.pelvis.position.y, basePelvisY, 10, dt);
    dampRot(rig.pelvis, 0, 0, 0, 10, dt);
    dampRot(rig.hip, 0, 0, 0, 10, dt);
    dampRot(rig.hipbend, breath * 0.35, 0, 0, 8, dt);
    dampRot(rig.torso, breath, 0, 0, 8, dt);
    dampRot(rig.neck, 0.03 * amp, 0, 0.05 * amp, 8, dt);
    dampRot(rig.head, reactOn ? 0.07 * amp : 0, 0, reactOn ? 0.15 * amp : 0, 8, dt);
    dampRot(rig.hair, 0, 0, 0.05 * amp, 6, dt);
    dampRot(rig.hairBack, 0, 0, 0.04 * amp, 6, dt);
    dampRot(rig.armL, 0.05 * amp, 0, reactOn ? 0.1 * amp : 0, 8, dt);
    dampRot(rig.armR, 0.05 * amp, 0, reactOn ? -0.1 * amp : 0, 8, dt);
    dampRot(rig.forearmL, -0.15 * amp, 0, 0, 8, dt);
    dampRot(rig.forearmR, -0.15 * amp, 0, 0, 8, dt);
    dampRot(rig.legL, 0, 0, 0, 8, dt);
    dampRot(rig.legR, 0, 0, 0, 8, dt);
    dampRot(rig.shinL, reactOn ? 0.06 * amp : 0, 0, 0, 8, dt);
    dampRot(rig.shinR, reactOn ? 0.06 * amp : 0, 0, 0, 8, dt);
    dampRot(rig.kneeL, 0, 0, 0, 8, dt);
    dampRot(rig.kneeR, 0, 0, 0, 8, dt);
    dampRot(rig.boobL, secOn ? breath * 1.15 : 0, 0, 0, 8, dt);
    dampRot(rig.boobR, secOn ? breath * 1.15 : 0, 0, 0, 8, dt);
    dampRot(rig.cheekL, 0, 0, 0, 8, dt);
    dampRot(rig.cheekR, 0, 0, 0, 8, dt);
    applyFacialExpression(rig, { blink: !w.bedAwake||isBlinking, blush:false,heart:false,mouth:w.bedAwake&&w.isTalking?'happy':'normal' });
    return;
  }

  w.strideSpeed = dampValue(w.strideSpeed || 0, w.moveSpeed, 12, dt);
  const moveFactor = THREE.MathUtils.clamp(w.strideSpeed / 3.1, 0, 1);
  if (moveFactor > 0.08) w.walkPhase += w.strideSpeed * dt * 2.9 * spd;
  const distToPlayer = w.pivot.position.distanceTo(camera.position);
  if (distToPlayer > 6) w.greeted = false;
  if (w.isTalking) w.greeted = true;
  const previousWave = w.waveTime || 0;
  w.waveTime = Math.max(0,previousWave-dt);

  if (moveFactor < 0.08 && !w.isTalking && w.petAnimTimer <= 0 && w.coolAnimTimer <= 0 && !w.forcedAnim && !w.cleaningArm) {
    if (w.ambientActiveTimer > 0) {
      w.ambientActiveTimer = Math.max(0, w.ambientActiveTimer - dt);
      if (w.ambientActiveTimer <= 0) w.ambientClip = null;
    } else if (distToPlayer > 4.8) {
      w.ambientTimer -= dt;
      if (w.ambientTimer <= 0) {
        w.ambientClip = Math.random() < 0.45 ? 'stretch' : 'idle-look';
        w.ambientActiveTimer = w.ambientClip === 'stretch' ? 3.2 : 3.8;
        w.ambientTimer = 8 + Math.random() * 9;
      }
    }
  } else {
    w.ambientClip = null;
    w.ambientActiveTimer = 0;
  }

    let stateName = 'idle';
  if (w.cleaningArm) {
		if (w.cleaningPhase === 'approaching') {
		  stateName = 'walk';
		} else if (w.cleaningPhase === 'cooldown') {
		  stateName = 'idle';
		} else {
		  stateName = 'clean-arm';
		}
	} else if (w.coolAnimTimer > 0 && reactOn) stateName = 'cool-react';
  else if (w.forcedAnim && reactOn) stateName = w.forcedAnim;
  else if (w.petAnimTimer > 0 && reactOn) stateName = 'pet-happy';
  else if (w.isTalking) stateName = 'talk';
  else if (moveFactor > 0.12) stateName = w.following ? 'follow-walk' : 'walk';
  else if (reactOn && distToPlayer < 4.5 && !w.following && (!w.greeted || w.waveTime > 0)) {
    if (!w.greeted) {
      w.greeted = true;
      w.waveTime = 2.1;
    }
    if (previousWave > 1.75 && w.waveTime <= 1.75) sound('npc/wave',.42,w);
    stateName = 'wave';
  }
  else if (w.ambientClip) stateName = w.ambientClip;
  else stateName = 'idle';

  w.animState = stateName;
  const t = w.idlePhase + w.phaseOffset;

  let pelvisBob = 0, pelvisSwayX = 0, pelvisYaw = 0, pelvisRoll = 0;
  let hipBendX = 0, torsoX = 0, torsoY = 0, torsoZ = 0, upperBodyTwist = 0;
  let neckX = 0, neckY = 0, neckZ = 0;
  let headPitch = 0, headYaw = 0, headRoll = 0;
  let armLX = 0, armLY = 0, armLZ = 0.06 * amp;
  let armRX = 0, armRY = 0, armRZ = -0.06 * amp;
  let forearmLX = -0.16 * amp, forearmLY = 0;
  let forearmRX = -0.16 * amp, forearmRY = 0;
  let legLX = 0, legLZ = 0.02 * amp;
  let legRX = 0, legRZ = -0.02 * amp;
  let shinLX = 0, shinRX = 0;
  let kneeLX = 0, kneeRX = 0;
  let hairX = 0, hairZ = 0, hairBackX = 0, hairBackZ = 0;
  let boobBounce = 0, cheekBounce = 0, curveBounce = 0;

  let facial = { blink: isBlinking, blush: false, heart: false, mouth: 'normal' };

  const breath = settings.animTorsoBreath ? Math.sin(t * 1.85) * 0.026 * amp : 0;
  torsoX += breath;
  if (secOn) {
    boobBounce += breath * 0.9;
    hairX += Math.sin(t * 1.5) * 0.022 * amp;
    hairZ += Math.cos(t * 1.1) * 0.018 * amp;
    hairBackX += Math.sin(t * 1.4 - 0.5) * 0.026 * amp;
    hairBackZ += Math.cos(t * 1.0 - 0.4) * 0.02 * amp;
  }

  const isWalking = (stateName === 'walk' || stateName === 'follow-walk');
  let stride = 0;
  if (isWalking && settings.animWalkLegs) {
    const walkBoost = stateName === 'follow-walk' ? 1.12 : 1.0;
    stride = Math.sin(w.walkPhase) * 0.56 * moveFactor * amp * walkBoost;
    const kneeL = Math.max(0, Math.cos(w.walkPhase)) * 0.54 * moveFactor * amp + 0.03 * (1 - moveFactor);
    const kneeR = Math.max(0, -Math.cos(w.walkPhase)) * 0.54 * moveFactor * amp + 0.03 * (1 - moveFactor);

    pelvisBob += Math.cos(2 * w.walkPhase) * 0.024 * moveFactor * amp;
    pelvisRoll += Math.sin(w.walkPhase) * 0.042 * moveFactor * amp;
    pelvisYaw += Math.sin(w.walkPhase) * 0.068 * moveFactor * amp;
    pelvisSwayX += Math.cos(w.walkPhase) * 0.023 * moveFactor * amp;

    legLX = -stride;
    legRX = stride;
    shinLX = kneeL;
    shinRX = kneeR;
    kneeLX = -kneeL * 0.35;
    kneeRX = -kneeR * 0.35;

    hipBendX += 0.035 * moveFactor * amp;
    torsoX += 0.075 * moveFactor * amp * walkBoost;
    torsoY += -Math.sin(w.walkPhase) * 0.095 * moveFactor * amp;
    upperBodyTwist = -Math.sin(w.walkPhase) * 0.04 * moveFactor * amp;

    if (secOn) {
      boobBounce += Math.cos(2 * w.walkPhase) * 0.024 * moveFactor * amp;
      cheekBounce += Math.sin(w.walkPhase * 2 - 0.5) * 0.045 * moveFactor * amp;
      curveBounce += Math.sin(w.walkPhase * 2 - 0.65) * 0.018 * moveFactor * amp;
      hairX += (0.08 + Math.abs(Math.sin(w.walkPhase)) * 0.07) * moveFactor * amp;
      hairBackX += (0.1 + Math.abs(Math.sin(w.walkPhase)) * 0.09) * moveFactor * amp;
    }
  }

  if (settings.animArms) {
    const idleArm = Math.sin(t * 1.25) * 0.032 * amp;
    armLX += stride * 0.88 + idleArm;
    armRX += -stride * 0.88 - idleArm;
    armLZ += Math.abs(idleArm) * 0.45;
    armRZ -= Math.abs(idleArm) * 0.45;
    forearmLX -= Math.max(0, -armLX) * 0.32;
    forearmRX -= Math.max(0, -armRX) * 0.32;
  }

  if (stateName === 'clean-arm') {
    const rise = w.cleaningPhase === 'pulling' ? THREE.MathUtils.smoothstep(w.cleaningPullingTimer, .92, 1.5) : 0;
    const kneel = THREE.MathUtils.smoothstep(w.cleaningKneelTimer, 0, 1.08) * (1 - rise);
    const progress = w.cleaningProgress;


    legLX = legRX = -.47*kneel;
    legLZ = .22*kneel;
    legRZ = -.22*kneel;
    shinLX = shinRX = 2.04*kneel;
    kneeLX = 0; kneeRX = 0;
    pelvisBob = -.405*kneel;
    hipBendX = .76 * kneel;
    torsoX += (1.04+(w.ritualMotion?.bend||0)) * kneel;
    neckX -= .43*kneel;

    const strength = reactOn ? amp : 0;
    const m=sampleMotion(w.ritualMotion,w.cleaningThrustAnimTimer,w.cleaningThrustCount,dt);
    const pulse=m.weight*strength, follow=m.chest*strength, settle=m.lag*strength;
    const nod=(m.nod||0)*strength;
    neckX+=.074*nod-.06*(pulse-follow)-.042*(m.echo||0)*strength;
    torsoZ+=.026*nod;
    const sway=Math.sin(w.idlePhase*1.75)*amp*kneel;
    const brace=w.cleaningPhase==='releasing' ? .035*strength : 0;
    const recoil=m.recoil*strength;
    neckX -= .045*follow+.035*recoil;
    if(secOn){
      boobBounce+=.074*recoil;
      hairZ+=.06*m.accent*recoil;
    }
    torsoX += .035*follow-.055*pulse-brace;
    torsoZ += .033*(pulse-settle);
    pelvisSwayX += .009*sway+.014*m.accent*pulse;
    hairBackX += secOn ? .13*(settle-pulse) : 0;
    pelvisBob -= .046*pulse-.019*settle;
    headPitch = -.65*kneel-.14*nod+.09*follow-.054*settle-.045*recoil;
    headYaw = .03*sway+.041*m.accent*follow;
    headRoll = .043*nod+.041*sway+.057*m.accent*settle;
    // Counter the torso rotation and keep the elbows on either side of the ribs.
    armLX = -torsoX-.23*kneel-.075*pulse;
    armRX = -torsoX-.26*kneel-.075*follow;
    armLZ = .25*kneel+.02*follow;
    armRZ = -.25*kneel-.02*follow;
    forearmLX = -1.27*kneel+.12*pulse;
    forearmRX = -1.24*kneel+.11*follow;
    facial.mouth = rise>.4 ? 'happy' : kneel>.5 ? 'surprised' : 'normal';
    facial.blush = kneel>.55;
    facial.heart = progress>.78 && follow>.5;
    facial.blink = isBlinking || ((m.pulse||0)>.52&&strength>0) || (settle>.57 && m.accent>.2);

    if (secOn) {
      hairZ += .05 * follow;
      hairBackZ += .08 * (follow - pulse);
    }
  } else if (stateName === 'idle') {
    const shift = Math.sin(t * 0.55) * 0.015 * amp;
    pelvisSwayX += shift;
    pelvisRoll += shift * 1.8;
    hipBendX += Math.sin(t * 0.9) * 0.012 * amp;
    headYaw += Math.sin(t * 0.65) * 0.18 * amp;
    headPitch += Math.sin(t * 1.05) * 0.035 * amp;
  } else if (stateName === 'idle-look') {
    const look = Math.sin(t * 1.1) * 0.55 * amp;
    headYaw = look;
    neckY = look * 0.25;
    torsoY = look * 0.15;
    headRoll = Math.sin(t * 0.8) * 0.08 * amp;
    pelvisRoll = Math.sin(t * 0.6) * 0.04 * amp;
    armLX += -0.18 * amp;
    armLZ += 0.22 * amp;
    forearmLX = -0.55 * amp;
    facial.mouth = 'smug';
  } else if (stateName === 'stretch') {
    const rem = w.forcedAnimTimer > 0 ? w.forcedAnimTimer : w.ambientActiveTimer;
    const dur = w.forcedAnimTimer > 0 ? 3.0 : 3.2;
    const frac = THREE.MathUtils.clamp(1 - rem / dur, 0, 1);
    const p = Math.sin(frac * Math.PI);
    hipBendX = -0.06 * p * amp;
    torsoX = -0.11 * p * amp;
    headPitch = -0.14 * p * amp;
    armLX = -2.45 * p * amp;
    armRX = -2.45 * p * amp;
    armLZ = 0.28 * p * amp;
    armRZ = -0.28 * p * amp;
    forearmLX = -0.22 * p * amp;
    forearmRX = -0.22 * p * amp;
    pelvisBob = 0.03 * p * amp;
    boobBounce = 0.04 * p * amp;
    facial.blink = p > 0.25 && p < 0.85;
    facial.mouth = 'happy';
  } else if (stateName === 'wave') {
    armRX = -1.05 * amp;
    armRZ = -0.32 * amp + Math.sin(t * 6.0) * 0.22 * amp;
    forearmRX = -0.65 * amp + Math.sin(t * 6.0 + 0.5) * 0.18 * amp;
    armLX = 0.08 * amp;
    armLZ = 0.14 * amp;
    headRoll = 0.07 * amp;
    torsoZ = -0.03 * amp;
    facial.mouth = 'happy';
  } else if (stateName === 'talk') {
    const g1 = Math.sin(t * 3.1);
    const g2 = Math.sin(t * 2.3 + 1.4);
    pelvisRoll = Math.sin(t * 1.1) * 0.025 * amp;
    torsoX += 0.035 * amp + Math.sin(t * 2.1) * 0.02 * amp;
    torsoY += Math.sin(t * 1.4) * 0.055 * amp;

    if (settings.animArms) {
      armRX = -0.62 * amp + g1 * 0.18 * amp;
      armRZ = -0.18 * amp - Math.max(0, g1) * 0.1 * amp;
      forearmRX = -0.58 * amp + Math.cos(t * 3.5) * 0.24 * amp;
      armLX = -0.45 * amp + g2 * 0.16 * amp;
      armLZ = 0.18 * amp + Math.max(0, -g2) * 0.08 * amp;
      forearmLX = -0.52 * amp + Math.sin(t * 2.9 + 0.8) * 0.2 * amp;
    }

    const elapsed = voiceTime(w);
    const speaking = elapsed >= 0;
    const syllable = speaking ? Math.sin(elapsed*21) + .45*Math.sin(elapsed*33) : 0;
    if (speaking && reactOn) {
      headRoll += (w.id==='jenny' ? 1 : -1) * .105 * amp * Math.sin(Math.min(1,elapsed)*Math.PI);
      headPitch += Math.sin(elapsed*9)*.065*amp;
      if (settings.animArms) forearmRX -= .16*amp*(1+Math.sin(elapsed*7));
    }
    facial.mouth = speaking ? (syllable>.55 ? 'surprised' : syllable>-.6 ? 'happy' : 'normal')
      : w.talkNodTimer>0 ? 'happy' : 'normal';
    facial.blush = w.bondLevel >= 2;
    facial.heart = w.bondLevel >= 3 && Math.sin(t * 2.0) > 0.35;
  } else if (stateName === 'shy') {
    const p = Math.min(1, w.forcedAnimTimer > 0 ? w.forcedAnimTimer : 1);
    const k = Math.min(1, p * 1.5);
    torsoX += 0.08 * k * amp;
    torsoY += 0.09 * k * amp;
    headPitch += 0.14 * k * amp;
    headRoll += -0.16 * k * amp;
    legLX = 0.04 * k * amp;
    legLZ = -0.06 * k * amp;
    legRX = 0.04 * k * amp;
    legRZ = 0.06 * k * amp;
    armLX = -0.35 * k * amp;
    armRX = -0.35 * k * amp;
    armLZ = -0.08 * k * amp;
    armRZ = 0.08 * k * amp;
    forearmLX = -0.65 * k * amp;
    forearmRX = -0.65 * k * amp;
    facial.blush = true;
    facial.mouth = 'smug';
  } else if (stateName === 'pet-happy') {
    const p = w.petAnimTimer;
    const f = Math.min(1, p * 2.2);
    pelvisBob += Math.abs(Math.sin(p * 14)) * 0.11 * amp * f;
    headRoll += Math.sin(p * 11) * 0.16 * amp;
    torsoZ += Math.sin(p * 9) * 0.05 * amp;
    armLX -= 0.42 * amp * f;
    armRX -= 0.42 * amp * f;
    forearmLX -= 0.35 * amp * f;
    forearmRX -= 0.35 * amp * f;
    if (secOn) {
      boobBounce += Math.abs(Math.sin(p * 14)) * 0.08 * amp * f;
      hairZ += Math.sin(p * 12) * 0.07 * amp * f;
      hairBackZ += Math.sin(p * 11) * 0.09 * amp * f;
    }
    facial.blush = true;
    facial.heart = true;
    facial.mouth = 'happy';
    facial.blink = Math.sin(p * 9) > 0.65;
  } else if (stateName === 'level-up') {
    const p = w.forcedAnimTimer;
    const spin = Math.sin(p * 6.0) * 0.35 * amp;
    pelvisBob += Math.abs(Math.sin(p * 10)) * 0.14 * amp;
    torsoY += spin;
    armLX = -1.9 * amp;
    armRX = -1.9 * amp;
    armLZ = 0.4 * amp;
    armRZ = -0.4 * amp;
    forearmLX = -0.25 * amp;
    forearmRX = -0.25 * amp;
    facial.blush = true;
    facial.heart = true;
    facial.mouth = 'wideSmug';
  } else if (stateName === 'cool-react') {
    const c = w.coolAnimTimer;
    const f = Math.min(1, c * 2);
    torsoX += -0.18 * amp * f;
    torsoZ += Math.sin(c * 38) * 0.09 * amp * f;
    headPitch += -0.12 * amp * f;
    armLX = -0.78 * amp;
    armRX = -0.78 * amp;
    armLZ = 0.35 * amp;
    armRZ = -0.35 * amp;
    forearmLX = -0.55 * amp;
    forearmRX = -0.55 * amp;
    pelvisBob += Math.abs(Math.sin(c * 24)) * 0.04 * amp * f;
    facial.blink = Math.sin(c * 22) > 0.2;
    facial.mouth = 'surprised';
    facial.blush = true;
  }

  if (settings.animHeadLook && (distToPlayer < 8.5 || w.isTalking) && !w.cleaningArm) {
    const toPlayer = new THREE.Vector3().subVectors(camera.position, w.pivot.position);
    const targetWorldYaw = Math.atan2(toPlayer.x, toPlayer.z);
    const modelFacing = w.pivot.rotation.y + w.modelWrapper.rotation.y;
    let relYaw = targetWorldYaw - modelFacing;
    while (relYaw > Math.PI) relYaw -= Math.PI * 2;
    while (relYaw < -Math.PI) relYaw += Math.PI * 2;
    const attention = w.isTalking ? 1 : (1 - THREE.MathUtils.smoothstep(distToPlayer, 5, 8.5)) *
      (1 - THREE.MathUtils.smoothstep(Math.abs(relYaw), 1.2, 2.4));
    headYaw = THREE.MathUtils.lerp(headYaw, THREE.MathUtils.clamp(relYaw, -.72, .72), attention);
    neckY = headYaw * 0.28;
    const dy = camera.position.y - (w.height * 0.84);
    const horiz = Math.hypot(toPlayer.x, toPlayer.z);
    headPitch += attention * THREE.MathUtils.clamp(-Math.atan2(dy, Math.max(horiz, 0.5)), -0.35, 0.35);
    neckX = headPitch * 0.2;
  }

  if (w.talkNodTimer > 0 && reactOn) {
    headPitch += Math.sin(w.talkNodTimer * 14) * 0.16 * amp;
  }

  rig.pelvis.position.y = dampValue(rig.pelvis.position.y, basePelvisY + pelvisBob, 15, dt);
  rig.pelvis.position.x = dampValue(rig.pelvis.position.x, pelvisSwayX, 12, dt);
  dampRot(rig.pelvis, 0, pelvisYaw, pelvisRoll, 14, dt);
  dampRot(rig.hip, 0, pelvisYaw * 0.4, pelvisRoll * 0.35, 14, dt);
  dampRot(rig.hipbend, hipBendX, 0, 0, 12, dt);
  dampRot(rig.torso, torsoX, torsoY, torsoZ, 12, dt);
  dampRot(rig.upperBodyL, breath * 0.4, upperBodyTwist, 0, 12, dt);
  dampRot(rig.upperBodyR, breath * 0.4, -upperBodyTwist, 0, 12, dt);
  dampRot(rig.neck, neckX, neckY, neckZ, 10, dt);
  dampRot(rig.head, headPitch, headYaw, headRoll, 9, dt);
  dampRot(rig.hair, hairX, 0, hairZ, 8, dt);
  dampRot(rig.hairBack, hairBackX, 0, hairBackZ, 7, dt);

  dampRot(rig.armL, armLX, armLY, armLZ, 12, dt);
  dampRot(rig.armR, armRX, armRY, armRZ, 12, dt);
  dampRot(rig.forearmL, forearmLX, forearmLY, 0, 12, dt);
  dampRot(rig.forearmR, forearmRX, forearmRY, 0, 12, dt);

  dampRot(rig.legL, legLX, 0, legLZ, 15, dt);
  dampRot(rig.legR, legRX, 0, legRZ, 15, dt);
  dampRot(rig.shinL, shinLX, 0, 0, 15, dt);
  dampRot(rig.shinR, shinRX, 0, 0, 15, dt);
  dampRot(rig.kneeL, kneeLX, 0, 0, 15, dt);
  dampRot(rig.kneeR, kneeRX, 0, 0, 15, dt);

  dampRot(rig.boobL, boobBounce, 0, 0, 11, dt);
  dampRot(rig.boobR, boobBounce, 0, 0, 11, dt);
  dampRot(rig.cheekL, cheekBounce, 0, 0, 11, dt);
  dampRot(rig.cheekR, -cheekBounce, 0, 0, 11, dt);

  if (rig.curvesL && rig.curvesL.userData.basePos) {
    rig.curvesL.position.y = dampValue(rig.curvesL.position.y, rig.curvesL.userData.basePos.y + curveBounce, 14, dt);
    dampRot(rig.curvesL, -breath * 0.5, 0, 0, 12, dt);
  }
  if (rig.curvesR && rig.curvesR.userData.basePos) {
    rig.curvesR.position.y = dampValue(rig.curvesR.position.y, rig.curvesR.userData.basePos.y + curveBounce, 14, dt);
    dampRot(rig.curvesR, -breath * 0.5, 0, 0, 12, dt);
  }

  applyFacialExpression(rig, facial);
}