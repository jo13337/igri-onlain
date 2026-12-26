import {sceneSound} from './engine.js';
import {drain} from './release.js';
import {sceneConfig} from './profiles.js';
import {poses} from './poses.js';
import {THRUST_CONFIG} from './motion.js';
import {updateNpcAnimations} from './animations.js';
import {prepareBedScene, updateBedScene, releaseBedScene} from './bedScene.js';
import {getNearestFreeBed, spawnSteamBurst} from './world.js';
import {settings, showToast, controls} from './engine.js';
import {addBondPoints, isAnyNpcCleaning} from './entities.js';
import {keys, extinguisher, middleArm, nozzleEnd} from './player.js';
import {Vector3} from 'three';

const card = document.getElementById('scene-card');
const cue = card.querySelector('.cue');
const bar = card.querySelector('.steps i');
const nozzle = new Vector3();
const gain = 10;
const tempo={supine:.81,rear:.92,seated:.76,side:.68,prone:.74};
export let activeScene = null;

export function startScene(npc, kind) {
  if (activeScene || isAnyNpcCleaning() || !npc.rig?.bedTarget || (npc.sleepingBed&&!npc.bedAwake) ||
      !settings.mutationThirdArm || !Object.hasOwn(poses,kind)) return false;
  const bed = npc.sleepingBed || getNearestFreeBed(npc.pivot.position, 28);
  if (!bed) {
    showToast('Нет свободных кроватей в радиусе 28 м');
    return false;
  }
  activeScene = npc.sceneAction = {
    npc, kind, bed, phase:'charge', time:0, timer:0, remaining:0,
    motion:{}, chargeCount:0, wide:false, zoom:0, charge:0, queued:false, spraying:false, steamTimer:0
  };
  npc.moveSpeed = 0;
  extinguisher.spraying = false;
  for (const k in keys) keys[k] = false;
  prepareBedScene(activeScene);
  sceneSound(kind,'start',npc);
  card.querySelector('strong').textContent = npc.name+' · '+poses[kind].label;
  card.hidden = false;
  document.body.classList.add('in-scene');
  updateCue(activeScene);
  return true;
}

export function updateMouthCue(npc) {
  if(activeScene)return;
  card.hidden=!npc;
  if(!npc)return;
  card.querySelector('strong').textContent=npc.name+' · Сцена со ртом';
  const phase=npc.cleaningPhase;
  const ready=phase==='thrusting'||phase==='releasing';
  if (!ready) {
    cue.textContent=phase==='approaching'?'Подход':phase==='kneeling'?'Подготовка':'Сцена завершена';
    bar.style.transform='scaleX(0)';
    return;
  }
  updateCue({
    phase:phase==='releasing'?'release':'charge',charge:extinguisher.charge,
    queued:npc.cleaningQueued,spraying:extinguisher.spraying
  });
}

function updateCue(a) {
  const value = Math.ceil(a.charge);
  const prompt = a.phase === 'release' ? (a.spraying ? 'Осталось '+(6*a.charge/extinguisher.maxCharge).toFixed(1)+' с' : 'Удерживайте Q') :
    (a.queued ? 'Следующее движение принято' : 'Пробел · +10');
  const text = a.phase === 'return' ? 'Ритуал завершён' :
    prompt + '  —  ' + value + ' / ' + extinguisher.maxCharge;
  if (cue.textContent !== text) cue.textContent = text;
  bar.style.transform = 'scaleX(' + a.charge/extinguisher.maxCharge + ')';
}

function advance(a) {
  a.chargeCount++;
  a.reacted=false;
  a.timer = THRUST_CONFIG.duration;
  a.charge = Math.min(extinguisher.maxCharge, a.charge + gain);
  a.queued = false;
  if (a.charge === extinguisher.maxCharge){a.phase='release';sceneSound(a.kind,'full',a.npc)}
  updateCue(a);
}

export function sceneKey(code) {
  const a = activeScene;
  if (!a) return;
  if (code === 'Escape') return endScene(false);
  if (code === 'KeyV'){a.wide=!a.wide;sceneSound(a.kind,'camera',a.npc)}
  if (code === 'KeyQ' && settings.mutationThirdArm) keys.KeyQ = true;
  if (code !== 'Space' || a.phase !== 'charge') return;
  if (!a.timer) advance(a);
  else if (a.timer <= THRUST_CONFIG.duration * .5) a.queued = true;
}

export function updateScene(dt) {
  const a = activeScene;
  if (!a) return;
  if (!settings.mutationThirdArm) return endScene(false);
  a.time += dt;
  const rate=tempo[a.kind]??1;
  a.timer = Math.max(0,a.timer-dt*rate*sceneConfig(a.kind).speed);
  if(a.chargeCount&&!a.reacted&&a.timer<=THRUST_CONFIG.duration*(1-THRUST_CONFIG.riseFrac)){
    sceneSound(a.kind,'thrust',a.npc);
    sceneSound(a.kind,'reaction',a.npc);a.reacted=true;
  }
  if (a.queued && !a.timer) advance(a);
  a.spraying = a.phase === 'release' && !!keys.KeyQ;
  if(a.phase!=='charge')a.charge=drain(a.motion,a.charge,extinguisher.maxCharge,a.spraying,dt,a.kind,a.npc);
  updateNpcAnimations(a.npc, dt);
  updateBedScene(a,dt);
  if (a.spraying) {
    if (a.motion.burst) {
      middleArm.localToWorld(nozzle.copy(nozzleEnd));
      spawnSteamBurst(nozzle, 1+Math.ceil(a.charge/160));
    }
    if (a.charge < .001) {
      a.charge = 0;
      a.phase = 'return';
      a.remaining = 1;
      a.spraying = false;
    }
  } else if (a.phase === 'return') {
    a.remaining -= dt;
    if (a.remaining <= 0) return endScene(true);
  }
  updateCue(a);
}

function endScene(completed) {
  const a = activeScene;
  activeScene = a.npc.sceneAction = null;
  keys.KeyQ = false;
  sceneSound(a.kind,completed?'finish':'cancel',a.npc);
  releaseBedScene(a);
  card.hidden = true;
  document.body.classList.remove('in-scene');
  if (completed) {
    addBondPoints(a.npc, 80);
    showToast(a.npc.name + ' · +80 дружбы');
  } else showToast('Сцена прервана');
  document.getElementById('entry').hidden = controls.isLocked;
}
