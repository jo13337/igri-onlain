import {tailor} from './outfits.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  NPC_CONFIGS, BOND_STEP, BOND_POINTS_PET, BOND_POINTS_COOL,
  settings, scene, camera, showToast,
  sound,sceneSound,playPetSound, playLevelUpSound, playAnimalSound,
  playChewSound, playBurnSound
} from './engine.js';
import { isBlockedAt, spawnHearts, spawnSteamBurst } from './world.js';
import { THRUST_CONFIG } from './motion.js';
import {
  dampValue, dampRot, classifyMeshPart, updateNpcAnimations, triggerNpcAnimation
} from './animations.js';
export { dampValue, dampRot, triggerNpcAnimation };

// ==================== РИТУАЛ: НАСТРОЙКИ ПОДХОДА ====================
// Дистанция, на которой NPC останавливается перед игроком (в метрах).
// Меняй это значение, если хочешь ближе/дальше.
const RITUAL_APPROACH_DIST = 1.63;
// Порог остановки «доехал до цели» (в метрах) — чуть меньше, чтобы не дрожал.
const RITUAL_APPROACH_STOP_EPS = 0.018;
// Минимальный зазор при упоре в стену (в метрах).
const RITUAL_APPROACH_MIN_DIST = 0.5;
// Радиус коллизии NPC во время подхода (чтобы мог подойти вплотную).
const RITUAL_APPROACH_RADIUS = 0.32;
// Скорость подхода (м/с) и дистанция плавного торможения (м).
const RITUAL_APPROACH_SPEED = 3.6;
const RITUAL_APPROACH_SLOWDOWN = 0.7;
// Таймаут подхода — если не дошёл за N секунд, отменяем подход.
const RITUAL_APPROACH_TIMEOUT = 4.0;

// ==================== ПРОЦЕДУРНЫЙ РИГ (JENNY & CHEL) =====================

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
  // GLTFLoader preserves the exporter's numeric suffix. Capture the bounds
  // before reparenting and batching remove the original node hierarchy.
  const contactBounds = new THREE.Box3();
  let contactName = null;
  const namedSlotsFound = new Set();
  const expr = {
    blush: [], heart: [],
    openL: [], openR: [], closedL: [], closedR: [],
    browL: [], browR: [],
    mouthNormal: [], mouthWideSmug: [], mouthSmug: [],
    mouthHappy: [], mouthWorried: [], mouthSurprised: [], mouthDown: []
  };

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
      const cls = classifyMeshPart(obj);
      for (let parent = obj; parent; parent = parent.parent) {
        if (/^vagina(_\d+)?$/i.test(parent.name)) {
          contactName = parent.name;
          contactBounds.union(mb);
          cls.slot = 'hip';
          break;
        }
      }
      if (cls.exprTag === 'hiddenExtra') {
        obj.visible = false;
      } else if (cls.exprTag && expr[cls.exprTag]) {
        expr[cls.exprTag].push(obj);
      }
      if (cls.named && cls.slot !== 'torso') namedSlotsFound.add(cls.slot);
      meshes.push({ mesh: obj, box: mb, center, slot: cls.slot, wasNamed: cls.named });
    }
  });

  [...expr.blush, ...expr.heart, ...expr.closedL, ...expr.closedR,
   ...expr.mouthWideSmug, ...expr.mouthSmug, ...expr.mouthHappy,
   ...expr.mouthWorried, ...expr.mouthSurprised, ...expr.mouthDown].forEach((m) => {
    m.visible = false;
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

  const makePivot = (parent, box, worldPos) => {
    if (!box) return null;
    const p = new THREE.Group();
    parent.add(p);
    setPivotWorldPos(p, parent, worldPos || box.getCenter(new THREE.Vector3()));
    return p;
  };

  const rigRoot = new THREE.Group();
  rigRoot.name = 'ProceduralRigRoot';

  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, legTopY, 0);
  pelvisPivot.userData.baseY = legTopY;
  rigRoot.add(pelvisPivot);

  const hipPivot = makePivot(pelvisPivot, slotBoxes.hip, new THREE.Vector3(torsoCenter.x, legTopY, torsoCenter.z)) || new THREE.Group();
  if (!hipPivot.parent) pelvisPivot.add(hipPivot);

  const hipbendPivot = makePivot(pelvisPivot, slotBoxes.hipbend, new THREE.Vector3(torsoCenter.x, legTopY + 0.04 * H, torsoCenter.z)) || new THREE.Group();
  if (!hipbendPivot.parent) pelvisPivot.add(hipbendPivot);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0, 0);
  pelvisPivot.add(torsoPivot);

  const upperBodyLPivot = makePivot(torsoPivot, slotBoxes.upperBodyL);
  const upperBodyRPivot = makePivot(torsoPivot, slotBoxes.upperBodyR);

  const boobLPivot = makePivot(torsoPivot, slotBoxes.boobL, slotBoxes.boobL ? new THREE.Vector3(slotBoxes.boobL.getCenter(new THREE.Vector3()).x, slotBoxes.boobL.max.y - 0.02, slotBoxes.boobL.getCenter(new THREE.Vector3()).z) : null);
  const boobRPivot = makePivot(torsoPivot, slotBoxes.boobR, slotBoxes.boobR ? new THREE.Vector3(slotBoxes.boobR.getCenter(new THREE.Vector3()).x, slotBoxes.boobR.max.y - 0.02, slotBoxes.boobR.getCenter(new THREE.Vector3()).z) : null);

  const cheekLPivot = makePivot(hipPivot, slotBoxes.cheekL);
  const cheekRPivot = makePivot(hipPivot, slotBoxes.cheekR);

  let neckPivot = null;
  if (slotBoxes.neck) {
    const nb = slotBoxes.neck;
    neckPivot = makePivot(torsoPivot, nb, new THREE.Vector3(torsoCenter.x, nb.min.y + 0.02, torsoCenter.z));
  }
  const headParent = neckPivot || torsoPivot;

  let headPivot = null;
  if (slotBoxes.head) {
    const hb = slotBoxes.head;
    headPivot = makePivot(headParent, hb, new THREE.Vector3(torsoCenter.x, hb.min.y + 0.03, torsoCenter.z));
  }
  const hairParent = headPivot || headParent;

  let hairPivot = null;
  if (slotBoxes.hair) {
    const hb = slotBoxes.hair;
    const hc = hb.getCenter(new THREE.Vector3());
    hairPivot = makePivot(hairParent, hb, new THREE.Vector3(hc.x, hb.max.y - 0.04, hc.z));
  }
  let hairBackPivot = null;
  if (slotBoxes.hairBack) {
    const hb = slotBoxes.hairBack;
    const hc = hb.getCenter(new THREE.Vector3());
    hairBackPivot = makePivot(hairParent, hb, new THREE.Vector3(hc.x, hb.max.y - 0.04, hc.z));
  }

  const makeArm = (armSlot, forearmSlot, sideSign) => {
    const ab = slotBoxes[armSlot];
    const fb = slotBoxes[forearmSlot];
    if (!ab && !fb) return { arm: null, forearm: null };
    const box = ab || fb;
    const shoulderX = sideSign > 0
      ? Math.max(box.min.x + 0.05, 0.14 * H)
      : Math.min(box.max.x - 0.05, -0.14 * H);
    const shoulderY = Math.min(box.max.y - 0.05, torsoCenter.y + 0.22 * H);
    const armPivot = makePivot(torsoPivot, box, new THREE.Vector3(shoulderX, shoulderY, torsoCenter.z));
    let forearmPivot = null;
    if (fb) {
      const fc = fb.getCenter(new THREE.Vector3());
      forearmPivot = makePivot(armPivot, fb, new THREE.Vector3(fc.x, fb.max.y - 0.03, torsoCenter.z));
    }
    return { arm: armPivot, forearm: forearmPivot };
  };

  const { arm: armLPivot, forearm: forearmLPivot } = makeArm('armL', 'forearmL', +1);
  const { arm: armRPivot, forearm: forearmRPivot } = makeArm('armR', 'forearmR', -1);

  const makeLeg = (legSlot, kneeSlot, shinSlot, curvesSlot, defaultX) => {
    const lb = slotBoxes[legSlot];
    const kb = slotBoxes[kneeSlot];
    const sb = slotBoxes[shinSlot];
    const cb = slotBoxes[curvesSlot];
    if (!lb && !sb && !kb && !cb) return { leg: null, knee: null, shin: null, curves: null };
    const topBox = lb || cb || kb || sb;
    const lc = topBox.getCenter(new THREE.Vector3());
    const legPivot = makePivot(pelvisPivot, topBox, new THREE.Vector3(lb ? lc.x : defaultX, topBox.max.y - 0.02, torsoCenter.z));

    let kneePivot = null;
    if (kb) {
      const kc = kb.getCenter(new THREE.Vector3());
      kneePivot = makePivot(legPivot, kb, new THREE.Vector3(kc.x, kc.y, torsoCenter.z));
    }
    let shinPivot = null;
    if (sb) {
      const sc = sb.getCenter(new THREE.Vector3());
      shinPivot = makePivot(legPivot, sb, new THREE.Vector3(sc.x, sb.max.y - 0.02, torsoCenter.z));
    }
    let curvesPivot = null;
    if (cb) {
      curvesPivot = makePivot(legPivot, cb);
      curvesPivot.userData.basePos = curvesPivot.position.clone();
    }
    return { leg: legPivot, knee: kneePivot, shin: shinPivot, curves: curvesPivot };
  };

  const { leg: legLPivot, knee: kneeLPivot, shin: shinLPivot, curves: curvesLPivot } = makeLeg('legL', 'kneeL', 'shinL', 'curvesL', 0.12 * H);
  const { leg: legRPivot, knee: kneeRPivot, shin: shinRPivot, curves: curvesRPivot } = makeLeg('legR', 'kneeR', 'shinR', 'curvesR', -0.12 * H);

  rigRoot.updateMatrixWorld(true);

  let headOffsetGroup = null;
  if (headPivot && headRotY) {
    headOffsetGroup = new THREE.Group();
    headPivot.add(headOffsetGroup);
  }

  const slotTargets = {
    torso: torsoPivot,
    hip: hipPivot,
    hipbend: hipbendPivot,
    upperBodyL: upperBodyLPivot || torsoPivot,
    upperBodyR: upperBodyRPivot || torsoPivot,
    boobL: boobLPivot || torsoPivot,
    boobR: boobRPivot || torsoPivot,
    cheekL: cheekLPivot || hipPivot,
    cheekR: cheekRPivot || hipPivot,
    neck: neckPivot || torsoPivot,
    head: headOffsetGroup || headPivot || torsoPivot,
    hair: hairPivot || headOffsetGroup || headPivot || torsoPivot,
    hairBack: hairBackPivot || headOffsetGroup || headPivot || torsoPivot,
    armL: armLPivot || torsoPivot,
    armR: armRPivot || torsoPivot,
    forearmL: forearmLPivot || armLPivot || torsoPivot,
    forearmR: forearmRPivot || armRPivot || torsoPivot,
    legL: legLPivot || pelvisPivot,
    legR: legRPivot || pelvisPivot,
    kneeL: kneeLPivot || legLPivot || pelvisPivot,
    kneeR: kneeRPivot || legRPivot || pelvisPivot,
    shinL: shinLPivot || legLPivot || pelvisPivot,
    shinR: shinRPivot || legRPivot || pelvisPivot,
    curvesL: curvesLPivot || legLPivot || pelvisPivot,
    curvesR: curvesRPivot || legRPivot || pelvisPivot
  };

  for (const item of meshes) {
    const target = slotTargets[item.slot] || torsoPivot;
    target.attach(item.mesh);
  }

  // The expression planes in both GLBs sit just inside the face.
  for (const [tag,parts] of Object.entries(expr)) {
    if (tag.startsWith('mouth') || tag.startsWith('closed')) {
      for(const mesh of parts)mesh.position.z+=.034*H;
    }
  }
  if (headOffsetGroup) {
    headOffsetGroup.rotation.y = headRotY;
  }

  // Объединяем только неподвижные относительно одного сустава детали.
  const expressions = new Set(Object.values(expr).flat());
  const batches = new Map();
  for (const {mesh} of meshes) {
    if (!mesh.visible || expressions.has(mesh) || mesh.isSkinnedMesh || mesh.morphTargetInfluences ||
        mesh.children.length || Array.isArray(mesh.material) || mesh.matrix.determinant() <= 0) continue;
    const key = [mesh.parent.id, mesh.material.id, !!mesh.geometry.index, ...Object.keys(mesh.geometry.attributes)].join('/');
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
  }
  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const geometry = mergeGeometries(parts.map(m => m.geometry.clone().applyMatrix4(m.matrix)));
    if (!geometry) continue;
    const combined = new THREE.Mesh(geometry, parts[0].material);
    combined.castShadow = combined.receiveShadow = true;
    parts[0].parent.add(combined);
    for (const part of parts) part.removeFromParent();
  }

  let lipMotion=null;
  const mouth=expr.mouthSurprised[0];
  if(mouth){
    mouth.updateMatrix();
    lipMotion=new THREE.Group();
    mouth.parent.add(lipMotion);
    mouth.geometry.computeBoundingBox();
    mouth.geometry.boundingBox.getCenter(lipMotion.position).applyMatrix4(mouth.matrix);
    lipMotion.attach(mouth);
  }

  let bedTarget = null;
  if (!contactBounds.isEmpty()) {
    bedTarget = new THREE.Object3D();
    bedTarget.name = contactName;
    hipPivot.add(bedTarget);
    setPivotWorldPos(bedTarget, hipPivot, contactBounds.getCenter(new THREE.Vector3()));
  }
  return {
    bedTarget, lipMotion,
    root: rigRoot,
    pelvis: pelvisPivot,
    hip: hipPivot,
    hipbend: hipbendPivot,
    torso: torsoPivot,
    upperBodyL: upperBodyLPivot,
    upperBodyR: upperBodyRPivot,
    boobL: boobLPivot,
    boobR: boobRPivot,
    cheekL: cheekLPivot,
    cheekR: cheekRPivot,
    neck: neckPivot,
    head: headPivot,
    hair: hairPivot,
    hairBack: hairBackPivot,
    armL: armLPivot,
    armR: armRPivot,
    forearmL: forearmLPivot,
    forearmR: forearmRPivot,
    legL: legLPivot,
    legR: legRPivot,
    kneeL: kneeLPivot,
    kneeR: kneeRPivot,
    shinL: shinLPivot,
    shinR: shinRPivot,
    curvesL: curvesLPivot,
    curvesR: curvesRPivot,
    expr,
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
  onChargeExtinguisher: () => {},
  onResetExtinguisher: () => {},
  getExtinguisherCharge: () => 999,
  onCleaningStart: () => {},
  onCleaningEnd: () => {}
};

export function setEntityHooks(newHooks) {
  Object.assign(hooks, newHooks);
}

export function applyModelFacing() {
  const flip = settings.flipModelFacing ? Math.PI : 0;
  for (const w of walkers) {
    if (w.modelWrapper) {
      const sleepFlip = (w.sleepingBed && w.sleepPose === 'front') ? Math.PI : 0;
      w.modelWrapper.rotation.y = w.basePivotRotY + flip + sleepFlip;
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
      sleepPose: 'back',
      bondPoints: 0,
      bondLevel: 1,
      talkCooldown: 0,
      petSoundCooldown: 0,
      coolCooldown: 0,
      petAnimTimer: 0,
      coolAnimTimer: 0,
      talkNodTimer: 0,
      isTalking: false,
      forcedAnim: null,
      forcedAnimTimer: 0,
      detourAngle: 0,
      detourTimer: 0,
      // Fire & Ice ритуал — фазы
      cleaningArm: false,
      cleaningPhase: null,
      cleaningTimer: 0,
      cleaningKneelTimer: 0,
      cleaningPullingTimer: 0,
      cleaningCooldownTimer: 0,
      cleaningProgress: 0,
      cleaningBurnLevel: 0,
      cleaningCharge: 0,
      cleaningThrustCount: 0,
      cleaningThrustAnimTimer: 0,
      cleaningFxTimer: 0,
      cleaningTargetPos: null,
      cleaningApproachTimer: 0,
      lockedPlayerYaw: undefined
    };
    walkers.push(walker);

    gltfLoader.load(
      cfg.file,
      (gltf) => {
        const rig = buildProceduralRig(gltf.scene, cfg.targetHeight, cfg.headRotY || 0, cfg.modelRotY || 0);
        tailor(rig,cfg.id);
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

// ==================== FIRE & ICE RITUAL ====================
export function getCleaningWalker() {
  return walkers.find((w) => w.cleaningArm) || null;
}

export function isAnyNpcCleaning() {
  return walkers.some((w) => w.cleaningArm);
}

export function startArmCleaning(w) {
  if (!settings.mutationThirdArm) {
    showToast('Третья рука-мутация отключена в настройках');
    return false;
  }
  if (!w || isAnyNpcCleaning() || w.sceneAction) return false;
  if (w.sleepingBed) wakeNpcFromBed(w);

  // Сброс всех полей ритуала
  w.wasFollowing = w.following;
  w.cleaningArm = true;
  w.cleaningPhase = 'approaching';
  w.cleaningTimer = 0;
  w.cleaningKneelTimer = 0;
  w.cleaningPullingTimer = 0;
  w.cleaningCooldownTimer = 0;
  w.cleaningProgress = 0;
  w.cleaningBurnLevel = 0;
  w.cleaningCharge = 0;
  w.cleaningQueued = false;
  w.cleaningThrustCount = 0;
  w.cleaningThrustAnimTimer = 0;
  w.cleaningFxTimer = 0;
  w.cleaningApproachTimer = 0;
  w.isTalking = false;
  w.following = false;
  w.moveSpeed = 0;
  w.forcedAnim = null;
  w.forcedAnimTimer = 0;



  // Целевая точка: RITUAL_APPROACH_DIST м впереди игрока (по горизонтали)
  const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
  const yaw = euler.y;
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  let targetDist = RITUAL_APPROACH_DIST;
  // Понижаем дистанцию, если впереди стена/препятствие
  for (let i = 0; i < 6; i++) {
    const testPos = camera.position.clone().addScaledVector(fwd, targetDist);
    if (!isBlockedAt(testPos.x, 0, testPos.z, RITUAL_APPROACH_RADIUS + 0.03, 1.9)) break;
    targetDist = Math.max(RITUAL_APPROACH_MIN_DIST, targetDist - 0.15);
  }
  w.cleaningTargetPos = camera.position.clone().addScaledVector(fwd, targetDist);
  w.cleaningTargetPos.y = 0;

  if (isBlockedAt(w.cleaningTargetPos.x, 0, w.cleaningTargetPos.z, RITUAL_APPROACH_RADIUS, 1.9)) {
    stopArmCleaning(w);
    showToast('Здесь тесно. Повернитесь к свободному месту.');
    return false;
  }
  // Блокируем поворот камеры игрока
  w.lockedPlayerYaw = yaw;
  w.initialView = camera.quaternion.clone();
  w.initialEye = camera.position.clone();
  w.ritualMotion = {wide:false,zoom:0};

  sceneSound('mouth','start',w);
  hooks.onCleaningStart();
  showToast(`${w.name} подходит для ритуала...`);
  hooks.onStatusChange();
  return true;
}

export function ritualThrust(w) {
  if (!w || !w.cleaningArm || w.cleaningPhase !== 'thrusting') return false;
  if (w.cleaningThrustAnimTimer > 0) {
    if (w.cleaningThrustAnimTimer <= THRUST_CONFIG.duration * .5) w.cleaningQueued = true;
    return false;
  }
  w.cleaningQueued = false;
  if (w.cleaningCharge >= 500) return false;

  w.cleaningCharge = Math.min(500, w.cleaningCharge + 10);
  w.cleaningThrustCount++;
  w.cleaningThrustAnimTimer = THRUST_CONFIG.duration;

  hooks.onChargeExtinguisher(10);
  w.ritualMotion.reacted=false;
  sceneSound('mouth','thrust',w);

  if (w.cleaningCharge >= 500) {
    sceneSound('mouth','full',w);
    w.cleaningPhase = 'releasing';
    showToast(`${w.name}: Огнетушитель полон! Удерживай [Q] чтобы выпустить всё!`);
  }
  hooks.onStatusChange();
  return true;
}

export function stopArmCleaning(w, completed = false) {
  if (!w || !w.cleaningArm) return;
  sceneSound('mouth',completed?'finish':'cancel',w);
  w.following = w.wasFollowing;
  if(w.ritualMotion?.restTorso)w.rig.torso.position.copy(w.ritualMotion.restTorso);
  w.cleaningArm = false;
  w.cleaningPhase = null;
  w.cleaningTimer = 0;
  w.cleaningKneelTimer = 0;
  w.cleaningPullingTimer = 0;
  w.cleaningCooldownTimer = 0;
  w.cleaningProgress = 0;
  w.cleaningBurnLevel = 0;
  w.cleaningCharge = 0;
  w.cleaningQueued = false;
  w.cleaningThrustCount = 0;
  w.cleaningThrustAnimTimer = 0;
  w.cleaningFxTimer = 0;
  w.cleaningTargetPos = null;
  w.cleaningApproachTimer = 0;
  w.lockedPlayerYaw = undefined;
  if (w.initialView) camera.quaternion.copy(w.initialView);
  w.initialView = null;
  if(w.initialEye)camera.position.copy(w.initialEye);
  w.initialEye=null;
  w.ritualMotion=null;
  w.rig?.dress?.(!w.undressed);

  hooks.onCleaningEnd();

  if (completed) {

    addBondPoints(w, 80, 'ритуал завершён! +80 дружбы');
  } else {
    showToast(`${w.name} завершила сцену`);
  }
  hooks.onStatusChange();
}

// ==================== AI NPC ====================
export function updateWalkersAI(dt) {
  for (const w of walkers) {
    if (w.talkCooldown > 0) w.talkCooldown -= dt;
    if (w.petSoundCooldown > 0) w.petSoundCooldown -= dt;
    if (w.coolCooldown > 0) w.coolCooldown -= dt;

    if (w.cleaningArm) {
      // ========== РИТУАЛ FIRE & ICE (фазы) ==========
      w.moveSpeed = 0;
      w.cleaningTimer += dt;
      if (w.cleaningQueued && !w.cleaningThrustAnimTimer) ritualThrust(w);


      const cdx = w.initialEye.x - w.pivot.position.x;
      const cdz = w.initialEye.z - w.pivot.position.z;
      const distToPlayer = Math.hypot(cdx, cdz);

      const facePlayer = (speed = 8) => {
        if (distToPlayer > 0.15) {
          const targetYaw = Math.atan2(cdx, cdz);
          const diff = ((targetYaw - w.pivot.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          w.pivot.rotation.y += diff * Math.min(1, dt * speed);
        }
      };

      if (w.cleaningPhase === 'approaching') {
        w.cleaningApproachTimer += dt;
        const tx = w.cleaningTargetPos.x - w.pivot.position.x;
        const tz = w.cleaningTargetPos.z - w.pivot.position.z;
        const dist = Math.hypot(tx, tz);
        if (dist > RITUAL_APPROACH_STOP_EPS && w.cleaningApproachTimer < RITUAL_APPROACH_TIMEOUT) {
          const ang = Math.atan2(tx, tz);
          // Плавно тормозим у цели
          const slow = RITUAL_APPROACH_SLOWDOWN;
          const speedNow = dist < slow
            ? Math.max(0.8, RITUAL_APPROACH_SPEED * (dist / slow))
            : RITUAL_APPROACH_SPEED;
          const step = Math.min(dist, speedNow * dt);
          const nx = w.pivot.position.x + Math.sin(ang) * step;
          const nz = w.pivot.position.z + Math.cos(ang) * step;
          if (!isBlockedAt(nx, 0, nz, RITUAL_APPROACH_RADIUS, 1.9)) {
            w.pivot.position.x = nx;
            w.pivot.position.z = nz;
            w.moveSpeed = speedNow;
            const diff = ((ang - w.pivot.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            w.pivot.rotation.y += diff * Math.min(1, dt * 8);
          } else {
            // Обход препятствия
            const side = (w.id.charCodeAt(0) % 2 === 0) ? 1 : -1;
            const altAng = ang + side * Math.PI * 0.45;
            const n2x = w.pivot.position.x + Math.sin(altAng) * step;
            const n2z = w.pivot.position.z + Math.cos(altAng) * step;
            if (!isBlockedAt(n2x, 0, n2z, RITUAL_APPROACH_RADIUS, 1.9)) {
              w.pivot.position.x = n2x;
              w.pivot.position.z = n2z;
              w.moveSpeed = RITUAL_APPROACH_SPEED;
            }
          }
        } else {
          if (dist > RITUAL_APPROACH_STOP_EPS) {
            stopArmCleaning(w);
            showToast('Путь закрыт. Выберите свободное место.');
            continue;
          }
          hooks.onResetExtinguisher();
          sceneSound('mouth','kneel',w);
          w.cleaningPhase = 'kneeling';
          w.cleaningTimer = 0;
          w.cleaningKneelTimer = 0;
          facePlayer(100);
          showToast(`${w.name}: встаёт на колени перед тобой...`);
        }
      } else if (w.cleaningPhase === 'kneeling') {
        facePlayer(8);
        w.cleaningKneelTimer += dt;
        if (w.cleaningKneelTimer > 1.2) {
          sceneSound('mouth','ready',w);
          w.cleaningPhase = 'thrusting';
          showToast(`${w.name}: готова! Нажимай [Space] — толчок = +10 к огнетушителю!`);
        }
      } else if (w.cleaningPhase === 'thrusting') {
        facePlayer(8);
      } else if (w.cleaningPhase === 'releasing') {
        facePlayer(8);
        // Ждём, пока огнетушитель полностью не опустеет (игрок держит Q)
        const charge = hooks.getExtinguisherCharge();
        if (charge <= 0.01) {
          w.cleaningPhase = 'pulling';
          w.cleaningPullingTimer = 0;
          showToast(`${w.name}: вытаскиваю руку...`);
        }
      } else if (w.cleaningPhase === 'pulling') {
        facePlayer(8);
        w.cleaningPullingTimer += dt;
        if (w.cleaningPullingTimer > 1.5) {
          w.cleaningPhase = 'cooldown';
          w.cleaningCooldownTimer = 3;
          showToast(`${w.name}: ритуал почти завершён…`);
        }
      } else if (w.cleaningPhase === 'cooldown') {
        facePlayer(4);
        w.cleaningCooldownTimer -= dt;
        if (w.cleaningCooldownTimer <= 0) {
          stopArmCleaning(w, true);
        }
      }

      // Прогресс/жжение = заряд / 500
      w.cleaningProgress = w.cleaningCharge / 500;
      w.cleaningBurnLevel = w.cleaningCharge / 500;
    } else if (w.sleepingBed) {
      w.moveSpeed = 0;
    } else if (w.sceneAction?.bed) {
      w.moveSpeed = 0;
    } else if (w.isTalking || w.sceneAction) {
      w.moveSpeed = 0;
      const dx = camera.position.x - w.pivot.position.x;
      const dz = camera.position.z - w.pivot.position.z;
      if (Math.hypot(dx, dz) > 0.15) {
        const targetYaw = Math.atan2(dx, dz);
        const diff = ((targetYaw - w.pivot.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        w.pivot.rotation.y += diff * Math.min(1, dt * 8);
      }
    } else {
      let goal = w.targetPos;
      let speed = 2.0;
      if (w.following) {
        const toPlayer = new THREE.Vector3().subVectors(camera.position, w.pivot.position);
        toPlayer.y = 0;
        const distP = toPlayer.length();
        w.catchingUp = distP > (w.catchingUp ? 2.3 : 2.8);
        if (w.catchingUp) {
          goal = camera.position.clone();
          speed = distP > 6.5 ? 3.8 : 2.9;
        } else {
          goal = null;
          if (distP > .15) {
            const delta = Math.atan2(toPlayer.x, toPlayer.z) - w.pivot.rotation.y;
            w.pivot.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-6*dt));
          }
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
    }

    if (!w.sceneAction?.bed) updateNpcAnimations(w, dt);
  }
}

export function applySoftSeparation() {
  const minSep = 0.95;
  for (let i = 0; i < walkers.length; i++) {
    const a = walkers[i];
    if (a.sleepingBed || a.cleaningArm || a.sceneAction) continue;
    for (let j = i + 1; j < walkers.length; j++) {
      const b = walkers[j];
      if (b.sleepingBed || b.cleaningArm || b.sceneAction) continue;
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
  }
}

export function addBondPoints(w, pts, reason = '') {
  const oldLevel = w.bondLevel;
  w.bondPoints += pts;
  w.bondLevel = 1 + Math.floor(w.bondPoints / BOND_STEP);
  if (w.bondLevel > oldLevel) {
    playLevelUpSound(w);
    triggerNpcAnimation(w, 'level-up', 2.4);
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
    playPetSound(w);
    spawnHearts(w.pivot.position, 2);
    w.petSoundCooldown = 0.45;
  }
}

export function applyCoolHitToWalker(w, hitPoint) {
  if (w.cleaningArm) {
    if (w.coolCooldown <= 0) {
      w.cleaningBurnLevel = Math.max(0, w.cleaningBurnLevel - 0.25);
      w.coolCooldown = 0.25;
      spawnSteamBurst(hitPoint || w.pivot.position, 3);
      sound('npc/cool',.85,w);
    }
    return;
  }

  w.coolAnimTimer = 0.85;
  if (w.coolCooldown <= 0) {
    spawnSteamBurst(hitPoint || w.pivot.position, 6);
    spawnHearts(w.pivot.position, 3);
    addBondPoints(w, BOND_POINTS_COOL, 'освежилась(-ся) пеной! +20 дружбы');
    sound('npc/cool',.85,w);
    w.coolCooldown = 0.9;
  }
}

function applyNpcSleepTransform(w) {
  if (!w.sleepingBed) return;
  const bed = w.sleepingBed;
  const yOff = w.sleepPose === 'front' ? .30 : .24;
  w.pivot.position.set(bed.sleepPos.x, bed.sleepPos.y + yOff, bed.sleepPos.z);
  w.pivot.rotation.set(-Math.PI / 2, bed.rotY, 0, 'YXZ');
  w.modelWrapper.position.set(0, -1.0, 0);
  const flip = settings.flipModelFacing ? Math.PI : 0;
  const sleepFlip = w.sleepPose === 'front' ? Math.PI : 0;
  w.modelWrapper.rotation.y = w.basePivotRotY + flip + sleepFlip;
}

export function flipNpcSleepPose(w) {
  if (!w || !w.sleepingBed) {
    showToast('NPC не спит на кровати');
    return false;
  }
  sound('bed/turn',.72,w);
  w.sleepPose = w.sleepPose === 'front' ? 'back' : 'front';
  applyNpcSleepTransform(w);
  const poseText = w.sleepPose === 'back' ? 'на спину (лицом вверх)' : 'на живот (спиной вверх)';
  showToast(`${w.name} перевёрнута: ${poseText}`);
  hooks.onStatusChange();
  return true;
}

export function putNpcOnBed(w, bed) {
  if(!bed||w.sceneAction||(bed.occupant&&bed.occupant!==w))return false;
  w.bedAwake=false;
  if (w.cleaningArm) stopArmCleaning(w);
  if (w.sleepingBed) w.sleepingBed.occupant = null;
  sound('bed/sleep',.72,w);
  w.sleepingBed = bed;
  w.sleepPose = 'back';
  bed.occupant = w;
  w.following = false;
  applyNpcSleepTransform(w);
  showToast(`${w.name} отдыхает на кровати`);
  hooks.onStatusChange();
}

export function wakeNpcFromBed(w) {
  if (!w.sleepingBed) return;
  const b = w.sleepingBed;
  if(b.occupant===w)b.occupant = null;
  w.bedAwake=false;
  sound('bed/rise',.72,w);
  w.sleepingBed = null;
  w.sleepPose = 'back';
  w.pivot.rotation.set(0, 0, 0, 'YXZ');
  w.modelWrapper.position.set(0, 0, 0);
  w.modelWrapper.rotation.y = w.basePivotRotY + (settings.flipModelFacing ? Math.PI : 0);
  for(const [dx,dz] of [[-1.35,0],[-1.35,.9],[-1.35,-.9],[0,1.72],[0,-1.72],[1.35,0],[-2,0]]){
    const x=b.center.x+dx,z=b.center.z+dz;
    if(!isBlockedAt(x,0,z)&&Math.hypot(camera.position.x-x,camera.position.z-z)>.72){
      w.pivot.position.set(x,0,z);break;
    }
  }
  showToast(`${w.name} проснулась`);
  hooks.onStatusChange();
}

// ==================== ЖИВОТНЫЕ ====================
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
        const delta = ang - a.group.rotation.y;
        a.group.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-9*dt));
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
      a.gait = dampValue(a.gait || 0, moving ? 1 : 0, 10, dt);
      const legSw = Math.sin(a.phase) * .45 * settings.animIntensity * a.gait;
      a.legs.forEach((leg, idx) => {
        leg.rotation.x = (idx === 0 || idx === 3 ? legSw : -legSw);
      });
      if (a.head) {
        a.head.rotation.x = Math.sin(now * 0.002 + a.phase) * 0.06 * settings.animIntensity;
      }
      a.group.position.y = a.hopTimer > 0 ? Math.sin((a.hopTimer / 0.45) * Math.PI) * 0.25 :
        .019 * a.gait * Math.sin(a.phase) ** 2;
    } else {
      a.legs.forEach((leg) => { leg.rotation.x = 0; });
      if (a.head) a.head.rotation.x = 0;
      a.group.position.y = 0;
    }
  }
}