import * as THREE from 'three';
import {
  INTERACT_DIST, settings, scene, camera, controls, showToast, playSpraySound
} from './engine.js';
import { floaters, steamGeo, isBlockedAt, getNearestFreeBed } from './world.js';
import { dampValue } from './entities.js';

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
const sleeveMat = new THREE.MeshLambertMaterial({ color: 0x3b8ea5 });
const mutMat = new THREE.MeshStandardMaterial({ color: 0xd9779f, roughness: 0.82 });
const nozzleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.25 });

export const rightArm = new THREE.Group();
rightArm.position.set(0.36, -0.32, -0.45);
const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.45), armMat);
const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.2), sleeveMat);
rSleeve.position.z = 0.13;
rightArm.add(rMesh, rSleeve);
playerArms.add(rightArm);

export const leftArm = new THREE.Group();
leftArm.position.set(-0.36, -0.34, -0.46);
const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.42), armMat);
const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.18), sleeveMat);
lSleeve.position.z = 0.12;
leftArm.add(lMesh, lSleeve);
playerArms.add(leftArm);

export const middleArm = new THREE.Group();
const mSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), mutMat);
mSleeve.position.set(0, 0.12, 0.02);
const mHand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), mutMat);
mHand.position.set(0, -0.14, 0);
const mNozzle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.22), nozzleMat);
mNozzle.position.set(0, -0.32, -0.14);
middleArm.add(mSleeve, mHand, mNozzle);
middleArm.position.set(0.0, -0.82, -0.66);
middleArm.rotation.set(-0.78, 0, 0);
middleArm.visible = false;
playerArms.add(middleArm);

export const extinguisher = {
  charge: 0,
  maxCharge: 100,
  duration: 2.6,
  spraying: false,
  spraySoundCooldown: 0,
  petTimer: 0
};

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
  const pct = Math.round((extinguisher.charge / extinguisher.maxCharge) * 100);
  if (valEl) valEl.textContent = `${pct}%`;
  if (barEl) barEl.style.width = `${pct}%`;

  const shouldShowArm = settings.mutationThirdArm && (extinguisher.charge > 0 || extinguisher.spraying);
  if (shouldShowArm) middleArm.visible = true;
}

export function spawnExtinguisherSteam() {
  const nozzlePos = new THREE.Vector3(0, -0.35, -0.52);
  middleArm.localToWorld(nozzlePos);
  const aimDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
  const targetPoint = camera.position.clone().addScaledVector(aimDir, 10.5);
  const streamDir = new THREE.Vector3().subVectors(targetPoint, nozzlePos).normalize();
  const speedMul = settings.extinguisherRange / 12.0;

  for (let i = 0; i < 4; i++) {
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
    playerState.isSleeping = false;
    playerArms.visible = true;
    if (fadeEl) fadeEl.classList.remove('active');
    if (playerState.sleepBed && playerState.sleepBed.occupant === 'player') {
      playerState.sleepBed.occupant = null;
    }
    if (playerState.savedBeforeSleep) {
      camera.position.copy(playerState.savedBeforeSleep);
      playerState.savedBeforeSleep = null;
    }
    playerState.sleepBed = null;
    playerState.velocityY = 0;
    playerState.onGround = true;
    showToast('Вы проснулись');
    return;
  }

  const look = getLookTargetFn(INTERACT_DIST);
  let bed = (look && look.type === 'bed' && !look.entity.occupant) ? look.entity : null;
  if (!bed) bed = getNearestFreeBed(camera.position, 4.2);
  if (!bed) {
    showToast('Подойдите к свободной кровати, чтобы лечь (R)');
    return;
  }

  playerState.savedBeforeSleep = camera.position.clone();
  bed.occupant = 'player';
  playerState.sleepBed = bed;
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
  if (controls.isLocked && !uiOpen && !playerState.isSleeping) {
    const crouching = keys['KeyC'] || keys['ControlLeft'] || keys['ControlRight'];
    const sprinting = (keys['ShiftLeft'] || keys['ShiftRight']) && !crouching;
    const speed = crouching ? 3.2 : (sprinting ? 10.2 : 6.2);
    const targetEyeY = crouching ? 1.15 : 1.8;

    const prevEyeHeight = playerState.eyeHeight;
    playerState.eyeHeight = dampValue(playerState.eyeHeight, targetEyeY, 14, dt);
    if (playerState.onGround) {
      camera.position.y += (playerState.eyeHeight - prevEyeHeight);
    }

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
      if (!isBlockedAt(camera.position.x + mx, feetY, camera.position.z, 0.36, playerState.eyeHeight)) {
        camera.position.x += mx;
      }
      if (!isBlockedAt(camera.position.x, feetY, camera.position.z + mz, 0.36, playerState.eyeHeight)) {
        camera.position.z += mz;
      }
      if (playerState.onGround && settings.viewBobbing) {
        playerState.walkPhase += dt * (sprinting ? 13 : 9.2);
      }
    }

    if (keys['Space'] && playerState.onGround) {
      playerState.velocityY = 7.4;
      playerState.onGround = false;
    }

    playerState.velocityY -= 20 * dt;
    const nextY = camera.position.y + playerState.velocityY * dt;
    if (nextY <= playerState.eyeHeight) {
      camera.position.y = playerState.eyeHeight;
      playerState.velocityY = 0;
      playerState.onGround = true;
    } else {
      camera.position.y = nextY;
    }

    if (settings.viewBobbing && len > 0 && playerState.onGround) {
      playerArms.position.y = Math.sin(playerState.walkPhase * 2) * 0.022;
      playerArms.position.x = Math.cos(playerState.walkPhase) * 0.016;
    } else {
      playerArms.position.y = dampValue(playerArms.position.y, 0, 12, dt);
      playerArms.position.x = dampValue(playerArms.position.x, 0, 12, dt);
    }

    if (extinguisher.petTimer > 0) {
      extinguisher.petTimer = Math.max(0, extinguisher.petTimer - dt);
      rightArm.rotation.x = Math.sin((extinguisher.petTimer / 0.25) * Math.PI) * 0.55;
    } else {
      rightArm.rotation.x = dampValue(rightArm.rotation.x, 0, 12, dt);
    }

    const thirdArmActive = settings.mutationThirdArm && (extinguisher.charge > 0 || extinguisher.spraying);
    const targetMiddleY = thirdArmActive ? -0.44 : -0.82;
    middleArm.position.y = dampValue(middleArm.position.y, targetMiddleY, 14, dt);
    if (!thirdArmActive && middleArm.position.y < -0.78) {
      middleArm.visible = false;
    } else if (thirdArmActive) {
      middleArm.visible = true;
    }

    if (settings.mutationThirdArm && keys['KeyQ'] && extinguisher.charge > 0) {
      extinguisher.spraying = true;
      const drain = (extinguisher.maxCharge / extinguisher.duration) * dt;
      extinguisher.charge = Math.max(0, extinguisher.charge - drain);
      middleArm.position.x = (Math.random() - 0.5) * 0.014;
      middleArm.position.z = -0.66 + (Math.random() - 0.5) * 0.025;
      middleArm.rotation.x = dampValue(middleArm.rotation.x, -0.60, 18, dt);
      updateExtinguisherHud();
      spawnExtinguisherSteam();
      if (extinguisher.spraySoundCooldown <= 0) {
        playSpraySound();
        extinguisher.spraySoundCooldown = 0.09;
      }
    } else {
      extinguisher.spraying = false;
      middleArm.position.x = dampValue(middleArm.position.x, 0, 14, dt);
      middleArm.position.z = dampValue(middleArm.position.z, -0.66, 14, dt);
      middleArm.rotation.x = dampValue(middleArm.rotation.x, -0.78, 14, dt);
    }
  } else if (playerState.isSleeping && playerState.sleepBed) {
    const sb = playerState.sleepBed;
    const targetPos = new THREE.Vector3(sb.sleepPos.x, sb.sleepPos.y + 0.35, sb.sleepPos.z);
    camera.position.lerp(targetPos, Math.min(1, dt * 8));
    const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    const targetQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, euler.y, 0, 'YXZ'));
    camera.quaternion.slerp(targetQ, Math.min(1, dt * 6));
  }

  if (extinguisher.spraySoundCooldown > 0) extinguisher.spraySoundCooldown -= dt;
}