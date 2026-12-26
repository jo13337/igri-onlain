import {MathUtils} from 'three';
import {sceneSound,playReleaseSound} from './engine.js';

// The remaining charge is the clock. Pausing cannot skip or repeat a beat.
const beats=[0,.53,1.13,1.8,2.56,3.43,4.44,5.48,6];
export function drain(m,charge,max,held,dt,kind,npc){
  const next=held?Math.max(0,charge-max*dt/6):charge;
  const time=6*(1-next/max);
  const i=beats.findIndex(t=>t>time)-1;
  const on=held&&i>=0;
  m.burst=on&&m.beat!==i;
  const firstBeat = m.beat===undefined;
  if(on)m.beat=i;
  const phase=on?(time-beats[i])/(beats[i+1]-beats[i]):0;
  const pressure=.24+.76*Math.sqrt(next/max);
  const crest=MathUtils.smoothstep(phase,0,.19)*(1-MathUtils.smoothstep(phase,.19,.88));
  m.pressure=MathUtils.damp(m.pressure||0,on?pressure:0,12,dt);
  m.pulse=MathUtils.damp(m.pulse||0,crest*pressure,24,dt);
  m.echo=MathUtils.damp(m.echo||0,m.pulse,8,dt);
  if(held&&!m.draining)sceneSound(kind,firstBeat?'release':'resume',npc);
  if(!held&&m.draining&&charge>0)sceneSound(kind,'pause',npc);
  if(m.burst)playReleaseSound(pressure,kind,npc);
  if(held&&next<.001)sceneSound(kind,'empty',npc);
  m.draining=held;
  return next<.001?0:next;
}
