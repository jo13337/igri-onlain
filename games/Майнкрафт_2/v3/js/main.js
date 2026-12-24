import * as THREE from 'three';
import {
  INTERACT_DIST, settings, saveSettings,
  scene, camera, renderer, controls, safeLockPointer, showToast, getAudioCtx, updateMasterVolume,
  preloadAllAudio
} from './engine.js';
import {
  floaters, spawnSurfaceTrace, updateSurfaceTraces,
  buildVillage, findNearestEnvHit, getNearestFreeBed,
  applyRenderDistance, applyShadowQuality, setTimePreset
} from './world.js';
import {
  initWalkers, initAnimals, setEntityHooks,
  updateWalkersAI, applySoftSeparation, updateAnimals,
  applyCoolHitToWalker, applyCoolHitToAnimal, putNpcOnBed, wakeNpcFromBed, flipNpcSleepPose,
  stopArmCleaning, getCleaningWalker, isAnyNpcCleaning, ritualThrust
} from './entities.js';
import {
  keys, playerState, extinguisher, addExtinguisherCharge,
  drawThirdArm, updateExtinguisherHud, togglePlayerSleep, updatePlayer
} from './player.js';
import {
  dialogueState, settingsState, findNearestEntityHit, getLookTarget, getNearestNpc,
  openDialogue, closeDialogue, initDialogueUI, triggerPetFromLook,
  updateStatusHud, updateRigDebugHud, updateLockHint,
  updatePromptAndCrosshair, updateNameplates, openSettings, closeSettings, initSettingsUI
} from './interaction.js';

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
preloadAllAudio();
buildVillage();
initAnimals();
setEntityHooks({
  onStatusChange: () => {
    updateStatusHud();
    updateRigDebugHud();
  },
  onChargeExtinguisher: addExtinguisherCharge,
  onResetExtinguisher: () => {
    extinguisher.charge = 0;
    updateExtinguisherHud();
  },
  getExtinguisherCharge: () => extinguisher.charge,
  onCleaningStart: () => {
    drawThirdArm(999);
    playerState.thrustAnimTimer = 0;
  },
  onCleaningEnd: () => {
    if (extinguisher.drawTimer > 5) extinguisher.drawTimer = 5;
    updateExtinguisherHud();
    playerState.thrustAnimTimer = 0;
  }
});
initWalkers();
initDialogueUI();
initSettingsUI();
applyRenderDistance();
applyShadowQuality();
setTimePreset(settings.timePreset, true);
updateExtinguisherHud();
updateStatusHud();
updateRigDebugHud();
updateLockHint();

// ==================== УПРАВЛЕНИЕ И СОБЫТИЯ ====================
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  extinguisher.spraying = false;
});

controls.addEventListener('unlock', () => {
  for (const k in keys) keys[k] = false;
  extinguisher.spraying = false;
  updateLockHint();
});
controls.addEventListener('lock', updateLockHint);

const resumeLock = () => {
  if (dialogueState.open || settingsState.open) return;
  getAudioCtx();
  safeLockPointer();
};

window.addEventListener('mousedown', (e) => {
  if (dialogueState.open || settingsState.open) return;
  if (isAnyNpcCleaning()) return;
  if (e.target && e.target.closest && e.target.closest('.modal-panel, .hud-panel, button, input, select')) return;
  if (!controls.isLocked) resumeLock();
  if (e.button === 0) triggerPetFromLook();
});

document.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    const cw = getCleaningWalker();
    if (cw) {
      stopArmCleaning(cw);
      return;
    }
    if (dialogueState.open) closeDialogue(false);
    if (settingsState.open) closeSettings(false);
    return;
  }
  if (e.code === 'KeyO' && !e.repeat) {
    if (settingsState.open) closeSettings(true);
    else if (!dialogueState.open) openSettings();
    return;
  }
  if (dialogueState.open || settingsState.open) return;

  // === Space во время ритуала = ТОЛЧОК ===
  if (e.code === 'Space' && !e.repeat) {
    const cw = getCleaningWalker();
    if (cw && cw.cleaningPhase === 'thrusting') {
      if (ritualThrust(cw)) {
        playerState.thrustAnimTimer = 0.4;
      }
      return;
    }
  }

  keys[e.code] = true;
  if (e.repeat) return;

  if (isAnyNpcCleaning()) return;

  if (e.code === 'KeyR') {
    togglePlayerSleep(getLookTarget);
    return;
  }
  if (playerState.isSleeping) return;

  if (e.code === 'KeyE') {
    const look = getLookTarget(INTERACT_DIST);
    if (look && look.type === 'walker') openDialogue(look.entity);
    else {
      const near = getNearestNpc(4.2);
      if (near) openDialogue(near);
    }
  } else if (e.code === 'KeyF') {
    const w = getNearestNpc(5.5);
    if (w) {
      if (w.sleepingBed) wakeNpcFromBed(w);
      w.following = !w.following;
      showToast(w.following ? `${w.name} следует за вами` : `${w.name} больше не следует`);
      updateStatusHud();
    }
  } else if (e.code === 'KeyB') {
    const look = getLookTarget(INTERACT_DIST);
    const w = (look && look.type === 'walker') ? look.entity : getNearestNpc(5.5);
    if (w) {
      if (w.sleepingBed) wakeNpcFromBed(w);
      else {
        const b = getNearestFreeBed(w.pivot.position, 28);
        if (b) putNpcOnBed(w, b);
        else showToast('Нет свободных кроватей поблизости');
      }
    }
  } else if (e.code === 'KeyV') {
    const look = getLookTarget(INTERACT_DIST);
    const w = (look && look.type === 'walker') ? look.entity : getNearestNpc(5.5);
    if (w && w.sleepingBed) flipNpcSleepPose(w);
    else showToast('Подойдите к спящему NPC, чтобы перевернуть (V)');
  } else if (e.code === 'KeyT') {
    const order = ['day', 'dusk', 'night'];
    const next = order[(order.indexOf(settings.timePreset) + 1) % order.length];
    setTimePreset(next);
  } else if (e.code === 'Digit1') {
    setTimePreset('day');
  } else if (e.code === 'Digit2') {
    setTimePreset('dusk');
  } else if (e.code === 'Digit3') {
    setTimePreset('night');
  } else if (e.code === 'KeyG') {
    camera.position.set(0, playerState.eyeHeight, 16);
    playerState.velocityY = 0;
    playerState.onGround = true;
    showToast('Телепортация в центр деревни');
  } else if (e.code === 'KeyH') {
    const hidden = document.body.classList.toggle('hud-hidden');
    showToast(hidden ? 'HUD скрыт (H — показать)' : 'HUD показан');
  } else if (e.code === 'KeyM') {
    settings.soundEnabled = !settings.soundEnabled;
    saveSettings();
    updateMasterVolume();
    showToast(settings.soundEnabled ? 'Звук включён' : 'Звук выключен');
  }
});

document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ==================== ЧАСТИЦЫ И ОСНОВНОЙ ЦИКЛ ====================
function updateParticles(dt) {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt;
    if (f.isSpray) {
      const prevPos = f.mesh.position.clone();
      f.vy -= 2.2 * dt;
      const nextPos = prevPos.clone().add(new THREE.Vector3(f.vx * dt, f.vy * dt, f.vz * dt));
      const envHit = findNearestEnvHit(prevPos, nextPos);
      const maxT = envHit ? envHit.t : 1.0;
      const entHit = findNearestEntityHit(prevPos, nextPos, maxT);

      if (entHit) {
        if (entHit.type === 'walker') applyCoolHitToWalker(entHit.entity, entHit.point);
        else applyCoolHitToAnimal(entHit.entity, entHit.point);
        if (Math.random() < 0.35) {
          const dripHit = findNearestEnvHit(entHit.point, entHit.point.clone().add(new THREE.Vector3(0, -3.5, 0)));
          if (dripHit) spawnSurfaceTrace(dripHit.point, dripHit.normal, 0.5);
        }
        scene.remove(f.mesh);
        if (f.isSteam) f.mesh.material.dispose();
        floaters.splice(i, 1);
        continue;
      } else if (envHit) {
        spawnSurfaceTrace(envHit.point, envHit.normal, 0.65);
        scene.remove(f.mesh);
        if (f.isSteam) f.mesh.material.dispose();
        floaters.splice(i, 1);
        continue;
      }
      f.mesh.position.copy(nextPos);
    } else {
      f.mesh.position.x += (f.vx || 0) * dt;
      f.mesh.position.y += f.vy * dt;
      f.mesh.position.z += (f.vz || 0) * dt;
    }

    if (f.isSteam) {
      f.mesh.scale.addScalar(dt * 0.55);
      f.mesh.material.opacity = Math.max(0, f.life * 0.78);
    }

    if (f.life <= 0) {
      scene.remove(f.mesh);
      if (f.isSteam) f.mesh.material.dispose();
      floaters.splice(i, 1);
    }
  }
}

let prevTime = performance.now();
let debugRefreshTimer = 0;

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - prevTime) / 1000, 0.05);
  prevTime = now;

  updatePlayer(dt, dialogueState.open || settingsState.open);
  updateWalkersAI(dt);
  applySoftSeparation();
  updateAnimals(dt, now);
  updateParticles(dt);
  updateSurfaceTraces(dt);
  updatePromptAndCrosshair();
  updateNameplates();

  if (settings.debugRigInfo) {
    debugRefreshTimer -= dt;
    if (debugRefreshTimer <= 0) {
      updateRigDebugHud();
      debugRefreshTimer = 0.25;
    }
  }

  renderer.render(scene, camera);
}

animate();