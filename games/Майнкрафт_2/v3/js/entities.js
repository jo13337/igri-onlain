import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  NPC_CONFIGS, BOND_STEP, BOND_POINTS_PET, BOND_POINTS_COOL,
  settings, scene, camera, showToast,
  playPetSound, playLevelUpSound, playAnimalSound
} from './engine.js';
import { isBlockedAt, spawnHearts, spawnSteamBurst } from './world.js';

// ==================== МАТЕМАТИКА ПЛАВНОСТИ И ПРОЦЕДУРНЫЙ РИГ ====================
export function dampValue(cur, target, lambda, dt) {
  return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
}

export function dampRot(obj, rx, ry, rz, lambda, dt) {
  if (!obj) return;
  obj.rotation.x = dampValue(obj.rotation.x, rx, lambda, dt);
  obj.rotation.y = dampValue(obj.rotation.y, ry, lambda, dt);
  obj.rotation.z = dampValue(obj.rotation.z, rz, lambda, dt);
}

function classifyAncestorName(mesh) {
  let cur = mesh;
  while (cur) {
    const n = (cur.name || '').toLowerCase();
    if (n && !n.startsWith('object_') && !n.startsWith('sketchfab') && n !== 'root' && n !== 'gltf_scenerootnode') {
      if (/shin.*r|r.*shin|calf.*r|foot.*r|boot.*r|ankle.*r/.test(n)) return { slot: 'shinR', named: true };
      if (/shin.*l|l.*shin|calf.*l|foot.*l|boot.*l|ankle.*l/.test(n)) return { slot: 'shinL', named: true };
      if (/leg.*r|thigh.*r|r.*leg/.test(n)) return { slot: 'legR', named: true };
      if (/leg.*l|thigh.*l|l.*leg/.test(n)) return { slot: 'legL', named: true };
      if (/forearm.*r|lowerarm.*r|hand.*r|wrist.*r/.test(n)) return { slot: 'forearmR', named: true };
      if (/forearm.*l|lowerarm.*l|hand.*l|wrist.*l/.test(n)) return { slot: 'forearmL', named: true };
      if (/arm.*r|shoulder.*r|sleeve.*r|r.*arm/.test(n)) return { slot: 'armR', named: true };
      if (/arm.*l|shoulder.*l|sleeve.*l|l.*arm/.test(n)) return { slot: 'armL', named: true };
      if (/head|hair|face|hat|eyes|mouth|ear|crown|helmet|neck/.test(n)) return { slot: 'head', named: true };
      if (/curves|skirt|cape|cloak|tail|backpack|bag/.test(n)) return { slot: 'curves', named: true };
      if (/body|torso|chest|waist|pelvis|hip|shirt|jacket/.test(n)) return { slot: 'torso', named: true };
    }
    cur = cur.parent;
  }
  return { slot: 'unknown', named: false };
}

function setPivotWorldPos(pivot, parent, worldVec) {
  parent.updateMatrixWorld(true);
  const localPos = parent.worldToLocal(worldVec.clone());
  pivot.position.copy(localPos);
}

function buildProceduralRig(gltfScene, targetHeight, headRotY = 0, modelRotY = 0) {
  if (modelRotY) {
    gltfScene.rotation.y += modelRotY;
    gltfScene.updateMatrixWorld(true);
  }
  const rawBox = new THREE.Box3().setFromObject(gltfScene);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const scale = targetHeight / Math.max(rawSize.y, 0.01);
  gltfScene.scale.setScalar(scale);

  const wrapperTemp = new THREE.Group();
  wrapperTemp.add(gltfScene);
  wrapperTemp.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(gltfScene);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  gltfScene.position.x -= scaledCenter.x;
  gltfScene.position.z -= scaledCenter.z;
  gltfScene.position.y -= scaledBox.min.y;
  wrapperTemp.updateMatrixWorld(true);

  const totalBox = new THREE.Box3().setFromObject(gltfScene);
  const H = Math.max(totalBox.max.y - totalBox.min.y, 0.5);

  const meshes = [];
  const namedSlotsFound = new Set();

  gltfScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        if (m.map && m.alphaTest === 0 && !m.transparent) m.alphaTest = 0.5;
        m.side = THREE.DoubleSide;
        m.needsUpdate = true;
      });
      const mb = new THREE.Box3().setFromObject(obj);
      if (mb.isEmpty()) return;
      const center = mb.getCenter(new THREE.Vector3());
      const cls = classifyAncestorName(obj);
      if (cls.named && cls.slot !== 'torso') namedSlotsFound.add(cls.slot);
      meshes.push({ mesh: obj, box: mb, center, slot: cls.slot, wasNamed: cls.named });
    }
  });

  let namedCount = 0;
  let spatialCount = 0;
  for (const item of meshes) {
    if (item.slot !== 'torso' && item.slot !== 'unknown') {
      namedCount++;
      continue;
    }
    const yNorm = item.center.y / H;
    const x = item.center.x;
    let assigned = null;
    if (!namedSlotsFound.has('head') && yNorm > 0.72 && Math.abs(x) < 0.28 * H) {
      assigned = 'head';
    } else if (yNorm <= 0.75 && yNorm > 0.39 && x > 0.13 * H && !namedSlotsFound.has('armL')) {
      assigned = 'armL';
    } else if (yNorm <= 0.75 && yNorm > 0.39 && x < -0.13 * H && !namedSlotsFound.has('armR')) {
      assigned = 'armR';
    } else if (yNorm <= 0.42) {
      if (x >= 0) {
        if (yNorm < 0.21 && !namedSlotsFound.has('shinL')) assigned = 'shinL';
        else if (!namedSlotsFound.has('legL')) assigned = 'legL';
      } else {
        if (yNorm < 0.21 && !namedSlotsFound.has('shinR')) assigned = 'shinR';
        else if (!namedSlotsFound.has('legR')) assigned = 'legR';
      }
    }
    if (assigned) {
      item.slot = assigned;
      spatialCount++;
    } else {
      item.slot = 'torso';
      if (item.wasNamed) namedCount++;
      else spatialCount++;
    }
  }

  const slotBoxes = {};
  const slotCounts = {};
  for (const item of meshes) {
    const s = item.slot;
    if (!slotBoxes[s]) {
      slotBoxes[s] = item.box.clone();
      slotCounts[s] = 1;
    } else {
      slotBoxes[s].union(item.box);
      slotCounts[s]++;
    }
  }

  const torsoCenter = slotBoxes.torso
    ? slotBoxes.torso.getCenter(new THREE.Vector3())
    : new THREE.Vector3(0, H * 0.55, 0);

  const legTopY = Math.max(
    slotBoxes.legL ? slotBoxes.legL.max.y : 0,
    slotBoxes.legR ? slotBoxes.legR.max.y : 0,
    H * 0.42
  );

  const rigRoot = new THREE.Group();
  rigRoot.name = 'ProceduralRigRoot';

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, legTopY, 0);
  pelvisPivot.userData.baseY = legTopY;
  rigRoot.add(pelvisPivot);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0, 0);
  pelvisPivot.add(torsoPivot);

  let headPivot = null;
  if (slotBoxes.head) {
    const hb = slotBoxes.head;
    headPivot = new THREE.Group();
    torsoPivot.add(headPivot);
    setPivotWorldPos(headPivot, torsoPivot, new THREE.Vector3(torsoCenter.x, hb.min.y + 0.03, torsoCenter.z));
  }

  let curvesPivot = null;
  if (slotBoxes.curves) {
    const cc = slotBoxes.curves.getCenter(new THREE.Vector3());
    curvesPivot = new THREE.Group();
    torsoPivot.add(curvesPivot);
    setPivotWorldPos(curvesPivot, torsoPivot, cc);
    curvesPivot.userData.basePos = curvesPivot.position.clone();
  }

  const makeArm = (armSlot, forearmSlot, sideSign) => {
    const ab = slotBoxes[armSlot];
    const fb = slotBoxes[forearmSlot];
    if (!ab && !fb) return { arm: null, forearm: null };
    const box = ab || fb;
    const armPivot = new THREE.Group();
    const shoulderX = sideSign > 0
      ? Math.max(box.min.x + 0.05, 0.14 * H)
      : Math.min(box.max.x - 0.05, -0.14 * H);
    const shoulderY = Math.min(box.max.y - 0.05, torsoCenter.y + 0.22 * H);
    torsoPivot.add(armPivot);
    setPivotWorldPos(armPivot, torsoPivot, new THREE.Vector3(shoulderX, shoulderY, torsoCenter.z));

    let forearmPivot = null;
    if (fb) {
      const fc = fb.getCenter(new THREE.Vector3());
      forearmPivot = new THREE.Group();
      armPivot.add(forearmPivot);
      setPivotWorldPos(forearmPivot, armPivot, new THREE.Vector3(fc.x, fb.max.y - 0.03, torsoCenter.z));
    }
    return { arm: armPivot, forearm: forearmPivot };
  };

  const { arm: armLPivot, forearm: forearmLPivot } = makeArm('armL', 'forearmL', +1);
  const { arm: armRPivot, forearm: forearmRPivot } = makeArm('armR', 'forearmR', -1);

  const makeLeg = (legSlot, shinSlot, defaultX) => {
    const lb = slotBoxes[legSlot];
    const sb = slotBoxes[shinSlot];
    if (!lb && !sb) return { leg: null, shin: null };
    const topBox = lb || sb;
    const lc = topBox.getCenter(new THREE.Vector3());
    const legPivot = new THREE.Group();
    pelvisPivot.add(legPivot);
    setPivotWorldPos(
      legPivot,
      pelvisPivot,
      new THREE.Vector3(lb ? lc.x : defaultX, topBox.max.y - 0.02, torsoCenter.z)
    );

    let shinPivot = null;
    if (sb) {
      const sc = sb.getCenter(new THREE.Vector3());
      shinPivot = new THREE.Group();
      legPivot.add(shinPivot);
      setPivotWorldPos(shinPivot, legPivot, new THREE.Vector3(sc.x, sb.max.y - 0.02, torsoCenter.z));
    }
    return { leg: legPivot, shin: shinPivot };
  };

  const { leg: legLPivot, shin: shinLPivot } = makeLeg('legL', 'shinL', 0.12 * H);
  const { leg: legRPivot, shin: shinRPivot } = makeLeg('legR', 'shinR', -0.12 * H);

  rigRoot.updateMatrixWorld(true);

  let headOffsetGroup = null;
  if (headPivot && headRotY) {
    headOffsetGroup = new THREE.Group();
    headPivot.add(headOffsetGroup);
  }

  const slotTargets = {
    torso: torsoPivot,
    head: headOffsetGroup || headPivot || torsoPivot,
    curves: curvesPivot || torsoPivot,
    armL: armLPivot || torsoPivot,
    armR: armRPivot || torsoPivot,
    forearmL: forearmLPivot || armLPivot || torsoPivot,
    forearmR: forearmRPivot || armRPivot || torsoPivot,
    legL: legLPivot || pelvisPivot,
    legR: legRPivot || pelvisPivot,
    shinL: shinLPivot || legLPivot || pelvisPivot,
    shinR: shinRPivot || legRPivot || pelvisPivot
  };

  for (const item of meshes) {
    const target = slotTargets[item.slot] || torsoPivot;
    target.attach(item.mesh);
  }

  if (headOffsetGroup) {
    headOffsetGroup.rotation.y = headRotY;
  }

  return {
    root: rigRoot,
    pelvis: pelvisPivot,
    torso: torsoPivot,
    head: headPivot,
    curves: curvesPivot,
    armL: armLPivot,
    armR: armRPivot,
    forearmL: forearmLPivot,
    forearmR: forearmRPivot,
    legL: legLPivot,
    legR: legRPivot,
    shinL: shinLPivot,
    shinR: shinRPivot,
    stats: {
      totalMeshes: meshes.length,
      namedCount,
      spatialCount,
      namedSlots: Array.from(namedSlotsFound),
      slotCounts
    }
  };
}

function createFallbackRig(colorHex, targetHeight) {
  const g = new THREE.Group();
  const s = targetHeight / 2.32;
  const matBody = new THREE.MeshLambertMaterial({ color: colorHex });
  const matSkin = new THREE.MeshLambertMaterial({ color: 0xf1c29b });
  const matPants = new THREE.MeshLambertMaterial({ color: 0x355070 });
  const addBox = (name, w, h, d, mat, x, y, z) => {
    const grp = new THREE.Group();
    grp.name = name;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w * s, h * s, d * s), mat);
    m.position.set(x * s, y * s, z * s);
    grp.add(m);
    g.add(grp);
  };
  addBox('body_1', 0.55, 0.72, 0.3, matBody, 0, 1.32, 0);
  addBox('head_1', 0.5, 0.5, 0.5, matSkin, 0, 1.94, 0);
  addBox('armL_1', 0.24, 0.7, 0.24, matSkin, 0.42, 1.32, 0);
  addBox('armR_1', 0.24, 0.7, 0.24, matSkin, -0.42, 1.32, 0);
  addBox('legL_1', 0.25, 0.48, 0.26, matPants, 0.14, 0.72, 0);
  addBox('shinL_1', 0.24, 0.46, 0.26, matPants, 0.14, 0.24, 0);
  addBox('legR_1', 0.25, 0.48, 0.26, matPants, -0.14, 0.72, 0);
  addBox('shinR_1', 0.24, 0.46, 0.26, matPants, -0.14, 0.24, 0);
  return buildProceduralRig(g, targetHeight);
}

// ==================== NPC (JENNY & CHEL) ====================
export const walkers = [];
export let loadedCount = 0;
const gltfLoader = new GLTFLoader();
const hooks = {
  onStatusChange: () => {},
  onChargeExtinguisher: () => {}
};

export function setEntityHooks(newHooks) {
  Object.assign(hooks, newHooks);
}

export function applyModelFacing() {
  const flip = settings.flipModelFacing ? Math.PI : 0;
  for (const w of walkers) {
    if (w.modelWrapper) {
      w.modelWrapper.rotation.y = w.basePivotRotY + flip;
    }
  }
}

export function initWalkers() {
  const npLayer = document.getElementById('nameplates-layer');
  NPC_CONFIGS.forEach((cfg) => {
    const startVec = new THREE.Vector3(...cfg.start);
    const pivot = new THREE.Group();
    pivot.position.copy(startVec);
    scene.add(pivot);

    const modelWrapper = new THREE.Group();
    modelWrapper.rotation.y = cfg.rotY + (settings.flipModelFacing ? Math.PI : 0);
    pivot.add(modelWrapper);

    const npEl = document.createElement('div');
    npEl.className = 'nameplate';
    npEl.innerHTML = `${cfg.name} <span class="np-lvl">Ур. 1</span>`;
    npLayer.appendChild(npEl);

    const walker = {
      id: cfg.id,
      name: cfg.name,
      file: cfg.file,
      lines: cfg.lines,
      lineIdx: 0,
      pivot,
      modelWrapper,
      basePivotRotY: cfg.rotY,
      height: cfg.targetHeight,
      rig: null,
      nameplateEl: npEl,
      animState: 'idle',
      walkPhase: Math.random() * Math.PI * 2,
      idlePhase: Math.random() * Math.PI * 2,
      phaseOffset: Math.random() * Math.PI * 2,
      moveSpeed: 0,
      targetPos: startVec.clone(),
      waitTimer: 0.5,
      following: false,
      sleepingBed: null,
      bondPoints: 0,
      bondLevel: 1,
      talkCooldown: 0,
      petSoundCooldown: 0,
      coolCooldown: 0,
      petAnimTimer: 0,
      coolAnimTimer: 0,
      talkNodTimer: 0,
      detourAngle: 0,
      detourTimer: 0
    };
    walkers.push(walker);

    gltfLoader.load(
      cfg.file,
      (gltf) => {
        const rig = buildProceduralRig(gltf.scene, cfg.targetHeight, cfg.headRotY || 0, cfg.modelRotY || 0);
        walker.rig = rig;
        modelWrapper.add(rig.root);
        loadedCount++;
        hooks.onStatusChange();
      },
      undefined,
      () => {
        const rig = createFallbackRig(cfg.id === 'jenny' ? 0xd96b98 : 0x4f83cc, cfg.targetHeight);
        walker.rig = rig;
        modelWrapper.add(rig.root);
        loadedCount++;
        showToast(`Не найден ${cfg.file} — использован манекен для ${cfg.name}`);
        hooks.onStatusChange();
      }
    );
  });
}

function updateNpcProceduralAnimation(w, dt) {
  const rig = w.rig;
  if (!rig) return;
  const basePelvisY = rig.pelvis.userData.baseY || 0.95;

  if (!settings.npcAnimations) {
    w.animState = 'static (выкл)';
    rig.pelvis.position.y = dampValue(rig.pelvis.position.y, basePelvisY, 12, dt);
    dampRot(rig.pelvis, 0, 0, 0, 12, dt);
    dampRot(rig.torso, 0, 0, 0, 12, dt);
    dampRot(rig.head, 0, 0, 0, 12, dt);
    dampRot(rig.armL, 0, 0, 0, 12, dt);
    dampRot(rig.armR, 0, 0, 0, 12, dt);
    dampRot(rig.forearmL, 0, 0, 0, 12, dt);
    dampRot(rig.forearmR, 0, 0, 0, 12, dt);
    dampRot(rig.legL, 0, 0, 0, 12, dt);
    dampRot(rig.legR, 0, 0, 0, 12, dt);
    dampRot(rig.shinL, 0, 0, 0, 12, dt);
    dampRot(rig.shinR, 0, 0, 0, 12, dt);
    if (rig.curves && rig.curves.userData.basePos) {
      rig.curves.position.y = dampValue(rig.curves.position.y, rig.curves.userData.basePos.y, 12, dt);
    }
    return;
  }

  const spd = settings.animSpeed;
  const amp = settings.animIntensity;
  w.idlePhase += dt * spd;
  if (w.petAnimTimer > 0) w.petAnimTimer = Math.max(0, w.petAnimTimer - dt);
  if (w.coolAnimTimer > 0) w.coolAnimTimer = Math.max(0, w.coolAnimTimer - dt);
  if (w.talkNodTimer > 0) w.talkNodTimer = Math.max(0, w.talkNodTimer - dt);

  if (w.sleepingBed) {
    w.animState = 'sleep';
    const reactOn = settings.animReactions;
    const breath = (reactOn && settings.animTorsoBreath) ? Math.sin(w.idlePhase * 1.4) * 0.03 * amp : 0;
    rig.pelvis.position.y = dampValue(rig.pelvis.position.y, basePelvisY, 10, dt);
    dampRot(rig.pelvis, 0, 0, 0, 10, dt);
    dampRot(rig.torso, breath, 0, 0, 8, dt);
    dampRot(rig.head, reactOn ? 0.06 * amp : 0, 0, reactOn ? 0.14 * amp : 0, 8, dt);
    dampRot(rig.armL, 0, 0, reactOn ? 0.08 * amp : 0, 8, dt);
    dampRot(rig.armR, 0, 0, reactOn ? -0.08 * amp : 0, 8, dt);
    dampRot(rig.forearmL, 0, 0, 0, 8, dt);
    dampRot(rig.forearmR, 0, 0, 0, 8, dt);
    dampRot(rig.legL, 0, 0, 0, 8, dt);
    dampRot(rig.legR, 0, 0, 0, 8, dt);
    dampRot(rig.shinL, reactOn ? 0.05 * amp : 0, 0, 0, 8, dt);
    dampRot(rig.shinR, reactOn ? 0.05 * amp : 0, 0, 0, 8, dt);
    return;
  }

  const moveFactor = THREE.MathUtils.clamp(w.moveSpeed / 3.1, 0, 1);
  if (moveFactor > 0.08) w.walkPhase += w.moveSpeed * dt * 2.9 * spd;
  const distToPlayer = w.pivot.position.distanceTo(camera.position);

  if (w.coolAnimTimer > 0 && settings.animReactions) w.animState = 'cool-react';
  else if (w.petAnimTimer > 0 && settings.animReactions) w.animState = 'pet-happy';
  else if (moveFactor > 0.12) w.animState = w.following ? 'follow-walk' : 'walk';
  else w.animState = 'idle';

  let petBounce = 0;
  let petTilt = 0;
  let coolLean = 0;
  let coolShiver = 0;
  if (settings.animReactions) {
    if (w.petAnimTimer > 0) {
      const p = w.petAnimTimer;
      petBounce = Math.abs(Math.sin(p * 14)) * 0.11 * amp * Math.min(1, p * 2);
      petTilt = Math.sin(p * 12) * 0.14 * amp;
    }
    if (w.coolAnimTimer > 0) {
      const c = w.coolAnimTimer;
      coolLean = -0.18 * amp * Math.min(1, c * 2);
      coolShiver = Math.sin(c * 38) * 0.09 * amp * Math.min(1, c * 2);
    }
  }

  let stride = 0;
  if (settings.animWalkLegs) {
    stride = Math.sin(w.walkPhase) * 0.56 * moveFactor * amp;
    const kneeL = Math.max(0, Math.cos(w.walkPhase)) * 0.54 * moveFactor * amp + 0.03 * (1 - moveFactor);
    const kneeR = Math.max(0, -Math.cos(w.walkPhase)) * 0.54 * moveFactor * amp + 0.03 * (1 - moveFactor);
    const walkBob = Math.abs(Math.sin(w.walkPhase)) * 0.055 * moveFactor * amp;
    const hipSway = Math.sin(w.walkPhase) * 0.035 * moveFactor * amp;
    const hipYaw = Math.sin(w.walkPhase) * 0.06 * moveFactor * amp;
    rig.pelvis.position.y = dampValue(rig.pelvis.position.y, basePelvisY + walkBob + petBounce, 16, dt);
    dampRot(rig.pelvis, 0, hipYaw, hipSway, 14, dt);
    dampRot(rig.legL, -stride, 0, 0.02 * amp, 15, dt);
    dampRot(rig.legR, stride, 0, -0.02 * amp, 15, dt);
    dampRot(rig.shinL, kneeL, 0, 0, 15, dt);
    dampRot(rig.shinR, kneeR, 0, 0, 15, dt);
  } else {
    rig.pelvis.position.y = dampValue(rig.pelvis.position.y, basePelvisY + petBounce, 12, dt);
    dampRot(rig.pelvis, 0, 0, 0, 12, dt);
    dampRot(rig.legL, 0, 0, 0, 12, dt);
    dampRot(rig.legR, 0, 0, 0, 12, dt);
    dampRot(rig.shinL, 0, 0, 0, 12, dt);
    dampRot(rig.shinR, 0, 0, 0, 12, dt);
  }

  if (settings.animTorsoBreath) {
    const breath = Math.sin(w.idlePhase * 1.85 + w.phaseOffset) * 0.028 * amp;
    const walkLean = 0.07 * moveFactor * amp;
    const torsoTwist = -Math.sin(w.walkPhase) * 0.08 * moveFactor * amp;
    dampRot(rig.torso, breath + walkLean + coolLean, torsoTwist, coolShiver, 12, dt);
    if (rig.curves && rig.curves.userData.basePos) {
      const curveBounce = Math.sin(w.walkPhase * 2 - 0.65) * 0.016 * moveFactor * amp + breath * 0.35;
      rig.curves.position.y = dampValue(rig.curves.position.y, rig.curves.userData.basePos.y + curveBounce, 14, dt);
      dampRot(rig.curves, -breath * 0.7, 0, 0, 12, dt);
    }
  } else {
    dampRot(rig.torso, coolLean, 0, coolShiver, 12, dt);
    if (rig.curves && rig.curves.userData.basePos) {
      rig.curves.position.y = dampValue(rig.curves.position.y, rig.curves.userData.basePos.y, 12, dt);
      dampRot(rig.curves, 0, 0, 0, 12, dt);
    }
  }

  if (settings.animArms) {
    const idleArm = Math.sin(w.idlePhase * 1.3 + w.phaseOffset) * 0.03 * amp;
    let armLX = stride * 0.88 + idleArm;
    let armRX = -stride * 0.88 - idleArm;
    let armLZ = 0.06 * amp + Math.abs(idleArm) * 0.4;
    let armRZ = -0.06 * amp - Math.abs(idleArm) * 0.4;
    if (distToPlayer < 4.5 && moveFactor < 0.15 && w.coolAnimTimer <= 0) {
      armRX = -0.95 * amp;
      armRZ = -0.25 * amp + Math.sin(w.idlePhase * 5.2) * 0.18 * amp;
    }
    if (w.petAnimTimer > 0 && settings.animReactions) {
      armLX -= 0.38 * amp * Math.min(1, w.petAnimTimer * 2);
      armRX -= 0.38 * amp * Math.min(1, w.petAnimTimer * 2);
    }
    if (w.coolAnimTimer > 0 && settings.animReactions) {
      armLX = -0.65 * amp;
      armRX = -0.65 * amp;
    }
    dampRot(rig.armL, armLX, 0, armLZ, 12, dt);
    dampRot(rig.armR, armRX, 0, armRZ, 12, dt);
    dampRot(rig.forearmL, -0.18 * amp - Math.max(0, -armLX) * 0.35, 0, 0, 12, dt);
    dampRot(rig.forearmR, -0.18 * amp - Math.max(0, -armRX) * 0.35, 0, 0, 12, dt);
  } else {
    dampRot(rig.armL, 0, 0, 0, 12, dt);
    dampRot(rig.armR, 0, 0, 0, 12, dt);
    dampRot(rig.forearmL, 0, 0, 0, 12, dt);
    dampRot(rig.forearmR, 0, 0, 0, 12, dt);
  }

  if (settings.animHeadLook) {
    let headYaw = Math.sin(w.idlePhase * 0.65 + w.phaseOffset) * 0.22 * amp;
    let headPitch = Math.sin(w.idlePhase * 1.1) * 0.04 * amp;
    if (distToPlayer < 8.5) {
      const toPlayer = new THREE.Vector3().subVectors(camera.position, w.pivot.position);
      const targetWorldYaw = Math.atan2(toPlayer.x, toPlayer.z);
      const modelFacing = w.pivot.rotation.y + w.modelWrapper.rotation.y;
      let relYaw = targetWorldYaw - modelFacing;
      while (relYaw > Math.PI) relYaw -= Math.PI * 2;
      while (relYaw < -Math.PI) relYaw += Math.PI * 2;
      headYaw = THREE.MathUtils.clamp(relYaw, -0.78, 0.78);
      const dy = camera.position.y - (w.height * 0.84);
      const horiz = Math.hypot(toPlayer.x, toPlayer.z);
      headPitch = THREE.MathUtils.clamp(-Math.atan2(dy, Math.max(horiz, 0.5)), -0.35, 0.35);
    }
    const talkNod = (w.talkNodTimer > 0 && settings.animReactions)
      ? Math.sin(w.talkNodTimer * 14) * 0.16 * amp
      : 0;
    dampRot(rig.head, headPitch + talkNod, headYaw, petTilt, 9, dt);
  } else {
    dampRot(rig.head, 0, 0, petTilt, 10, dt);
  }
}

export function updateWalkersAI(dt) {
  for (const w of walkers) {
    if (w.talkCooldown > 0) w.talkCooldown -= dt;
    if (w.petSoundCooldown > 0) w.petSoundCooldown -= dt;
    if (w.coolCooldown > 0) w.coolCooldown -= dt;

    if (!w.sleepingBed) {
      let goal = w.targetPos;
      let speed = 2.0;
      if (w.following) {
        const toPlayer = new THREE.Vector3().subVectors(camera.position, w.pivot.position);
        toPlayer.y = 0;
        const distP = toPlayer.length();
        if (distP > 2.6) {
          goal = camera.position.clone();
          speed = distP > 6.5 ? 3.8 : 2.9;
        } else {
          goal = null;
        }
      } else {
        if (w.pivot.position.distanceTo(w.targetPos) < 0.7) {
          w.waitTimer -= dt;
          if (w.waitTimer <= 0) {
            w.targetPos.set((Math.random() - 0.5) * 44, 0, (Math.random() - 0.5) * 44);
            w.waitTimer = 1.5 + Math.random() * 2.5;
          }
          goal = null;
        }
      }

      if (goal) {
        const dx = goal.x - w.pivot.position.x;
        const dz = goal.z - w.pivot.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.15) {
          let dirAngle = Math.atan2(dx, dz);
          if (w.detourTimer > 0) {
            w.detourTimer -= dt;
            dirAngle += w.detourAngle;
          }
          const step = Math.min(dist, speed * dt);
          const nx = w.pivot.position.x + Math.sin(dirAngle) * step;
          const nz = w.pivot.position.z + Math.cos(dirAngle) * step;
          if (!isBlockedAt(nx, 0, nz, 0.38, 1.9)) {
            w.pivot.position.x = nx;
            w.pivot.position.z = nz;
            w.moveSpeed = speed;
            const diff = ((dirAngle - w.pivot.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            w.pivot.rotation.y += diff * Math.min(1, dt * 8);
          } else {
            w.moveSpeed = 0;
            if (w.following) {
              w.detourAngle = (Math.random() > 0.5 ? 1 : -1) * (Math.PI * 0.48);
              w.detourTimer = 0.65;
            } else {
              w.targetPos.set((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40);
            }
          }
        } else {
          w.moveSpeed = 0;
        }
      } else {
        w.moveSpeed = 0;
      }
    } else {
      w.moveSpeed = 0;
    }

    updateNpcProceduralAnimation(w, dt);
  }
}

export function applySoftSeparation() {
  const minSep = 0.95;
  for (let i = 0; i < walkers.length; i++) {
    const a = walkers[i];
    if (a.sleepingBed) continue;
    for (let j = i + 1; j < walkers.length; j++) {
      const b = walkers[j];
      if (b.sleepingBed) continue;
      const dx = a.pivot.position.x - b.pivot.position.x;
      const dz = a.pivot.position.z - b.pivot.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < minSep) {
        const push = (minSep - d) * 0.5;
        const nx = dx / d, nz = dz / d;
        if (!isBlockedAt(a.pivot.position.x + nx * push, 0, a.pivot.position.z + nz * push, 0.35, 1.9)) {
          a.pivot.position.x += nx * push;
          a.pivot.position.z += nz * push;
        }
        if (!isBlockedAt(b.pivot.position.x - nx * push, 0, b.pivot.position.z - nz * push, 0.35, 1.9)) {
          b.pivot.position.x -= nx * push;
          b.pivot.position.z -= nz * push;
        }
      }
    }
    const pdx = a.pivot.position.x - camera.position.x;
    const pdz = a.pivot.position.z - camera.position.z;
    const pd = Math.hypot(pdx, pdz);
    if (pd > 0.001 && pd < 0.85) {
      const push = 0.85 - pd;
      const nx = pdx / pd, nz = pdz / pd;
      if (!isBlockedAt(a.pivot.position.x + nx * push, 0, a.pivot.position.z + nz * push, 0.35, 1.9)) {
        a.pivot.position.x += nx * push;
        a.pivot.position.z += nz * push;
      }
    }
  }
}

export function addBondPoints(w, pts, reason = '') {
  const oldLevel = w.bondLevel;
  w.bondPoints += pts;
  w.bondLevel = 1 + Math.floor(w.bondPoints / BOND_STEP);
  if (w.bondLevel > oldLevel) {
    playLevelUpSound();
    showToast(`${w.name}: новый уровень дружбы — Ур. ${w.bondLevel}!`);
  } else if (reason) {
    showToast(`${w.name}: ${reason}`);
  }
  if (w.nameplateEl) {
    const lvlSpan = w.nameplateEl.querySelector('.np-lvl');
    if (lvlSpan) lvlSpan.textContent = `Ур. ${w.bondLevel}`;
  }
  hooks.onStatusChange();
}

export function petWalker(w, amount = BOND_POINTS_PET, extGain = 1.25) {
  w.petAnimTimer = 0.95;
  addBondPoints(w, amount);
  hooks.onChargeExtinguisher(extGain);
  if (w.petSoundCooldown <= 0) {
    playPetSound();
    spawnHearts(w.pivot.position, 2);
    w.petSoundCooldown = 0.45;
  }
}

export function applyCoolHitToWalker(w, hitPoint) {
  w.coolAnimTimer = 0.85;
  if (w.coolCooldown <= 0) {
    spawnSteamBurst(hitPoint || w.pivot.position, 6);
    spawnHearts(w.pivot.position, 3);
    addBondPoints(w, BOND_POINTS_COOL, 'освежилась(-ся) пеной! +20 дружбы');
    playPetSound();
    w.coolCooldown = 0.9;
  }
}

export function putNpcOnBed(w, bed) {
  if (w.sleepingBed) w.sleepingBed.occupant = null;
  w.sleepingBed = bed;
  bed.occupant = w;
  w.following = false;
  w.pivot.position.set(bed.sleepPos.x, bed.sleepPos.y + 0.14, bed.sleepPos.z);
  w.pivot.rotation.set(-Math.PI / 2, bed.rotY, 0, 'YXZ');
  w.modelWrapper.position.set(0, -1.0, 0);
  showToast(`${w.name} отдыхает на кровати`);
  hooks.onStatusChange();
}

export function wakeNpcFromBed(w) {
  if (!w.sleepingBed) return;
  const b = w.sleepingBed;
  b.occupant = null;
  w.sleepingBed = null;
  w.pivot.rotation.set(0, 0, 0, 'YXZ');
  w.modelWrapper.position.set(0, 0, 0);
  w.pivot.position.set(b.center.x - 1.2, 0, b.center.z);
  if (isBlockedAt(w.pivot.position.x, 0, w.pivot.position.z)) {
    w.pivot.position.set(b.center.x, 0, b.center.z + 1.6);
  }
  showToast(`${w.name} проснулся(-ась)`);
  hooks.onStatusChange();
}

// ==================== ЖИВОТНЫЕ (ОВЦЫ И СВИНЬИ) ====================
export const animals = [];
const critterGeoCache = {
  sheepBody: new THREE.BoxGeometry(0.95, 0.78, 1.3),
  sheepHead: new THREE.BoxGeometry(0.62, 0.58, 0.62),
  sheepLeg: new THREE.BoxGeometry(0.24, 0.52, 0.24),
  pigBody: new THREE.BoxGeometry(0.9, 0.68, 1.25),
  pigHead: new THREE.BoxGeometry(0.64, 0.62, 0.62),
  pigSnout: new THREE.BoxGeometry(0.32, 0.24, 0.16),
  pigLeg: new THREE.BoxGeometry(0.24, 0.44, 0.24)
};
const critterMats = {
  wool: new THREE.MeshLambertMaterial({ color: 0xf4f4f0 }),
  skin: new THREE.MeshLambertMaterial({ color: 0xf4ccb2 }),
  pink: new THREE.MeshLambertMaterial({ color: 0xf49cab }),
  snout: new THREE.MeshLambertMaterial({ color: 0xf7b9c4 })
};

function createCritter(type, x, z) {
  const g = new THREE.Group();
  const legs = [];
  let headObj = null;
  if (type === 'sheep') {
    const body = new THREE.Mesh(critterGeoCache.sheepBody, critterMats.wool);
    body.position.y = 0.72;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const head = new THREE.Mesh(critterGeoCache.sheepHead, critterMats.skin);
    head.position.set(0, 0.96, 0.72);
    head.castShadow = true;
    head.receiveShadow = true;
    g.add(head);
    headObj = head;
    [[-0.28, -0.4], [0.28, -0.4], [-0.28, 0.4], [0.28, 0.4]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(critterGeoCache.sheepLeg, critterMats.skin);
      leg.position.set(lx, 0.26, lz);
      leg.castShadow = true;
      g.add(leg);
      legs.push(leg);
    });
  } else {
    const body = new THREE.Mesh(critterGeoCache.pigBody, critterMats.pink);
    body.position.y = 0.62;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const head = new THREE.Mesh(critterGeoCache.pigHead, critterMats.pink);
    head.position.set(0, 0.78, 0.72);
    head.castShadow = true;
    head.receiveShadow = true;
    g.add(head);
    headObj = head;
    const snout = new THREE.Mesh(critterGeoCache.pigSnout, critterMats.snout);
    snout.position.set(0, -0.06, 0.36);
    head.add(snout);
    [[-0.26, -0.38], [0.26, -0.38], [-0.26, 0.38], [0.26, 0.38]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(critterGeoCache.pigLeg, critterMats.pink);
      leg.position.set(lx, 0.22, lz);
      leg.castShadow = true;
      g.add(leg);
      legs.push(leg);
    });
  }
  g.position.set(x, 0, z);
  scene.add(g);
  animals.push({
    type,
    name: type === 'sheep' ? 'Овечка' : 'Свинка',
    group: g,
    legs,
    head: headObj,
    target: new THREE.Vector3(x + 2, 0, z + 2),
    wait: Math.random() * 2,
    phase: Math.random() * Math.PI * 2,
    coolSoundCooldown: 0,
    hopTimer: 0
  });
}

export function initAnimals() {
  createCritter('sheep', -7, 6);
  createCritter('sheep', 8, -5);
  createCritter('sheep', -18, -4);
  createCritter('pig', 6, 10);
  createCritter('pig', -9, -18);
  createCritter('pig', 18, 2);
}

export function petAnimal(a) {
  a.hopTimer = 0.45;
  playAnimalSound(a.type);
  spawnHearts(a.group.position, 3);
}

export function applyCoolHitToAnimal(a, hitPoint) {
  a.hopTimer = 0.45;
  if (a.coolSoundCooldown <= 0) {
    spawnSteamBurst(hitPoint || a.group.position, 4);
    playAnimalSound(a.type);
    a.coolSoundCooldown = 0.85;
  }
}

export function updateAnimals(dt, now) {
  for (const a of animals) {
    if (a.coolSoundCooldown > 0) a.coolSoundCooldown -= dt;
    if (a.hopTimer > 0) a.hopTimer = Math.max(0, a.hopTimer - dt);

    const d = a.group.position.distanceTo(a.target);
    let moving = false;
    if (d > 0.35) {
      moving = true;
      const dx = a.target.x - a.group.position.x;
      const dz = a.target.z - a.group.position.z;
      const ang = Math.atan2(dx, dz);
      const step = Math.min(d, 1.45 * dt);
      const nx = a.group.position.x + Math.sin(ang) * step;
      const nz = a.group.position.z + Math.cos(ang) * step;
      if (!isBlockedAt(nx, 0, nz, 0.45, 1.1)) {
        a.group.position.x = nx;
        a.group.position.z = nz;
        a.group.rotation.y = ang;
      } else {
        a.target.set((Math.random() - 0.5) * 46, 0, (Math.random() - 0.5) * 46);
      }
    } else {
      a.wait -= dt;
      if (a.wait <= 0) {
        a.target.set((Math.random() - 0.5) * 46, 0, (Math.random() - 0.5) * 46);
        a.wait = 2 + Math.random() * 4;
      }
    }

    if (settings.animAnimals) {
      if (moving) a.phase += dt * 7 * settings.animSpeed;
      const legSw = moving ? Math.sin(a.phase) * 0.45 * settings.animIntensity : 0;
      a.legs.forEach((leg, idx) => {
        leg.rotation.x = (idx % 2 === 0 ? legSw : -legSw);
      });
      if (a.head) {
        a.head.rotation.x = Math.sin(now * 0.002 + a.phase) * 0.06 * settings.animIntensity;
      }
      a.group.position.y = a.hopTimer > 0 ? Math.sin((a.hopTimer / 0.45) * Math.PI) * 0.25 : 0;
    } else {
      a.legs.forEach((leg) => { leg.rotation.x = 0; });
      if (a.head) a.head.rotation.x = 0;
      a.group.position.y = 0;
    }
  }
}