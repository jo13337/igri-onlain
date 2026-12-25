import {sound,sceneSound,prepareReleaseSound} from './engine.js';
import {toggleView,initOrbit,renderGame} from './orbit.js';
import {playerBody,connectSleeves} from './body.js';
import {updateBedScene} from './bedScene.js';
import {animateValley} from './valley.js';
import {alignRitual, resetContact} from './contact.js';
import {activeScene, sceneKey, updateScene} from './scenes.js';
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
  keys, playerArms, leftArm, rightArm, playerState, spawnExtinguisherSteam, extinguisher, addExtinguisherCharge,
  drawThirdArm, updateExtinguisherHud, togglePlayerSleep, updatePlayer
} from './player.js';
import {
  dialogueState, settingsState, findNearestEntityHit, getLookTarget, getNearestNpc,
  openDialogue, closeDialogue, initDialogueUI, triggerPetFromLook,
  updateStatusHud, updateRigDebugHud, updateLockHint,
  updatePromptAndCrosshair, updateNameplates, openSettings, closeSettings, initSettingsUI
} from './interaction.js';

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
const orbitSubject=()=>activeScene||getCleaningWalker()?.ritualMotion||null;
initOrbit(orbitSubject);
preloadAllAudio();
document.addEventListener('click',e=>{
  if(e.target.closest('#play'))sound('ui/play');
  else if(e.target.closest('button,summary'))sound('ui/click',.25);
});
document.addEventListener('change',e=>{
  if(e.target.matches('input,select'))sound('ui/change',.35);
});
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
    document.body.classList.add('in-ritual');
    drawThirdArm(999);
  },
  onCleaningEnd: () => {
    document.body.classList.remove('in-ritual');
    resetContact();
    keys.KeyQ = false;
    extinguisher.spraying = false;
    if (extinguisher.drawTimer > 5) extinguisher.drawTimer = 5;
    updateExtinguisherHud();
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
  if (activeScene && !settingsState.open) sceneKey('Escape');
  if (!settingsState.open && isAnyNpcCleaning()) stopArmCleaning(getCleaningWalker());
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

const portrait=new THREE.PerspectiveCamera();
const gaze=new THREE.Vector3();
function renderTalk(npc){
  const width=innerWidth, height=innerHeight;
  portrait.position.copy(camera.position);
  portrait.aspect=width/height;
  const narrow=width<=740;
  const distance=Math.hypot(camera.position.x-npc.pivot.position.x,camera.position.z-npc.pivot.position.z);
  if(distance<1.44 && !npc.sleepingBed){
    const offset=portrait.position.clone().sub(npc.pivot.position);
    offset.y=0;
    const back=offset.normalize().multiplyScalar(1.44-distance);
    if(!findNearestEnvHit(camera.position,back.add(camera.position)))portrait.position.copy(back);
  }
  portrait.far=camera.far;
  if(npc.rig?.head)npc.rig.head.getWorldPosition(gaze);
  else gaze.copy(npc.pivot.position).y+=1.7;
  gaze.y-=npc.sleepingBed?0:.27;
  const range=Math.max(.3,portrait.position.distanceTo(gaze)-.17);
  portrait.fov=THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2*Math.atan((narrow?1.54:1.12)/range)),26,89);
  portrait.lookAt(gaze);
  portrait.setViewOffset(width,height,narrow?0:Math.min(224,width*.245),narrow?height*.225:0,width,height);
  const visible=playerArms.visible;
  const hasBody=playerBody.visible;
  playerBody.visible=playerArms.visible=false;
  renderer.render(scene,portrait);
  playerArms.visible=visible;
  playerBody.visible=hasBody;
}
const menuCamera = new THREE.PerspectiveCamera(49,camera.aspect,.1,240);
const menu = document.getElementById('entry');
document.getElementById('play').onclick = resumeLock;
function settingsTab(name){
  openSettings();
  document.querySelector('[data-tab="'+name+'"]').click();
}
document.getElementById('options').onclick = () => settingsTab('graphics');
document.getElementById('guide').onclick = () => settingsTab('keys');
for(const btn of document.querySelectorAll('[data-sky]'))btn.onclick=()=>setTimePreset(btn.dataset.sky,true);

window.addEventListener('mousedown', (e) => {
  if(e.target.closest('#entry')) return;
  if (dialogueState.open || settingsState.open) return;
  if (e.button !== 0) return;
  if (activeScene) {
    if (!controls.isLocked) resumeLock();
    return;
  }
  if (e.target && e.target.closest && e.target.closest('.modal-panel, .hud-panel, button, input, select')) return;
  if (!controls.isLocked) return resumeLock();
  if (e.button === 0) triggerPetFromLook();
});

document.addEventListener('keydown', (e) => {
  if(e.code==='F5'&&!e.ctrlKey&&!e.metaKey){
    e.preventDefault();
    if(!e.repeat&&!settingsState.open&&!dialogueState.open&&(controls.isLocked||activeScene))toggleView();
    return;
  }
  if(settingsState.open){
    if(!e.repeat && (e.code==='Escape'||e.code==='KeyO'))closeSettings(e.code==='KeyO');
    return;
  }
  if(e.code==='KeyO' && !e.repeat && !dialogueState.open){
    openSettings();
    return;
  }
  if(e.code==='KeyQ'&&!e.repeat&&(activeScene||isAnyNpcCleaning()))prepareReleaseSound();
  if (activeScene) {
    e.preventDefault();
    if (!e.repeat) sceneKey(e.code);
    return;
  }
  if (!menu.hidden && e.target.tagName !== 'BUTTON') {
    if (e.code === 'Enter') return resumeLock();
    if (e.code === 'Slash') return settingsTab('keys');
  }
  if (e.code === 'Escape') {

    const cw = getCleaningWalker();
    if (cw) {
      stopArmCleaning(cw);
      return;
    }
    if (dialogueState.open) closeDialogue(false);

    return;
  }
  if (dialogueState.open || settingsState.open) return;

  if (!controls.isLocked || e.altKey || e.metaKey) return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if(e.code==='KeyV' && !e.repeat){
    const m=getCleaningWalker()?.ritualMotion;
    if(m){m.wide=!m.wide;sceneSound('mouth','camera',getCleaningWalker());return}
  }
  if (e.code === 'Space' && !e.repeat) {
    const cw = getCleaningWalker();
    if (cw && cw.cleaningPhase === 'thrusting') {
      ritualThrust(cw);
      return;
    }
  }

  if (isAnyNpcCleaning() && e.code !== 'KeyQ') return;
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
    const look = getLookTarget(INTERACT_DIST);
    const w = look?.type === 'walker' ? look.entity : getNearestNpc(5.5);
    if (w) {
      if (w.sleepingBed) wakeNpcFromBed(w);
      w.following = !w.following;
      sound(w.following?'npc/follow':'npc/stay',.72,w);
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
let lastIdleFrame = 0;

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - prevTime) / 1000, 0.05);
  prevTime = now;

  if(settingsState.open && settingsState.scene){
    if(activeScene)updateBedScene(activeScene,0);
    else alignRitual(getCleaningWalker(),0);
    connectSleeves(leftArm,rightArm);
    renderGame(orbitSubject(),dt);
    return;
  }
  if (settingsState.open || (!controls.isLocked && !dialogueState.open && !activeScene)) {
    if (now - lastIdleFrame < 100) return;
    lastIdleFrame = now;
    animateValley(now,settings.timePreset);
    updatePromptAndCrosshair();
    updateNameplates();
    if (!menu.hidden || settingsState.open && settingsState.fromMenu) {
      menuCamera.aspect = camera.aspect;
      menuCamera.updateProjectionMatrix();
      menuCamera.position.set(-2.4 + .52*Math.sin(now*.00018), 3.18, 30.5);
      menuCamera.lookAt(3,3.95,11);
      const arms = playerArms.visible;
      const hasBody=playerBody.visible;
      playerBody.visible=playerArms.visible = false;
      renderer.render(scene, menuCamera);
      playerArms.visible = arms;
      playerBody.visible=hasBody;
    } else renderer.render(scene, camera);
    return;
  }
  if (!activeScene) {
    updatePlayer(dt, dialogueState.open);
  }
  updateWalkersAI(dt);
  applySoftSeparation();
  updateScene(dt);
  if(!activeScene)alignRitual(getCleaningWalker(),dt);
  if(isAnyNpcCleaning() && extinguisher.spraying)spawnExtinguisherSteam(dt);
  connectSleeves(leftArm,rightArm);
  updateAnimals(dt, now);
  animateValley(now,settings.timePreset);
  updateParticles(dt);
  updateSurfaceTraces(dt);
  camera.updateMatrixWorld();
  updatePromptAndCrosshair();

  if (settings.debugRigInfo) {
    debugRefreshTimer -= dt;
    if (debugRefreshTimer <= 0) {
      updateRigDebugHud();
      debugRefreshTimer = 0.25;
    }
  }

  if(dialogueState.open) renderTalk(dialogueState.activeNpc);
  else updateNameplates(renderGame(orbitSubject(),dt));
}

animate();