import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// ==================== НАСТРОЙКИ И КОНСТАНТЫ ====================
export const DEFAULT_SETTINGS = {
  npcAnimations: true,
  animWalkLegs: true,
  animArms: true,
  animTorsoBreath: true,
  animHeadLook: true,
  animReactions: true,
  animAnimals: true,
  viewBobbing: true,
  animSpeed: 1.0,
  animIntensity: 1.0,
  mutationThirdArm: true,
  extinguisherRange: 12,
  foamTracesEnabled: true,
  fov: 72,
  mouseSensitivity: 1.0,
  shadowQuality: 'high',
  renderDistance: 'far',
  timePreset: 'day',
  soundEnabled: true,
  masterVolume: 0.75,
  showNameplates: true,
  debugRigInfo: false,
  flipModelFacing: false
};

export const TIME_PRESETS = {
  day:   { name: 'День',  sky: 0x88c8ff, sunColor: 0xfff5dc, sunInt: 1.35, hemiSky: 0xdff2ff, hemiInt: 0.85, sunPos: [35, 58, 25], lampInt: 0.4, bulb: 0xfff1bf },
  dusk:  { name: 'Закат', sky: 0xe68c64, sunColor: 0xffa463, sunInt: 1.05, hemiSky: 0xffc6a3, hemiInt: 0.68, sunPos: [-45, 22, -30], lampInt: 1.25, bulb: 0xffdc80 },
  night: { name: 'Ночь',  sky: 0x0b1426, sunColor: 0x8fb4ff, sunInt: 0.36, hemiSky: 0x263961, hemiInt: 0.42, sunPos: [-25, 45, 20], lampInt: 2.1, bulb: 0xffe48a }
};

export const settings = { ...DEFAULT_SETTINGS };
try {
  const saved = localStorage.getItem('mc_village_settings_v2');
  if (saved) {
    const parsed = JSON.parse(saved);
    if (parsed && typeof parsed === 'object') {
      for (const k of Object.keys(DEFAULT_SETTINGS)) {
        if (k in parsed && typeof parsed[k] === typeof DEFAULT_SETTINGS[k]) {
          settings[k] = parsed[k];
        }
      }
    }
  }
} catch (_) {}

if (!TIME_PRESETS[settings.timePreset]) settings.timePreset = DEFAULT_SETTINGS.timePreset;
if (!['high', 'medium', 'off'].includes(settings.shadowQuality)) settings.shadowQuality = DEFAULT_SETTINGS.shadowQuality;
if (!['far', 'medium', 'near'].includes(settings.renderDistance)) settings.renderDistance = DEFAULT_SETTINGS.renderDistance;

export function saveSettings() {
  try {
    localStorage.setItem('mc_village_settings_v2', JSON.stringify(settings));
  } catch (_) {}
}

export function resetSettingsToDefault() {
  Object.assign(settings, DEFAULT_SETTINGS);
  saveSettings();
}

export const WORLD_HALF = 85;
export const WALK_BOUND = 58;
export const INTERACT_DIST = 4.4;
export const BOND_STEP = 50;
export const BOND_POINTS_TALK = 5;
export const TALK_COOLDOWN_SEC = 2.0;
export const BOND_POINTS_PET = 0.25;
export const BOND_POINTS_COOL = 20;

export const NPC_CONFIGS = [
  {
    id: 'jenny',
    name: 'Дженни',
    file: 'jenny.glb',
    start: [-4, 0, 5],
    rotY: 0,
    modelRotY: Math.PI,
    headRotY: 0,
    targetHeight: 2.32,
    lines: [
      'Привет! Я Дженни. Теперь мои части тела двигаются плавно, даже без скелетного рига!',
      'Если погладить меня или поговорить, у тебя заряжается третья рука-огнетушитель!',
      'Когда захочешь отдохнуть — можешь уложить меня на любую кровать клавишей B.'
    ]
  },
  {
    id: 'chel',
    name: 'Лилит',
    file: 'chel.glb',
    start: [4, 0, 5],
    rotY: 0,
    targetHeight: 2.32,
    lines: [
      'Эй! Я Лилит. Осмотри деревню — я могу ходить с тобой, если нажмёшь F.',
      'Анимации головы, рук, колен и дыхания можно детально настроить в меню по клавише O!',
      'Осторожнее с огнетушителем на Q — пена оставляет следы на всех поверхностях!'
    ]
  }
];

// ==================== СЦЕНА, КАМЕРА, РЕНДЕРЕР, СВЕТ ====================
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x88c8ff);
scene.fog = new THREE.Fog(0x88c8ff, 48, 145);

export const camera = new THREE.PerspectiveCamera(
  settings.fov,
  window.innerWidth / window.innerHeight,
  0.1,
  240
);
camera.position.set(0, 1.8, 16);

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = settings.shadowQuality !== 'off';
renderer.shadowMap.type = settings.shadowQuality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);

export const controls = new PointerLockControls(camera, document.body);
controls.pointerSpeed = settings.mouseSensitivity;

export function safeLockPointer() {
  try {
    const res = controls.lock();
    if (res && typeof res.catch === 'function') res.catch(() => {});
  } catch (_) {}
}

export const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x5c7742, 0.85);
scene.add(hemiLight);

export const dirLight = new THREE.DirectionalLight(0xfff5dc, 1.35);
dirLight.position.set(35, 58, 25);
dirLight.castShadow = settings.shadowQuality !== 'off';
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 160;
dirLight.shadow.camera.left = -65;
dirLight.shadow.camera.right = 65;
dirLight.shadow.camera.top = 65;
dirLight.shadow.camera.bottom = -65;
dirLight.shadow.bias = -0.0005;
dirLight.shadow.normalBias = 0.025;
scene.add(dirLight);

// ==================== УВЕДОМЛЕНИЯ ====================
export function showToast(msg) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  while (container.children.length >= 4) {
    container.firstElementChild.remove();
  }

  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);

  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 260);
  }, 2400);
}

// ==================== АУДИО (Web Audio API) ====================
let audioCtx = null;
let masterGainNode = null;

export function getAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
      masterGainNode = audioCtx.createGain();
      masterGainNode.gain.value = settings.soundEnabled ? settings.masterVolume : 0;
      masterGainNode.connect(audioCtx.destination);
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  if (masterGainNode) {
    masterGainNode.gain.setTargetAtTime(
      settings.soundEnabled ? settings.masterVolume : 0,
      audioCtx.currentTime,
      0.02
    );
  }
  return audioCtx;
}

export function updateMasterVolume() {
  if (audioCtx && masterGainNode) {
    masterGainNode.gain.setTargetAtTime(
      settings.soundEnabled ? settings.masterVolume : 0,
      audioCtx.currentTime,
      0.02
    );
  }
}

export function playTone(freq, duration = 0.12, type = 'sine', gain = 0.08, slideTo = null) {
  if (!settings.soundEnabled || settings.masterVolume <= 0.005) return;
  const ctx = getAudioCtx();
  if (!ctx || !masterGainNode) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(g);
  g.connect(masterGainNode);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playPetSound() { playTone(520, 0.12, 'triangle', 0.09, 760); }
export function playTalkSound() { playTone(380, 0.08, 'sine', 0.06, 440); }
export function playLevelUpSound() {
  playTone(523, 0.12, 'triangle', 0.1);
  setTimeout(() => playTone(659, 0.12, 'triangle', 0.1), 90);
  setTimeout(() => playTone(784, 0.22, 'triangle', 0.11), 180);
}

export function playSpraySound() {
  if (!settings.soundEnabled || settings.masterVolume <= 0.005) return;
  const ctx = getAudioCtx();
  if (!ctx || !masterGainNode) return;
  const bufferSize = Math.floor(ctx.sampleRate * 0.09);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.45;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.065, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
  src.connect(filter);
  filter.connect(g);
  g.connect(masterGainNode);
  src.start();
}

export function playAnimalSound(kind) {
  if (kind === 'sheep') playTone(320, 0.22, 'sawtooth', 0.04, 270);
  else playTone(165, 0.14, 'square', 0.035, 115);
}