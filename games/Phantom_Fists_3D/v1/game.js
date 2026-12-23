
(function(){
const $=id=>document.getElementById(id);
if(typeof THREE==='undefined'){$('res').textContent='Не удалось загрузить Three.js';return;}
const ARENA=38;
const Y=new THREE.Vector3(0,1,0);

/* ================= DATA ================= */
const STANDS=[
 {id:'bastion',melee:20,name:'Стальной Бастион',color:0x7a8cb8,em:0x203868,eye:0xffcc33,fist:0xffd36a,deco:'plates',
  rate:.07,dmg:2.4,spd:40,pierce:0,dr:.25,desc:'Тяжёлые медленные удары, −25% входящего урона.',
  req:'Броня +35%, каждые 2 с вокруг вспыхивает ударная волна.'},
 {id:'needle',melee:15,name:'Игольчатый Шторм',color:0xff6ad5,em:0x80185a,eye:0xffffff,fist:0xff9de8,deco:'spikes',
  rate:.025,dmg:.8,spd:52,pierce:2,desc:'Мастер игл: способности пробивают врагов насквозь.',
  req:'Удар бьёт по всем вокруг, включая спину.'},
 {id:'mirage',melee:14,name:'Мираж',color:0x4de0c0,em:0x105a4a,eye:0xffffff,fist:0x8affea,deco:'ghost',
  rate:.04,dmg:1.2,spd:48,dup:.3,dashCd:.4,desc:'Призрачные двойники удлиняют удары, рывок почти без паузы.',
  req:'Каждый удар повторяется призраком.'},
 {id:'tide',melee:16,name:'Прилив',color:0x3c8cff,em:0x0a2a80,eye:0xaaf4ff,fist:0x7fd0ff,deco:'wave',
  rate:.04,dmg:1.3,spd:44,homing:6,en:1.7,desc:'Энергия копится в 1,7 раза быстрее, способности самонаводятся.',
  req:'Сильное самонаведение, энергия ×3.'},
 {id:'ember',melee:14,name:'Тлеющий Уголь',color:0xff7a2a,em:0x802000,eye:0xffee88,fist:0xffa850,deco:'flame',
  rate:.04,dmg:1.2,spd:46,burn:true,desc:'Кулаки поджигают врагов — они горят и получают урон со временем.',
  req:'Побеждённые враги взрываются.'},
 {id:'clock',melee:16,name:'Часовщик',color:0xc9b36a,em:0x5a4510,eye:0x66ffcc,fist:0xfff0a0,deco:'gears',
  rate:.05,dmg:1.6,spd:46,haltCost:40,haltDur:5,desc:'Остановка времени дешевле (40) и длиннее (5 с).',
  req:'Остановка времени бесплатна и длится 6 с.'},
 {id:'rainbow',melee:15,name:'Маска: Catch the Rainbow',color:0x9fd8ff,em:0x14406a,eye:0xffffff,fist:0xbfeaff,deco:'rain',
  rate:.04,dmg:1.25,spd:48,desc:'Маска на лице. Призывает дождь, ходит по застывшим каплям и режет ими врагов. Способности 2–5 работают только в дождь.',
  req:'CATCH THE RAINBOW REQUIEM: бесконечный дождь, высота до 28, капли отбивают все снаряды и режут врагов вокруг.'},
 {id:'mandom',melee:14,name:'Mandom',color:0x4fb89a,em:0x0e3a2c,eye:0xffe9a0,fist:0xd8ffb0,deco:'gears',
  rate:.045,dmg:1.4,spd:46,desc:'Откат времени на 6 секунд. Реквием, Over Heaven, 3 акта и Bites the Dust, вместе или по отдельности.',
  req:'Реквием включается и выключается без энергии.'}
];
const PATHS={
 sun:{name:'☀ Солнечная Волна',color:0xffd54a,css:'#ffd54a',desc:'Пассив: +10% урона, +30% энергии, убийство лечит 3 HP.',
  abil:[
   {n:'Вспышка',cd:9,fn:()=>aFlash()},
   {n:'Луч',cd:10,fn:()=>aBeam()},
   {n:'Исцеление',cd:20,fn:()=>aHeal()},
   {n:'Аура',cd:14,fn:()=>aAura()},
   {n:'Рассвет',cd:40,fn:()=>aDawn()}]},
 blood:{name:'☾ Вампиризм',color:0xff3355,css:'#ff3355',desc:'Пассив: +5% урона и 6% вампиризма от нанесённого урона.',
  abil:[
   {n:'Укус',cd:6,fn:()=>aBite()},
   {n:'Когти',cd:16,fn:()=>aClaws()},
   {n:'Туман',cd:12,fn:()=>aMist()},
   {n:'Кров. взрыв',cd:10,fn:()=>aNova()},
   {n:'Ночной владыка',cd:45,fn:()=>aNight()}]}
};
const STAND_ABIL={
 bastion:[{n:'Таран',cd:5,fn:()=>aRam()},{n:'Стальной кулак',cd:3,fn:()=>aHeavy()},{n:'Крепость',cd:12,fn:()=>aFort()},{n:'Землетрясение',cd:9,fn:()=>aQuake()},{n:'Отражение',cd:15,fn:()=>aReflect()}],
 needle:[{n:'Игольный дождь',cd:5,fn:()=>aNeedleFan()},{n:'Скачок',cd:7,fn:()=>aBlink()},{n:'Ураган игл',cd:14,fn:()=>aStorm()},{n:'Пронзатель',cd:4,fn:()=>aLance()},{n:'Метка',cd:10,fn:()=>aMark()}],
 mirage:[{n:'Двойник',cd:12,fn:()=>aDecoy()},{n:'Фазовый шаг',cd:10,fn:()=>aPhase()},{n:'Зеркальный залп',cd:7,fn:()=>aMirror()},{n:'Смена мест',cd:6,fn:()=>aSwap()},{n:'Тысяча теней',cd:16,fn:()=>aClones()}],
 tide:[{n:'Волна',cd:6,fn:()=>aWave()},{n:'Водоворот',cd:12,fn:()=>aVortex()},{n:'Целебный прилив',cd:18,fn:()=>aTideHeal()},{n:'Ливень',cd:9,fn:()=>aRain()},{n:'Цунами',cd:25,fn:()=>aTsunami()}],
 ember:[{n:'Огненный шар',cd:4,fn:()=>aFireball()},{n:'Огненное кольцо',cd:8,fn:()=>aFireRing()},{n:'Пепельный покров',cd:14,fn:()=>aAsh()},{n:'Метеоры',cd:12,fn:()=>aMeteors()},{n:'Феникс',cd:22,fn:()=>aPhoenix()}],
  rainbow:[{n:'Призыв дождя',cd:24,fn:()=>aCallRain()},{n:'Застывшие капли',cd:9,fn:()=>aDropTrap()},{n:'Клинки дождя',cd:4,fn:()=>aBlades()},{n:'Тело из капель',cd:7,fn:()=>aRemote()},{n:'Слияние с дождём',cd:13,fn:()=>aMeld()}],
 mandom:[{n:'Откат 6 сек',cd:8,fn:()=>mUse(()=>mRewind())},{n:'Эхо ударов',cd:7,fn:()=>mUse(mEcho)},{n:'Двойник прошлого',cd:9,fn:()=>mUse(mGhost)},{n:'Разрез времени',cd:6,fn:()=>mUse(mSlash)},{n:'Тройная петля',cd:16,fn:()=>mUse(mLoop)}],
 clock:[{n:'Замедление',cd:12,fn:()=>aSlow()},{n:'Откат',cd:18,fn:()=>aRewind()},{n:'Стазис',cd:14,fn:()=>aStasis()},{n:'Ускорение',cd:15,fn:()=>aHaste()},{n:'Хронозалп',cd:25,fn:()=>aChrono()}]
};

/* ================= SCENE ================= */
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x1a0b2e);
scene.fog=new THREE.Fog(0x1a0b2e,30,95);
const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,250);

scene.add(new THREE.HemisphereLight(0x9a7cff,0x20103a,.9));
const sun=new THREE.DirectionalLight(0xffd0ff,.9);
sun.position.set(20,40,10);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:100});
scene.add(sun);
const pl1=new THREE.PointLight(0xff3cac,1.2,70);pl1.position.set(-25,8,-25);scene.add(pl1);
const pl2=new THREE.PointLight(0x3cf0ff,1.2,70);pl2.position.set(25,8,25);scene.add(pl2);

const floor=new THREE.Mesh(new THREE.CircleGeometry(ARENA+2,64),new THREE.MeshStandardMaterial({color:0x2b1850,roughness:.8,metalness:.2}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(ARENA*2,38,0xff3cac,0x4a2a8a);grid.position.y=.02;grid.material.transparent=true;grid.material.opacity=.35;scene.add(grid);
const ring=new THREE.Mesh(new THREE.RingGeometry(ARENA,ARENA+1.2,64),new THREE.MeshBasicMaterial({color:0x3cf0ff,side:THREE.DoubleSide}));
ring.rotation.x=-Math.PI/2;ring.position.y=.05;scene.add(ring);
const pillarMat=new THREE.MeshStandardMaterial({color:0x3a2268,roughness:.6});
const glowMat=new THREE.MeshBasicMaterial({color:0xff3cac});
for(let i=0;i<14;i++){
  const a=i/14*Math.PI*2,r=ARENA+4;
  const p=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.8,18+(i%3)*5,8),pillarMat);
  p.position.set(Math.cos(a)*r,9,Math.sin(a)*r);p.castShadow=true;scene.add(p);
  const s=new THREE.Mesh(new THREE.BoxGeometry(.3,12,2.2),glowMat);
  s.position.set(Math.cos(a)*(r-1.6),9,Math.sin(a)*(r-1.6));s.lookAt(0,9,0);scene.add(s);
}
{
  const g=new THREE.BufferGeometry(),n=500,pos=new Float32Array(n*3);
  for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,e=Math.random()*1.2+.1,r=140;
    pos[i*3]=Math.cos(a)*Math.cos(e)*r;pos[i*3+1]=Math.sin(e)*r;pos[i*3+2]=Math.sin(a)*Math.cos(e)*r;}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:.8,fog:false})));
}
const glyph=new THREE.Mesh(new THREE.TorusGeometry(6,.12,8,48),new THREE.MeshBasicMaterial({color:0x8e2de2}));
glyph.rotation.x=Math.PI/2;glyph.position.y=.08;scene.add(glyph);

/* ---------- player ---------- */
const player=new THREE.Group();
{
  const coat=new THREE.Mesh(new THREE.CylinderGeometry(.5,.75,1.9,10),new THREE.MeshStandardMaterial({color:0x1f3a8a,roughness:.5}));
  coat.position.y=1.1;coat.castShadow=true;player.add(coat);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.38,16,12),new THREE.MeshStandardMaterial({color:0xf2c9a0}));
  head.position.y=2.4;head.castShadow=true;player.add(head);
  const hat=new THREE.Mesh(new THREE.CylinderGeometry(.42,.46,.28,12),new THREE.MeshStandardMaterial({color:0xffe14a,emissive:0x553300}));
  hat.position.y=2.7;player.add(hat);
  const brim=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.05,16),new THREE.MeshStandardMaterial({color:0xffe14a}));
  brim.position.y=2.55;player.add(brim);
  const scarf=new THREE.Mesh(new THREE.TorusGeometry(.4,.12,8,16),new THREE.MeshStandardMaterial({color:0xff3cac}));
  scarf.rotation.x=Math.PI/2;scarf.position.y=2.1;player.add(scarf);
}
player.rotation.order='YXZ';scene.add(player);

/* ---------- storm mask (own design) ---------- */
const mask=new THREE.Group();mask.position.set(0,2.27,.31);mask.visible=false;player.add(mask);
const maskMat=new THREE.MeshStandardMaterial({color:0x8a5a34,metalness:.7,roughness:.35,emissive:0x1a0c04});
const maskGlow=new THREE.MeshBasicMaterial({color:0x35f0d0});
const maskHalo=new THREE.Mesh(new THREE.TorusGeometry(.55,.04,8,28),maskGlow);
{const plate=new THREE.Mesh(new THREE.CylinderGeometry(.36,.27,.12,6),maskMat);plate.rotation.x=Math.PI/2;plate.position.z=.08;mask.add(plate);
 const visor=new THREE.Mesh(new THREE.BoxGeometry(.44,.07,.04),maskGlow);visor.position.set(0,.05,.16);mask.add(visor);
 const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.08),maskGlow);gem.scale.y=1.1;gem.position.set(0,.15,.17);mask.add(gem);
 for(let i=-1;i<=1;i++){const v=new THREE.Mesh(new THREE.BoxGeometry(.035,.08,.03),maskGlow);v.position.set(i*.08,-.06,.16);mask.add(v);}
 for(const d of[-1,1]){const fin=new THREE.Mesh(new THREE.ConeGeometry(.09,.42,4),maskMat);fin.position.set(d*.43,.08,0);fin.rotation.z=-d*1.15;mask.add(fin);}
 maskHalo.rotation.x=Math.PI/2;maskHalo.position.set(0,.8,-.3);maskHalo.visible=false;mask.add(maskHalo);}

/* ---------- stand (rebuilt per choice) ---------- */
const stand=new THREE.Group();scene.add(stand);
const arms=[];
let standMat,standGlow,halo,spinner,fistMat;
function buildStand(def){
  while(stand.children.length)stand.remove(stand.children[0]);
  arms.length=0;spinner=null;
  standMat=new THREE.MeshStandardMaterial({color:def.color,emissive:def.em,emissiveIntensity:.9,transparent:true,opacity:.88,roughness:.3});
  standGlow=new THREE.MeshBasicMaterial({color:def.eye});
  fistMat=new THREE.MeshBasicMaterial({color:def.fist});
  const tw=def.deco==='plates'?1.4:def.deco==='spikes'?.9:1.1;
  const B=(w,h,d,m)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m||standMat);
  const torso=B(tw,1.4,.6);stand.add(torso);
  const hh=def.deco==='ghost'?.95:.65,hw=def.deco==='ghost'?.5:.65;
  const head=B(hw,hh,.65);head.position.y=.7+hh/2;stand.add(head);
  const ey=.7+hh/2+.05;
  for(const s of[-1,1]){
    const eye=B(.2,.08,.05,standGlow);eye.position.set(s*.16,ey,.34);stand.add(eye);
    const sh=new THREE.Mesh(new THREE.SphereGeometry(.34,10,8),standMat);sh.position.set(s*(tw/2+.2),.5,0);stand.add(sh);
    const pivot=new THREE.Group();pivot.position.set(s*(tw/2+.2),.5,0);
    const arm=B(.3,.3,1);arm.position.z=.5;pivot.add(arm);
    const fist=new THREE.Mesh(new THREE.SphereGeometry(.28,10,8),standGlow);arm.add(fist);fist.position.z=.55;
    stand.add(pivot);arms.push({pivot,arm,fist,ph:Math.random()*6});
  }
  const cone=(r,h,m)=>new THREE.Mesh(new THREE.ConeGeometry(r,h,6),m||standGlow);
  if(def.deco==='plates'){
    for(const s of[-1,1]){const p=B(.7,.22,.9);p.position.set(s*(tw/2+.25),.95,0);stand.add(p);}
    const v=B(.9,.12,.1,standGlow);v.position.set(0,ey+.15,.34);stand.add(v);
  }else if(def.deco==='spikes'){
    for(let r=0;r<3;r++)for(let c=-1;c<=1;c++){const k=cone(.1,.6);k.rotation.x=-Math.PI/2;k.position.set(c*.3,-.4+r*.4,-.5);stand.add(k);}
    const k=cone(.12,.55);k.position.y=1.9;stand.add(k);
  }else if(def.deco==='ghost'){
    const gm=standMat.clone();gm.opacity=.28;
    for(const s of[-1,1]){const g=new THREE.Group();const t=B(tw,1.4,.6,gm);const h=B(hw,hh,.65,gm);h.position.y=.7+hh/2;g.add(t,h);g.position.set(s*.95,0,-.45);stand.add(g);}
  }else if(def.deco==='wave'){
    for(let i=-1;i<=1;i++){const t=new THREE.Mesh(new THREE.TorusGeometry(.85,.07,6,20),standGlow);t.rotation.x=Math.PI/2;t.position.y=i*.45;stand.add(t);}
  }else if(def.deco==='flame'){
    const fm=new THREE.MeshBasicMaterial({color:0xff9a20});
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2;const k=cone(.12,.55+(i%2)*.25,fm);k.position.set(Math.cos(a)*.22,ey+.5,Math.sin(a)*.22);stand.add(k);}
    for(const s of[-1,1]){const k=cone(.15,.6,fm);k.position.set(s*(tw/2+.2),1.05,0);stand.add(k);}
  }else if(def.deco==='gears'){
    spinner=new THREE.Group();spinner.position.set(0,.3,-.6);
    spinner.add(new THREE.Mesh(new THREE.TorusGeometry(1,.08,6,28),standGlow));
    for(let i=0;i<6;i++){const sp=B(.08,2,.08,standGlow);sp.rotation.z=i/6*Math.PI;spinner.add(sp);}
    stand.add(spinner);
  }
  halo=new THREE.Mesh(new THREE.TorusGeometry(.7,.06,8,24),new THREE.MeshBasicMaterial({color:0xffe680}));
  halo.rotation.x=Math.PI/2;halo.position.y=2.3;halo.visible=false;stand.add(halo);
  stand.scale.setScalar(1);
  stand.visible=def.id!=='rainbow';mask.visible=def.id==='rainbow';applyMask(false);
}
function applyMask(on){maskMat.color.setHex(on?0xffd870:0x8a5a34);maskMat.emissive.setHex(on?0x805010:0x1a0c04);maskGlow.color.setHex(on?0xffffff:0x35f0d0);maskHalo.visible=on;mask.scale.setScalar(on?1.15:1);}
function applyReqVisual(on){
  applyMask(on);
  const d=S.def;
  if(on){standMat.color.setHex(0xfff2c0);standMat.emissive.setHex(0xffc030);standMat.opacity=.95;standGlow.color.setHex(0xffffff);halo.visible=true;stand.scale.setScalar(1.35);}
  else{standMat.color.setHex(d.color);standMat.emissive.setHex(d.em);standMat.opacity=.88;standGlow.color.setHex(d.eye);halo.visible=false;stand.scale.setScalar(1);}
}

/* ---------- reusable fx meshes ---------- */
const shield=new THREE.Mesh(new THREE.SphereGeometry(1.9,18,12),new THREE.MeshBasicMaterial({color:0x6ae8ff,transparent:true,opacity:.22,depthWrite:false}));
shield.visible=false;scene.add(shield);
const beamGeo=new THREE.CylinderGeometry(.4,.4,27,10);beamGeo.rotateX(Math.PI/2);
const beam=new THREE.Mesh(beamGeo,new THREE.MeshBasicMaterial({color:0xfff2a0,transparent:true,opacity:.75}));
beam.visible=false;scene.add(beam);
const aura=new THREE.Mesh(new THREE.TorusGeometry(4.5,.12,8,40),new THREE.MeshBasicMaterial({color:0xffd54a}));
aura.rotation.x=Math.PI/2;aura.visible=false;scene.add(aura);
const vortexMesh=new THREE.Mesh(new THREE.TorusGeometry(3,.25,8,32),new THREE.MeshBasicMaterial({color:0x3c8cff,transparent:true,opacity:.8}));
vortexMesh.rotation.x=Math.PI/2;vortexMesh.visible=false;scene.add(vortexMesh);
const decoyMesh=new THREE.Group();
{const dm=new THREE.MeshBasicMaterial({color:0x4de0c0,transparent:true,opacity:.5});
 const b=new THREE.Mesh(new THREE.CylinderGeometry(.5,.75,1.9,10),dm);b.position.y=1.1;decoyMesh.add(b);
 const h=new THREE.Mesh(new THREE.SphereGeometry(.38,12,10),dm);h.position.y=2.4;decoyMesh.add(h);}
decoyMesh.visible=false;scene.add(decoyMesh);
function clearDecoy(){S.decoy=null;decoyMesh.visible=false;}
const fx=[];
function ringFx(pos,color,R,dur){
  const m=new THREE.Mesh(ringFx.g||(ringFx.g=new THREE.RingGeometry(.85,1,40)),new THREE.MeshBasicMaterial({color,transparent:true,side:THREE.DoubleSide}));
  m.rotation.x=-Math.PI/2;m.position.set(pos.x,.25,pos.z);scene.add(m);fx.push({m,t:0,dur,R});
}

/* ================= STATE ================= */
const S={state:'menu',hp:100,en:0,score:0,wave:0,t:0,yaw:0,pitch:.28,inv:0,dash:0,dashCd:0,dashDir:new THREE.Vector3(),
  halt:0,shake:0,waveTimer:0,fireT:0,attacking:false,popT:0,faceY:0,standYaw:0,spawned:0,pending:0,
  guard:0,beam:0,aura:0,claws:0,mist:0,night:0,req:0,reqT:0,punch:0,reflect:0,fort:0,storm:0,phase:0,clones:0,ash:0,slow:0,haste:0,decoy:null,vortex:null,hist:[],histT:0,
  M:{a1:false,a2:false,a3:false,req:false,oh:false,btd:false,hist:[],ht:0,cd:{},save:0},maxHp:100,items:{},alv:[],lvl:1,xp:0,qL:0,qC:0,paused:false,god:false,pow:1,powT:0,flat:false,time:0,rain:0,meld:0,seal:0,stepT:0,def:STANDS[0],path:'sun',abil:[],cd:new Array(10).fill(0),cdMax:new Array(10).fill(1)};
const sel={stand:0,path:'sun'};
const keys={};let mouseDown=false;
const enemies=[],fists=[],orbs=[],parts=[],pickups=[];
buildStand(STANDS[0]);

/* ================= HELPERS ================= */
let ac;
function snd(f,d,type,v){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();
  o.type=type||'square';o.frequency.setValueAtTime(f,ac.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(20,f*.5),ac.currentTime+d);
  g.gain.value=v||.04;g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+d);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+d);}catch(e){}}
function popText(pos,txt,cls){
  const v=pos.clone().project(camera);if(v.z>1)return;
  const d=document.createElement('div');d.className='pop '+(cls||'');d.textContent=txt;
  d.style.left=((v.x+1)/2*innerWidth)+'px';d.style.top=((1-v.y)/2*innerHeight)+'px';
  d.style.setProperty('--r',(Math.random()*30-15)+'deg');document.body.appendChild(d);setTimeout(()=>d.remove(),700);
}
function banner(t){const b=$('banner');b.textContent=t;b.classList.remove('show');void b.offsetWidth;b.classList.add('show');}
function screenFlash(color,op){const f=$('flash');f.style.transition='none';f.style.background=color;f.style.opacity=op;requestAnimationFrame(()=>{f.style.transition='opacity .45s';f.style.opacity='0';});}
function burst(pos,color,n,sp){
  n=Math.min(n,Math.max(0,260-parts.length));
  const geo=burst.g||(burst.g=new THREE.SphereGeometry(.12,6,4));
  for(let i=0;i<n;i++){
    const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,transparent:true}));
    m.position.copy(pos);scene.add(m);
    parts.push({m,v:new THREE.Vector3((Math.random()-.5)*sp,Math.random()*sp*.8,(Math.random()-.5)*sp),life:.5+Math.random()*.3});
  }
}
function flatDir(from,to){const d=to.clone().sub(from);d.y=0;const L=d.length();return L>.001?d.divideScalar(L):new THREE.Vector3(0,0,1);}
function nearest(maxD,from){
  const p=from||player.position;let b=null,bd=maxD||1e9;
  for(const e of enemies){const d=Math.hypot(e.g.position.x-p.x,e.g.position.z-p.z);if(d<bd){bd=d;b=e;}}
  return b;
}
function aoe(pos,R,dmg,kn,quiet){
  for(const e of enemies.slice()){
    if(e.dead)continue;
    const d=Math.hypot(e.g.position.x-pos.x,e.g.position.z-pos.z);
    if(d<R+e.r)damageEnemy(e,dmg,flatDir(pos,e.g.position),kn,quiet);
  }
}
/* stat getters */
function dmgMul(){let m=1;if(S.path==='blood')m*=1.05;if(S.path==='sun')m*=1.1;if(S.night>0)m*=1.5;m*=(1+.03*(S.lvl-1))*(1+.12*it('dmg'));if(isM()){if(S.M.req)m*=S.god?10532:1.6;if(S.M.oh)m*=S.god?50000:2.2;}if(S.req>0)m*=S.god?10532:2.5;return m;}
function lifesteal(){let l=S.path==='blood'?.06:0;if(S.claws>0)l+=.12;if(S.night>0)l+=.2;return l+.01*it('vamp');}
function enMul(){let m=S.def.en||1;if(S.path==='sun')m*=1.3;if(S.req>0&&S.def.id==='tide')m*=1.75;return m*(1+.15*it('nrg'));}
function getDR(){let d=S.def.dr||0;if(S.req>0&&S.def.id==='bastion')d+=.35;if(S.fort>0)d+=.6;return Math.min(d+.05*Math.min(8,it('arm')),.9);}
function fireRate(){let r=S.def.rate;if(S.req>0)r*=.7;if(S.claws>0)r*=.75;if(S.haste>0)r*=.6;return r;}
function haltCost(){if(S.req>0&&S.def.id==='clock')return 0;return S.def.haltCost||60;}
function haltDur(){if(S.def.id==='clock')return S.req>0?6:5;return 4;}
function healPlayer(a){S.hp=Math.min(S.maxHp,S.hp+a);}
function it(k){return S.items[k]||0;}

function damagePlayer(a){
  if(S.inv>0||S.mist>0||S.phase>0||S.state!=='play')return;
  if(S.reflect>0){S.inv=.3;ringFx(player.position,0xffffff,5,.3);aoe(player.position,5,14,5,true);snd(600,.15,'triangle',.06);return;}
  S.hp=Math.max(0,S.hp-a*(1-getDR()));S.inv=.7;S.shake=.5;
  screenFlash('#f23',.5);snd(120,.25,'sawtooth',.08);
  if(S.hp<=0&&isM()&&S.M.btd&&S.M.save<=0&&mPast()){S.M.save=20;S.hp=40;mRewind();eachEnemy(e=>mBoom(e.g.position.clone(),5,35));banner('BITES THE DUST: СМЕРТЬ ОТМЕНЕНА');S.inv=3;return;}
  if(S.hp<=0)endGame(false);
}

/* ================= ENEMIES ================= */
const eGeo={body:new THREE.CylinderGeometry(.5,.65,1.6,8),head:new THREE.SphereGeometry(.4,10,8),eye:new THREE.BoxGeometry(.18,.07,.05)};
function spawnEnemy(boss){
  S.spawned++;
  const g=new THREE.Group();
  const col=boss?0x3a0a1e:0x14101f,em=boss?0x400010:0x000000;
  const mat=new THREE.MeshStandardMaterial({color:col,roughness:.6,emissive:em});
  const body=new THREE.Mesh(eGeo.body,mat);body.position.y=.9;body.castShadow=true;g.add(body);
  const head=new THREE.Mesh(eGeo.head,mat);head.position.y=2.0;head.castShadow=true;g.add(head);
  const eyeM=new THREE.MeshBasicMaterial({color:boss?0xffe14a:0xff2244});
  for(const s of[-1,1]){const e=new THREE.Mesh(eGeo.eye,eyeM);e.position.set(s*.16,2.05,.37);g.add(e);}
  if(boss){g.scale.setScalar(2.4);
    for(let i=0;i<5;i++){const h=new THREE.Mesh(new THREE.ConeGeometry(.1,.6,5),eyeM);const a=i/5*Math.PI*2;h.position.set(Math.cos(a)*.35,2.45,Math.sin(a)*.35);g.add(h);}}
  const a=Math.random()*Math.PI*2,r=ARENA-3;
  g.position.set(Math.cos(a)*r,0,Math.sin(a)*r);
  scene.add(g);
  const hp=boss?260:10+S.wave*2;
  enemies.push({g,mat,hp,max:hp,boss,r:boss?1.9:.7,cy:boss?2.2:1.1,sp:boss?3.2:3+S.wave*.35+Math.random()*.8,
    cd:0,flash:0,kv:new THREE.Vector3(),atk:1.5,base:col,baseEm:em,burn:0,stun:0,dead:false});
}
function startWave(){
  S.wave++;$('wave').textContent=Math.min(S.wave,5);
  if(S.wave>5){endGame(true);return;}
  const w=S.wave;
  banner(w===5?'ХОЗЯИН АРЕНЫ!':'ВОЛНА '+w);snd(220,.5,'sawtooth',.06);
  const n=w===5?6:5+w*2;
  S.spawned=0;S.pending=n+(w===5?1:0);
  if(w===5)spawnEnemy(true);
  for(let i=0;i<n;i++)setTimeout(()=>{if(S.state==='play'&&S.wave===w)spawnEnemy(false);},i*350);
}
function damageEnemy(e,raw,dir,kn,quiet){
  if(e.dead)return;
  const dmg=raw*dmgMul()*(e.mark>0?2:1)*(!S.flat&&S.powT>0?S.pow:1);
  e.hp-=dmg;e.flash=.08;
  if(isM()){(e.log||(e.log=[])).push([S.t,dmg]);while(e.log.length&&S.t-e.log[0][0]>6)e.log.shift();}
  if(dir)e.kv.add(dir.clone().multiplyScalar((kn===undefined?2:kn)*(e.boss?.3:1)));
  const ls=lifesteal();if(ls>0)healPlayer(dmg*ls);
  if(!quiet){
    S.en=Math.min(100,S.en+.12*enMul());
    if(S.popT<=0){S.popT=.12;popText(e.g.position.clone().setY(e.cy+Math.random()),['БАМ!','БДЫЩ!','ПАФ!','ВЖАХ!','ТРАХ!'][Math.random()*5|0]);}
  }
  if(e.hp<=0)killEnemy(e);
}
function killEnemy(e){
  if(e.dead)return;e.dead=true;
  const p=e.g.position.clone();
  burst(p.clone().setY(e.cy),e.boss?0xffe14a:S.def.fist,e.boss?60:16,e.boss?14:8);
  scene.remove(e.g);e.mat.dispose();const i=enemies.indexOf(e);if(i>=0)enemies.splice(i,1);
  S.score+=e.boss?1000:100;$('score').textContent=S.score;
  S.en=Math.min(100,S.en+(e.boss?40:4)*enMul());
  snd(160,.3,'sawtooth',.06);
  if(S.path==='sun')healPlayer(S.god?3:.6);
  onKill(e,p);
  if(S.def.id==='ember'&&S.req>0){ringFx(p,0xff6a00,5,.4);aoe(p,5,20,3,true);}
  if(e.boss)popText(p.clone().setY(3),'НОКАУТ!','big');
  if(!e.boss&&Math.random()<.025){
    const m=new THREE.Mesh(new THREE.OctahedronGeometry(.4),new THREE.MeshBasicMaterial({color:0x44ff88}));
    m.position.copy(p).setY(1);scene.add(m);pickups.push({m});
  }
}

/* ================= FISTS ================= */
const fGeo=new THREE.SphereGeometry(.2,8,6);
const bigGeo=new THREE.SphereGeometry(.9,14,10),bigMat=new THREE.MeshBasicMaterial({color:0xffffff});
const oGeo=new THREE.SphereGeometry(.45,10,8),oMat=new THREE.MeshBasicMaterial({color:0xff3355});
const fireMat=new THREE.MeshBasicMaterial({color:0xff7a2a});
function aimDir(){
  const fwd=new THREE.Vector3(-Math.sin(S.yaw),0,-Math.cos(S.yaw));
  let best=null,bd=1e9;
  for(const e of enemies){
    const d=e.g.position.clone().sub(player.position);d.y=0;const L=d.length();
    if(L<32&&L>.1&&d.clone().normalize().dot(fwd)>.8&&L<bd){bd=L;best=d;}
  }
  return best?best.normalize():fwd;
}
function standOrigin(){const o=new THREE.Vector3((Math.random()-.5)*.9,.2+(Math.random()-.5)*.6,1.4);stand.localToWorld(o);return o;}
function spawnFist(aim,angle,side){
  const d=S.def;
  const m=new THREE.Mesh(fGeo,fistMat);m.position.copy(standOrigin());
  if(side)m.position.addScaledVector(new THREE.Vector3(aim.z,0,-aim.x),side);
  scene.add(m);
  const v=aim.clone();v.x+=(Math.random()-.5)*.1;v.z+=(Math.random()-.5)*.1;v.normalize();
  if(angle)v.applyAxisAngle(Y,angle);
  let homing=d.homing||0;if(S.req>0&&d.id==='tide')homing=14;
  fists.push({m,v:v.multiplyScalar(d.spd),spd:d.spd,life:d.id==='bastion'?.5:.42,dmg:d.dmg,pierce:d.pierce||0,hit:new Set(),homing,burn:!!d.burn});
}
function fire(aim){
  const d=S.def;
  spawnFist(aim,0,0);
  if(S.req>0&&d.id==='needle'){spawnFist(aim,.2,0);spawnFist(aim,-.2,0);}
  let dup=d.dup||0;if(S.req>0&&d.id==='mirage')dup=1;
  if(Math.random()<dup)spawnFist(aim,0,(Math.random()<.5?-1:1)*.8);
  if(S.clones>0){spawnFist(aim,0,-1.2);spawnFist(aim,0,1.2);}
  if(Math.random()<.2)snd(300+Math.random()*200,.05,'square',.02);
}
function explodeBig(f){
  const p=f.m.position;
  if(f.fire){burst(p,0xff7a2a,30,10);ringFx(p,0xff7a2a,4.5,.4);igniteAround(p,4.5,5);aoe(p,4.5,16,3);S.shake=Math.max(S.shake,.3);snd(80,.3,'sawtooth',.1);return;}
  burst(p,0xffffff,24,10);ringFx(p,0xffffff,4,.35);aoe(p,4,20,4);S.shake=Math.max(S.shake,.35);snd(70,.35,'sawtooth',.1);
}

/* ================= ABILITIES ================= */
function aHeavy(){
  const aim=aimDir();const m=new THREE.Mesh(bigGeo,bigMat);m.position.copy(stand.localToWorld(new THREE.Vector3(0,.3,1.6)));scene.add(m);
  fists.push({m,v:aim.clone().multiplyScalar(36),spd:36,life:.7,dmg:0,big:true,pierce:0,hit:new Set(),homing:0});
  S.punch=.3;snd(90,.3,'sawtooth',.1);
}
function aShock(){
  ringFx(player.position,S.def.fist,9,.4);aoe(player.position,9,22,6);S.shake=.5;S.punch=.25;snd(60,.4,'sawtooth',.1);popText(player.position.clone().setY(2.5),'УДАР!','big');
}
function aGuard(){S.guard=2.5;S.inv=Math.max(S.inv,2.5);snd(400,.3,'triangle',.06);}
function aSwarm(){
  const n=14;
  for(let i=0;i<n;i++){
    const tgt=enemies.length?enemies[i%enemies.length]:null;
    const m=new THREE.Mesh(fGeo,fistMat);m.position.copy(standOrigin());scene.add(m);
    const a=(Math.random()-.5)*2.4;const v=aimDir().applyAxisAngle(Y,a);v.y=.15+Math.random()*.3;v.normalize().multiplyScalar(30);
    fists.push({m,v,spd:30,life:1.4,dmg:3,pierce:0,hit:new Set(),homing:9,target:tgt});
  }
  S.punch=.4;snd(250,.3,'square',.05);
}
function aPull(){
  if(!enemies.length)return false;
  const c=player.position;
  for(const e of enemies){
    const f=e.boss?.15:.65;
    e.g.position.x+=(c.x-e.g.position.x)*f;e.g.position.z+=(c.z-e.g.position.z)*f;
    e.stun=e.boss?.8:1.8;
  }
  ringFx(c,0x9a3cff,10,.4);S.punch=.3;snd(150,.4,'sine',.1);popText(c.clone().setY(2.5),'ПРИТЯЖЕНИЕ!');
}
/* sun */
function aFlash(){
  screenFlash('#fff',.85);
  for(const e of enemies.slice())if(Math.hypot(e.g.position.x-player.position.x,e.g.position.z-player.position.z)<16){e.stun=e.boss?1:2.4;damageEnemy(e,8,null,0);}
  ringFx(player.position,0xffffaa,16,.5);snd(900,.4,'triangle',.07);
}
function aBeam(){S.beam=1.5;snd(200,1.4,'sawtooth',.06);}
function aHeal(){healPlayer(40);burst(player.position.clone().setY(1.2),0xffe680,26,6);ringFx(player.position,0xffe680,4,.5);popText(player.position.clone().setY(3),'+40','big');snd(600,.4,'triangle',.06);}
function aAura(){S.aura=4;snd(300,.4,'triangle',.06);}
function aDawn(){
  screenFlash('#ffe080',.9);banner('РАССВЕТ!');
  for(const e of enemies.slice())damageEnemy(e,60,flatDir(player.position,e.g.position),3,true);
  healPlayer(25);ringFx(player.position,0xffe080,30,.8);S.shake=.8;snd(120,.8,'sawtooth',.12);
}
/* blood */
function aBite(){
  const n=nearest(30);if(!n)return false;
  const dir=flatDir(player.position,n.g.position);
  player.position.copy(n.g.position).addScaledVector(dir,-(n.r+1.1));player.position.y=0;
  S.faceY=Math.atan2(dir.x,dir.z);S.inv=Math.max(S.inv,.4);
  burst(n.g.position.clone().setY(1.5),0xff2244,22,8);
  damageEnemy(n,30,dir,3);healPlayer(15);popText(n.g.position.clone().setY(3),'УКУС!','big');snd(200,.25,'sawtooth',.09);
}
function aClaws(){S.claws=8;burst(player.position.clone().setY(1.5),0xff2244,18,6);snd(180,.4,'sawtooth',.07);}
function aMist(){S.mist=3.5;burst(player.position.clone().setY(1.2),0x8a2a6a,30,5);snd(100,.6,'sine',.1);popText(player.position.clone().setY(3),'ТУМАН');}
function aNova(){
  S.hp=Math.max(1,S.hp-15);ringFx(player.position,0xff2244,11,.45);aoe(player.position,11,50,5);S.shake=.6;burst(player.position.clone().setY(1.2),0xff2244,34,10);snd(80,.5,'sawtooth',.12);popText(player.position.clone().setY(3),'КРОВЬ!','big');
}
function aNight(){S.night=12;banner('НОЧНОЙ ВЛАДЫКА!');screenFlash('#a0102a',.5);snd(70,.9,'sawtooth',.12);}

/* ---- stand abilities ---- */
function dxz(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
function igniteAround(pos,R,t){for(const e of enemies)if(dxz(e.g.position,pos)<R+e.r)e.burn=Math.max(e.burn,t);}
function clampPlayer(){const pr=Math.hypot(player.position.x,player.position.z);if(pr>ARENA-1){player.position.x*=(ARENA-1)/pr;player.position.z*=(ARENA-1)/pr;}}
function radialFist(dir,dmg,pierce,life,spd){
  const m=new THREE.Mesh(fGeo,fistMat);m.position.copy(player.position);m.position.y+=1.5;scene.add(m);
  const sp=spd||40;
  fists.push({m,v:dir.clone().normalize().multiplyScalar(sp),spd:sp,life:life||.5,dmg,pierce:pierce||0,hit:new Set(),homing:0});
}
/* bastion */
function aRam(){
  const a=aimDir();
  for(let k=0;k<4;k++){player.position.addScaledVector(a,2.5);clampPlayer();aoe(player.position,2.6,14,6,true);}
  S.faceY=Math.atan2(a.x,a.z);S.inv=Math.max(S.inv,.4);S.shake=.4;S.punch=.3;
  burst(player.position.clone().setY(1),0xffd36a,16,8);snd(100,.25,'sawtooth',.1);popText(player.position.clone().setY(3),'ТАРАН!','big');
}
function aFort(){S.fort=5;ringFx(player.position,0x7a8cb8,5,.4);snd(120,.5,'sine',.1);popText(player.position.clone().setY(3),'КРЕПОСТЬ');}
function aQuake(){
  [0,1,2].forEach(i=>setTimeout(()=>{
    if(S.state!=='play')return;
    const R=5+i*3;ringFx(player.position,0xc9a060,R,.4);aoe(player.position,R,12,5,true);
    if(i===0)for(const e of enemies)if(!e.boss)e.stun=Math.max(e.stun,1);
    S.shake=.5;snd(60,.3,'sawtooth',.1);
  },i*350));
}
function aReflect(){S.reflect=4;snd(500,.3,'triangle',.07);popText(player.position.clone().setY(3),'ОТРАЖЕНИЕ');}
/* needle */
function aNeedleFan(){
  const aim=aimDir();
  for(let i=0;i<30;i++)radialFist(aim.clone().applyAxisAngle(Y,(i/29-.5)*1.3),1.6,3,.5,50);
  S.punch=.4;snd(700,.2,'square',.05);
}
function aBlink(){
  const a=aimDir();ringFx(player.position,0xff9de8,3,.3);
  player.position.addScaledVector(a,12);clampPlayer();S.inv=Math.max(S.inv,.5);
  for(let i=0;i<16;i++){const t=i/16*Math.PI*2;radialFist(new THREE.Vector3(Math.cos(t),0,Math.sin(t)),2,2,.45,45);}
  ringFx(player.position,0xff9de8,5,.4);burst(player.position.clone().setY(1),0xff9de8,18,8);snd(900,.2,'triangle',.07);
}
function aStorm(){S.storm=3;snd(300,.5,'square',.06);popText(player.position.clone().setY(3),'УРАГАН!');}
function aLance(){
  const a=aimDir();const m=new THREE.Mesh(fGeo,fistMat);m.scale.setScalar(3);m.position.copy(standOrigin());scene.add(m);
  fists.push({m,v:a.clone().multiplyScalar(85),spd:85,life:.55,dmg:28,pierce:99,rad:1.2,hit:new Set(),homing:0});
  S.punch=.25;S.shake=.2;snd(900,.2,'sawtooth',.08);
}
function aMark(){
  const list=enemies.slice().sort((x,y)=>dxz(x.g.position,player.position)-dxz(y.g.position,player.position)).slice(0,4);
  if(!list.length)return false;
  list.forEach(e=>{e.mark=6;popText(e.g.position.clone().setY(e.cy+1.5),'МЕТКА');});snd(500,.3,'triangle',.06);
}
/* mirage */
function aDecoy(){S.decoy={pos:player.position.clone(),t:4};burst(player.position.clone().setY(1.2),0x4de0c0,16,6);popText(player.position.clone().setY(3),'ДВОЙНИК');snd(400,.3,'triangle',.06);}
function aPhase(){S.phase=2.5;snd(300,.5,'sine',.08);popText(player.position.clone().setY(3),'ФАЗА');}
function aMirror(){
  const a=aimDir();
  for(const sd of[-3,0,3])for(let i=0;i<8;i++)setTimeout(()=>{if(S.state==='play')spawnFist(a,0,sd);},i*40);
  S.punch=.5;snd(500,.3,'square',.05);
}
function aSwap(){
  const n=nearest(35);if(!n)return false;
  const dir=flatDir(player.position,n.g.position),old=player.position.clone();
  player.position.copy(n.g.position).addScaledVector(dir,n.r+1.2);player.position.y=0;clampPlayer();
  ringFx(old,0x4de0c0,3,.3);ringFx(player.position,0x4de0c0,5,.4);aoe(player.position,5,25,4);
  for(const e of enemies)if(!e.boss&&dxz(e.g.position,player.position)<5+e.r)e.stun=1.2;
  S.inv=Math.max(S.inv,.4);snd(600,.2,'triangle',.07);
}
function aClones(){S.clones=6;popText(player.position.clone().setY(3),'ТЫСЯЧА ТЕНЕЙ');snd(250,.5,'sine',.08);}
/* tide */
function aWave(){
  const a=aimDir();ringFx(player.position,0x3c8cff,22,.5);
  for(const e of enemies.slice()){
    const rel=e.g.position.clone().sub(player.position);rel.y=0;const L=rel.length();
    if(L<22&&L>.01&&rel.divideScalar(L).dot(a)>.4)damageEnemy(e,14,a,9,true);
  }
  S.punch=.4;S.shake=.4;snd(130,.5,'sine',.1);popText(player.position.clone().setY(3),'ВОЛНА!','big');
}
function aVortex(){
  const n=nearest(30);const pos=n?n.g.position.clone():player.position.clone().addScaledVector(aimDir(),10);pos.y=0;
  S.vortex={pos,t:4};snd(100,.8,'sine',.1);
}
function aTideHeal(){healPlayer(30);S.en=Math.min(100,S.en+25);burst(player.position.clone().setY(1.2),0x7fd0ff,26,6);ringFx(player.position,0x7fd0ff,5,.5);popText(player.position.clone().setY(3),'+30','big');snd(600,.4,'triangle',.06);}
function aRain(){
  if(!enemies.length)return false;
  for(let i=0;i<14;i++){
    const tgt=enemies[(Math.random()*enemies.length)|0];
    const m=new THREE.Mesh(fGeo,fistMat);m.position.set(tgt.g.position.x+(Math.random()-.5)*3,10+Math.random()*4,tgt.g.position.z+(Math.random()-.5)*3);scene.add(m);
    fists.push({m,v:new THREE.Vector3(0,-30,0),spd:32,life:1,dmg:4,pierce:0,hit:new Set(),homing:20,target:tgt});
  }
  snd(400,.5,'sine',.06);
}
function aTsunami(){
  screenFlash('#3c8cff',.6);banner('ЦУНАМИ!');
  for(let i=0;i<3;i++)setTimeout(()=>{if(S.state!=='play')return;ringFx(player.position,0x3c8cff,40,.6);aoe(player.position,45,18,7,true);S.shake=.6;snd(70,.5,'sawtooth',.1);},i*450);
}
/* ember */
function aFireball(){
  const a=aimDir();const m=new THREE.Mesh(bigGeo,fireMat);m.position.copy(standOrigin());scene.add(m);
  fists.push({m,v:a.clone().multiplyScalar(30),spd:30,life:1,dmg:0,big:true,fire:true,pierce:0,hit:new Set(),homing:0});
  S.punch=.3;snd(150,.3,'sawtooth',.08);
}
function aFireRing(){ringFx(player.position,0xff7a2a,9,.45);igniteAround(player.position,9,6);aoe(player.position,9,10,5,true);S.shake=.3;snd(120,.4,'sawtooth',.09);}
function aAsh(){S.ash=6;popText(player.position.clone().setY(3),'ПОКРОВ');snd(200,.4,'sawtooth',.06);}
function aMeteors(){
  if(!enemies.length)return false;
  for(let i=0;i<7;i++)setTimeout(()=>{
    if(S.state!=='play')return;
    const t=enemies.length?enemies[(Math.random()*enemies.length)|0].g.position.clone():player.position.clone();
    ringFx(t,0xff4400,3.5,.5);
    setTimeout(()=>{if(S.state!=='play')return;burst(t.clone().setY(1),0xff7a2a,20,9);ringFx(t,0xffaa44,4,.3);igniteAround(t,3.5,5);aoe(t,3.5,26,4);S.shake=.4;snd(70,.3,'sawtooth',.1);},500);
  },i*200);
  banner('МЕТЕОРЫ!');
}
function aPhoenix(){
  healPlayer(30);ringFx(player.position,0xffc040,12,.5);igniteAround(player.position,12,6);aoe(player.position,12,30,6);
  burst(player.position.clone().setY(1.5),0xffc040,40,10);screenFlash('#ffa030',.6);S.shake=.6;snd(110,.7,'sawtooth',.1);popText(player.position.clone().setY(3),'ФЕНИКС!','big');
}
/* clock */
function aSlow(){S.slow=5;snd(120,.8,'sine',.1);popText(player.position.clone().setY(3),'ЗАМЕДЛЕНИЕ');}
function aRewind(){
  if(S.hist.length<5)return false;
  const h=S.hist[0];ringFx(player.position,0x66ffcc,4,.3);burst(player.position.clone().setY(1),0x66ffcc,16,6);
  player.position.copy(h.p);S.hp=Math.max(S.hp,h.hp);S.hist=[];S.inv=Math.max(S.inv,.5);
  ringFx(player.position,0x66ffcc,5,.4);snd(300,.5,'triangle',.08);popText(player.position.clone().setY(3),'ОТКАТ');
}
function aStasis(){
  ringFx(player.position,0x66ffcc,10,.4);
  for(const e of enemies)if(dxz(e.g.position,player.position)<10+e.r)e.stun=e.boss?1:3;
  snd(200,.5,'sine',.09);popText(player.position.clone().setY(3),'СТАЗИС');
}
function aHaste(){S.haste=6;S.dashCd=0;snd(700,.3,'square',.06);popText(player.position.clone().setY(3),'УСКОРЕНИЕ');}
function aChrono(){
  if(!enemies.length)return false;
  screenFlash('#66ffcc',.5);banner('ХРОНОЗАЛП!');
  for(const e of enemies)e.stun=Math.max(e.stun,e.boss?1.2:1.6);
  setTimeout(()=>{if(S.state!=='play')return;for(const e of enemies.slice())damageEnemy(e,40,flatDir(player.position,e.g.position),4,true);ringFx(player.position,0x66ffcc,30,.5);S.shake=.6;snd(90,.5,'sawtooth',.1);},1600);
}

/* ================= CATCH THE RAINBOW ================= */
const RN=900,rainPos=new Float32Array(RN*6),rainGeo=new THREE.BufferGeometry();
function resetDrop(i,y){
  const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*30,x=Math.cos(a)*r,z=Math.sin(a)*r,j=i*6;
  rainPos[j]=rainPos[j+3]=x;rainPos[j+2]=rainPos[j+5]=z;rainPos[j+1]=y;rainPos[j+4]=y+.7;
}
for(let i=0;i<RN;i++)resetDrop(i,Math.random()*32);
rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
const rainMesh=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0xaadcff,transparent:true,opacity:.55}));
rainMesh.frustumCulled=false;rainMesh.visible=false;scene.add(rainMesh);
const dropGeo=new THREE.SphereGeometry(.11,6,5);dropGeo.scale(1,1.7,1);
const dropMat=new THREE.MeshBasicMaterial({color:0xcdeeff,transparent:true,opacity:.85});
const bladeGeo=new THREE.ConeGeometry(.16,1.1,5);bladeGeo.rotateX(Math.PI/2);
const steps=new THREE.Group();
for(let i=0;i<26;i++){const m=new THREE.Mesh(dropGeo,dropMat),a=i*2.4,r=Math.sqrt(i/26)*1.3;m.position.set(Math.cos(a)*r,-.12,Math.sin(a)*r);m.scale.y=.45;steps.add(m);}
steps.visible=false;scene.add(steps);
const traps=[];
const skyDry=new THREE.Color(0x1a0b2e),skyWet=new THREE.Color(0x122238);
const isRainbow=()=>S.def.id==='rainbow';
const raining=()=>isRainbow()&&(S.rain>0||S.req>0);
function needRain(){if(raining())return true;popText(player.position.clone().setY(player.position.y+3),'НУЖЕН ДОЖДЬ!');return false;}
function clearRain(){S.rain=S.meld=S.seal=0;traps.forEach(t=>scene.remove(t.g));traps.length=0;rainMesh.visible=steps.visible=false;scene.background.copy(skyDry);scene.fog.color.copy(skyDry);}
function blade(from,e,dmg,pierce){
  const m=new THREE.Mesh(bladeGeo,dropMat);m.position.copy(from);scene.add(m);
  const v=new THREE.Vector3(e.g.position.x,e.cy,e.g.position.z).sub(from).normalize().multiplyScalar(38);
  m.lookAt(from.clone().add(v));
  fists.push({m,v,spd:38,life:1.4,dmg,pierce:pierce||0,hit:new Set(),homing:14,target:e,blade:true});
}
function addTrap(pos,R,dur){
  const g=new THREE.Group();
  for(let i=0;i<90;i++){const m=new THREE.Mesh(dropGeo,dropMat),a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*R;m.position.set(Math.cos(a)*r,.3+Math.random()*3.6,Math.sin(a)*r);g.add(m);}
  g.position.set(pos.x,0,pos.z);scene.add(g);traps.push({g,R,t:dur});ringFx(pos,0xcdeeff,R,.4);
}
function aCallRain(){
  S.rain=22;banner('ДОЖДЬ!');screenFlash('#9fd8ff',.4);snd(90,.9,'sawtooth',.08);
  popText(player.position.clone().setY(player.position.y+3),'ПРОБЕЛ ↑ · SHIFT ↓ · Q РЫВОК');
}
function aDropTrap(){
  if(!needRain())return false;
  const n=nearest(30);
  addTrap(n?n.g.position:player.position.clone().addScaledVector(aimDir(),8),6,7);
  S.punch=.3;snd(900,.3,'triangle',.06);popText(player.position.clone().setY(player.position.y+3),'КАПЛИ ЗАСТЫЛИ');
}
function aBlades(){
  if(!needRain()||!enemies.length)return false;
  const list=enemies.slice().sort((a,b)=>dxz(a.g.position,player.position)-dxz(b.g.position,player.position));
  for(let i=0;i<18;i++){const a=i/18*Math.PI*2;blade(player.position.clone().add(new THREE.Vector3(Math.cos(a)*2,2.5+Math.random()*2,Math.sin(a)*2)),list[i%Math.min(list.length,6)],3.5,1);}
  S.punch=.4;snd(700,.25,'square',.05);
}
function aRemote(){
  if(!needRain()||!enemies.length)return false;
  enemies.slice().sort((a,b)=>dxz(a.g.position,player.position)-dxz(b.g.position,player.position)).slice(0,3).forEach((e,i)=>setTimeout(()=>{
    if(S.state!=='play'||e.dead)return;
    const p=e.g.position.clone().setY(e.cy+.6);
    const hand=new THREE.Mesh(bigGeo,dropMat);hand.scale.setScalar(.75);hand.position.copy(p);scene.add(hand);
    setTimeout(()=>scene.remove(hand),220);
    burst(p,0xcdeeff,18,8);e.stun=Math.max(e.stun,e.boss?.7:1.5);damageEnemy(e,28,flatDir(player.position,e.g.position),3);popText(p,'ИЗ КАПЛИ!');snd(250,.15,'square',.06);
  },i*160));
  S.punch=.4;
}
function aMeld(){
  if(!needRain())return false;
  S.meld=3;S.phase=3;burst(player.position.clone().setY(player.position.y+1.2),0xcdeeff,34,8);snd(300,.6,'sine',.09);popText(player.position.clone().setY(player.position.y+3),'СЛИЯНИЕ');
}
/* requiem */
function aReqStop(){banner('НЕБО ЗАСТЫЛО!');screenFlash('#cdeeff',.7);stunAll(5,2);eachEnemy(e=>{addTrap(e.g.position,3,5);damageEnemy(e,25,null,0,true);});S.shake=.5;snd(900,.8,'sine',.1);}
function aReqBlades(){if(!enemies.length)return false;eachEnemy(e=>{for(let i=0;i<5;i++)blade(new THREE.Vector3(e.g.position.x+(Math.random()-.5)*6,12+Math.random()*5,e.g.position.z+(Math.random()-.5)*6),e,8,0);});snd(600,.4,'square',.06);}
function aReqBody(){if(!enemies.length)return false;S.meld=2;S.phase=Math.max(S.phase,2);chainStrike(9,40,100,5);}
function aReqSeal(){fullHeal();S.seal=0;S.inv=Math.max(S.inv,5);popText(player.position.clone().setY(player.position.y+4),'РАНЫ ЗАПЕЧАТАНЫ');}
function aReqRainbow(){
  banner('ПОЙМАЙ РАДУГУ!');screenFlash('#ffffff',.8);
  [0xff5a5a,0xffa53c,0xffe14a,0x5ae07a,0x4ab8ff,0x6a6aff,0xc070ff].forEach((c,i)=>setTimeout(()=>{
    if(S.state!=='play')return;ringFx(player.position,c,42,.6);aoe(player.position,50,14,5,true);S.shake=.5;snd(200+i*80,.4,'triangle',.07);
  },i*180));
}
function updateRain(dt,edt){
  if(S.rain>0&&edt>0){S.rain=Math.max(0,S.rain-edt);}
  if(S.meld>0)S.meld=Math.max(0,S.meld-dt);
  const wet=raining();
  rainMesh.visible=wet;
  const sky=wet?skyWet:skyDry;scene.background.lerp(sky,Math.min(1,dt*3));scene.fog.color.copy(scene.background);
  if(wet){
    rainMesh.position.set(player.position.x,0,player.position.z);
    if(edt>0){for(let i=0;i<RN;i++){const j=i*6;rainPos[j+1]-=30*edt;rainPos[j+4]-=30*edt;if(rainPos[j+1]<0)resetDrop(i,30+Math.random()*3);}rainGeo.attributes.position.needsUpdate=true;}
    if(S.hp<40){const h=Math.min(40-S.hp,4*dt);S.hp+=h;S.seal+=h;}
  }else if(S.seal>0){
    S.hp=Math.max(1,S.hp-S.seal*.5);S.seal=0;popText(player.position.clone().setY(3),'РАНЫ ОТКРЫЛИСЬ');
  }
  steps.visible=wet&&player.position.y>.3;
  if(steps.visible){
    steps.position.copy(player.position);
    S.stepT-=dt;if(S.stepT<=0&&moveVec().lengthSq()>.01){S.stepT=.22;
      ringFx(player.position,S.req>0?[0xff5a5a,0xffe14a,0x5ae07a,0x4ab8ff,0xc070ff][(S.t*6|0)%5]:0xcdeeff,1.3,.45);
      fx[fx.length-1].m.position.y=player.position.y-.05;}
  }
  if(S.meld>0)for(const e of enemies.slice())if(dxz(e.g.position,player.position)<3+e.r&&player.position.y<4)damageEnemy(e,16*dt,null,0,true);
  if(S.req>0&&isRainbow()){S.reqT-=dt;if(S.reqT<=0){S.reqT=1.2;for(const e of enemies.slice())if(dxz(e.g.position,player.position)<16)blade(player.position.clone().add(new THREE.Vector3(0,4,0)),e,3,0);}}
  if(!wet){traps.forEach(t=>scene.remove(t.g));traps.length=0;}
  for(let i=traps.length-1;i>=0;i--){
    const t=traps[i];t.t-=edt;
    for(const e of enemies.slice())if(!e.dead&&dxz(e.g.position,t.g.position)<t.R+e.r){
      e.wet=.1;if(edt>0&&e.stun<=0){damageEnemy(e,14*edt,null,0,true);if(Math.random()<edt*5)burst(e.g.position.clone().setY(e.cy),0xff5566,3,4);}}
    for(let k=orbs.length-1;k>=0;k--)if(dxz(orbs[k].m.position,t.g.position)<t.R&&orbs[k].m.position.y<4.5){burst(orbs[k].m.position,0xcdeeff,8,5);scene.remove(orbs[k].m);orbs.splice(k,1);}
    if(t.t<=0){scene.remove(t.g);traps.splice(i,1);}
  }
}

/* ================= MANDOM ================= */
const isM=()=>S.def.id==='mandom';
const mFly=()=>isM()&&(S.M.req||S.M.oh);
const mR=()=>(S.M.oh?2:1)*(S.M.req?1.4:1);
const mLive=()=>S.state==='play'&&isM();
let mRun=0;
function mLater(ms,fn){const id=mRun;setTimeout(()=>{if(id===mRun&&mLive())fn();},ms);}
function mText(t,cls){popText(player.position.clone().setY(player.position.y+3.2),t,cls);}
function mUse(fn){
  if(fn()===false)return false;
  if(S.M.req)mLater(450,fn);
  if(S.M.oh){healPlayer(25);ringFx(player.position,0xffffff,30,.6);screenFlash('#fff6c0',.35);aoe(player.position,30,10,3,true);}
}
function mPast(){return S.M.hist[0];}
function mRewind(){
  const h=mPast();if(!h)return false;
  ringFx(player.position,0x66ffcc,6,.4);
  player.position.copy(h.p);S.hp=Math.max(S.hp,h.hp);S.en=Math.max(S.en,h.en);S.inv=Math.max(S.inv,1);
  for(const r of h.es){const e=r.e;if(e.dead)continue;e.g.position.x=r.x;e.g.position.z=r.z;e.hp=Math.min(e.hp,r.hp);e.stun=Math.max(e.stun,e.boss?.6:1.5);}
  orbs.forEach(o=>scene.remove(o.m));orbs.length=0;
  screenFlash('#66ffcc',.55);banner('ОТКАТ: 6 СЕКУНД');ringFx(player.position,0x66ffcc,12*mR(),.5);snd(300,.6,'triangle',.09);
  aoe(player.position,6*mR(),14,4,true);
}
function mEcho(){
  if(!enemies.length)return false;
  eachEnemy(e=>{
    const sum=(e.log||[]).filter(l=>S.t-l[0]<=6).reduce((a,l)=>a+l[1],0);
    burst(e.g.position.clone().setY(e.cy),0xd8ffb0,12,7);
    if(sum>0){e.hp-=sum;e.flash=.1;if(e.hp<=0)killEnemy(e);}else damageEnemy(e,14,null,0,true);
  });
  mText('ЭХО 6 СЕКУНД','big');snd(500,.4,'square',.06);
}
function mPath(){const p=S.M.hist.map(h=>h.p.clone());p.push(player.position.clone());return p;}
function mGhost(){
  if(!mPast())return false;
  const path=mPath(),g=decoyMesh.clone();g.visible=true;scene.add(g);
  path.forEach((p,i)=>setTimeout(()=>{g.position.copy(p);if(mLive()&&i%4===0){ringFx(p,0x4de0c0,4*mR(),.3);aoe(p,4*mR(),9,3,true);}if(i===path.length-1)scene.remove(g);},i*35));
  mText('ДВОЙНИК ПРОШЛОГО');
}
function mSlash(){
  if(!mPast())return false;
  mPath().forEach((p,i)=>{if(i%3===0){burst(p.clone().setY(p.y+1.2),0xffe9a0,6,6);ringFx(p,0xffe9a0,3*mR(),.35);}});
  const path=mPath();eachEnemy(e=>{if(path.some(p=>dxz(p,e.g.position)<4*mR()+e.r))damageEnemy(e,35,null,0,true);});
  aoe(player.position,6*mR(),20,5,true);S.shake=.5;snd(800,.25,'sawtooth',.08);mText('РАЗРЕЗ ВРЕМЕНИ','big');
}
function mLoop(){
  if(!mPast())return false;
  const start=mPast().p.clone();
  for(let i=0;i<3;i++)mLater(i*400,()=>{ringFx(start,0x66ffcc,8*mR(),.4);ringFx(player.position,0x66ffcc,8*mR(),.4);aoe(start,8*mR(),18,4,true);aoe(player.position,8*mR(),18,4,true);S.shake=.4;snd(200+i*100,.3,'triangle',.07);});
  mRewind();mText('ПЕТЛЯ ×3','big');
}
function mBoom(pos,R,dmg){burst(pos.clone().setY(1.2),0xff7ad0,22,10);ringFx(pos,0xff5ac0,R,.45);aoe(pos,R,dmg,5,true);S.shake=.6;snd(70,.4,'sawtooth',.11);}
function mNeed(on,name){if(on)return true;mText('ВКЛЮЧИ: '+name);return false;}
function mBackHP(){if(!mPast())return false;S.hp=Math.max(...S.M.hist.map(h=>h.hp),S.hp);if(S.M.req||S.M.oh)S.hp=S.maxHp;burst(player.position.clone().setY(1.2),0x88ffaa,26,6);mText('ЗДОРОВЬЕ ИЗ ПРОШЛОГО');snd(600,.4,'triangle',.06);}
function mBackFoes(){const h=mPast();if(!h||!enemies.length)return false;for(const r of h.es){if(r.e.dead)continue;ringFx(r.e.g.position,0x66ffcc,3,.3);r.e.g.position.x=r.x;r.e.g.position.z=r.z;r.e.stun=Math.max(r.e.stun,2.5*mR());damageEnemy(r.e,10,null,0,true);}mText('ВРАГИ ОТМОТАНЫ');snd(250,.5,'sine',.08);}
function mBackCd(){if(!mPast())return false;S.cd.fill(0);for(const k in S.M.cd)if(k!=='KeyH')S.M.cd[k]=0;mText('ПЕРЕЗАРЯДКИ ОТМОТАНЫ');snd(900,.3,'square',.05);}
function mFreeze(){if(!mPast())return false;if(startHalt(S.M.oh?12:6)===false)return false;}
function mBackShots(){if(!mPast())return false;orbs.forEach(o=>{burst(o.m.position,0x66ffcc,8,6);scene.remove(o.m);});orbs.length=0;S.inv=Math.max(S.inv,6);mText('6 СЕКУНД БЕЗ УРОНА');aoe(player.position,10*mR(),20,7,true);ringFx(player.position,0x66ffcc,10*mR(),.4);}
function mBackEn(){if(!mPast())return false;S.en=Math.min(100,Math.max(...S.M.hist.map(h=>h.en),S.en)+30);mText('ЭНЕРГИЯ ИЗ ПРОШЛОГО');snd(700,.3,'triangle',.06);}
function mPastBomb(){if(!mNeed(S.M.btd,'BITES THE DUST'))return false;const h=mPast();if(!h||!enemies.length)return false;const spots=h.es.filter(r=>!r.e.dead).map(r=>new THREE.Vector3(r.x,0,r.z)).concat(enemies.map(e=>e.g.position.clone()));spots.forEach((p,i)=>mLater(i*60,()=>mBoom(p,4*mR(),30)));banner('ВЗРЫВ ПРОШЛОГО!');}
function mDust(){if(!mNeed(S.M.btd,'BITES THE DUST'))return false;if(!mPast()||!enemies.length)return false;const wave=()=>eachEnemy(e=>mBoom(e.g.position.clone(),5*mR(),35));banner('BITES THE DUST!');wave();mLater(600,()=>{mRewind();mLater(300,wave);});}
function mAct1(){if(!mNeed(S.M.a1,'АКТ 1')||!enemies.length)return false;for(let i=0;i<12;i++)mLater(i*50,()=>{const e=nearest(60);if(e)blade(acts[0].position.clone().setY(acts[0].position.y+.5),e,5*mR(),1);});mText('АКТ 1: СЕКУНДЫ');}
function mAct2(){if(!mNeed(S.M.a2,'АКТ 2')||!enemies.length)return false;const n=S.M.oh?10:S.M.req?7:4;chainStrike(n,30,120,4);mLater(n*120+150,()=>mRewind());mText('АКТ 2: УДАР И НАЗАД');}
function mAct3(){if(!mNeed(S.M.a3,'АКТ 3'))return false;const c=player.position.clone();const hit=()=>{ringFx(c,0xffb040,14*mR(),.6);aoe(c,14*mR(),40,8,true);S.shake=.8;snd(60,.5,'sawtooth',.12);};hit();mText('АКТ 3: ПОВТОР ЧЕРЕЗ 6 СЕК','big');mLater(6000,hit);}

/* figures for the three acts (own clockwork design) */
const acts=[[.45,0x8affd0],[.7,0x7ab8ff],[1.1,0xffb040]].map(([sc,col],i)=>{
  const g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.35,roughness:.4}),w=new THREE.MeshBasicMaterial({color:0xffffff});
  const body=new THREE.Mesh(new THREE.OctahedronGeometry(.7),m);body.scale.y=1.3;g.add(body);
  const head=new THREE.Mesh(new THREE.IcosahedronGeometry(.36),m);head.position.y=1.3;g.add(head);
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.1,8,6),w);eye.position.set(0,1.32,.36);g.add(eye);
  for(let k=0;k<=i;k++){const t=new THREE.Mesh(new THREE.TorusGeometry(1+k*.22,.05,6,28),w);t.rotation.x=1.2+k*.5;g.add(t);}
  for(const d of[-1,1]){const h=new THREE.Mesh(new THREE.OctahedronGeometry(.28),m);h.position.set(d*1.05,.1,.2);g.add(h);}
  g.scale.setScalar(sc);g.visible=false;g.userData={t:0};scene.add(g);return g;
});
const ACT_STAT=[{gap:.8,dmg:2,pierce:0},{gap:1,dmg:4,pierce:1},{gap:1.5,dmg:8,pierce:3}];

const M_MODES=[['KeyZ','Z','Акт 1','a1'],['KeyX','X','Акт 2','a2'],['KeyV','V','Акт 3','a3'],['KeyR','R','Реквием','req'],['KeyM','M','Over Heaven','oh'],['KeyB','B','Bites the Dust','btd']];
const M_BTN=[['KeyF','F','Здоровье назад',9,mBackHP],['KeyG','G','Враги назад',8,mBackFoes],['KeyH','H','Перезарядки назад',20,mBackCd],['KeyT','T','Стоп-кадр 6с',18,mFreeze],['KeyY','Y','Снаряды назад',14,mBackShots],['KeyU','U','Энергия назад',12,mBackEn],
  ['KeyI','I','Взрыв прошлого',7,mPastBomb],['KeyO','O','Bites: петля',15,mDust],['KeyP','P','Акт 1: секунды',5,mAct1],['KeyK','K','Акт 2: удар-назад',10,mAct2],['KeyL','L','Акт 3: повтор',12,mAct3]];
const mp=document.createElement('div');mp.id='mpanel';document.body.appendChild(mp);
mp.innerHTML='<div class="mh">РЕЖИМЫ</div>'+M_MODES.map(m=>`<button data-k="${m[0]}"><i>${m[1]}</i>${m[2]}</button>`).join('')+'<button data-k="KeyN" class="wide"><i>N</i>Всё сразу / выключить</button><div class="mh">ОТКАТ 6 СЕКУНД</div>'+M_BTN.map(b=>`<button data-k="${b[0]}"><i>${b[1]}</i>${b[2]}<em></em></button>`).join('')+'<div class="mt">Tab: освободить мышь</div>';
for(const ev of['mousedown','mouseup'])mp.addEventListener(ev,e=>e.stopPropagation());
mp.addEventListener('click',e=>{const b=e.target.closest('button');if(b){b.blur();mKey(b.dataset.k);}});
function mLook(){
  if(!isM())return;const M=S.M,d=S.def;
  standMat.color.setHex(M.oh?0xffffff:M.req?0xfff2c0:d.color);standMat.emissive.setHex(M.oh?0xffd860:M.req?0xffa020:d.em);
  halo.visible=M.oh||M.req;stand.scale.setScalar(M.oh?1.6:M.req?1.35:1);
}
const M_REQ_LVL={a1:3,a2:6,a3:9,btd:8,req:10,oh:15};
function mAllowed(key){return S.god||(S.lvl>=M_REQ_LVL[key]&&((key!=='req'&&key!=='oh')||S.en>=20));}
function mToggle(key,name){
  if(!S.M[key]&&!mAllowed(key)){mText(name+': С '+M_REQ_LVL[key]+' УРОВНЯ'+(key==='req'||key==='oh'?' И 20 ЭНЕРГИИ':''));return;}
  S.M[key]=!S.M[key];mLook();
  banner(name+(S.M[key]?'!':' ВЫКЛ'));screenFlash(key==='oh'?'#ffffff':key==='btd'?'#ff5ac0':'#ffe9a0',.5);ringFx(player.position,0xffe680,10,.5);snd(S.M[key]?220:110,.6,'sawtooth',.08);
}
function mKey(code){
  if(!mLive()||S.paused)return false;
  const m=M_MODES.find(x=>x[0]===code);if(m){mToggle(m[3],m[2].toUpperCase());return true;}
  if(code==='KeyN'){const on=!M_MODES.every(x=>S.M[x[3]]);M_MODES.forEach(x=>S.M[x[3]]=on&&mAllowed(x[3]));mLook();banner(on?'ВСЁ СРАЗУ!':'РЕЖИМЫ ВЫКЛ');screenFlash('#ffffff',.6);return true;}
  const b=M_BTN.find(x=>x[0]===code);if(!b)return false;
  if(!(S.M.cd[code]>0)&&mUse(b[4])!==false)S.M.cd[code]=b[3]*(S.M.req?.5:1)*(S.M.oh?.5:1);
  return true;
}
function mReset(){
  mRun++;const M=S.M;M.a1=M.a2=M.a3=M.req=M.oh=M.btd=false;M.hist=[];M.ht=0;M.cd={};M.save=0;
  acts.forEach(a=>a.visible=false);mp.style.display=isM()&&S.state==='play'?'grid':'none';
}
function updateMandom(dt,edt){
  if(!isM())return;const M=S.M;
  M.ht-=edt;if(edt>0&&M.ht<=0){M.ht=.1;M.hist.push({t:S.t,p:player.position.clone(),hp:S.hp,en:S.en,es:enemies.map(e=>({e,x:e.g.position.x,z:e.g.position.z,hp:e.hp}))});}
  while(M.hist.length>60)M.hist.shift();
  for(const k in M.cd)if(M.cd[k]>0)M.cd[k]=Math.max(0,M.cd[k]-dt);
  if(M.save>0)M.save-=dt;
  if(!S.god&&(M.req||M.oh)){S.en=Math.max(0,S.en-((M.req?5:0)+(M.oh?8:0))*dt);if(S.en<=0){M.req=M.oh=false;mLook();banner('ЭНЕРГИЯ КОНЧИЛАСЬ');}}
  [M.a1,M.a2,M.a3].forEach((on,i)=>{
    const a=acts[i];if(on&&!a.visible)a.position.copy(player.position);a.visible=on;if(!on)return;
    const ang=S.yaw+[1.9,-1.9,3.14][i],r=[3.4,4.2,5.6][i];
    const tp=new THREE.Vector3(player.position.x+Math.sin(ang)*r,player.position.y+[2.6,2.1,3.2][i]+Math.sin(S.t*3+i)*.2,player.position.z+Math.cos(ang)*r);
    a.position.lerp(tp,Math.min(1,dt*7));
    const e=nearest(35,a.position);if(e)a.rotation.y=Math.atan2(e.g.position.x-a.position.x,e.g.position.z-a.position.z);
    a.userData.t-=dt;if(e&&a.userData.t<=0){const st=ACT_STAT[i];a.userData.t=st.gap*(M.req?.6:1)*(M.oh?.6:1);blade(a.position.clone(),e,st.dmg,st.pierce);}
  });
  for(const el of mp.querySelectorAll('button')){
    const k=el.dataset.k,m=M_MODES.find(x=>x[0]===k),b=M_BTN.find(x=>x[0]===k);
    if(m)el.classList.toggle('on',M[m[3]]);
    if(b){const c=M.cd[k]||0;el.classList.toggle('wait',c>0);el.lastElementChild.textContent=c>0?Math.ceil(c):'';}
  }
}

/* ================= SURVIVORS ================= */
const ITEMS={
 dmg:['Кулак силы','+12% урона',99],atk:['Быстрые руки','+10% скорости удара',10],area:['Длинные руки','+10% радиуса удара',8],
 spd:['Сапоги','+8% скорости бега',6],hp:['Сердце','+20 макс. здоровья и лечение',99],regen:['Регенерация','+0,6 здоровья в секунду',8],
 arm:['Броня','−5% урона по тебе',8],cdr:['Часы','−7% перезарядки',7],vamp:['Клык','+1% вампиризма',5],nrg:['Батарейка','+15% энергии',6],mag:['Магнит','+40% радиуса сбора',6],
 orbit:['Орбиты ⚔','Шары кружат вокруг тебя. Стак: ещё шар',8],bolt:['Молния ⚡','Бьёт случайных врагов. Стак: больше целей',8],
 knife:['Ножи 🗡','Летят в ближайших. Стак: больше ножей',8],pulse:['Пульс ◎','Волна вокруг тебя. Стак: шире и сильнее',8],
 mine:['Мины 💣','Остаются за тобой. Стак: чаще и сильнее',8],dad:['Батя','Напарник бросает тапки сильнее и чаще',8]
};
const gems=[],chests=[],orbit=[],mines=[];
const gemGeo=new THREE.OctahedronGeometry(.25),gemMat=new THREE.MeshBasicMaterial({color:0x5dff8a});
const T={};
/* Батя: own design */
const dad=new THREE.Group();
{const M=c=>new THREE.MeshStandardMaterial({color:c,roughness:.7});
 const add=(geo,c,x,y,z)=>{const m=new THREE.Mesh(geo,M(c));m.position.set(x,y,z);dad.add(m);return m;};
 add(new THREE.BoxGeometry(1.2,1.2,.7),0xb83a2e,0,1.3,0);add(new THREE.BoxGeometry(.4,.8,.5),0x34465e,-.32,.4,0);add(new THREE.BoxGeometry(.4,.8,.5),0x34465e,.32,.4,0);
 add(new THREE.SphereGeometry(.42,14,10),0xe8b58c,0,2.3,0);add(new THREE.BoxGeometry(.55,.14,.12),0x3a2414,0,2.17,.4);
 for(const d of[-1,1]){add(new THREE.SphereGeometry(.05,6,5),0x111111,d*.15,2.38,.39);add(new THREE.BoxGeometry(.28,1,.28),0xb83a2e,d*.78,1.35,0);}
 add(new THREE.SphereGeometry(.44,14,8,0,Math.PI*2,0,Math.PI/2),0x2f6b45,0,2.45,0);add(new THREE.BoxGeometry(.5,.07,.35),0x2f6b45,0,2.48,.45);}
dad.scale.setScalar(.9);dad.visible=false;scene.add(dad);
const slipGeo=new THREE.BoxGeometry(.35,.15,.7),slipMat=new THREE.MeshBasicMaterial({color:0x4a9cff});
const knifeGeo=new THREE.BoxGeometry(.08,.08,.8),knifeMat=new THREE.MeshBasicMaterial({color:0xffffff});
function shot(geo,mat,from,e,dmg,pierce){
  const m=new THREE.Mesh(geo,mat);m.position.copy(from);scene.add(m);
  const v=new THREE.Vector3(e.g.position.x,e.cy,e.g.position.z).sub(from).normalize().multiplyScalar(34);m.lookAt(from.clone().add(v));
  fists.push({m,v,spd:34,life:1.3,dmg,pierce:pierce||0,hit:new Set(),homing:10,target:e,blade:true});
}
function flatDmg(fn){const o=S.flat;S.flat=true;fn();S.flat=o;}
function survReset(){
  S.god=$('godBox').checked;S.items={};S.maxHp=100;S.hp=100;S.lvl=S.god?20:1;S.xp=0;S.qL=0;S.qC=0;S.paused=false;S.time=0;S.pow=1;S.powT=0;
  S.alv=new Array(10).fill(0);S.alv[0]=S.alv[5]=1;
  [gems,chests,mines].forEach(a=>{a.forEach(o=>scene.remove(o.m));a.length=0;});orbit.forEach(m=>scene.remove(m));orbit.length=0;
  Object.assign(T,{spawn:0,elite:60,boss:180,horde:90,chest:12,final:false,orbit:0,bolt:0,knife:0,pulse:0,mine:0,dad:0,pie:25});
  dad.visible=true;dad.position.set(3,0,2);pk.style.display='none';$('lvl').textContent=S.lvl;$('inv').textContent='';$('xp').style.width='0%';
}
function makeEnemy(kind){
  if(enemies.length>=150&&kind!=='boss'&&kind!=='final')return;
  const boss=kind==='boss'||kind==='final';spawnEnemy(boss);
  const e=enemies[enemies.length-1],t=S.time/60;
  let hp=14+t*8+t*t*2.2,sp=3+Math.min(3,t*.18)+Math.random()*.7,sc=1,col=null,hit=6+t*.8,xp=1;
  if(kind==='runner'){hp*=.6;sp*=1.55;sc=.75;col=0x5a1030;}
  if(kind==='tank'){hp*=4;sp*=.65;sc=1.55;col=0x14402a;hit*=1.6;xp=4;}
  if(kind==='elite'){hp*=14;sp*=.8;sc=2;col=0x7a5a08;hit*=2;xp=15;e.elite=true;}
  if(boss){hp=(kind==='final'?9000:350+t*t*45);sp=3.4;sc=kind==='final'?3.4:2.4;hit=16+t;xp=40;e.final=kind==='final';}
  e.hp=e.max=hp;e.sp=sp;e.hit=hit;e.xp=xp;e.g.scale.setScalar(sc);
  if(!boss){e.r=.7*sc;e.cy=1.1*sc;if(col!==null){e.base=col;e.mat.color.setHex(col);}e.g.children.forEach(c=>c.castShadow=sc>1);}
  else{e.r=.8*sc;e.cy=.9*sc;}
  const a=Math.random()*Math.PI*2,r=18+Math.random()*12;
  let x=player.position.x+Math.cos(a)*r,z=player.position.z+Math.sin(a)*r;
  if(Math.hypot(x,z)>ARENA-2){x=player.position.x-Math.cos(a)*r;z=player.position.z-Math.sin(a)*r;}
  const L=Math.hypot(x,z);if(L>ARENA-2){x*=(ARENA-2)/L;z*=(ARENA-2)/L;}
  e.g.position.set(x,0,z);
}
function director(edt){
  if(edt<=0)return;S.time+=edt;const t=S.time/60;
  $('wave').textContent=(t|0)+':'+String(S.time%60|0).padStart(2,'0');
  T.spawn-=edt;
  if(T.spawn<=0){T.spawn=Math.max(.35,1.5-t*.09);const n=1+(t*.75|0);
    for(let i=0;i<n;i++){const r=Math.random();makeEnemy(t>3&&r<.1+t*.008?'tank':t>1&&r<.35?'runner':'normal');}}
  if(S.time>=T.elite){T.elite+=Math.max(25,60-t*3);for(let i=0;i<1+(t/4|0);i++)makeEnemy('elite');banner('СИЛЬНЫЙ ВРАГ!');}
  if(S.time>=T.horde){T.horde+=90;const n=Math.min(70,20+(t*6|0));for(let i=0;i<n;i++)makeEnemy(i%6?'normal':'runner');banner('ОРДА!');snd(120,.8,'sawtooth',.1);}
  if(S.time>=T.boss&&S.time<890){T.boss+=180;makeEnemy('boss');banner('БОСС!');}
  if(S.time>=900&&!T.final){T.final=true;makeEnemy('final');banner('ФИНАЛЬНЫЙ БОСС!');}
}
function onKill(e,p){
  const v=e.xp||1;
  if(gems.length>=140)gems[(Math.random()*gems.length)|0].v+=v;
  else{const m=new THREE.Mesh(gemGeo,gemMat);m.position.set(p.x,.6,p.z);if(v>3)m.scale.setScalar(1.8);scene.add(m);gems.push({m,v});}
  if(e.elite||(e.boss&&!e.final))dropChest(p);
  if(e.final)setTimeout(()=>{if(S.state==='play')endGame(true);},50);
}
function dropChest(p){
  const g=new THREE.Group();
  const b=new THREE.Mesh(new THREE.BoxGeometry(1.1,.7,.8),new THREE.MeshStandardMaterial({color:0xffc830,emissive:0x805000}));g.add(b);
  const l=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,10,6),new THREE.MeshBasicMaterial({color:0xffe680,transparent:true,opacity:.5}));l.position.y=5;g.add(l);
  g.position.set(p.x,.6,p.z);scene.add(g);chests.push({m:g});
}
const pk=document.createElement('div');pk.id='pick';document.body.appendChild(pk);
pk.addEventListener('mousedown',e=>e.stopPropagation());
pk.addEventListener('click',e=>{const b=e.target.closest('button');if(b)choose(+b.dataset.i);});
let offers=[],offerAt=0;
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
const maxAlv=i=>(i===4||i===9)?3:4;
function canUp(i){const l=S.alv[i];if(l>=maxAlv(i))return false;if(i===4||i===9)return S.lvl>=6*(l+1);return S.lvl>=2*l+1;}
function itemOffers(n){return shuffle(Object.keys(ITEMS).filter(k=>it(k)<ITEMS[k][2])).slice(0,n).map(k=>({title:ITEMS[k][0],text:ITEMS[k][1]+'<br><br>Стак: '+it(k)+' → '+(it(k)+1),go:()=>{S.items[k]=it(k)+1;if(k==='hp'){S.maxHp+=20;healPlayer(40);}showInv();}}));}
function openPick(){
  let head;
  if(S.qL>0){S.qL--;head='НОВЫЙ УРОВЕНЬ: ПРОКАЧАЙ СПОСОБНОСТЬ';
    const list=S.normalAbil||S.abil;
    offers=shuffle([...Array(10).keys()].filter(canUp)).slice(0,3).map(i=>({title:'['+(i+1)%10+'] '+list[i].n,text:(S.alv[i]?'Уровень '+S.alv[i]+' → '+(S.alv[i]+1)+'<br>Больше урона, быстрее перезарядка':'Изучить новую способность')+((i===4||i===9)?'<br><br>УЛЬТИМЕЙТ':''),go:()=>{S.alv[i]++;}}));
    if(offers.length<3)offers=offers.concat(itemOffers(3-offers.length));
  }else{S.qC--;head='СУНДУК: ВЫБЕРИ ПРЕДМЕТ';offers=itemOffers(3);}
  if(!offers.length){healPlayer(30);return;}
  S.paused=true;mouseDown=false;for(const k in keys)keys[k]=false;offerAt=performance.now();
  pk.innerHTML='<div class="in"><h2>'+head+'</h2><div class="row">'+offers.map((o,i)=>`<button data-i="${i}"><b>${i+1}. ${o.title}</b>${o.text}</button>`).join('')+'</div></div>';
  pk.style.display='block';try{document.exitPointerLock();}catch(e){}
}
function choose(i){
  if(!S.paused||!offers[i]||performance.now()-offerAt<350)return;
  offers[i].go();S.paused=false;pk.style.display='none';S.inv=Math.max(S.inv,.8);
  try{const r=renderer.domElement.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}
}
function showInv(){$('inv').textContent=Object.keys(S.items).map(k=>ITEMS[k][0]+' ×'+S.items[k]).join(' · ');}
const xpNeed=()=>4+S.lvl*3;
function updateSurvivors(dt,edt){
  if(S.powT>0)S.powT-=dt;
  if(it('regen'))healPlayer(.6*it('regen')*edt);
  const mag=4*(1+.4*it('mag'));
  for(let i=gems.length-1;i>=0;i--){
    const g=gems[i],p=g.m.position,dx=player.position.x-p.x,dz=player.position.z-p.z,L=Math.hypot(dx,dz);g.m.rotation.y+=dt*3;
    if(L<mag)g.pull=true;
    if(g.pull&&L>.01){const k=Math.min(L,28*dt);p.x+=dx/L*k;p.z+=dz/L*k;}
    if(L<1.2){S.xp+=g.v;scene.remove(g.m);gems.splice(i,1);}
  }
  while(S.xp>=xpNeed()&&S.lvl<30){S.xp-=xpNeed();S.lvl++;S.qL++;healPlayer(10);$('lvl').textContent=S.lvl;snd(700,.3,'triangle',.06);}
  $('xp').style.width=Math.min(100,S.xp/xpNeed()*100)+'%';
  T.chest-=edt;if(T.chest<=0){T.chest=35;const a=Math.random()*Math.PI*2,r=7+Math.random()*7,p=new THREE.Vector3(player.position.x+Math.cos(a)*r,0,player.position.z+Math.sin(a)*r);if(Math.hypot(p.x,p.z)>ARENA-3)p.multiplyScalar(.6);dropChest(p);banner('ПОЯВИЛСЯ СУНДУК!');}
  for(let i=chests.length-1;i>=0;i--){const c=chests[i];c.m.rotation.y+=dt*2;if(Math.hypot(player.position.x-c.m.position.x,player.position.z-c.m.position.z)<2){scene.remove(c.m);chests.splice(i,1);S.qC++;}}
  if(edt>0)flatDmg(()=>{
    const n=it('orbit');
    while(orbit.length<n){const m=new THREE.Mesh(new THREE.SphereGeometry(.35,10,8),new THREE.MeshBasicMaterial({color:0xffe14a}));scene.add(m);orbit.push(m);}
    orbit.forEach((m,i)=>{const a=S.time*3+i/orbit.length*Math.PI*2;m.position.set(player.position.x+Math.cos(a)*3.6,player.position.y+1.2,player.position.z+Math.sin(a)*3.6);});
    if(n){T.orbit-=edt;if(T.orbit<=0){T.orbit=.25;for(const m of orbit)aoe(m.position,.7,4+n,2,true);}}
    let k=it('bolt');if(k){T.bolt-=edt;if(T.bolt<=0){T.bolt=2.2;shuffle(enemies).slice(0,k).forEach(e=>{const p=e.g.position.clone();burst(p.clone().setY(e.cy+1),0xaadfff,8,8);ringFx(p,0xaadfff,2.5,.25);damageEnemy(e,18+k*3,null,0,true);});}}
    k=it('knife');if(k){T.knife-=edt;if(T.knife<=0){T.knife=1.1;const l=enemies.slice().sort((a,b)=>dxz(a.g.position,player.position)-dxz(b.g.position,player.position));for(let i=0;i<k&&l.length;i++)shot(knifeGeo,knifeMat,player.position.clone().add(new THREE.Vector3((i-k/2)*.35,1.5,0)),l[i%l.length],9+k,1);}}
    k=it('pulse');if(k){T.pulse-=edt;if(T.pulse<=0){T.pulse=3;ringFx(player.position,0xc08cff,5+k,.4);aoe(player.position,5+k,10+k*4,5,true);}}
    k=it('mine');if(k){T.mine-=edt;if(T.mine<=0&&mines.length<20){T.mine=Math.max(.8,3-k*.28);const m=new THREE.Mesh(new THREE.SphereGeometry(.35,8,6),new THREE.MeshBasicMaterial({color:0xff4a4a}));m.position.copy(player.position).setY(.35);scene.add(m);mines.push({m,t:12});}}
    for(let i=mines.length-1;i>=0;i--){const q=mines[i];q.t-=edt;const hit=enemies.some(e=>dxz(e.g.position,q.m.position)<e.r+.8);if(hit){const p=q.m.position;burst(p,0xff7a2a,14,8);ringFx(p,0xff7a2a,3.5,.35);aoe(p,3.5,22+it('mine')*6,5,true);}if(hit||q.t<=0){scene.remove(q.m);mines.splice(i,1);}}
    /* Батя */
    const tp=new THREE.Vector3(player.position.x+Math.cos(S.yaw)*3.5,player.position.y,player.position.z-Math.sin(S.yaw)*3.5);
    dad.position.lerp(tp,Math.min(1,edt*3));const e=nearest(30,dad.position);
    if(e)dad.rotation.y=Math.atan2(e.g.position.x-dad.position.x,e.g.position.z-dad.position.z);
    T.dad-=edt;if(e&&T.dad<=0){T.dad=1.6-.12*it('dad');shot(slipGeo,slipMat,dad.position.clone().setY(dad.position.y+2),e,10+7*it('dad')+S.lvl,it('dad')>>1);}
    T.pie-=edt;if(T.pie<=0){T.pie=25;healPlayer(15);popText(dad.position.clone().setY(dad.position.y+3.4),'БАТЯ: СЫНОК, ПОЕШЬ! +15');}
  });
  if(!S.paused&&S.state==='play'&&(S.qL>0||S.qC>0))openPick();
}

/* ================= REQUIEM ABILITIES (x10532 damage via dmgMul) ================= */
function eachEnemy(fn){for(const e of enemies.slice())if(!e.dead)fn(e);}
function stunAll(t,tb){eachEnemy(e=>{e.stun=Math.max(e.stun,e.boss?tb:t);});}
function chainStrike(n,dmg,gap,heal){
  for(let i=0;i<n;i++)setTimeout(()=>{
    if(S.state!=='play')return;
    const e=nearest(80);if(!e)return;
    const dir=flatDir(player.position,e.g.position);
    player.position.copy(e.g.position).addScaledVector(dir,-(e.r+1));clampPlayer();
    S.faceY=Math.atan2(dir.x,dir.z);burst(e.g.position.clone().setY(e.cy),0xffffff,14,8);ringFx(e.g.position,0xffffff,3,.25);
    damageEnemy(e,dmg,dir,3);if(heal)healPlayer(heal);snd(300,.1,'square',.06);
  },i*gap);
}
function lanceAt(dir){
  const m=new THREE.Mesh(fGeo,fistMat);m.scale.setScalar(3.5);m.position.copy(standOrigin());scene.add(m);
  fists.push({m,v:dir.clone().multiplyScalar(90),spd:90,life:.7,dmg:30,pierce:999,rad:1.4,hit:new Set(),homing:0});
}
function fireballDir(dir){
  const m=new THREE.Mesh(bigGeo,fireMat);m.position.copy(standOrigin());scene.add(m);
  fists.push({m,v:dir.clone().multiplyScalar(32),spd:32,life:1,dmg:0,big:true,fire:true,pierce:0,hit:new Set(),homing:0});
}
function meteors(n,gap){
  if(!enemies.length)return false;
  for(let i=0;i<n;i++)setTimeout(()=>{
    if(S.state!=='play')return;
    const t=enemies.length?enemies[(Math.random()*enemies.length)|0].g.position.clone():player.position.clone();
    ringFx(t,0xff4400,4,.4);
    setTimeout(()=>{if(S.state!=='play')return;burst(t.clone().setY(1),0xff7a2a,16,9);ringFx(t,0xffaa44,5,.3);igniteAround(t,4,6);aoe(t,4,30,4,true);S.shake=.3;snd(70,.25,'sawtooth',.08);},400);
  },i*gap);
  banner('МЕТЕОРИТНЫЙ ДОЖДЬ!');
}
function startHalt(dur){
  if(S.halt>0)return false;
  S.halt=dur;banner('ВРЕМЯ СТОП!');snd(90,.8,'sine',.12);document.body.classList.add('halt');
  const c=renderer.domElement;c.style.filter='invert(1) hue-rotate(180deg)';
  setTimeout(()=>{if(S.halt>0)c.style.filter='grayscale(.9) contrast(1.15)';},180);
}
function bigRing(color,R,dmg,kn){ringFx(player.position,color,R,.6);aoe(player.position,R+5,dmg,kn,true);S.shake=.8;snd(60,.5,'sawtooth',.12);}
function fullHeal(){healPlayer(100);burst(player.position.clone().setY(1.2),0x88ffaa,30,7);ringFx(player.position,0x88ffaa,6,.5);popText(player.position.clone().setY(player.position.y+3),'+100','big');snd(700,.4,'triangle',.07);}

const STAND_REQ={
 rainbow:[
  {n:'Застывшее небо',cd:3,fn:()=>aReqStop()},
  {n:'Ливень клинков',cd:2,fn:()=>aReqBlades()},
  {n:'Тело-ливень',cd:3,fn:()=>aReqBody()},
  {n:'Печать ран',cd:4,fn:()=>aReqSeal()},
  {n:'Радуга Реквием',cd:5,fn:()=>aReqRainbow()}],
 bastion:[
  {n:'Сокрушитель',cd:2,fn:()=>{bigRing(0xffd36a,14,30,8);stunAll(2,.6);}},
  {n:'Казнь',cd:2,fn:()=>{eachEnemy(e=>{ringFx(e.g.position,0xffd36a,3,.35);burst(e.g.position.clone().setY(e.cy),0xffd36a,10,7);damageEnemy(e,40,null,0,true);});S.shake=.5;snd(90,.3,'sawtooth',.1);}},
  {n:'Нерушимость',cd:3,fn:()=>{S.inv=Math.max(S.inv,6);S.reflect=6;snd(500,.4,'triangle',.08);popText(player.position.clone().setY(player.position.y+3),'НЕРУШИМОСТЬ');}},
  {n:'Разлом',cd:2,fn:()=>{const a=aimDir();for(let k=1;k<=10;k++)setTimeout(()=>{if(S.state!=='play')return;const p=player.position.clone().addScaledVector(a,k*4);ringFx(p,0xc9a060,4,.3);aoe(p,3.8,40,6,true);S.shake=.3;},k*60);S.punch=.5;snd(60,.5,'sawtooth',.1);}},
  {n:'Колодец',cd:5,fn:()=>{const c=player.position;eachEnemy(e=>{const f=e.boss?.3:.92;e.g.position.x+=(c.x-e.g.position.x)*f;e.g.position.z+=(c.z-e.g.position.z)*f;e.stun=3;});ringFx(c,0x9a3cff,14,.5);snd(150,.5,'sine',.1);}}],
 needle:[
  {n:'Игольное небо',cd:2,fn:()=>{for(let i=0;i<60;i++){const t=i/60*Math.PI*2;radialFist(new THREE.Vector3(Math.cos(t),0,Math.sin(t)),3,999,.9,50);}ringFx(player.position,0xff9de8,12,.5);S.punch=.4;snd(800,.3,'square',.06);}},
  {n:'Сверхновая',cd:2,fn:()=>{bigRing(0xff9de8,40,30,8);screenFlash('#ff9de8',.6);}},
  {n:'Цепной скачок',cd:3,fn:()=>{chainStrike(7,40,110,0);}},
  {n:'Три копья',cd:2,fn:()=>{const a=aimDir();for(const o of[-.15,0,.15])lanceAt(a.clone().applyAxisAngle(Y,o));S.punch=.3;S.shake=.4;snd(900,.25,'sawtooth',.09);}},
  {n:'Печать',cd:5,fn:()=>{eachEnemy(e=>{e.mark=10;});ringFx(player.position,0xaa22ff,30,.5);popText(player.position.clone().setY(player.position.y+3),'ПЕЧАТЬ');snd(400,.4,'triangle',.07);}}],
 mirage:[
  {n:'Легион',cd:2,fn:()=>{S.decoy={pos:player.position.clone(),t:2.5};S.phase=4;S.clones=8;popText(player.position.clone().setY(player.position.y+3),'ЛЕГИОН');snd(400,.4,'triangle',.07);}},
  {n:'Бесконечный шаг',cd:2,fn:()=>{S.phase=6;S.haste=6;S.dashCd=0;snd(700,.3,'square',.06);}},
  {n:'Зеркальный град',cd:3,fn:()=>{const a=aimDir();for(const sd of[-6,-3,0,3,6])for(let i=0;i<10;i++)setTimeout(()=>{if(S.state==='play')spawnFist(a,0,sd);},i*40);S.punch=.7;snd(500,.4,'square',.05);}},
  {n:'Обмен',cd:2,fn:()=>{stunAll(3,1);ringFx(player.position,0x4de0c0,20,.5);aoe(player.position,20,20,5,true);player.position.x=0;player.position.z=0;ringFx(player.position,0x4de0c0,8,.4);snd(600,.3,'triangle',.07);}},
  {n:'Мир теней',cd:5,fn:()=>{S.clones=10;S.slow=10;popText(player.position.clone().setY(player.position.y+3),'МИР ТЕНЕЙ');snd(200,.6,'sine',.09);}}],
 tide:[
  {n:'Великая волна',cd:2,fn:()=>{const a=aimDir();ringFx(player.position,0x3c8cff,40,.6);eachEnemy(e=>{const rel=e.g.position.clone().sub(player.position);rel.y=0;const L=rel.length();if(L>.01&&rel.divideScalar(L).dot(a)>.3)damageEnemy(e,30,a,10,true);});S.punch=.5;S.shake=.7;snd(120,.6,'sine',.12);}},
  {n:'Бездна',cd:2,fn:()=>{aVortex();if(S.vortex)S.vortex.t=8;}},
  {n:'Океан жизни',cd:3,fn:()=>{fullHeal();}},
  {n:'Шторм',cd:2,fn:()=>{if(!enemies.length)return false;for(let i=0;i<40;i++){const tgt=enemies[(Math.random()*enemies.length)|0];const m=new THREE.Mesh(fGeo,fistMat);m.position.set(tgt.g.position.x+(Math.random()-.5)*4,10+Math.random()*6,tgt.g.position.z+(Math.random()-.5)*4);scene.add(m);fists.push({m,v:new THREE.Vector3(0,-34,0),spd:36,life:1,dmg:4,pierce:0,hit:new Set(),homing:20,target:tgt});}snd(400,.5,'sine',.07);}},
  {n:'Потоп',cd:5,fn:()=>{banner('ПОТОП!');for(let i=0;i<6;i++)setTimeout(()=>{if(S.state!=='play')return;ringFx(player.position,0x3c8cff,40,.5);aoe(player.position,45,20,8,true);S.shake=.6;snd(70,.4,'sawtooth',.1);},i*300);}}],
 ember:[
  {n:'Солнечные шары',cd:2,fn:()=>{const a=aimDir();for(const o of[-.5,-.25,0,.25,.5])fireballDir(a.clone().applyAxisAngle(Y,o));S.punch=.4;snd(150,.4,'sawtooth',.09);}},
  {n:'Инферно',cd:2,fn:()=>{bigRing(0xff7a2a,20,20,6);igniteAround(player.position,45,10);}},
  {n:'Вечное пламя',cd:3,fn:()=>{S.ash=12;popText(player.position.clone().setY(player.position.y+3),'ВЕЧНОЕ ПЛАМЯ');snd(200,.5,'sawtooth',.07);}},
  {n:'Метеоритный ливень',cd:2,fn:()=>meteors(20,100)},
  {n:'Возрождение',cd:5,fn:()=>{fullHeal();bigRing(0xffc040,30,40,8);igniteAround(player.position,45,8);screenFlash('#ffa030',.7);}}],
 clock:[
  {n:'Время вспять',cd:2,fn:()=>{fullHeal();stunAll(2,1);if(S.hist.length>5){ringFx(player.position,0x66ffcc,4,.3);player.position.copy(S.hist[0].p);S.hist=[];}ringFx(player.position,0x66ffcc,10,.5);}},
  {n:'Вечный стазис',cd:2,fn:()=>{stunAll(6,2);ringFx(player.position,0x66ffcc,45,.6);snd(200,.6,'sine',.1);}},
  {n:'Сверхскорость',cd:3,fn:()=>{S.haste=10;S.phase=3;S.dashCd=0;snd(800,.3,'square',.06);popText(player.position.clone().setY(player.position.y+3),'СВЕРХСКОРОСТЬ');}},
  {n:'Стоп-время',cd:2,fn:()=>startHalt(6)},
  {n:'Конец времени',cd:5,fn:()=>{banner('КОНЕЦ ВРЕМЕНИ!');screenFlash('#66ffcc',.6);stunAll(1.6,1.2);setTimeout(()=>{if(S.state!=='play')return;eachEnemy(e=>damageEnemy(e,60,null,0,true));ringFx(player.position,0x66ffcc,45,.6);S.shake=.8;snd(80,.6,'sawtooth',.12);},1600);}}]
};
PATHS.sun.req=[
  {n:'Сверхновая вспышка',cd:2,fn:()=>{screenFlash('#ffffff',.9);stunAll(3,1);bigRing(0xffffaa,40,30,0);}},
  {n:'Солнечный шторм',cd:2,fn:()=>{S.beam=4;snd(200,2,'sawtooth',.07);}},
  {n:'Полное исцеление',cd:3,fn:()=>{fullHeal();}},
  {n:'Корона',cd:2,fn:()=>{S.aura=10;snd(300,.4,'triangle',.06);popText(player.position.clone().setY(player.position.y+3),'КОРОНА');}},
  {n:'Заря мира',cd:5,fn:()=>{screenFlash('#ffe080',.9);banner('ЗАРЯ МИРА!');eachEnemy(e=>damageEnemy(e,60,flatDir(player.position,e.g.position),3,true));fullHeal();ringFx(player.position,0xffe080,40,.9);S.shake=1;snd(110,.9,'sawtooth',.12);}}];
PATHS.blood.req=[
  {n:'Пир',cd:2,fn:()=>{if(!enemies.length)return false;chainStrike(5,40,150,20);}},
  {n:'Кровавая буря',cd:2,fn:()=>{S.claws=15;S.night=6;burst(player.position.clone().setY(1.5),0xff2244,30,8);snd(180,.5,'sawtooth',.08);}},
  {n:'Вечная ночь',cd:3,fn:()=>{S.mist=8;S.haste=8;burst(player.position.clone().setY(1.2),0x8a2a6a,34,6);snd(100,.7,'sine',.1);}},
  {n:'Алая бездна',cd:2,fn:()=>{bigRing(0xff2244,40,50,8);burst(player.position.clone().setY(1.2),0xff2244,40,12);popText(player.position.clone().setY(player.position.y+3),'КРОВЬ!','big');}},
  {n:'Бессмертие',cd:5,fn:()=>{S.night=20;fullHeal();S.inv=Math.max(S.inv,5);banner('БЕССМЕРТИЕ!');screenFlash('#a0102a',.6);snd(70,.9,'sawtooth',.12);}}];

const MELEE_R=4.5;
function meleePunch(aim){
  const d=S.def;
  const base=d.melee;
  if(isRainbow()&&player.position.y>2){const e=nearest(40);if(e){blade(standOrigin(),e,base*.6,0);snd(500,.1,'triangle',.04);return;}}
  const thr=(S.req>0&&d.id==='needle')?-1.1:.25;
  const center=new THREE.Vector3(player.position.x,player.position.y+1.5,player.position.z);
  let hits=0;
  for(const e of enemies.slice()){
    if(e.dead)continue;
    const rel=e.g.position.clone().sub(player.position);rel.y=0;const L=rel.length();
    const L3=Math.hypot(L,Math.abs(e.cy-center.y));
    if(L3>MELEE_R*(1+.1*it('area'))+e.r)continue;
    if(L>.5&&rel.clone().divideScalar(L).dot(aim)<thr)continue;
    damageEnemy(e,base,aim,4);hits++;
    if(d.burn)e.burn=3;
    if(isM()&&S.M.btd)mLater(350,()=>{if(!e.dead)mBoom(e.g.position.clone(),3.5*mR(),18);});
    if(Math.random()<(d.dup||0)||(S.req>0&&d.id==='mirage'))damageEnemy(e,base*.6,aim,0,true);
    burst(e.g.position.clone().setY(e.cy),d.fist,6,6);
  }
  const p=player.position.clone().addScaledVector(aim,2.2);
  ringFx(p,d.fist,hits?2.6:1.6,.18);
  S.shake=Math.max(S.shake,hits?.12:0);
  snd(hits?140:260,.1,'square',hits?.06:.025);
}

function useAbility(i){
  if(S.state!=='play'||S.cd[i]>0)return;
  const a=S.abil[i];if(!a)return;
  const free=S.god||S.req>0,L=free?2:S.alv[i];
  if(L<1){popText(player.position.clone().setY(player.position.y+3),'НЕ ИЗУЧЕНО');return;}
  S.pow=[.8,1.05,1.35,1.7][L-1];S.powT=3;
  if(a.fn()===false){S.powT=0;return;}
  S.cd[i]=S.cdMax[i]=a.cd*(free?1:1.12-.12*L)*(1-.07*Math.min(7,it('cdr')));
}
function tryDash(key){
  if(S.state!=='play'||S.dashCd>0||S.req>0)return;
  if(key==='Space'&&mFly())return;
  if(key==='Space'&&raining())return;
  const d=moveVec();if(d.lengthSq()<.01){d.set(Math.sin(S.faceY),0,Math.cos(S.faceY));}
  S.dashDir.copy(d.normalize());S.dash=.22;S.dashCd=S.def.dashCd||.8;S.inv=Math.max(S.inv,.4);
  burst(player.position.clone().setY(1),0x3cf0ff,10,4);snd(500,.15,'triangle',.05);
}
function tryHalt(){
  const cost=haltCost();
  if(S.state!=='play'||S.halt>0||S.en<cost)return;
  S.en-=cost;S.halt=haltDur();snd(90,.8,'sine',.12);banner('ВРЕМЯ СТОП!');
  document.body.classList.add('halt');
  const c=renderer.domElement;c.style.filter='invert(1) hue-rotate(180deg)';
  setTimeout(()=>{if(S.halt>0)c.style.filter='grayscale(.9) contrast(1.15)';},180);
}
function tryReq(){
  if(isM()||S.paused)return;
  if(S.state!=='play'||S.req>0||S.en<100)return;
  if(!S.god&&S.lvl<10){popText(player.position.clone().setY(player.position.y+3),'ВОЗНЕСЕНИЕ С 10 УРОВНЯ');return;}
  S.en=0;S.req=14;S.reqT=1;applyReqVisual(true);
  S.cdSave=S.cd.slice();S.cdMaxSave=S.cdMax.slice();S.normalAbil=S.abil;
  S.abil=STAND_REQ[S.def.id].concat(PATHS[S.path].req);S.cd.fill(0);S.cdMax.fill(1);buildSlots();
  banner(isRainbow()?'CATCH THE RAINBOW REQUIEM!':'ВОЗНЕСЕНИЕ!');popText(player.position.clone().setY(player.position.y+4),'ПОЛЁТ: ПРОБЕЛ ↑ · SHIFT ↓');screenFlash('#ffe9a0',.8);snd(110,1,'sawtooth',.12);ringFx(player.position,0xffe680,14,.7);S.shake=.6;
}
function endReq(){
  S.req=0;applyReqVisual(false);
  if(S.normalAbil){S.abil=S.normalAbil;S.cd=S.cdSave.slice();S.cdMax=S.cdMaxSave.slice();S.normalAbil=null;buildSlots();}
}

/* ================= INPUT ================= */
const DIG={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Digit5:4,Digit6:5,Digit7:6,Digit8:7,Digit9:8,Digit0:9};
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if($('ov').style.display!=='none'){if(e.code==='Enter')startGame();return;}
  if(S.paused){e.preventDefault();const k={Digit1:0,Digit2:1,Digit3:2}[e.code];if(k!==undefined&&!e.repeat)choose(k);return;}
  if(e.code==='Tab'&&isM()){e.preventDefault();try{document.exitPointerLock();}catch(_){}}
  if(!e.repeat&&mKey(e.code))return;
  if(e.code==='Space'){e.preventDefault();tryDash('Space');}
  if(e.code==='KeyQ'&&!e.repeat)tryDash();
  if(e.code==='KeyE')tryHalt();
  if(e.code==='KeyR')tryReq();
  if(e.code==='KeyJ')mouseDown=true;
  if(e.code in DIG&&!e.repeat)useAbility(DIG[e.code]);
});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyJ')mouseDown=false;});
addEventListener('mousedown',e=>{if(e.button===0&&S.state==='play'&&!S.paused){mouseDown=true;if(isM()&&!document.pointerLockElement&&e.target===renderer.domElement)try{renderer.domElement.requestPointerLock();}catch(_){}}});
addEventListener('mouseup',e=>{if(e.button===0)mouseDown=false;});
addEventListener('mousemove',e=>{
  if(S.state!=='play')return;
  if(document.pointerLockElement||e.buttons&2){
    S.yaw-=e.movementX*.0025;S.pitch=Math.max(-.2,Math.min(1.0,S.pitch+e.movementY*.002));
  }
});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
function moveVec(){
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),r=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const fx=-Math.sin(S.yaw),fz=-Math.cos(S.yaw);
  return new THREE.Vector3(fx*f+Math.cos(S.yaw)*r,0,fz*f-Math.sin(S.yaw)*r);
}

/* ================= MENU UI ================= */
const hex=n=>'#'+n.toString(16).padStart(6,'0');
function renderMenu(){
  $('stands').innerHTML=STANDS.map((s,i)=>`<div class="card${i===sel.stand?' sel':''}" data-s="${i}"><span class="sw" style="background:${hex(s.color)}"></span><b>${s.name}</b><small>${s.desc}</small></div>`).join('');
  $('paths').innerHTML=Object.keys(PATHS).map(k=>`<div class="card path${k===sel.path?' sel':''}" data-p="${k}"><span class="sw" style="background:${PATHS[k].css}"></span><b>${PATHS[k].name}</b><small>${PATHS[k].desc}</small></div>`).join('');
  const s=STANDS[sel.stand],p=PATHS[sel.path];
  $('sinfo').innerHTML=s.id==='mandom'?'<b>Z/X/V</b> акты · <b>R</b> Реквием · <b>M</b> Over Heaven · <b>B</b> Bites the Dust · <b>N</b> всё сразу':`<b>Вознесение (R):</b> ${s.req} Усиление урона, полёт и другие способности на 1–0.`;
  $('ainfo').innerHTML='<b>1–5:</b> '+STAND_ABIL[s.id].map(a=>a.n).join(' · ')+'<br><b>6–0:</b> '+p.abil.map(a=>a.n).join(' · ');
}
$('stands').addEventListener('click',e=>{const c=e.target.closest('.card');if(c){sel.stand=+c.dataset.s;renderMenu();}});
$('paths').addEventListener('click',e=>{const c=e.target.closest('.card');if(c){sel.path=c.dataset.p;renderMenu();}});
renderMenu();

/* ================= SLOTS HUD ================= */
let slotEls=[];
function buildSlots(){
  const el=$('slots');el.innerHTML='';slotEls=[];
  const pc=PATHS[S.path].css;
  const mk=(key,name,col)=>{
    const d=document.createElement('div');d.className='slot';d.style.setProperty('--c',col);
    d.innerHTML=`<span class="k">${key}</span><span class="n">${name}</span><span class="cdv"></span>`;
    el.appendChild(d);return d;
  };
  S.abil.forEach((a,i)=>{
    if(i===5){const s=document.createElement('div');s.className='sep';el.appendChild(s);}
    slotEls.push({el:mk((i+1)%10,a.n,S.req>0?'#ffe680':(i<5?'#c08cff':pc)),i});
  });
  const s2=document.createElement('div');s2.className='sep';el.appendChild(s2);
  slotEls.push({el:mk('E','Время','#3cf0ff'),i:'E'});
  slotEls.push({el:mk('R','Вознесение','#ffe680'),i:'R'});
}
function updateSlots(){
  for(const s of slotEls){
    let f=0,rdy=false;
    if(s.i==='E'){f=S.halt>0?1:0;rdy=S.halt<=0&&S.en>=haltCost();}
    else if(s.i==='R'){f=S.req>0?S.req/14:0;rdy=S.req<=0&&S.en>=100;}
    else{f=S.cd[s.i]>0?S.cd[s.i]/S.cdMax[s.i]:0;const free=S.god||S.req>0,l=S.alv[s.i];if(!free&&!l)f=1;rdy=f===0;
      const k=s.el.firstChild,t=((s.i+1)%10)+(free?'':' '+'•'.repeat(l));if(k.textContent!==t)k.textContent=t;}
    s.el.firstChild.nextSibling.nextSibling.style.height=(f*100)+'%';
    s.el.classList.toggle('rdy',rdy);
  }
  const b=[];
  if(S.rain>0&&S.req<=0)b.push('ДОЖДЬ '+S.rain.toFixed(0)+'с');
  if(S.meld>0)b.push('СЛИЯНИЕ');
  if(S.req>0)b.push('ВОЗНЕСЕНИЕ '+S.req.toFixed(0)+'с');
  if(S.night>0)b.push('НОЧНОЙ ВЛАДЫКА '+S.night.toFixed(0)+'с');
  if(S.claws>0)b.push('КОГТИ '+S.claws.toFixed(0)+'с');
  if(S.mist>0)b.push('ТУМАН '+S.mist.toFixed(0)+'с');
  if(S.guard>0)b.push('ЩИТ');
  if(S.aura>0)b.push('АУРА');
  if(S.reflect>0)b.push('ОТРАЖЕНИЕ');
  if(S.fort>0)b.push('КРЕПОСТЬ');
  if(S.storm>0)b.push('УРАГАН');
  if(S.phase>0)b.push('ФАЗА');
  if(S.clones>0)b.push('ТЕНИ');
  if(S.ash>0)b.push('ПОКРОВ');
  if(S.slow>0)b.push('ЗАМЕДЛЕНИЕ');
  if(S.haste>0)b.push('УСКОРЕНИЕ');
  $('buffs').textContent=b.join(' · ');
}

/* ================= GAME FLOW ================= */
function startGame(){
  S.def=STANDS[sel.stand];S.path=sel.path;
  buildStand(S.def);
  S.abil=STAND_ABIL[S.def.id].concat(PATHS[S.path].abil);
  S.cd.fill(0);S.cdMax.fill(1);
  S.state='play';S.hp=100;S.en=30;S.score=0;S.wave=0;S.halt=0;S.inv=0;S.dash=0;S.dashCd=0;S.waveTimer=0;S.pending=0;S.spawned=0;
  S.guard=S.beam=S.aura=S.claws=S.mist=S.night=S.req=S.punch=0;S.reflect=S.fort=S.storm=S.phase=S.clones=S.ash=S.slow=S.haste=0;clearDecoy();S.vortex=null;vortexMesh.visible=false;S.hist=[];clearRain();
  [enemies,fists,orbs,parts,pickups].forEach(a=>{a.forEach(o=>scene.remove(o.g||o.m));a.length=0;});
  fx.forEach(f=>scene.remove(f.m));fx.length=0;
  player.position.set(0,0,0);player.visible=true;S.yaw=0;$('score').textContent=0;
  document.body.classList.remove('halt');renderer.domElement.style.filter='';
  survReset();buildSlots();mReset();
  if(isM())slotEls[slotEls.length-1].el.style.display='none';
  $('ov').style.display='none';
  try{renderer.domElement.requestPointerLock();}catch(e){}
  banner('ВЫЖИВИ 15 МИНУТ!');
}
function endGame(win){
  S.state=win?'win':'over';mouseDown=false;player.visible=true;
  beam.visible=aura.visible=shield.visible=false;vortexMesh.visible=false;clearDecoy();clearRain();
  try{document.exitPointerLock();}catch(e){}
  document.body.classList.remove('halt');renderer.domElement.style.filter='';
  $('ov').style.display='block';$('ov').scrollTop=0;
  $('ov').querySelector('h1').textContent=win?'ПОБЕДА!':'ПОВЕРЖЕН';
  mReset();S.paused=false;pk.style.display='none';
  $('startBtn').textContent='ЕЩЁ РАЗ';
  $('res').textContent='Очки: '+S.score;
}
$('startBtn').addEventListener('click',startGame);

/* ================= UPDATE ================= */
const clock=new THREE.Clock();
function tick(dt){for(const k of['guard','beam','aura','claws','mist','night','punch','reflect','fort','storm','phase','clones','ash','slow','haste'])if(S[k]>0)S[k]=Math.max(0,S[k]-dt);}
function update(dt){
  if(S.paused)return;
  S.t+=dt;
  if(S.popT>0)S.popT-=dt;
  if(S.inv>0)S.inv-=dt;
  if(S.dashCd>0)S.dashCd-=dt;
  for(let i=0;i<10;i++)if(S.cd[i]>0)S.cd[i]=Math.max(0,S.cd[i]-dt);
  if(keys.ArrowLeft)S.yaw+=2*dt;if(keys.ArrowRight)S.yaw-=2*dt;
  if(keys.ArrowUp)S.pitch=Math.max(-.2,S.pitch-dt);if(keys.ArrowDown)S.pitch=Math.min(1,S.pitch+dt);
  let edt=dt;
  if(S.state==='play'){
    if(S.halt>0){S.halt-=dt;edt=0;if(S.halt<=0){document.body.classList.remove('halt');renderer.domElement.style.filter='';banner('ВРЕМЯ ИДЁТ!');}}
    tick(dt);
    if(S.slow>0&&edt>0)edt*=.35;
    if(S.req>0){
      S.req-=dt;
      if(S.def.id==='bastion'){S.reqT-=dt;if(S.reqT<=0){S.reqT=2;ringFx(player.position,0xffe680,7,.35);aoe(player.position,7,15,4,true);}}
      if(S.req<=0)endReq();
    }
  }

  if(S.state==='play'){
    // ---- player
    const mv=moveVec();const moving=mv.lengthSq()>.01;
    const pspd=9*(1+.08*it('spd'))*(S.mist>0?1.4:1)*(S.night>0?1.3:1)*(S.phase>0?1.6:1)*(S.haste>0?1.5:1)*(S.req>0?1.6:1);
    if(S.dash>0){S.dash-=dt;player.position.addScaledVector(S.dashDir,28*dt);}
    else if(moving){mv.normalize();player.position.addScaledVector(mv,pspd*dt);}
    const pr=Math.hypot(player.position.x,player.position.z);
    if(pr>ARENA-1){player.position.x*=(ARENA-1)/pr;player.position.z*=(ARENA-1)/pr;}
    if(S.req>0||raining()||mFly()){
      const vy=(keys.Space?1:0)-((keys.ShiftLeft||keys.ShiftRight||keys.KeyC)?1:0);
      player.position.y=Math.max(0,Math.min(S.req>0||mFly()?28:14,player.position.y+vy*13*dt));S.fallV=0;
    }else if(player.position.y>0){
      S.fallV=(S.fallV||0)+34*dt;player.position.y=Math.max(0,player.position.y-S.fallV*dt);
      if(player.position.y===0){S.fallV=0;ringFx(player.position,0xffffff,3,.3);S.shake=.3;}
    }
    S.attacking=mouseDown;
    const act=S.attacking||S.punch>0;
    let aim=null;
    if(act){
      aim=aimDir();S.faceY=Math.atan2(aim.x,aim.z);
    }else if(moving)S.faceY=Math.atan2(mv.x,mv.z);
    S.meleeCd=Math.max(0,(S.meleeCd||0)-dt);
    if(S.attacking&&S.meleeCd<=0){S.meleeCd=.5/(1+.1*it('atk'));S.flat=true;meleePunch(aim);S.flat=false;}
    let d=S.faceY-player.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));player.rotation.y+=d*Math.min(1,dt*14);
    const leanT=(S.req>0&&moving&&!isRainbow())?.6:0;player.rotation.x+=(leanT-player.rotation.x)*Math.min(1,dt*8);
    player.visible=S.meld>0?false:S.mist>0?(((S.t*20)|0)%2===0):true;
    if(S.meld>0&&Math.random()<dt*30)burst(player.position.clone().setY(player.position.y+1+Math.random()),0xcdeeff,2,4);

    // ---- stand
    const right=new THREE.Vector3(Math.cos(S.yaw),0,-Math.sin(S.yaw)),fw=new THREE.Vector3(-Math.sin(S.yaw),0,-Math.cos(S.yaw));
    let tp,ty;
    if(act){tp=player.position.clone().addScaledVector(aim,1.7);tp.y=player.position.y+1.7;ty=Math.atan2(aim.x,aim.z);}
    else{tp=player.position.clone().addScaledVector(right,-1).addScaledVector(fw,-.9);tp.y=player.position.y+2+Math.sin(S.t*2)*.2;ty=player.rotation.y;}
    stand.position.lerp(tp,Math.min(1,dt*12));
    let dy=ty-S.standYaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));S.standYaw+=dy*Math.min(1,dt*14);stand.rotation.y=S.standYaw;
    arms.forEach(a=>{
      if(act){const k=1+Math.abs(Math.sin(S.t*45+a.ph))*1.3;a.pivot.rotation.x=-.05+Math.sin(S.t*30+a.ph)*.12;a.arm.scale.z=k;a.arm.position.z=.5*k;a.fist.scale.z=1/k;}
      else{a.pivot.rotation.x+=(1.2-a.pivot.rotation.x)*Math.min(1,dt*10);a.arm.scale.z=1;a.arm.position.z=.5;a.fist.scale.z=1;}
    });
    if(spinner)spinner.rotation.z+=dt*2;
    if(halo)halo.rotation.z+=dt*3;
    standMat.emissiveIntensity=act?1.8:.9;

    // ---- fx meshes
    shield.visible=S.guard>0||S.reflect>0||S.fort>0;if(shield.visible){shield.position.copy(player.position);shield.position.y+=1.2;shield.rotation.y+=dt*2;}
    aura.visible=S.aura>0;if(aura.visible){aura.position.copy(player.position);aura.position.y+=.5;aura.rotation.z+=dt*3;aura.scale.setScalar(1+Math.sin(S.t*8)*.05);}
    beam.visible=S.beam>0;
    if(beam.visible){
      const ba=aimDir();const o=player.position.clone();o.y=player.position.y+1.7;o.addScaledVector(ba,1.6);
      beam.position.copy(o).addScaledVector(ba,13.5);beam.rotation.y=Math.atan2(ba.x,ba.z);
      beam.scale.x=beam.scale.y=.8+Math.random()*.4;
      for(const e of enemies.slice()){
        const rel=e.g.position.clone().sub(player.position);rel.y=0;
        const along=rel.dot(ba),perp=Math.abs(rel.x*ba.z-rel.z*ba.x);
        if(along>0&&along<28&&perp<e.r+.7)damageEnemy(e,20*dt,null,0,true);
      }
    }
    if(S.aura>0)for(const e of enemies.slice()){
      const dx=e.g.position.x-player.position.x,dz=e.g.position.z-player.position.z,L=Math.hypot(dx,dz);
      if(L<4.5+e.r){damageEnemy(e,18*dt,null,0,true);if(L>.01)e.kv.add(new THREE.Vector3(dx/L,0,dz/L).multiplyScalar(dt*3));}
    }

    // ---- stand-specific effects
    if(S.storm>0){S.stormA=(S.stormA||0)+dt*14;for(let k=0;k<2;k++){const a=S.stormA+k*Math.PI;radialFist(new THREE.Vector3(Math.sin(a),0,Math.cos(a)),1.6,3,.55,40);}}
    if(S.ash>0){S.ashT=(S.ashT||0)-dt;if(S.ashT<=0){S.ashT=.5;ringFx(player.position,0xff7a2a,5,.4);}
      for(const e of enemies.slice())if(dxz(e.g.position,player.position)<5+e.r){e.burn=Math.max(e.burn,2);damageEnemy(e,8*dt,null,0,true);}}
    if(S.vortex){const v=S.vortex;v.t-=dt;vortexMesh.visible=true;vortexMesh.position.set(v.pos.x,.4,v.pos.z);vortexMesh.rotation.z+=dt*6;vortexMesh.scale.setScalar(1+Math.sin(S.t*6)*.1);
      for(const e of enemies.slice()){const dx=v.pos.x-e.g.position.x,dz=v.pos.z-e.g.position.z,L=Math.hypot(dx,dz);
        if(L<9&&L>.05){const k=(e.boss?2:6)*dt;e.g.position.x+=dx/L*k;e.g.position.z+=dz/L*k;damageEnemy(e,10*dt,null,0,true);}}
      if(v.t<=0){S.vortex=null;vortexMesh.visible=false;}}
    if(S.decoy){S.decoy.t-=dt;decoyMesh.position.copy(S.decoy.pos);decoyMesh.visible=true;decoyMesh.rotation.y+=dt;
      if(S.decoy.t<=0){const p=S.decoy.pos.clone();ringFx(p,0x4de0c0,6,.4);burst(p.clone().setY(1.2),0x4de0c0,20,7);aoe(p,6,20,4);clearDecoy();}}
    S.histT-=dt;if(S.histT<=0){S.histT=.1;S.hist.push({p:player.position.clone(),hp:S.hp});if(S.hist.length>30)S.hist.shift();}

    updateRain(dt,edt);
    updateMandom(dt,edt);

    // ---- fists
    for(let i=fists.length-1;i>=0;i--){
      const f=fists[i];
      if(f.homing>0){
        let tg=f.target&&!f.target.dead?f.target:nearest(25,f.m.position);
        if(tg){
          const want=new THREE.Vector3(tg.g.position.x,tg.cy,tg.g.position.z).sub(f.m.position).normalize();
          const cur=f.v.clone().normalize().lerp(want,Math.min(1,f.homing*dt)).normalize();
          f.v.copy(cur).multiplyScalar(f.spd);
        }
      }
      f.m.position.addScaledVector(f.v,dt);f.life-=dt;
      if(f.blade)f.m.lookAt(f.m.position.clone().add(f.v));
      let dead=f.life<=0;
      if(f.big&&dead){explodeBig(f);}
      else if(!dead)for(const e of enemies){
        if(f.hit.has(e))continue;
        const dx=f.m.position.x-e.g.position.x,dz=f.m.position.z-e.g.position.z;
        const rr=e.r+(f.big?1.1:(f.rad||.35));
        if(dx*dx+dz*dz<rr*rr&&Math.abs(f.m.position.y-e.cy)<e.cy+.8){
          if(f.big){explodeBig(f);dead=true;break;}
          damageEnemy(e,f.dmg,f.v.clone().normalize(),undefined);
          if(f.burn)e.burn=3;
          if(f.pierce>0){f.pierce--;f.hit.add(e);}else{dead=true;break;}
        }
      }
      if(dead){scene.remove(f.m);fists.splice(i,1);}
    }

    // ---- enemies
    for(const e of enemies.slice()){
      if(e.dead)continue;
      if(e.flash>0){e.flash-=dt;e.mat.color.setHex(0xffffff);}else e.mat.color.setHex(e.base);
      e.g.position.addScaledVector(e.kv,dt*8);e.kv.multiplyScalar(Math.max(0,1-dt*6));
      if(edt>0){
        if(e.burn>0){e.burn-=edt;e.hp-=5*edt;e.mat.emissive.setHex(0xff4400);if(e.hp<=0){killEnemy(e);continue;}}
        else e.mat.emissive.setHex(e.mark>0?0xaa22ff:e.baseEm);
        if(e.mark>0)e.mark-=edt;
        if(e.stun>0){e.stun-=edt;continue;}
        const Lp=Math.hypot(player.position.x-e.g.position.x,player.position.z-e.g.position.z,Math.max(0,player.position.y-.5));
        const dd=(S.decoy?S.decoy.pos:player.position).clone().sub(e.g.position);dd.y=0;const L=dd.length();
        if(L>0)dd.divideScalar(L);
        if(e.wet>0)e.wet-=edt;
        if(L>(e.boss?4.5:1.5))e.g.position.addScaledVector(dd,e.sp*edt*(e.wet>0?.35:1));
        if(!e.boss&&raining()&&S.req<=0&&player.position.y>2){e.shot=(e.shot===undefined?1+Math.random()*3:e.shot)-edt;
          if(e.shot<=0){e.shot=3.5+Math.random()*2;const m=new THREE.Mesh(oGeo,oMat);m.scale.setScalar(.6);m.position.copy(e.g.position).setY(2);scene.add(m);
            orbs.push({m,v:player.position.clone().setY(player.position.y+1.5).sub(m.position).normalize().multiplyScalar(13),life:3});}}
        e.g.rotation.y=Math.atan2(dd.x,dd.z);
        e.g.position.y=Math.abs(Math.sin(S.t*8+e.max))*.15;
        e.cd-=edt;
        if(!e.boss&&Lp<e.r+.9&&e.cd<=0){e.cd=1;damagePlayer(e.hit||7);}
        if(e.boss){
          if(Lp<e.r+2.9&&e.cd<=0){e.cd=1.2;damagePlayer(e.hit||18);}
          e.atk-=edt;
          if(e.atk<=0){e.atk=1.6;
            for(const off of[-.35,0,.35]){
              const a=Math.atan2(dd.x,dd.z)+off;const m=new THREE.Mesh(oGeo,oMat);
              m.position.copy(e.g.position).setY(2.5);scene.add(m);
              orbs.push({m,v:new THREE.Vector3(Math.sin(a),0,Math.cos(a)).multiplyScalar(14),life:4});
            }
            snd(200,.3,'sawtooth',.05);
          }
        }
      }
    }
    for(let i=0;i<enemies.length;i++){
      const a=enemies[i];
      for(let j=i+1;j<enemies.length;j++){
        const b=enemies[j];const dx=b.g.position.x-a.g.position.x,dz=b.g.position.z-a.g.position.z;
        const L=Math.hypot(dx,dz),m=a.r+b.r;
        if(L<m&&L>.001){const p=(m-L)/2/L;a.g.position.x-=dx*p;a.g.position.z-=dz*p;b.g.position.x+=dx*p;b.g.position.z+=dz*p;}
      }
      const r=Math.hypot(a.g.position.x,a.g.position.z);
      if(r>ARENA){a.g.position.x*=ARENA/r;a.g.position.z*=ARENA/r;}
    }
    // ---- orbs
    if(edt>0)for(let i=orbs.length-1;i>=0;i--){
      const o=orbs[i];o.m.position.addScaledVector(o.v,edt);o.life-=edt;
      const dx=o.m.position.x-player.position.x,dz=o.m.position.z-player.position.z;
      let dead=o.life<=0;
      if(!dead&&raining()&&dx*dx+dz*dz<7&&Math.abs(o.m.position.y-(player.position.y+1.5))<3){
        if(o.block===undefined)o.block=S.req>0||Math.random()<.4;
        if(o.block){burst(o.m.position,0xcdeeff,10,5);snd(800,.08,'triangle',.04);dead=true;}
      }
      if(!dead&&dx*dx+dz*dz<1.1&&Math.abs(o.m.position.y-(player.position.y+1.5))<2.5){damagePlayer(10);dead=true;}
      if(dead){scene.remove(o.m);orbs.splice(i,1);}
    }
    // ---- pickups
    for(let i=pickups.length-1;i>=0;i--){
      const p=pickups[i];p.m.rotation.y+=dt*3;p.m.position.y=1+Math.sin(S.t*4)*.2;
      if(p.m.position.distanceTo(player.position.clone().setY(1))<1.6){
        healPlayer(20);popText(player.position.clone().setY(3),'+ЗДОРОВЬЕ');snd(700,.2,'triangle',.05);
        scene.remove(p.m);pickups.splice(i,1);
      }
    }
    // ---- waves
    director(edt);updateSurvivors(dt,edt);
    updateSlots();
  }

  // ---- particles & fx
  for(let i=parts.length-1;i>=0;i--){
    const p=parts[i];p.life-=dt;p.v.y-=18*dt;p.m.position.addScaledVector(p.v,dt);
    p.m.material.opacity=Math.max(0,p.life*2);p.m.scale.setScalar(Math.max(.01,p.life*2));
    if(p.life<=0||p.m.position.y<0){scene.remove(p.m);p.m.material.dispose();parts.splice(i,1);}
  }
  for(let i=fx.length-1;i>=0;i--){
    const f=fx[i];f.t+=dt;const k=f.t/f.dur;
    f.m.scale.setScalar(Math.max(.01,f.R*k));f.m.material.opacity=Math.max(0,1-k);
    if(k>=1){scene.remove(f.m);f.m.material.dispose();fx.splice(i,1);}
  }
  glyph.rotation.z+=dt*.5;

  // ---- camera
  S.shake=Math.max(0,S.shake-dt*2);
  const rt=new THREE.Vector3(Math.cos(S.yaw),0,-Math.sin(S.yaw));
  const target=player.position.clone().add(new THREE.Vector3(0,2,0)).addScaledVector(rt,1.3);
  const act2=S.attacking||S.punch>0;
  const dist=(act2?7:9)*(S.req>0?1.15:1),cp=Math.cos(S.pitch);
  camera.position.set(target.x+Math.sin(S.yaw)*cp*dist,target.y+Math.sin(S.pitch)*dist,target.z+Math.cos(S.yaw)*cp*dist);
  camera.position.x+=(Math.random()-.5)*S.shake;camera.position.y+=(Math.random()-.5)*S.shake;
  camera.lookAt(target);
  const fov=act2?72:65;camera.fov+=(fov-camera.fov)*Math.min(1,dt*8);camera.updateProjectionMatrix();

  // ---- HUD
  $('hp').firstElementChild.style.width=(S.hp/S.maxHp*100)+'%';
  $('en').firstElementChild.style.width=S.en+'%';
  $('en').style.borderColor=S.en>=100?'#ffe680':S.en>=haltCost()?'#3cf0ff':'#fff';
}

function loop(){
  requestAnimationFrame(loop);
  const dt=Math.min(clock.getDelta(),.05);
  update(dt);
  renderer.render(scene,camera);
}
loop();
})();
