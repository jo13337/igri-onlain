"use strict";
const byId = id => document.getElementById(id);
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const element = (tag,text) => {
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
};
let current=null, online="", busy=false;
const cacheKey="io-public-forum:"+location.pathname;
function link(text,path) {
  const a=element("a",text);
  a.className="join";
  a.rel="noreferrer";
  a.href=online+path;
  return a;
}
function display(){
  const target=byId("topics");
  const open=new Set(Array.from(target.querySelectorAll("details[open]"),x=>x.id));
  target.replaceChildren();
  const q=byId("search").value.toLowerCase().trim();
  if(!current)return;
  for(const t of current.topics) {
    if(![t.title,t.section,...t.posts.map(p=>p.body)].join(" ").toLowerCase().includes(q))continue;
    const item=element("details","");
    item.id="topic-"+Number(t.id);
    item.open=open.has(item.id);
    item.append(element("summary",(t.pin?"📌 ":"")+"["+t.section+"] "+t.title+" "+t.status));
    for(const p of t.posts)item.append(element("b",p.name+" • "+p.stamp),element("pre",p.body));
    if(online)item.append(link(t.locked?"Читать целиком":"Ответить","/topic/"+Number(t.id)));
    target.append(item);
  }
  if(!target.childElementCount)target.append(element("p",q?"Ничего не нашлось.":"Пока тихо. Кто откроет первую тему?"));
}
async function json(url){
  const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),16000);
  try{
    const r=await fetch(url,{cache:"no-store",credentials:"omit",redirect:"error",signal:ctrl.signal,referrerPolicy:"no-referrer"});
    if(!r.ok)throw Error();
    return await r.json();
  }finally{clearTimeout(timer);}
}
async function refresh(){
  if(busy)return;
  busy=true;
  byId("refresh").disabled=true;
  try{
    const cfg=await json("servers.json");
    const key=await crypto.subtle.importKey("spki",bytes(cfg.key),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
    async function verify(packet){
      const raw=bytes(packet.data);
      if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,bytes(packet.signature),raw))throw Error();
      const data=JSON.parse(new TextDecoder().decode(raw));
      const age=Date.now()/1000-data.issued;
      if(data.protocol!==1||age< -120||age>86400)throw Error();
      return {data,packet};
    }
    const nodes=[cfg.primary,...cfg.mirrors];
    const results=await Promise.allSettled(nodes.map(async url=>{
      if(!url.startsWith("https://")||new URL(url).origin!==url)throw Error();
      return verify(await json(url+"/network/forum"));
    }));
    const good=results.filter(x=>x.status==="fulfilled").map(x=>x.value);
    online=results[0]?.status==="fulfilled"&&Date.now()/1000-results[0].value.data.issued<180?cfg.primary:"";
    const cached=good.length===0;
    if(cached)good.push(await verify(JSON.parse(localStorage.getItem(cacheKey))));
    const latest=good.sort((a,b)=>b.data.issued-a.data.issued)[0];
    current=latest.data;
    try{localStorage.setItem(cacheKey,JSON.stringify(latest.packet));}catch{}
    byId("links").replaceChildren();
    if(online)byId("links").append(link("Полный форум и новая тема","/forum"),link("Кабинет","/auth"),link("Игры и версии","/"),link("Клуб","/club"));
    byId("notice").textContent=(online?"Сервер на связи":cached?"Копия браузера • только чтение":"Зеркало • только чтение")+" • "+new Date(current.issued*1000).toLocaleString("ru");
    display();
  }catch{
    online="";byId("links").replaceChildren();current=null;display();
    byId("notice").textContent="Связи с форумом нет. Игры на главной работают отдельно.";
  }finally{busy=false;byId("refresh").disabled=false;}
}
byId("refresh").onclick=refresh;
byId("search").oninput=display;
refresh();
setInterval(()=>{if(!document.hidden)refresh();},60000);
