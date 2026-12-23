
    // =========================================================================
    // 1. ПРОЦЕДУРНЫЙ АУДИО-ДВИЖОК (Web Audio API)
    // =========================================================================
    class SoundEngine {
      constructor() {
        this.ctx = null;
        this.noiseBuffer = null;
      }

      init() {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AudioCtx();
          const bufferSize = this.ctx.sampleRate * 2;
          this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
          const data = this.noiseBuffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
          }
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
      }

      playNoise(duration, filterType, freqStart, freqEnd, gainVal, delay = 0) {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + delay;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(freqStart, t);
        if (freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(gainVal, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        src.start(t);
        src.stop(t + duration);
      }

      playTone(type, freqStart, freqEnd, duration, gainVal, delay = 0) {
        if (!this.ctx) return;
        const t = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, t);
        if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(gainVal, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + duration);
      }

      playGunshot(weaponKey) {
        this.init();
        if (weaponKey === 'm4') {
          this.playNoise(0.11, 'bandpass', 1400, 320, 0.25);
          this.playTone('sawtooth', 190, 55, 0.09, 0.18);
        } else if (weaponKey === 'sniper') {
          this.playNoise(0.28, 'lowpass', 2400, 180, 0.42);
          this.playTone('triangle', 150, 35, 0.22, 0.35);
        } else if (weaponKey === 'lmg') {
          this.playNoise(0.13, 'bandpass', 1100, 260, 0.28);
          this.playTone('square', 160, 48, 0.1, 0.2);
        } else if (weaponKey === 'rpg') {
          this.playNoise(0.45, 'lowpass', 900, 140, 0.35);
          this.playTone('sawtooth', 120, 40, 0.35, 0.22);
        }
      }

      playAC130Shot(caliber) {
        this.init();
        if (caliber === 1) {
          this.playNoise(0.08, 'bandpass', 950, 240, 0.22);
          this.playTone('sawtooth', 130, 45, 0.07, 0.18);
        } else if (caliber === 2) {
          this.playNoise(0.22, 'lowpass', 800, 120, 0.36);
          this.playTone('triangle', 110, 32, 0.2, 0.3);
        } else if (caliber === 3) {
          this.playNoise(0.55, 'lowpass', 480, 45, 0.55);
          this.playTone('sine', 85, 22, 0.48, 0.5);
        }
      }

      playExplosion(scale = 1) {
        this.init();
        const dur = Math.min(1.4, 0.45 * scale);
        this.playNoise(dur, 'lowpass', 620, 40, Math.min(0.65, 0.35 * scale));
        this.playTone('sine', 95, 20, dur * 0.9, Math.min(0.6, 0.32 * scale));
      }

      playRadioChirp(isEnd = false) {
        this.init();
        this.playNoise(0.18, 'bandpass', 2200, 1800, 0.14);
        if (!isEnd) {
          this.playTone('sine', 1350, 1350, 0.06, 0.12);
          this.playTone('sine', 1750, 1750, 0.07, 0.12, 0.07);
        } else {
          this.playTone('sine', 1600, 1100, 0.09, 0.12);
        }
      }

      playThermalToggle(active) {
        this.init();
        if (active) {
          this.playTone('sine', 420, 1280, 0.22, 0.16);
        } else {
          this.playTone('sine', 1180, 360, 0.2, 0.14);
        }
      }

      playHitmarker() {
        this.init();
        this.playTone('triangle', 1900, 1200, 0.045, 0.15);
      }
    }

    const sound = new SoundEngine();

    // =========================================================================
    // 2. ПРЕСЕТЫ ПЕРСОНАЖА, СОСТОЯНИЕ И КАМЕРА
    // =========================================================================
    const PRESETS = {
      assault: {
        title: 'ШТУРМОВИК «БЕРКУТ-1»',
        weapon: 'm4',
        hp: 100,
        speed: 11.2,
        sprintSpeed: 18.2
      },
      sniper: {
        title: 'СНАЙПЕР «ФИЛИН-2»',
        weapon: 'sniper',
        hp: 90,
        speed: 10.6,
        sprintSpeed: 17.0
      },
      support: {
        title: 'ПУЛЕМЁТЧИК «МОЛОТ-3»',
        weapon: 'lmg',
        hp: 120,
        speed: 9.8,
        sprintSpeed: 15.8
      },
      demo: {
        title: 'ГРАНАТОМЁТЧИК «ТАРАН-4»',
        weapon: 'rpg',
        hp: 110,
        speed: 10.2,
        sprintSpeed: 16.5
      }
    };

    let selectedPresetKey = 'assault';
    let selectedMission = 'DEFENSE';

    let scene, camera, renderer, weaponCamera, weaponScene;
    let clock = new THREE.Clock();

    const MAP_RADIUS = 240;
    const BASE_POS = new THREE.Vector3(0, 0, 0);

    const gameState = {
      started: false,
      paused: false,
      gameOver: false,
      mode: 'FPS', // 'FPS' | 'AC130' | 'AC130_WALK'
      missionType: 'DEFENSE', // 'DEFENSE' | 'STEALTH'
      thermalOn: false,
      acThermalMode: 'WHOT',
      radioOpen: false,
      wave: 1,
      kills: 0,
      baseHp: 1000,
      baseMaxHp: 1000,
      squadStance: 'DEFEND',
      waveInProgress: false,
      waveCooldown: 3.0,
      enemiesToSpawn: [],
      spawnTimer: 0
    };

    const player = {
      pos: new THREE.Vector3(0, 2.2, 16),
      vel: new THREE.Vector3(),
      yaw: Math.PI,
      pitch: 0,
      smoothYaw: Math.PI,
      smoothPitch: 0,
      camRoll: 0,
      landingDip: 0,
      breathPhase: 0,
      height: 2.1,
      onGround: true,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      maxStamina: 100,
      exhausted: false,
      speed: 11.2,
      sprintSpeed: 18.2,
      aiming: false,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0,
      recoilOffset: 0,
      bobTimer: 0,
      currentWeapon: 'm4',
      aiAutoTimer: 0,
      crouched: false,
      crouchT: 0,
      moving: false,
      sprinting: false
    };

    const WEAPONS = {
      m4: {
        id: 'm4', slot: 1,
        name: 'M4A1 ТАКТИЧЕСКИЙ',
        desc: '5.56x45 мм • Целик на рукоятке',
        damage: 34, fireRate: 0.105, auto: true,
        magSize: 30, mag: 30, reserve: 210,
        reloadTime: 1.7, spread: 0.012, adsSpread: 0.003,
        adsFov: 52, recoil: 0.025, projectileSpeed: 190
      },
      sniper: {
        id: 'sniper', slot: 2,
        name: 'СНАЙПЕРСКАЯ ВИНТОВКА M24',
        desc: '7.62x51 мм NATO • Оптика 10x',
        damage: 145, fireRate: 1.05, auto: false,
        magSize: 5, mag: 5, reserve: 45,
        reloadTime: 2.3, spread: 0.035, adsSpread: 0.0004,
        adsFov: 16, recoil: 0.085, projectileSpeed: 290
      },
      lmg: {
        id: 'lmg', slot: 3,
        name: 'РУЧНОЙ ПУЛЕМЕТ M249 SAW',
        desc: '5.56 мм Лента • Подавляющий огонь',
        damage: 29, fireRate: 0.08, auto: true,
        magSize: 100, mag: 100, reserve: 400,
        reloadTime: 3.1, spread: 0.022, adsSpread: 0.008,
        adsFov: 56, recoil: 0.022, projectileSpeed: 185
      },
      rpg: {
        id: 'rpg', slot: 4,
        name: 'ГРАНАТОМЕТ RPG-7В',
        desc: 'ПГ-7ВЛ • Кумулятивно-осколочный',
        damage: 340, fireRate: 1.4, auto: false,
        magSize: 1, mag: 1, reserve: 14,
        reloadTime: 2.4, spread: 0.015, adsSpread: 0.005,
        adsFov: 55, recoil: 0.12, projectileSpeed: 88, isRocket: true
      }
    };

    const ac130 = {
      angle: 0,
      orbitRadius: 135,
      altitude: 118,
      mesh: null,
      exteriorGroup: null,
      interiorGroup: null,
      propellers: [],
      gunnerYaw: 0,
      gunnerPitch: -0.68,
      smoothGunnerYaw: 0,
      smoothGunnerPitch: -0.68,
      lookTarget: new THREE.Vector3(0, 0, 0),
      walkPos: new THREE.Vector3(-0.35, 1.65, 0.35),
      walkYaw: -Math.PI / 2,
      walkPitch: -0.05,
      smoothWalkYaw: -Math.PI / 2,
      smoothWalkPitch: -0.05,
      walkRoll: 0,
      walkBob: 0,
      zoom: 1.0,
      targetZoom: 1.0,
      weapon: 1,
      cooldowns: { 1: 0, 2: 0, 3: 0 },
      aiStrikeTarget: null,
      aiStrikeTimer: 0
    };

    const radioCooldowns = {
      airstrike: 0,
      reinforce: 0,
      supply: 0
    };

    const enemies = [];
    const allies = [];
    const projectiles = [];
    const explosions = [];
    const supplyDrops = [];
    const obstacles = [];
    const thermalSensitiveMeshes = [];
    const environmentMeshes = [];

    const keys = {};
    let mouseDown = false;

    // =========================================================================
    // 3. ВЫСОТА РЕЛЬЕФА
    // =========================================================================
    // Площадки: лагерь противника (стелс-миссия), точка эвакуации и точка старта
    const ST_C = { x: 0, z: -170 };
    const ST_LZ = { x: 150, z: -40 };
    const ST_START = { x: -30, z: 62 };
    const FLAT_PADS = [
      { x: ST_C.x, z: ST_C.z, r: 50, f: 26 },
      { x: ST_LZ.x, z: ST_LZ.z, r: 13, f: 14 },
      { x: ST_START.x, z: ST_START.z, r: 4, f: 8 }
    ];
    function getTerrainHeight(x, z) {
      let h = baseTerrainHeight(x, z);
      for (let i = 0; i < FLAT_PADS.length; i++) {
        const p = FLAT_PADS[i];
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.r + p.f) {
          const t = d <= p.r ? 0 : (d - p.r) / p.f;
          h *= t * t * (3 - 2 * t);
        }
      }
      return h;
    }
    function baseTerrainHeight(x, z) {
      const distFromBase = Math.hypot(x, z);
      if (distFromBase < 26) return 0;
      const blend = Math.min(1, (distFromBase - 26) / 35);
      const roadFactorX = Math.min(1, Math.abs(x) / 14);
      const roadFactorZ = Math.min(1, Math.abs(z) / 14);
      const roadFlatten = Math.min(roadFactorX, roadFactorZ);

      const h = (
        Math.sin(x * 0.025) * Math.cos(z * 0.025) * 6.5 +
        Math.sin(x * 0.06 + z * 0.04) * 2.2
      );
      return Math.max(-1.5, h * blend * (0.25 + 0.75 * roadFlatten));
    }

    function registerEnvMesh(mesh, baseColorHex) {
      mesh.userData.baseColor = new THREE.Color(baseColorHex);
      mesh.userData.baseEmissive = mesh.material.emissive ? mesh.material.emissive.clone() : new THREE.Color(0x000000);
      environmentMeshes.push(mesh);
    }

    function registerHotMesh(mesh, baseColorHex, hotColorHex, hotEmissiveHex) {
      mesh.userData.baseColor = new THREE.Color(baseColorHex);
      mesh.userData.hotColor = new THREE.Color(hotColorHex);
      mesh.userData.baseEmissive = mesh.material.emissive ? mesh.material.emissive.clone() : new THREE.Color(0x000000);
      mesh.userData.hotEmissive = new THREE.Color(hotEmissiveHex);
      thermalSensitiveMeshes.push(mesh);
    }

    // =========================================================================
    // 4. ИНИЦИАЛИЗАЦИЯ THREE.JS, ЛАНДШАФТА И БАЗЫ ФОБ «КРЕПОСТЬ»
    // =========================================================================
    function initScene() {
      const canvas = document.getElementById('game-canvas');
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.autoClear = false;

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x080d18);
      scene.fog = new THREE.FogExp2(0x09101d, 0.0052);

      camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.12, 650);

      weaponScene = new THREE.Scene();
      weaponCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.05, 10);

      const wAmb = new THREE.AmbientLight(0x7c8ea6, 1.15);
      weaponScene.add(wAmb);
      const wDir = new THREE.DirectionalLight(0xbae6fd, 1.5);
      wDir.position.set(2, 4, 3);
      weaponScene.add(wDir);
      const wRim = new THREE.DirectionalLight(0x38bdf8, 0.65);
      wRim.position.set(-2, -1, -2);
      weaponScene.add(wRim);

      const hemiLight = new THREE.HemisphereLight(0x3b5998, 0x1e293b, 0.85);
      scene.add(hemiLight);

      const moonLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
      moonLight.position.set(85, 130, 65);
      moonLight.castShadow = true;
      moonLight.shadow.mapSize.width = 2048;
      moonLight.shadow.mapSize.height = 2048;
      moonLight.shadow.camera.near = 10;
      moonLight.shadow.camera.far = 320;
      const d = 110;
      moonLight.shadow.camera.left = -d;
      moonLight.shadow.camera.right = d;
      moonLight.shadow.camera.top = d;
      moonLight.shadow.camera.bottom = -d;
      scene.add(moonLight);

      const baseSpot1 = new THREE.PointLight(0xfef08a, 2.2, 55);
      baseSpot1.position.set(0, 11, 0);
      scene.add(baseSpot1);

      buildTerrain();
      buildFortressBase();
      buildOuterEnvironment();
      buildAC130Model();
      buildAllFirstPersonWeapons();

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        spawnAlly(Math.cos(ang) * 14, Math.sin(ang) * 14);
      }

      window.addEventListener('resize', onResize);
    }

    function buildTerrain() {
      const geo = new THREE.PlaneGeometry(540, 540, 110, 110);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const colors = [];

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const y = getTerrainHeight(x, z);
        pos.setY(i, y);

        const isRoad = Math.abs(x) < 7.5 || Math.abs(z) < 7.5;
        const c = new THREE.Color();
        if (Math.hypot(x, z) < 25) {
          c.setHex(0x27303f);
        } else if (isRoad) {
          c.setHex(0x1f242d);
        } else {
          c.setHex(y > 2.2 ? 0x293328 : 0x1e2923);
        }
        colors.push(c.r, c.g, c.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.08
      });
      const terrain = new THREE.Mesh(geo, mat);
      terrain.receiveShadow = true;
      terrain.userData.isTerrain = true;
      scene.add(terrain);
      environmentMeshes.push(terrain);
    }

    function addStaticBox(w, h, d, x, y, z, colorHex, rotY = 0, addCollider = true) {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85, metalness: 0.15 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      registerEnvMesh(mesh, colorHex);

      if (addCollider) {
        obstacles.push({
          x, z,
          hw: (Math.abs(Math.cos(rotY)) * w + Math.abs(Math.sin(rotY)) * d) * 0.5 + 0.5,
          hd: (Math.abs(Math.sin(rotY)) * w + Math.abs(Math.cos(rotY)) * d) * 0.5 + 0.5,
          top: y + h * 0.5
        });
      }
      return mesh;
    }

    function buildFortressBase() {
      addStaticBox(10, 4.5, 10, 0, 2.25, 0, 0x334155);
      addStaticBox(11, 0.6, 11, 0, 4.8, 0, 0x1e293b, 0, false);

      const towerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 });
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.55, 8, 8), towerMat);
      mast.position.set(0, 8.8, 0);
      scene.add(mast);
      registerEnvMesh(mast, 0x64748b);

      const dish = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.1, 0.35), towerMat);
      dish.position.set(0, 12.8, 0);
      scene.add(dish);
      registerEnvMesh(dish, 0x64748b);
      scene.userData.radarDish = dish;

      const beaconGeo = new THREE.CylinderGeometry(0.4, 0.4, 24, 12, 1, true);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(0, 14, 0);
      scene.add(beacon);

      const perimeterR = 23;
      const segments = 16;
      for (let i = 0; i < segments; i++) {
        const ang = (i / segments) * Math.PI * 2;
        const bx = Math.cos(ang) * perimeterR;
        const bz = Math.sin(ang) * perimeterR;
        if (Math.abs(bx) < 6.5 || Math.abs(bz) < 6.5) continue;

        addStaticBox(5.2, 1.45, 0.9, bx, 0.72, bz, 0x475569, -ang + Math.PI / 2);
        addStaticBox(4.6, 0.75, 1.2, Math.cos(ang) * (perimeterR + 1.1), 0.38, Math.sin(ang) * (perimeterR + 1.1), 0x786c53, -ang + Math.PI / 2, false);
      }

      const towerCoords = [[-19, -19], [19, -19], [-19, 19], [19, 19]];
      towerCoords.forEach(([tx, tz]) => {
        addStaticBox(0.4, 6.5, 0.4, tx - 1.3, 3.25, tz - 1.3, 0x334155, 0, false);
        addStaticBox(0.4, 6.5, 0.4, tx + 1.3, 3.25, tz - 1.3, 0x334155, 0, false);
        addStaticBox(0.4, 6.5, 0.4, tx - 1.3, 3.25, tz + 1.3, 0x334155, 0, false);
        addStaticBox(0.4, 6.5, 0.4, tx + 1.3, 3.25, tz + 1.3, 0x334155, 0, false);
        addStaticBox(3.4, 0.3, 3.4, tx, 6.5, tz, 0x475569, 0, true);
        addStaticBox(3.6, 1.1, 0.25, tx, 7.1, tz - 1.65, 0x64748b, 0, false);
        addStaticBox(3.6, 1.1, 0.25, tx, 7.1, tz + 1.65, 0x64748b, 0, false);

        const lamp = new THREE.Mesh(
          new THREE.SphereGeometry(0.35, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        lamp.position.set(tx, 8.2, tz);
        scene.add(lamp);
        registerHotMesh(lamp, 0xfef08a, 0xffffff, 0xffffff);
      });
    }

    function buildOuterEnvironment() {
      const bunkers = [
        [-45, -38, 0.4], [52, -44, -0.5], [-55, 48, 0.8], [48, 52, -0.3],
        [0, -78, 0], [0, 82, 0], [-88, 0, Math.PI / 2], [90, 0, Math.PI / 2]
      ];
      bunkers.forEach(([x, z, rot]) => {
        const y = getTerrainHeight(x, z);
        addStaticBox(9, 3.4, 5.5, x, y + 1.7, z, 0x2e3744, rot);
        addStaticBox(4.5, 1.3, 1.0, x + 7, y + 0.65, z + 3, 0x57534e, rot + 0.3);
      });

      for (let i = 0; i < 65; i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 36 + Math.random() * 185;
        const x = Math.cos(ang) * dist;
        const z = Math.sin(ang) * dist;
        if (Math.abs(x) < 9 || Math.abs(z) < 9) continue;
        if (Math.hypot(x - ST_C.x, z - ST_C.z) < 52 || Math.hypot(x - ST_LZ.x, z - ST_LZ.z) < 16) continue;
        const y = getTerrainHeight(x, z);

        if (i % 2 === 0) {
          const s = 1.6 + Math.random() * 2.8;
          const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(s, 0),
            new THREE.MeshStandardMaterial({ color: 0x333b42, roughness: 0.95 })
          );
          rock.position.set(x, y + s * 0.55, z);
          rock.rotation.set(Math.random(), Math.random(), Math.random());
          rock.castShadow = true;
          rock.receiveShadow = true;
          scene.add(rock);
          registerEnvMesh(rock, 0x333b42);
          obstacles.push({ x, z, hw: s * 0.85, hd: s * 0.85, top: y + s });
        } else {
          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.45, 4.2, 6),
            new THREE.MeshStandardMaterial({ color: 0x3e2723 })
          );
          trunk.position.set(x, y + 2.1, z);
          scene.add(trunk);
          registerEnvMesh(trunk, 0x3e2723);

          const crown = new THREE.Mesh(
            new THREE.ConeGeometry(2.3, 6.5, 7),
            new THREE.MeshStandardMaterial({ color: 0x162b22, roughness: 0.9 })
          );
          crown.position.set(x, y + 6.2, z);
          crown.castShadow = true;
          scene.add(crown);
          registerEnvMesh(crown, 0x162b22);
        }
      }

      const wrecks = [[-38, -62], [44, -75], [-68, 32], [62, 40]];
      wrecks.forEach(([wx, wz]) => {
        const wy = getTerrainHeight(wx, wz);
        const hull = addStaticBox(4.8, 1.5, 2.6, wx, wy + 0.75, wz, 0x1c1917, Math.random() * 3);
        registerHotMesh(hull, 0x1c1917, 0xff7700, 0xff4500);

        const fireGlow = new THREE.PointLight(0xff5500, 1.8, 22);
        fireGlow.position.set(wx, wy + 2.2, wz);
        scene.add(fireGlow);
      });
    }

    // =========================================================================
    // 5. ДЕТАЛЬНАЯ 3D-МОДЕЛЬ САМОЛЕТА AC-130 + ЗАКРЫТЫЙ САЛОН ПО ФОТО
    // =========================================================================
    function buildAC130Model() {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 });

      const exteriorGroup = new THREE.Group();

      const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.1, 22, 16), bodyMat);
      fuselage.rotation.x = Math.PI / 2;
      exteriorGroup.add(fuselage);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(2.15, 16, 12), darkMat);
      nose.scale.set(0.95, 0.95, 1.65);
      nose.position.set(0, -0.2, 11.2);
      exteriorGroup.add(nose);

      const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.4, 4.2), bodyMat);
      tailFin.position.set(0, 2.7, -9.8);
      tailFin.rotation.x = -0.26;
      exteriorGroup.add(tailFin);

      const hStab = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 2.8), bodyMat);
      hStab.position.set(0, 0.7, -10.2);
      exteriorGroup.add(hStab);

      group.add(exteriorGroup);
      ac130.exteriorGroup = exteriorGroup;

      const wing = new THREE.Mesh(new THREE.BoxGeometry(31, 0.5, 4.5), bodyMat);
      wing.position.set(0, 1.6, 1.2);
      group.add(wing);

      ac130.propellers = [];
      [-11.2, -5.8, 5.8, 11.2].forEach((xOff) => {
        const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.6, 3.4, 10), darkMat);
        nacelle.rotation.x = Math.PI / 2;
        nacelle.position.set(xOff, 1.3, 2.6);
        group.add(nacelle);

        const prop = new THREE.Mesh(
          new THREE.BoxGeometry(3.3, 0.32, 0.12),
          new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
        );
        prop.position.set(xOff, 1.3, 4.4);
        group.add(prop);
        ac130.propellers.push(prop);
      });

      const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.38), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      redLight.position.set(15.6, 1.65, 1.2);
      group.add(redLight);

      const greenLight = new THREE.Mesh(new THREE.SphereGeometry(0.38), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      greenLight.position.set(-15.6, 1.65, 1.2);
      group.add(greenLight);

      // Закрытый салон AC-130
      const interior = new THREE.Group();

      const wallDarkMat = new THREE.MeshStandardMaterial({ color: 0x171b21, metalness: 0.55, roughness: 0.65 });
      const ribMat = new THREE.MeshStandardMaterial({ color: 0x262d38, metalness: 0.6, roughness: 0.5 });
      const deckMat = new THREE.MeshStandardMaterial({ color: 0x14171c, metalness: 0.6, roughness: 0.65 });
      const oliveGunMat = new THREE.MeshStandardMaterial({ color: 0x5c6840, metalness: 0.45, roughness: 0.55 });
      const steelTrayMat = new THREE.MeshStandardMaterial({ color: 0x8b929a, metalness: 0.75, roughness: 0.35 });
      const redArcMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.35, roughness: 0.45 });
      const curtainMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.1, roughness: 0.85 });
      const cableBlackMat = new THREE.MeshStandardMaterial({ color: 0x0b0d10, metalness: 0.2, roughness: 0.8 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.25 });
      const yellowTankMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.3, roughness: 0.5 });

      const lenZ = 15.0;
      const halfW = 1.95;
      const ceilY = 2.85;

      const floor = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.25, lenZ), deckMat);
      floor.position.set(0, -0.05, 0);
      interior.add(floor);

      const ceiling = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.25, lenZ), wallDarkMat);
      ceiling.position.set(0, ceilY, 0);
      interior.add(ceiling);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, ceilY, lenZ), wallDarkMat);
      leftWall.position.set(halfW, ceilY * 0.5, 0);
      interior.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, ceilY, lenZ), wallDarkMat);
      rightWall.position.set(-halfW, ceilY * 0.5, 0);
      interior.add(rightWall);

      const backBulkhead = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, ceilY, 0.25), ribMat);
      backBulkhead.position.set(0, ceilY * 0.5, -lenZ * 0.5);
      interior.add(backBulkhead);

      const backThermalCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.35, 0.14), curtainMat);
      backThermalCurtain.position.set(0.95, 1.25, -lenZ * 0.5 + 0.14);
      interior.add(backThermalCurtain);

      const backRedPanel = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.08), redArcMat);
      backRedPanel.position.set(1.0, 1.55, -lenZ * 0.5 + 0.22);
      interior.add(backRedPanel);

      const frontBulkhead = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, ceilY, 0.25), ribMat);
      frontBulkhead.position.set(0, ceilY * 0.5, lenZ * 0.5);
      interior.add(frontBulkhead);

      const cockpitDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 0.18), deckMat);
      cockpitDoorFrame.position.set(-0.2, 1.1, lenZ * 0.5 - 0.12);
      interior.add(cockpitDoorFrame);

      const cockpitGlowPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 0.65),
        new THREE.MeshBasicMaterial({ color: 0x10b981 })
      );
      cockpitGlowPanel.rotation.y = Math.PI;
      cockpitGlowPanel.position.set(-0.2, 1.45, lenZ * 0.5 - 0.22);
      interior.add(cockpitGlowPanel);

      for (let z = -6.0; z <= 6.0; z += 3.0) {
        const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.24, ceilY, 0.24), ribMat);
        ribL.position.set(halfW - 0.06, ceilY * 0.5, z);
        interior.add(ribL);

        const ribR = new THREE.Mesh(new THREE.BoxGeometry(0.24, ceilY, 0.24), ribMat);
        ribR.position.set(-halfW + 0.06, ceilY * 0.5, z);
        interior.add(ribR);

        // Поперечная потолочная линия сделана только по бокам (два боковых кронштейна вместо сплошной балки через центр)
        const sideBracketW = 0.65;
        const archL = new THREE.Mesh(new THREE.BoxGeometry(sideBracketW, 0.18, 0.24), ribMat);
        archL.position.set(halfW - sideBracketW * 0.5 - 0.05, ceilY - 0.12, z);
        interior.add(archL);

        const archR = new THREE.Mesh(new THREE.BoxGeometry(sideBracketW, 0.18, 0.24), ribMat);
        archR.position.set(-halfW + sideBracketW * 0.5 + 0.05, ceilY - 0.12, z);
        interior.add(archR);
      }

      [-1.5, 1.5].forEach((wz) => {
        const portholeRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.42, 0.07, 10, 20),
          ribMat
        );
        portholeRing.rotation.y = Math.PI / 2;
        portholeRing.position.set(halfW - 0.1, 2.15, wz);
        interior.add(portholeRing);

        const portholeGlass = new THREE.Mesh(
          new THREE.CircleGeometry(0.38, 16),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.2 })
        );
        portholeGlass.rotation.y = -Math.PI / 2;
        portholeGlass.position.set(halfW - 0.12, 2.15, wz);
        interior.add(portholeGlass);
      });

      const avionicsBox1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.42), cableBlackMat);
      avionicsBox1.position.set(halfW - 0.14, 2.35, -3.1);
      interior.add(avionicsBox1);

      const avionicsBox2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.42), cableBlackMat);
      avionicsBox2.position.set(halfW - 0.14, 1.92, -3.1);
      interior.add(avionicsBox2);

      const shelfBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 1.35), ribMat);
      shelfBox.position.set(halfW - 0.26, 1.52, -2.1);
      interior.add(shelfBox);

      [-0.85, -0.45].forEach((fz) => {
        const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.58, 10), redArcMat);
        ext.position.set(halfW - 0.18, 1.92, fz);
        interior.add(ext);
      });

      const yellowTank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.68, 10), yellowTankMat);
      yellowTank.position.set(halfW - 0.18, 1.65, -3.85);
      interior.add(yellowTank);

      for (let c = 0; c < 4; c++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.26 + c * 0.04, 0.025, 8, 20),
          cableBlackMat
        );
        coil.rotation.y = Math.PI / 2;
        coil.position.set(halfW - 0.16, 1.05, -3.2 + c * 0.03);
        interior.add(coil);
      }

      const blastShield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.78), curtainMat);
      blastShield.position.set(halfW - 0.15, 0.98, -1.25);
      interior.add(blastShield);

      const gunMount = new THREE.Group();
      gunMount.position.set(0.62, 0.08, -0.35);

      const basePlate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.55), ribMat);
      basePlate.position.set(0, 0.07, 0);
      gunMount.add(basePlate);

      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.55), ribMat);
      pedestal.position.set(0.15, 0.45, -0.15);
      gunMount.add(pedestal);

      const oliveBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 1.75), oliveGunMat);
      oliveBody.position.set(0.12, 0.98, 0.1);
      gunMount.add(oliveBody);

      const strut1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 8), cableBlackMat);
      strut1.rotation.x = Math.PI / 2;
      strut1.position.set(-0.22, 0.88, 0.15);
      gunMount.add(strut1);

      const strut2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 8), steelTrayMat);
      strut2.rotation.x = Math.PI / 2;
      strut2.rotation.y = 0.08;
      strut2.position.set(-0.26, 1.08, 0.22);
      gunMount.add(strut2);

      [-0.35, 0.15, 0.65].forEach((tz) => {
        const tray = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.18), steelTrayMat);
        tray.position.set(0.14, 1.38, tz);
        tray.rotation.z = -0.18;
        gunMount.add(tray);

        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.06), cableBlackMat);
        slot.position.set(0.14, 1.42, tz);
        slot.rotation.z = -0.18;
        gunMount.add(slot);
      });

      for (let r = 0; r < 2; r++) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.18, 1.12, 0.65 + r * 0.22),
          new THREE.Vector3(-0.34, 1.48, 0.65 + r * 0.22),
          new THREE.Vector3(-0.24, 1.82, 0.65 + r * 0.22)
        ]);
        const arcGeo = new THREE.TubeGeometry(curve, 14, 0.045, 8, false);
        const arcMesh = new THREE.Mesh(arcGeo, redArcMat);
        gunMount.add(arcMesh);
      }

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.35, 12), oliveGunMat);
      barrel.rotation.z = -Math.PI / 2;
      barrel.position.set(0.85, 0.98, -0.35);
      gunMount.add(barrel);

      interior.add(gunMount);

      for (let rz = -4.8; rz <= 4.2; rz += 3.0) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.75, 2.2), ribMat);
        rack.position.set(-halfW + 0.38, 0.92, rz);
        interior.add(rack);

        for (let s = 0; s < 4; s++) {
          const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.58, 8), brassMat);
          shell.rotation.z = Math.PI / 2;
          shell.position.set(-halfW + 0.36, 1.15, rz - 0.6 + s * 0.4);
          interior.add(shell);
        }
      }

      const cabinAmbient = new THREE.PointLight(0x94a3b8, 1.45, 16);
      cabinAmbient.position.set(0, 2.1, 0);
      interior.add(cabinAmbient);

      [-4.0, 0, 4.0].forEach((lz) => {
        const redBeacon = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.1, 0.28),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        redBeacon.position.set(0, ceilY - 0.14, lz);
        interior.add(redBeacon);
      });

      interior.visible = false;
      group.add(interior);
      ac130.interiorGroup = interior;

      scene.add(group);
      ac130.mesh = group;
    }

    // =========================================================================
    // 6a. МОДЕЛЬ M4A1 ИЗ OBJ (встроена в файл: gzip + base64) + РУКИ
    // =========================================================================
    // Исходная модель: ствол вдоль +X (дульный срез в x=0), верх +Y, 1 ед. = 1 м,
    // окно выброса гильз — на стороне +Z (правая сторона оружия).
    const M4_OBJ_GZ_B64 = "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";

    function parseM4Obj(text) {
      const V = [], N = [], parts = {};
      let obj = 'part', mat = 'Black_Metal';
      const lines = text.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const p = lines[i].split(' ');
        const t = p[0];
        if (t === 'v') V.push(+p[1], +p[2], +p[3]);
        else if (t === 'vn') N.push(+p[1], +p[2], +p[3]);
        else if (t === 'o') obj = p[1];
        else if (t === 'm') mat = p[1];
        else if (t === 'f') {
          const key = obj + '|' + mat;
          let g = parts[key];
          if (!g) g = parts[key] = { name: obj, mat, pos: [], nor: [] };
          const n = p.length - 1;
          const ids = [];
          for (let k = 1; k <= n; k++) {
            const a = p[k].split('//');
            ids.push([(+a[0] - 1) * 3, (+a[1] - 1) * 3]);
          }
          for (let k = 1; k < n - 1; k++) {
            const tri = [ids[0], ids[k], ids[k + 1]];
            for (let q = 0; q < 3; q++) {
              const id = tri[q];
              g.pos.push(V[id[0]], V[id[0] + 1], V[id[0] + 2]);
              g.nor.push(N[id[1]], N[id[1] + 1], N[id[1] + 2]);
            }
          }
        }
      }
      return Object.values(parts);
    }

    function decodeM4Obj() {
      const bin = Uint8Array.from(atob(M4_OBJ_GZ_B64), (c) => c.charCodeAt(0));
      const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).text();
    }

    function buildM4FromObj(text, wrapper) {
      const mats = {
        Black_Metal:   new THREE.MeshStandardMaterial({ color: 0x23262c, metalness: 0.55, roughness: 0.45 }),
        Grey_Metal:    new THREE.MeshStandardMaterial({ color: 0x7d8490, metalness: 0.6,  roughness: 0.4 }),
        Black_Plastic: new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.1,  roughness: 0.75 }),
        Grey_Plastic:  new THREE.MeshStandardMaterial({ color: 0x4f555e, metalness: 0.1,  roughness: 0.7 })
      };
      const gloveMat = new THREE.MeshStandardMaterial({ color: 0x4a4234, roughness: 0.9, metalness: 0.0 });
      const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x3d4a3a, roughness: 0.95, metalness: 0.0 });

      // model — геометрия в системе координат OBJ; сдвиг ставит целик (заднюю мушку) в начало координат,
      // поэтому прицеливание и отдача вращаются вокруг линии прицеливания.
      const model = new THREE.Group();
      model.position.set(0.5575, -0.064, 0);
      const magMeshes = [];

      parseM4Obj(text).forEach((g) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
        const mesh = new THREE.Mesh(geo, mats[g.mat] || mats.Black_Metal);
        mesh.name = g.name;
        mesh.frustumCulled = false;
        model.add(mesh);
        if (g.name === 'm4a1_30rd_magazine') magMeshes.push(mesh);
      });

      // Руки: правая — на рукояти управления огнём, левая — снизу на цевье
      const hbox = (cx, cy, cz, sx, sy, sz) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), gloveMat);
        m.position.set(cx, cy, cz);
        m.frustumCulled = false;
        model.add(m);
      };
      const limb = (a, b, r) => {
        const va = new THREE.Vector3(a[0], a[1], a[2]);
        const vb = new THREE.Vector3(b[0], b[1], b[2]);
        const dir = vb.clone().sub(va);
        const len = dir.length();
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, len, 10), sleeveMat);
        m.position.copy(va).add(vb).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        m.frustumCulled = false;
        model.add(m);
      };
      // правая рука (хват пистолетной рукояти, палец у спуска)
      hbox(-0.585, -0.095, 0.012, 0.07, 0.085, 0.045);
      hbox(-0.538, -0.11, 0.002, 0.03, 0.065, 0.05);
      hbox(-0.575, -0.06, -0.026, 0.06, 0.022, 0.022);
      hbox(-0.515, -0.062, 0.012, 0.045, 0.014, 0.016);
      limb([-0.62, -0.11, 0.02], [-0.98, -0.27, 0.10], 0.034);
      // левая рука (поддержка цевья снизу)
      hbox(-0.30, -0.049, 0.0, 0.085, 0.03, 0.075);
      hbox(-0.285, -0.01, 0.04, 0.07, 0.06, 0.02);
      hbox(-0.33, 0.01, -0.04, 0.07, 0.02, 0.02);
      limb([-0.34, -0.065, -0.01], [-0.72, -0.2, -0.2], 0.034);

      // rig: поворот так, чтобы дуло (+X модели) смотрело вперёд (-Z игры), а +Z модели стал «вправо»
      const rig = new THREE.Group();
      rig.rotation.y = Math.PI / 2;
      rig.add(model);
      wrapper.add(rig);
      wrapper.userData.magMeshes = magMeshes;
    }

    function loadM4Model(wrapper, fallback) {
      let p;
      try { p = decodeM4Obj(); } catch (err) { p = Promise.reject(err); }
      p.then((text) => buildM4FromObj(text, wrapper))
       .catch((err) => {
         console.warn('M4A1 OBJ не загружен, используется резервная модель:', err);
         fallback();
       });
    }

    // Положение оружия в кадре: hip — от бедра, ads — прицеливание через целик (x, y, z в камере оружия)
    const WEAPON_HOLD = {
      m4:      { hip: [0.12, -0.09, -0.30], ads: [0, -0.004, -0.17], yaw: 0.07, adsRecoil: 0.25 },
      default: { hip: [0.21, -0.17, -0.44], ads: [0, -0.095, -0.34], yaw: 0,    adsRecoil: 0.6 }
    };
    function getWeaponHold(key) {
      const useNew = key === 'm4' && weaponModels.m4 && !weaponModels.m4.userData.legacy;
      return useNew ? WEAPON_HOLD.m4 : WEAPON_HOLD.default;
    }

    // =========================================================================
    // 6. БОЛЕЕ ДЕТАЛИЗИРОВАННЫЕ 3D-МОДЕЛИ ОРУЖИЯ ОТ ПЕРВОГО ЛИЦА
    // =========================================================================
    const weaponModels = {};
    let weaponRoot = new THREE.Group();

    function buildAllFirstPersonWeapons() {
      weaponScene.add(weaponRoot);
      const gunMetal = new THREE.MeshStandardMaterial({ color: 0x263244, metalness: 0.85, roughness: 0.24 });
      const chromeSteel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 });
      const darkPolymer = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.3, roughness: 0.72 });
      const tanAccent = new THREE.MeshStandardMaterial({ color: 0xa38963, metalness: 0.35, roughness: 0.6 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x85441f, roughness: 0.65, metalness: 0.1 });
      const oliveMat = new THREE.MeshStandardMaterial({ color: 0x4b5d3e, metalness: 0.45, roughness: 0.55 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.88, roughness: 0.22 });
      const lensGlow = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const laserMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.45 });

      const m4 = new THREE.Group();
      // Резервная процедурная модель — используется, только если OBJ не удалось распаковать
      const buildLegacyM4 = () => {
      m4.userData.legacy = true;
      const m4Upper = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.062, 0.34), gunMetal);
      m4Upper.position.set(0, 0.012, 0);
      m4.add(m4Upper);

      const m4Lower = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.042, 0.26), darkPolymer);
      m4Lower.position.set(0, -0.032, 0.02);
      m4.add(m4Lower);

      const m4PistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.11, 0.055), darkPolymer);
      m4PistolGrip.position.set(0, -0.095, 0.08);
      m4PistolGrip.rotation.x = 0.28;
      m4.add(m4PistolGrip);

      const m4Handguard = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.068, 0.29), tanAccent);
      m4Handguard.position.set(0, 0.01, -0.31);
      m4.add(m4Handguard);

      [-0.034, 0.034].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.26), darkPolymer);
        rail.position.set(rx, 0.012, -0.31);
        m4.add(rail);
      });

      const m4Barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.25, 12), chromeSteel);
      m4Barrel.rotation.x = Math.PI / 2;
      m4Barrel.position.set(0, 0.012, -0.54);
      m4.add(m4Barrel);

      const m4FlashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.065, 10), gunMetal);
      m4FlashHider.rotation.x = Math.PI / 2;
      m4FlashHider.position.set(0, 0.012, -0.68);
      m4.add(m4FlashHider);

      const m4Supp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.15, 14), darkPolymer);
      m4Supp.rotation.x = Math.PI / 2;
      m4Supp.position.set(0, 0.012, -0.78);
      m4.add(m4Supp);

      const m4Mag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.18, 0.076), darkPolymer);
      m4Mag.position.set(0, -0.125, -0.05);
      m4Mag.rotation.x = -0.16;
      m4.add(m4Mag);

      const m4MagLip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.082), gunMetal);
      m4MagLip.position.set(0, -0.042, -0.035);
      m4.add(m4MagLip);

      const holoBase = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.018, 0.085), darkPolymer);
      holoBase.position.set(0, 0.052, -0.03);
      m4.add(holoBase);
      const holoHoodLeft = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.042, 0.075), gunMetal);
      holoHoodLeft.position.set(-0.024, 0.078, -0.03);
      m4.add(holoHoodLeft);
      const holoHoodRight = holoHoodLeft.clone();
      holoHoodRight.position.x = 0.024;
      m4.add(holoHoodRight);
      const holoHoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.075), gunMetal);
      holoHoodTop.position.set(0, 0.098, -0.03);
      m4.add(holoHoodTop);

      const redDot = new THREE.Mesh(new THREE.CircleGeometry(0.006, 8), lensGlow);
      redDot.position.set(0, 0.078, 0.01);
      m4.add(redDot);

      const peq = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.085), tanAccent);
      peq.position.set(0.042, 0.02, -0.34);
      m4.add(peq);

      const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 3.5, 6), laserMat);
      laserBeam.rotation.x = Math.PI / 2;
      laserBeam.position.set(0.045, 0.02, -2.1);
      m4.add(laserBeam);
      };
      weaponModels.m4 = m4;
      loadM4Model(m4, buildLegacyM4);

      const sniper = new THREE.Group();
      const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.078, 0.58), oliveMat);
      sStock.position.set(0, -0.015, -0.12);
      sniper.add(sStock);

      const sCheekRest = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.032, 0.22), darkPolymer);
      sCheekRest.position.set(0, 0.032, 0.06);
      sniper.add(sCheekRest);

      const sReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.048, 0.24), gunMetal);
      sReceiver.position.set(0, 0.028, -0.18);
      sniper.add(sReceiver);

      const boltHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.055, 8), chromeSteel);
      boltHandle.rotation.z = Math.PI / 2;
      boltHandle.position.set(0.042, 0.032, -0.14);
      sniper.add(boltHandle);

      const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), darkPolymer);
      boltKnob.position.set(0.068, 0.032, -0.14);
      sniper.add(boltKnob);

      const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.62, 14), chromeSteel);
      sBarrel.rotation.x = Math.PI / 2;
      sBarrel.position.set(0, 0.026, -0.64);
      sniper.add(sBarrel);

      const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.034, 0.08), gunMetal);
      muzzle.position.set(0, 0.026, -0.96);
      sniper.add(muzzle);

      const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 16), darkPolymer);
      scopeTube.rotation.x = Math.PI / 2;
      scopeTube.position.set(0, 0.084, -0.15);
      sniper.add(scopeTube);

      const scopeFront = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.09, 16), gunMetal);
      scopeFront.rotation.x = Math.PI / 2;
      scopeFront.position.set(0, 0.084, -0.34);
      sniper.add(scopeFront);

      const scopeRear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.07, 16), gunMetal);
      scopeRear.rotation.x = Math.PI / 2;
      scopeRear.position.set(0, 0.084, 0.04);
      sniper.add(scopeRear);

      [-0.24, -0.06].forEach((rz) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.006, 8, 16), gunMetal);
        ring.position.set(0, 0.084, rz);
        sniper.add(ring);
      });

      const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 8), gunMetal);
      bipodL.position.set(-0.045, -0.085, -0.45);
      bipodL.rotation.z = 0.25;
      sniper.add(bipodL);
      const bipodR = bipodL.clone();
      bipodR.position.x = 0.045;
      bipodR.rotation.z = -0.25;
      sniper.add(bipodR);
      weaponModels.sniper = sniper;

      const lmg = new THREE.Group();
      const lmgBody = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.105, 0.44), gunMetal);
      lmg.add(lmgBody);

      const lmgTopCover = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.022, 0.32), darkPolymer);
      lmgTopCover.position.set(0, 0.062, -0.04);
      lmg.add(lmgTopCover);

      const carryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.045, 0.14), darkPolymer);
      carryHandle.position.set(0.02, 0.092, -0.08);
      lmg.add(carryHandle);

      const lmgShroud = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.082, 0.28), darkPolymer);
      lmgShroud.position.set(0, 0.008, -0.35);
      lmg.add(lmgShroud);

      const lmgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.3, 12), chromeSteel);
      lmgBarrel.rotation.x = Math.PI / 2;
      lmgBarrel.position.set(0, 0.015, -0.6);
      lmg.add(lmgBarrel);

      const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.155, 0.145), oliveMat);
      ammoBox.position.set(-0.045, -0.115, -0.08);
      lmg.add(ammoBox);

      for (let b = 0; b < 5; b++) {
        const round = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 8), brassMat);
        round.rotation.z = Math.PI / 2;
        round.position.set(-0.045 + b * 0.014, -0.018, -0.08);
        lmg.add(round);
      }
      weaponModels.lmg = lmg;

      const rpg = new THREE.Group();
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.94, 16), oliveMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 0.02, -0.18);
      rpg.add(tube);

      const venturi = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.038, 0.16, 16), gunMetal);
      venturi.rotation.x = Math.PI / 2;
      venturi.position.set(0, 0.02, 0.34);
      rpg.add(venturi);

      const muzzleRing = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.07, 16), gunMetal);
      muzzleRing.rotation.x = Math.PI / 2;
      muzzleRing.position.set(0, 0.02, -0.62);
      rpg.add(muzzleRing);

      const heatShield = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.38, 16), woodMat);
      heatShield.rotation.x = Math.PI / 2;
      heatShield.position.set(0, 0.02, -0.12);
      rpg.add(heatShield);

      const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.26, 16), darkPolymer);
      warhead.rotation.x = -Math.PI / 2;
      warhead.position.set(0, 0.02, -0.78);
      rpg.add(warhead);

      const rocketMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.24, 14), oliveMat);
      rocketMotor.rotation.x = Math.PI / 2;
      rocketMotor.position.set(0, 0.02, -0.56);
      rpg.add(rocketMotor);

      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.12, 0.046), darkPolymer);
      grip.position.set(0, -0.06, -0.24);
      rpg.add(grip);

      const rpgSight = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.055, 0.04), gunMetal);
      rpgSight.position.set(-0.032, 0.075, -0.22);
      rpg.add(rpgSight);
      weaponModels.rpg = rpg;

      Object.values(weaponModels).forEach((m) => {
        m.visible = false;
        weaponRoot.add(m);
      });
      selectWeapon('m4', true);
    }

    function selectWeapon(key) {
      if (!WEAPONS[key] || player.reloading) return;
      player.currentWeapon = key;
      player.aiming = false;
      document.getElementById('sniper-scope').style.display = 'none';
      weaponRoot.visible = true;

      Object.entries(weaponModels).forEach(([k, mesh]) => {
        mesh.visible = (k === key);
      });

      [1, 2, 3, 4].forEach((s) => {
        const el = document.getElementById(`slot-${s}`);
        const isSel = WEAPONS[key].slot === s;
        el.className = isSel
          ? 'px-1.5 py-0.5 rounded bg-amber-500 text-black font-bold'
          : 'px-1.5 py-0.5 rounded bg-slate-800 text-slate-300';
      });

      updateAmmoHUD();
    }

    function updateAmmoHUD() {
      const w = WEAPONS[player.currentWeapon];
      document.getElementById('weapon-name').textContent = w.name;
      document.getElementById('weapon-desc').textContent = w.desc;
      document.getElementById('ammo-mag').textContent = w.mag;
      document.getElementById('ammo-reserve').textContent = w.reserve;
    }

    function applySelectedPreset() {
      const p = PRESETS[selectedPresetKey] || PRESETS.assault;
      player.maxHp = p.hp;
      player.hp = p.hp;
      player.speed = p.speed;
      player.sprintSpeed = p.sprintSpeed;
      player.reloading = false;
      document.getElementById('reload-indicator').classList.add('hidden');

      document.getElementById('preset-hud-label').textContent = `${p.title} (ОЗ)`;
      document.getElementById('player-hp-text').textContent = player.hp;
      document.getElementById('player-hp-bar').style.width = '100%';

      selectWeapon(p.weapon);
    }

    // =========================================================================
    // 7. СОЮЗНИКИ, ВРАГИ И БРОНЕТЕХНИКА
    // =========================================================================
    function createSoldierMesh(isAlly) {
      const group = new THREE.Group();
      const uniformColor = isAlly ? 0x2d4a3e : 0x4a2525;
      const armorColor = isAlly ? 0x1e293b : 0x27272a;

      const bodyMat = new THREE.MeshStandardMaterial({ color: uniformColor, roughness: 0.8 });
      const armorMat = new THREE.MeshStandardMaterial({ color: armorColor, roughness: 0.6 });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.95, 0.42), armorMat);
      torso.position.y = 1.25;
      torso.castShadow = true;
      group.add(torso);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.85, 0.28), bodyMat);
      legL.position.set(-0.18, 0.42, 0);
      group.add(legL);

      const legR = legL.clone();
      legR.position.x = 0.18;
      group.add(legR);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), bodyMat);
      head.position.y = 1.92;
      group.add(head);

      const visorMat = new THREE.MeshBasicMaterial({ color: isAlly ? 0x38bdf8 : 0xef4444 });
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.12), visorMat);
      visor.position.set(0, 1.94, 0.21);
      group.add(visor);

      const gun = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.1, 0.72),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7 })
      );
      gun.position.set(0.28, 1.32, 0.35);
      group.add(gun);

      const hotColor = isAlly ? 0xffd166 : 0xff5400;
      const hotEmissive = isAlly ? 0xf59e0b : 0xff2a00;
      registerHotMesh(torso, armorColor, hotColor, hotEmissive);
      registerHotMesh(head, uniformColor, 0xffffff, 0xffaa00);
      registerHotMesh(legL, uniformColor, hotColor, hotEmissive);
      registerHotMesh(legR, uniformColor, hotColor, hotEmissive);

      return { group, legL, legR };
    }

    function spawnAlly(x, z) {
      const y = getTerrainHeight(x, z);
      const { group, legL, legR } = createSoldierMesh(true);
      group.position.set(x, y, z);
      scene.add(group);

      allies.push({
        mesh: group, legL, legR,
        pos: group.position,
        hp: 130,
        maxHp: 130,
        fireCooldown: Math.random() * 0.5,
        anchorAngle: Math.atan2(z, x),
        walkPhase: Math.random() * 6
      });
      document.getElementById('allies-count').textContent = allies.length;
    }

    function spawnEnemy(type = 'infantry') {
      const dirIdx = Math.floor(Math.random() * 4);
      const spread = (Math.random() - 0.5) * 95;
      const dist = 165 + Math.random() * 45;
      let x = 0, z = 0;
      if (dirIdx === 0) { x = spread; z = -dist; }
      else if (dirIdx === 1) { x = spread; z = dist; }
      else if (dirIdx === 2) { x = -dist; z = spread; }
      else { x = dist; z = spread; }

      const y = getTerrainHeight(x, z);

      if (type === 'vehicle') {
        const vGroup = new THREE.Group();
        const hullMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.7, metalness: 0.4 });
        const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 4.8), hullMat);
        hull.position.y = 1.1;
        hull.castShadow = true;
        vGroup.add(hull);

        const turret = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 1.5), hullMat);
        turret.position.set(0, 2.05, -0.3);
        vGroup.add(turret);

        const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.1, 8), hullMat);
        gun.rotation.x = Math.PI / 2;
        gun.position.set(0, 2.1, 1.1);
        vGroup.add(gun);

        const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.45, 12);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827 });
        [[-1.35, 0.55, 1.5], [1.35, 0.55, 1.5], [-1.35, 0.55, -1.5], [1.35, 0.55, -1.5]].forEach(([wx, wy, wz]) => {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.position.set(wx, wy, wz);
          vGroup.add(w);
        });

        registerHotMesh(hull, 0x3b2f2f, 0xff8800, 0xff4500);
        registerHotMesh(turret, 0x3b2f2f, 0xffcc00, 0xff6600);

        vGroup.position.set(x, y, z);
        scene.add(vGroup);

        enemies.push({
          type: 'vehicle',
          mesh: vGroup,
          pos: vGroup.position,
          hp: 360 + gameState.wave * 45,
          maxHp: 360 + gameState.wave * 45,
          speed: 9.2,
          fireCooldown: 1.5,
          radius: 2.6,
          damage: 18
        });
      } else {
        const isHeavy = (type === 'heavy');
        const { group, legL, legR } = createSoldierMesh(false);
        if (isHeavy) group.scale.set(1.22, 1.22, 1.22);
        group.position.set(x, y, z);
        scene.add(group);

        enemies.push({
          type,
          mesh: group,
          legL, legR,
          pos: group.position,
          hp: isHeavy ? (160 + gameState.wave * 20) : (75 + gameState.wave * 10),
          maxHp: isHeavy ? (160 + gameState.wave * 20) : (75 + gameState.wave * 10),
          speed: isHeavy ? 4.3 : (5.8 + Math.random() * 1.4),
          fireCooldown: 0.8 + Math.random(),
          radius: 0.9,
          damage: isHeavy ? 11 : 6,
          walkPhase: Math.random() * 6
        });
      }
    }

    // =========================================================================
    // 8. УПРАВЛЕНИЕ ВОЛНАМИ ПРОТИВНИКА
    // =========================================================================
    function startNextWave() {
      gameState.waveInProgress = true;
      const w = gameState.wave;
      document.getElementById('wave-num').textContent = w;

      const list = [];
      const infCount = 8 + w * 4;
      const heavyCount = Math.floor(w * 1.5);
      const vehCount = w >= 2 ? Math.min(5, Math.floor(w * 0.8)) : 0;

      for (let i = 0; i < infCount; i++) list.push('infantry');
      for (let i = 0; i < heavyCount; i++) list.push('heavy');
      for (let i = 0; i < vehCount; i++) list.push('vehicle');

      list.sort(() => Math.random() - 0.5);
      gameState.enemiesToSpawn = list;
      gameState.spawnTimer = 0.5;

      addRadioMessage('ШТАБ «КРЕПОСТЬ»', `Внимание! Начинается волна №${w}. Зафиксировано ${list.length} целей по периметру!`, 'amber');
      sound.playRadioChirp(false);
    }

    // =========================================================================
    // 9. СТРЕЛЬБА, СНАРЯДЫ И ВЗРЫВЫ
    // =========================================================================
    function fireTracer(start, dir, speed, colorHex, damage, isPlayer, isRocket = false, splashRadius = 0) {
      const geo = isRocket
        ? new THREE.CylinderGeometry(0.08, 0.08, 0.65, 8)
        : new THREE.BoxGeometry(0.07, 0.07, 1.35);
      if (isRocket) geo.rotateX(Math.PI / 2);

      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(start);
      mesh.lookAt(start.clone().add(dir));
      scene.add(mesh);

      projectiles.push({
        mesh,
        pos: mesh.position,
        vel: dir.clone().multiplyScalar(speed),
        damage,
        isPlayer,
        isRocket,
        splashRadius,
        life: 3.5
      });
    }

    function createExplosion(pos, radius, damage, fromPlayer = true) {
      sound.playExplosion(radius / 7);

      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(1, 14, 14),
        new THREE.MeshBasicMaterial({
          color: gameState.thermalOn || gameState.mode === 'AC130' ? 0xffffff : 0xff7b00,
          transparent: true,
          opacity: 0.92
        })
      );
      sphere.position.copy(pos);
      scene.add(sphere);

      let light = null;
      const activeLights = explosions.filter((ex) => ex.light !== null).length;
      if (activeLights < 8) {
        light = new THREE.PointLight(0xff6600, 5, radius * 3.5);
        light.position.copy(pos).add(new THREE.Vector3(0, 2, 0));
        scene.add(light);
      }

      explosions.push({
        mesh: sphere,
        light,
        maxRadius: radius,
        age: 0,
        duration: 0.55
      });

      const distToCam = camera.position.distanceTo(pos);
      if (distToCam < radius * 4 || gameState.mode === 'AC130') {
        player.recoilOffset += Math.min(0.14, (radius / Math.max(10, distToCam)) * 0.12);
      }

      if (damage > 0) {
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (!e) continue;
          const d = e.pos.distanceTo(pos);
          if (d <= radius) {
            const falloff = 1 - (d / radius) * 0.55;
            damageEnemy(i, damage * falloff, fromPlayer);
          }
        }
      }
    }

    function damageEnemy(idx, dmg, fromPlayer) {
      const e = enemies[idx];
      if (!e || e.dead) return;
      e.hp -= dmg;
      if (e.ai && e.hp > 0 && fromPlayer) provokeGuard(e);

      if (fromPlayer) {
        sound.playHitmarker();
        const hm = document.getElementById('hitmarker');
        hm.style.opacity = '1';
        clearTimeout(hm._t);
        hm._t = setTimeout(() => { hm.style.opacity = '0'; }, 110);
      }

      if (e.hp <= 0) {
        e.dead = true;
        const deathPos = e.pos.clone();
        const wasVehicle = (e.type === 'vehicle');

        if (e.ai) onGuardKilled(e); else scene.remove(e.mesh);
        enemies.splice(idx, 1);
        gameState.kills++;
        document.getElementById('kills-count').textContent = gameState.kills;

        if (wasVehicle) {
          createExplosion(deathPos.add(new THREE.Vector3(0, 1, 0)), 9, 80, false);
        }
      }
    }

    function playerShoot() {
      const w = WEAPONS[player.currentWeapon];
      if (player.reloading || player.fireCooldown > 0) return;
      if (w.mag <= 0) {
        startReload();
        return;
      }

      w.mag--;
      updateAmmoHUD();
      player.fireCooldown = w.fireRate;
      player.recoilOffset = Math.min(0.16, player.recoilOffset + w.recoil);
      sound.playGunshot(w.id);
      if (stealth.active) {
        const nr = STEALTH_NOISE[w.id] || 60;
        if (nr >= 60) stealth.loud++;
        emitNoise(player.pos, nr, 'gunshot');
      }

      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const spread = player.aiming ? w.adsSpread : w.spread;
      dir.x += (Math.random() - 0.5) * spread;
      dir.y += (Math.random() - 0.5) * spread;
      dir.z += (Math.random() - 0.5) * spread;
      dir.normalize();

      const start = camera.position.clone().add(dir.clone().multiplyScalar(0.9));
      start.y -= 0.12;

      const tracerColor = gameState.thermalOn ? 0xffffff : (w.isRocket ? 0xffaa00 : 0x38bdf8);
      fireTracer(start, dir, w.projectileSpeed, tracerColor, w.damage, true, !!w.isRocket, w.isRocket ? 11 : 0);

      if (w.mag === 0 && w.reserve > 0) {
        startReload();
      }
    }

    function startReload() {
      const w = WEAPONS[player.currentWeapon];
      if (player.reloading || w.mag === w.magSize || w.reserve <= 0) return;
      player.reloading = true;
      player.reloadTimer = w.reloadTime;
      player.aiming = false;
      document.getElementById('sniper-scope').style.display = 'none';
      weaponRoot.visible = true;
      document.getElementById('reload-indicator').classList.remove('hidden');
    }

    // =========================================================================
    // 10. УПРАВЛЕНИЕ AC-130 (БЕЗ ОРУЖИЯ В КАДРЕ + ЗАКРЫТЫЙ САЛОН)
    // =========================================================================
    function toggleAC130Mode(forceState = null) {
      const next = forceState !== null ? forceState : (gameState.mode === 'FPS' ? 'AC130' : 'FPS');
      if (next === gameState.mode) return;

      gameState.mode = next;
      sound.playRadioChirp(false);

      document.getElementById('sniper-scope').style.display = 'none';
      document.getElementById('fps-hud').classList.add('hidden');
      document.getElementById('ac130-hud').style.display = 'none';
      document.getElementById('ac130-walk-hud').style.display = 'none';
      document.getElementById('thermal-overlay').style.display = 'none';
      document.getElementById('thermal-scanlines').style.display = 'none';

      if (next === 'AC130') {
        if (gameState.radioOpen) toggleRadio(false);
        player.aiming = false;
        ac130.exteriorGroup.visible = true;
        ac130.interiorGroup.visible = false;

        const camWorld = ac130.mesh.position.clone().add(new THREE.Vector3(0, -3.2, 0));
        const toBase = new THREE.Vector3(0, 0, 0).sub(camWorld).normalize();
        ac130.gunnerYaw = Math.atan2(-toBase.x, -toBase.z);
        ac130.gunnerPitch = Math.asin(THREE.MathUtils.clamp(toBase.y, -0.95, 0.35));
        ac130.smoothGunnerYaw = ac130.gunnerYaw;
        ac130.smoothGunnerPitch = ac130.gunnerPitch;

        document.getElementById('ac130-hud').style.display = 'block';
        document.getElementById('thermal-scanlines').style.display = 'block';
        applyThermalVisuals(true, gameState.acThermalMode === 'BHOT');
        addRadioMessage('ПРИЗРАК-01 (AC-130)', 'Пульт вооружения активен. Свободный обзор включен. [E] — пройтись по отсеку.', 'sky');
      } else if (next === 'AC130_WALK') {
        ac130.exteriorGroup.visible = false;
        ac130.interiorGroup.visible = true;
        ac130.walkPos.set(-0.35, 1.65, 0.35);
        ac130.walkYaw = -Math.PI / 2;
        ac130.walkPitch = -0.05;
        ac130.smoothWalkYaw = ac130.walkYaw;
        ac130.smoothWalkPitch = ac130.walkPitch;

        document.getElementById('ac130-walk-hud').style.display = 'block';
        applyThermalVisuals(false, false);
        camera.fov = 74;
        camera.updateProjectionMatrix();
        addRadioMessage('БОРТ «ПРИЗРАК-01»', 'Вы в закрытом отсеке AC-130 (без оружия в руках). [E] — за пульт орудий.', 'sky');
      } else {
        ac130.exteriorGroup.visible = true;
        ac130.interiorGroup.visible = false;

        document.getElementById('fps-hud').classList.remove('hidden');
        document.getElementById('thermal-scanlines').style.display = gameState.thermalOn ? 'block' : 'none';
        document.getElementById('thermal-overlay').style.display = gameState.thermalOn ? 'block' : 'none';
        applyThermalVisuals(gameState.thermalOn, false);
        camera.fov = 72;
        camera.updateProjectionMatrix();
        selectWeapon(player.currentWeapon);
        addRadioMessage('БЕРКУТ-1', 'Возвращаюсь к командованию на земле.', 'emerald');
      }
    }

    function setAC130Weapon(num) {
      ac130.weapon = num;
      [1, 2, 3].forEach((i) => {
        const el = document.getElementById(`ac-wep-${i}`);
        el.className = (i === num)
          ? 'px-4 py-2 rounded bg-white text-black font-bold border-2 border-white text-xs sm:text-sm'
          : 'px-4 py-2 rounded bg-black/70 text-white border border-white/40 text-xs sm:text-sm';
      });
      const ring = document.getElementById('ac-spread-ring');
      const sizes = { 1: 28, 2: 52, 3: 88 };
      ring.style.width = sizes[num] + 'px';
      ring.style.height = sizes[num] + 'px';
    }

    function getAC130AimPoint() {
      const origin = camera.position.clone();
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

      let t = 0;
      const maxDist = 480;
      const step = 4;
      for (t = 10; t < maxDist; t += step) {
        const p = origin.clone().addScaledVector(dir, t);
        const h = getTerrainHeight(p.x, p.z);
        if (p.y <= h) {
          let lo = t - step;
          let hi = t;
          for (let k = 0; k < 6; k++) {
            const mid = (lo + hi) * 0.5;
            const mp = origin.clone().addScaledVector(dir, mid);
            if (mp.y <= getTerrainHeight(mp.x, mp.z)) hi = mid;
            else lo = mid;
          }
          const hitPt = origin.clone().addScaledVector(dir, (lo + hi) * 0.5);
          hitPt.y = getTerrainHeight(hitPt.x, hitPt.z);
          return hitPt;
        }
      }

      const fallback = origin.clone().addScaledVector(dir, 260);
      fallback.x = THREE.MathUtils.clamp(fallback.x, -MAP_RADIUS, MAP_RADIUS);
      fallback.z = THREE.MathUtils.clamp(fallback.z, -MAP_RADIUS, MAP_RADIUS);
      fallback.y = getTerrainHeight(fallback.x, fallback.z);
      return fallback;
    }

    function fireAC130Weapon(targetPoint = null) {
      const w = ac130.weapon;
      if (ac130.cooldowns[w] > 0) return;

      const origin = ac130.mesh.position.clone().add(new THREE.Vector3(0, -2, 0));
      const aimPos = (targetPoint || ac130.lookTarget).clone();

      if (w === 1) {
        ac130.cooldowns[1] = 0.065;
        sound.playAC130Shot(1);
        aimPos.x += (Math.random() - 0.5) * 5.0;
        aimPos.z += (Math.random() - 0.5) * 5.0;
        aimPos.y = getTerrainHeight(aimPos.x, aimPos.z);
        const dir = aimPos.sub(origin).normalize();
        fireTracer(origin, dir, 270, 0xffffff, 55, true, true, 4.2);
      } else if (w === 2) {
        ac130.cooldowns[2] = 0.42;
        sound.playAC130Shot(2);
        aimPos.x += (Math.random() - 0.5) * 2.8;
        aimPos.z += (Math.random() - 0.5) * 2.8;
        aimPos.y = getTerrainHeight(aimPos.x, aimPos.z);
        const dir = aimPos.sub(origin).normalize();
        fireTracer(origin, dir, 230, 0xfef08a, 160, true, true, 9.5);
      } else if (w === 3) {
        ac130.cooldowns[3] = 2.6;
        sound.playAC130Shot(3);
        aimPos.y = getTerrainHeight(aimPos.x, aimPos.z);
        const dir = aimPos.sub(origin).normalize();
        fireTracer(origin, dir, 195, 0xffedd5, 480, true, true, 21.0);
      }
    }

    // =========================================================================
    // 11. ТЕПЛОВИЗОР (THERMAL VISION: WHOT / BHOT)
    // =========================================================================
    function togglePlayerThermal() {
      if (gameState.mode === 'AC130_WALK') return;

      if (gameState.mode === 'AC130') {
        gameState.acThermalMode = (gameState.acThermalMode === 'WHOT') ? 'BHOT' : 'WHOT';
        document.getElementById('ac-sensor-label').textContent =
          gameState.acThermalMode === 'WHOT' ? 'WHOT (ГОРЯЧЕЕ — БЕЛОЕ)' : 'BHOT (ГОРЯЧЕЕ — ЧЕРНОЕ)';
        applyThermalVisuals(true, gameState.acThermalMode === 'BHOT');
        sound.playThermalToggle(true);
        return;
      }

      gameState.thermalOn = !gameState.thermalOn;
      sound.playThermalToggle(gameState.thermalOn);

      document.getElementById('thermal-overlay').style.display = gameState.thermalOn ? 'block' : 'none';
      document.getElementById('thermal-scanlines').style.display = gameState.thermalOn ? 'block' : 'none';

      const badge = document.getElementById('badge-thermal');
      badge.className = gameState.thermalOn
        ? 'px-2 py-1 rounded bg-orange-500/30 border border-orange-400 text-orange-200 font-bold text-center'
        : 'px-2 py-1 rounded bg-slate-800/90 border border-slate-600 text-center';

      applyThermalVisuals(gameState.thermalOn, false);
    }

    function applyThermalVisuals(active, invertedBHOT) {
      if (!active) {
        scene.background.setHex(0x080d18);
        scene.fog.color.setHex(0x09101d);
        environmentMeshes.forEach((m) => {
          if (m.userData.isTerrain) {
            m.material.vertexColors = true;
            m.material.color.setHex(0xffffff);
            m.material.needsUpdate = true;
          } else if (m.userData.baseColor) {
            m.material.color.copy(m.userData.baseColor);
          }
        });
        thermalSensitiveMeshes.forEach((m) => {
          if (m.userData.baseColor) m.material.color.copy(m.userData.baseColor);
          if (m.material.emissive && m.userData.baseEmissive) m.material.emissive.copy(m.userData.baseEmissive);
        });
        return;
      }

      const isAC = (gameState.mode === 'AC130');
      const bgHex = isAC ? (invertedBHOT ? 0xd4d4d8 : 0x09090b) : 0x040b1c;
      const envHex = isAC ? (invertedBHOT ? 0xa1a1aa : 0x18181b) : 0x0b1b3d;

      scene.background.setHex(bgHex);
      scene.fog.color.setHex(bgHex);

      environmentMeshes.forEach((m) => {
        if (m.userData.isTerrain) {
          m.material.vertexColors = false;
          m.material.color.setHex(envHex);
          m.material.needsUpdate = true;
        } else {
          m.material.color.setHex(envHex);
        }
      });

      thermalSensitiveMeshes.forEach((m) => {
        if (isAC) {
          const hot = invertedBHOT ? 0x09090b : 0xffffff;
          m.material.color.setHex(hot);
          if (m.material.emissive) m.material.emissive.setHex(hot);
        } else {
          m.material.color.copy(m.userData.hotColor);
          if (m.material.emissive) m.material.emissive.copy(m.userData.hotEmissive);
        }
      });
    }

    // =========================================================================
    // 12. ИНТЕРАКТИВНАЯ ТАКТИЧЕСКАЯ РАЦИЯ
    // =========================================================================
    function toggleRadio(forceOpen = null) {
      if (gameState.gameOver || !gameState.started) return;
      const next = forceOpen !== null ? forceOpen : !gameState.radioOpen;
      gameState.radioOpen = next;

      const modal = document.getElementById('radio-modal');
      if (next) {
        sound.playRadioChirp(false);
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        if (document.pointerLockElement) document.exitPointerLock();
      } else {
        sound.playRadioChirp(true);
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        document.getElementById('game-canvas').requestPointerLock();
      }
    }

    function addRadioMessage(sender, text, color = 'emerald') {
      const feed = document.getElementById('radio-feed');
      const card = document.createElement('div');
      const borderMap = {
        emerald: 'border-emerald-400/70 text-emerald-300',
        sky: 'border-sky-400/70 text-sky-300',
        amber: 'border-amber-400/70 text-amber-300',
        red: 'border-red-400/70 text-red-300'
      };
      card.className = `bg-slate-950/85 backdrop-blur-md border-l-4 ${borderMap[color] || borderMap.emerald} px-3 py-2 rounded-r-xl shadow-lg text-xs transition-opacity duration-500`;
      card.innerHTML = `<div class="font-bold mono uppercase tracking-wider">[РАЦИЯ] ${sender}</div><div class="text-slate-200 mt-0.5">${text}</div>`;
      feed.appendChild(card);

      while (feed.children.length > 4) {
        feed.removeChild(feed.firstChild);
      }
      setTimeout(() => {
        card.style.opacity = '0';
        setTimeout(() => card.remove(), 500);
      }, 6500);
    }

    function setupRadioCommands() {
      document.getElementById('close-radio-btn').addEventListener('click', () => toggleRadio(false));

      document.getElementById('cmd-ac130-control').addEventListener('click', () => {
        toggleRadio(false);
        toggleAC130Mode('AC130');
      });

      document.getElementById('cmd-airstrike').addEventListener('click', () => {
        if (radioCooldowns.airstrike > 0) return;
        radioCooldowns.airstrike = 22;

        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(0, 0), camera);
        const dir = ray.ray.direction;
        const t = dir.y < -0.05 ? Math.min(180, -camera.position.y / dir.y) : 65;
        const strikePt = camera.position.clone().add(dir.clone().multiplyScalar(t));
        strikePt.y = getTerrainHeight(strikePt.x, strikePt.z);

        ac130.aiStrikeTarget = strikePt;
        ac130.aiStrikeTimer = 3.2;

        document.getElementById('radio-screen-status').textContent =
          `КООРДИНАТЫ ПЕРЕДАНЫ! AC-130 ОТКРЫВАЕТ ОГОНЬ ПО КВАДРАТУ (${Math.round(strikePt.x)}, ${Math.round(strikePt.z)})!`;
        addRadioMessage('ПРИЗРАК-01 (AC-130)', 'Цель захвачена! Накрываю квадрат 105-мм и 40-мм снарядами!', 'sky');
        toggleRadio(false);
      });

      document.getElementById('cmd-reinforce').addEventListener('click', () => {
        if (radioCooldowns.reinforce > 0) return;
        radioCooldowns.reinforce = 35;

        for (let i = 0; i < 4; i++) {
          const ang = Math.random() * Math.PI * 2;
          spawnAlly(Math.cos(ang) * 10, Math.sin(ang) * 10);
        }
        document.getElementById('radio-screen-status').textContent =
          'ДЕСАНТНАЯ ГРУППА «ЩИТ» ВЫСАЖЕНА НА ПЕРИМЕТР ШТАБА!';
        addRadioMessage('ОТДЕЛЕНИЕ «ЩИТ»', 'Прибыли на позицию! Занимаем огневые точки у штаба!', 'emerald');
        toggleRadio(false);
      });

      document.getElementById('cmd-supply').addEventListener('click', () => {
        if (radioCooldowns.supply > 0) return;
        radioCooldowns.supply = 28;

        const dropX = (Math.random() - 0.5) * 16;
        const dropZ = (Math.random() - 0.5) * 16 + 8;

        const crateGroup = new THREE.Group();
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 1.2, 1.5),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 })
        );
        crateGroup.add(box);

        const chute = new THREE.Mesh(
          new THREE.ConeGeometry(2.4, 2.2, 12, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide })
        );
        chute.position.y = 3.2;
        crateGroup.add(chute);

        const beacon = new THREE.PointLight(0x22c55e, 2.5, 16);
        beacon.position.y = 1.2;
        crateGroup.add(beacon);

        crateGroup.position.set(dropX, 42, dropZ);
        scene.add(crateGroup);
        supplyDrops.push({ mesh: crateGroup, chute, landed: false });

        document.getElementById('radio-screen-status').textContent =
          'КОНТЕЙНЕР С БОЕКОМПЛЕКТОМ И РЕМКОМПЛЕКТОМ СБРОШЕН В ЦЕНТР БАЗЫ!';
        addRadioMessage('СНАБЖЕНИЕ-2', 'Груз на парашюте пошел. Подберите зеленый контейнер у штаба.', 'amber');
        toggleRadio(false);
      });

      document.getElementById('cmd-squad-order').addEventListener('click', () => {
        gameState.squadStance = (gameState.squadStance === 'DEFEND') ? 'INTERCEPT' : 'DEFEND';
        const label = gameState.squadStance === 'DEFEND' ? 'КРУГОВАЯ ОБОРОНА' : 'ПЕРЕХВАТ НА РУБЕЖАХ';
        document.getElementById('squad-stance-label').textContent = label;
        document.getElementById('radio-screen-status').textContent = `ПРИКАЗ ПРИНЯТ: ${label}`;
        addRadioMessage('БОЙЦЫ ПЕРИМЕТРА', `Вас понял, командир! Переходим к тактике: ${label}.`, 'emerald');
        sound.playRadioChirp(false);
      });
    }

    // =========================================================================
    // 13. РЕАЛИСТИЧНАЯ КАМЕРА, СТАМИНА, ИИ, ФИЗИКА И МИНИКАРТА
    // =========================================================================
    function updateStamina(dt, isSprinting) {
      if (isSprinting) {
        player.stamina = Math.max(0, player.stamina - 28 * dt);
        if (player.stamina <= 0.5) {
          player.exhausted = true;
        }
      } else {
        const regenRate = player.exhausted ? 15 : 22;
        player.stamina = Math.min(player.maxStamina, player.stamina + regenRate * dt);
        if (player.exhausted && player.stamina >= 25) {
          player.exhausted = false;
        }
      }

      const pct = Math.round(player.stamina);
      const bar = document.getElementById('player-stamina-bar');
      const txt = document.getElementById('player-stamina-text');
      if (bar && txt) {
        bar.style.width = pct + '%';
        txt.textContent = pct + '%';
        bar.className = player.exhausted
          ? 'h-full bg-gradient-to-r from-red-500 to-amber-400 rounded-full transition-all duration-100'
          : 'h-full bg-gradient-to-r from-sky-500 to-cyan-300 rounded-full transition-all duration-100';
      }

      const walkBar = document.getElementById('walk-stamina-bar');
      const walkTxt = document.getElementById('walk-stamina-text');
      if (walkBar && walkTxt) {
        walkBar.style.width = pct + '%';
        walkTxt.textContent = pct + '%';
      }
    }

    function updatePlayer(dt) {
      if (gameState.mode !== 'FPS') {
        player.aiAutoTimer -= dt;
        if (player.aiAutoTimer <= 0 && enemies.length > 0) {
          player.aiAutoTimer = 0.35;
          const nearest = enemies[0];
          const dir = nearest.pos.clone().sub(player.pos).normalize();
          fireTracer(player.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), dir, 180, 0x38bdf8, 25, true);
        }
        return;
      }

      if (player.reloading) {
        player.reloadTimer -= dt;
        if (player.reloadTimer <= 0) {
          const w = WEAPONS[player.currentWeapon];
          const need = w.magSize - w.mag;
          const take = Math.min(need, w.reserve);
          w.mag += take;
          w.reserve -= take;
          player.reloading = false;
          document.getElementById('reload-indicator').classList.add('hidden');
          updateAmmoHUD();
        }
      }

      if (player.fireCooldown > 0) player.fireCooldown -= dt;
      if (mouseDown && !gameState.radioOpen && WEAPONS[player.currentWeapon].auto) {
        playerShoot();
      }

      const w = WEAPONS[player.currentWeapon];
      const targetFov = (player.aiming && !player.reloading) ? w.adsFov : 72;
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 13);
      camera.updateProjectionMatrix();

      if (player.currentWeapon === 'sniper' && player.aiming && !player.reloading) {
        document.getElementById('sniper-scope').style.display = 'block';
        weaponRoot.visible = false;
      } else {
        document.getElementById('sniper-scope').style.display = 'none';
        weaponRoot.visible = true;
      }

      const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
      const moveDir = new THREE.Vector3();

      let strafeInput = 0;
      if (keys['KeyW']) moveDir.add(forward);
      if (keys['KeyS']) moveDir.sub(forward);
      if (keys['KeyD']) { moveDir.add(right); strafeInput += 1; }
      if (keys['KeyA']) { moveDir.sub(right); strafeInput -= 1; }
      const isMoving = moveDir.lengthSq() > 0;
      if (isMoving) moveDir.normalize();

      const isStealth = gameState.missionType === 'STEALTH';
      if (isStealth && keys['ShiftLeft'] && isMoving) player.crouched = false;
      if (isStealth && keys['Space'] && player.crouched) player.crouched = false;
      const wantsSprint = keys['ShiftLeft'] && isMoving && !player.aiming && !player.exhausted && player.stamina > 0 && !(isStealth && player.crouched);
      updateStamina(dt, wantsSprint);

      let spd = wantsSprint ? player.sprintSpeed : (player.exhausted ? player.speed * 0.78 : player.speed);
      if (isStealth) {
        // Стелс: медленнее, присед — тихо и незаметно
        spd = (player.crouched ? 3.1 : (wantsSprint ? 10.5 : 6.2)) * (player.speed / 11.2) * (player.exhausted && !player.crouched ? 0.8 : 1);
        if (player.aiming) spd *= 0.6;
        player.crouchT += ((player.crouched ? 1 : 0) - player.crouchT) * Math.min(1, dt * 9);
        player.height = 2.1 - 0.85 * player.crouchT;
      }
      player.moving = isMoving;
      player.sprinting = wantsSprint;
      player.pos.x += moveDir.x * spd * dt;
      player.pos.z += moveDir.z * spd * dt;

      player.pos.x = THREE.MathUtils.clamp(player.pos.x, -MAP_RADIUS, MAP_RADIUS);
      player.pos.z = THREE.MathUtils.clamp(player.pos.z, -MAP_RADIUS, MAP_RADIUS);

      for (const obs of obstacles) {
        const dx = player.pos.x - obs.x;
        const dz = player.pos.z - obs.z;
        const blocks = isStealth ? ((player.pos.y - player.height) < obs.top - 0.3) : (player.pos.y < obs.top + 0.5);
        if (!obs.roof && blocks && Math.abs(dx) < obs.hw && Math.abs(dz) < obs.hd) {
          if (obs.hw - Math.abs(dx) < obs.hd - Math.abs(dz)) {
            player.pos.x += dx > 0 ? (obs.hw - Math.abs(dx)) : -(obs.hw - Math.abs(dx));
          } else {
            player.pos.z += dz > 0 ? (obs.hd - Math.abs(dz)) : -(obs.hd - Math.abs(dz));
          }
        }
      }

      const wasOnGround = player.onGround;
      const fallSpeed = Math.abs(player.vel.y);
      const groundY = getTerrainHeight(player.pos.x, player.pos.z) + player.height;
      if (isStealth && player.onGround && player.pos.y > groundY) player.pos.y = groundY;
      if (keys['Space'] && player.onGround && player.stamina >= 12 && !player.crouched) {
        player.vel.y = 8.2;
        player.onGround = false;
        player.stamina = Math.max(0, player.stamina - 12);
      }
      player.vel.y -= 21 * dt;
      player.pos.y += player.vel.y * dt;
      if (player.pos.y <= groundY) {
        if (!wasOnGround && fallSpeed > 4.5) {
          player.landingDip = Math.min(0.24, fallSpeed * 0.018);
        }
        player.pos.y = groundY;
        player.vel.y = 0;
        player.onGround = true;
      }

      const rotSmooth = Math.min(1, dt * 22);
      player.smoothYaw += (player.yaw - player.smoothYaw) * rotSmooth;
      player.smoothPitch += (player.pitch - player.smoothPitch) * rotSmooth;

      player.breathPhase += dt * (isMoving ? (wantsSprint ? 12 : 7.5) : 2.2);
      const breathY = isMoving
        ? Math.abs(Math.sin(player.breathPhase)) * (wantsSprint ? 0.09 : 0.045)
        : Math.sin(player.breathPhase) * 0.018;

      player.landingDip = Math.max(0, player.landingDip - dt * 0.65);

      const targetRoll = player.aiming ? 0 : (-strafeInput * (wantsSprint ? 0.036 : 0.018));
      player.camRoll += (targetRoll - player.camRoll) * Math.min(1, dt * 10);

      player.recoilOffset = Math.max(0, player.recoilOffset - dt * 0.45);

      camera.position.set(player.pos.x, player.pos.y + breathY - player.landingDip, player.pos.z);
      const euler = new THREE.Euler(
        player.smoothPitch + player.recoilOffset - player.landingDip * 0.25,
        player.smoothYaw,
        player.camRoll,
        'YXZ'
      );
      camera.quaternion.setFromEuler(euler);

      if (isMoving && player.onGround) {
        player.bobTimer += dt * (wantsSprint ? 14 : 9);
      }
      const bobX = Math.cos(player.bobTimer) * 0.008;
      const bobY = Math.abs(Math.sin(player.bobTimer)) * 0.008;

      const hold = getWeaponHold(player.currentWeapon);
      const targetWepX = player.aiming ? hold.ads[0] : hold.hip[0] + bobX;
      const targetWepY = player.aiming ? hold.ads[1] : hold.hip[1] - bobY - player.landingDip * 0.12;
      const targetWepZ = (player.aiming ? hold.ads[2] : hold.hip[2]) + player.recoilOffset * (player.aiming ? hold.adsRecoil : 0.6);

      weaponRoot.position.x += (targetWepX - weaponRoot.position.x) * Math.min(1, dt * 16);
      weaponRoot.position.y += (targetWepY - weaponRoot.position.y) * Math.min(1, dt * 16);
      weaponRoot.position.z += (targetWepZ - weaponRoot.position.z) * Math.min(1, dt * 16);
      weaponRoot.rotation.x = player.recoilOffset * 1.4 - (player.reloading ? 0.45 : 0);
      const targetWepYaw = player.aiming ? 0 : hold.yaw;
      weaponRoot.rotation.y += (targetWepYaw - weaponRoot.rotation.y) * Math.min(1, dt * 16);

      // Анимация перезарядки M4A1: магазин выходит вниз и возвращается на место
      const m4Mags = weaponModels.m4 && weaponModels.m4.userData.magMeshes;
      if (m4Mags) {
        let magY = 0;
        if (player.reloading && player.currentWeapon === 'm4') {
          const rp = 1 - player.reloadTimer / WEAPONS.m4.reloadTime;
          if (rp < 0.25) magY = -0.16 * (rp / 0.25);
          else if (rp < 0.5) magY = -0.16;
          else if (rp < 0.8) magY = -0.16 * (1 - (rp - 0.5) / 0.3);
        }
        m4Mags.forEach((m) => { m.position.y = magY; });
      }
      weaponRoot.rotation.z = -player.camRoll * 0.5;
    }

    function updateAC130(dt) {
      ac130.angle += dt * 0.14;
      const ax = Math.cos(ac130.angle) * ac130.orbitRadius;
      const az = Math.sin(ac130.angle) * ac130.orbitRadius;
      ac130.mesh.position.set(ax, ac130.altitude, az);

      const nextAngle = ac130.angle + 0.05;
      const tx = Math.cos(nextAngle) * ac130.orbitRadius;
      const tz = Math.sin(nextAngle) * ac130.orbitRadius;
      ac130.mesh.up.set(0, 1, 0);
      ac130.mesh.lookAt(tx, ac130.altitude, tz);
      ac130.mesh.rotateZ(-0.24);

      ac130.propellers.forEach((p) => { p.rotation.z += dt * 32; });

      [1, 2, 3].forEach((k) => {
        if (ac130.cooldowns[k] > 0) ac130.cooldowns[k] = Math.max(0, ac130.cooldowns[k] - dt);
      });

      if (ac130.aiStrikeTimer > 0 && ac130.aiStrikeTarget) {
        ac130.aiStrikeTimer -= dt;
        if (Math.random() < dt * 4.5) {
          const pt = ac130.aiStrikeTarget.clone();
          pt.x += (Math.random() - 0.5) * 18;
          pt.z += (Math.random() - 0.5) * 18;
          pt.y = getTerrainHeight(pt.x, pt.z);
          const origin = ac130.mesh.position.clone();
          const dir = pt.sub(origin).normalize();
          fireTracer(origin, dir, 220, 0xfef08a, 240, true, true, 14);
          sound.playAC130Shot(2);
        }
      }

      if (gameState.mode === 'AC130') {
        const keyLookSpeed = (0.85 / ac130.zoom) * dt;
        if (keys['KeyW']) ac130.gunnerPitch += keyLookSpeed;
        if (keys['KeyS']) ac130.gunnerPitch -= keyLookSpeed;
        if (keys['KeyA']) ac130.gunnerYaw += keyLookSpeed;
        if (keys['KeyD']) ac130.gunnerYaw -= keyLookSpeed;

        ac130.gunnerPitch = THREE.MathUtils.clamp(ac130.gunnerPitch, -1.48, 0.35);

        const gSmooth = Math.min(1, dt * 18);
        ac130.smoothGunnerYaw += (ac130.gunnerYaw - ac130.smoothGunnerYaw) * gSmooth;
        ac130.smoothGunnerPitch += (ac130.gunnerPitch - ac130.smoothGunnerPitch) * gSmooth;
        ac130.zoom += (ac130.targetZoom - ac130.zoom) * Math.min(1, dt * 12);

        camera.position.copy(ac130.mesh.position).add(new THREE.Vector3(0, -3.2, 0));
        const gunnerEuler = new THREE.Euler(ac130.smoothGunnerPitch, ac130.smoothGunnerYaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(gunnerEuler);
        camera.fov = 58 / ac130.zoom;
        camera.updateProjectionMatrix();

        ac130.lookTarget.copy(getAC130AimPoint());

        if (mouseDown) fireAC130Weapon();

        document.getElementById('ac-zoom-label').textContent = ac130.zoom.toFixed(1) + 'X';
        document.getElementById('ac-coords').textContent =
          `X:${Math.round(ac130.lookTarget.x)} Z:${Math.round(ac130.lookTarget.z)}`;

        const cd = ac130.cooldowns[ac130.weapon];
        const relEl = document.getElementById('ac-reload-text');
        if (cd > 0.15) {
          relEl.textContent = `ПЕРЕЗАРЯДКА ${cd.toFixed(1)}С`;
          relEl.className = 'absolute -bottom-7 text-xs font-bold tracking-widest bg-red-900/80 text-red-200 px-2 py-0.5 rounded';
        } else {
          relEl.textContent = 'ГОТОВ К ОГНЮ';
          relEl.className = 'absolute -bottom-7 text-xs font-bold tracking-widest bg-black/70 text-emerald-300 px-2 py-0.5 rounded';
        }
      } else if (gameState.mode === 'AC130_WALK') {
        const fwd = new THREE.Vector3(-Math.sin(ac130.walkYaw), 0, -Math.cos(ac130.walkYaw));
        const rgt = new THREE.Vector3(Math.cos(ac130.walkYaw), 0, -Math.sin(ac130.walkYaw));
        const move = new THREE.Vector3();

        let strafeWalk = 0;
        if (keys['KeyW']) move.add(fwd);
        if (keys['KeyS']) move.sub(fwd);
        if (keys['KeyD']) { move.add(rgt); strafeWalk += 1; }
        if (keys['KeyA']) { move.sub(rgt); strafeWalk -= 1; }
        const moving = move.lengthSq() > 0;
        if (moving) move.normalize();

        const sprinting = keys['ShiftLeft'] && moving && !player.exhausted && player.stamina > 0;
        updateStamina(dt, sprinting);

        const walkSpd = sprinting ? 5.6 : 3.4;
        ac130.walkPos.x += move.x * walkSpd * dt;
        ac130.walkPos.z += move.z * walkSpd * dt;

        ac130.walkPos.x = THREE.MathUtils.clamp(ac130.walkPos.x, -1.25, 1.25);
        ac130.walkPos.z = THREE.MathUtils.clamp(ac130.walkPos.z, -6.9, 6.9);

        const wSmooth = Math.min(1, dt * 20);
        ac130.smoothWalkYaw += (ac130.walkYaw - ac130.smoothWalkYaw) * wSmooth;
        ac130.smoothWalkPitch += (ac130.walkPitch - ac130.smoothWalkPitch) * wSmooth;

        const targetWalkRoll = -strafeWalk * 0.02;
        ac130.walkRoll += (targetWalkRoll - ac130.walkRoll) * Math.min(1, dt * 10);

        if (moving) ac130.walkBob += dt * (sprinting ? 13 : 8);
        const bobOffset = moving ? Math.abs(Math.sin(ac130.walkBob)) * 0.035 : Math.sin(clock.elapsedTime * 2.2) * 0.008;
        ac130.walkPos.y = 1.65 + bobOffset;

        ac130.mesh.updateMatrixWorld(true);
        const worldEye = ac130.walkPos.clone().applyMatrix4(ac130.mesh.matrixWorld);
        camera.position.copy(worldEye);

        const localQuat = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(ac130.smoothWalkPitch, ac130.smoothWalkYaw, ac130.walkRoll, 'YXZ')
        );
        camera.quaternion.copy(ac130.mesh.quaternion).multiply(localQuat);
      }
    }

    function updateAllies(dt) {
      for (let i = allies.length - 1; i >= 0; i--) {
        const a = allies[i];
        let nearest = null;
        let minDist = 115;
        for (const e of enemies) {
          const d = a.pos.distanceTo(e.pos);
          if (d < minDist) { minDist = d; nearest = e; }
        }

        const rad = gameState.squadStance === 'DEFEND' ? 16 : 36;
        const targetPos = new THREE.Vector3(
          Math.cos(a.anchorAngle) * rad,
          0,
          Math.sin(a.anchorAngle) * rad
        );
        if (nearest && gameState.squadStance === 'INTERCEPT' && minDist > 26) {
          targetPos.lerp(nearest.pos, 0.45);
        }

        const toTarget = targetPos.clone().sub(a.pos);
        toTarget.y = 0;
        if (toTarget.length() > 1.8) {
          toTarget.normalize();
          a.pos.x += toTarget.x * 6.5 * dt;
          a.pos.z += toTarget.z * 6.5 * dt;
          a.walkPhase += dt * 10;
          a.legL.rotation.x = Math.sin(a.walkPhase) * 0.5;
          a.legR.rotation.x = -Math.sin(a.walkPhase) * 0.5;
        } else {
          a.legL.rotation.x = 0;
          a.legR.rotation.x = 0;
        }
        a.pos.y = getTerrainHeight(a.pos.x, a.pos.z);

        if (nearest) {
          a.mesh.lookAt(nearest.pos.x, a.pos.y, nearest.pos.z);
          a.fireCooldown -= dt;
          if (a.fireCooldown <= 0) {
            a.fireCooldown = 0.45 + Math.random() * 0.35;
            const start = a.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
            const dir = nearest.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(start).normalize();
            dir.x += (Math.random() - 0.5) * 0.04;
            dir.z += (Math.random() - 0.5) * 0.04;
            fireTracer(start, dir.normalize(), 165, gameState.thermalOn ? 0xffffff : 0x34d399, 22, false);
          }
        }
      }
      document.getElementById('allies-count').textContent = allies.length;
    }

    function updateEnemies(dt) {
      let baseUnderAttack = false;

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        const distToBase = Math.hypot(e.pos.x, e.pos.z);
        if (distToBase < 34) baseUnderAttack = true;

        let targetPos = BASE_POS.clone();
        let targetType = 'BASE';
        let targetObj = null;

        const dPlayer = e.pos.distanceTo(player.pos);
        if (dPlayer < 45 && gameState.mode === 'FPS') {
          targetPos = player.pos.clone();
          targetType = 'PLAYER';
        } else {
          for (const a of allies) {
            if (e.pos.distanceTo(a.pos) < 35) {
              targetPos = a.pos.clone();
              targetType = 'ALLY';
              targetObj = a;
              break;
            }
          }
        }

        const stopDist = (targetType === 'BASE') ? 13 : 22;
        const dirToTarget = targetPos.clone().sub(e.pos);
        dirToTarget.y = 0;
        const dist = dirToTarget.length();

        if (dist > stopDist) {
          dirToTarget.normalize();
          e.pos.x += dirToTarget.x * e.speed * dt;
          e.pos.z += dirToTarget.z * e.speed * dt;
          if (e.legL) {
            e.walkPhase += dt * 9;
            e.legL.rotation.x = Math.sin(e.walkPhase) * 0.55;
            e.legR.rotation.x = -Math.sin(e.walkPhase) * 0.55;
          }
        }
        e.pos.y = getTerrainHeight(e.pos.x, e.pos.z);
        e.mesh.lookAt(targetPos.x, e.pos.y, targetPos.z);

        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && dist < 75) {
          e.fireCooldown = e.type === 'vehicle' ? 1.4 : (1.1 + Math.random() * 0.8);
          const muzzle = e.pos.clone().add(new THREE.Vector3(0, e.type === 'vehicle' ? 2.1 : 1.4, 0));
          const aim = targetPos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(muzzle).normalize();
          fireTracer(muzzle, aim, 130, gameState.thermalOn ? 0xffaa00 : 0xef4444, e.damage, false);

          if (targetType === 'BASE' && dist <= 22) {
            damageBase(e.damage);
          } else if (targetType === 'PLAYER' && Math.random() < 0.38) {
            damagePlayer(e.damage);
          } else if (targetType === 'ALLY' && targetObj && Math.random() < 0.45) {
            targetObj.hp -= e.damage;
            if (targetObj.hp <= 0) {
              const aIdx = allies.indexOf(targetObj);
              if (aIdx !== -1) {
                scene.remove(targetObj.mesh);
                allies.splice(aIdx, 1);
              }
            }
          }
        }
      }

      const alertEl = document.getElementById('base-alert');
      if (baseUnderAttack) alertEl.classList.remove('hidden');
      else alertEl.classList.add('hidden');
    }

    function damagePlayer(amount) {
      if (gameState.mode !== 'FPS' || gameState.gameOver) return;
      player.hp = Math.max(0, player.hp - amount);
      document.getElementById('player-hp-text').textContent = Math.round(player.hp);
      document.getElementById('player-hp-bar').style.width = (player.hp / player.maxHp * 100) + '%';

      const flash = document.getElementById('damage-flash');
      flash.style.opacity = '1';
      setTimeout(() => { flash.style.opacity = '0'; }, 160);

      if (player.hp <= 0) {
        endGame(false, gameState.missionType === 'STEALTH' ? 'ВАС УБИЛИ. ЗАДАНИЕ ПРОВАЛЕНО.' : 'БОЕЦ ПОГИБ В БОЮ. ПЕРИМЕТР ОСТАЛСЯ БЕЗ КОМАНДИРА.');
      }
    }

    function damageBase(amount) {
      if (gameState.gameOver) return;
      gameState.baseHp = Math.max(0, gameState.baseHp - amount);
      const pct = Math.round((gameState.baseHp / gameState.baseMaxHp) * 100);
      document.getElementById('base-hp-text').textContent = pct + '%';
      document.getElementById('base-hp-bar').style.width = pct + '%';

      if (gameState.baseHp <= 0) {
        endGame(false, 'ШТАБ ФОБ «КРЕПОСТЬ» УНИЧТОЖЕН ПРОТИВНИКОМ.');
      }
    }

    function updateProjectilesAndEffects(dt) {
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.life -= dt;
        const step = p.vel.clone().multiplyScalar(dt);
        p.pos.add(step);

        let hit = false;
        const groundH = getTerrainHeight(p.pos.x, p.pos.z);
        if (p.pos.y <= groundH) {
          hit = true;
        }

        if (!hit && (p.isPlayer || p.vel.length() > 150)) {
          for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            const hitR = e.radius + (p.isRocket ? 1.2 : 0.45);
            if (Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < hitR && Math.abs(p.pos.y - (e.pos.y + 1.1)) < 1.6) {
              hit = true;
              if (!p.isRocket) {
                const headshot = !!e.ai && p.isPlayer && p.pos.y > e.pos.y + 1.68;
                damageEnemy(j, p.damage * (headshot ? 2.5 : 1), p.isPlayer);
              }
              break;
            }
          }
        }

        if (hit || p.life <= 0) {
          if (hit && p.isRocket) {
            createExplosion(p.pos.clone(), p.splashRadius || 10, p.damage, p.isPlayer);
          }
          scene.remove(p.mesh);
          projectiles.splice(i, 1);
        }
      }

      for (let i = explosions.length - 1; i >= 0; i--) {
        const ex = explosions[i];
        ex.age += dt;
        const t = ex.age / ex.duration;
        if (t >= 1) {
          scene.remove(ex.mesh);
          if (ex.light) scene.remove(ex.light);
          explosions.splice(i, 1);
        } else {
          const s = 1 + t * ex.maxRadius;
          ex.mesh.scale.set(s, s, s);
          ex.mesh.material.opacity = (1 - t) * 0.9;
          if (ex.light) ex.light.intensity = (1 - t) * 5;
        }
      }

      for (let i = supplyDrops.length - 1; i >= 0; i--) {
        const drop = supplyDrops[i];
        const gy = getTerrainHeight(drop.mesh.position.x, drop.mesh.position.z) + 0.6;
        if (!drop.landed) {
          drop.mesh.position.y -= 9.5 * dt;
          if (drop.mesh.position.y <= gy) {
            drop.mesh.position.y = gy;
            drop.landed = true;
            drop.mesh.remove(drop.chute);
          }
        }
        if (drop.mesh.position.distanceTo(player.pos) < 3.6) {
          player.hp = player.maxHp;
          player.stamina = player.maxStamina;
          player.exhausted = false;
          document.getElementById('player-hp-text').textContent = player.hp;
          document.getElementById('player-hp-bar').style.width = '100%';

          gameState.baseHp = Math.min(gameState.baseMaxHp, gameState.baseHp + 250);
          const pct = Math.round((gameState.baseHp / gameState.baseMaxHp) * 100);
          document.getElementById('base-hp-text').textContent = pct + '%';
          document.getElementById('base-hp-bar').style.width = pct + '%';

          Object.values(WEAPONS).forEach((w) => {
            w.mag = w.magSize;
            w.reserve = w.magSize * 6;
          });
          updateAmmoHUD();
          sound.playRadioChirp(false);
          addRadioMessage('СНАБЖЕНИЕ', 'Боекомплект пополнен, здоровье и силы восстановлены, укрепления штаба отремонтированы!', 'emerald');

          scene.remove(drop.mesh);
          supplyDrops.splice(i, 1);
        }
      }
    }

    function updateRadioCooldowns(dt) {
      ['airstrike', 'reinforce', 'supply'].forEach((k) => {
        if (radioCooldowns[k] > 0) {
          radioCooldowns[k] = Math.max(0, radioCooldowns[k] - dt);
        }
        const badge = document.getElementById(`cd-${k}`);
        const btn = document.getElementById(`cmd-${k}`);
        if (radioCooldowns[k] > 0) {
          badge.textContent = `${Math.ceil(radioCooldowns[k])} СЕК`;
          btn.disabled = true;
          btn.style.opacity = '0.55';
        } else {
          badge.textContent = 'ГОТОВО';
          btn.disabled = false;
          btn.style.opacity = '1';
        }
      });
    }

    function drawMinimap() {
      const cvs = document.getElementById('minimap');
      const ctx = cvs.getContext('2d');
      const w = cvs.width, h = cvs.height;
      const cx = w / 2, cy = h / 2;
      const scale = 0.36;

      ctx.fillStyle = '#09111e';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1;
      [22, 44, 64].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - 4, cy - 4, 8, 8);

      ctx.fillStyle = '#34d399';
      allies.forEach((a) => {
        ctx.beginPath();
        ctx.arc(cx + a.pos.x * scale, cy + a.pos.z * scale, 2.3, 0, Math.PI * 2);
        ctx.fill();
      });

      enemies.forEach((e) => {
        ctx.fillStyle = e.type === 'vehicle' ? '#f59e0b' : '#ef4444';
        const ex = cx + e.pos.x * scale;
        const ey = cy + e.pos.z * scale;
        ctx.beginPath();
        ctx.arc(ex, ey, e.type === 'vehicle' ? 3.5 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      });

      const px = cx + player.pos.x * scale;
      const py = cy + player.pos.z * scale;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    function endGame(victory, reason) {
      if (gameState.gameOver) return;
      gameState.gameOver = true;
      if (document.pointerLockElement) document.exitPointerLock();
      document.getElementById('ac130-hud').style.display = 'none';
      document.getElementById('ac130-walk-hud').style.display = 'none';
      document.getElementById('stealth-hud').classList.add('hidden');
      document.getElementById('radio-modal').classList.add('hidden');

      const ov = document.getElementById('start-overlay');
      ov.classList.remove('hidden');
      if (gameState.missionType === 'STEALTH') {
        const t = Math.floor(stealth.time);
        const mmss = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
        document.getElementById('overlay-title').textContent = victory ? 'МИССИЯ ВЫПОЛНЕНА' : 'МИССИЯ ПРОВАЛЕНА';
        document.getElementById('overlay-subtitle').innerHTML =
          `${reason}<br><span class="text-amber-400 font-bold">Ранг: ${stealthRank()} • Время: ${mmss} • Устранено: ${gameState.kills} • Тревог: ${stealth.alertCount} • Найдено тел: ${stealth.bodies}</span>`;
      } else {
        document.getElementById('overlay-title').textContent = 'ОБОРОНА ПРЕРВАНА';
        document.getElementById('overlay-subtitle').innerHTML =
          `${reason}<br><span class="text-amber-400 font-bold">Пройдено волн: ${gameState.wave} • Уничтожено противников: ${gameState.kills}</span>`;
      }
      const btn = document.getElementById('start-btn');
      btn.textContent = 'ПЕРЕЗАПУСТИТЬ МИССИЮ';
      btn.onclick = () => location.reload();
    }

    // =========================================================================
    // 14a. СТЕЛС-МИССИЯ «ТИХАЯ НОЧЬ»
    // =========================================================================
    // Задача: проникнуть в лагерь «Гнездо», отключить генератор, скачать данные
    // с терминала в штабе и уйти на точку эвакуации. Охрана видит, слышит и
    // находит тела. Присед, темнота, укрытия и отвлекающие камни — ваше оружие.
    const STEALTH_NOISE = { m4: 24, sniper: 34, lmg: 90, rpg: 120 }; // радиус шума выстрела, м
    const BASE_VIS = 40; // базовая дальность обзора охраны ночью, м

    const stealth = {
      active: false, built: false,
      obj: 0, hold: 0, time: 0,
      alertEver: false, alertCount: 0, bodies: 0, loud: 0,
      genOff: false, beamDet: 0, pebbles: 6, throwCd: 0, stepT: 0,
      objectives: [], lamps: [], beams: [], corpses: [], rocks: [],
      playerVis: 1, playerLit: false, playerNoise: 0, noiseShow: 0,
      marker: null, genPos: null, termPos: null, termScreen: null, termLight: null, genMesh: null,
      lastAlertMsg: -99, icons: null, topDet: 0, topDetGuard: null, bodyCooldown: 0
    };

    function angDiff(a, b) {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    // Прямая видимость с учётом высоты препятствий (присед за ящиком скрывает игрока)
    function stealthLosClear(ax, ay, az, bx, by, bz) {
      const dx = bx - ax, dz = bz - az, dy = by - ay;
      const dist = Math.hypot(dx, dz);
      const steps = Math.max(2, Math.ceil(dist / 1.2));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const x = ax + dx * t, z = az + dz * t, y = ay + dy * t;
        for (let k = 0; k < obstacles.length; k++) {
          const o = obstacles[k];
          if (Math.abs(x - o.x) < o.hw - 0.45 && Math.abs(z - o.z) < o.hd - 0.45 &&
              y < o.top && (o.bottom === undefined || y > o.bottom)) return false;
        }
      }
      return true;
    }

    function makeIconTexture(ch, color) {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = 'rgba(0,0,0,0.6)';
      x.beginPath(); x.arc(32, 32, 28, 0, Math.PI * 2); x.fill();
      x.lineWidth = 4; x.strokeStyle = color; x.stroke();
      x.fillStyle = color;
      x.font = 'bold 40px Inter, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(ch, 32, 35);
      return new THREE.CanvasTexture(c);
    }

    // ------------------------------- ОХРАНА ---------------------------------
    function guardBlocked(x, z) {
      const gh = getTerrainHeight(x, z);
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        if (o.roof) continue;
        if (o.top - gh < 0.9) continue;
        if (Math.abs(x - o.x) < o.hw - 0.1 && Math.abs(z - o.z) < o.hd - 0.1) return true;
      }
      return false;
    }

    function guardMove(e, tx, tz, speed, dt) {
      const dx = tx - e.pos.x, dz = tz - e.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.05) return d;
      const step = Math.min(d, speed * dt);
      const mx = dx / d * step, mz = dz / d * step;
      let moved = false;
      if (!guardBlocked(e.pos.x + mx, e.pos.z)) { e.pos.x += mx; moved = true; }
      if (!guardBlocked(e.pos.x, e.pos.z + mz)) { e.pos.z += mz; moved = true; }
      if (!moved) {
        const px = -mz, pz = mx;
        if (!guardBlocked(e.pos.x + px, e.pos.z + pz)) { e.pos.x += px; e.pos.z += pz; moved = true; }
        else if (!guardBlocked(e.pos.x - px, e.pos.z - pz)) { e.pos.x -= px; e.pos.z -= pz; moved = true; }
      }
      if (moved) e.ai.moved = true;
      return d;
    }

    function turnGuard(g, target, rate, dt) {
      const d = angDiff(target, g.yaw);
      g.yaw += Math.sign(d) * Math.min(Math.abs(d), rate * dt);
    }

    function makeGuard(o) {
      const { group, legL, legR } = createSoldierMesh(false);
      group.rotation.order = 'YXZ';
      const y = o.fixedY !== undefined ? o.fixedY : getTerrainHeight(o.x, o.z);
      group.position.set(o.x, y, o.z);
      scene.add(group);

      const icon = new THREE.Sprite(new THREE.SpriteMaterial({
        map: stealth.icons.sus, transparent: true, depthTest: false, fog: false
      }));
      icon.scale.set(0.9, 0.9, 1);
      icon.position.set(0, 2.85, 0);
      icon.renderOrder = 20;
      icon.visible = false;
      group.add(icon);

      const sentry = !!o.sentry;
      const yaw = o.yaw || 0;
      const e = {
        type: sentry ? 'sentry' : 'guard',
        mesh: group, legL, legR, pos: group.position,
        hp: 80, maxHp: 80, speed: 0, radius: 0.9,
        damage: sentry ? 14 : 8, fireCooldown: 0, walkPhase: Math.random() * 6,
        fixedY: o.fixedY,
        ai: {
          state: 'PATROL', det: 0, yaw, baseYaw: yaw,
          route: o.route || null, loop: !!o.loop, wp: 0, dir: 1, waitT: 0,
          home: { x: o.x, z: o.z },
          target: new THREE.Vector3(), lastSeen: new THREE.Vector3(),
          lookT: 0, searchT: 0, searchPt: null, searchCenter: new THREE.Vector3(), stuckT: 0,
          lostT: 0, fireCd: 0, seesPlayer: false,
          sweep: o.sweep || 0.6, sweepSpd: o.sweepSpd || 0.5, phase: Math.random() * 6,
          icon, moved: false, dead: false
        }
      };
      group.rotation.y = yaw;
      enemies.push(e);
      return e;
    }

    function setAlert(e, pos) {
      const g = e.ai;
      g.state = 'ALERT';
      g.det = 1;
      g.lostT = 0;
      g.fireCd = 0.7 + Math.random() * 0.5;
      if (pos) g.lastSeen.set(pos.x, 0, pos.z);
    }

    function setSearch(e, pos, t) {
      const g = e.ai;
      if (e.type === 'sentry') {
        g.state = 'INVESTIGATE';
        g.target.set(pos.x, 0, pos.z);
        g.lookT = 0;
        return;
      }
      g.state = 'SEARCH';
      g.searchT = t;
      g.searchCenter.set(pos.x, 0, pos.z);
      g.searchPt = null;
      g.det = Math.max(g.det, 0.5);
    }

    function enterAlert(e) {
      setAlert(e, player.pos);
      stealth.alertEver = true;
      stealth.alertCount++;
      sound.playTone('square', 900, 900, 0.1, 0.12);
      sound.playTone('square', 700, 700, 0.12, 0.12, 0.12);
      if (stealth.time - stealth.lastAlertMsg > 6) {
        stealth.lastAlertMsg = stealth.time;
        addRadioMessage('ОХРАНА', 'Нарушитель! Тревога по лагерю!', 'red');
      }
      for (const o of enemies) {
        if (!o.ai || o === e || o.ai.state === 'ALERT') continue;
        const d = Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z);
        if (d < 26) setAlert(o, player.pos);
        else if (d < 70) setSearch(o, player.pos, 16);
      }
    }

    function provokeGuard(e) {
      if (e.ai.state !== 'ALERT') enterAlert(e);
    }

    function triggerAlarm(pos, spotted) {
      sound.playTone('square', 620, 620, 0.2, 0.1);
      if (spotted) { stealth.alertEver = true; stealth.alertCount++; }
      for (const o of enemies) {
        if (!o.ai || o.ai.state === 'ALERT') continue;
        const d = Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z);
        if (d > 85) continue;
        if (spotted && d < 30 && o.type !== 'sentry') setAlert(o, pos);
        else setSearch(o, pos, 16);
      }
    }

    function emitNoise(pos, radius, kind) {
      if (!stealth.active || radius <= 0) return;
      stealth.noiseShow = Math.max(stealth.noiseShow, radius);
      for (const e of enemies) {
        const g = e.ai;
        if (!g || g.state === 'ALERT') continue;
        const d = Math.hypot(pos.x - e.pos.x, pos.z - e.pos.z);
        if (d > radius) continue;
        if (kind === 'gunshot' && d < radius * 0.5 && e.type !== 'sentry') {
          setSearch(e, pos, 18);
        } else if (g.state !== 'SEARCH') {
          g.state = 'INVESTIGATE';
          g.target.set(pos.x, 0, pos.z);
          g.lookT = 0;
          g.det = Math.max(g.det, 0.3);
        }
      }
    }

    function onGuardKilled(e) {
      const g = e.ai;
      g.dead = true;
      g.icon.visible = false;
      e.mesh.rotation.order = 'YXZ';
      e.mesh.rotation.x = -Math.PI / 2;
      e.mesh.rotation.y = g.yaw;
      const p = e.pos.clone();
      e.pos.y += 0.3;
      p.y += 0.3;
      stealth.corpses.push({ pos: p, found: false, mesh: e.mesh });
    }

    function checkBodies(e) {
      const g = e.ai;
      for (let i = 0; i < stealth.corpses.length; i++) {
        const c = stealth.corpses[i];
        if (c.found) continue;
        const dx = c.pos.x - e.pos.x, dz = c.pos.z - e.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 24) continue;
        if (d > 3 && Math.abs(angDiff(Math.atan2(dx, dz), g.yaw)) > 0.95) continue;
        if (!stealthLosClear(e.pos.x, e.pos.y + 1.6, e.pos.z, c.pos.x, c.pos.y + 0.3, c.pos.z)) continue;
        c.found = true;
        stealth.bodies++;
        addRadioMessage('ОХРАНА', 'Тело! Здесь враг — прочесать территорию!', 'red');
        triggerAlarm(c.pos, false);
        return;
      }
    }

    function guardFire(e, dist) {
      const g = e.ai;
      const muzzle = e.pos.clone();
      muzzle.y += e.type === 'sentry' ? 1.6 : 1.4;
      const aim = new THREE.Vector3(player.pos.x, player.pos.y - 0.4, player.pos.z).sub(muzzle).normalize();
      fireTracer(muzzle, aim, 140, gameState.thermalOn ? 0xffaa00 : 0xef4444, e.damage, false);
      sound.playNoise(0.07, 'bandpass', 1000, 300, 0.08);
      const p = THREE.MathUtils.clamp(0.62 - dist / 90, 0.15, 0.5);
      if (Math.random() < p) damagePlayer(e.damage);
      g.fireCd = e.type === 'sentry' ? 1.3 : 0.5 + Math.random() * 0.4;
    }

    function updateGuard(e, dt) {
      const g = e.ai;
      g.moved = false;
      const sentry = e.type === 'sentry';
      const alertish = g.state === 'ALERT' || g.state === 'SEARCH';
      const dark = stealth.genOff ? 0.7 : 1;
      const range = BASE_VIS * stealth.playerVis * dark * (sentry ? 1.25 : 1) * (alertish ? 1.25 : 1);

      const dx = player.pos.x - e.pos.x, dz = player.pos.z - e.pos.z;
      const dist = Math.hypot(dx, dz);
      let seen = false, k = 0;
      if (gameState.mode === 'FPS' && dist < range) {
        const fov = alertish ? 1.25 : 0.9;
        if (dist < 3 || Math.abs(angDiff(Math.atan2(dx, dz), g.yaw)) < fov) {
          if (stealthLosClear(e.pos.x, e.pos.y + 1.6, e.pos.z, player.pos.x, player.pos.y - 0.2, player.pos.z)) {
            seen = true;
            k = Math.max(0, 1 - dist / range);
          }
        }
      }
      g.seesPlayer = seen;
      if (seen) {
        const rate = (0.15 + 1.3 * Math.pow(k, 1.5)) * (g.state === 'SEARCH' ? 1.8 : 1) * (dist < 3 ? 3 : 1);
        g.det = Math.min(1, g.det + rate * dt);
        g.lastSeen.set(player.pos.x, 0, player.pos.z);
        if (g.det > stealth.topDet) { stealth.topDet = g.det; stealth.topDetGuard = e; }
      } else if (g.state !== 'ALERT') {
        g.det = Math.max(0, g.det - 0.3 * dt);
      }

      if (g.det >= 1 && g.state !== 'ALERT') enterAlert(e);
      else if (g.det >= 0.25 && g.state === 'PATROL') {
        g.state = 'INVESTIGATE';
        g.target.copy(g.lastSeen);
        g.lookT = 0;
      }
      if (g.state === 'PATROL' || g.state === 'INVESTIGATE') checkBodies(e);

      let walkSpd = 0;
      switch (g.state) {
        case 'PATROL': {
          if (sentry) {
            g.yaw = g.baseYaw + Math.sin(stealth.time * g.sweepSpd + g.phase) * g.sweep;
            break;
          }
          if (!g.route) {
            const dh = Math.hypot(g.home.x - e.pos.x, g.home.z - e.pos.z);
            if (dh > 1.2) {
              guardMove(e, g.home.x, g.home.z, 2.3, dt);
              walkSpd = 2.3;
              turnGuard(g, Math.atan2(g.home.x - e.pos.x, g.home.z - e.pos.z), 4, dt);
            } else {
              g.yaw = g.baseYaw + Math.sin(stealth.time * g.sweepSpd + g.phase) * g.sweep;
            }
            break;
          }
          const wp = g.route[g.wp];
          if (g.waitT > 0) {
            g.waitT -= dt;
            g.yaw += Math.sin(stealth.time * 1.3 + g.phase) * 0.5 * dt;
            break;
          }
          const d = guardMove(e, wp[0], wp[1], 2.3, dt);
          walkSpd = 2.3;
          if (d > 0.3) turnGuard(g, Math.atan2(wp[0] - e.pos.x, wp[1] - e.pos.z), 4, dt);
          if (d < 0.9) {
            g.waitT = wp[2] || 0;
            if (g.loop) g.wp = (g.wp + 1) % g.route.length;
            else {
              g.wp += g.dir;
              if (g.wp >= g.route.length || g.wp < 0) { g.dir *= -1; g.wp += 2 * g.dir; }
            }
          }
          break;
        }
        case 'INVESTIGATE': {
          if (seen) g.target.copy(g.lastSeen);
          if (sentry) {
            turnGuard(g, Math.atan2(g.target.x - e.pos.x, g.target.z - e.pos.z), 3, dt);
            g.lookT += dt;
            if (g.lookT > 4 && !seen) { g.state = 'PATROL'; g.det = Math.min(g.det, 0.15); }
            break;
          }
          const d = Math.hypot(g.target.x - e.pos.x, g.target.z - e.pos.z);
          if (d > 1.8) {
            const sp = seen ? 2.6 : 3.4;
            guardMove(e, g.target.x, g.target.z, sp, dt);
            walkSpd = sp;
            turnGuard(g, Math.atan2(g.target.x - e.pos.x, g.target.z - e.pos.z), 5, dt);
            g.lookT = 0;
          } else {
            g.lookT += dt;
            g.yaw += Math.sin(g.lookT * 2.2) * 1.1 * dt;
            if (g.lookT > 3.5 && !seen) { g.state = 'PATROL'; g.waitT = 0; g.det = Math.min(g.det, 0.15); }
          }
          break;
        }
        case 'SEARCH': {
          g.searchT -= dt;
          if (g.searchT <= 0) { g.state = 'PATROL'; g.det = Math.min(g.det, 0.1); break; }
          if (!g.searchPt || Math.hypot(g.searchPt.x - e.pos.x, g.searchPt.z - e.pos.z) < 1.5 || g.stuckT > 0.8) {
            g.searchPt = {
              x: g.searchCenter.x + (Math.random() - 0.5) * 18,
              z: g.searchCenter.z + (Math.random() - 0.5) * 18
            };
            g.stuckT = 0;
          }
          guardMove(e, g.searchPt.x, g.searchPt.z, 3.6, dt);
          walkSpd = 3.6;
          turnGuard(g, Math.atan2(g.searchPt.x - e.pos.x, g.searchPt.z - e.pos.z), 5, dt);
          if (g.moved) g.stuckT = 0; else g.stuckT += dt;
          break;
        }
        case 'ALERT': {
          if (seen) {
            g.lostT = 0;
            turnGuard(g, Math.atan2(dx, dz), 8, dt);
            if (!sentry && dist > 13) {
              guardMove(e, player.pos.x, player.pos.z, 6.0, dt);
              walkSpd = 6;
            }
            g.fireCd -= dt;
            if (g.fireCd <= 0 && dist < 60) guardFire(e, dist);
          } else {
            g.lostT += dt;
            turnGuard(g, Math.atan2(g.lastSeen.x - e.pos.x, g.lastSeen.z - e.pos.z), 5, dt);
            if (sentry) {
              if (g.lostT > 8) { g.state = 'PATROL'; g.det = 0; }
              break;
            }
            const d = Math.hypot(g.lastSeen.x - e.pos.x, g.lastSeen.z - e.pos.z);
            if (d > 1.8 && g.lostT < 10) {
              guardMove(e, g.lastSeen.x, g.lastSeen.z, 6.0, dt);
              walkSpd = 6;
            }
            if ((d <= 1.8 && g.lostT > 3) || g.lostT >= 10) setSearch(e, g.lastSeen, 14);
          }
          break;
        }
      }

      e.pos.y = e.fixedY !== undefined ? e.fixedY : getTerrainHeight(e.pos.x, e.pos.z);
      if (e.legL) {
        if (g.moved && walkSpd > 0) {
          e.walkPhase += dt * walkSpd * 3.2;
          e.legL.rotation.x = Math.sin(e.walkPhase) * 0.55;
          e.legR.rotation.x = -Math.sin(e.walkPhase) * 0.55;
        } else {
          e.legL.rotation.x = 0;
          e.legR.rotation.x = 0;
        }
      }
      e.mesh.rotation.y = g.yaw;

      const ic = g.icon;
      if (g.state === 'ALERT') {
        ic.visible = true; ic.material.map = stealth.icons.alert; ic.material.opacity = 1;
      } else if (g.state === 'SEARCH') {
        ic.visible = true; ic.material.map = stealth.icons.search; ic.material.opacity = 1;
      } else if (g.det > 0.12 || g.state === 'INVESTIGATE') {
        ic.visible = true; ic.material.map = stealth.icons.sus; ic.material.opacity = Math.max(0.4, g.det);
      } else {
        ic.visible = false;
      }
    }

    // --------------------------- МИР: ЛАГЕРЬ «ГНЕЗДО» -----------------------
    function addRoof(w, d, x, z, yBottom, yTop, color) {
      addStaticBox(w, yTop - yBottom, d, x, (yTop + yBottom) / 2, z, color, 0, false);
      obstacles.push({ x, z, hw: w / 2 + 0.45, hd: d / 2 + 0.45, top: yTop, bottom: yBottom, roof: true });
    }

    function buildStealthWorld() {
      if (stealth.built) return;
      stealth.built = true;
      const cx = ST_C.x, cz = ST_C.z;

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(68, 0.12, 56),
        new THREE.MeshStandardMaterial({ color: 0x2d333c, roughness: 0.95 })
      );
      slab.position.set(cx, 0.05, cz);
      slab.receiveShadow = true;
      scene.add(slab);
      registerEnvMesh(slab, 0x2d333c);

      // Периметр: ворота на юге (10 м), служебный проход в западной стене (5 м)
      const wallC = 0x4b5563;
      const wall = (w, d, dx, dz) => addStaticBox(w, 4.2, d, cx + dx, 2.1, cz + dz, wallC);
      wall(29, 0.9, -19.5, 28);
      wall(29, 0.9, 19.5, 28);
      wall(68, 0.9, 0, -28);
      wall(0.9, 56, 34, 0);
      wall(0.9, 25.5, -34, -15.25);
      wall(0.9, 25.5, -34, 15.25);

      // Угловые башни: южные — с прожекторами, северные — со снайперами-часовыми
      const lightBases = [];
      [[-34, 28], [34, 28], [-34, -28], [34, -28]].forEach(([dx, dz], i) => {
        const x = cx + dx, z = cz + dz;
        addStaticBox(3.6, 6.2, 3.6, x, 3.1, z, 0x3b4452);
        addStaticBox(5.0, 0.4, 5.0, x, 6.4, z, 0x4b5563, 0, false);
        addStaticBox(5.0, 0.9, 0.2, x, 7.1, z - 2.4, 0x64748b, 0, false);
        addStaticBox(5.0, 0.9, 0.2, x, 7.1, z + 2.4, 0x64748b, 0, false);
        addStaticBox(0.2, 0.9, 5.0, x - 2.4, 7.1, z, 0x64748b, 0, false);
        addStaticBox(0.2, 0.9, 5.0, x + 2.4, 7.1, z, 0x64748b, 0, false);
        if (i < 2) lightBases.push({ x, y: 8.0, z });
      });

      // Прожекторы
      lightBases.forEach((b, i) => {
        const light = new THREE.SpotLight(0xfff4cc, 4, 110, 0.3, 0.45, 1);
        light.position.set(b.x, b.y, b.z);
        scene.add(light);
        scene.add(light.target);
        const coneGeo = new THREE.CylinderGeometry(0.15, 1, 1, 18, 1, true);
        coneGeo.translate(0, -0.5, 0);
        const cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({
          color: 0xfff4cc, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide
        }));
        scene.add(cone);
        stealth.beams.push({
          base: b, light, cone, on: true, spot: { x: b.x, z: b.z + 20 },
          a0: i === 0 ? -0.4 : 0.4, aAmp: 0.9, aSpd: i === 0 ? 0.5 : 0.42, phase: i * 2.1
        });
      });

      // Штаб с одной дверью на юг (3 м)
      const hqc = 0x3c4350;
      const hq = (w, d, dx, dz) => addStaticBox(w, 4.4, d, cx + dx, 2.2, cz + dz, hqc);
      hq(6.5, 0.6, -4.75, -9);
      hq(6.5, 0.6, 4.75, -9);
      hq(16, 0.6, 0, -19);
      hq(0.6, 10, -8, -14);
      hq(0.6, 10, 8, -14);
      addRoof(16.8, 10.8, cx, cz - 14, 4.4, 4.8, 0x2b313b);
      addStaticBox(1.0, 2.2, 2.6, cx + 6.8, 1.1, cz - 15.5, 0x1f2937);
      addStaticBox(2.4, 0.9, 1.2, cx + 2.5, 0.45, cz - 13, 0x4a4f58);

      // Терминал (северо-западный угол штаба)
      const tx = cx - 6, tz = cz - 17.7;
      addStaticBox(1.8, 1.1, 0.9, tx, 0.55, tz, 0x2b3340);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.08), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
      screen.position.set(tx, 1.5, tz + 0.25);
      scene.add(screen);
      registerHotMesh(screen, 0x22d3ee, 0xffffff, 0xffffff);
      const tLight = new THREE.PointLight(0x22d3ee, 1.1, 10);
      tLight.position.set(tx, 2.2, tz + 1.6);
      scene.add(tLight);
      stealth.termScreen = screen;
      stealth.termLight = tLight;
      stealth.termPos = { x: tx, z: tz + 1.2 };

      // Генератор и будка
      addStaticBox(5, 3.4, 5.5, cx + 28, 1.7, cz - 5, 0x35403a);
      const gen = addStaticBox(2.4, 1.6, 1.8, cx + 26, 0.8, cz + 3, 0x6b4f1d);
      gen.material.emissive.setHex(0x553300);
      registerHotMesh(gen, 0x6b4f1d, 0xffaa33, 0xff6600);
      stealth.genMesh = gen;
      stealth.genPos = { x: cx + 26, z: cz + 3 };

      // Казарма, КПП, техника, контейнеры, ящики
      addStaticBox(14, 4.2, 8, cx - 21, 2.1, cz + 12, 0x3f4a3d);
      addStaticBox(3, 3, 3, cx + 11, 1.5, cz + 25.5, 0x4b5563);
      addStaticBox(6, 2.8, 2.6, cx + 20, 1.4, cz + 14, 0x3a3f35);
      addStaticBox(6, 2.8, 2.6, cx + 20, 1.4, cz + 8, 0x3a3f35, 0.1);
      addStaticBox(6, 2.6, 2.4, cx - 8, 1.3, cz + 20, 0x7a3b2e);
      addStaticBox(6, 2.6, 2.4, cx + 10, 1.3, cz + 21, 0x2f4f6f, 0.3);
      addStaticBox(6, 2.6, 2.4, cx - 26, 1.3, cz - 12, 0x5a6b3b, Math.PI / 2);
      addStaticBox(6, 2.6, 2.4, cx + 27, 1.3, cz - 19, 0x7a3b2e, Math.PI / 2);
      [[-11, 4], [-9.7, 4.3], [-10.4, 2.9], [14, -3], [15.3, -2.6], [-30, 8], [-29, 9.3]].forEach(([dx, dz]) => {
        addStaticBox(1.3, 1.2, 1.3, cx + dx, 0.6, cz + dz, 0x6b5a3a);
      });

      // Фонари (часть с реальным светом). Гаснут при отключении генератора.
      [[-9, 22, true], [9, 22, false], [0, 4, true], [-22, -8, false], [22, -12, false], [4, -7, true]].forEach(([dx, dz, withLight]) => {
        const x = cx + dx, z = cz + dz;
        addStaticBox(0.25, 6, 0.25, x, 3, z, 0x475569, 0, false);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
        bulb.position.set(x, 6.1, z);
        scene.add(bulb);
        registerHotMesh(bulb, 0xfff0b0, 0xffffff, 0xffffff);
        let light = null;
        if (withLight) {
          light = new THREE.PointLight(0xfff0c0, 1.6, 26);
          light.position.set(x, 6, z);
          scene.add(light);
        }
        stealth.lamps.push({ x, z, bulb, light, on: true });
      });

      // Точка эвакуации
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(5.6, 6.4, 40),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(ST_LZ.x, 0.12, ST_LZ.z);
      scene.add(ring);
      const lzLight = new THREE.PointLight(0x22c55e, 2, 30);
      lzLight.position.set(ST_LZ.x, 2, ST_LZ.z);
      scene.add(lzLight);

      // Маяк текущей цели
      const marker = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.2, 60, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })
      );
      scene.add(marker);
      stealth.marker = marker;

      stealth.objectives = [
        {
          text: 'ПРОНИКНУТЬ НА ТЕРРИТОРИЮ ЛАГЕРЯ «ГНЕЗДО»', type: 'reach', radius: 9,
          pos: { x: cx, z: cz + 20 },
          done: 'Вы внутри. Найдите генератор в восточной части лагеря.'
        },
        {
          text: 'ОТКЛЮЧИТЬ ГЕНЕРАТОР', type: 'hold', radius: 3.8, time: 4, label: 'ОТКЛЮЧЕНИЕ ПИТАНИЯ',
          pos: stealth.genPos,
          done: 'Питание отключено! Прожекторы погасли. Охрана идёт проверять генератор.',
          onDone() { stealthPowerOff(); }
        },
        {
          text: 'СКАЧАТЬ ДАННЫЕ С ТЕРМИНАЛА В ШТАБЕ', type: 'hold', radius: 3.2, time: 6, label: 'ЗАГРУЗКА ДАННЫХ',
          pos: stealth.termPos,
          done: 'Данные у нас! Охрана стягивается к штабу — уходите на точку эвакуации!',
          onDone() {
            stealth.termScreen.material.color.setHex(0x22c55e);
            stealth.termLight.color.setHex(0x22c55e);
            triggerAlarm(stealth.termPos, false);
          }
        },
        {
          text: 'ДОБРАТЬСЯ ДО ТОЧКИ ЭВАКУАЦИИ', type: 'reach', radius: 7,
          pos: { x: ST_LZ.x, z: ST_LZ.z },
          done: 'Вертолёт на подходе!'
        }
      ];
    }

    function stealthPowerOff() {
      stealth.genOff = true;
      stealth.lamps.forEach((l) => {
        l.on = false;
        l.bulb.material.color.setHex(0x2a2a2a);
        if (l.light) l.light.intensity = 0;
      });
      stealth.beams.forEach((b) => { b.on = false; b.light.intensity = 0; b.cone.visible = false; });
      stealth.genMesh.material.emissive.setHex(0x000000);
      const gp = stealth.genPos;
      emitNoise(gp, 14, 'misc');
      for (const o of enemies) {
        if (!o.ai || o.ai.state === 'ALERT' || o.type === 'sentry') continue;
        if (Math.hypot(o.pos.x - gp.x, o.pos.z - gp.z) < 70) {
          o.ai.state = 'INVESTIGATE';
          o.ai.target.set(gp.x, 0, gp.z);
          o.ai.lookT = 0;
          o.ai.det = Math.max(o.ai.det, 0.3);
        }
      }
    }

    function spawnStealthGuards() {
      const cx = ST_C.x, cz = ST_C.z;
      const R = (dx, dz, w) => [cx + dx, cz + dz, w || 0];

      // Полевые патрули
      makeGuard({ x: -24, z: -30, yaw: Math.PI, route: [[-24, -30, 2], [-22, -75, 0], [-16, -115, 2]] });
      makeGuard({ x: 38, z: -34, yaw: Math.PI, loop: true, route: [[38, -34, 1], [46, -92, 1], [36, -122, 2], [22, -92, 1]] });
      makeGuard({ x: 128, z: -30, yaw: Math.PI, loop: true, route: [[128, -30, 1], [150, -66, 2], [174, -40, 1], [150, -10, 2]] });

      // КПП
      makeGuard({ x: cx + 7, z: cz + 26, yaw: 0, sweep: 0.7, sweepSpd: 0.4 });
      makeGuard({ x: cx - 16, z: cz + 36, yaw: 0, route: [R(-16, 36, 2), R(16, 36, 2)] });

      // Двор
      makeGuard({ x: cx - 4, z: cz + 14, yaw: 0, loop: true, route: [R(-4, 14, 1), R(10, 14, 1), R(10, 2, 1), R(-4, 2, 1)] });
      makeGuard({ x: cx - 12, z: cz - 5, yaw: 0, loop: true, route: [R(-12, -5, 1), R(-12, -23, 1), R(12, -23, 1), R(12, -5, 1)] });
      // Внутри штаба
      makeGuard({ x: cx + 3, z: cz - 11, yaw: Math.PI, route: [R(3, -11, 3), R(3, -16.5, 4)] });

      // Часовые на северных башнях
      makeGuard({ x: cx - 34, z: cz - 28, yaw: Math.atan2(34, 28), sentry: true, fixedY: 6.6, sweep: 0.95, sweepSpd: 0.45 });
      makeGuard({ x: cx + 34, z: cz - 28, yaw: Math.atan2(-34, 28), sentry: true, fixedY: 6.6, sweep: 0.95, sweepSpd: 0.45 });
    }

    // ----------------------------- ЗАПУСК И ЦЕЛИ ----------------------------
    function startStealthMission() {
      gameState.missionType = 'STEALTH';
      stealth.active = true;
      stealth.icons = {
        sus: makeIconTexture('?', '#facc15'),
        search: makeIconTexture('?', '#fb923c'),
        alert: makeIconTexture('!', '#ef4444')
      };
      buildStealthWorld();
      spawnStealthGuards();

      allies.forEach((a) => scene.remove(a.mesh));
      allies.length = 0;
      gameState.waveInProgress = false;

      document.getElementById('hud-base-card').classList.add('hidden');
      document.getElementById('hud-wave-card').classList.add('hidden');
      document.getElementById('hud-map-card').style.marginLeft = 'auto';
      document.getElementById('minimap-legend').innerHTML =
        '<span class="text-sky-400">▲ ВЫ</span><span class="text-amber-300">◆ ЦЕЛЬ</span><span class="text-red-400">● ОХРАНА</span>';
      document.getElementById('badge-radio').textContent = '[F] УСТРАНИТЬ';
      document.getElementById('badge-ac').textContent = '[C] ПРИСЕСТЬ';
      document.getElementById('stealth-hud').classList.remove('hidden');

      player.pos.set(ST_START.x, getTerrainHeight(ST_START.x, ST_START.z) + player.height, ST_START.z);
      player.vel.set(0, 0, 0);
      player.yaw = 0; player.smoothYaw = 0;
      player.pitch = 0; player.smoothPitch = 0;

      updateObjectiveUI();
      addRadioMessage('КОМАНДОВАНИЕ', 'Задача: проникнуть в лагерь «Гнездо», отключить генератор, скачать данные и уйти. Без шума.', 'amber');
      addRadioMessage('КОМАНДОВАНИЕ', 'Присядьте [C] — вас труднее заметить. [F] — бесшумно убрать охранника. [G] — бросить камень.', 'sky');
    }

    function updateObjectiveUI() {
      const o = stealth.objectives[stealth.obj];
      if (!o) return;
      document.getElementById('st-obj-num').textContent = (stealth.obj + 1) + '/' + stealth.objectives.length;
      document.getElementById('st-obj-text').textContent = o.text;
    }

    function completeObjective() {
      const o = stealth.objectives[stealth.obj];
      sound.playRadioChirp(false);
      addRadioMessage('КОМАНДОВАНИЕ', o.done, 'emerald');
      if (o.onDone) o.onDone();
      stealth.obj++;
      stealth.hold = 0;
      if (stealth.obj >= stealth.objectives.length) {
        endGame(true, 'ДАННЫЕ ДОСТАВЛЕНЫ. ВЕРТОЛЁТ ЗАБРАЛ ГРУППУ С ТОЧКИ ЭВАКУАЦИИ.');
      } else {
        updateObjectiveUI();
      }
    }

    function stealthRank() {
      if (!stealth.alertEver && stealth.bodies === 0 && stealth.loud === 0) {
        return gameState.kills === 0 ? 'ПРИЗРАК (S)' : 'ТЕНЬ (A)';
      }
      if (!stealth.alertEver) return 'ТИХИЙ ОХОТНИК (B)';
      return stealth.alertCount <= 3 ? 'ОБНАРУЖЕН (C)' : 'ШУМНЫЙ ПРОРЫВ (D)';
    }

    // ------------------------- ДЕЙСТВИЯ ИГРОКА ------------------------------
    function findTakedownTarget() {
      let best = null, bd = 2.7;
      for (const e of enemies) {
        if (!e.ai || e.type !== 'guard' || e.ai.state === 'ALERT') continue;
        const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
        if (d < bd) { bd = d; best = e; }
      }
      return best;
    }

    function doTakedown() {
      if (!stealth.active || gameState.mode !== 'FPS') return;
      const e = findTakedownTarget();
      if (!e) return;
      const g = e.ai;
      const facing = Math.abs(angDiff(Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z), g.yaw)) < 0.8;
      if (facing && g.det > 0.6) { enterAlert(e); return; }
      const idx = enemies.indexOf(e);
      emitNoise(e.pos, 5, 'takedown');
      sound.playTone('triangle', 220, 60, 0.12, 0.2);
      player.recoilOffset = Math.min(0.16, player.recoilOffset + 0.07);
      damageEnemy(idx, 9999, false);
    }

    function throwPebble() {
      if (!stealth.active || gameState.mode !== 'FPS' || stealth.pebbles <= 0 || stealth.throwCd > 0) return;
      stealth.pebbles--;
      stealth.throwCd = 0.6;
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 })
      );
      mesh.position.copy(camera.position).add(dir.clone().multiplyScalar(0.6));
      scene.add(mesh);
      stealth.rocks.push({ mesh, vel: dir.multiplyScalar(17).add(new THREE.Vector3(0, 3, 0)) });
      sound.playTone('triangle', 500, 300, 0.06, 0.08);
    }

    function updateRocks(dt) {
      for (let i = stealth.rocks.length - 1; i >= 0; i--) {
        const r = stealth.rocks[i];
        r.vel.y -= 20 * dt;
        r.mesh.position.addScaledVector(r.vel, dt);
        const p = r.mesh.position;
        let hit = p.y <= getTerrainHeight(p.x, p.z) + 0.08;
        if (!hit) {
          for (let k = 0; k < obstacles.length; k++) {
            const o = obstacles[k];
            if (o.roof) continue;
            if (Math.abs(p.x - o.x) < o.hw - 0.4 && Math.abs(p.z - o.z) < o.hd - 0.4 && p.y < o.top) { hit = true; break; }
          }
        }
        if (hit) {
          emitNoise(p, 30, 'pebble');
          sound.playNoise(0.06, 'bandpass', 1800, 900, 0.07);
          scene.remove(r.mesh);
          stealth.rocks.splice(i, 1);
        }
      }
    }

    // ------------------------------ ОБНОВЛЕНИЕ ------------------------------
    function updateStealth(dt) {
      if (!stealth.active) return;
      stealth.time += dt;
      stealth.throwCd = Math.max(0, stealth.throwCd - dt);
      stealth.topDet = 0;
      stealth.topDetGuard = null;

      // Заметность игрока
      let lit = false;
      if (!stealth.genOff) {
        for (const l of stealth.lamps) {
          if (l.on && Math.hypot(player.pos.x - l.x, player.pos.z - l.z) < 13) { lit = true; break; }
        }
      }
      let inBeam = false;
      for (const b of stealth.beams) {
        if (!b.on) continue;
        const t = stealth.time;
        const a = b.a0 + Math.sin(t * b.aSpd + b.phase) * b.aAmp;
        const dist = 26 + Math.sin(t * 0.37 + b.phase * 1.7) * 10;
        b.spot.x = b.base.x + Math.sin(a) * dist;
        b.spot.z = b.base.z + Math.cos(a) * dist;
        const gy = getTerrainHeight(b.spot.x, b.spot.z);
        b.light.target.position.set(b.spot.x, gy, b.spot.z);
        b.light.target.updateMatrixWorld();
        const v = new THREE.Vector3(b.spot.x - b.base.x, gy - b.base.y, b.spot.z - b.base.z);
        const L = v.length();
        b.cone.position.set(b.base.x, b.base.y, b.base.z);
        b.cone.scale.set(L * 0.3, L, L * 0.3);
        b.cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), v.multiplyScalar(1 / L));
        if (Math.hypot(player.pos.x - b.spot.x, player.pos.z - b.spot.z) < 7.5) inBeam = true;
      }
      if (inBeam) {
        stealth.beamDet += dt * 1.1;
        if (stealth.beamDet >= 1) {
          stealth.beamDet = 0.4;
          if (stealth.time - stealth.lastAlertMsg > 6) {
            stealth.lastAlertMsg = stealth.time;
            addRadioMessage('ОХРАНА', 'Прожектор поймал цель! Все на позиции!', 'red');
          }
          triggerAlarm(player.pos, true);
        }
      } else {
        stealth.beamDet = Math.max(0, stealth.beamDet - dt * 0.5);
      }

      let v = 1;
      if (player.crouched) v *= 0.6;
      if (!player.moving) v *= 0.75;
      if (player.sprinting) v *= 1.3;
      if (lit || inBeam) v *= 1.7;
      stealth.playerVis = v;
      stealth.playerLit = lit || inBeam;

      // Шум шагов
      let noiseR = 0;
      if (player.moving && player.onGround) noiseR = player.sprinting ? 15 : (player.crouched ? 2.5 : 8);
      stealth.playerNoise = noiseR;
      stealth.noiseShow = Math.max(noiseR, stealth.noiseShow - 40 * dt);
      stealth.stepT -= dt;
      if (noiseR > 0 && stealth.stepT <= 0) {
        stealth.stepT = player.sprinting ? 0.3 : 0.5;
        emitNoise(player.pos, noiseR, 'step');
      }

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e && e.ai) updateGuard(e, dt);
      }
      updateRocks(dt);

      // Цель
      const obj = stealth.objectives[stealth.obj];
      const promptEl = document.getElementById('st-prompt');
      const promptText = document.getElementById('st-prompt-text');
      const progWrap = document.getElementById('st-prog-wrap');
      const prog = document.getElementById('st-prog');
      let showPrompt = false, showProg = false;
      if (obj) {
        const d = Math.hypot(player.pos.x - obj.pos.x, player.pos.z - obj.pos.z);
        stealth.marker.position.set(obj.pos.x, getTerrainHeight(obj.pos.x, obj.pos.z) + 30, obj.pos.z);
        document.getElementById('st-obj-dist').textContent = Math.round(d);
        if (obj.type === 'reach') {
          if (d < obj.radius) completeObjective();
        } else if (obj.type === 'hold') {
          if (d < obj.radius) {
            showPrompt = true;
            if (keys['KeyE'] && !gameState.radioOpen) {
              stealth.hold += dt;
              showProg = true;
              promptText.textContent = obj.label + '…';
              prog.style.width = Math.min(100, stealth.hold / obj.time * 100) + '%';
              if (stealth.hold >= obj.time) completeObjective();
            } else {
              stealth.hold = Math.max(0, stealth.hold - dt * 1.5);
              promptText.textContent = '[E] УДЕРЖИВАЙТЕ — ' + obj.label;
            }
          } else {
            stealth.hold = 0;
          }
        }
      }
      if (!showPrompt) {
        const td = findTakedownTarget();
        if (td) { showPrompt = true; promptText.textContent = '[F] БЕСШУМНО УСТРАНИТЬ'; }
      }
      promptEl.classList.toggle('hidden', !showPrompt);
      progWrap.classList.toggle('hidden', !showProg);

      updateStealthHUD();
    }

    function updateStealthHUD() {
      const t = Math.floor(stealth.time);
      document.getElementById('st-time').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
      document.getElementById('st-kills').textContent = gameState.kills;

      let anyAlert = false, anySearch = false;
      for (const e of enemies) {
        if (!e.ai) continue;
        if (e.ai.state === 'ALERT') anyAlert = true;
        else if (e.ai.state === 'SEARCH') anySearch = true;
      }
      const st = document.getElementById('st-status');
      const bar = document.getElementById('st-det-bar');
      let pct = Math.max(stealth.topDet, stealth.beamDet) * 100;
      if (anyAlert) {
        st.textContent = 'ТРЕВОГА'; st.className = 'text-[11px] font-bold text-red-400 w-24 text-left alarm-blink';
        bar.className = 'h-full bg-red-500'; pct = 100;
      } else if (anySearch) {
        st.textContent = 'ПОИСК'; st.className = 'text-[11px] font-bold text-orange-400 w-24 text-left';
        bar.className = 'h-full bg-orange-400'; pct = Math.max(pct, 35);
      } else if (stealth.topDet > 0.25 || stealth.beamDet > 0.1) {
        st.textContent = 'ПОДОЗРЕНИЕ'; st.className = 'text-[11px] font-bold text-yellow-300 w-24 text-left';
        bar.className = 'h-full bg-yellow-300';
      } else {
        st.textContent = 'СКРЫТНО'; st.className = 'text-[11px] font-bold text-emerald-400 w-24 text-left';
        bar.className = 'h-full bg-emerald-400';
      }
      bar.style.width = Math.min(100, pct) + '%';

      // Стрелка на охранника, который замечает игрока
      const ring = document.getElementById('st-det-ring');
      const gd = stealth.topDetGuard;
      if (gd && (stealth.topDet > 0.15 || anyAlert)) {
        const dx = gd.pos.x - player.pos.x, dz = gd.pos.z - player.pos.z;
        const fx = -Math.sin(player.smoothYaw), fz = -Math.cos(player.smoothYaw);
        const rx = Math.cos(player.smoothYaw), rz = -Math.sin(player.smoothYaw);
        const ang = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) * 180 / Math.PI;
        ring.style.transform = 'rotate(' + ang.toFixed(1) + 'deg)';
        ring.style.opacity = String(Math.min(1, 0.35 + stealth.topDet));
      } else {
        ring.style.opacity = '0';
      }

      document.getElementById('st-stance').textContent = player.crouched ? 'ПРИСЕСТ' : (player.sprinting ? 'БЕГ' : 'СТОЯ');
      const vn = THREE.MathUtils.clamp((stealth.playerVis - 0.3) / 1.9, 0, 1);
      const visTxt = vn < 0.2 ? 'МИНИМАЛЬНАЯ' : (vn < 0.45 ? 'НИЗКАЯ' : (vn < 0.7 ? 'ВЫСОКАЯ' : 'КРИТИЧЕСКАЯ'));
      document.getElementById('st-vis-txt').textContent = visTxt + (stealth.playerLit ? ' • СВЕТ' : '');
      document.getElementById('st-vis-bar').style.width = Math.round(vn * 100) + '%';
      document.getElementById('st-noise-txt').textContent = Math.round(stealth.noiseShow) + ' М';
      document.getElementById('st-noise-bar').style.width = Math.round(Math.min(1, stealth.noiseShow / 30) * 100) + '%';
      document.getElementById('st-pebbles').textContent = stealth.pebbles;
    }

    function drawStealthMinimap() {
      const cvs = document.getElementById('minimap');
      const ctx = cvs.getContext('2d');
      const w = cvs.width, h = cvs.height;
      const cx = w / 2, cy = h / 2;
      const scale = 0.4;
      const ox = player.pos.x, oz = player.pos.z;
      const mx = (wx) => cx + (wx - ox) * scale;
      const mz = (wz) => cy + (wz - oz) * scale;

      ctx.fillStyle = '#09111e';
      ctx.fillRect(0, 0, w, h);

      // контур лагеря
      ctx.strokeStyle = 'rgba(148,163,184,0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx(ST_C.x - 34), mz(ST_C.z - 28), 68 * scale, 56 * scale);
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.strokeRect(mx(ST_C.x - 8), mz(ST_C.z - 19), 16 * scale, 10 * scale);
      // точка эвакуации
      ctx.strokeStyle = 'rgba(34,197,94,0.8)';
      ctx.beginPath(); ctx.arc(mx(ST_LZ.x), mz(ST_LZ.z), 6 * scale + 2, 0, Math.PI * 2); ctx.stroke();

      // охрана: показываем только тревожных / подозревающих / в тепловизоре рядом
      for (const e of enemies) {
        if (!e.ai) continue;
        const g = e.ai;
        const d = Math.hypot(e.pos.x - ox, e.pos.z - oz);
        let col = null;
        if (g.state === 'ALERT') col = '#ef4444';
        else if (g.state === 'SEARCH') col = '#fb923c';
        else if (g.det > 0.25) col = '#facc15';
        else if (gameState.thermalOn && d < 55) col = '#e2e8f0';
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(mx(e.pos.x), mz(e.pos.z), 3, 0, Math.PI * 2); ctx.fill();
      }

      // цель (за краем карты — на границе круга)
      const obj = stealth.objectives[stealth.obj];
      if (obj) {
        let tx = mx(obj.pos.x), ty = mz(obj.pos.z);
        const vx = tx - cx, vy = ty - cy;
        const vl = Math.hypot(vx, vy);
        const lim = Math.min(cx, cy) - 8;
        if (vl > lim) { tx = cx + vx / vl * lim; ty = cy + vy / vl * lim; }
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(tx, ty - 5); ctx.lineTo(tx + 5, ty); ctx.lineTo(tx, ty + 5); ctx.lineTo(tx - 5, ty);
        ctx.closePath(); ctx.fill();
      }

      // игрок со стрелкой взгляда
      const fx = -Math.sin(player.smoothYaw), fz = -Math.cos(player.smoothYaw);
      const ang = Math.atan2(fz, fx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(7, 0); ctx.lineTo(-5, 4.5); ctx.lineTo(-3, 0); ctx.lineTo(-5, -4.5);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // =========================================================================
    // 14. ГЛАВНЫЙ ЦИКЛ АНИМАЦИИ
    // =========================================================================
    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());

      if (scene.userData.radarDish) {
        scene.userData.radarDish.rotation.y += dt * 1.4;
      }

      if (gameState.started && !gameState.gameOver) {
        if (gameState.missionType === 'STEALTH') {
          updatePlayer(dt);
          updateAC130(dt);
          updateStealth(dt);
          updateProjectilesAndEffects(dt);
          updateRadioCooldowns(dt);
          if (!gameState.gameOver) drawStealthMinimap();
        } else {
        if (!gameState.waveInProgress) {
          gameState.waveCooldown -= dt;
          if (gameState.waveCooldown <= 0) startNextWave();
        } else {
          if (gameState.enemiesToSpawn.length > 0) {
            gameState.spawnTimer -= dt;
            if (gameState.spawnTimer <= 0) {
              const nextType = gameState.enemiesToSpawn.pop();
              spawnEnemy(nextType);
              gameState.spawnTimer = Math.max(0.45, 1.4 - gameState.wave * 0.08);
            }
          } else if (enemies.length === 0) {
            gameState.waveInProgress = false;
            gameState.wave++;
            gameState.waveCooldown = 6.0;
            addRadioMessage('ШТАБ «КРЕПОСТЬ»', `Волна отражена! Следующая атака через 6 секунд. Пополните припасы!`, 'emerald');
          }
        }

        document.getElementById('enemies-left').textContent = enemies.length + gameState.enemiesToSpawn.length;

        updatePlayer(dt);
        updateAC130(dt);
        updateAllies(dt);
        updateEnemies(dt);
        updateProjectilesAndEffects(dt);
        updateRadioCooldowns(dt);
        drawMinimap();
        }
      }

      renderer.clear();
      renderer.render(scene, camera);

      if (gameState.mode === 'FPS' && gameState.started) {
        renderer.clearDepth();
        renderer.render(weaponScene, weaponCamera);
      }
    }

    // =========================================================================
    // 15. ОБРАБОТЧИКИ ВВОДА И СТАРТА
    // =========================================================================
    function setupControls() {
      const canvas = document.getElementById('game-canvas');

      document.querySelectorAll('.preset-card').forEach((card) => {
        card.addEventListener('click', () => {
          document.querySelectorAll('.preset-card').forEach((c) => c.classList.remove('active'));
          card.classList.add('active');
          selectedPresetKey = card.dataset.preset;
          applySelectedPreset();
        });
      });

      document.querySelectorAll('.mission-card').forEach((card) => {
        card.addEventListener('click', () => {
          document.querySelectorAll('.mission-card').forEach((c) => c.classList.remove('active'));
          card.classList.add('active');
          selectedMission = card.dataset.mission;
          document.getElementById('start-btn').textContent =
            selectedMission === 'STEALTH' ? 'НАЧАТЬ СТЕЛС-МИССИЮ' : 'НАЧАТЬ ОБОРОНУ ПЕРИМЕТРА';
        });
      });

      document.getElementById('start-btn').addEventListener('click', () => {
        sound.init();
        applySelectedPreset();
        gameState.started = true;
        document.getElementById('start-overlay').classList.add('hidden');
        document.getElementById('fps-hud').classList.remove('hidden');
        canvas.requestPointerLock();
        const presetTitle = PRESETS[selectedPresetKey]?.title || 'БОЕЦ';
        if (selectedMission === 'STEALTH') {
          startStealthMission();
        } else {
          addRadioMessage('ШТАБ «КРЕПОСТЬ»', `${presetTitle} на позиции! Используйте рацию [Q] или борт AC-130 [C]!`, 'amber');
        }
      });

      canvas.addEventListener('click', () => {
        if (gameState.started && !gameState.radioOpen && !gameState.gameOver) {
          if (document.pointerLockElement !== canvas) {
            canvas.requestPointerLock();
          }
        }
      });

      window.addEventListener('mousemove', (e) => {
        if (!gameState.started || gameState.radioOpen || gameState.gameOver) return;
        if (document.pointerLockElement !== canvas) return;

        if (gameState.mode === 'FPS') {
          const sens = player.aiming && player.currentWeapon === 'sniper' ? 0.0007 : 0.0021;
          player.yaw -= e.movementX * sens;
          player.pitch -= e.movementY * sens;
          player.pitch = THREE.MathUtils.clamp(player.pitch, -1.42, 1.42);
        } else if (gameState.mode === 'AC130') {
          const sens = 0.0018 / ac130.zoom;
          ac130.gunnerYaw -= e.movementX * sens;
          ac130.gunnerPitch -= e.movementY * sens;
          ac130.gunnerPitch = THREE.MathUtils.clamp(ac130.gunnerPitch, -1.48, 0.35);
        } else if (gameState.mode === 'AC130_WALK') {
          const sens = 0.0021;
          ac130.walkYaw -= e.movementX * sens;
          ac130.walkPitch -= e.movementY * sens;
          ac130.walkPitch = THREE.MathUtils.clamp(ac130.walkPitch, -1.35, 1.35);
        }
      });

      window.addEventListener('mousedown', (e) => {
        if (!gameState.started || gameState.radioOpen || gameState.gameOver) return;
        if (e.button === 0) {
          mouseDown = true;
          if (gameState.mode === 'FPS') playerShoot();
          else if (gameState.mode === 'AC130') fireAC130Weapon();
        } else if (e.button === 2) {
          if (gameState.mode === 'FPS' && !player.reloading) {
            player.aiming = true;
          } else if (gameState.mode === 'AC130') {
            ac130.targetZoom = ac130.targetZoom >= 3.2 ? 1.0 : ac130.targetZoom + 0.75;
          }
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) mouseDown = false;
        if (e.button === 2 && gameState.mode === 'FPS') player.aiming = false;
      });

      window.addEventListener('contextmenu', (e) => e.preventDefault());

      window.addEventListener('wheel', (e) => {
        if (!gameState.started || gameState.radioOpen) return;
        if (gameState.mode === 'AC130') {
          ac130.targetZoom = THREE.MathUtils.clamp(ac130.targetZoom + (e.deltaY < 0 ? 0.35 : -0.35), 1.0, 4.5);
        } else if (gameState.mode === 'FPS') {
          const order = ['m4', 'sniper', 'lmg', 'rpg'];
          const idx = order.indexOf(player.currentWeapon);
          const next = (idx + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
          selectWeapon(order[next]);
        }
      });

      window.addEventListener('keydown', (e) => {
        keys[e.code] = true;
        if (!gameState.started || gameState.gameOver) return;

        if (e.code === 'KeyQ') {
          if (gameState.missionType === 'STEALTH') return;
          toggleRadio();
          return;
        }
        if (e.code === 'Escape' && gameState.radioOpen) {
          toggleRadio(false);
          return;
        }
        if (gameState.radioOpen) return;

        if (e.code === 'KeyE') {
          if (gameState.mode === 'AC130') {
            toggleAC130Mode('AC130_WALK');
          } else if (gameState.mode === 'AC130_WALK') {
            toggleAC130Mode('AC130');
          }
          return;
        }

        if (e.code === 'KeyC') {
          if (gameState.missionType === 'STEALTH') {
            if (!e.repeat && gameState.mode === 'FPS') player.crouched = !player.crouched;
            return;
          }
          toggleAC130Mode(gameState.mode === 'FPS' ? 'AC130' : 'FPS');
          return;
        }
        if (gameState.missionType === 'STEALTH' && !e.repeat) {
          if (e.code === 'KeyF') { doTakedown(); return; }
          if (e.code === 'KeyG') { throwPebble(); return; }
        }

        if (e.code === 'KeyN' || e.code === 'KeyT' || (e.code === 'KeyF' && gameState.mode === 'AC130')) {
          togglePlayerThermal();
          return;
        }

        if (gameState.mode === 'FPS') {
          if (e.code === 'Digit1') selectWeapon('m4');
          if (e.code === 'Digit2') selectWeapon('sniper');
          if (e.code === 'Digit3') selectWeapon('lmg');
          if (e.code === 'Digit4') selectWeapon('rpg');
          if (e.code === 'KeyR') startReload();
        } else if (gameState.mode === 'AC130') {
          if (e.code === 'Digit1') setAC130Weapon(1);
          if (e.code === 'Digit2') setAC130Weapon(2);
          if (e.code === 'Digit3') setAC130Weapon(3);
        }
      });

      window.addEventListener('keyup', (e) => {
        keys[e.code] = false;
      });
    }

    function onResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      weaponCamera.aspect = w / h;
      weaponCamera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    window.onload = function () {
      initScene();
      setupControls();
      setupRadioCommands();
      applySelectedPreset();
      animate();
    };
