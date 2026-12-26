import {channels} from './channels.js';
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export const DEFAULT_SETTINGS = {
  npcAnimations: true, animWalkLegs: true, animArms: true, animTorsoBreath: true,
  animHeadLook: true, animReactions: true, animExpressions: true, animSecondary: true,
  animAnimals: true, viewBobbing: true, animSpeed: 1.0, animIntensity: 1.0,
  mutationThirdArm: true, armLength:49, bodyOpacity:100, mutationOpacity:100, extinguisherRange: 12, foamTracesEnabled: true,
  fov: 72, mouseSensitivity: 1.0, shadowQuality: 'high', renderDistance: 'far',
  timePreset: 'day', soundEnabled: true, masterVolume: 0.75,
  showNameplates: true, debugRigInfo: false, flipModelFacing: false
};

export const TIME_PRESETS = {
  day:   { name: 'День',  sky: 0x88c8ff, sunColor: 0xfff5dc, sunInt: 2.18, hemiSky: 0xdff2ff, hemiInt: 1.64, sunPos: [26, 25, -46], lampInt: 0.4, bulb: 0xfff1bf },
  dusk:  { name: 'Закат', sky: 0xe68c64, sunColor: 0xffa463, sunInt: 1.05, hemiSky: 0xffc6a3, hemiInt: 1.02, sunPos: [26, 10, -50], lampInt: 1.25, bulb: 0xffdc80 },
  night: { name: 'Ночь',  sky: 0x0b1426, sunColor: 0x8fb4ff, sunInt: 0.36, hemiSky: 0x8198cf, hemiInt: 0.72, sunPos: [-25, 45, 20], lampInt: 2.1, bulb: 0xffe48a }
};

for(const group of Object.values(channels)){
  for(const channel of Object.keys(group))DEFAULT_SETTINGS['mix/'+channel]=1;
}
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

for (const input of document.querySelectorAll('input[type=range][data-setting]')) {
  const key = input.dataset.setting;
  settings[key] = THREE.MathUtils.clamp(settings[key], Number(input.min), Number(input.max));
}
if (!Object.hasOwn(TIME_PRESETS, settings.timePreset)) settings.timePreset = DEFAULT_SETTINGS.timePreset;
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
    id: 'jenny', name: 'Дженни', file: 'models/jenny.glb',
    start: [-4, 0, 5], rotY: 0, modelRotY: Math.PI, headRotY: 0, targetHeight: 2.32,
    lines: [
      'Я Дженни. Видишь цветы на окнах? Прошлой весной я посадила их во всех четырёх домах.',
      'С вечера у колодца собираются светлячки. Если постоять тихо, они подлетают совсем близко.',
      'Хочешь пройтись вместе? Я покажу тебе, откуда лучше всего видно горы.',
      'У нас тут тихо. Только овцы иногда будят всю долину раньше солнца.'
    ]
  },
  {
    id: 'chel', name: 'Лилит', file: 'models/chel.glb',
    start: [4, 0, 5], rotY: 0, targetHeight: 2.32,
    lines: [
      'Зови меня Лилит. Я как раз собиралась прогуляться до дальних сосен. Пойдём?',
      'Люблю эту тропинку на закате. Крыши становятся медными, а тени тянутся через всю площадь.',
      'Дженни говорит, что ночью здесь тихо. Она просто не слышала, как скрипит старый колодец.',
      'Если потеряемся, встретимся у фонарей.'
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

export const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0xc9ae94, 0.85);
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
const voices = new Map();
export function voiceTime(npc) {
  const clip = voices.get(npc.id);
  return clip && !clip.paused && !clip.ended ? clip.currentTime : -1;
}
export async function preloadAllAudio() {
  try {
    const response = await fetch('./audio.json');
    if (!response.ok) return;
    const ogg = new Audio().canPlayType('audio/ogg; codecs="vorbis"');
    for (const [key, urls] of Object.entries(await response.json())) {
      audioPools[key] = urls.filter(url => ogg || !/\.ogg$/i.test(url));
    }
  } catch { /* Звуки необязательны. */ }
}

const playing = new Map();
const gainFor=route=>settings.soundEnabled?route.reduce((value,key)=>
  value*THREE.MathUtils.clamp(settings['mix/'+key]??1,0,1),settings.masterVolume):0;
function routeFor(event,npc,kind){
  const route=[event];
  if(npc?.id)route.push('voice/'+npc.id);
  if(kind)route.push('scene/'+kind);
  return route;
}
function playFirst(paths,route,volume,voice){
  const folder=paths.map(x=>'audio/'+x).find(x=>audioPools[x]?.length);
  if(!folder)return false;
  playRandomAudio(folder,route,volume,voice);
  return true;
}
const bags=new Map();
function pick(folder,pool){
  let bag=bags.get(folder);
  if(!bag){bag={queue:[],last:null};bags.set(folder,bag)}
  if(!bag.queue.length){
    const q=bag.queue=pool.slice();
    for(let i=q.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [q[i],q[j]]=[q[j],q[i]];
    }
    const n=q.length-1;
    if(n>0&&q[n]===bag.last)[q[0],q[n]]=[q[n],q[0]];
  }
  return bag.last=bag.queue.pop();
}
const effects = {
  'npc/dress':'flap', 'npc/undress':'flap', 'bed/sleep':'bedrustle',
  'bed/turn':'bedrustle', 'bed/rise':'bedrustle', 'player/jump':'jump',
  'player/sleep':'bedrustle', 'player/wake':'bedrustle', 'ui/click':'plob',
  pet:'touch', levelup:'belljingle'
};
const dialogue = {
  'npc/greet':'huh', 'npc/wave':'happyoh', 'npc/follow':'giggle',
  'npc/stay':'hmph', 'npc/bye':'sigh', 'npc/shy':'mmm', 'npc/stretch':'sigh',
  'npc/cool':'huh', 'bed/sleep':'lightbreathing', 'bed/wake':'huh',
  'bed/rise':'sigh', pet:'giggle', levelup:'happyoh'
};

export function sound(action,volume=.72,npc=null){
  const fx = effects[action];
  const pathsFx=fx==='flap' ? ['effects/flap','effects/slide'] : ['effects/'+fx];
  const layered=fx && playFirst(pathsFx,[action],npc && fx!=='flap' ? volume*.55 : volume);
  if (!npc) return layered || playFirst([action],[action],volume);
  if (action==='levelup' && voices.has(npc.id)) return !!layered;
  const root = 'voices/'+npc.id+'/';
  const cue = action==='talk' ? ['mmm','happyoh','huh','giggle'][npc.lineIdx%4] : dialogue[action];
  const paths = [root+action.replace(/^npc\//,'')];
  if (cue) paths.push(root+cue);
  if (!layered) paths.push(action);
  return playFirst(paths,routeFor(action,npc),volume,npc.id) || !!layered;
}

const sceneCues = {
  start:'mmm', kneel:'sigh', ready:'happyoh', full:'heavybreathing',
  release:'ahh', pulse:'heavybreathing', pause:'lightbreathing', resume:'mmm',
  empty:'aftersessionmoan', finish:'sigh', cancel:'sadoh'
};

export function sceneSound(kind,action,npc,volume=.72){
  const route = ['event/'+action,'scene/'+kind];
  const bank = 'voices/'+npc.id+'/';
  const override = bank+'scenes/'+kind+'/'+action;
  const fx = (name,gain)=>playFirst(['effects/'+name],route,volume*gain);
  if (action==='camera') return fx('plob',.28);
  if (action==='start') {
    npc.soundBeat=0;
    if (kind!=='mouth') fx('bedrustle',.6);
  }
  if (action==='thrust') {
    npc.soundBeat++;
    if (kind==='mouth') return playFirst([override,bank+'lipsound'],route,volume*.72);
    const hit = npc.soundBeat===1 ? 'smallinserts' :
      kind==='rear' && npc.soundBeat%5===0 ? 'slap' : 'pounding';
    return playFirst([override,'effects/'+hit],route,volume*.6);
  }
  if (action==='release') fx('cuminflation',.44);
  if (action==='ready') fx('touch',.35);
  if (['reaction','pulse','finish'].includes(action) && voices.has(npc.id)) return true;
  let cue=sceneCues[action];
  if (action==='reaction') {
    cue = kind==='mouth' ? 'bjmoan' : ['moan','mmm','ahh','lightbreathing'][npc.soundBeat%4];
  }
  if (!cue) return false;
  return playFirst([override,bank+cue],routeFor('event/'+action,npc,kind),volume,npc.id);
}

function stopClip(audio) {
  audio.pause();
  const voice = playing.get(audio)?.voice;
  if (voices.get(voice)===audio) voices.delete(voice);
  playing.delete(audio);
}

function playRandomAudio(folder, route, volume = 0.85, voice) {
  if(!Array.isArray(route))route=[folder.slice(6)];
  if (!settings.soundEnabled || settings.masterVolume <= 0.005) return;
  const pool = audioPools[folder];
  if (!pool || pool.length === 0) return;
  const url=pick(folder,pool);
  if(playing.size>=10){
    const oldest=playing.keys().next().value;
    stopClip(oldest);
  }
  try {
    const audio = new Audio(url);
    audio.volume = Math.max(0, Math.min(1, volume * gainFor(route)));
    if (voice) {
      if (voices.has(voice)) stopClip(voices.get(voice));
      voices.set(voice,audio);
    }
    playing.set(audio, {volume,route,voice});
    const remove = () => stopClip(audio);
    audio.onended = audio.onerror = remove;
    audio.play().catch(remove);
  } catch (_) {}
}

let _lastSprayTime = 0;
export function playSpraySound() {
  const now = performance.now();
  if (now - _lastSprayTime < 240) return;
  _lastSprayTime = now;
  playRandomAudio('audio/extinguish', 'extinguish', 0.75);
}
export function playPetSound(npc){ sound('pet',.85,npc); }
export function playTalkSound(npc){ sound('talk',.8,npc); }
export function playLevelUpSound(npc){ sound('levelup',.92,npc); }
export function playChewSound()    { playFirst(['chew','effects/eat'], ['chew'], .8); }
export function playPainSound()    { playRandomAudio('audio/pain', 'pain', 0.75); }
export function playBurnSound()    { playRandomAudio('audio/burn', 'burn', 0.65); }
export function playAnimalSound(kind) {
  if (kind === 'sheep') playRandomAudio('audio/sheep', 'sheep', 0.75);
  else playRandomAudio('audio/pig', 'pig', 0.75);
}

// Short filtered air sound when the optional local sound pack is absent.
let context,noise,output,outputRoute=[];
export function prepareReleaseSound(){
  if(!settings.soundEnabled||!window.AudioContext||audioPools['audio/extinguish']?.length)return;
  try{
    if(!context){
      context=new AudioContext();
      output=context.createGain();
      output.connect(context.destination);
      noise=context.createBuffer(1,Math.floor(context.sampleRate*.32),context.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    if(context.state==='suspended')context.resume().catch(()=>{});
  }catch{}
}
export function playReleaseSound(power,kind,npc){
  if(sceneSound(kind,'pulse',npc,.7*power))return;
  if(!settings.soundEnabled||!settings.masterVolume)return;
  if(audioPools['audio/extinguish']?.length){
    playRandomAudio('audio/extinguish','extinguish',.55*power);
    return;
  }
  if(!noise||context.state!=='running')return;
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),vol=context.createGain();
  source.buffer=noise;
  const t=context.currentTime;
  filter.type='bandpass';
  filter.frequency.setValueAtTime(480+520*power,t);
  filter.frequency.exponentialRampToValueAtTime(230,t+.29);
  outputRoute=routeFor('event/pulse',npc,kind);
  output.gain.value=gainFor(outputRoute);
  vol.gain.setValueAtTime(0,t);
  vol.gain.linearRampToValueAtTime(.33*power,t+.037);
  vol.gain.exponentialRampToValueAtTime(.0001,t+.31);
  source.connect(filter).connect(vol).connect(output);
  source.start(t);
}
export function getAudioCtx() { return null; }
export function updateMasterVolume() {
  if(output)output.gain.value=gainFor(outputRoute);
  for(const [audio,{volume,route}] of playing)audio.volume=volume*gainFor(route);
}