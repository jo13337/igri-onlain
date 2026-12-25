import {poses} from './poses.js';

const key='mine-2-scenes-v1';
const labels={...Object.fromEntries(Object.entries(poses).map(([k,p])=>[k,p.label])),mouth:'Сцена со ртом'};
const fields=[
  ['right','Вправо',-60,60],
  ['up','Вверх',-60,60],
  ['forward','Вперёд',-60,60],
  ['back','Отступ игрока назад',0,60],
  ['depth','Глубина проникновения',0,60],
  ['pull','Подтягивание NPC',0,30],
  ['speed','Скорость траста',.5,2.5,'×']
];
// Preserve the previous automatic travel when opening older profiles.
function previousPull(kind,depth){
  const cm=kind==='mouth'?Math.min(16,(depth+1.8)*.34):
    Math.min(14.5,(depth+(['rear','prone'].includes(kind)?2.5:4))*.57);
  return Math.round(cm*10)/10;
}
function defaults(kind){
  const depth=kind==='mouth'?49:['rear','prone'].includes(kind)?12.4:13;
  return {right:0,up:0,forward:0,back:0,depth,pull:previousPull(kind,depth),speed:1};
}
function profiles(source){
  const values={};
  for(const kind of Object.keys(labels)){
    const row=values[kind]=defaults(kind);
    if(!source)continue;
    for(const [id,label,min,max,unit="см"] of fields){
      const value=source[kind]?.[id];
      if(id==='pull'&&value===undefined){
        row.pull=previousPull(kind,row.depth);
        continue;
      }
      if((id==='back'||id==='speed')&&value===undefined)continue; // Older v1 profiles
      if(!Number.isFinite(value)||value<min||value>max)throw Error(labels[kind]+' · '+label+' от '+min+' до '+max+' '+unit);
      row[id]=Math.round(value*10)/10;
    }
  }
  return values;
}
function decode(text){
  const data=JSON.parse(text);
  if(data.version!==1||data.unit!=='cm'||!data.scenes)throw Error('Нужен файл сцен Mine 2 версии 1 в сантиметрах');
  return profiles(data.scenes);
}
let values=profiles();
try{
  const saved=localStorage.getItem(key);
  const legacy=saved?null:localStorage.getItem('astra-scenes-v1');
  if(saved||legacy)values=decode(saved||legacy);
  if(legacy&&values.mouth.depth===8.4)values.mouth.depth=defaults('mouth').depth;
}catch{}
const encode=()=>JSON.stringify({version:1,unit:'cm',scenes:values},null,2);
export const sceneConfig=kind=>values[kind];
const byId=id=>document.getElementById(id);
const select=byId('profile-scene'), status=byId('profile-status');
const rows=[];
function persist(message='Сохранено'){
  try{localStorage.setItem(key,encode());status.textContent=message}
  catch{status.textContent='Хранилище недоступно. Скачайте JSON.'}
}
function refresh(){
  byId('mouth-limit').hidden=select.value!=='mouth';
  for(const {id,slider,input} of rows)slider.value=input.value=values[select.value][id];
}
export function setupProfiles(){
  for(const [kind,label] of Object.entries(labels))select.add(new Option(label,kind));
  select.onchange=()=>{status.textContent='';refresh()};
  for(const [id,label,min,max,unit="см"] of fields){
    const row=document.createElement('div');
    row.className='profile-row';
    row.innerHTML='<label for="num-'+id+'">'+label+'</label><input type="number" id="num-'+id+'"><span>'+unit+'</span><input type="range">';
    const [input,slider]=row.querySelectorAll('input');
    slider.setAttribute('aria-label',label);
    for(const el of [input,slider]){
      el.min=min;el.max=max;el.step=.1;
      el.oninput=()=>{
        if(!el.validity.valid||!Number.isFinite(el.valueAsNumber))return;
        const n=el.valueAsNumber;
        values[select.value][id]=n;
        (el===slider?input:slider).value=n;
        persist();
      };
    }
    input.onchange=input.onblur=refresh;
    rows.push({id,input,slider});
    byId('profile-fields').append(row);
  }
  byId('profile-reset').onclick=()=>{values[select.value]=defaults(select.value);refresh();persist('Сброшена одна сцена')};
  byId('profile-copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(encode());status.textContent='Все 6 сцен скопированы'}
    catch{status.textContent='Нет доступа к буферу. Скачайте JSON.'}
  };
  byId('profile-download').onclick=()=>{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([encode()],{type:'application/json'}));
    link.download='mine-2-scenes.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  const file=byId('profile-file');
  byId('profile-load').onclick=()=>file.click();
  file.onchange=async()=>{
    try{
      if(!file.files.length)return;
      values=decode(await file.files[0].text());
      refresh();persist('Загружены все 6 сцен');
    }catch(error){status.textContent=error instanceof SyntaxError?'Ошибка в формате JSON':error.message}
    finally{file.value=''}
  };
  refresh();
}
export function showProfiles(kind){
  document.body.classList.toggle('editing-scene',!!kind);
  select.disabled=!!kind;
  if(kind)select.value=kind;
  byId('profile-peak').checked=false;
  status.textContent='';
  refresh();
}
export function previewPeak(){
  return document.body.classList.contains('editing-scene')&&byId('profile-peak').checked;
}
export function clearProfiles(){
  values=profiles();refresh();persist();
}
