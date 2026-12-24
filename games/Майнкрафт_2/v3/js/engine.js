import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export const DEFAULT_SETTINGS = {
  npcAnimations: true, animWalkLegs: true, animArms: true, animTorsoBreath: true,
  animHeadLook: true, animReactions: true, animExpressions: true, animSecondary: true,
  animAnimals: true, viewBobbing: true, animSpeed: 1.0, animIntensity: 1.0,
  mutationThirdArm: true, extinguisherRange: 12, foamTracesEnabled: true,
  fov: 72, mouseSensitivity: 1.0, shadowQuality: 'high', renderDistance: 'far',
  timePreset: 'day', soundEnabled: true, masterVolume: 0.75,
  showNameplates: true, debugRigInfo: false, flipModelFacing: false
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
        if (k in parsed && typeof parsed[k] === typeof DEFAULT_SETTINGS[k]) settings[k] = parsed[k];
      }
    }
  }
} catch (_) {}

if (!TIME_PRESETS[settings.timePreset]) settings.timePreset = DEFAULT_SETTINGS.timePreset;
if (!['high', 'medium', 'off'].includes(settings.shadowQuality)) settings.shadowQuality = DEFAULT_SETTINGS.shadowQuality;
if (!['far', 'medium', 'near'].includes(settings.renderDistance)) settings.renderDistance = DEFAULT_SETTINGS.renderDistance;

export function saveSettings() {
  try { localStorage.setItem('mc_village_settings_v2', JSON.stringify(settings)); } catch (_) {}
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
    id: 'jenny', name: 'Дженни', file: 'jenny.glb',
    start: [-4, 0, 5], rotY: 0, modelRotY: Math.PI, headRotY: 0, targetHeight: 2.32,
    lines: [
      'Привет! Я Дженни. Теперь мои части тела двигаются плавно, даже без скелетного рига!',
      'Если погладить меня или поговорить, у тебя заряжается третья рука-огнетушитель!',
      'Когда захочешь отдохнуть — можешь уложить меня на любую кровать клавишей B.'
    ]
  },
  {
    id: 'chel', name: 'Лилит', file: 'chel.glb',
    start: [4, 0, 5], rotY: 0, targetHeight: 2.32,
    lines: [
      'Эй! Я Лилит. Осмотри деревню — я могу ходить с тобой, если нажмёшь F.',
      'Анимации головы, рук, колен и дыхания можно детально настроить в меню по клавише O!',
      'Осторожнее с огнетушителем на Q — пена оставляет следы на всех поверхностях!'
    ]
  }
];

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x88c8ff);
scene.fog = new THREE.Fog(0x88c8ff, 48, 145);

export const camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.1, 240);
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

export function showToast(msg) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  while (container.children.length >= 4) container.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 260);
  }, 2400);
}

// ==================== ФАЙЛОВЫЕ ЗВУКИ (audio/) ====================
const audioPools = {};
const AUDIO_MAX_INDEX = 10;
const audioPoolPromises = {};

async function loadAudioPool(folder, prefix) {
  if (audioPoolPromises[folder]) return audioPoolPromises[folder];
  audioPoolPromises[folder] = (async () => {
    const pool = [];
    for (let i = 1; i <= AUDIO_MAX_INDEX; i++) {
      const url = `${folder}/${prefix}${i}.mp3`;
      try {
        const res = await fetch(url, { method: 'HEAD' });
        if (res.ok) pool.push(url); else break;
      } catch (_) { break; }
    }
    audioPools[folder] = pool;
    return pool;
  })();
  return audioPoolPromises[folder];
}

export function preloadAllAudio() {
  const specs = [
    ['audio/extinguish', 'extinguish'], ['audio/pet', 'pet'], ['audio/talk', 'talk'],
    ['audio/chew', 'chew'], ['audio/pain', 'pain'], ['audio/burn', 'burn'],
    ['audio/levelup', 'levelup'], ['audio/sheep', 'sheep'], ['audio/pig', 'pig']
  ];
  specs.forEach(([folder, prefix]) => { loadAudioPool(folder, prefix).catch(() => {}); });
}

function playRandomAudio(folder, prefix, volume = 0.85) {
  if (!settings.soundEnabled || settings.masterVolume <= 0.005) return;
  const pool = audioPools[folder];
  if (!pool || pool.length === 0) return;
  const url = pool[Math.floor(Math.random() * pool.length)];
  try {
    const audio = new Audio(url);
    audio.volume = Math.max(0, Math.min(1, volume * settings.masterVolume));
    audio.play().catch(() => {});
  } catch (_) {}
}

let _lastSprayTime = 0;
export function playSpraySound() {
  const now = performance.now();
  if (now - _lastSprayTime < 240) return;
  _lastSprayTime = now;
  playRandomAudio('audio/extinguish', 'extinguish', 0.75);
}
export function playPetSound()     { playRandomAudio('audio/pet', 'pet', 0.85); }
export function playTalkSound()    { playRandomAudio('audio/talk', 'talk', 0.8); }
export function playLevelUpSound() { playRandomAudio('audio/levelup', 'levelup', 0.92); }
export function playChewSound()    { playRandomAudio('audio/chew', 'chew', 0.8); }
export function playPainSound()    { playRandomAudio('audio/pain', 'pain', 0.75); }
export function playBurnSound()    { playRandomAudio('audio/burn', 'burn', 0.65); }
export function playAnimalSound(kind) {
  if (kind === 'sheep') playRandomAudio('audio/sheep', 'sheep', 0.75);
  else playRandomAudio('audio/pig', 'pig', 0.75);
}

// Совместимость с импортами (Web Audio API не используется)
export function getAudioCtx() { return null; }
export function updateMasterVolume() {}