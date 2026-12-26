import {MathUtils} from 'three';
import {THRUST_CONFIG,reaction} from './motion.js';

// Angles in local rig space. Limb pairs are upper joint, lower joint, outward tilt.
export const poses = {
  rear:{label:'Сзади',height:.57,turn:Math.PI,eye:[0,1.34,1.12],focus:.17,
    body:[.045,.025,0],head:[-.31,.38,.045],leg:[-1.27,1.56,.69],arm:[-1.53,-1.31,.09],armR:[-1.53,-1.35,.09],load:1.04},
  supine:{label:'На спине',height:.30,turn:0,eye:[0,1.14,1.13],focus:.27,
    body:[.16,0,0],head:[.44,.09,0],leg:[-1.25,1.83,.75],arm:[-.28,-.92,.42],armR:[-.53,-.96,.38],load:.84},
  side:{label:'На боку',height:.365,turn:Math.PI/2,eye:[-.22,1.13,1.14],focus:.22,
    body:[.04,.27,-.13],head:[-.26,-.38,-.09],leg:[-1.57,.68,.035],legR:[-1.33,.91,.14],
    arm:[-2.53,-.44,.06],armR:[-1.16,-1.1,.24],load:.73},
  seated:{label:'Полусидя с опорой',height:.32,turn:0,eye:[.04,1.29,1.27],focus:.48,
    body:[.84,.04,.02],head:[.48,0,-.07],leg:[-1.04,1.55,.77],legR:[-.94,1.56,.76],
    arm:[.51,-.24,.16],armR:[.54,-.22,.16],load:.68},
  prone:{label:'На животе',height:.30,turn:Math.PI,eye:[0,1.16,1.12],focus:.14,
    body:[-.045,-.065,.025],head:[-.19,-1.02,-.08],leg:[-.08,.35,.74],legR:[-.12,.47,.74],
    arm:[-2.04,-1.18,.19],armR:[-2.01,-1.22,.19],load:.55}
};

// Exact damped spring integration keeps the recovery continuous across queued inputs.
function spring(state,key,target,freq,dt){
  const v=key+'Speed', offset=(state[key]??0)-target;
  const speed=state[v]??0, decay=Math.exp(-freq*dt);
  const c=speed+freq*offset;
  state[key]=target+(offset+c*dt)*decay;
  state[v]=(speed-freq*c*dt)*decay;
}

export function sampleMotion(s,timer,count,dt){
  // Sample the input in small time slices even on slower frames.
  const state=s.springs??={};
  const steps=Math.max(1,Math.ceil(dt*120)), step=dt/steps;
  const previous=(s.lastTimer??0)>=timer?(s.lastTimer??0):THRUST_CONFIG.duration;
  for(let i=1;i<=steps;i++){
    const remaining=MathUtils.lerp(previous,timer,i/steps);
    const drive=reaction(remaining);
    spring(state,'weight',drive,42,step);
    spring(state,'chest',state.weight,31,step);
    spring(state,'lag',state.chest,26,step);
    spring(state,'eye',drive,25,step);
    spring(state,'settle',state.lag,21,step);
    spring(state,'accent',Math.sin(count*2.4),15,step);
  }
  s.lastTimer=timer;
  const pulse=s.pulse||0, echo=s.echo||0;
  s.eye=state.eye;
  s.accent=state.accent;
  s.weight=state.weight+.58*pulse;
  s.chest=state.chest+.51*echo;
  s.lag=state.lag+.36*echo;
  s.recoil=state.lag-state.settle+.44*(pulse-echo);
  return s;
}

export function poseBody(w,settings,dt){
  const a=w.sceneAction, r=w.rig, p=poses[a.kind];
  const m=sampleMotion(a.motion,a.timer,a.chargeCount,dt);
  const intensity=settings.npcAnimations ? Math.min(1.45,settings.animIntensity) : 0;
  const strength=settings.animReactions ? intensity*p.load : 0;
  const push=m.weight*strength, follow=m.chest*strength, tail=m.lag*strength;
  const rebound=m.recoil*strength;
  const recover=follow-tail, facing=p.turn===Math.PI?-1:1;
  const t=a.time*settings.animSpeed+w.phaseOffset;
  const breath=settings.animTorsoBreath ? (.019*Math.sin(t*1.83)+.006*Math.sin(t*3.66))*intensity : 0;
  const brace=a.kind==='seated', side=a.kind==='side';
  // Distribute the load differently for each set of supporting limbs.
  const prone=a.kind==='prone', rear=a.kind==='rear';
  const transfer=push-tail;
  const lean=brace?-.135:side?.08:prone?.048:rear?.085:.13;
  const roll=(side?.086:prone?.023:.046)*m.accent*follow;
  const twist=(side?.094:.034)*transfer;
  const support=brace||rear||prone;
  const release=a.phase==='release' ? (a.spraying ? .046 : .016) : 0;
  a.relax=MathUtils.damp(a.relax||0,release*strength,7,dt);
  r.pelvis.position.y+=.015*push-.009*tail+.012*rebound+.004*Math.sin(t*1.8)*intensity;
  r.pelvis.position.x+=(side?.023:.009)*m.accent*push+.006*recover;
  r.pelvis.position.z+=facing*(.033*push-.014*tail+.01*rebound);
  if(settings.animSecondary){
    for(const sign of [-1,1]){
      const id=sign===1?'L':'R';
      const upper=r['boob'+id];
      upper?.rotation.set(.115*rebound-.065*recover,0,sign*.026*recover);
    }
  }
  r.pelvis.rotation.set(facing*(.092*push-.046*tail+a.relax),roll*.43,roll*.33);
  r.hip.rotation.y=.045*(push-follow)+twist;
  r.hipbend.rotation.x=(brace ? .4 : 0)-.057*facing*push;
  r.torso.position.y=(brace ? -.06 : 0);
  r.torso.rotation.set(p.body[0]+breath+facing*(lean*follow-.45*lean*tail+.032*rebound),
    p.body[1]+roll+breath*.36-.6*twist,p.body[2]+.05*recover+roll*.5);
  r.neck?.rotation.set(-.075*facing*follow,roll*.4,-.023*tail);
  r.head?.rotation.set(p.head[0]-facing*(.18*tail+.075*recover+.105*rebound)-breath*.73,
    p.head[1]+.04*Math.sin(t*.78)*intensity-roll,p.head[2]+.06*tail+roll);
  if(settings.animSecondary){
    r.hairBack?.rotation.set(.19*facing*(tail-push),0,roll+.037*tail);
    r.hair?.rotation.set(.09*(tail-follow),0,-roll);
  }
  for(const id of ['L','R']){
    const sign=id==='L'?1:-1;
    const [leg,knee,spread]=p['leg'+id]||p.leg;
    const [arm,elbow,out]=p['arm'+id]||p.arm;
    const shift=push*(1+sign*m.accent*.13)*(side&&id==='L'?.24:1);
    const plant=support?-.055*transfer:0;
    r['leg'+id]?.rotation.set(leg-.081*shift,0,sign*(spread+.027*follow));
    const flare=side ? .015 : rear ? .25 : prone ? .18 : .48;
    r['shin'+id]?.rotation.set(MathUtils.clamp(knee+.11*shift-.035*tail,.04,2.25),0,sign*flare);
    r['arm'+id]?.rotation.set(arm+(brace ? .09 : rear?.08:prone?.045:-.10)*follow+plant,0,sign*out+roll*.6);
    r['forearm'+id]?.rotation.set(MathUtils.clamp(elbow+(brace?-.23:.15)*shift-plant*1.5,-2.18,-.06),0,(side&&id==='R' ? -.12 : 0)+roll);
  }
  return {blink:((m.pulse||0)>.54&&strength>0)||(t%3.93>3.79 && intensity>0)||(tail>.48 && m.accent>.3),
    blush:true,heart:false,mouth:a.phase==='return'?'happy':follow>.38?'surprised':'normal'};
}
