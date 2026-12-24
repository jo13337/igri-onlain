import * as THREE from 'three';
import {
  NPC_CONFIGS, INTERACT_DIST, BOND_POINTS_TALK, TALK_COOLDOWN_SEC, BOND_POINTS_PET,
  settings, saveSettings, resetSettingsToDefault,
  camera, controls, safeLockPointer, showToast, getAudioCtx, updateMasterVolume, playTalkSound
} from './engine.js';
import {
  beds, distSqSegmentToSegment, getNearestFreeBed,
  applyRenderDistance, applyShadowQuality, setTimePreset
} from './world.js';
import {
  walkers, animals, loadedCount, applyModelFacing,
  addBondPoints, petWalker, petAnimal, putNpcOnBed, wakeNpcFromBed, flipNpcSleepPose, triggerNpcAnimation,
  startArmCleaning, getCleaningWalker, isAnyNpcCleaning
} from './entities.js';
import {
  extinguisher, addExtinguisherCharge, drawThirdArm, updateExtinguisherHud, playerState
} from './player.js';

export const dialogueState = { open: false, activeNpc: null };
export const settingsState = { open: false };

export function findNearestEntityHit(p0, p1, maxT = 1.0) {
  let best = null;
  const segEnd = p0.clone().lerp(p1, maxT);

  for (const w of walkers) {
    let eA, eB, hitRadius;
    if (w.sleepingBed) {
      const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), w.sleepingBed.rotY);
      const mid = w.sleepingBed.sleepPos;
      eA = mid.clone().addScaledVector(fwd, -0.75);
      eB = mid.clone().addScaledVector(fwd, 0.75);
      hitRadius = 0.56;
    } else {
      eA = new THREE.Vector3(w.pivot.position.x, 0.15, w.pivot.position.z);
      eB = new THREE.Vector3(w.pivot.position.x, w.height * 0.92, w.pivot.position.z);
      hitRadius = 0.62;
    }
    const res = distSqSegmentToSegment(p0, segEnd, eA, eB);
    if (res.distSq <= hitRadius * hitRadius) {
      const realT = res.t * maxT;
      if (!best || realT < best.t) {
        best = { type: 'walker', entity: w, t: realT, point: res.point };
      }
    }
  }

  for (const a of animals) {
    const yOff = a.type === 'sheep' ? 0.6 : 0.45;
    const eA = new THREE.Vector3(a.group.position.x, 0.15, a.group.position.z);
    const eB = new THREE.Vector3(a.group.position.x, yOff + 0.35, a.group.position.z);
    const hitRadius = 0.62;
    const res = distSqSegmentToSegment(p0, segEnd, eA, eB);
    if (res.distSq <= hitRadius * hitRadius) {
      const realT = res.t * maxT;
      if (!best || realT < best.t) {
        best = { type: 'animal', entity: a, t: realT, point: res.point };
      }
    }
  }

  return best;
}

export function getLookTarget(maxDist = INTERACT_DIST) {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  let best = null;
  let bestScore = -1;

  for (const w of walkers) {
    const pts = w.sleepingBed
      ? [w.sleepingBed.sleepPos.clone()]
      : [
          w.pivot.position.clone().add(new THREE.Vector3(0, 1.05, 0)),
          w.pivot.position.clone().add(new THREE.Vector3(0, 1.75, 0))
        ];
    for (const targetPt of pts) {
      const to = targetPt.sub(camera.position);
      const dist = to.length();
      if (dist > maxDist + 1.0) continue;
      const dot = to.normalize().dot(dir);
      if (dot > 0.6) {
        const score = dot - dist * 0.04;
        if (score > bestScore) {
          bestScore = score;
          best = { type: 'walker', entity: w, dist };
        }
      }
    }
  }

  for (const a of animals) {
    const targetPt = a.group.position.clone().add(new THREE.Vector3(0, 0.65, 0));
    const to = targetPt.sub(camera.position);
    const dist = to.length();
    if (dist > maxDist + 1.0) continue;
    const dot = to.normalize().dot(dir);
    if (dot > 0.66) {
      const score = dot - dist * 0.04;
      if (score > bestScore) {
        bestScore = score;
        best = { type: 'animal', entity: a, dist };
      }
    }
  }

  for (const b of beds) {
    const to = b.center.clone().add(new THREE.Vector3(0, 0.45, 0)).sub(camera.position);
    const dist = to.length();
    if (dist > maxDist) continue;
    const dot = to.normalize().dot(dir);
    if (dot > 0.65) {
      const score = dot - dist * 0.05;
      if (score > bestScore) {
        bestScore = score;
        best = { type: 'bed', entity: b, dist };
      }
    }
  }

  return best;
}

export function getNearestNpc(maxDist = 4.6) {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  let best = null;
  let bestScore = -99;
  for (const w of walkers) {
    const to = w.pivot.position.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(camera.position);
    const d = to.length();
    if (d < maxDist) {
      const dot = to.normalize().dot(dir);
      const score = dot * 1.5 - d * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = w;
      }
    }
  }
  return best;
}

export function triggerPetFromLook() {
  if (dialogueState.open || settingsState.open || playerState.isSleeping || isAnyNpcCleaning()) return;
  extinguisher.petTimer = 0.25;
  const hit = getLookTarget(INTERACT_DIST + 1.0);
  if (!hit) return;
  if (hit.type === 'walker') {
    drawThirdArm(5.0);
    petWalker(hit.entity, BOND_POINTS_PET, 1.25);
  } else if (hit.type === 'animal') {
    drawThirdArm(5.0);
    petAnimal(hit.entity);
    addExtinguisherCharge(0.8);
  }
}

function renderDialogueContent() {
  const npc = dialogueState.activeNpc;
  if (!npc) return;

  document.getElementById('dialogue-npc-name').textContent = npc.name;
  const avatarEl = document.getElementById('dialogue-npc-avatar');
  if (avatarEl) avatarEl.textContent = (npc.name || 'N').charAt(0).toUpperCase();
  document.getElementById('dialogue-bond-info').textContent =
    `Дружба: Ур. ${npc.bondLevel} (${Math.floor(npc.bondPoints)} очк.)`;
  document.getElementById('dialogue-text').textContent = npc.lines[npc.lineIdx % npc.lines.length];

  const optsEl = document.getElementById('dialogue-options');
  optsEl.innerHTML = '';

  const makeBtn = (label, onClick, extraClass = '') => {
    const btn = document.createElement('button');
    btn.type = 'button';
    if (extraClass) btn.className = extraClass;
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    optsEl.appendChild(btn);
  };

  makeBtn('Поговорить ещё', () => {
    npc.lineIdx = (npc.lineIdx + 1) % npc.lines.length;
    npc.talkNodTimer = 1.0;
    playTalkSound();
    if (npc.talkCooldown <= 0) {
      addBondPoints(npc, BOND_POINTS_TALK, `+${BOND_POINTS_TALK} дружбы за разговор`);
      addExtinguisherCharge(4);
      npc.talkCooldown = TALK_COOLDOWN_SEC;
    }
    renderDialogueContent();
  });

  makeBtn('Погладить', () => {
    petWalker(npc, 1, 3.5);
    renderDialogueContent();
  });

  if (settings.mutationThirdArm && !npc.cleaningArm) {
    makeBtn('🔥 Ритуал Fire & Ice Dance', () => {
      if (!settings.mutationThirdArm) {
        showToast('Третья рука-мутация отключена');
        return;
      }
      closeDialogue(true);
      startArmCleaning(npc);
    });
  }

  makeBtn(npc.following ? 'Отпустить (гулять свободно)' : 'Следовать за мной', () => {
    if (npc.sleepingBed) wakeNpcFromBed(npc);
    npc.following = !npc.following;
    showToast(npc.following ? `${npc.name} следует за вами` : `${npc.name} гуляет свободно`);
    updateStatusHud();
    renderDialogueContent();
  });

  makeBtn(npc.sleepingBed ? 'Разбудить' : 'Уложить на ближайшую кровать', () => {
    if (npc.sleepingBed) {
      wakeNpcFromBed(npc);
    } else {
      const b = getNearestFreeBed(npc.pivot.position, 28);
      if (b) putNpcOnBed(npc, b);
      else showToast('Свободных кроватей рядом нет');
    }
    renderDialogueContent();
  });

  if (npc.sleepingBed) {
    const flipLabel = npc.sleepPose === 'back'
      ? 'Перевернуть (спиной вверх)'
      : 'Перевернуть (лицом вверх)';
    makeBtn(flipLabel, () => {
      flipNpcSleepPose(npc);
      renderDialogueContent();
    }, 'btn-flip');
  }

  makeBtn('Помахать (анимация)', () => {
    triggerNpcAnimation(npc, 'wave', 2.4);
  });

  makeBtn('Потянуться (анимация)', () => {
    triggerNpcAnimation(npc, 'stretch', 3.0);
  });

  makeBtn('Смутиться (анимация)', () => {
    triggerNpcAnimation(npc, 'shy', 2.8);
  });
}

export function openDialogue(w) {
  if (dialogueState.activeNpc && dialogueState.activeNpc !== w) {
    dialogueState.activeNpc.isTalking = false;
  }
  dialogueState.activeNpc = w;
  dialogueState.open = true;
  w.isTalking = true;
  w.moveSpeed = 0;
  if (controls.isLocked) controls.unlock();
  renderDialogueContent();
  document.getElementById('dialogue-box').classList.remove('hidden');
  updateLockHint();
}

export function closeDialogue(resumeLock = false) {
  if (dialogueState.activeNpc) {
    dialogueState.activeNpc.isTalking = false;
  }
  dialogueState.open = false;
  dialogueState.activeNpc = null;
  document.getElementById('dialogue-box').classList.add('hidden');
  if (resumeLock) safeLockPointer();
  updateLockHint();
}

export function initDialogueUI() {
  document.getElementById('btn-dialogue-close').addEventListener('click', () => closeDialogue(true));
}

export function updateStatusHud() {
  const el = document.getElementById('status-content');
  if (!el) return;
  const pills = walkers.map((w) => {
    let st;
    if (w.cleaningArm) {
      if (w.cleaningPhase === 'approaching') st = 'подходит...';
      else if (w.cleaningPhase === 'kneeling') st = 'на коленях...';
      else if (w.cleaningPhase === 'thrusting') st = `ритуал: ${w.cleaningCharge}/500`;
      else if (w.cleaningPhase === 'releasing') st = 'выпускает...';
      else if (w.cleaningPhase === 'pulling') st = 'вытаскивает...';
      else if (w.cleaningPhase === 'cooldown') st = `задержка ${Math.ceil(w.cleaningCooldownTimer)}с`;
      else st = 'ритуал';
    } else if (w.sleepingBed) {
      st = w.sleepPose === 'front' ? 'спит на животе' : 'спит на спине';
    } else {
      st = w.following ? 'рядом' : 'гуляет';
    }
    return `<span class="bond-pill">${w.name}: Ур.${w.bondLevel} (${st})</span>`;
  }).join('');
  const animTag = settings.npcAnimations ? 'Анимации: ВКЛ' : 'Анимации: ВЫКЛ';
  el.innerHTML = `Модели: ${loadedCount}/${NPC_CONFIGS.length} · ${animTag}<br/>${pills}`;
}

export function updateRigDebugHud() {
  const hud = document.getElementById('rig-debug-hud');
  const content = document.getElementById('rig-debug-content');
  if (!hud || !content) return;

  if (!settings.debugRigInfo) {
    hud.classList.add('hidden');
    return;
  }
  hud.classList.remove('hidden');
  content.textContent = walkers.map((w) => {
    if (!w.rig) return `${w.name} (${w.file}): загрузка...`;
    const st = w.rig.stats;
    const bound = Object.entries(st.slotCounts).map(([k, v]) => `${k}:${v}`).join(', ');
    return `${w.name} (${w.file}) — мешей: ${st.totalMeshes} (узлы: ${st.namedCount}, геом.: ${st.spatialCount})\nЧасти: ${bound}\nСостояние: ${w.animState}`;
  }).join('\n\n');
}

export function updateLockHint() {}

export function updatePromptAndCrosshair() {
  const ch = document.getElementById('crosshair');
  const pr = document.getElementById('interact-prompt');
  if (!ch || !pr) return;

  if (!controls.isLocked || dialogueState.open || settingsState.open) {
    ch.classList.remove('active');
    pr.classList.add('hidden');
    return;
  }

  if (playerState.isSleeping) {
    ch.classList.remove('active');
    pr.textContent = '[R] Проснуться';
    pr.classList.remove('hidden');
    return;
  }

  // Приоритет — ритуал Fire & Ice (по фазам)
  const cleaningW = getCleaningWalker();
  if (cleaningW) {
    ch.classList.remove('active');
    let text = '';
    const phase = cleaningW.cleaningPhase;
    if (phase === 'approaching') {
      text = `${cleaningW.name} подходит...`;
    } else if (phase === 'kneeling') {
      text = `${cleaningW.name} встаёт на колени...`;
    } else if (phase === 'thrusting') {
      const charge = Math.round(cleaningW.cleaningCharge);
      const remaining = 50 - cleaningW.cleaningThrustCount;
      text = `Заряд: ${charge}/500 · [Space] Толчок (+10) · Осталось толчков: ${remaining}`;
    } else if (phase === 'releasing') {
      text = `Удерживай [Q] чтобы выпустить весь огнетушитель!`;
    } else if (phase === 'pulling') {
      text = `${cleaningW.name} вытаскивает руку...`;
    } else if (phase === 'cooldown') {
      text = `Задержка перед завершением: ${Math.ceil(cleaningW.cleaningCooldownTimer)}с`;
    }
    pr.textContent = text;
    pr.classList.remove('hidden');
    return;
  }

  const hit = getLookTarget(INTERACT_DIST);
  if (hit) {
    ch.classList.add('active');
    if (hit.type === 'walker') {
      const w = hit.entity;
      pr.textContent = w.sleepingBed
        ? `${w.name} — [ЛКМ] Погладить · [E] Диалог · [V] Перевернуть · [B] Поднять`
        : `${w.name} — [ЛКМ] Погладить · [E] Диалог · [F] Следовать · [B] Кровать`;
    } else if (hit.type === 'animal') {
      pr.textContent = `${hit.entity.name} — [ЛКМ] Погладить`;
    } else if (hit.type === 'bed') {
      pr.textContent = hit.entity.occupant ? 'Кровать занята' : '[R] Лечь спать';
    }
    pr.classList.remove('hidden');
  } else {
    ch.classList.remove('active');
    pr.classList.add('hidden');
  }
}

const _projVec = new THREE.Vector3();
export function updateNameplates() {
  const show = settings.showNameplates && !playerState.isSleeping;
  const wW = window.innerWidth, wH = window.innerHeight;
  for (const w of walkers) {
    const el = w.nameplateEl;
    if (!show || !w.rig) {
      el.style.display = 'none';
      continue;
    }
    const headWorld = w.sleepingBed
      ? w.sleepingBed.sleepPos.clone().add(new THREE.Vector3(0, 0.75, 0))
      : w.pivot.position.clone().add(new THREE.Vector3(0, w.height + 0.25, 0));
    const dist = headWorld.distanceTo(camera.position);
    if (dist > 24) {
      el.style.display = 'none';
      continue;
    }
    _projVec.copy(headWorld).project(camera);
    if (_projVec.z > 1 || _projVec.z < -1) {
      el.style.display = 'none';
      continue;
    }
    const sx = (_projVec.x * 0.5 + 0.5) * wW;
    const sy = (-_projVec.y * 0.5 + 0.5) * wH;
    el.style.left = `${sx.toFixed(1)}px`;
    el.style.top = `${sy.toFixed(1)}px`;
    el.style.display = 'block';
  }
}

function syncSettingsUI() {
  document.getElementById('setting-npcAnimations').checked = settings.npcAnimations;
  document.getElementById('setting-animWalkLegs').checked = settings.animWalkLegs;
  document.getElementById('setting-animArms').checked = settings.animArms;
  document.getElementById('setting-animTorsoBreath').checked = settings.animTorsoBreath;
  document.getElementById('setting-animHeadLook').checked = settings.animHeadLook;
  document.getElementById('setting-animReactions').checked = settings.animReactions;
  document.getElementById('setting-animExpressions').checked = settings.animExpressions;
  document.getElementById('setting-animSecondary').checked = settings.animSecondary;
  document.getElementById('setting-animAnimals').checked = settings.animAnimals;
  document.getElementById('setting-viewBobbing').checked = settings.viewBobbing;

  document.getElementById('setting-animSpeed').value = settings.animSpeed;
  document.getElementById('val-animSpeed').textContent = `${settings.animSpeed.toFixed(2)}×`;
  document.getElementById('setting-animIntensity').value = settings.animIntensity;
  document.getElementById('val-animIntensity').textContent = `${settings.animIntensity.toFixed(2)}×`;

  document.getElementById('setting-mutationThirdArm').checked = settings.mutationThirdArm;
  document.getElementById('setting-extinguisherRange').value = settings.extinguisherRange;
  document.getElementById('val-extinguisherRange').textContent = `${settings.extinguisherRange.toFixed(1)}`;
  document.getElementById('setting-foamTracesEnabled').checked = settings.foamTracesEnabled;

  document.getElementById('setting-fov').value = settings.fov;
  document.getElementById('val-fov').textContent = `${settings.fov}`;
  document.getElementById('setting-mouseSensitivity').value = settings.mouseSensitivity;
  document.getElementById('val-mouseSensitivity').textContent = `${settings.mouseSensitivity.toFixed(2)}×`;
  document.getElementById('setting-shadowQuality').value = settings.shadowQuality;
  document.getElementById('setting-renderDistance').value = settings.renderDistance;
  document.getElementById('setting-timePreset').value = settings.timePreset;

  document.getElementById('setting-soundEnabled').checked = settings.soundEnabled;
  document.getElementById('setting-masterVolume').value = settings.masterVolume;
  document.getElementById('val-masterVolume').textContent = `${Math.round(settings.masterVolume * 100)}%`;

  document.getElementById('setting-showNameplates').checked = settings.showNameplates;
  document.getElementById('setting-debugRigInfo').checked = settings.debugRigInfo;
  document.getElementById('setting-flipModelFacing').checked = settings.flipModelFacing;
}

export function openSettings() {
  settingsState.open = true;
  if (controls.isLocked) controls.unlock();
  syncSettingsUI();
  document.getElementById('settings-panel').classList.remove('hidden');
  updateLockHint();
}

export function closeSettings(resumeLock = false) {
  settingsState.open = false;
  document.getElementById('settings-panel').classList.add('hidden');
  if (resumeLock) {
    getAudioCtx();
    safeLockPointer();
  }
  updateLockHint();
}

export function initSettingsUI() {
  document.getElementById('btn-settings-close').addEventListener('click', () => closeSettings(false));
  document.getElementById('btn-settings-done').addEventListener('click', () => closeSettings(true));

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      const pane = document.querySelector(`.tab-pane[data-pane="${btn.dataset.tab}"]`);
      if (pane) pane.classList.add('active');
    });
  });

  const bindCheck = (id, key, onChange) => {
    document.getElementById(id).addEventListener('change', (e) => {
      settings[key] = e.target.checked;
      saveSettings();
      if (onChange) onChange();
    });
  };

  bindCheck('setting-npcAnimations', 'npcAnimations', () => { updateRigDebugHud(); updateStatusHud(); });
  bindCheck('setting-animWalkLegs', 'animWalkLegs');
  bindCheck('setting-animArms', 'animArms');
  bindCheck('setting-animTorsoBreath', 'animTorsoBreath');
  bindCheck('setting-animHeadLook', 'animHeadLook');
  bindCheck('setting-animReactions', 'animReactions');
  bindCheck('setting-animExpressions', 'animExpressions');
  bindCheck('setting-animSecondary', 'animSecondary');
  bindCheck('setting-animAnimals', 'animAnimals');
  bindCheck('setting-viewBobbing', 'viewBobbing');
  bindCheck('setting-mutationThirdArm', 'mutationThirdArm', updateExtinguisherHud);
  bindCheck('setting-foamTracesEnabled', 'foamTracesEnabled');
  bindCheck('setting-soundEnabled', 'soundEnabled', updateMasterVolume);
  bindCheck('setting-showNameplates', 'showNameplates');
  bindCheck('setting-debugRigInfo', 'debugRigInfo', updateRigDebugHud);
  bindCheck('setting-flipModelFacing', 'flipModelFacing', applyModelFacing);

  document.getElementById('setting-animSpeed').addEventListener('input', (e) => {
    settings.animSpeed = parseFloat(e.target.value);
    document.getElementById('val-animSpeed').textContent = `${settings.animSpeed.toFixed(2)}×`;
    saveSettings();
  });

  document.getElementById('setting-animIntensity').addEventListener('input', (e) => {
    settings.animIntensity = parseFloat(e.target.value);
    document.getElementById('val-animIntensity').textContent = `${settings.animIntensity.toFixed(2)}×`;
    saveSettings();
  });

  document.getElementById('setting-extinguisherRange').addEventListener('input', (e) => {
    settings.extinguisherRange = parseFloat(e.target.value);
    document.getElementById('val-extinguisherRange').textContent = `${settings.extinguisherRange.toFixed(1)}`;
    saveSettings();
  });

  document.getElementById('setting-fov').addEventListener('input', (e) => {
    settings.fov = parseInt(e.target.value, 10);
    document.getElementById('val-fov').textContent = `${settings.fov}`;
    camera.fov = settings.fov;
    camera.updateProjectionMatrix();
    saveSettings();
  });

  document.getElementById('setting-mouseSensitivity').addEventListener('input', (e) => {
    settings.mouseSensitivity = parseFloat(e.target.value);
    document.getElementById('val-mouseSensitivity').textContent = `${settings.mouseSensitivity.toFixed(2)}×`;
    controls.pointerSpeed = settings.mouseSensitivity;
    saveSettings();
  });

  document.getElementById('setting-shadowQuality').addEventListener('change', (e) => {
    settings.shadowQuality = e.target.value;
    applyShadowQuality();
    saveSettings();
  });

  document.getElementById('setting-renderDistance').addEventListener('change', (e) => {
    settings.renderDistance = e.target.value;
    applyRenderDistance();
    saveSettings();
  });

  document.getElementById('setting-timePreset').addEventListener('change', (e) => {
    setTimePreset(e.target.value);
  });

  document.getElementById('setting-masterVolume').addEventListener('input', (e) => {
    settings.masterVolume = parseFloat(e.target.value);
    document.getElementById('val-masterVolume').textContent = `${Math.round(settings.masterVolume * 100)}%`;
    updateMasterVolume();
    saveSettings();
  });

  document.getElementById('btn-reset-settings').addEventListener('click', () => {
    resetSettingsToDefault();
    syncSettingsUI();
    camera.fov = settings.fov;
    camera.updateProjectionMatrix();
    controls.pointerSpeed = settings.mouseSensitivity;
    applyShadowQuality();
    applyRenderDistance();
    setTimePreset(settings.timePreset, true);
    updateMasterVolume();
    updateExtinguisherHud();
    applyModelFacing();
    updateRigDebugHud();
    updateStatusHud();
    showToast('Настройки сброшены по умолчанию');
  });
}