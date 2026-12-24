'use strict';
const field = id => document.getElementById(id);
const notice = text => { field('notice').textContent = text; };
const endpoint = 'https://api.github.com/repos/jo13337/igri-onlain';
let token, head, games;

async function api(path, data, method = 'POST') {
  const response = await fetch(endpoint + path, {
    method: data ? method : 'GET',
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store', redirect: 'error'
  });
  if (!response.ok) {
    if ([409,422].includes(response.status)) throw Error('Конфликт изменений или ошибка данных. Правки остались в форме. Скопируйте их перед обновлением страницы.');
    throw Error('GitHub вернул ошибку ' + response.status + '. Проверьте токен и права на репозиторий.');
  }
  return response.json();
}
function options(id, list, label, extra) {
  const select = field(id);
  select.replaceChildren(...list.map((item,i) => new Option(label==='title' ? plainText(item[label]) : item[label],i)),new Option(extra,'new'));
}
function current() { return games[field('game').value]; }
let selectedGame, selectedVersion;
function defaultIndex(game) {
  return game ? String(Math.max(0,game.versions.findIndex(v=>v.file===game.defaultFile))) : 'new';
}
function refreshPrimary(choice=field('primary').value) {
  const game = current();
  const picker = field('primary');
  const list = (game?.versions || []).map((v,i)=>new Option(v.name,i));
  if (selectedVersion==='new') list.push(new Option('Новая версия','new'));
  const edited = list.find(option=>option.value===selectedVersion);
  const swap = list.find(option=>option!==edited && option.text===field('name').value.trim());
  if (swap && game?.versions[selectedVersion]) swap.text = game.versions[selectedVersion].name;
  if (edited) edited.text = field('name').value.trim() || 'Новая версия';
  picker.replaceChildren(...list);
  picker.value = list.some(o=>o.value===choice) ? choice : defaultIndex(game);
  picker.disabled = list.length===1;
}
field('name').addEventListener('input',()=>refreshPrimary());
function applyDefault(game,edited) {
  const choice = field('primary').value;
  const primary = choice==='new' ? edited : game.versions[choice];
  game.defaultFile = primary.file;
  return choice!==defaultIndex(current()) ? primary : edited;
}
function loadVersion() {
  const game = current();
  selectedVersion = field('version').value;
  const version = game?.versions[selectedVersion];
  field('rename-hint').hidden = !version;
  field('delete-game').hidden = !game;
  field('delete-version').hidden = !version || game.versions.length<2;
  field('only-version').hidden = !version || game.versions.length!==1;
  field('name').defaultValue = field('name').value = version?.name || '';
  field('caption').defaultValue = field('caption').value = version?.caption || '';
  field('caption').refreshFormat?.();
  field('version-path').textContent = version?.file || 'Новая версия получит отдельную папку в games/.';
  clearFiles();
  field('by-link').defaultChecked = field('by-link').checked = !!version?.link;
  field('link-window').defaultChecked = field('link-window').checked = version?.link?.newWindow !== false;
  for (const key of ['site','url']) {
    const input = field('link-'+key);
    input.defaultValue = input.value = version?.link?.[key] || '';
  }
  showGameSource();
  refreshPrimary();
}
const deviceInputs = Object.entries(deviceNames).map(([key,name]) => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = 'device-'+key;
  input.value = key;
  label.append(input,' '+name);
  field('game-devices').append(label);
  return input;
});
const deviceIds = deviceInputs.map(input=>input.id);
function selectedDevices() {
  return deviceInputs.filter(input=>input.checked).map(input=>input.value);
}
function genreLibrary() {
  const library = new Map();
  for (const {name,subgenres} of games.flatMap(gameGenres)) {
    if (!library.has(name)) library.set(name,new Set());
    for (const sub of subgenres) library.get(name).add(sub);
  }
  return library;
}
function genreRows() {
  return [...field('genre-rows').children].map(row=>row.read());
}
function syncGenres(initial=false) {
  const data = field('genre-data');
  data.value = JSON.stringify(genreRows());
  if (initial) data.defaultValue = data.value;
  else data.dispatchEvent(new Event('input',{bubbles:true}));
}
function addGenreRow(item={name:'',subgenres:[]}) {
  const library = genreLibrary();
  const row = document.createElement('div');
  row.className = 'genre-row';
  row.innerHTML = '<div class="ad-line"><label>Жанр<select></select></label>'+
    '<button type="button">Переименовать</button><button type="button">Убрать</button></div>'+
    '<label hidden>Новый жанр<input maxlength="36" placeholder="Например, Приключения"></label>'+
    '<label>Поджанры через запятую<input placeholder="Например, Выживание, Песочница"></label><div class="genre-suggestions"></div>';
  const picker = row.querySelector('select');
  const [rename,remove] = row.querySelectorAll('button');
  const [custom,subs] = row.querySelectorAll('input');
  picker.add(new Option('Выберите жанр',''));
  for (const name of [...library.keys()].sort((a,b)=>a.localeCompare(b,'ru'))) picker.add(new Option(name,name));
  picker.add(new Option('＋ Новый жанр','__new__'));
  const fresh = item.custom || (item.name && !library.has(item.name));
  picker.value = fresh ? '__new__' : item.name;
  custom.value = fresh ? item.name : '';
  subs.value = item.raw ?? item.subgenres.join(', ');
  const parts = () => subs.value.split(',').map(s=>s.trim()).filter(Boolean);
  row.read = () => ({name:custom.parentElement.hidden ? picker.value : custom.value,
    subgenres:parts(),raw:subs.value,custom:picker.value==='__new__'});
  function update() {
    custom.parentElement.hidden = picker.value!=='__new__';
    rename.disabled = !library.has(picker.value);
    const suggestions = row.lastElementChild;
    suggestions.replaceChildren();
    for (const sub of library.get(picker.value) || []) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = sub;
      button.setAttribute('aria-pressed',String(parts().includes(sub)));
      button.onclick = () => {
        const list = parts();
        subs.value = (list.includes(sub) ? list.filter(s=>s!==sub) : [...list,sub]).join(', ');
        update();
        syncGenres();
      };
      suggestions.append(button);
    }
  }
  picker.onchange = () => { update(); syncGenres(); if (!custom.parentElement.hidden) custom.focus(); };
  rename.onclick = event=>renameGenre(event,picker.value);
  remove.onclick = () => {
    row.remove();
    if (!field('genre-rows').children.length) addGenreRow();
    syncGenres();
  };
  custom.oninput = () => syncGenres();
  subs.oninput = () => { update(); syncGenres(); };
  field('genre-rows').append(row);
  update();
  return picker;
}
function renderGenreRows(rows,initial=false) {
  field('genre-rows').replaceChildren();
  if (!rows.length) addGenreRow();
  else rows.forEach(addGenreRow);
  syncGenres(initial);
}
field('add-genre').onclick = () => { addGenreRow().focus(); syncGenres(); };
function genreName(value) {
  const name = value.trim().replace(/\s+/g,' ');
  if (!name || name.length>36 || /^(Все|Избранное|__new__)$|nsfw|18\s*\+/i.test(name)) {
    gamePage('card');
    throw Error('Укажите жанр до 36 символов. Для ограничения по возрасту используйте галочку 18+.');
  }
  return name;
}
function storeGenres(game,genres,adult) {
  game.genres = genres;
  game.adult = adult;
  // Старые клиенты определяют возрастной раздел по полю genre.
  game.genre = adult ? '18+' : genres[0]?.name || '';
}
function applyGenres(game,validate) {
  const library = genreLibrary();
  const genres = [];
  for (const row of genreRows()) {
    if (!row.name.trim() && !row.subgenres.length && !row.custom) continue;
    const text = validate ? genreName(row.name) : row.name.trim();
    const name = [...library.keys()].find(key=>key.toLowerCase()===text.toLowerCase()) || text;
    let item = genres.find(g=>g.name.toLowerCase()===name.toLowerCase());
    if (!item) genres.push(item={name,subgenres:[]});
    for (const sub of row.subgenres) {
      const key = sub.toLowerCase();
      const known = [...(library.get(name)||[])].find(s=>s.toLowerCase()===key);
      if (!item.subgenres.some(s=>s.toLowerCase()===key)) item.subgenres.push(known || sub);
    }
  }
  const adult = field('game-adult').checked;
  if (validate && !adult && !genres.length) { gamePage('card'); throw Error('Выберите или добавьте жанр.'); }
  storeGenres(game,genres,adult);
}
async function renameGenre(event,old) {
  const value = prompt('Новое название жанра «'+old+'» для всех игр',old);
  if (!value || value.trim()===old) return;
  await submitChanges(event,async()=>{
    const name = genreName(value);
    if ([...genreLibrary().keys()].some(key=>key!==old && key.toLowerCase()===name.toLowerCase())) throw Error('Такой жанр уже существует.');
    const next = structuredClone(games);
    const affected = next.filter(game=>gameGenres(game).some(g=>g.name===old));
    if (!confirm('Переименовать «'+old+'» в «'+name+'» для игр: '+affected.length+'?')) throw Error('Переименование отменено.');
    const rename = list => list.map(g=>g.name===old ? {...g,name} : g);
    for (const game of affected) storeGenres(game,rename(gameGenres(game)),isRestrictedGame(game));
    await commitChanges([{path:'catalog.json',mode:'100644',type:'blob',content:JSON.stringify(next,null,2)+'\n'}],'Переименовать жанр '+old);
    games = next;
    const data = field('genre-data');
    data.defaultValue = JSON.stringify(rename(JSON.parse(data.defaultValue)));
    renderGenreRows(rename(genreRows()));
  });
}
function loadGame() {
  selectedGame = field('game').value;
  field('restore-game').hidden = selectedGame==='new';
  gameNotice(current());
  const devices = gameDevices(current());
  for (const input of deviceInputs) input.defaultChecked = input.checked = devices.includes(input.value);
  const game = current();
  for (const key of ['title','description']) {
    field(key).defaultValue = field(key).value = game?.[key] || '';
  }
  field('game-adult').defaultChecked = field('game-adult').checked = !!game && isRestrictedGame(game);
  renderGenreRows(gameGenres(game),true);
  for (const id of ['title','description','gameMessage']) field(id).refreshFormat?.();

  field('cover').value = '';
  showCover();
  field('isNew').defaultChecked = field('isNew').checked = game?.isNew ?? false;
  options('version',game?.versions || [],'name','＋ Добавить версию');
  field('version').value = defaultIndex(game);
  loadVersion();
  refreshPrimary(defaultIndex(game));
}
function hasEdits(ids) {
  return ids.some(id => {
    const input = field(id);
    if (id==='primary') return input.value!==defaultIndex(games[selectedGame]);
    if (input.type === 'file') return input.files.length > 0;
    if (input.type === 'checkbox') return input.checked !== input.defaultChecked;
    return input.value !== input.defaultValue;
  });
}
function changeSelection(event) {
  const select = event.target;
  const switchingGame = select.id === 'game';
  const inputs = ['name','caption','html','folder','by-link','link-site','link-url','link-window'];
  if (switchingGame || field('primary').value==='new') inputs.push('primary');
  if (switchingGame) inputs.push('title','description','genre-data','game-adult',...deviceIds,'cover','isNew','gameMessage','notifyGame','removeAlert');
  if (selectedGame!=='new' && hasEdits(inputs) && !confirm('Отменить несохранённые изменения и переключиться?')) {
    select.value = switchingGame ? selectedGame : selectedVersion;
    return;
  }
  if (switchingGame) {
    loadGame();
    gamePage('card');
    if (!current()) restoreGameDraft();
  }
  else loadVersion();
}
field('game').onchange = changeSelection;
field('version').onchange = changeSelection;
field('logout').onclick = () => location.reload();

async function verifyAccess(value) {
  if (!value.startsWith('github_pat_')) throw Error('Укажите fine-grained токен GitHub.');
  const response = await fetch(endpoint, {
    headers:{Authorization:'Bearer '+value}, cache:'no-store', redirect:'error'
  });
  if (!response.ok) throw Error('GitHub отклонил запрос ('+response.status+'). Проверьте токен.');
  if (!(await response.json()).permissions?.admin) throw Error('Требуются права администратора репозитория.');
}
field('login').onsubmit = async event => {
  event.preventDefault();
  const button = field('login').querySelector('button[type=submit]');
  if (button.disabled) return;
  button.disabled = true;
  field('access').textContent = 'Проверяем права на GitHub…';
  token = field('token').value.trim();
  try {
    const user = field('user').value.trim().toLowerCase();
    if (user && !['jo13337','jo1337'].includes(user)) throw Error('Проверьте логин владельца репозитория или оставьте поле пустым.');
    await verifyAccess(token);
    head = (await api('/git/ref/heads/main')).object.sha;
    games = await readJSON('catalog.json');
    await setupContent();
    field('controls').hidden = field('preview-tools').hidden = false;
    options('game',games,'title','＋ Добавить игру');
    loadGame();
    field('token').value = '';
    field('login').hidden = true;
    field('showGames').click();
    notice('');
    await restoreGameDraft();
    field('tasks').hidden = false;
    loadTasks();
  } catch (error) {
    token = '';
    field('access').textContent = error.message;
  } finally { button.disabled = false; }
};
const uploadedBlobs = new WeakMap();
async function upload(file, path, resource=false) {
  if (!resource && (!file.size || file.size > 20*1024*1024)) throw Error('Выберите непустой файл до 20 МБ.');
  const entry = {path,mode:'100644',type:'blob'};
  if (uploadedBlobs.has(file)) return {...entry,sha:uploadedBlobs.get(file)};
  const content = await new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(Error('Ошибка чтения файла.'));
    reader.readAsDataURL(file);
  });
  const blob = await api('/git/blobs',{content,encoding:'base64'});
  uploadedBlobs.set(file,blob.sha);
  return {...entry,sha:blob.sha};
}

function showGameSource() {
  const linked = field('by-link').checked;
  field('link-source').hidden = !linked;
  field('file-source').hidden = linked;
  field('link-url').required = linked;
}
field('by-link').onchange = showGameSource;

async function gameLink() {
  let url = field('link-url').value.trim();
  if (/^<iframe\b/i.test(url)) {
    const template = document.createElement('template');
    template.innerHTML = url;
    url = template.content.firstElementChild?.getAttribute('src')?.trim() || '';
  }
  if (url.startsWith('//')) url = 'https:' + url;
  if (!/^https?:\/\//i.test(url) || !safeLink(url)) {
    gamePage('files');
    field('link-url').focus();
    throw Error('Введите ссылку http:// или https:// либо iframe с таким адресом.');
  }
  const parsed = new URL(url);
  const build = /^\/html\/(\d+)\//.exec(parsed.pathname);
  if (build && ['html-classic.itch.zone','html.itch.zone'].includes(parsed.hostname)) {
    parsed.href = 'https://itch.io/embed-upload/'+build[1];
  }
  const newWindow = field('link-window').checked;
  const link = {site:field('link-site').value.trim(),url:parsed.href,newWindow};
  if (!newWindow && /^[a-z0-9-]+\.itch\.io$/i.test(parsed.hostname)) {
    const page = 'https://'+parsed.hostname+parsed.pathname;
    notice('Ищем браузерную сборку на itch.io…');
    const response = await fetch('https://wyaaruqfdavgrvhbjuom.supabase.co/functions/v1/itch-player',{
      method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{'Content-Type':'application/json','X-Admin-Token':token},
      body:JSON.stringify({page})
    });
    const {upload} = await response.json();
    if (!response.ok || !/^\d+$/.test(upload)) {
      gamePage('files');
      if (response.status===403) throw Error('Не удалось подтвердить права администратора.');
      throw Error('Не удалось найти плеер itch.io. Вставьте iframe игры или включите открытие в новом окне.');
    }
    return {...link,page,url:'https://itch.io/embed-upload/'+upload};
  }
  if (!newWindow && /(^|\.)itch\.io$/.test(parsed.hostname) && !/^https:\/\/itch\.io\/embed-upload\/\d+\/?(?:[?#]|$)/.test(parsed.href)) {
    gamePage('files');
    field('link-url').focus();
    throw Error('Для плеера нужен адрес itch.io/embed-upload/ или iframe браузерной сборки. Страницу автора можно открыть в новом окне.');
  }
  const old = current()?.versions[selectedVersion]?.link;
  if (old?.url===link.url && old.page) link.page = old.page;
  return link;
}
field('link-url').addEventListener('input',()=>{
  if (/https?:\/\/(?:[a-z0-9-]+\.itch\.io|itch\.io\/embed-upload|html(?:-classic)?\.itch\.zone\/html)\//i.test(field('link-url').value)) {
    field('link-window').checked = false;
  }
});

function buildGamePage(title,{site,url}) {
  const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const values = {
    __TITLE__:escape(title),
    __BUTTON__:site ? 'Играть на '+escape(site) : 'Играть',
    __URL__:JSON.stringify(url).replaceAll('<','\\u003c')
  };
  return gameTemplate.replace(/__TITLE__|__BUTTON__|__URL__/g,key=>values[key]);
}

function clearFiles() {
  field('html').value = '';
  field('folder').value = '';
  field('entry').replaceChildren();
  field('entry-label').hidden = true;
  field('file-info').textContent = selectedVersion === 'new'
    ? 'Выберите HTML или папку.' : 'Оставьте оба поля пустыми, чтобы сохранить текущие файлы.';
}
function gameFiles() {
  const single = field('html').files[0];
  if (single) {
    if (single.size > 100*1024*1024) throw Error('Файл больше 100 МБ: '+single.name);
    if (!/\.html?$/i.test(single.name) || !single.size) throw Error('Нужен непустой HTML-файл.');
    return [{file:single,path:single.name}];
  }
  const files = [];
  for (const file of field('folder').files) {
    const parts = (draftPaths.get(file) || file.webkitRelativePath).split('/').slice(1);
    if (!parts.length || parts.some(part=>!part || part==='.' || part==='..' || part.includes('\\'))) {
      throw Error('Некорректный путь файла: '+file.name);
    }
    if (parts.some(part=>/^(\.git|\.github|\.env(?:\..*)?|\.DS_Store|Thumbs\.db)$/i.test(part))) continue;
    if (file.size > 100*1024*1024) throw Error('Файл больше 100 МБ: '+file.name);
    files.push({file,path:parts.join('/')});
  }
  if (field('folder').files.length && !files.some(isPage)) throw Error('В папке нет непустого HTML-файла.');
  return files;
}
function isPage(item) {
  return item.file.size > 0 && /\.html?$/i.test(item.path);
}
function chooseFiles(event) {
  const folder = event.target.id === 'folder';
  if (event.target.files.length) field(folder ? 'html' : 'folder').value = '';
  const entry = field('entry');
  entry.replaceChildren();
  field('entry-label').hidden = true;
  try {
    const files = gameFiles();
    if (!files.length) return clearFiles();
    if (!current()) {
      const source = folder ? files[0].file.webkitRelativePath.split('/')[0] : files[0].file.name.replace(/\.html?$/i,'');
      if (!field('title').value.trim()) field('title').value = source.replaceAll('_',' ').slice(0,80);
      field('title').refreshFormat();
      if (!field('name').value.trim()) field('name').value = 'v1';
      refreshPrimary();
    }
    const pages = files.filter(isPage);
    const preferred = pages.find(item=>/^index\.html?$/i.test(item.path)) ||
      pages.find(item=>/\/index\.html?$/i.test(item.path)) || pages[0];
    for (const item of pages) entry.add(new Option(item.path,item.path));
    entry.value = preferred.path;
    field('entry-label').hidden = !field('folder').files.length;
    const size = files.reduce((sum,item)=>sum+item.file.size,0);
    field('file-info').textContent = 'К публикации: '+files.length+' файл(ов), '+(size/1048576).toFixed(2)+' МБ.';
  } catch (error) { field('file-info').textContent = error.message; }
}
field('reset-files').onclick = clearFiles;
field('html').onchange = chooseFiles;
field('folder').onchange = chooseFiles;

function folderName(text) {
  return text.normalize('NFC').replace(/[^\p{L}\p{N}._-]+/gu,'_').replace(/^[._-]+|[._-]+$/g,'').slice(0,80);
}
async function uploadGame(tree,version,game,all) {
  const link = field('by-link').checked ? await gameLink() : null;
  const files = link ? [] : gameFiles();
  if (!link && !files.length) {
    if (version.link) {
      gamePage('files');
      throw Error('Выберите файлы для замены ссылки или включите «Игра по ссылке».');
    }
    if (!version.file) { gamePage('files'); throw Error('Для новой версии выберите HTML или папку с игрой.'); }
    return;
  }
  if (!game.folder) {
    const slug = folderName(plainText(game.title)) || 'game';
    game.folder = slug;
    for (let n=2;all.some(other=>other!==game && other.folder?.toLowerCase()===game.folder.toLowerCase());n++) game.folder = slug+'_'+n;
  }
  const directory = version.file ? decodeURIComponent(version.file.split('/')[2]) : folderName(version.name);
  if (!directory) throw Error('Добавьте в имя версии буквы или цифры.');
  const base = 'games/'+game.folder+'/'+directory;
  const address = base.split('/').map(encodeURIComponent).join('/')+'/';
  if (game.versions.some(other=>other!==version && other.file.toLowerCase().startsWith(address.toLowerCase()))) {
    throw Error('Такая папка уже занята. Измените название версии.');
  }
  if (link) {
    version.link = link;
    version.file = address+'index.html';
    tree.push({path:base+'/index.html',mode:'100644',type:'blob',content:buildGamePage(plainText(game.title),link)});
    return;
  }
  delete version.link;
  if (field('html').files.length) {
    version.file = address+'index.html';
    tree.push(await upload(files[0].file,base+'/index.html',true));
    return;
  }
  const entry = field('entry').value;
  if (!files.some(item=>item.path===entry && isPage(item))) throw Error('Выберите стартовую страницу.');
  const cover = files.find(item=>/^cover\.(png|jpe?g|webp)$/i.test(item.path));
  if (!game.cover && cover) game.cover = address+encodeURIComponent(cover.path);
  version.file = address+entry.split('/').map(encodeURIComponent).join('/');
  for (const [index,item] of files.entries()) {
    notice('Загрузка '+(index+1)+' из '+files.length+' — '+item.path);
    tree.push(await upload(item.file,base+'/'+item.path,true));
  }
}
function applyGameAlert(game,version,isNewGame) {
  if (field('notifyGame').checked) {
    if (game.alert && (isRestrictedGame(game) || game.alert.adult)) {
      (game.alertHistory ||= []).unshift({...game.alert,adult:true});
    }
    const message = isNewGame ? 'Новая игра! '+game.title :
      'Обновление игры! '+game.title+(version.name ? ' — '+version.name : '');
    game.alert = newAlert(field('gameMessage').value.trim() || message);
    game.alert.versionFile = version.file;
    if (isRestrictedGame(game)) game.alert.adult = true;
  } else if (field('removeAlert').checked) delete game.alert;
}
async function publish() {
  const next = structuredClone(games);
  const game = next[field('game').value] || {id:crypto.randomUUID(),versions:[]};
  const isNewGame = !next.includes(game);
  if (isNewGame) saveGameDraft();
  if (game.alert && (field('notifyGame').checked || field('removeAlert').checked)) {
    const row = [...field('alerts').children].find(r=>r.dataset.game===game.id && !r.dataset.history);
    if (!row || row.querySelector('textarea').value.trim()!==game.alert.text) {
      throw Error('Сначала опубликуйте изменения во «Входящих» или отключите отправку и удаление сообщения об игре.');
    }
  }
  if (!selectedDevices().length) {
    gamePage('card');
    throw Error('Выберите хотя бы одно устройство для игры.');
  }
  if (isNewGame) next.push(game);
  game.devices = selectedDevices();
  game.isNew = field('isNew').checked;
  for (const key of ['title','description']) {
    game[key] = field(key).value.trim();
    if (!game[key]) { gamePage('card'); throw Error('Заполните название и описание.'); }
  }
  applyGenres(game,true);
  if (game.alert && (isRestrictedGame(game) || isRestrictedGame(current() || {}))) game.alert.adult = true;
  const version = game.versions[field('version').value] || {};
  const name = field('name').value.trim();
  renameVersion(game,version,name,true);
  version.caption = field('caption').value.trim();
  if (!game.versions.includes(version)) game.versions.push(version);
  const cover = field('cover').files[0];
  const tree = [];
  await uploadGame(tree,version,game,next);
  if (cover) {
    const ext = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[cover.type];
    if (!ext) throw Error('Нужна картинка PNG, JPEG или WebP.');
    game.cover = 'covers/' + crypto.randomUUID() + '.' + ext;
    tree.push(await upload(cover,game.cover));
  }
  const announced = applyDefault(game,version);
  applyGameAlert(game,announced,isNewGame);
  tree.push({path:'catalog.json',mode:'100644',type:'blob',content:JSON.stringify(next,null,2)+'\n'});
  await commitChanges(tree,'Обновить игру и версии',isNewGame);
  if (isNewGame) clearGameDraft();
  if (cover) uploadedImages.set(game.cover,cover);
  games = next;
  // Обновление карточки не должно стирать несохранённый текст во входящих.
  for (const row of field('alerts').children) {
    if (row.dataset.game!==game.id) continue;
    const audience = row.querySelector('input[type=checkbox]');
    audience.disabled = isRestrictedGame(game);
    if (audience.disabled) audience.checked = true;
    row.querySelector('legend').textContent = 'Игра • '+plainText(game.title)+(row.dataset.history?' · Архив':'');
  }
  refreshList('alerts',field('alerts-pick').selectedIndex);
  if (field('notifyGame').checked || field('removeAlert').checked) {
    const box = field('alerts');
    const row = [...box.children].find(r=>r.dataset.game===game.id && !r.dataset.history);
    if (row && game.alertHistory?.some(item=>item.id===row.original.id)) {
      row.replaceWith(alertRow({...row.original,adult:true},game,true));
    } else row?.remove();
    if (game.alert) box.prepend(alertRow(game.alert,game));
    refreshList('alerts',0);
    if (!field('area').querySelector('option[value=alerts]').text.startsWith('✎')) markSections('alerts');
  }
  dailyOptions(field('daily').value);
  options('game',games,'title','＋ Добавить игру');
  field('game').value = games.indexOf(game);
  loadGame();
  field('version').value = game.versions.indexOf(version);
  loadVersion();
}
field('editor').onsubmit = event => submitChanges(event,publish);
async function submitChanges(event,saveChanges) {
  event.preventDefault();
  const form = document.querySelector('main');
  if (form.inert) return;
  form.inert = true;
  window.scrollTo(0,0);
  notice('Сохранение на GitHub…');
  try {
    await saveChanges();
    schedulePreview();
    const votingChanged = saveChanges===publish || (saveChanges===saveContent && ['news','poll'].includes(field('area').value));
    notice(votingChanged ? 'Сохранено. Голосование подключится автоматически после публикации на GitHub Pages.' :
      'Сохранено. Изменения появятся после публикации на GitHub Pages.');
  } catch (error) { notice(error.message); }
  finally { form.inert = false; window.scrollTo(0,0); }
};

async function commitChanges(tree,message,adding=false) {
  // Не перезаписываем изменения, опубликованные из другой вкладки.
  const latest = (await api('/git/ref/heads/main')).object.sha;
  if (latest!==head) {
    const unchanged = adding && JSON.stringify(JSON.parse(await readText('catalog.json',latest)))===JSON.stringify(games)
      && JSON.stringify(JSON.parse(await readText('content.json',latest)))===JSON.stringify(content);
    if (!unchanged) {
      throw Error(adding ? 'Каталог изменился. Проверьте статус черновика, обновите страницу и войдите снова. Проверьте восстановленную игру перед публикацией.' : 'Сайт обновился. Проверьте изменения перед повторной публикацией.');
    }
  }
  const base = await api('/git/commits/' + latest);
  const snapshot = await api('/git/trees',{base_tree:base.tree.sha,tree});
  const commit = await api('/git/commits',{message,tree:snapshot.sha,parents:[latest]});
  await api('/git/refs/heads/main',{sha:commit.sha,force:false},'PATCH');
  head = commit.sha;
}
async function readText(path,ref=head) {
  let file = await api('/contents/' + path + '?ref=' + ref);
  if (file.encoding==='none') file = await api('/git/blobs/'+file.sha);
  const bytes = Uint8Array.from(atob(file.content), ch => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
async function readJSON(path) {
  return JSON.parse(await readText(path));
}
async function updateMetadata(tree,site) {
  const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;');
  const title = escape(site.title), description = escape(site.description);
  const source = await readText('index.html');
  const html = source
    .replace(/<title>.*?<\/title>/, () => '<title>'+title+'</title>')
    .replace(/(<meta property="og:title" content=")[^"]*"/, (_,prefix) => prefix+title+'"')
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,
      (_,prefix) => prefix+description+'"');
  if (html!==source) tree.push({path:'index.html',mode:'100644',type:'blob',content:html});
}
const labels = {
  categories:'Категории', support:'Техподдержка', joke:'Анекдот дня',
  counter:'Счётчик', top10:'Топ игр', favorites:'Избранное',
  horoscope:'Гороскоп', weather:'Погода', poll:'Опрос'
};
const locations = {
  banner3:'Перед каталогом',button4:'Перед анекдотом', 'banner-small3':'Перед гороскопом',
  leaderboard1:'Шапка', leaderboard2:'Подвал', skyscraper:'Слева · длинный',
  button1:'Слева · кнопка 1',button2:'Слева · кнопка 2',button3:'Слева · кнопка 3',
  banner1:'Над игрой дня', banner2:'Под играми', rectangle2:'Под новостями',
  rectangle1:'Справа · сверху', rectangle3:'Под топом игр', rectangle4:'Под опросом',
  'banner-small1':'Справа · малый 1','banner-small2':'Справа · малый 2',popup:'Всплывающее окно'
};
function control(parent, caption, value, tag='input') {
  const label = document.createElement('label');
  label.textContent = caption;
  const input = document.createElement(tag);
  input.value = value;
  label.append(input);
  parent.append(label);
  return input;
}
function article(item) {
  const row = document.createElement('fieldset');
  row.dataset.id = item.id || crypto.randomUUID();
  const title = control(row,'Заголовок',item.title || '');
  title.maxLength = 140;
  title.className = 'story-title';
  previewText(title);
  const date = control(row,'Дата',item.date);
  date.className = 'story-date';
  date.required = true;
  date.placeholder = 'ДД.ММ.ГГГГ';
  date.oninput = () => {
    const parts = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(date.value.trim());
    const d = parts && new Date(+parts[3],+parts[2]-1,+parts[1]);
    const valid = d && d.getFullYear()===+parts[3] && d.getMonth()===parts[2]-1 && d.getDate()===+parts[1];
    date.setCustomValidity(valid ? '' : 'Укажите существующую дату в формате ДД.ММ.ГГГГ.');
  };
  date.oninput();
  const text = control(row,'Новость',item.text,'textarea');
  text.rows = 5;
  text.required = true;
  previewText(text);
  imagePicker(row,item.image || '','Без картинки');
  const alt = control(row,'Описание картинки',item.alt || '');
  alt.className = 'story-alt';
  rowActions(row);
  return row;
}
async function readArticles(tree,pendingImages) {
  const articles = [];
  const ids = new Set();
  for (const row of field('news').children) {
    if (!row.dataset.id || ids.has(row.dataset.id)) row.dataset.id = crypto.randomUUID();
    ids.add(row.dataset.id);
    const item = {
      id:row.dataset.id, title:row.querySelector('.story-title').value.trim(),
      date:row.querySelector('.story-date').value.trim(), text:row.querySelector('textarea').value.trim(),
      alt:row.querySelector('.story-alt').value.trim()
    };
    if (!item.date || !item.text) throw Error('Заполните дату и текст новости.');
    item.image = await imagePath(row,'news',tree,pendingImages);
    articles.push(item);
  }
  return articles;
}
field('addNews').onclick = () => field('news').prepend(article({date:new Date().toLocaleDateString('ru-RU'),text:''}));
function galleryRow(item={}) {
  const row = document.createElement('fieldset');
  const title = control(row,'Название',item.title || '');
  title.required = true;
  title.maxLength = 120;
  const type = control(row,'Раздел','','select');
  type.add(new Option('Фото','photo'));
  type.add(new Option('Скриншоты','screen'));
  type.add(new Option('Видео','video'));
  type.value = item.kind || 'photo';
  imagePicker(row,item.src || '','Выберите файл',true);
  row.onchange = event=>{
    if (!event.target.matches('input[type=file],.media-file')) return;
    const file = row.querySelector('[type=file]').files[0];
    const path = row.querySelector('.media-file').value;
    if (file ? file.type==='video/mp4' : /\.mp4$/i.test(path)) type.value = 'video';
    else if (type.value==='video') type.value = 'photo';
  };
  rowActions(row);
  return row;
}
field('addGallery').onclick = ()=>field('gallery').prepend(galleryRow());
async function readGallery(tree,pending) {
  const items = [];
  for (const row of field('gallery').children) {
    const title = row.querySelector('input').value.trim();
    const kind = row.querySelector('select').value;
    const src = await imagePath(row,'gallery',tree,pending);
    const video = pending.get(src)?.type==='video/mp4' || /\.mp4$/i.test(src);
    if (!title || !src || video!==(kind==='video')) {
      if (pending.preview) continue;
      refreshList('gallery',items.length);
      throw Error('Проверьте название, раздел и файл материала №'+(items.length+1)+'.');
    }
    items.push({title,kind,src});
  }
  return items;
}
const tabs = {showGames:'editor',showContent:'content',showAds:'ad-editor'};
for (const [button,form] of Object.entries(tabs)) {
  field(button).onclick = () => {
    for (const [id,target] of Object.entries(tabs)) {
      field(target).hidden = target!==form;
      field(id).setAttribute('aria-pressed',String(id===button));
    }
    for (const id of Object.values(sections)) field(id).setAttribute('aria-pressed','false');
    if (button==='showContent' && sections[field('area').value]) {
      field('area').value = previousArea;
      showArea();
    }
    schedulePreview();
  };
}
let previousArea = 'SITE';
let content;
let images;
const uploadedImages = new Map();
const sections = {alerts:'showInbox',news:'showNews',gallery:'showGallery'};
for (const [section,id] of Object.entries(sections)) field(id).onclick = () => openSection(section);
function openSection(section) {
  if (!sections[field('area').value]) previousArea = field('area').value;
  field('editor').hidden = field('ad-editor').hidden = true;
  field('content').hidden = false;
  field('area').value = section;
  showArea();
  schedulePreview();
};
const slotPicker = field('slot');
const adSizes = {leaderboard:'728 × 90',skyscraper:'120 × 600',button:'120 × 90',
  banner:'468 × 60','banner-small':'234 × 60',rectangle:'300 × 250',popup:'300 × 250'};
const adPlaces = new Map();
function adSize(slot) { return adSizes[slot.replace(/\d+$/,'')]; }
for (const [id,title] of Object.entries(locations)) {
  const option = new Option(title,id);
  slotPicker.add(option);
  const button = document.createElement('button');
  button.type = 'button';
  button.append(title,document.createElement('small'));
  button.onclick = () => { selectSlot(id); schedulePreview(); };
  field('ad-places').append(button);
  adPlaces.set(id,{button,option});
}
function adSnapshot(row) {
  return JSON.stringify([row.fixed,...[...row.querySelectorAll('input,textarea,select')].map(input=>{
    if (input.type==='checkbox') return input.checked;
    if (input.type==='file') return input.files.length;
    return input.value;
  })]);
}
function updateAdOverview() {
  let visible = 0;
  const changed = [];
  for (const [slot,{button,option}] of adPlaces) {
    const row = field('ad-'+slot);
    const enabled = row.querySelector('input').checked;
    const count = row.querySelectorAll('.creative').length;
    const dirty = row.saved!==adSnapshot(row);
    const selected = slot===slotPicker.value;
    if (dirty) changed.push(locations[slot]);
    if (enabled) visible++;
    const mode = !enabled ? 'Выключено' : count===1 ? 'Включено' :
      row.querySelector('.rotate').checked ? 'Чередование' : 'Закреплён № '+(row.fixed+1);
    button.setAttribute('aria-pressed',String(selected));
    button.classList.toggle('off',!enabled);
    button.lastChild.textContent = (dirty?'✎ ':'')+mode+' · '+count+' шт.';
    option.text = (dirty?'✎ ':'')+locations[slot]+(enabled?'':' · выкл.');
    if (selected) {
      field('slot-title').textContent = locations[slot];
      field('slot-size').textContent = adSize(slot)+' px';
      field('slot-info').textContent = mode+' · Вариант '+(row.active+1)+' из '+count;
      field('undo-slot').disabled = !dirty;
      field('show-slot').disabled = !enabled;
    }
  }
  field('ad-summary').textContent = 'Включено '+visible+' из '+adPlaces.size;
  field('ad-changes').textContent = changed.length ? 'Не опубликовано — '+changed.join(', ') : 'Нет изменений';
  field('ad-editor').querySelector('.primary').disabled = !changed.length;
}
function selectSlot(slot) {
  slotPicker.value = slot;
  for (const row of field('ads').children) {
    row.hidden = row.id!=='ad-'+slot;
    if (row.hidden) row.querySelectorAll('video').forEach(video=>video.pause());
  }
  updateAdOverview();
}
slotPicker.onchange = () => selectSlot(slotPicker.value);
field('ads').addEventListener('input',updateAdOverview);
field('ads').addEventListener('change',updateAdOverview);
field('undo-slot').onclick = () => {
  if (!confirm('Вернуть опубликованные настройки блока «'+locations[slotPicker.value]+'»?')) return;
  renderAds(slotPicker.value);
};
field('show-slot').onclick = () => {
  if (screenBox.hidden) field('preview-toggle').click();
  previewSlot = slotPicker.value;
  schedulePreview();
};
function releaseMedia(node) {
  for (const media of node.querySelectorAll('img,video')) {
    if (media.src.startsWith('blob:')) URL.revokeObjectURL(media.src);
  }
}
function renderAds(only) {
  if (!only) {
    releaseMedia(field('ads'));
    field('ads').replaceChildren();
  }
  for (const slot of only ? [only] : Object.keys(locations)) {
    const ad = content.ads[slot] || {enabled:true,variants:[{img:"",url:""}]};
    const row = document.createElement('section');
    row.id = 'ad-'+slot;
    if (only) {
      const previous = field(row.id);
      releaseMedia(previous);
      previous.replaceWith(row);
    } else field('ads').append(row);
    const enabled = control(row,'Показывать на сайте','');
    enabled.type = 'checkbox';
    enabled.checked = ad.enabled;
    const rotate = control(row,'Чередовать при обновлении','');
    rotate.type = 'checkbox';
    rotate.className = 'rotate';
    rotate.checked = !!ad.rotate;
    for (const toggle of [enabled,rotate]) toggle.parentNode.prepend(toggle);
    const bar = document.createElement('div');
    bar.className = 'ad-line';
    const list = document.createElement('div');
    row.append(bar,list);
    const boxes = list.children;
    let active = ad.fixed || 0;
    let fixed = active;
    function button(parent,text,action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.onclick = action;
      parent.append(b);
      return b;
    }
    function draw() {
      rotate.parentNode.hidden = boxes.length<2;
      bar.replaceChildren();
      [...boxes].forEach((box,i)=>{
        box.hidden = i!==active;
        if (box.hidden) box.querySelector('video')?.pause();
        const pinned = !rotate.checked && fixed===i;
        const tab = button(bar,(pinned?'★ ':'')+'№ '+(i+1),()=>{ active=i; draw(); });
        tab.setAttribute('aria-pressed',String(i===active));
        box.querySelector('.pin').hidden = pinned || boxes.length<2;
        box.querySelector('.remove').hidden = boxes.length<2;
      });
      button(bar,'+ Вариант',()=>{
        append({});
        active = boxes.length-1;
        rotate.checked = true;
        draw();
      });
      row.fixed = fixed;
      row.active = active;
      if (row.saved) updateAdOverview();
    }
    rotate.onchange = () => { if (!rotate.checked) fixed=active; draw(); };
    function append(item) {
      const box = document.createElement('div');
      box.className = 'creative';
      list.append(box);
      const type = control(box,'Тип рекламы','','select');
      type.add(new Option('Картинка или видео','media'));
      type.add(new Option('HTML-виджет','html'));
      type.value = item.html ? 'html' : 'media';
      const code = control(box,'Код виджета',item.html || '','textarea');
      code.rows = 5;
      const media = document.createElement('div');
      box.append(media);
      imagePicker(media,item.img || '','Шуточная заглушка',true);
      const info = document.createElement('small');
      info.className = 'media-info';
      media.append(info);
      function dimensions(event) {
        const node = event.target;
        const width = node.naturalWidth || node.videoWidth;
        const height = node.naturalHeight || node.videoHeight;
        if (!width || !height) return;
        const [w,h] = adSize(slot).split(' × ').map(Number);
        const mismatch = Math.abs(width*h/(height*w)-1) > 0.04;
        info.classList.toggle('warning',mismatch);
        info.textContent = 'Файл: '+width+' × '+height+' px'+(mismatch ? ' · Пропорции отличаются от блока. Проверьте на странице.' : '');
      }
      media.addEventListener('change',()=>{ info.textContent = ''; });
      media.addEventListener('load',dimensions,true);
      media.addEventListener('loadedmetadata',dimensions,true);
      media.addEventListener('error',()=>{ info.textContent='Не удалось показать файл.'; },true);
      const url = control(media,'Ссылка по клику',item.url || '');
      url.placeholder = 'https://… или оставьте пустым';
      url.type = 'url';
      url.pattern = 'https?://.+';
      url.title = 'Ссылка должна начинаться с https:// или http://';
      type.onchange = () => {
        code.parentNode.hidden = code.disabled = type.value!=='html';
        media.hidden = url.disabled = !code.disabled;
        code.required = !code.disabled;
        code.oninput = () => code.setCustomValidity(code.value.trim() ? '' : 'Введите HTML виджета.');
        code.oninput();
      };
      type.onchange();
      button(box,'★ Закрепить',()=>{
        fixed = active;
        rotate.checked = false;
        draw();
      }).className = 'pin';
      button(box,'Дублировать',()=>{
        const image = media.querySelector('select');
        const file = media.querySelector('input[type=file]');
        const copy = append({img:image.value,url:url.value,html:code.value});
        const copyType = copy.querySelector('select');
        copyType.value = type.value;
        copyType.onchange();
        if (file.files.length) {
          const upload = copy.querySelector('input[type=file]');
          upload.files = file.files;
          upload.onchange();
        }
        active = boxes.length-1;
        draw();
      });
      button(box,'Удалить вариант',()=>{
        if (!confirm('Удалить этот вариант из блока?')) return;
        releaseMedia(box);
        box.remove();
        if (fixed>active) fixed--;
        fixed = Math.min(fixed,boxes.length-1);
        active = Math.min(active,boxes.length-1);
        if (boxes.length===1) rotate.checked=false;
        draw();
      }).className = 'remove danger';
      box.reveal = () => {
        field('showAds').click();
        selectSlot(slot);
        active = [...boxes].indexOf(box);
        draw();
      };
      return box;
    }
    (ad.variants || [ad]).forEach(append);
    draw();
    row.saved = adSnapshot(row);
  }
  selectSlot(slotPicker.value);
}
field('ad-editor').addEventListener('invalid',event=>{
  const box = event.target.closest('.creative');
  if (event.target!==field('ad-editor').querySelector(':invalid')) return;
  box?.reveal();
},true);
function dailyOptions(value) {
  field('daily').replaceChildren(new Option('🎲 Случайная каждый день',''),...games.filter(g=>!isRestrictedGame(g)).map(g=>new Option(plainText(g.title),g.id)));
  field('daily').value = games.some(g=>g.id===value && !isRestrictedGame(g)) ? value : '';
}
async function setupContent() {
  content = await readJSON('content.json');
  dailyOptions(content.daily);
  const listing = await api('/git/trees/'+head+'?recursive=1');
  images = listing.tree.filter(item => item.type==='blob' && !item.path.startsWith('versions/') && /\.(png|jpe?g|webp|gif|mp4)$/i.test(item.path))
    .map(item => item.path.split('/').map(encodeURIComponent).join('/'));
  for(const key of ['weather','ticker','support']) field(key).value = content[key];
  for(const key of ['jokes','horoscopes']) field(key).value = content[key].join('\n');
  field('question').value = content.poll.title;
  field('pollButton').value = content.poll.button;
  field('thanks').value = content.poll.thanks;
  field('answers').value = content.poll.options.join('\n');
  fillDesign(content.design || {});
  field('links').replaceChildren(...(content.design?.menu || MENU).map(linkRow));
  renderInbox();
  for (const id of ['ticker','weather','support','jokes','horoscopes','question','answers','thanks','title','description','caption','gameMessage']) previewText(field(id));
  field('news').replaceChildren(...content.news.map(article));
  field('gallery').replaceChildren(...(content.gallery || []).map(galleryRow));
  field('headings').replaceChildren();
  for(const [id,label] of Object.entries(labels)) {
    const input = control(field('headings'),label,content.headings[id]);
    input.id='heading-'+id;
    previewText(input);
  }
  renderAds();
  setupSections();
}
function lines(id) {
  return field(id).value.split('\n').map(line => line.trim()).filter(Boolean);
}
async function readAds(next,tree,pendingImages,preview) {
  for(const slot of Object.keys(locations)) {
    const row = field('ad-' + slot);
    const variants = [];
    const fixed = preview ? row.active : row.fixed;
    for (const box of row.querySelectorAll('.creative')) {
      const code = box.querySelector('textarea');
      if (!code.disabled) {
        if (!code.value.trim() && !preview) throw Error('Нет HTML для блока «'+locations[slot]+'».');
        variants.push({html:code.value});
      } else {
        const img = await imagePath(box,'ads',tree,pendingImages);
        variants.push({img,url:box.querySelector('[type=url]').value,video:/\.mp4$/i.test(img) || pendingImages.get(img)?.type==='video/mp4'});
      }
    }
    next.ads[slot] = {enabled:row.querySelector('[type=checkbox]').checked,rotate:row.querySelector('.rotate').checked,fixed,variants};
  }
}
async function saveAds() {
  const next = structuredClone(content);
  const tree = [], pending = new Map();
  await readAds(next,tree,pending,false);
  tree.push({path:'content.json',mode:'100644',type:'blob',content:JSON.stringify(next,null,2)+'\n'});
  await commitChanges(tree,'Обновить рекламу');
  content = next;
  for (const [path,file] of pending) {
    images.push(path);
    uploadedImages.set(path,file);
  }
  renderAds();
}
field('ad-editor').onsubmit = event => submitChanges(event,saveAds);
async function saveContent(preview=false) {
  const next = structuredClone(content);
  const area = field('area').value;
  let inboxGames;
  const tree = [], pendingImages = new Map();
  if (preview) pendingImages.preview = true;
  switch (area) {
    case 'sidebar':
      for (const key of ['weather','support']) next[key] = field(key).value.trim();
      for (const key of ['jokes','horoscopes']) {
        next[key] = lines(key);
        if (!next[key].length) throw Error('Заполните анекдоты и гороскопы.');
      }
      break;
    case 'ticker': next.ticker = field('ticker').value.trim(); break;
    case 'daily': next.daily = field('daily').value; break;
    case 'poll':
      next.poll = {...content.poll,title:field('question').value.trim(),button:field('pollButton').value,thanks:field('thanks').value,options:lines('answers')};
      if (!next.poll.title || next.poll.options.length<2) throw Error('Нужны вопрос и минимум два ответа.');
      if (next.poll.title!==content.poll.title || JSON.stringify(next.poll.options)!==JSON.stringify(content.poll.options)) next.poll.id = crypto.randomUUID();
      break;
    case 'alerts':
      inboxGames = structuredClone(games);
      for (const game of inboxGames) {
        delete game.alert;
        delete game.alertHistory;
      }
      next.alerts = [];
      for (const row of field('alerts').children) {
        const text = row.querySelector('textarea').value.trim();
        const game = inboxGames.find(g=>g.id===row.dataset.game);
        const adult = row.querySelector('input[type=checkbox]').checked || !!(game && isRestrictedGame(game));
        const unchanged = row.original.id && row.original.text===text &&
          (!!row.original.adult===adult || (game && isRestrictedGame(game)));
        const message = unchanged ? {...row.original} : newAlert(text);
        if (!adult) delete message.adult;
        if (adult) message.adult = true;
        if (game) {
          message.versionFile = row.original.versionFile;
          if (row.dataset.history) (game.alertHistory ||= []).push(message);
          else game.alert = message;
        } else next.alerts.push(message);
      }
      if (preview) next.previewGames = inboxGames;
      else if (JSON.stringify(inboxGames)!==JSON.stringify(games)) {
        tree.push({path:'catalog.json',mode:'100644',type:'blob',content:JSON.stringify(inboxGames,null,2)+'\n'});
      }
      break;
    case 'headings':
      for (const id of Object.keys(labels)) next.headings[id] = field('heading-'+id).value.trim();
      break;
    case 'gallery': next.gallery = await readGallery(tree,pendingImages); break;
    case 'news': next.news = await readArticles(tree,pendingImages); break;
    default:
      next.design ||= {};
      next.design[area] = collectSection(area);
      if (area==='SITE' && !preview) await updateMetadata(tree,next.design.SITE);
  }
  if (preview) return next;
  tree.push({path:'content.json',mode:'100644',type:'blob',content:JSON.stringify(next,null,2)+'\n'});
  await commitChanges(tree,'Обновить раздел «'+field('area').selectedOptions[0].dataset.title+'»');
  content = next;
  for (const [path,file] of pendingImages) {
    images.push(path);
    uploadedImages.set(path,file);
  }
  if (sections[area]) {
    const index = field(area+'-pick').selectedIndex;
    releaseMedia(field(area));
    if (area==='alerts') {
      games = inboxGames;
      renderInbox();
      const alert = current()?.alert;
      field('removeAlertLabel').hidden = !alert;
      field('lastAlert').textContent = alert ? 'Предыдущее сообщение: '+alert.text : '';
    } else field(area).replaceChildren(...content[area].map(area==='gallery' ? galleryRow : article));
    refreshList(area,index);
  }
  markSections(area);
}
field('content').onsubmit = event => submitChanges(event,saveContent);

function imagePicker(row,currentPath,emptyLabel,ad=false) {
  const select = control(row,ad?'Файл из GitHub':'Картинка из GitHub','','select');
  select.className = 'media-file';
  select.add(new Option(emptyLabel,''));
  for (const path of new Set([...images,currentPath])) if (path && (ad || !/\.mp4$/i.test(path))) select.add(new Option(path,path));
  select.value = currentPath;
  let preview = document.createElement('img');
  preview.alt = 'Предпросмотр';
  row.append(preview);
  const file = control(row,ad?'Загрузить с компьютера':'Или новый файл','');
  file.type = 'file';
  file.accept = 'image/png,image/jpeg,image/webp,image/gif';
  if (ad) file.accept += ',video/mp4';
  function refresh() {
    const video = ad && (file.files[0] ? file.files[0].type==='video/mp4' : /\.mp4$/i.test(select.value));
    if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
    const node = document.createElement(video?'video':'img');
    if (video) node.controls = node.muted = true;
    node.alt = 'Предпросмотр';
    preview.replaceWith(node);
    preview = node;
    preview.hidden = !select.value && !file.files.length;
    const local = file.files[0] || uploadedImages.get(select.value);
    if (!preview.hidden) preview.src = local ? URL.createObjectURL(local) : select.value;
  }
  select.onchange = () => { file.value = ''; select.querySelector('[data-local]')?.remove(); refresh(); };
  file.onchange = () => {
    select.querySelector('[data-local]')?.remove();
    if (file.files.length) {
      const option = new Option(file.files[0].name,'',false,true);
      option.dataset.local = 'true';
      select.add(option);
    }
    refresh();
  };
  refresh();
}
async function imagePath(row,directory,tree,pendingImages) {
  const file = row.querySelector('[type=file]').files[0];
  let img = row.querySelector('select.media-file').value;
  if (pendingImages.preview && (file || uploadedImages.has(img))) {
    const local = file || uploadedImages.get(img);
    const url = previewURL(local);
    pendingImages.set(url,local);
    return url;
  }
  if(file) {
    const ext = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif','video/mp4':directory==='ads'||directory==='gallery'?'mp4':null}[file.type];
    if (!ext) throw Error('Проверьте формат файла.');
    img = directory+'/'+crypto.randomUUID()+'.'+ext;
    tree.push(await upload(file,img));
    pendingImages.set(img,file);
  }
  return img;
}
const designFields = {
  SITE: ['texts',{
    title:'Заголовок вкладки', description:'Описание для поиска и ссылок',
    windowTitle:'Синяя строка окна', logo1:'Логотип слева',logo2:'Логотип справа',
    slogan:'Слоган',welcomeTitle:'Заголовок приветствия',welcomeText:'Описание на главной',
    announcement:'Объявление над меню',gameOfDay:'Игра дня',gamesTitle:'Заголовок каталога',
    newsTitle:'Заголовок новостей',search:'Подсказка поиска',play:'Кнопка запуска',
    random:'Случайная игра',popupTitle:'Заголовок всплывающей рекламы',footerText:'Подвал',
    newGames:'Только новые',reset:'Сбросить фильтры',again:'Повторный запуск',
    reload:'Перезапуск',full:'Полный экран',newWindow:'Игра в окне',
    turbo:'Ускоритель ПК',jokeNext:'Ещё анекдот',horoNext:'Другой прогноз',
    bookmark:'Закладки',share:'Поделиться',start:'Стартовая страница',
    scrollTop:'Наверх',clearFavs:'Очистить избранное'
  }],
  SHOW: ['blocks',{
    menu:'Меню',ticker:'Бегущая строка',totalGames:'Число игр',loadbar:'Загрузка',topbar:'Верхняя полоска',clock:'Часы',date:'Дата',online:'На странице',
    snow:'Сезонные эффекты',trail:'След курсора',gotd:'Игра дня',search:'Поиск',sort:'Сортировка',
    tabs:'Вкладки жанров',news:'Новости',...labels,popup:'Всплывающее окно',ads:'Реклама'
  }],
  BUTTONS: ['buttons',{
    start:'Сделать стартовой',bookmark:'Закладки',share:'Поделиться',randomSearch:'Мне повезёт',
    onlyNew:'Только новые',view:'Сетка и список',resetFilters:'Сброс фильтров',
    cardNewWindow:'Открыть в окне',playerFav:'Избранное в плеере',playerReload:'Перезапуск',
    playerFullscreen:'На весь экран',playerNewWindow:'Новое окно из плеера',
    jokeNext:'Ещё анекдот',horoNext:'Другой прогноз',clearFavs:'Очистить избранное',
    scrollTop:'Наверх'
  }],
  COLORS: ['colors',{
    sky:'Звёздный фон',marquee:'Бегущая строка',blink:'Мигание',welcome:'Приветствие',
    blue1:'Градиент сверху',blue2:'Градиент снизу',menu1:'Меню сверху',menu2:'Меню снизу',
    dark:'Подвал',red:'Подчёркивание',link:'Ссылки'
  }],
  SETTINGS: ['settings',{
    width:'Ширина сайта, пикс.',perPage:'Игр на странице',top10Count:'Размер топа',favMax:'Избранных сбоку',
    defaultSort:'Сортировка',defaultView:'Вид каталога',snowCount:'Число снежинок',
    snowDefaultOn:'Автовыбор сезона',trailDefaultOn:'След курсора по умолчанию',
    trailEveryMs:'Интервал звёздочек, мс',tickerSpeed:'Скорость строки',popupDelaySec:'Реклама через, сек. (0 — выкл.)',
    fakeAds:'Шуточные заглушки',newsOpen:'Разворачивать новости'
  }]
};
const limits = {
  width:[1000,1600],perPage:[1,100],top10Count:[1,50],favMax:[1,100],snowCount:[1,100],
  trailEveryMs:[20,500],tickerSpeed:[1,25],popupDelaySec:[0,600]
};
const choices = {
  defaultView:{list:'Список',grid:'Сетка'},
  defaultSort:{new:'Новые',old:'Старые',az:'По алфавиту',pop:'По запускам',rate:'По оценке'}
};
function previewText(input) {
  if (input.refreshFormat) return;
  const label = input.closest('label');
  const group = document.createElement('div');
  group.className = 'format-field';
  label.before(group);
  const tools = document.createElement('div');
  tools.className = 'format-tools';
  tools.setAttribute('role','group');
  tools.setAttribute('aria-label','Оформление текста');
  const preview = document.createElement('div');
  preview.className = 'preview';
  const status = document.createElement('small');
  status.setAttribute('role','status');
  group.append(label,tools,status,preview);
  const update = input.refreshFormat = () => {
    status.textContent = '';
    preview.hidden = !input.value;
    if (['jokes','horoscopes','answers'].includes(input.id)) {
      preview.replaceChildren(...input.value.split('\n').map(line=>formatted(document.createElement('div'),line)));
    } else formatted(preview,input.value);
  };
  function apply(format) {
    let from = input.selectionStart, to = input.selectionEnd;
    const value = input.value;
    const selected = value.slice(from,to);
    let replacement, offset = 0, length;
    if (!format) {
      if (from===to) { from = 0; to = value.length; }
      // После нажатия кнопки выделен сам текст, без окружающих маркеров.
      while (from>0 && to<value.length) {
        const outer = textFormats.find(({open,close})=>
          value.endsWith(open,from) && value.startsWith(close,to));
        if (!outer) break;
        from -= outer.open.length;
        to += outer.close.length;
      }
      replacement = plainText(value.slice(from,to));
    } else {
      const {open,close} = format;
      if (value.slice(0,from).endsWith(open) && value.slice(to).startsWith(close)) {
        from -= open.length;
        to += close.length;
        replacement = selected;
      } else if (selected.startsWith(open) && selected.endsWith(close) && selected.length>=open.length+close.length) {
        replacement = selected.slice(open.length,-close.length);
      } else {
        const wrap = part => open+part+close;
        replacement = ['jokes','horoscopes','answers'].includes(input.id) && selected.includes('\n')
          ? selected.split('\n').map(line=>line ? wrap(line) : '').join('\n') : wrap(selected);
        offset = open.length;
        length = replacement.length-open.length-close.length;
      }
    }
    input.focus({preventScroll:true});
    if (input.maxLength>=0 && value.length-(to-from)+replacement.length>input.maxLength) {
      status.textContent = 'Не хватает места для оформления. Лимит символов: '+input.maxLength;
      return;
    }
    input.setRangeText(replacement,from,to,'select');
    input.setSelectionRange(from+offset,from+offset+(length ?? replacement.length));
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function addTools() {
    if (tools.children.length) return;
    for (const format of [...textFormats,null]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = format?.title || 'Убрать оформление выделения или всего поля';
      button.setAttribute('aria-label',button.title);
      button.textContent = format?.label || 'Очистить стиль';
      button.className = 'tool-'+(format?.style || format?.tag || 'clear');
      button.onmousedown = e => e.preventDefault();
      button.onclick = () => apply(format);
      tools.append(button);
    }
  }
  input.addEventListener('focus',()=>{ addTools(); update(); });
  input.addEventListener('keydown',event=>{
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const tag = {KeyB:'b',KeyI:'i',KeyU:'u'}[event.code];
    if (!tag) return;
    event.preventDefault();
    apply(textFormats.find(item=>item.tag===tag));
  });
  if (input.id==='description' || input.closest('#news,#alerts')) {
    addTools();
  }
  input.addEventListener('input',update);
  update();
}
function fillDesign(design) {
  const defaults = {SITE,SHOW,BUTTONS,SETTINGS,COLORS};
  for (const [section,[container,items]] of Object.entries(designFields)) {
    let parent = field(container);
    parent.replaceChildren();
    if (section === 'SITE') field('captions').replaceChildren();
    for (const [key,caption] of Object.entries(items)) {
      const value = design[section]?.[key] ?? defaults[section][key];
      const multiline = ['description','welcomeText','footerText','announcement'].includes(key);
      if (section === 'SITE' && key === 'newGames') parent = field('captions');
      const input = control(parent,caption,value,choices[key] ? 'select' : multiline ? 'textarea' : 'input');
      input.id = section+'-'+key;
      if (typeof value === 'boolean') {
        input.type = 'checkbox';
        input.checked = value;
      } else if (section === 'COLORS') {
        input.type = 'color';
        input.value = value;
      } else if (choices[key]) {
        for (const [id,name] of Object.entries(choices[key])) input.add(new Option(name,id));
        input.value = value;
      } else if (limits[key]) {
        input.type = 'number';
        [input.min,input.max] = limits[key];
        input.required = true;
      } else {
        input.maxLength = multiline ? 1200 : 150;
        input.required = !['announcement','slogan','welcomeText','welcomeTitle','description','footerText','logo1','logo2','search','windowTitle'].includes(key);
        if (!['title','description','search'].includes(key)) previewText(input);
      }
    }
  }
}
function rowActions(row) {
  function button(text,action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.onclick = action;
    row.append(button);
  }
  button('↑ Выше',()=>{ if (row.previousElementSibling) row.previousElementSibling.before(row); });
  button('↓ Ниже',()=>{ if (row.nextElementSibling) row.nextElementSibling.after(row); });
  button('Удалить',()=>{ if (confirm('Удалить эту запись?')) row.remove(); });
}
function linkRow(item) {
  const row = document.createElement('fieldset');
  const name = control(row,'Название',item.text);
  name.required = true;
  previewText(name);
  control(row,'Ссылка',item.action === 'random' ? '@random' : item.href).required = true;
  rowActions(row);
  return row;
}
function renderInbox() {
  const messages = (content.alerts || []).map(item=>({item}));
  for (const game of games) {
    if (game.alert) messages.push({game,item:game.alert});
    for (const item of game.alertHistory || []) messages.push({game,item,history:true});
  }
  messages.sort((a,b)=>Date.parse(b.item.at)-Date.parse(a.item.at));
  field('alerts').replaceChildren(...messages.map(({item,game,history})=>alertRow(item,game,history)));
}
function alertRow(item,game,history=false) {
  const row = document.createElement('fieldset');
  if (history) row.dataset.history = '1';
  if (game) row.dataset.game = game.id;
  const legend = document.createElement('legend');
  legend.textContent = game ? 'Игра • '+plainText(game.title) : 'Общее объявление';
  row.append(legend);
  const input = control(row,'Сообщение',item.text,'textarea');
  input.rows = 4;
  input.required = true;
  input.maxLength = 300;
  previewText(input);
  if (history) legend.textContent += ' · Архив';
  const label = document.createElement('label');
  const onlyAdult = document.createElement('input');
  onlyAdult.type = 'checkbox';
  onlyAdult.disabled = !!(game && isRestrictedGame(game));
  onlyAdult.checked = onlyAdult.disabled || !!item.adult;
  label.append(onlyAdult,' Только для пользователей с режимом 18+');
  row.append(label);
  row.original = item;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Удалить сообщение';
  button.onclick = () => { if (confirm('Удалить сообщение?')) row.remove(); };
  row.append(button);
  return row;
}
function newAlert(text) {
  if (!text.trim()) throw Error('Заполните текст уведомления.');
  return {id:crypto.randomUUID(),at:new Date().toISOString(),text:text.trim()};
}
function collectSection(section) {
  if (section!=='menu') {
    const values = {...content.design?.[section]};
    for (const key of Object.keys(designFields[section][1])) {
      const input = field(section+'-'+key);
      if (!input.validity.valid || (input.required && !input.value.trim())) {
        if (section==='SITE') { field('text-pick').value = input.id; showText(); }
        throw Error('Проверьте поле «'+designFields[section][1][key]+'».');
      }
      values[key] = input.type==='checkbox' ? input.checked : input.type==='number' ? input.valueAsNumber : input.value.trim();
    }
    return values;
  }
  return [...field('links').children].map(row => {
    const [name,url] = row.querySelectorAll('input');
    const text = name.value.trim(), href = url.value.trim();
    if (!text || !safeLink(href)) { refreshList('links',[...row.parentNode.children].indexOf(row)); throw Error('Проверьте адрес пункта меню «'+text+'».'); }
    if (href === '@random') return {text,href:'#',action:'random'};
    if (href === '#' || href === '#games') return {text,href,go:'all'};
    return {text,href};
  });

}
field('resetStyle').onclick = () => {
  const section = field('area').value;
  if (!confirm('Вернуть стандартные значения только этого раздела?')) return;
  const defaults = {SITE,SHOW,BUTTONS,SETTINGS,COLORS}[section];
  for (const key of Object.keys(designFields[section][1])) {
    const input = field(section+'-'+key);
    if (input.type==='checkbox') input.checked = defaults[key];
    else input.value = defaults[key];
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
};
field('addLink').onclick = () => field('links').append(linkRow({text:'',href:''}));
field('addAlert').onclick = () => field('alerts').prepend(alertRow({text:''}));
field('removeAlert').onchange = () => { if (field('removeAlert').checked) field('notifyGame').checked = false; };
field('notifyGame').onchange = () => { if (field('notifyGame').checked) field('removeAlert').checked = false; };
function gameNotice(game) {
  field('notifyGame').checked = false;
  field('removeAlert').checked = false;
  field('removeAlertLabel').hidden = !game?.alert;
  field('lastAlert').textContent = game?.alert ? 'Предыдущее сообщение: '+game.alert.text : '';
  field('gameMessage').defaultValue = field('gameMessage').value = '';
  field('notifyGame').defaultChecked = false;
  field('removeAlert').defaultChecked = false;
}

const screenBox = field('screen');
const previewFiles = new Map();
let previewSlot, draft, previewTimer, generation = 0, scrollPosition = 0;
function previewURL(file) {
  if (!previewFiles.has(file)) previewFiles.set(file,URL.createObjectURL(file));
  return previewFiles.get(file);
}
function renameVersion(game,version,name,publishing=false) {
  const other = game.versions.find(v=>v!==version && v.name===name);
  if (publishing && (!name || (other && !version.name))) {
    gamePage('files');
    throw Error('Укажите уникальное название версии.');
  }
  if (other && version.name) {
    if (publishing && !confirm('Название «'+name+'» занято. Обменять названия «'+version.name+'» и «'+name+'»? Файлы останутся на месте.')) {
      gamePage('files');
      throw Error('Обмен названиями отменён. Изменения не опубликованы.');
    }
    other.name = version.name;
  }
  version.name = name;
}
function previewCatalog() {
  const catalog = structuredClone(games);
  const game = catalog[selectedGame] || {id:'draft',versions:[]};
  if (!catalog.includes(game)) catalog.push(game);
  for (const key of ['title','description']) game[key] = field(key).value.trim() || '…';
  applyGenres(game,false);
  game.devices = selectedDevices();
  game.isNew = field('isNew').checked;
  const localCover = field('cover').files[0] || uploadedImages.get(game.cover);
  if (localCover) game.cover = previewURL(localCover);
  const version = game.versions[selectedVersion] || {file:'about:blank'};
  if (!game.versions.includes(version)) game.versions.push(version);
  renameVersion(game,version,field('name').value.trim() || '…');
  version.caption = field('caption').value;
  const announced = applyDefault(game,version);
  if (!current() || selectedVersion==='new' || hasEdits(['name','caption','html','folder','primary','title','description','genre-data','game-adult',...deviceIds,'cover','isNew','gameMessage','notifyGame','removeAlert'])) {
    applyGameAlert(game,announced,!current());
  }
  return catalog;
}
function schedulePreview() {
  clearTimeout(previewTimer);
  const id = ++generation;
  if (screenBox.hidden) return;
  field('preview-status').textContent = 'Обновление…';
  previewTimer = setTimeout(async () => {
    try {
      const snapshot = field('content').hidden ? structuredClone(content) : await saveContent(true);
      if (!field('ad-editor').hidden) {
        const pending = new Map();
        pending.preview = true;
        await readAds(snapshot,[],pending,true);
      }
      if (id!==generation) return;
      draft = {type:'io-preview',content:snapshot,catalog:field('editor').hidden ? structuredClone(games) : previewCatalog()};
      // Пока Pages собирает сайт, используем уже загруженные файлы из этой сессии.
      const local = path => uploadedImages.has(path) ? previewURL(uploadedImages.get(path)) : path;
      if (snapshot.previewGames) {
        draft.catalog = snapshot.previewGames;
        delete snapshot.previewGames;
      }
      for (const game of draft.catalog) game.cover = local(game.cover);
      for (const story of snapshot.news) story.image = local(story.image);
      for (const item of snapshot.gallery || []) item.src = local(item.src);
      snapshot.previewGallery = !field('content').hidden && field('area').value==='gallery';
      for (const group of Object.values(snapshot.ads)) {
        for (const ad of group.variants || [group]) ad.img = local(ad.img);
      }
      snapshot.previewInbox = (!field('content').hidden && field('area').value==='alerts') ||
        (!field('editor').hidden && !field('message').hidden);
      const frame = document.createElement('iframe');
      frame.title = 'Предпросмотр сайта';
      frame.src = 'index.html?preview';
      try { scrollPosition = screenBox.firstChild?.contentWindow.scrollY || 0; } catch {}
      screenBox.replaceChildren(frame);
    } catch (error) { if (id===generation) field('preview-status').textContent = error.message; }
  },400);
}
window.addEventListener('message',event=>{
  if (event.origin!==location.origin || event.source!==screenBox.firstChild?.contentWindow) return;
  if (event.data==='io-ready') event.source.postMessage(draft,location.origin);
  if (event.data==='io-rendered') {
    if (!field('ad-editor').hidden && (previewSlot || slotPicker.value==='popup')) {
      previewSlot = slotPicker.value;
      event.source.postMessage({type:'io-show-ad',slot:previewSlot},location.origin);
      previewSlot = null;
    } else event.source.scrollTo(0,scrollPosition);
    field('preview-status').textContent = field('editor').hidden ? 'Черновик текущей вкладки' : 'Черновик · новые игры запускаются после публикации';
  }
});
field('preview-toggle').onclick = () => {
  screenBox.hidden = !screenBox.hidden;
  field('preview-toggle').textContent = screenBox.hidden ? 'Показать сайт' : 'Скрыть сайт';
  if (screenBox.hidden) {
    screenBox.replaceChildren();
    field('preview-status').textContent = '';
    for (const url of previewFiles.values()) URL.revokeObjectURL(url);
    previewFiles.clear();
    draft = null;
  }
  schedulePreview();
};
field('mobile-preview').onchange = () => screenBox.classList.toggle('mobile',field('mobile-preview').checked);
for (const id of ['content','editor','ad-editor']) {
  const form = field(id);
  form.addEventListener('input',schedulePreview);
  form.addEventListener('change',schedulePreview);
  form.addEventListener('click',e=>{ if (e.target.closest('button[type=button]')) schedulePreview(); });
}

function gamePage(id) {
  for (const button of field('game-nav').children) {
    const active = button.dataset.page===id;
    button.setAttribute('aria-pressed',String(active));
    field(button.dataset.page).hidden = !active;
  }
  field('next-files').hidden = id!=='card';
}
for (const button of field('game-nav').children) button.onclick = () => gamePage(button.dataset.page);
field('next-files').onclick = () => gamePage('files');
gamePage('card');
for (const id of ['game','version']) {
  field('new-'+id).onclick = () => {
    const input = field(id);
    if (input.value!=='new') {
      input.value = 'new';
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    if (input.value==='new') field(id==='game'?'title':'name').focus();
  };
}
let coverUrl;
function showCover() {
  if (coverUrl) URL.revokeObjectURL(coverUrl);
  const file = field('cover').files[0] || uploadedImages.get(current()?.cover);
  coverUrl = file && URL.createObjectURL(file);
  const src = coverUrl || current()?.cover;
  const image = field('game-cover');
  image.hidden = !src;
  if (src) image.src = src;
  else image.removeAttribute('src');
}
field('cover').onchange = showCover;

const lists = ['links','news','alerts','gallery'];
function refreshList(id,index) {
  const rows = [...field(id).children];
  const picker = field(id+'-pick');
  const selected = Math.max(0,Math.min(index,rows.length-1));
  picker.replaceChildren(...rows.map((row,i)=>{
    const prefix = id==='alerts' && row.querySelector('input[type=checkbox]').checked ? '🔞 ' : '';
    const title = prefix+(row.dataset.game ? '🎮 ' : '')+plainText(row.querySelector('input,textarea').value.trim()).slice(0,65);
    const date = row.querySelector('.story-date')?.value;
    row.hidden = i!==selected;
    return new Option((i+1)+'. '+([date,title].filter(Boolean).join(' · ') || 'Новая запись'),i);
  }));
  if (!rows.length) picker.add(new Option('Записей пока нет',''));
  if (id==='alerts') field('empty-alerts').hidden = !!rows.length;
  picker.disabled = !rows.length;
  picker.selectedIndex = selected;
}
function showText() {
  for (const id of ['texts','captions']) {
    for (const label of field(id).children) label.hidden = label.querySelector('input,textarea').id!==field('text-pick').value;
  }
}
function showArea() {
  const id = field('area').value;
  const separate = sections[id];
  field('area-label').hidden = !!separate;
  if (!field('content').hidden) {
    for (const button of field('controls').querySelectorAll('button:not(#logout)')) {
      button.setAttribute('aria-pressed',String(button.id===(separate || 'showContent')));
    }
  }
  for (const group of field('content').querySelectorAll('[data-section]')) {
    group.disabled = group.hidden = group.dataset.section!==id;
  }
  field('resetStyle').hidden = !Object.hasOwn(designFields,id);
  field('format-help').hidden = !['news','ticker','SITE','sidebar','headings','alerts','menu','poll'].includes(id);
  field('content').querySelector('.primary').textContent = 'Опубликовать раздел «'+field('area').selectedOptions[0].dataset.title+'»';
}
function setupSections() {
  const groups = field('content').querySelectorAll('[data-section]');
  field('area').replaceChildren(...[...groups].map(group=>new Option(group.dataset.title,group.dataset.section)));
  field('area').onchange = showArea;
  field('text-pick').replaceChildren(...Object.entries(designFields.SITE[1]).map(([key,name])=>new Option(name,'SITE-'+key)));
  field('text-pick').onchange = showText;
  for (const option of field('area').options) {
    option.dataset.title = option.text;
    option.hidden = !!sections[option.value];
  }
  showArea();
  showText();
  for (const id of lists) {
    const box = field(id);
    const picker = field(id+'-pick');
    refreshList(id,0);
    picker.onchange = () => refreshList(id,picker.selectedIndex);
    box.oninput = () => refreshList(id,picker.selectedIndex);
    const add = field({links:'addLink',news:'addNews',alerts:'addAlert',gallery:'addGallery'}[id]);
    const create = add.onclick;
    add.onclick = () => {
      create();
      refreshList(id,id==='links' ? box.children.length-1 : 0);
      box.querySelector('fieldset:not([hidden]) :is(input,textarea)').focus();
    };
    box.onclick = event => {
      if (!event.target.closest('button')) return;
      const active = [...box.children].findIndex(row=>!row.hidden);
      refreshList(id,active<0 ? picker.selectedIndex : active);
    };
  }
  markSections('*');
  for (const event of ['input','change','click']) field('content').addEventListener(event,()=>markSections());
}
for (const id of ['content','editor']) {
  const form = field(id);
  form.addEventListener('invalid',event=>{
    if (event.target!==form.querySelector('input:invalid,textarea:invalid,select:invalid')) return;
    if (id==='editor') {
      const page = event.target.closest('section');
      if (page) gamePage(page.id);
    } else if (event.target.id.startsWith('SITE-')) {
      field('text-pick').value = event.target.id;
      showText();
    } else {
      const row = event.target.closest('fieldset:not([data-section])');
      if (row && lists.includes(row.parentNode.id)) refreshList(row.parentNode.id,[...row.parentNode.children].indexOf(row));
    }
  },true);
}

const savedSections = new Map();
function markSections(saved) {
  const dirty = [];
  for (const option of field('area').options) {
    const key = option.value;
    const group = field('content').querySelector('[data-section="'+key+'"]');
    const values = [...group.querySelectorAll('input,textarea,select:not([id$="-pick"])')].map(input=>{
      if (input.type==='checkbox') return input.checked;
      if (input.type==='file') return input.files[0]?.name;
      return input.value;
    });
    const snapshot = JSON.stringify(values);
    if (saved==='*' || saved===key) savedSections.set(key,snapshot);
    const changed = snapshot!==savedSections.get(key);
    if (changed) dirty.push(option.dataset.title);
    const label = (changed?'✎ ':'')+option.dataset.title;
    if (option.text!==label) option.text = label;
  }
  field('drafts').hidden = !dirty.length;
  field('drafts').textContent = '✎ Не опубликовано — '+dirty.join(', ');
}
