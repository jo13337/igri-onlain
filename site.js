/* ===== Логика сайта IgriOnlain ===== */
const isPreview = window.parent !== window && location.search === '?preview';
function previewData() {
  return new Promise(resolve=>{
    function receive(event) {
      if (event.origin!==location.origin || event.source!==parent || event.data?.type!=='io-preview') return;
      window.removeEventListener('message',receive);
      resolve([event.data.catalog,event.data.content]);
    }
    window.addEventListener('message',receive);
    parent.postMessage('io-ready',location.origin);
  });
}
async function start() {
  const formFactors = navigator.userAgentData?.getHighEntropyValues?.(['formFactors'])
    .then(data=>data.formFactors || []).catch(()=>[]);
  const [catalog, content] = isPreview ? await previewData() : await Promise.all(['catalog.json','content.json'].map(async path => {
    const response = await fetch(publicDataURL(path), {cache:'no-cache'});
    if (!response.ok) throw Error(path);
    return response.json();
  }));
  const updateGallery = setupGallery(content,isPreview);
  const makeCard = (game,index) => ({
    ...game, file:game.versions.find(v=>v.file===game.defaultFile)?.file || game.versions[0].file,
    genres:gameGenres(game),
    cat:[...(isRestrictedGame(game)?['18+']:[]),
      ...gameGenres(game).map(g=>g.name+(g.subgenres.length?' › '+g.subgenres.join(', '):''))].join(' · '),
    plainTitle:plainText(game.title), plainDesc:plainText(game.description),
    desc:game.description, thumb:game.cover, _i:index
  });
  const adult = Symbol('18+');
  let cards = catalog.map(makeCard);
  let restricted = cards.filter(isRestrictedGame);
  let GAMES = cards.filter(g=>!isRestrictedGame(g));
  let catalogJSON = JSON.stringify(catalog);
  const {jokes:JOKES,horoscopes:HOROSCOPES} = content;
  const design = content.design || {};
  for (const [key,defaults] of Object.entries({SITE,SHOW,BUTTONS,SETTINGS,COLORS})) {
    for (const [name,value] of Object.entries(design[key] || {})) {
      if (Object.hasOwn(defaults,name) && typeof defaults[name] === typeof value) defaults[name] = value;
    }
  }
  const voting = sharedVoting(catalog,content,()=>{ if (state.sort === 'rate') renderList(); });
  const setAdultInbox = setupInbox(catalog,content,load,save,isPreview,refreshCatalog,id=>{
    const game = getGame(id) || restricted.find(g=>g.id===id);
    if (!game) return false;
    if (isRestrictedGame(game) && !rememberAdult && state.cat!==adult) return false;
    $('mail-toggle').click();
    play(game);
    return true;
  });
  for (const [id,title] of Object.entries(content.headings)) {
    const box = $(id).closest('.box') || document.querySelector('[data-block="'+id+'"]');
    const heading = box?.querySelector('.box-title');
    if (!heading) continue;
    const anchor = heading.querySelector('a');
    formatted(heading,title);
    if (anchor) heading.prepend(anchor);
    const collapse = el('button','fold');
    collapse.type = 'button';
    const storageKey = 'io_fold_' + id;
    function fold(closed) {
      box.classList.toggle('folded',closed);
      collapse.textContent = closed ? '+' : '−';
      collapse.title = (closed ? 'Развернуть ' : 'Свернуть ') + plainText(title);
      collapse.setAttribute('aria-expanded',String(!closed));
    }
    fold(!isPreview && load(storageKey,false));
    collapse.onclick = () => {
      const closed = !box.classList.contains('folded');
      fold(closed);
      save(storageKey,closed);
    };
    heading.prepend(collapse);
    if (!title) box.hidden = true;
  }
  formatted($('support'),content.support);
  formatted($('weather'),content.weather);
  formatted($('ticker-text'),content.ticker);
  $('ticker-text').parentElement.hidden = !content.ticker;
  const news = $('news');
  let newsAvailable;
  function renderNews() {
    newsAvailable = SHOW.news && content.news.length > 0;
    news.hidden = !newsAvailable;
    $('news-link').hidden = !newsAvailable;
    if (!$('news-list').children.length) news.open = location.hash === '#news' || SETTINGS.newsOpen;
    $('news-list').replaceChildren();
    $('news-link').onclick = () => { news.open = true; };

    function articleDate(article) {
      const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(article.date);
      if (match) return Date.UTC(+match[3],+match[2]-1,+match[1]);
      return Date.parse(article.date) || 0;
    }
    const articles = [...content.news].sort((a,b)=>articleDate(b)-articleDate(a));
    for (const article of articles) {
      const id = article.id;
      const row = el('details','bulletin');
      row.open = article === articles[0];
      const summary = el('summary');
      summary.append(el('time','',article.date+' » '));
      const title = el('span');
      formatted(title,article.title || 'Новость');
      summary.append(title);
      const body = el('div','story');
      formatted(body,article.text);
      row.append(summary,body);
      if (article.image) {
        const image = new Image();
        image.loading = 'lazy';
        image.alt = article.alt || plainText(article.title) || 'Иллюстрация к новости';
        image.src = article.image;
        row.append(image);
      }
      row.append(voting.widget('news:'+id));
      $('news-list').append(row);
    }
  }
  renderNews();

  $('online').textContent = '1';
  const visits = load('io_visits',0)+1;
  save('io_visits',visits);
  $('counter').textContent = String(visits).padStart(6,'0');

function $(id) { return document.getElementById(id) || document.createElement("div"); }
function load(key, def) {
  try {
    const value = JSON.parse(portalStorage.get(key));
    if (value === null) return def;
    if (def === null) return Number.isInteger(value) ? value : def;
    if (typeof value !== typeof def || Array.isArray(value) !== Array.isArray(def)) return def;
    return value;
  } catch (e) { return def; }
}
function save(key, val) { portalStorage.set(key,JSON.stringify(val)); }
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) formatted(e,text);
  return e;
}
function rnd(n) { return Math.floor(Math.random() * n); }
function pad2(n) { return n < 10 ? "0" + n : "" + n; }

/* ---------- применяем config.js ---------- */
var PER_PAGE = SETTINGS.perPage;
document.title = SITE.title;
var rootStyle = document.documentElement.style;
Object.keys(COLORS).forEach(function (k) { rootStyle.setProperty("--" + k, COLORS[k]); });
rootStyle.setProperty("--width", SETTINGS.width + "px");
document.querySelectorAll("[data-block]").forEach(function (n) {
  if (SHOW[n.getAttribute("data-block")] === false) n.remove();
});
document.querySelectorAll("[data-btn]").forEach(function (n) {
  if (BUTTONS[n.getAttribute("data-btn")] === false) n.remove();
});
for (const [id,key] of Object.entries({
  logo1:'logo1',logo2:'logo2',slogan:'slogan','welcome-title':'welcomeTitle',
  'welcome-text':'welcomeText','games-title':'gamesTitle','news-title':'newsTitle',
  'window-title':'windowTitle','footer-text':'footerText','popup-title':'popupTitle',
  'btn-random2':'random',notice:'announcement',
  'btn-new':'newGames','btn-reset':'reset','player-reload':'reload','player-full':'full',
  'player-new':'newWindow',turbo:'turbo','btn-joke':'jokeNext','btn-horo':'horoNext',
  'btn-bookmark':'bookmark','btn-share':'share','btn-start':'start','btn-top':'scrollTop',
  'btn-clear-favs':'clearFavs'
})) formatted($(id),SITE[key]);
formatted(document.querySelector('.gotd-title') || el('div'),SITE.gameOfDay);
$('notice').hidden = !SITE.announcement;
$('search').placeholder = SITE.search;
document.querySelector('meta[name="description"]').content = SITE.description;
document.querySelector('meta[property="og:title"]').content = SITE.title;
document.querySelector('meta[property="og:description"]').content = SITE.description;
$("ticker-text").setAttribute("scrollamount", SETTINGS.tickerSpeed);

/* ---------- состояние ---------- */
var prefs = isPreview ? {} : load("io_prefs", {});
const legacyLast = prefs.lastGame;
if (Object.hasOwn(prefs,'lastGame')) {
  delete prefs.lastGame;
  if (portalStorage.allows('history') && legacyLast) save('io_last',legacyLast);
  save('io_prefs',prefs);
}
function updateRememberOption() {
  $('adult-remember').disabled = !portalStorage.allows('adult');
  $('adult-storage-hint').hidden = !$('adult-remember').disabled;
}
updateRememberOption();
document.addEventListener('consentchange',updateRememberOption);
var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function savePref(k, v) { prefs[k] = v; save("io_prefs", prefs); }
function applyQuiet() {
  const quiet = !!prefs.quiet;
  document.body.classList.toggle('quiet',quiet);
  document.dispatchEvent(new Event('quietchange'));
  $('quiet').setAttribute('aria-pressed',String(quiet));
  const ticker = $('ticker-text');
  if (quiet) {
    ticker.stop?.();
    $('popup-bg').style.display = 'none';
  } else ticker.start?.();
}
$('quiet').onclick = () => { savePref('quiet',!prefs.quiet); applyQuiet(); };
applyQuiet();
const devicePicker = $('device');
for (const [key,name] of Object.entries(deviceNames)) devicePicker.add(new Option(name,key));
// Выбираем устройство только при входе, чтобы поворот экрана не сбрасывал ручной выбор.
const onPhone = navigator.userAgentData?.mobile ||
  /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent) ||
  (matchMedia('(pointer: coarse)').matches && Math.min(screen.width,screen.height) <= 600);
// Поддержка WebXR сама по себе не отличает шлем от ПК с подключённым шлемом.
const onHeadset = /OculusBrowser|Oculus Quest|Meta Quest|Quest [23]|PicoBrowser|PICO[ _-]?(?:Neo|[34])|VIVE (?:Focus|Flow|Browser)|Wolvic|Firefox Reality|SamsungBrowserVR|Android XR|VisionOS/i.test(navigator.userAgent) ||
  (await formFactors)?.includes('XR');
const detectedDevice = onHeadset ? 'vr' : onPhone ? 'phone' : 'pc';
const savedDevice = isPreview ? 'auto' : load('io_device','auto');
let automaticDevice = savedDevice !== '' && !Object.hasOwn(deviceNames,savedDevice);
if (!automaticDevice) devicePicker.value = savedDevice;
let rememberAdult = !isPreview && load('io_adult',false);
function applyDeviceDefault(pool) {
  if (!automaticDevice) return;
  devicePicker.value = pool.some(game => gameDevices(game).includes(detectedDevice)) ? detectedDevice : '';
}
applyDeviceDefault(GAMES);
function matchesDevice(game) {
  return !devicePicker.value || gameDevices(game).includes(devicePicker.value);
}
devicePicker.onchange = () => {
  automaticDevice = false;
  subQuery = '';
  save('io_device',devicePicker.value);
  state.page = 1;
  renderAll();
};
var state = {
  cat: "Все", q: "", page: 1, onlyNew: false,
  sort: prefs.sort || SETTINGS.defaultSort,
  view: prefs.view || SETTINGS.defaultView
};
$("sort").value = state.sort;
const plays = Object.create(null);
const playProject = document.querySelector('meta[name="vote-project"]').content;
const playEndpoint = 'https://'+playProject+'.supabase.co/functions/v1/portal-data';
const selectedGenres = new Set();
const selectedSubs = new Map();
let subsCollapsed = false;
let subQuery = '';
function playCount(id) {
  return plays[id] ?? (isPreview ? '—' : '…');
}
async function syncPlays(game) {
  if (isPreview) return;
  try {
    const response = await fetch(playEndpoint,{
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'plays',game}),
      signal:AbortSignal.timeout(12000), keepalive:true
    });
    if (!response.ok) throw Error();
    const totals = await response.json();
    let changed = false;
    for (const item of GAMES.concat(restricted)) {
      const total = totals[item.id] ?? 0;
      if (plays[item.id] === undefined || total > plays[item.id]) {
        plays[item.id] = total;
        changed = true;
      }
    }
    $('play-status').textContent = '';
    if (!changed) return;
    renderTop();
    if (state.sort==='pop') renderList();
    for (const counter of document.querySelectorAll('[data-plays]')) counter.textContent = playCount(counter.dataset.plays);
  } catch {
    $('play-status').textContent = 'Нет связи со счётчиком запусков';
  }
}
function savedFavorites() {
  return [...new Set(load("io_favs", []))].filter(id=>getGame(id) || restricted.some(g=>g.id===id));
}
var favs = savedFavorites();
window.addEventListener('storage', event => {
  if (!isPreview && (!event.key || event.key==='io_adult')) {
    if (!load('io_adult',false)) hideAdult();
    else { rememberAdult = true; setAdultInbox(true); renderAll(); }
  }
  if (event.key && event.key!=='io_favs') return;
  favs = savedFavorites();

  playerFavLabel();
  renderAll();
});

function refreshCatalog(next,data) {
  updateGallery(data.gallery);
  const json = JSON.stringify(next);
  const newsChanged = JSON.stringify(data.news)!==JSON.stringify(content.news);
  const pollChanged = JSON.stringify(data.poll)!==JSON.stringify(content.poll);
  const dailyChanged = content.daily!==data.daily;
  content.daily = data.daily;
  if (newsChanged) {
    content.news = data.news;
    renderNews();
    refreshMenu();
  }
  if (pollChanged) {
    content.poll = data.poll;
    $('poll').replaceChildren(voting.widget('poll'));
  }
  if (catalogJSON===json) {
    if (dailyChanged) renderGotd();
    if (newsChanged || pollChanged) voting.updateGames(next);
    return;
  }
  const previous = new Map(cards.map(g=>[g.id,g]));
  if (currentGame && !next.some(g=>g.id===currentGame.id && isRestrictedGame(g)===isRestrictedGame(currentGame))) closePlayer();
  cards = next.map((game,index)=>{
    const card = makeCard(game,index);
    const old = previous.get(game.id);
    if (old && isRestrictedGame(old)===isRestrictedGame(game) && old.defaultFile===game.defaultFile && old.file!==(old.defaultFile || old.versions[0].file) &&
        game.versions.some(v=>v.file===old.file)) card.file = old.file;
    return card;
  });
  restricted = cards.filter(isRestrictedGame);
  GAMES = cards.filter(g=>!isRestrictedGame(g));
  catalogJSON = json;
  if (state.cat===adult && !restricted.length) {
    state.cat='Все';
    selectedSubs.clear();
    setAdultInbox?.(rememberAdult);
  }
  applyDeviceDefault(state.cat===adult ? restricted : GAMES);
  favs = savedFavorites();
  $('again').hidden = true;
  $('again').onclick = null;
  $('again').textContent = '';
  lastPlayed(getGame(load('io_last','')));
  recentGames();
  voting.updateGames(next);
  syncPlays();
  renderAll();
}

function avgRating(g) { return voting.average(g); }
function getGame(id) { for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i]; }

/* ---------- плеер ---------- */
var currentFile = "", currentGame = null;
// Изолированный плеер передаёт только настройки и рекорды комплектных шахмат.
const chessKeys = new Set([
  'jojochess', 'jojochess-aim', 'jojochess_ac', 'jojochess-d2-diff',
  'jojochess-d2-easy', 'jojochess-d2-normal', 'jojochess-d2-hard', 'jojochess-d2-elite'
]);
window.addEventListener('message', event => {
  if (event.source !== $('player-frame').contentWindow || currentGame?.id !== 'chess' || isPreview) return;
  const port = event.ports[0];
  if (event.data !== 'jojochess-storage' || !port) return;
  const values = {};
  for (const key of chessKeys) values[key] = portalStorage.get(key);
  port.onmessage = ({data}) => {
    if (!chessKeys.has(data?.key) || typeof data.value !== 'string' || data.value.length > 1024) return;
    portalStorage.set(data.key, data.value);
  };
  port.postMessage(values);
});
function lastPlayed(g) {
  if (!g) return;
  $("again").hidden = false;
  formatted($('again'),'► '+SITE.again);
  $('again').append(': ',formatted(el('span'),g.title));
  $("again").onclick = function () { play(g); };
}
lastPlayed(getGame(load('io_last','')));
function recentGames() {
  const games = load('io_recent',[]).map(getGame).filter(Boolean);
  $('history').hidden = !games.length;
  $('recent').replaceChildren();
  for (const game of games) {
    const button = el('button','btn btn-s',game.title);
    button.onclick = () => play(game);
    $('recent').append(button);
  }
}
$('clear-recent').onclick = () => {
  save('io_recent',[]);
  save('io_last','');
  $('again').hidden = true;
  recentGames();
};
recentGames();
var tips = ["Разогнали мышку до 120 км/ч.", "Лишние пиксели удалены.", "Скачано 2 кг оперативной памяти.", "Дальше только с горки."];
var step = 0;
$("turbo").onclick = function () {
  $("support").textContent = tips[step++ % tips.length];
};
function gameLinkFor(g) {
  const link = g.versions.find(v=>v.file===g.file)?.link;
  return link && /^https?:\/\//i.test(link.url) && safeLink(link.url) ? link : null;
}
function openGameWindow(url) {
  const tab = window.open('about:blank', '_blank');
  if (!tab) return false;
  tab.opener = null;
  tab.location.replace(url);
  return true;
}
function play(g, {inline=false, count=false, allowedOnce=false}={}) {
  if (!g || g.file === "about:blank") return;
  $("popup-bg").style.display = "none";
  if (isRestrictedGame(g) && !rememberAdult && state.cat!==adult) return;
  if (g.detailsOnly) { location.href = g.details; return; }
  const link = gameLinkFor(g);
  const embedded = /^https:\/\/itch\.io\/embed-upload\/\d+\/?(?:[?#]|$)/i.test(link?.url);
  if (embedded && !allowedOnce && !portalStorage.allows('itch')) {
    const prompt = $('itch-prompt');
    prompt.returnValue = '';
    prompt.onclose = () => {
      if (prompt.returnValue==='allow') play(g,{inline,count,allowedOnce:true});
    };
    prompt.showModal();
    return;
  }
  if (count) syncPlays(g.id);
  if (!isRestrictedGame(g)) {
    save('io_last',g.id);
    save('io_recent',[g.id,...load('io_recent',[]).filter(id=>id!==g.id)].slice(0,8));
    recentGames();
    lastPlayed(g);
  }

  if (link && link.newWindow !== false && !inline && openGameWindow(link.url)) {
    renderAll();
    return;
  }
  currentFile = link?.url || g.file;
  currentGame = g;
  playerFavLabel();
  formatted($("player-title"),g.title);
  const frame = $('player-frame');
  frame.sandbox = 'allow-scripts allow-pointer-lock allow-modals'+(embedded ? ' allow-same-origin' : '');
  frame.src = currentFile;
  $("player-bg").style.display = "block";
  document.body.style.overflow = "hidden";
  try { history.replaceState(null, "", "#play=" + encodeURIComponent(g.id)); } catch (e) {}
  renderAll();
  $("player-close").focus();
}
function closePlayer() {
  if ($("player-bg").style.display !== "block") return;
  $("player-bg").style.display = "none";
  $("player-frame").src = "about:blank";
  currentFile = "";
  $("player-title").textContent = "";
  currentGame = null;
  document.body.style.overflow = "";
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
}
$("player-close").onclick = function (e) { e.preventDefault(); closePlayer(); };
$("player-bg").onclick = function (e) { if (e.target === this) closePlayer(); };
document.addEventListener("keydown", function (e) {
  if (document.querySelector("dialog[open]")) return;
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && SHOW.search &&
      !e.target.matches('input,textarea,select') && $('player-bg').style.display !== 'block') {
    e.preventDefault();
    $('search').focus();
    $('search').select();
  }
  if (e.key !== "Escape") return;
  if ($("popup-bg").style.display === "block") $("popup-bg").style.display = "none";
  else closePlayer();
});
$("player-new").onclick = function (e) {
  e.preventDefault();
  if (!currentGame) return;
  const page = gameLinkFor(currentGame)?.page;
  const url = page && safeLink(page) ? page : currentFile;
  if (openGameWindow(url) && currentFile!==currentGame.file) closePlayer();
};
function playerFavLabel() {
  $("player-fav").textContent = currentGame && favs.indexOf(currentGame.id) >= 0 ? "★ В избранном" : "☆ В избранное";
}
$("player-fav").onclick = function () {
  if (!currentGame) return;
  var k = favs.indexOf(currentGame.id);
  if (k >= 0) favs.splice(k, 1); else favs.push(currentGame.id);
  save("io_favs", favs);
  playerFavLabel();
  renderAll();
};
$("player-reload").onclick = function () { $("player-frame").src = currentFile; };
$("player-full").onclick = async function () {
  const frame = $("player-frame");
  try {
    if (frame.requestFullscreen) await frame.requestFullscreen();
    else if (frame.webkitRequestFullscreen) frame.webkitRequestFullscreen();
    else throw Error();
  } catch {
    alert('Полноэкранный режим недоступен. Нажмите «В новом окне».');
  }
};
function playRandom(e) {
  if (e) e.preventDefault();
  const pool = filtered().filter(game=>!isRestrictedGame(game) || state.cat===adult);
  if (pool.length) play(pool[rnd(pool.length)]);
  else alert('По выбранным фильтрам игр нет.');
}
$("btn-random2").onclick = playRandom;

/* ---------- карточка игры ---------- */
function card(g) {
  var div = el("div", "game");
  var thumb = el("div", "thumb");
  if (g.thumb) thumb.style.backgroundImage = 'url("' + new URL(g.thumb,document.baseURI).href + '")';
  else {
    var icons = {"Phantom_Fists_3D.html":"🥊", "jojo-chess.html":"♞", "night_guard.html":"🌙", "odyssey9.html":"🪐"};
    thumb.textContent = icons[g.id] || g.plainTitle.charAt(0).toUpperCase();
    thumb.classList.add("sprite", "color" + g._i % 4);
  }
  thumb.onclick = function () { play(g); };
  thumb.setAttribute("role", "button");
  thumb.tabIndex = 0;
  thumb.setAttribute("aria-label", "Играть: " + g.plainTitle);
  thumb.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(g); } };

  var info = el("div", "ginfo");
  var title = el("div", "title", g.title + " ");
  if (g.isNew) title.appendChild(el("span", "new-tag", "NEW!"));
  info.appendChild(title);
  const category = el('div','cat','['+g.cat+']  Запусков: ');
  const counter = el('span','',playCount(g.id));
  counter.dataset.plays = g.id;
  counter.title = 'Общие запуски по кнопке «Играть» · один раз в 30 секунд с одного IP для каждой игры';
  category.append(counter);
  info.append(category);
  const tags = el('div','device-tags');
  for (const key of gameDevices(g)) tags.appendChild(el('span','device-'+key,deviceNames[key]));
  info.appendChild(tags);
  if (g.desc) info.appendChild(el("div", "desc", g.desc));

  info.appendChild(voting.widget('game:'+g.id));
  var btns = el("div", "gbtns");
  var pb = el("a", "play");
  formatted(pb,SITE.play);
  pb.href = "#";
  pb.onclick = function (e) {
    e.preventDefault();
    play(g,{count:true});
  };
  var fb = el("a", "fav" + (favs.indexOf(g.id) >= 0 ? " on" : ""), favs.indexOf(g.id) >= 0 ? "★ в избранном" : "☆ в избранное");
  fb.href = "#";
  fb.onclick = function (e) {
    e.preventDefault();
    var k = favs.indexOf(g.id);
    if (k >= 0) favs.splice(k, 1); else favs.push(g.id);
    save("io_favs", favs);
    renderAll();
  };

  const select = el('select');
  select.setAttribute('aria-label','Версия игры');
  const primary = g.versions.find(v=>v.file===g.defaultFile) || g.versions[0];
  for (const version of g.versions) {
    const label = [version.name,plainText(version.caption)].filter(Boolean).join(' — ');
    const marker = g.versions.length>1 && version===primary ? ' (по умолчанию)' : '';
    select.add(new Option(label+marker,version.file));
  }
  select.value = g.file;
  const caption = g.versions.find(version=>version.file===g.file)?.caption;
  if (caption && plainText(caption)!==caption) info.appendChild(el('div','desc',caption));
  select.onchange = () => { g.file = select.value; renderAll(); };
  btns.appendChild(select);
  btns.appendChild(pb);
  btns.appendChild(fb);
  if (g.file === "about:blank") pb.textContent = "После публикации";
  if (BUTTONS.cardNewWindow !== false && g.file !== "about:blank") {
    const link = gameLinkFor(g);
    const opensWindow = link && link.newWindow !== false;
    var nb = el("a", "fav", opensWindow ? "На сайте" : "↗ в окне");
    nb.href = link?.page && safeLink(link.page) ? link.page : link?.url || g.file;
    if (opensWindow) {
      nb.onclick = e => { e.preventDefault(); play(g,{inline:true}); };
    } else {
      nb.target = "_blank"; nb.rel = "noopener";
    }
    btns.appendChild(nb);
  }
  info.appendChild(btns);

  div.appendChild(thumb);
  div.appendChild(info);
  return div;
}

/* ---------- список игр ---------- */
function catalogPool() {
  return rememberAdult ? cards : GAMES;
}
function hasGenre(game,name) {
  return game.genres.some(genre=>genre.name===name);
}
function categoryPool() {
  if (state.cat===adult) return restricted;
  const pool = catalogPool();
  if (selectedGenres.size) return pool.filter(g=>g.genres.some(item=>selectedGenres.has(item.name)));
  if (state.cat==='Избранное') return pool.filter(g=>favs.includes(g.id));
  return pool;
}
function filtered() {
  var q = state.q.trim().toLowerCase();
  var list = categoryPool().filter(function (g) {
    if (selectedSubs.size && !g.genres.some(item=>{
      if (selectedGenres.size && !selectedGenres.has(item.name)) return false;
      const subs = selectedSubs.get(item.name);
      return subs?.size && item.subgenres.some(name=>subs.has(name));
    })) return false;
    if (!matchesDevice(g)) return false;
    if (state.onlyNew && !g.isNew) return false;
    if (q && (g.plainTitle + " " + g.plainDesc + " " + g.cat).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  list.sort(function (a, b) {
    switch (state.sort) {
      case "devices": return gameDevices(b).length - gameDevices(a).length || a.plainTitle.localeCompare(b.plainTitle,'ru');
      case "old":  return a._i - b._i;
      case "az":   return a.plainTitle.localeCompare(b.plainTitle, "ru");
      case "pop":  return (plays[b.id] || 0) - (plays[a.id] || 0);
      case "rate": return avgRating(b) - avgRating(a);
      default:     return b._i - a._i;
    }
  });
  return list;
}

function renderList() {
  var list = filtered();
  var pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  if (state.page > pages) state.page = pages;
  var from = (state.page - 1) * PER_PAGE;
  var box = $("games");
  box.innerHTML = "";
  box.className = state.view === "grid" ? "grid" : "";
  $("btn-view").textContent = "Вид: " + (state.view === "grid" ? "сетка" : "список");
  $("btn-new").className = "btn" + (state.onlyNew ? " on" : "");
  $("found").textContent = "Найдено игр: " + list.length;
  if (!list.length) box.appendChild(el("p", "", "Ничего не найдено :-("));
  list.slice(from, from + PER_PAGE).forEach(function (g) { box.appendChild(card(g)); });

  var pager = $("pager");
  pager.innerHTML = "";
  if (pages > 1) {
    function pbtn(label, p, active) {
      var a = el("a", active ? "pg on" : "pg", label);
      a.href = "#games";
      a.onclick = function (e) { e.preventDefault(); state.page = p; renderList(); location.hash = "games"; };
      pager.appendChild(a);
    }
    pager.appendChild(el("span", "", "Страницы: "));
    if (state.page > 1) pbtn("<<", state.page - 1);
    var start = Math.max(1, state.page - 4), end = Math.min(pages, state.page + 4);
    if (start > 1) { pbtn("1", 1); if (start > 2) pager.appendChild(el("span", "", " ... ")); }
    for (var p = start; p <= end; p++) pbtn(String(p), p, p === state.page);
    if (end < pages) { if (end < pages - 1) pager.appendChild(el("span", "", " ... ")); pbtn(String(pages), pages); }
    if (state.page < pages) pbtn(">>", state.page + 1);
  }
}

/* ---------- вкладки категорий ---------- */
function renderSubgenres() {
  const box = $('subgenres');
  box.replaceChildren();
  const groups = new Map();
  for (const game of categoryPool().filter(matchesDevice)) {
    for (const {name,subgenres} of game.genres) {
      if (!subgenres.length || (selectedGenres.size && !selectedGenres.has(name))) continue;
      if (!groups.has(name)) groups.set(name,new Map());
      const counts = groups.get(name);
      for (const sub of new Set(subgenres)) counts.set(sub,(counts.get(sub) || 0)+1);
    }
  }
  for (const [parent,selected] of selectedSubs) {
    for (const sub of selected) if (!groups.get(parent)?.has(sub)) selected.delete(sub);
    if (!selected.size) selectedSubs.delete(parent);
  }
  box.hidden = !groups.size;
  if (!groups.size) {
    subQuery = '';
    return;
  }
  const header = el('div','win sub-heading');
  const toggle = el('button','sub-toggle');
  const clear = el('button','sub-clear','Сбросить');
  clear.setAttribute('aria-label','Сбросить поджанры');
  const grid = el('div','sub-grid');
  grid.id = 'sub-options';
  toggle.setAttribute('aria-controls',grid.id);
  header.append(toggle,clear);
  box.append(header,grid);
  function updateHeader() {
    const chosen = [...selectedSubs.values()].flatMap(set=>[...set]);
    clear.hidden = !chosen.length;
    grid.hidden = subsCollapsed;
    toggle.setAttribute('aria-expanded',String(!subsCollapsed));
    toggle.textContent = 'Поджанры'+(chosen.length ? ' ('+chosen.length+')' : '');
    if (subsCollapsed && chosen.length) toggle.textContent += ' — '+chosen.join(', ');
  }
  toggle.onclick = () => {
    subsCollapsed = !subsCollapsed;
    updateHeader();
  };
  updateHeader();
  clear.onclick = () => {
    selectedSubs.clear();
    subQuery = '';
    state.page = 1;
    renderSubgenres();
    renderList();
    box.querySelector('.sub-toggle').focus({preventScroll:true});
  };
  for (const [parent,names] of [...groups].sort(([a],[b])=>a.localeCompare(b,'ru'))) {
    const row = el('div','sub-row');
    row.setAttribute('role','group');
    row.setAttribute('aria-label',parent);
    if (selectedGenres.size!==1) row.append(el('b','',parent));
    const selected = selectedSubs.get(parent) || new Set();
    for (const [name,count] of [...names].sort(([a],[b])=>a.localeCompare(b,'ru'))) {
      const label = el('label');
      const check = el('input');
      check.type = 'checkbox';
      check.checked = selected.has(name);
      check.onchange = () => {
        if (check.checked) selected.add(name);
        else selected.delete(name);
        if (selected.size) selectedSubs.set(parent,selected);
        else selectedSubs.delete(parent);
        state.page = 1;
        updateHeader();
        renderList();
      };
      label.append(check, el('span','',name), el('small','','('+count+')'));
      row.append(label);
    }
    grid.append(row);
  }
  if (grid.querySelectorAll('label').length >= 8) {
    const search = el('input','sub-search');
    search.type = 'search';
    search.value = subQuery;
    search.placeholder = 'Найти поджанр…';
    search.setAttribute('aria-label','Найти поджанр');
    const empty = el('div','sub-empty','Поджанры не найдены');
    empty.hidden = true;
    grid.prepend(search,empty);
    search.oninput = () => {
      subQuery = search.value;
      const query = search.value.trim().toLowerCase();
      for (const row of grid.querySelectorAll('.sub-row')) {
        const match = row.getAttribute('aria-label').toLowerCase().includes(query);
        for (const label of row.querySelectorAll('label')) {
          label.hidden = !match && !label.querySelector('span').textContent.toLowerCase().includes(query);
        }
        row.hidden = !row.querySelector('label:not([hidden])');
      }
      empty.hidden = !!grid.querySelector('.sub-row:not([hidden])');
    };
    if (subQuery) search.oninput();
  } else {
    subQuery = '';
  }
}
function renderCats() {
  var tabs = $("tabs"), side = $("catlist");
  tabs.innerHTML = ""; side.innerHTML = "";
  const total = GAMES.length + (rememberAdult ? restricted.length : 0);
  $('total-games').textContent = total;
  $('adult-toggle').hidden = !restricted.length;
  $('adult-toggle').textContent = rememberAdult ? '🔒 Скрыть 18+' : state.cat===adult ? '🔒 Выйти из 18+' : '🔒 18+';
  const visible = catalogPool().filter(matchesDevice);
  var names = ["Все",...new Set(visible.flatMap(g=>g.genres.map(item=>item.name))),"Избранное"];
  for (const name of selectedGenres) if (!names.includes(name)) selectedGenres.delete(name);
  if (rememberAdult && restricted.length) names.splice(-1,0,adult);
  names.forEach(function (name) {
    var count = name === adult ? restricted.filter(matchesDevice).length :
      name === "Все" ? visible.length :
      name === "Избранное" ? visible.filter(g=>favs.includes(g.id)).length :
      visible.filter(g=>hasGenre(g,name)).length;
    const label = (name===adult ? '18+' : name) + " (" + count + ")";
    const active = selectedGenres.size ? selectedGenres.has(name) : state.cat===name;
    const t = el('button','tab'+(active?' on':''),label);
    t.setAttribute('aria-pressed',String(active));
    t.type = 'button';
    t.onclick = () => {
      const index = [...tabs.children].indexOf(t);
      setCat(name);
      tabs.children[index]?.focus({preventScroll:true});
    };
    tabs.appendChild(t);
    var li = el("li");
    var a = el("a", "", "» " + label);
    a.href = "#games";
    a.classList.toggle('selected-genre',active);
    a.onclick = function (e) { e.preventDefault(); setCat(name); location.hash = "games"; };
    li.appendChild(a);
    side.appendChild(li);
  });
  renderSubgenres();
}
const dialog = $('adult-dialog'), answer = $('adult-answer');
function challenge(id) {
  const a = rnd(11), b = rnd(11), plus = rnd(2);
  const x = plus ? rnd(11-b) : Math.max(a,b);
  const y = plus ? b : Math.min(a,b);
  $('adult-task').textContent = x + (plus ? ' + ' : ' − ') + y + ' =';
  answer.value = '';
  if (!dialog.open) {
    $('adult-confirm').checked = $('adult-remember').checked = false;
    $('adult-error').textContent = '';
    dialog.showModal();
  }
  answer.focus();
  $('adult-form').onsubmit = event=>{
    event.preventDefault();
    if (answer.valueAsNumber !== (plus ? x+y : x-y)) {
      $('adult-error').textContent = 'Неверно. Попробуйте ещё раз.';
      return challenge(id);
    }
    if ($('adult-remember').checked) {
      save('io_adult',true);
      rememberAdult = !isPreview && load('io_adult',false);
      if (!rememberAdult) {
        $('adult-remember').checked = false;
        $('adult-error').textContent = 'Браузер не сохранил настройку. Вы можете войти без запоминания.';
        return;
      }
    }
    dialog.close();
    state.q = $('search').value = '';
    state.onlyNew = false;
    setCat(restricted.length ? adult : 'Все');
    const game = restricted.find(g=>g.id===id);
    if (game) play(game);
  };
}
$('adult-cancel').onclick = ()=>dialog.close();
function hideAdult() {
  rememberAdult = false;
  if (currentGame && isRestrictedGame(currentGame)) closePlayer();
  goHome();
}
$('adult-toggle').onclick = ()=>{
  if (rememberAdult || state.cat===adult) {
    save('io_adult',false);
    hideAdult();
  } else challenge();
};
function setCat(name) {
  subQuery = '';
  if (name===adult || name==='Все' || name==='Избранное') {
    state.cat = name;
    selectedGenres.clear();
    selectedSubs.clear();
  } else {
    if (state.cat!=='Все') selectedSubs.clear();
    if (!selectedGenres.size) {
      for (const parent of selectedSubs.keys()) {
        if (parent!==name) selectedGenres.add(parent);
      }
    }
    state.cat = 'Все';
    if (selectedGenres.has(name)) {
      selectedGenres.delete(name);
      selectedSubs.delete(name);
    } else selectedGenres.add(name);
  }
  setAdultInbox?.(rememberAdult || name===adult);
  applyDeviceDefault(name===adult ? restricted : GAMES);
  state.page = 1;
  renderAll();
}

/* ---------- игра дня ---------- */
let lastDay;
function dayNumber(d) {
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
// Перемешиваем каталог по циклам. На границе циклов исключаем повтор.
function pickDaily(day, pool) {
  const manual = pool.find(game=>game.id===content.daily);
  if (manual || pool.length<2) return manual || pool[0];
  const n = pool.length;
  if (n===2) return pool[day%2];
  const cycle = Math.floor(day/n);
  function shuffle(round) {
    const list = pool.slice();
    let seed = Math.imul(round,2654435761) >>> 0;
    for (let i=n-1;i>0;i--) {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      const j = Math.floor(seed/4294967296*(i+1));
      [list[i],list[j]] = [list[j],list[i]];
    }
    return list;
  }
  const list = shuffle(cycle);
  if (list[0]===shuffle(cycle-1).at(-1)) [list[0],list[1]] = [list[1],list[0]];
  return list[day%n];
}
function renderGotd() {
  var box = $("gotd");
  box.innerHTML = "";
  lastDay = dayNumber(new Date());
  const daily = pickDaily(lastDay, GAMES.filter(matchesDevice));
  if (box.parentElement) box.parentElement.hidden = !daily;
  if (daily) box.appendChild(card(daily));
}

/* ---------- топ-10 и избранное ---------- */
function renderTop() {
  var ol = $("top10");
  ol.innerHTML = "";
  GAMES.filter(matchesDevice).sort(function (a, b) { return (plays[b.id] || 0) - (plays[a.id] || 0) || a._i - b._i; })
    .slice(0, SETTINGS.top10Count).forEach(function (g) {
      var li = el("li");
      var a = el("a", "", g.title);
      a.href = "#";
      a.onclick = function (e) { e.preventDefault(); play(g); };
      li.appendChild(a);
      li.appendChild(el("small", "", " (" + playCount(g.id) + ")"));
      ol.appendChild(li);
    });
}
function renderFavs() {
  var box = $("favlist");
  box.innerHTML = "";
  const visible = catalogPool();
  var items = favs.map(id=>visible.find(game=>game.id===id)).filter(Boolean);
  if (!items.length) { box.innerHTML = "<i>Пусто. Нажми звёздочку у игры.</i>"; return; }
  items.slice(0, SETTINGS.favMax).forEach(function (g) {
    var d = el("div");
    var a = el("a", "", "★ " + g.title);
    a.href = "#";
    a.onclick = function (e) { e.preventDefault(); play(g); };
    d.appendChild(a);
    box.appendChild(d);
  });
}

function renderAll() { renderCats(); renderList(); renderGotd(); renderTop(); renderFavs(); }

/* ---------- поиск / сортировка ---------- */
$("search").oninput = function () { state.q = this.value; state.page = 1; renderList(); };
$("sort").onchange = function () { state.sort = this.value; savePref("sort", state.sort); state.page = 1; renderList(); };
function goHome() {
  subsCollapsed = false;
  state.onlyNew = false;
  state.q = $("search").value = "";
  setCat("Все");
}
function renderMenu(items) {
$("menu").replaceChildren();
items.forEach(function (m, i) {
  if (i) $("menu").appendChild(document.createTextNode(" | "));
  var a = el("a", "", m.text);
  a.href = m.href || "#";
  if (m.action === "random") a.onclick = playRandom;
  else if (m.href === '#news') a.onclick = () => { news.open = true; };
  else if (m.href === '#top10') a.onclick = () => document.querySelector('.folded #top10')?.closest('.box').querySelector('.fold').click();
  else if (m.go) a.onclick = goHome;
  $("menu").appendChild(a);
});
}
function refreshMenu() {
  renderMenu((design.menu || MENU).filter(item => {
    if (item.href === '#news') return newsAvailable;
    if (item.href === '#top10') return SHOW.top10 && content.headings.top10;
    return safeLink(item.href);
  }));
}
refreshMenu();
$("btn-new").onclick = function () { state.onlyNew = !state.onlyNew; state.page = 1; renderList(); };
$("btn-view").onclick = function () { state.view = state.view === "grid" ? "list" : "grid"; savePref("view", state.view); renderList(); };
$("btn-reset").onclick = function () {
  automaticDevice = true;
  save('io_device','auto');
  state.sort = SETTINGS.defaultSort; state.onlyNew = false;
  state.view = SETTINGS.defaultView;
  savePref("view",state.view);
  savePref("sort", state.sort);
  $("sort").value = state.sort;
  goHome();
};
$("btn-clear-favs").onclick = function () {
  if (confirm("Очистить избранное?")) { favs = []; save("io_favs", favs); renderAll(); }
};
syncPlays();
document.addEventListener('visibilitychange',()=>{ if (!document.hidden) syncPlays(); });
setInterval(()=>{ if (!document.hidden) syncPlays(); },60000);

/* ---------- реклама ---------- */
var FAKE_TEXTS = FAKE_ADS;
var FAKE_COLORS = [["#ff0000", "#ffcc00"], ["#0066ff", "#00ccff"], ["#009900", "#99ff00"], ["#cc00cc", "#ff66ff"], ["#ff6600", "#ffcc00"]];
function fakeAd() {
  var t = FAKE_TEXTS[rnd(FAKE_TEXTS.length)], c = FAKE_COLORS[rnd(FAKE_COLORS.length)];
  var d = el("div", "fake-ad");
  d.style.background = "linear-gradient(" + c[0] + "," + c[1] + ")";
  d.appendChild(el("div", "t1", t[0]));
  d.appendChild(el("div", "t2", t[1]));
  d.onclick = function (event) { event.preventDefault(); playRandom(); };
  return d;
}
document.querySelectorAll(".ad[data-slot]").forEach(function (box) {
  var slot = box.getAttribute("data-slot");
  if (SHOW.ads === false || !content.ads[slot]?.enabled) { box.remove(); return; }
  const group = content.ads[slot];
  const variants = group.variants || [group];
  let index = group.fixed || 0;
  if (group.rotate && variants.length>1) {
    const key = 'io-ad-'+slot;
    const previous = portalStorage.get(key,true);
    const choices = variants.filter(item=>(item.img || item.html || '')!==previous);
    const pool = choices.length ? choices : variants;
    const selected = isPreview ? variants[index] || variants[0] : pool[rnd(pool.length)];
    index = variants.indexOf(selected);
    portalStorage.set(key,selected.img || selected.html || '',true);
  }
  const ad = variants[index] || variants[0] || {};
  if (ad.html) {
    const frame = el('iframe');
    frame.title = 'Рекламный виджет';
    frame.sandbox = 'allow-scripts allow-popups';
    frame.referrerPolicy = 'no-referrer';
    frame.srcdoc = '<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>'+ad.html;
    box.replaceChildren(frame);
    return;
  }
  box.innerHTML = "";
  if (!ad.img) { if (SETTINGS.fakeAds === false) box.remove(); else box.appendChild(fakeAd()); return; }

  var a = el("a");
  if (/^https?:\/\//i.test(ad.url)) {
    a.href = ad.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  const video = ad.video || /\.mp4$/i.test(ad.img);
  const img = video ? el('video') : new Image();
  if (video) {
    img.muted = img.loop = img.autoplay = img.playsInline = true;
    img.setAttribute('aria-label','Реклама');
  }
  img.alt = "Реклама";
  img.onerror = function () {
    if (SETTINGS.fakeAds) box.replaceChildren(fakeAd());
    else {
      box.remove();
      if (slot === "popup") $("popup-bg").style.display = "none";
    }
  };
  img.src = ad.img;
  a.appendChild(img);
  box.appendChild(a);
});

/* ---------- счётчик, часы, онлайн ---------- */
var DAYS = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];
function tick() {
  var d = new Date();
  if (dayNumber(d)!==lastDay) renderGotd();
  $("clock").textContent = pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
  $("date").textContent = pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + "." + d.getFullYear() + ", " + DAYS[d.getDay()];
}
tick(); setInterval(tick, 1000);
/* ---------- анекдот, гороскоп, погода ---------- */
function joke() { formatted($("joke"),JOKES[rnd(JOKES.length)]); }
$("btn-joke").onclick = joke; joke();
function horo() { formatted($("horo"),HOROSCOPES[rnd(HOROSCOPES.length)]); }
$("zodiac").onchange = horo; $("btn-horo").onclick = horo; horo();
$('poll').append(voting.widget('poll'));
if (!isPreview) voting.sync();

/* ---------- кнопки закладок ---------- */
$("btn-share").onclick = function (e) {
  e.preventDefault();
  var u = location.href.split("#")[0];
  if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { alert("Ссылка скопирована: " + u); }, function () { prompt("Скопируй ссылку:", u); });
  else prompt("Скопируй ссылку:", u);
};
window.addEventListener("scroll", function () { $("btn-top").style.display = window.pageYOffset > 300 ? "block" : "none"; });
$("btn-top").onclick = function () { window.scrollTo(0, 0); };
$("btn-bookmark").onclick = function (e) { e.preventDefault(); alert("Нажмите Ctrl+D чтобы добавить IgriOnlain в закладки!"); };
$("btn-start").onclick = function (e) { e.preventDefault(); alert("Ваш браузер запретил это действие. Сделайте стартовой вручную :-)"); };

/* ---------- полоска загрузки ---------- */
(function () {
  var f = $("loadfill"), w = 0;
  var t = setInterval(function () {
    w += rnd(15) + 5;
    if (w >= 100) { w = 100; clearInterval(t); setTimeout(function () { $("loadbar").style.display = "none"; }, 300); }
    f.style.width = w + "%";
  }, 80);
})();

setupSeasons(SETTINGS,SHOW,reduceMotion);

/* ---------- звёздочки за мышкой ---------- */
(function () {
  var chk = $("chk-trail"), last = 0;
  if (!chk.isConnected || SHOW.trail === false) return;
  chk.checked = prefs.trail !== undefined ? prefs.trail : (SETTINGS.trailDefaultOn && !reduceMotion);
  chk.addEventListener("change", function () { savePref("trail", chk.checked); });
  const layer = el("div","trail-layer");
  layer.setAttribute("aria-hidden","true");
  document.body.append(layer);
  document.addEventListener("mousemove", function (e) {
    if (!chk.checked || prefs.quiet) return;
    var now = Date.now();
    if (now - last < SETTINGS.trailEveryMs) return;
    last = now;
    var s = el("span", "trail", SETTINGS.trailChars[rnd(SETTINGS.trailChars.length)]);
    s.style.left = e.clientX + "px";
    s.style.top = e.clientY + "px";
    s.style.color = SETTINGS.trailColors[rnd(SETTINGS.trailColors.length)];
    layer.appendChild(s);
    setTimeout(function () { s.remove(); }, 700);
  });
})();

/* ---------- попап ---------- */
const popupSeen = portalStorage.get("io_popup",true) === "1";
if (!isPreview && SETTINGS.popupDelaySec && !popupSeen && $("popup-bg").querySelector(".ad")) {
  setTimeout(function () {
    if (!$('cookie-banner').hidden || document.querySelector("dialog[open]") || prefs.quiet || !$("celebration").hidden || !$("popup-bg").querySelector(".ad") || $("player-bg").style.display === "block") return;
    $("popup-bg").style.display = "block";
    portalStorage.set("io_popup","1",true);
  }, SETTINGS.popupDelaySec * 1000);
}
$("popup-close").onclick = function (e) { e.preventDefault(); $("popup-bg").style.display = "none"; };
$("popup-bg").onclick = function (e) { if (e.target === this) this.style.display = "none"; };

renderAll();

if (isPreview) {
  window.addEventListener('message',event=>{
    if (event.origin!==location.origin || event.source!==parent || event.data?.type!=='io-show-ad') return;
    const slot = event.data.slot;
    const box = [...document.querySelectorAll('.ad[data-slot]')].find(node=>node.dataset.slot===slot);
    $('popup-bg').style.display = box && slot==='popup' ? 'block' : 'none';
    box?.scrollIntoView({block:'center'});
  });
  parent.postMessage('io-rendered',location.origin);
}
/* ссылка на конкретную игру: index.html#play=game1.html */
(function () {
  var m = /^#play=(.+)$/.exec(location.hash);
  if (!m) return;
  let id;
  try { id = decodeURIComponent(m[1]); } catch { return; }
  var g = getGame(id);
  if (g) play(g);
  else if (restricted.some(game=>game.id===id)) {
    history.replaceState(null,'',location.pathname + location.search);
    if (rememberAdult) {
      setCat(adult);
      play(restricted.find(game=>game.id===id));
    } else challenge(id);
  }
})();
}
start().catch(error => { console.error(error); document.getElementById("games").textContent = "Ошибка загрузки каталога. Обновите страницу."; });
