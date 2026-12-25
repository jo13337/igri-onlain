import * as T from 'three';
import {scene} from './engine.js';

const sky = new T.ShaderMaterial({
  side:T.BackSide, depthWrite:false,
  uniforms:{topColor:{value:new T.Color()},horizon:{value:new T.Color()},light:{value:new T.Vector3()},glow:{value:new T.Color()}},
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w;}`,
  fragmentShader:`varying vec3 ray;
  uniform vec3 topColor,horizon,light,glow;
  void main(){
    vec3 d=normalize(ray);
    float r=length(d-light);
    vec3 c=mix(horizon,topColor,smoothstep(.01,.67,d.y));
    c+=glow*(.58*exp(-5.*r)+.56*exp(-20.*r)+1.8*(1.-smoothstep(.034,.037,r)));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`
});
const dome=new T.Mesh(new T.SphereGeometry(1,32,20),sky);
dome.frustumCulled=false;
dome.renderOrder=-100;
scene.add(dome);
const palettes={
  day:[0x539ed4,0xffeed2,0xffe2a0],
  dusk:[0x585b92,0xffb77f,0xffaa53],
  night:[0x061024,0x344e70,0x617991]
};
export function lightValley(key,position){
  for(const b of document.querySelectorAll('[data-sky]')) b.setAttribute('aria-pressed',String(b.dataset.sky===key));
  const [blue,haze,sun]=palettes[key], u=sky.uniforms;
  u.topColor.value.setHex(blue);
  u.horizon.value.setHex(haze);
  u.glow.value.setHex(sun);
  u.light.value.fromArray(position).normalize();
  scene.fog.color.setHex(haze);
  document.querySelector('#period').textContent=({day:'День',dusk:'Закат',night:'Ночь'})[key];
}

let seed=719;
const random=()=> (seed=seed*16807%2147483647)/2147483647;
const cubes=[];
function cube(x,y,z,w,h,d,color,angle=0,tilt=0){
  const o=new T.Object3D();
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,angle,tilt);
  o.updateMatrix();cubes.push([o.matrix,color]);
}
function pine(x,z,h){
  const tint=random()>.5?[0x234943,0x305c50,0x47735b]:[0x294442,0x385959,0x4a7063];
  cube(x,h*.32,z,h*.071,h*.64,h*.071,0x593f30);
  for(let i=0;i<6;i++){
    const r=h*(.42-i*.061)*(i%2?.86:1);
    const y=h*(.27+i*.139);
    cube(x,y,z,r,.16*h,r*.67,tint[Math.floor(i/2)]);
    cube(x,y+.027*h,z,r*.68,.17*h,r,tint[Math.floor(i/2)]);
  }
}
function ridge(radius,base,amplitude,color){
  const pos=[],cols=[],n=200;
  const point=(i,k)=>{
    const a=i*Math.PI*2/n;
    const peaks=Math.abs(Math.sin(a*7+.9))*.6+.24*Math.sin(a*17)+.16*Math.cos(a*37);
    const r=radius+k*9+Math.sin(a*23+k)*2;
    return [Math.sin(a)*r,k===0?-4:(base+amplitude*peaks)*(k===1?.51:1),Math.cos(a)*r];
  };
  for(let i=0;i<n;i++)for(let k=0;k<2;k++){
    const a=point(i,k),b=point(i+1,k),c=point(i,k+1),d=point(i+1,k+1);
    for(const face of [[a,b,c],[b,d,c]]){
      const tint=new T.Color(k && c[1]>28?0xe2e4d8:color).multiplyScalar(.78+random()*.35);
      for(const v of face){pos.push(...v);cols.push(tint.r,tint.g,tint.b)}
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  g.computeVertexNormals();
  scene.add(new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})));
}

export function plantValley(){
  ridge(82,19,28,0x657887);
  ridge(63,5,13,0x416665);
  for(let i=0;i<240;i++){
    const a=random()*Math.PI*2,r=41+random()*24;
    pine(Math.sin(a)*r,Math.cos(a)*r,4+random()*10);
  }
  for(const [x,z] of [[-19,6],[20,7],[-8,19],[21,18],[9,-19],[-9,-18],[-22,-8],[24,-9],[18,23],[-20,18],[-6,-28],[5,-24]])pine(x,z,6+random()*5);
  for(let i=0;i<2850;i++){
    const x=random()*66-33,z=random()*66-33,X=Math.abs(x),Z=Math.abs(z);
    if(X<2.65||Z<2.65||(X<5&&Z<5)||(X>8&&X<19&&Z>7&&Z<18)||
       (z>11.8&&z<14.2&&X<10)||(z<0&&Z<9&&Math.abs(X-13)<1.4))continue;
    const h=.09+random()*.24;
    const tint=[0x7c994d,0xafb763,0x648748,0x809c58][i%4];
    for(let j=-1;j<=1;j++)cube(x+j*.09,h*.42,z,.044,h,.052,tint,0,-j*.48);
    if(random()<.19){
      cube(x,h,z,.032,h*2,.032,0x597644);
      cube(x,h*2,z,.135,.104,.135,[0xffc758,0xfff6db,0xc3a2e3,0xff875b][i%4]);
    }
  }
  for(let i=0;i<440;i++){
    const v=random()*55-27.5,u=(random()>.5?1:-1)*(2.18+random()*.6);
    cube(i%2?u:v,.043,i%2?v:u,.11+random()*.26,.05,.15+random()*.17,i%3?0xb8a080:0x97957f,random());
  }
  for(const x of [-1.2,1.2])for(const z of [-1.2,1.2])cube(x,2.52,z,.42,.16,.42,0xc08a50);
  for(let j=0;j<4;j++)cube(0,3.15+j*.21,0,3.8-j*.74,.25,3.8-j*.74,0x416268);
  cube(0,2.04,0,.045,1.55,.045,0x674027);
  cube(0,1.3,0,.4,.39,.4,0xa87445);
  for(const x of [-1,1])for(let i=-31;i<32;i+=4)if(Math.abs(i+1)>6)
    for(const y of [.44,.87]){
      cube(x*32,y,i+1,.13,.14,4,0x896042);
      cube(i+1,y,x*32,4,.14,.13,0x896042);
    }
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),cubes.length);
  cubes.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))});
  mesh.receiveShadow=true;
  scene.add(mesh);cubes.length=0;
}
const haze = document.createElement('canvas');
haze.width=haze.height=96;
const ctx=haze.getContext('2d');
const radial=ctx.createRadialGradient(48,48,0,48,48,48);
radial.addColorStop(0,'#fff');
radial.addColorStop(.23,'rgba(255,255,255,.38)');
radial.addColorStop(1,'rgba(255,255,255,0)');
ctx.fillStyle=radial;
ctx.fillRect(0,0,96,96);
const soft=new T.CanvasTexture(haze);
const halo=new T.SpriteMaterial({map:soft,color:0xffb153,blending:T.AdditiveBlending,depthWrite:false});
export function addHalo(x,y,z){
  const sprite=new T.Sprite(halo);
  sprite.position.set(x,y,z);sprite.scale.setScalar(2.45);
  scene.add(sprite);
}
const seeds=Array.from({length:130},()=>[Math.random()*46-23,Math.random()*1.8+.34,Math.random()*46-23]);
const drift=new T.BufferGeometry();
const coords=new T.BufferAttribute(new Float32Array(seeds.length*3),3);
drift.setAttribute('position',coords);
const sparks=new T.Points(drift,new T.PointsMaterial({map:soft,color:0xffda72,size:.19,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
sparks.frustumCulled=false;
scene.add(sparks);
const plume=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({color:0xe4dfd8,transparent:true,opacity:.14,depthWrite:false}),32);
const puff=new T.Object3D();
plume.frustumCulled=false;
scene.add(plume);
const chimneys=[[-10.67,8.32,-13.77],[15.33,8.32,-13.77],[-11.67,8.52,11.23],[16.33,8.52,11.23]];
export function animateValley(now,key){
  const t=now*.001;
  halo.opacity=key==='day'?.14:.75;
  sparks.visible=key!=='day';
  if(sparks.visible){
    seeds.forEach(([x,y,z],i)=>coords.setXYZ(i,x+Math.sin(i+t*.55),y+.27*Math.sin(t+i*3),z+Math.cos(i+t*.47)));
    coords.needsUpdate=true;
  }
  chimneys.forEach(([x,y,z],i)=>{
    for(let k=0;k<8;k++){
      const u=(t*.19+k/8+i*.23)%1;
      puff.position.set(x+2.1*u*u,y+3.8*u,z+u*.38*Math.sin(t+i+u*4));
      puff.rotation.set(.15,u*3,.26);
      puff.scale.setScalar(.54*(1-u)**.55);
      puff.updateMatrix();
      plume.setMatrixAt(i*8+k,puff.matrix);
    }
  });
  plume.instanceMatrix.needsUpdate=true;
}
