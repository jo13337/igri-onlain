'use strict';

function gameDeletion(gameIndex,versionIndex,whole,listing) {
  if (listing.truncated) throw Error('Не удалось получить полный список файлов. Удаление отменено.');
  const next = structuredClone(games);
  const game = next[gameIndex];
  const version = game?.versions[versionIndex];
  if (!game || !whole && (!version || game.versions.length<2)) throw Error('Проверьте выбранную игру и версию.');
  if (!/^[\p{L}\p{N}_-][\p{L}\p{N}._-]*$/u.test(game.folder)) throw Error('Неизвестная папка игры.');
  const root = 'games/'+game.folder+'/';
  const paths = game.versions.map(v=>decodeURIComponent(v.file));
  if (paths.some(path=>!path.startsWith(root) || path.split('/').length<4 ||
      path.split('/').some(part=>!part || part==='.' || part==='..' || part.includes('\\')))) {
    throw Error('Файлы за пределами папок версий. Удаление отменено.');
  }
  const prefix = whole ? root : paths[versionIndex].split('/').slice(0,3).join('/')+'/';
  const cover = decodeURIComponent(game.cover || '');
  if (whole) next.splice(gameIndex,1);
  else {
    game.versions.splice(versionIndex,1);
    if (game.defaultFile===version.file) game.defaultFile = game.versions[0].file;
    if (game.alert?.versionFile===version.file) delete game.alert;
    if (cover.startsWith(prefix)) delete game.cover;
  }
  if (next.some(g=>g.versions.some(v=>decodeURIComponent(v.file).startsWith(prefix)))) {
    throw Error('Эта папка используется другой версией. Удаление отменено.');
  }
  const used = new Set([...next.map(g=>g.cover),...content.news.map(a=>a.image),
    ...Object.values(content.ads).flatMap(group=>(group.variants || [group]).map(ad=>ad.img))]
    .filter(Boolean).map(path=>decodeURIComponent(path)));
  const removed = listing.tree.filter(item=>item.type==='blob' && !used.has(item.path) &&
    (item.path.startsWith(prefix) || whole && item.path===cover && /^(covers|ads)\/[^/]+\.(png|jpe?g|webp|gif)$/i.test(cover)));
  const tree = removed.map(item=>({path:item.path,mode:item.mode || '100644',type:'blob',sha:null}));
  const data = structuredClone(content);
  const json = (path,value)=>({path,mode:'100644',type:'blob',content:JSON.stringify(value,null,2)+'\n'});
  if (whole && data.daily===game.id) {
    data.daily = '';
    tree.push(json('content.json',data));
  }
  tree.push(json('catalog.json',next));
  return {next,data,tree,removed};
}

async function deleteSelection(whole) {
  const game = current();
  const version = game?.versions[selectedVersion];
  if (!game || !whole && (!version || game.versions.length<2)) return;
  const title = whole ? 'игру «'+game.title+'»' : 'версию «'+version.name+'» игры «'+game.title+'»';
  const effects = whole ? 'Будут удалены файлы всех версий, голосование и сообщение об игре.' :
    'Файлы этой версии будут удалены. Общий рейтинг игры сохранится.';
  if (!confirm('Удалить '+title+'?\n'+effects+'\nНесохранённые правки этой игры будут потеряны.')) return;
  const listing = await api('/git/trees/'+head+'?recursive=1');
  const {next,data,tree,removed} = gameDeletion(selectedGame,selectedVersion,whole,listing);
  await commitChanges(tree,'Удаление '+(whole?'игры':'версии игры'));
  games = next;
  content = data;
  const deleted = new Set(removed.map(item=>item.path));
  images = images.filter(path=>!deleted.has(decodeURIComponent(path)));
  for (const option of document.querySelectorAll('.media-file option')) {
    if (option.value && deleted.has(decodeURIComponent(option.value))) {
      const select = option.parentNode;
      const selected = option.selected;
      option.remove();
      if (selected) select.onchange();
    }
  }
  if (whole || !games[selectedGame].alert) {
    const list = field('alerts');
    for (const row of [...list.children]) {
      if (row.dataset.game===game.id && (whole || !row.dataset.history)) row.remove();
    }
    refreshList('alerts',0);
    if (!field('area').querySelector('option[value=alerts]').text.startsWith('✎')) markSections('alerts');
  }
  dailyOptions(field('daily').value);
  if (whole && !content.daily && !field('daily').value) markSections('daily');
  options('game',games,'title','＋ Добавить игру');
  field('game').value = games.length ? Math.min(+selectedGame,games.length-1) : 'new';
  loadGame();
  gamePage(whole?'card':'files');
  return true;
}
for (const id of ['delete-game','delete-version']) {
  field(id).onclick = async event=>{
    const whole = id==='delete-game';
    const main = document.querySelector('main');
    if (main.inert) return;
    main.inert = true;
    try {
      if (!await deleteSelection(whole)) return;
      schedulePreview();
      notice(whole ? 'Игра удалена. Голосование исчезнет после обновления каталога.' : 'Версия удалена.');
      window.scrollTo(0,0);
    } catch (error) {
      notice(error.message);
      window.scrollTo(0,0);
    } finally { main.inert = false; }
  };
}

const taskKey = 'igri:admin:tasks';
let tasks = [];
let taskRevision;
let taskBusy = false;

function localTasks() {
  try {
    const list = JSON.parse(localStorage.getItem(taskKey) || '[]');
    return list.filter(item=>typeof item?.text==='string' && item.text.trim());
  } catch { return []; }
}
async function loadTasks(items) {
  if (!token || taskBusy) return false;
  const status = field('task-status');
  taskBusy = field('tasks').inert = true;
  status.textContent = items ? 'Сохраняем…' : 'Загружаем…';
  try {
    const response = await fetch('https://wyaaruqfdavgrvhbjuom.supabase.co/functions/v1/portal-data',{
      method:'POST',cache:'no-store',redirect:'error',credentials:'omit',
      headers:{'Content-Type':'application/json','X-Admin-Token':token},
      body:JSON.stringify({action:'tasks',revision:taskRevision,items}),
      signal:AbortSignal.timeout(12000)
    });
    if (response.status===409) {
      taskRevision = undefined;
      for (const button of field('task-list').querySelectorAll('button,input[type=checkbox]')) button.disabled = true;
      throw Error('Список изменился. Скопируйте свою правку и нажмите «Обновить».');
    }
    if (response.status===403) {
      tasks = [];
      taskRevision = undefined;
      renderTasks();
      throw Error('Токен администратора отклонён.');
    }
    if (!response.ok) throw Error('Не удалось синхронизировать список. Повторите попытку.');
    const data = await response.json();
    tasks = data.items;
    taskRevision = data.revision;
    renderTasks();
    status.textContent = 'Сохранено на сервере';
    return true;
  } catch (error) {
    status.textContent = error.message;
    return false;
  } finally {
    taskBusy = field('tasks').inert = false;
    field('task-form').inert = taskRevision===undefined;
    field('import-tasks').hidden = taskRevision===undefined || !localTasks().length;
  }
}
field('reload-tasks').onclick = ()=>loadTasks();
field('import-tasks').onclick = async ()=>{
  const next = [...tasks];
  for (const {text,done} of localTasks()) {
    if (!next.some(task=>task.text===text)) next.push({text,done:!!done});
  }
  if (await loadTasks(next)) {
    try { localStorage.removeItem(taskKey); } catch {}
    field('import-tasks').hidden = true;
  }
};
function renderTasks() {
  field('task-count').textContent = '('+tasks.filter(task=>!task.done).length+')';
  field('task-list').replaceChildren();
  for (const task of tasks) {
    const row = document.createElement('div');
    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = !!task.done;
    check.onchange = async () => {
      const next = tasks.map(item=>item===task ? {...item,done:check.checked} : item);
      if (!await loadTasks(next)) check.checked = task.done;
    };
    label.append(check,' '+task.text);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label','Удалить заметку '+task.text);
    remove.onclick = () => loadTasks(tasks.filter(item=>item!==task));
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = 'Изменить';
    edit.onclick = () => {
      const input = document.createElement('input');
      input.maxLength = 300;
      input.value = task.text;
      label.replaceChildren(input);
      edit.textContent = 'Сохранить';
      remove.textContent = 'Отмена';
      remove.removeAttribute('aria-label');
      remove.onclick = renderTasks;
      edit.onclick = () => {
        const text = input.value.trim();
        if (text) loadTasks(tasks.map(item=>item===task ? {...item,text} : item));
        else input.focus();
      };
      input.onkeydown = event=>{
        if (event.key==='Enter') edit.click();
        if (event.key==='Escape') renderTasks();
      };
      input.focus();
    };
    row.append(label,edit,remove);
    field('task-list').append(row);
  }
}
field('task-form').onsubmit = async event=>{
  event.preventDefault();
  const input = field('task-text');
  if (taskRevision===undefined || !input.value.trim()) return;
  if (await loadTasks([...tasks,{text:input.value.trim(),done:false}])) input.value = '';
  input.focus();
};
