import {sound,sceneSound} from './engine.js';
import {drain} from './release.js';
import {sceneConfig} from './profiles.js';
import {walkBody,middleArm,nozzleEnd} from './body.js';
export {middleArm,nozzleEnd};
import * as THREE from 'three';
import {
  INTERACT_DIST, settings, scene, camera, controls, showToast, playSpraySound
} from './engine.js';
import { floaters, steamGeo, isBlockedAt, verticalLimits, getNearestFreeBed } from './world.js';
import { dampValue, getCleaningWalker } from './entities.js';

import {THRUST_CONFIG, thrustBell} from './motion.js';

export const keys = {};
export const playerState = {
  velocityY: 0,
  onGround: true,
  eyeHeight: 1.8,
  walkPhase: 0,
  isSleeping: false,
  sleepBed: null,
  savedBeforeSleep: null
};

export const playerArms = new THREE.Group();
camera.add(playerArms);
scene.add(camera);

const armMat = new THREE.MeshLambertMaterial({ color: 0xe7b690 });
const sleeveMat = new THREE.MeshLambertMaterial({ color: 0x315755 });

export const rightArm = new THREE.Group();
rightArm.position.set(0.345, -0.36, -0.44);
const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.45), armMat);
const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.2), sleeveMat);
rSleeve.position.z = 0.13;
rightArm.add(rMesh, rSleeve);
playerArms.add(rightArm);

export const leftArm = new THREE.Group();
leftArm.position.set(-0.345, -0.36, -0.44);
const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.42), armMat);
const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.18), sleeveMat);
lSleeve.position.z = 0.12;
leftArm.add(lMesh, lSleeve);
playerArms.add(leftArm);
for (const arm of [leftArm,rightArm]) {
  const sign = Math.sign(arm.position.x);
  arm.rotation.y = sign * .19;
  const cuff = new THREE.Mesh(new THREE.BoxGeometry(.155,.155,.076),new THREE.MeshLambertMaterial({color:0x674332}));
  const trim = new THREE.Mesh(new THREE.BoxGeometry(.157,.157,.016),new THREE.MeshLambertMaterial({color:0xc8a363}));
  cuff.position.z=.014;
  trim.position.z=-.012;
  arm.add(cuff,trim);
}

export const extinguisher = {
  charge: 0,
  maxCharge: 500,
  duration: 28.0,
  spraying: false,
  spraySoundCooldown: 0,
  petTimer: 0,
  drawTimer: 0
};

// ========= БЛОКИРОВКА ПОВОРОТА КАМЕРЫ (лев/право) ВО ВРЕМЯ РИТУАЛА =========
// Регистрируется ПОСЛЕ PointerLockControls (его listener добавлен в engine.js),
// поэтому выполняется после его onMouseMove и немедленно возвращает yaw.
document.addEventListener('mousemove', () => {
  const cw = getCleaningWalker();
  if (!cw || cw.lockedPlayerYaw === undefined) return;
  const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
  if (Math.abs(euler.y - cw.lockedPlayerYaw) > 0.0005) {
    euler.y = cw.lockedPlayerYaw;
    camera.quaternion.setFromEuler(euler);
  }
});

export function drawThirdArm(duration = 5.0) {
  if (!settings.mutationThirdArm) return;
  extinguisher.drawTimer = Math.max(extinguisher.drawTimer, duration);
  middleArm.visible = true;
}

export function addExtinguisherCharge(amount) {
  if (!settings.mutationThirdArm) return;
  extinguisher.charge = Math.min(extinguisher.maxCharge, extinguisher.charge + amount);
  updateExtinguisherHud();
}

export function updateExtinguisherHud() {
  const hud = document.getElementById('extinguisher-hud');
  const valEl = document.getElementById('extinguisher-value');
  const barEl = document.getElementById('extinguisher-bar');

  if (hud) hud.style.display = settings.mutationThirdArm ? 'block' : 'none';
  const pct = Math.min(100, Math.max(0, Math.round((extinguisher.charge / extinguisher.maxCharge) * 100)));
  if (valEl) valEl.textContent = `${Math.round(extinguisher.charge)} / ${extinguisher.maxCharge} (${pct}%)`;
  if (barEl) barEl.style.width = `${pct}%`;

  middleArm.visible=settings.mutationThirdArm;
}

let sprayTime = 0;
export function spawnExtinguisherSteam(dt) {
  sprayTime += dt;
  const count = Math.floor(sprayTime * 90);
  if (!count) return;
  sprayTime -= count / 90;
  const nozzlePos = nozzleEnd.clone();
  middleArm.localToWorld(nozzlePos);
  const aimDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
  const targetPoint = camera.position.clone().addScaledVector(aimDir, 10.5);
  const streamDir = new THREE.Vector3().subVectors(targetPoint, nozzlePos).normalize();
  const speedMul = settings.extinguisherRange / 12.0;

  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.85 });
    const m = new THREE.Mesh(steamGeo, mat);
    m.position.copy(nozzlePos);
    m.scale.setScalar(0.58 + Math.random() * 0.45);
    scene.add(m);
    const spread = 0.06;
    const speed = (14 + Math.random() * 4.5) * speedMul;
    floaters.push({
      mesh: m,
      vx: (streamDir.x + (Math.random() - 0.5) * spread) * speed,
      vy: (streamDir.y + (Math.random() - 0.5) * spread) * speed + 0.15,
      vz: (streamDir.z + (Math.random() - 0.5) * spread) * speed,
      life: 0.92,
      isSteam: true,
      isSpray: true
    });
  }
}

export function togglePlayerSleep(getLookTargetFn) {
  const fadeEl = document.getElementById('sleep-fade');

  if (playerState.isSleeping) {
    sound('player/wake');
    playerState.isSleeping = false;
    playerArms.visible = true;
    if (fadeEl) fadeEl.classList.remove('active');
    if (playerState.sleepBed && playerState.sleepBed.occupant === 'player') {
      playerState.sleepBed.occupant = null;
    }
    if (playerState.savedBeforeSleep) {
      camera.position.copy(playerState.savedBeforeSleep);
      camera.quaternion.copy(playerState.beforeSleepView);
      playerState.savedBeforeSleep = null;
    }
    playerState.sleepBed = null;
    playerState.velocityY = 0;
    playerState.onGround = true;
    showToast('Вы проснулись');
    return;
  }

  const look = getLookTargetFn(INTERACT_DIST);
  if(look?.entity?.sleepingBed||look?.type==='bed'&&look.entity.occupant){
    showToast('Кровать занята · E — поговорить');return;
  }
  let bed = (look && look.type === 'bed' && !look.entity.occupant) ? look.entity : null;
  if (!bed) bed = getNearestFreeBed(camera.position, 4.2, true);
  if (!bed) {
    showToast('Подойдите к свободной кровати, чтобы лечь (R)');
    return;
  }

  playerState.beforeSleepView=camera.quaternion.clone();
  playerState.savedBeforeSleep = camera.position.clone();
  bed.occupant = 'player';
  playerState.sleepBed = bed;
  sound('player/sleep');
  playerState.isSleeping = true;
  playerArms.visible = false;
  extinguisher.spraying = false;
  camera.position.set(bed.sleepPos.x, bed.sleepPos.y + 0.35, bed.sleepPos.z);
  if (fadeEl) fadeEl.classList.add('active');
  showToast('Вы спите (R — встать)');
}

window.addEventListener('mousemove', (e) => {
  if (playerState.isSleeping) e.stopImmediatePropagation();
}, true);

export function updatePlayer(dt, uiOpen) {
  // ========= РЕЖИМ РИТУАЛА =========
  const cw = getCleaningWalker();
  if (cw) {
    leftArm.rotation.x = rightArm.rotation.x = 0;
    // Блокировка поворота камеры (yaw)
    if (cw.lockedPlayerYaw !== undefined) {
      const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      euler.y = cw.lockedPlayerYaw;
      camera.quaternion.setFromEuler(euler);
    }

    // Анимация толчка — диагональ вверх-вперёд, плавный колокол с плато
    if (cw.cleaningPhase === 'thrusting' || (cw.cleaningPhase === 'releasing' && cw.cleaningThrustAnimTimer > 0)) {
      if (cw.cleaningThrustAnimTimer > 0) {
        // Keep the shared motion phase while allowing time for the longer travel.
        cw.cleaningThrustAnimTimer = Math.max(0,cw.cleaningThrustAnimTimer-dt*.56*sceneConfig('mouth').speed);
        const p = 1 - (cw.cleaningThrustAnimTimer / THRUST_CONFIG.duration);
        if(!cw.ritualMotion.reacted&&p>=.42){
          sceneSound('mouth','reaction',cw);cw.ritualMotion.reacted=true;
        }
        const bell = thrustBell(cw.cleaningPhase === 'releasing' ? Math.min(p, THRUST_CONFIG.riseFrac) : p);
        // Диагональ: вперёд (-Z) + вверх (+Y) + опционально вбок (X)
        playerArms.position.x = bell * THRUST_CONFIG.sideDist;
        playerArms.position.y = bell * THRUST_CONFIG.upwardDist;
        playerArms.position.z = -bell * THRUST_CONFIG.forwardDist;
      } else {
        playerArms.position.x = dampValue(playerArms.position.x, 0, THRUST_CONFIG.returnLambda, dt);
        playerArms.position.y = dampValue(playerArms.position.y, 0, THRUST_CONFIG.returnLambda, dt);
        playerArms.position.z = dampValue(playerArms.position.z, 0, THRUST_CONFIG.returnLambda, dt);
      }
    } else if (cw.cleaningPhase === 'releasing') {
      // Держим руки на той же дистанции, что и при толчке (THRUST_CONFIG)
      playerArms.position.x = dampValue(playerArms.position.x, THRUST_CONFIG.sideDist, 10, dt);
      playerArms.position.y = dampValue(playerArms.position.y, THRUST_CONFIG.upwardDist, 10, dt);
      playerArms.position.z = dampValue(playerArms.position.z, -THRUST_CONFIG.forwardDist, 10, dt);
    } else if (cw.cleaningPhase === 'pulling') {
      const pullT = Math.min(1, cw.cleaningPullingTimer / 1.5);
      // Плавно возвращаем из положения "выпуска" в ноль
      const targetZ = -THRUST_CONFIG.forwardDist * (1 - pullT);
      const targetY =  THRUST_CONFIG.upwardDist * (1 - pullT);
      const targetX =  THRUST_CONFIG.sideDist * (1 - pullT);
      playerArms.position.x = dampValue(playerArms.position.x, targetX, 8, dt);
      playerArms.position.y = dampValue(playerArms.position.y, targetY, 8, dt);
      playerArms.position.z = dampValue(playerArms.position.z, targetZ, 8, dt);
    } else {
      playerArms.position.x = dampValue(playerArms.position.x, 0, 12, dt);
      playerArms.position.y = dampValue(playerArms.position.y, 0, 12, dt);
      playerArms.position.z = dampValue(playerArms.position.z, 0, 12, dt);
    }

    // Спрей (Q) работает только в фазе releasing
    const canSpray = cw.cleaningPhase === 'releasing';
    extinguisher.spraying=!!(settings.mutationThirdArm && canSpray && keys.KeyQ && extinguisher.charge>0);
    if(canSpray||cw.ritualMotion?.pressure){
      extinguisher.charge=drain(cw.ritualMotion,extinguisher.charge,extinguisher.maxCharge,extinguisher.spraying,dt,'mouth',cw);
      updateExtinguisherHud();
    }

    if (extinguisher.spraySoundCooldown > 0) extinguisher.spraySoundCooldown -= dt;
    return; // Выходим из обычной логики
  }

  // ========= ОБЫЧНЫЙ РЕЖИМ =========
  if (controls.isLocked && !uiOpen && !playerState.isSleeping) {
    const crouching = keys['KeyC'] || keys['ControlLeft'] || keys['ControlRight'];
    const sprinting = (keys['ShiftLeft'] || keys['ShiftRight']) && !crouching;
    const speed = crouching ? 3.2 : (sprinting ? 10.2 : 6.2);
    const feet = Math.max(0, camera.position.y - playerState.eyeHeight);
    const overhead = verticalLimits(camera.position.x, camera.position.z, feet).ceiling;
    const targetEyeY = Math.min(crouching ? 1.15 : 1.8, overhead - feet - .06);

    const prevEyeHeight = playerState.eyeHeight;
    playerState.eyeHeight = Math.min(overhead - feet - .06, dampValue(playerState.eyeHeight, targetEyeY, 14, dt));
    camera.position.y += playerState.eyeHeight - prevEyeHeight;

    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() > 0) forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    let mx = 0, mz = 0;
    if (keys['KeyW'] || keys['ArrowUp']) { mx += forward.x; mz += forward.z; }
    if (keys['KeyS'] || keys['ArrowDown']) { mx -= forward.x; mz -= forward.z; }
    if (keys['KeyD'] || keys['ArrowRight']) { mx += right.x; mz += right.z; }
    if (keys['KeyA'] || keys['ArrowLeft']) { mx -= right.x; mz -= right.z; }

    const len = Math.hypot(mx, mz);
    const feetY = Math.max(0, camera.position.y - playerState.eyeHeight);
    if (len > 0) {
      mx = (mx / len) * speed * dt;
      mz = (mz / len) * speed * dt;
      if (!isBlockedAt(camera.position.x + mx, feetY, camera.position.z, 0.36, playerState.eyeHeight, true)) {
        camera.position.x += mx;
      }
      if (!isBlockedAt(camera.position.x, feetY, camera.position.z + mz, 0.36, playerState.eyeHeight, true)) {
        camera.position.z += mz;
      }
      if (playerState.onGround) {
        const step=Math.floor(playerState.walkPhase/Math.PI);
        playerState.walkPhase += dt * (sprinting ? 13 : 9.2);
        if(Math.floor(playerState.walkPhase/Math.PI)!==step)sound(sprinting?'player/run':crouching?'player/sneak':'player/walk',.38);
      }
    }

    if (keys['Space'] && playerState.onGround) {
      sound('player/jump');
      playerState.velocityY = 7.4;
      playerState.onGround = false;
    }

    const {floor, ceiling} = verticalLimits(camera.position.x, camera.position.z, feetY);
    playerState.velocityY -= 20 * dt;
    const nextY = camera.position.y + playerState.velocityY * dt;
    const landing = floor + playerState.eyeHeight;
    if(!playerState.onGround&&nextY<=landing&&playerState.velocityY<-2)sound('player/land');
    playerState.onGround = nextY <= landing;
    camera.position.y = Math.max(landing, Math.min(nextY, ceiling - .06));
    if (playerState.onGround || nextY >= ceiling - .06) playerState.velocityY = 0;

    const moving = settings.viewBobbing && len > 0 && playerState.onGround;
    const phase = playerState.walkPhase;
    const swing = moving ? Math.sin(phase) * (sprinting ? .16 : .085) : 0;
    const lift = settings.viewBobbing ? THREE.MathUtils.clamp(playerState.velocityY * .006,-.056,.048) : 0;
    playerArms.position.y = dampValue(playerArms.position.y, (moving ? .018*Math.cos(phase*2) : 0) - lift, 16, dt);
    playerArms.position.x = dampValue(playerArms.position.x, moving ? .015*Math.cos(phase) : 0, 14, dt);
    playerArms.position.z = dampValue(playerArms.position.z, moving && sprinting ? .04 : 0, 12, dt);
    rightArm.rotation.x = dampValue(rightArm.rotation.x, swing, 16, dt);
    leftArm.rotation.x = dampValue(leftArm.rotation.x, -swing, 16, dt);

    const pet=extinguisher.petTimer>0?Math.sin(extinguisher.petTimer*Math.PI/.25):0;
    walkBody(playerState,dt,len>0&&playerState.onGround?(sprinting ? .56 : .38):0,pet);
    if (settings.mutationThirdArm && keys['KeyQ'] && extinguisher.charge > 0) {
      extinguisher.spraying = true;
      const drain = (extinguisher.maxCharge / extinguisher.duration) * dt;
      extinguisher.charge = Math.max(0, extinguisher.charge - drain);
      updateExtinguisherHud();
      spawnExtinguisherSteam(dt);
      if (extinguisher.spraySoundCooldown <= 0) {
        playSpraySound();
        extinguisher.spraySoundCooldown = 0.09;
      }
    } else {
      extinguisher.spraying = false;
    }
  } else if (playerState.isSleeping && playerState.sleepBed) {
    walkBody(playerState,dt);
    const sb = playerState.sleepBed;
    const targetPos = new THREE.Vector3(sb.sleepPos.x, sb.sleepPos.y + 0.35, sb.sleepPos.z);
    camera.position.lerp(targetPos, Math.min(1, dt * 8));
    const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    const targetQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, euler.y, 0, 'YXZ'));
    camera.quaternion.slerp(targetQ, Math.min(1, dt * 6));
  }

  if (!playerState.isSleeping) {
    if (extinguisher.petTimer > 0) {
      extinguisher.petTimer = Math.max(0, extinguisher.petTimer - dt);
    }
    if (extinguisher.drawTimer > 0) {
      extinguisher.drawTimer = Math.max(0, extinguisher.drawTimer - dt);
    }
  }
  if (extinguisher.spraySoundCooldown > 0) extinguisher.spraySoundCooldown -= dt;
}