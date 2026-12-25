import {sound} from './engine.js';
import {plantValley,lightValley,addHalo} from './valley.js';
import * as THREE from 'three';
import {
  WORLD_HALF, WALK_BOUND, TIME_PRESETS, settings, saveSettings,
  scene, camera, renderer, hemiLight, dirLight, showToast
} from './engine.js';

// ==================== ПРОЦЕДУРНЫЕ ТЕКСТУРЫ И МАТЕРИАЛЫ ====================
function makePixelTexture(baseColor, noiseAmp, accentColor = null, grid = 16) {
  const c = document.createElement('canvas');
  c.width = grid;
  c.height = grid;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(baseColor).convertLinearToSRGB();
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const n = (Math.random() - 0.5) * noiseAmp;
      let r = Math.min(255, Math.max(0, Math.round(col.r * 255 + n)));
      let g = Math.min(255, Math.max(0, Math.round(col.g * 255 + n)));
      let b = Math.min(255, Math.max(0, Math.round(col.b * 255 + n)));
      if (accentColor && ((x + y) % 5 === 0) && Math.random() < 0.35) {
        const ac = new THREE.Color(accentColor).convertLinearToSRGB();
        r = Math.round(ac.r * 255);
        g = Math.round(ac.g * 255);
        b = Math.round(ac.b * 255);
      }
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlankTexture(base = '#9d6b3b') {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y++) {
    ctx.fillStyle = (y % 4 === 0) ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, y, 16, 1);
  }
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,230,190,0.08)';
    ctx.fillRect(Math.floor(Math.random() * 16), Math.floor(Math.random() * 16), 2, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFoamTraceTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
  g.addColorStop(0, 'rgba(245, 252, 255, 0.94)');
  g.addColorStop(0.55, 'rgba(205, 240, 255, 0.72)');
  g.addColorStop(1, 'rgba(180, 230, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 10 + Math.random() * 16;
    const rad = 3 + Math.random() * 6;
    ctx.fillStyle = `rgba(245, 253, 255, ${(0.35 + Math.random() * 0.45).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(32 + Math.cos(ang) * dist, 32 + Math.sin(ang) * dist, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const grassTex = makePixelTexture('#869954', 16, '#95a95e');
grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
grassTex.repeat.set(45, 45);

const pathTex = makePixelTexture('#ccad82', 17, '#b89b73');
pathTex.wrapS = pathTex.wrapT = THREE.RepeatWrapping;
pathTex.repeat.set(6, 18);

const cobbleTex = makePixelTexture('#8b8d91', 35, '#686b70');
const woodLogTex = makePixelTexture('#6b4728', 20, '#4f331c');
const plankTex = makePlankTexture('#d6ac7b');
const darkPlankTex = makePlankTexture('#754f2d');
const roofTex = makePixelTexture('#a14d37', 22, '#692a20');
const leavesTex = makePixelTexture('#3a7455', 28, '#53805a');
const glassTex = makePixelTexture('#a7e6ff', 14, '#dbf7ff');
const foamTraceTex = makeFoamTraceTexture();

const matCache = new Map();
function getMat(tex, extra = {}) {
  const key = `${tex ? tex.uuid : 'none'}|${JSON.stringify(extra)}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshLambertMaterial({ map: tex, ...extra }));
  }
  return matCache.get(key);
}

// ==================== ЭФФЕКТЫ (СЕРДЕЧКИ, ПАР, ЖЖЕНИЕ, СЛЕДЫ ПЕНЫ) ====================
export const floaters = [];
export const surfaceTraces = [];
const MAX_SURFACE_TRACES = 420;
const heartGeo = new THREE.BoxGeometry(0.18, 0.18, 0.06);
const heartMat = new THREE.MeshBasicMaterial({ color: 0xff4f94 });
export const steamGeo = new THREE.BoxGeometry(0.17, 0.17, 0.17);
const foamTraceGeo = new THREE.PlaneGeometry(1, 1);

export function spawnHearts(pos, count = 4) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(heartGeo, heartMat);
    m.position.set(
      pos.x + (Math.random() - 0.5) * 0.7,
      pos.y + 1.7 + Math.random() * 0.4,
      pos.z + (Math.random() - 0.5) * 0.7
    );
    scene.add(m);
    floaters.push({ mesh: m, vy: 0.7 + Math.random() * 0.6, life: 0.95 });
  }
}

export function spawnSteamBurst(pos, count = 6) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.78 });
    const m = new THREE.Mesh(steamGeo, mat);
    m.position.set(
      pos.x + (Math.random() - 0.5) * 0.6,
      pos.y + 0.9 + Math.random() * 0.9,
      pos.z + (Math.random() - 0.5) * 0.6
    );
    const s = 0.7 + Math.random() * 0.9;
    m.scale.setScalar(s);
    scene.add(m);
    floaters.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 0.9,
      vy: 0.65 + Math.random() * 0.75,
      vz: (Math.random() - 0.5) * 0.9,
      life: 0.75,
      isSteam: true
    });
  }
}

// Жжение — оранжевые искры при ритуале Fire & Ice
export function spawnBurnBurst(pos, count = 3) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff7a2e,
      transparent: true,
      opacity: 0.9
    });
    const m = new THREE.Mesh(steamGeo, mat);
    m.position.set(
      pos.x + (Math.random() - 0.5) * 0.7,
      pos.y + 1.0 + Math.random() * 1.0,
      pos.z + (Math.random() - 0.5) * 0.7
    );
    const s = 0.35 + Math.random() * 0.5;
    m.scale.setScalar(s);
    scene.add(m);
    floaters.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 0.8 + Math.random() * 0.7,
      vz: (Math.random() - 0.5) * 0.5,
      life: 0.6,
      isSteam: true
    });
  }
}

const Z_AXIS = new THREE.Vector3(0, 0, 1);
export function spawnSurfaceTrace(pos, normal, scale = 0.65) {
  if (!settings.foamTracesEnabled) return;
  if (surfaceTraces.length >= MAX_SURFACE_TRACES) {
    const oldest = surfaceTraces.shift();
    scene.remove(oldest.mesh);
    oldest.mesh.material.dispose();
  }
  const n = normal.clone().normalize();
  const mat = new THREE.MeshBasicMaterial({
    map: foamTraceTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide
  });
  const m = new THREE.Mesh(foamTraceGeo, mat);
  m.position.copy(pos).addScaledVector(n, 0.008 + Math.random() * 0.005);
  m.quaternion.setFromUnitVectors(Z_AXIS, n);
  m.rotateZ(Math.random() * Math.PI * 2);
  const size = scale * (0.75 + Math.random() * 0.55);
  m.scale.set(size, size, 1);
  scene.add(m);
  surfaceTraces.push({ mesh: m, life: 18 + Math.random() * 8, fadeTime: 4.5 });
}

export function updateSurfaceTraces(dt) {
  for (let i = surfaceTraces.length - 1; i >= 0; i--) {
    const tr = surfaceTraces[i];
    tr.life -= dt * (settings.foamTracesEnabled ? 1 : 6);
    if (tr.life < tr.fadeTime) {
      tr.mesh.material.opacity = Math.max(0, (tr.life / tr.fadeTime) * 0.88);
    }
    if (tr.life <= 0) {
      scene.remove(tr.mesh);
      tr.mesh.material.dispose();
      surfaceTraces.splice(i, 1);
    }
  }
}

// ==================== ПОСТРОЙКА ДЕРЕВНИ ====================
export const colliders = [];
export const envBoxes = [];
export const beds = [];
const lampLights = [];
const lampBulbMaterials = [];

const unitCube = new THREE.BoxGeometry();
const blocks = new Map();
function boxMesh(w, h, d, mat, x, y, z, collide = true, shadow = true, hitSpray = true) {
  const m = new THREE.Mesh(unitCube, mat);
  m.scale.set(w,h,d);
  m.position.set(x, y, z);
  if (shadow) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  // Одинаковые непрозрачные блоки рисуем одним вызовом на материал.
  if (mat.transparent) scene.add(m);
  else {
    if (!blocks.has(mat)) blocks.set(mat, []);
    m.updateMatrix();
    blocks.get(mat).push(m.matrix);
  }
  if (collide) {
    colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minY: y - h / 2, maxY: y + h / 2,
      minZ: z - d / 2, maxZ: z + d / 2
    });
  }
  if (hitSpray) {
    envBoxes.push({
      minX: x - w / 2, maxX: x + w / 2,
      minY: y - h / 2, maxY: y + h / 2,
      minZ: z - d / 2, maxZ: z + d / 2
    });
  }
  return m;
}

function addPathStrip(x, z, w, d) {
  const tiles = pathTex.clone();
  tiles.repeat.set(w*.68,d*.68);
  const p = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.05, d),
    new THREE.MeshLambertMaterial({ map: tiles })
  );
  p.position.set(x, 0.025, z);
  p.receiveShadow = true;
  scene.add(p);
  envBoxes.push({
    minX: x - w / 2, maxX: x + w / 2,
    minY: 0, maxY: 0.05,
    minZ: z - d / 2, maxZ: z + d / 2
  });
}

function createBed(x, z, rotY = 0, color = '#d63e3e', label = 'Кровать') {
  const group = new THREE.Group();
  group.position.set(x, 0.16, z);
  group.rotation.y = rotY;
  const frameMat = getMat(darkPlankTex);
  const mattressMat = new THREE.MeshLambertMaterial({ color });
  const pillowMat = new THREE.MeshLambertMaterial({ color: '#f3f6fa' });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.32, 2.4), frameMat);
  base.position.set(0, 0.16, 0);
  base.castShadow = true; base.receiveShadow = true;
  group.add(base);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 2.24), mattressMat);
  mattress.position.set(0, 0.44, 0);
  mattress.castShadow = true; mattress.receiveShadow = true;
  group.add(mattress);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.52), pillowMat);
  pillow.position.set(0, 0.62, -0.78);
  pillow.castShadow = true;
  group.add(pillow);

  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.65, 0.16), frameMat);
  headboard.position.set(0, 0.56, -1.16);
  headboard.castShadow = true;
  group.add(headboard);

  scene.add(group);

  const halfW = (Math.abs(Math.sin(rotY)) > 0.7) ? 1.2 : 0.81;
  const halfD = (Math.abs(Math.sin(rotY)) > 0.7) ? 0.81 : 1.2;
  colliders.push({ minX: x - halfW, maxX: x + halfW, minY: 0.16, maxY: 0.72, minZ: z - halfD, maxZ: z + halfD, isBed: true });
  envBoxes.push({ minX: x - halfW, maxX: x + halfW, minY: 0.16, maxY: 0.72, minZ: z - halfD, maxZ: z + halfD });

  const bedObj = {
    label,
    center: new THREE.Vector3(x, 0.16, z),
    sleepPos: new THREE.Vector3(x, 0.74, z),
    rotY,
    occupant: null
  };
  beds.push(bedObj);
  return bedObj;
}

function createHouse(cx, cz, w, d, h, doorSide = 'south', bedColor = '#d63e3e') {
  const wallT = 0.5;
  const doorW = 2.2;
  const doorH = 2.8;

  boxMesh(w+.14, 0.16, d+.14, getMat(cobbleTex), cx, 0.08, cz, false, true, true);

  const makeWallWithDoor = (x, z, len, alongX) => {
    const sideLen = (len - doorW) / 2;
    if (alongX) {
      boxMesh(sideLen, h, wallT, getMat(plankTex), x - doorW / 2 - sideLen / 2, h / 2, z);
      boxMesh(sideLen, h, wallT, getMat(plankTex), x + doorW / 2 + sideLen / 2, h / 2, z);
      boxMesh(doorW, h - doorH, wallT, getMat(plankTex), x, doorH + (h - doorH) / 2, z);
    } else {
      boxMesh(wallT, h, sideLen, getMat(plankTex), x, h / 2, z - doorW / 2 - sideLen / 2);
      boxMesh(wallT, h, sideLen, getMat(plankTex), x, h / 2, z + doorW / 2 + sideLen / 2);
      boxMesh(wallT, h - doorH, doorW, getMat(plankTex), x, doorH + (h - doorH) / 2, z);
    }
  };

  const makeSolidWallWithWindow = (x, z, len, alongX) => {
    if (alongX) {
      boxMesh(len, 1.3, wallT, getMat(plankTex), x, 0.65, z);
      boxMesh(len, h - 2.6, wallT, getMat(plankTex), x, 2.6 + (h - 2.6) / 2, z);
      const side = (len - 1.8) / 2;
      boxMesh(side, 1.3, wallT, getMat(plankTex), x - 0.9 - side / 2, 1.95, z);
      boxMesh(side, 1.3, wallT, getMat(plankTex), x + 0.9 + side / 2, 1.95, z);
      boxMesh(1.8, 1.3, 0.12, getMat(glassTex, { transparent: true, opacity: 0.35 }), x, 1.95, z, true, false);
    } else {
      boxMesh(wallT, 1.3, len, getMat(plankTex), x, 0.65, z);
      boxMesh(wallT, h - 2.6, len, getMat(plankTex), x, 2.6 + (h - 2.6) / 2, z);
      const side = (len - 1.8) / 2;
      boxMesh(wallT, 1.3, side, getMat(plankTex), x, 1.95, z - 0.9 - side / 2);
      boxMesh(wallT, 1.3, side, getMat(plankTex), x, 1.95, z + 0.9 + side / 2);
      boxMesh(0.12, 1.3, 1.8, getMat(glassTex, { transparent: true, opacity: 0.35 }), x, 1.95, z, true, false);
    }
  };

  if (doorSide === 'south') makeWallWithDoor(cx, cz + d / 2 - wallT / 2, w, true);
  else makeSolidWallWithWindow(cx, cz + d / 2 - wallT / 2, w, true);

  if (doorSide === 'north') makeWallWithDoor(cx, cz - d / 2 + wallT / 2, w, true);
  else makeSolidWallWithWindow(cx, cz - d / 2 + wallT / 2, w, true);

  if (doorSide === 'east') makeWallWithDoor(cx + w / 2 - wallT / 2, cz, d - wallT * 2, false);
  else makeSolidWallWithWindow(cx + w / 2 - wallT / 2, cz, d - wallT * 2, false);

  if (doorSide === 'west') makeWallWithDoor(cx - w / 2 + wallT / 2, cz, d - wallT * 2, false);
  else makeSolidWallWithWindow(cx - w / 2 + wallT / 2, cz, d - wallT * 2, false);

  boxMesh(0.76, h, 0.76, getMat(woodLogTex), cx - w / 2 + 0.3, h / 2, cz - d / 2 + 0.3);
  boxMesh(0.76, h, 0.76, getMat(woodLogTex), cx + w / 2 - 0.3, h / 2, cz - d / 2 + 0.3);
  boxMesh(0.76, h, 0.76, getMat(woodLogTex), cx - w / 2 + 0.3, h / 2, cz + d / 2 - 0.3);
  boxMesh(0.76, h, 0.76, getMat(woodLogTex), cx + w / 2 - 0.3, h / 2, cz + d / 2 - 0.3);

  const timber=getMat(darkPlankTex), stone=getMat(cobbleTex);
  const trim=(x,y,z,a,b,c,mat=timber)=>boxMesh(a,b,c,mat,cx+x,y,cz+z,false,true,false);
  const roof=cx>0 ? getMat(roofTex,{color:0xffcbac}) : getMat(makePixelTexture('#42636a',19));
  for(const side of [-1,1]){
    trim(0,h-.23,side*d/2,w+.2,.26,.25);
    trim(side*w/2,h-.23,0,.25,.26,d+.2);
    for(const x of [-1.24,1.24]){
      trim(x,1.87,side*d/2,.22,3.74,.23);
      trim(side*w/2,1.87,x,.23,3.74,.22);
    }
    if(doorSide!==(side>0?'south':'north')){
      trim(0,1.22,side*d/2,2.54,.18,.6);
      trim(0,1.94,side*(d/2-.1),.09,1.3,.2);
      trim(0,1.94,side*(d/2-.1),1.81,.1,.2);
      for(let j=-3;j<=3;j++){
        trim(j*.27,1.4,side*(d/2+.13),.27,.27,.28,getMat(leavesTex));
        trim(j*.27,1.57,side*(d/2+.13),.15,.14,.15,getMat(null,{color:j%2?0xf2b64c:0xffebe2}));
      }
    }
    if(doorSide!==(side>0?'east':'west')){
      trim(side*w/2,1.22,0,.6,.18,2.54);
      trim(side*(w/2-.1),1.94,0,.2,1.3,.09);
      trim(side*(w/2-.1),1.94,0,.2,.1,1.81);
    }
    for(const sign of [-1,1]){
      trim(sign*2.64,1.88,side*d/2,.14,3.76,.15);
      trim(side*w/2,1.88,sign*2.64,.15,3.76,.14);
    }
    trim(0,2.89,side*d/2,3.3,.2,.62);
    trim(side*w/2,2.89,0,.62,.2,3.3);
  }
  trim(2.33,h+2.15,-1.77,.86,4.3,.86,stone);
  trim(2.33,h+4.3,-1.77,1.05,.26,1.05);
  trim(0,h+.05,0,w+1.46,.24,d+1.46);
  trim(0,h-.52,0,.46,.56,.46,new THREE.MeshBasicMaterial({color:0xffdb94}));
  trim(0,h-.16,0,.68,.18,.68);
  trim(0,h-.84,0,.57,.12,.57);
  const levels = 7;
  for (let i = 0; i < levels; i++) {
    boxMesh(w + 1.34 - i * 1.22, .49, d + 1.34 - i * 1.22, roof, cx, h + .36 + i * .48, cz, false, true);
  }

  const doorLamp = getMat(null,{color:0xffe7a5,emissive:0xffb556,emissiveIntensity:.8});
  if(doorSide==='south'){
    trim(0,3.38,d/2+.46,3.9,.18,1.32);
    trim(0,3.08,d/2+.83,.27,.42,.27,doorLamp);
    trim(0,2.85,d/2+.83,.34,.06,.34);
  } else {
    const side = doorSide==='west'?-1:1;
    trim(side*(w/2+.46),3.38,0,1.32,.18,3.9);
    trim(side*(w/2+.83),3.08,0,.27,.42,.27,doorLamp);
    trim(side*(w/2+.83),2.85,0,.34,.06,.34);
  }
  trim(0,.17,0,3.12,.025,2.55,getMat(null,{color:0x934d39}));
  for(const z of [-1.11,1.11])trim(0,.19,z,3.12,.025,.1,getMat(null,{color:0xe5b36e}));
  const deskZ = (doorSide === 'west') ? cz + d / 2 - 1.7 : cz;
  const stoolZ = (doorSide === 'west') ? deskZ - 1.0 : deskZ + 1.1;
  boxMesh(1.4, 0.85, 1.0, getMat(darkPlankTex), cx - w / 2 + 1.5, 0.58, deskZ);
  boxMesh(0.6, 0.5, 0.6, getMat(plankTex), cx - w / 2 + 1.5, 0.41, stoolZ);
  boxMesh(1.1, 0.75, 0.8, getMat(woodLogTex), cx - w / 2 + 1.4, 0.54, cz - d / 2 + 1.3);

  for(let i=0;i<3;i++)trim(-w/2+1.2,1.06+i*.106,deskZ-cz,.51,.10,.32,getMat(null,{color:[0x863e29,0xdec791,0x325e55][i]}));
  trim(-w/2+1.89,1.15,deskZ-cz,.16,.3,.16,doorLamp);
  const bedX = cx + w / 2 - 1.5;
  const bedZ = cz + (doorSide === 'north' ? d / 2 - 1.8 : -d / 2 + 1.8);
  createBed(bedX, bedZ, doorSide === 'north' ? Math.PI : 0, bedColor, 'Кровать в доме');

  const indoorLight = new THREE.PointLight(0xffcf88, 0.85, 11);
  indoorLight.position.set(cx, h - 0.4, cz);
  scene.add(indoorLight);
  lampLights.push(indoorLight);
}

function createTree(x, z) {
  const trunkH = 3.2 + Math.floor(Math.random() * 2);
  boxMesh(0.8, trunkH, 0.8, getMat(woodLogTex), x, trunkH / 2, z);
  boxMesh(3.4, 1.4, 3.4, getMat(leavesTex), x, trunkH + 0.6, z, false, true);
  boxMesh(2.4, 1.2, 2.4, getMat(leavesTex), x, trunkH + 1.7, z, false, true);
  boxMesh(1.2, 0.9, 1.2, getMat(leavesTex), x, trunkH + 2.5, z, false, true);
}

const bulbGeo = new THREE.BoxGeometry(0.42, 0.48, 0.42);
function createLamp(x, z) {
  boxMesh(0.24, 3.2, 0.24, getMat(darkPlankTex), x, 1.6, z);
  boxMesh(0.75, 0.22, 0.24, getMat(darkPlankTex), x + 0.25, 3.2, z, false, true);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe596 });
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  bulb.position.set(x + 0.5, 2.9, z);
  scene.add(bulb);
  addHalo(x+.5,2.9,z);
  for(const dy of [-.27,.27])boxMesh(.56,.09,.56,getMat(darkPlankTex),x+.5,2.9+dy,z,false);
  for(const i of [-.21,.21])for(const j of [-.21,.21])boxMesh(.045,.5,.045,getMat(woodLogTex),x+.5+i,2.9,z+j,false);
  envBoxes.push({
    minX: x + 0.29, maxX: x + 0.71,
    minY: 2.66, maxY: 3.14,
    minZ: z - 0.21, maxZ: z + 0.21
  });
  const pl = new THREE.PointLight(0xffd27a, 1.0, 12);
  pl.position.set(x + 0.5, 2.8, z);
  scene.add(pl);
  lampLights.push(pl);
  lampBulbMaterials.push(bulbMat);
}

let skyStars;
export function buildVillage() {
  envBoxes.push({ minX: -100, maxX: 100, minY: -0.5, maxY: 0, minZ: -100, maxZ: 100 });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2),
    new THREE.MeshLambertMaterial({ map: grassTex })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  plantValley();
  for(const sign of [-1,1]){
    addPathStrip(sign*13,-5.18,2.3,5.46);
    addPathStrip(sign*6.1,13,7.22,2.3);
  }
  addPathStrip(0, 0, 5, 58);
  addPathStrip(0, 0, 58, 5);
  boxMesh(10, 0.08, 10, getMat(cobbleTex), 0, 0.04, 0, false, true, true);

  boxMesh(2.8, 0.9, 0.4, getMat(cobbleTex), 0, 0.45, -1.2);
  boxMesh(2.8, 0.9, 0.4, getMat(cobbleTex), 0, 0.45, 1.2);
  boxMesh(0.4, 0.9, 2.0, getMat(cobbleTex), -1.2, 0.45, 0);
  boxMesh(0.4, 0.9, 2.0, getMat(cobbleTex), 1.2, 0.45, 0);

  const wellWater = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.3, 2.0),
    new THREE.MeshLambertMaterial({ color: 0x2e82d9, transparent: true, opacity: 0.85 })
  );
  wellWater.position.set(0, 0.35, 0);
  scene.add(wellWater);

  boxMesh(0.3, 2.3, 0.3, getMat(woodLogTex), -1.2, 1.6, -1.2);
  boxMesh(0.3, 2.3, 0.3, getMat(woodLogTex), 1.2, 1.6, -1.2);
  boxMesh(0.3, 2.3, 0.3, getMat(woodLogTex), -1.2, 1.6, 1.2);
  boxMesh(0.3, 2.3, 0.3, getMat(woodLogTex), 1.2, 1.6, 1.2);
  boxMesh(3.2, 0.35, 3.2, getMat(darkPlankTex), 0, 2.85, 0);

  createHouse(-13, -12, 8.5, 8.5, 4.0, 'south', '#d63e3e');
  createHouse(13, -12, 8.5, 8.5, 4.0, 'south', '#3c7dd9');
  createHouse(-14, 13, 9.0, 8.5, 4.2, 'east', '#3fa35b');
  createHouse(14, 13, 9.0, 8.5, 4.2, 'west', '#9b4dca');

  const treeCoords = [
    [-24, -22], [-28, -5], [-25, 22], [-18, 28],
    [24, -22], [27, -4], [25, 23], [19, 28],
    [-6, -26], [8, -26], [-5, 29], [7, 29],
    [-34, -26], [34, -24], [-35, 28], [35, 28]
  ];
  treeCoords.forEach(([x, z]) => createTree(x, z));

  [[-5.6, -7], [5.6, 7], [-8, 3.8], [8, -3.8], [-3.8, 20], [3.8, -20]].forEach(([x, z]) => createLamp(x, z));

  for (let x = -32; x <= 32; x += 4) {
    if (Math.abs(x) > 4) {
      boxMesh(0.28, 1.1, 0.28, getMat(plankTex), x, 0.55, -32);
      boxMesh(0.28, 1.1, 0.28, getMat(plankTex), x, 0.55, 32);
    }
  }
  for (let z = -28; z <= 28; z += 4) {
    if (Math.abs(z) > 4) {
      boxMesh(0.28, 1.1, 0.28, getMat(plankTex), -32, 0.55, z);
      boxMesh(0.28, 1.1, 0.28, getMat(plankTex), 32, 0.55, z);
    }
  }
  for (const [material, matrices] of blocks) {
    const batch = new THREE.InstancedMesh(unitCube, material, matrices.length);
    matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
    batch.castShadow = batch.receiveShadow = true;
    scene.add(batch);
  }
  blocks.clear();
  const stars = [];
  for (let i = 0; i < 850; i++) {
    const a = Math.random() * Math.PI * 2, y = Math.random();
    const r = 110 * Math.sqrt(1-y*y);
    stars.push(r*Math.cos(a), 110*y, r*Math.sin(a));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  skyStars = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 1.6, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false
  }));
  scene.add(skyStars);
}

// ==================== КОЛЛИЗИИ, ЛУЧИ И ОКРУЖЕНИЕ ====================
export function getBedSurfaceY(x, z, radius = 0.2) {
  for (let i = 0; i < beds.length; i++) {
    const b = beds[i];
    const halfW = (Math.abs(Math.sin(b.rotY)) > 0.7) ? 1.2 : 0.81;
    const halfD = (Math.abs(Math.sin(b.rotY)) > 0.7) ? 0.81 : 1.2;
    if (x + radius > b.center.x - halfW && x - radius < b.center.x + halfW &&
        z + radius > b.center.z - halfD && z - radius < b.center.z + halfD) {
      return 0.72;
    }
  }
  return 0;
}

export function isBlockedAt(x, y, z, radius = 0.36, height = 1.75, ignoreBeds = false) {
  if (Math.abs(x) > WALK_BOUND || Math.abs(z) > WALK_BOUND) return true;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (ignoreBeds && c.isBed) continue;
    if (x + radius > c.minX && x - radius < c.maxX &&
        z + radius > c.minZ && z - radius < c.maxZ &&
        y + height + .06 > c.minY && y < c.maxY - .00001) {
      return true;
    }
  }
  return false;
}

export function intersectSegmentAABB(p0, p1, b) {
  const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
  let tmin = 0.0, tmax = 1.0;
  let hitAxis = -1, hitSign = 0;
  const checkAxis = (p, d, minV, maxV, axis) => {
    if (Math.abs(d) < 1e-8) return p >= minV && p <= maxV;
    let t1 = (minV - p) / d;
    let t2 = (maxV - p) / d;
    let sign = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
    if (t1 > tmin) { tmin = t1; hitAxis = axis; hitSign = sign; }
    if (t2 < tmax) tmax = t2;
    return tmin <= tmax;
  };
  if (!checkAxis(p0.x, dx, b.minX, b.maxX, 0)) return null;
  if (!checkAxis(p0.y, dy, b.minY, b.maxY, 1)) return null;
  if (!checkAxis(p0.z, dz, b.minZ, b.maxZ, 2)) return null;
  if (hitAxis === -1) return null;
  const normal = new THREE.Vector3(
    hitAxis === 0 ? hitSign : 0,
    hitAxis === 1 ? hitSign : 0,
    hitAxis === 2 ? hitSign : 0
  );
  return {
    t: tmin,
    point: new THREE.Vector3(p0.x + dx * tmin, p0.y + dy * tmin, p0.z + dz * tmin),
    normal
  };
}

export function findNearestEnvHit(p0, p1) {
  let best = null;
  for (let i = 0; i < envBoxes.length; i++) {
    const b = envBoxes[i];
    if ((p0.x < b.minX && p1.x < b.minX) || (p0.x > b.maxX && p1.x > b.maxX) ||
        (p0.z < b.minZ && p1.z < b.minZ) || (p0.z > b.maxZ && p1.z > b.maxZ) ||
        (p0.y < b.minY && p1.y < b.minY) || (p0.y > b.maxY && p1.y > b.maxY)) continue;
    const hit = intersectSegmentAABB(p0, p1, b);
    if (hit && (!best || hit.t < best.t)) best = hit;
  }
  return best;
}

export function distSqSegmentToSegment(p1, q1, p2, q2) {
  const d1 = new THREE.Vector3().subVectors(q1, p1);
  const d2 = new THREE.Vector3().subVectors(q2, p2);
  const r = new THREE.Vector3().subVectors(p1, p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s = 0, t = 0;
  if (a <= 1e-6 && e <= 1e-6) {
    return { distSq: r.lengthSq(), t: 0, point: p1.clone() };
  }
  if (a <= 1e-6) {
    t = THREE.MathUtils.clamp(f / e, 0, 1);
  } else {
    const c = d1.dot(r);
    if (e <= 1e-6) {
      s = THREE.MathUtils.clamp(-c / a, 0, 1);
    } else {
      const b = d1.dot(d2);
      const denom = a * e - b * b;
      s = denom !== 0 ? THREE.MathUtils.clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = THREE.MathUtils.clamp((b - c) / a, 0, 1); }
    }
  }
  const c1 = p1.clone().addScaledVector(d1, s);
  const c2 = p2.clone().addScaledVector(d2, t);
  return { distSq: c1.distanceToSquared(c2), t: s, point: c1 };
}

export function clearSight(target) {
  const from = camera.position;
  return !colliders.some(box => !box.isBed &&
    !(from.x < box.minX && target.x < box.minX || from.x > box.maxX && target.x > box.maxX ||
      from.z < box.minZ && target.z < box.minZ || from.z > box.maxZ && target.z > box.maxZ) &&
    intersectSegmentAABB(from, target, box));
}

export function verticalLimits(x, z, feet) {
  let floor = getBedSurfaceY(x,z), ceiling = Infinity;
  for (const c of colliders) {
    if (c.isBed || x+.36 <= c.minX || x-.36 >= c.maxX || z+.36 <= c.minZ || z-.36 >= c.maxZ) continue;
    if (c.maxY <= feet + .001) floor = Math.max(floor, c.maxY);
    else if (c.minY > feet) ceiling = Math.min(ceiling, c.minY);
  }
  return {floor, ceiling};
}

export function getNearestFreeBed(pos, maxDist = 24, visibleOnly = false) {
  let best = null, bestD = maxDist;
  for (const b of beds) {
    if (b.occupant || (visibleOnly && !clearSight(b.sleepPos))) continue;
    const d = pos.distanceTo(b.center);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

export function applyRenderDistance() {
  const map = {
    near:   { near: 18, far: 65, camFar: 130 },
    medium: { near: 14, far: 105, camFar: 185 },
    far:    { near: 16, far: 138, camFar: 240 }
  };
  const cfg = map[settings.renderDistance] || map.far;
  scene.fog.near = cfg.near;
  scene.fog.far = cfg.far;
  camera.far = cfg.camFar;
  camera.updateProjectionMatrix();
}

export function applyShadowQuality() {
  const size = settings.shadowQuality === 'high' ? 2048 : 1024;
  if (dirLight.shadow.mapSize.x !== size || settings.shadowQuality === 'off') {
    dirLight.shadow.map?.dispose();
    dirLight.shadow.map = null;
    dirLight.shadow.mapSize.set(size, size);
  }
  if (settings.shadowQuality === 'off') {
    renderer.shadowMap.enabled = false;
    dirLight.castShadow = false;
  } else {
    renderer.shadowMap.enabled = true;
    dirLight.castShadow = true;
    renderer.shadowMap.type = settings.shadowQuality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  }
  renderer.shadowMap.needsUpdate = true;
}

export function setTimePreset(key, silent = false) {
  if(!silent)sound('world/'+key);
  const p = TIME_PRESETS[key] || TIME_PRESETS.day;
  settings.timePreset = key;
  skyStars.visible = key !== 'day';
  skyStars.material.opacity = key === 'night' ? 0.88 : 0.24;
  scene.background.setHex(p.sky);
  lightValley(key,p.sunPos);
  dirLight.color.setHex(p.sunColor);
  dirLight.intensity = p.sunInt;
  dirLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
  hemiLight.color.setHex(p.hemiSky);
  hemiLight.intensity = p.hemiInt;
  lampLights.forEach((l) => (l.intensity = p.lampInt * 5.8));
  lampBulbMaterials.forEach((m) => m.color.setHex(p.bulb));
  const sel = document.getElementById('setting-timePreset');
  if (sel) sel.value = key;
  saveSettings();
  if (!silent) showToast(`Время суток: ${p.name}`);
}