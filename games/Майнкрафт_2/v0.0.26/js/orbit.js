import * as T from 'three';
import {sceneConfig,metres,offsetBody} from './profiles.js';
import {sound,camera,controls,settings,showToast,renderer,scene} from './engine.js';
import {holdingNPC,playerBody,outsideView,applyVisibility} from './body.js';
import {playerArms,playerState} from './player.js';
import {findNearestEnvHit} from './world.js';

const orbit=new T.PerspectiveCamera(58,1,.045,240);
const pivot=new T.Vector3(), arm=new T.Vector3(), end=new T.Vector3();
const angles=new T.Euler(0,0,0,'YXZ');
let enabled=false,subject=null,azimuth=0,elevation=.23,distance=3.1;
let radius=0,filtered=0;
export function toggleView(){
  enabled=!enabled;
  sound('ui/view');
  subject=null;radius=0;
  showToast(enabled?'Третье лицо · Колесо — расстояние':'Первое лицо');
}
export function initOrbit(getSubject){
  // Capture scene orbit before PointerLockControls changes first-person aim.
  window.addEventListener('mousemove',e=>{
    const actor=getSubject();
    if(!enabled||!actor||!controls.isLocked)return;
    e.stopImmediatePropagation();
    const sensitivity=settings.mouseSensitivity*.002;
    const turn=-e.movementX*sensitivity;
    azimuth+=turn;
    elevation=T.MathUtils.clamp(elevation+e.movementY*sensitivity,-.64,1.36);
    if(e.shiftKey){
      actor.turn=T.MathUtils.clamp((actor.turn||0)+turn,-1.1,1.1);
      actor.pitch=T.MathUtils.clamp((actor.pitch||0)-e.movementY*sensitivity,-.6,.6);
    }
  },true);
  window.addEventListener('wheel',e=>{
    if(!enabled||!controls.isLocked)return;
    e.preventDefault();
    distance=T.MathUtils.clamp(distance+Math.sign(e.deltaY)*.24,.9,5.6);
  },{passive:false});
}

export function gameView(actor,dt){
  if(!enabled||playerState.isSleeping)return camera;
  const changed=subject!==actor;
  if(changed){
    subject=actor;
    azimuth=actor?.bed ? actor.bed.rotY-1.34*Math.cos(actor.bed.rotY) : playerBody.rotation.y+.94;
    elevation=.31;
    radius=0;
  }
  orbit.aspect=camera.aspect;orbit.far=camera.far;orbit.updateProjectionMatrix();
  if(actor){
    const config=sceneConfig(actor.kind||'mouth');
    const yaw=actor.bed?.rotY??actor.baseYaw??playerBody.rotation.y;
    pivot.copy(playerBody.position);
    const blend=actor.bed?1:actor.anchored;
    if(blend)offsetBody(pivot,config,yaw,-blend);
    pivot.y+=.25;
    pivot.x-=.25*Math.sin(playerBody.rotation.y);
    pivot.z-=.25*Math.cos(playerBody.rotation.y);
    if(changed||!radius)orbit.userData.center=pivot.clone();
    const center=orbit.userData.center;
    center.lerp(pivot,dt?1-Math.exp(-8*dt):1);
    pivot.copy(center);
    pivot.x+=Math.cos(yaw)*metres(config.right)-Math.sin(yaw)*metres(config.forward);
    pivot.z-=Math.sin(yaw)*metres(config.right)+Math.cos(yaw)*metres(config.forward);
    pivot.y+=metres(config.up);
  }else{
    angles.setFromQuaternion(camera.quaternion,'YXZ');
    azimuth=angles.y;
    elevation=T.MathUtils.clamp(-angles.x+.13,-.68,1.37);
    pivot.copy(camera.position);
    pivot.x+=.38*Math.cos(azimuth);
    pivot.z-=.38*Math.sin(azimuth);
    pivot.y-=.07;
  }
  arm.set(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation));
  const desired=distance+(actor?.wide ? .48 : 0);
  filtered=radius?T.MathUtils.damp(filtered,desired,11,dt):desired;
  const hit=findNearestEnvHit(pivot,end.copy(pivot).addScaledVector(arm,filtered));
  const limit=hit?Math.max(.12,hit.t*filtered-.15):filtered;
  radius=radius?Math.min(limit,T.MathUtils.damp(radius,limit,12,dt)):limit;
  orbit.position.copy(pivot).addScaledVector(arm,radius);
  orbit.lookAt(pivot);
  orbit.updateMatrixWorld();
  return orbit;
}

export function renderGame(actor,dt){
  applyVisibility(playerArms);
  const view=gameView(actor,dt);
  if(view===camera){
    outsideView(false,!!actor,!!actor&&!actor.bed);
    const visible=playerArms.visible;
    if(holdingNPC)playerArms.visible=false;
    try{renderer.render(scene,camera)}finally{playerArms.visible=visible}
    return camera;
  }
  const visible=playerArms.visible;
  playerArms.visible=false;
  outsideView(true);
  try{renderer.render(scene,orbit)}
  finally{outsideView(false,!!actor,!!actor&&!actor.bed);playerArms.visible=visible}
  return orbit;
}
