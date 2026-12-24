'use strict';

// Один черновик новой игры в этом браузере. Поля входа в него не попадают.
const draftKey = 'igri:admin:new-game';
const draftPaths = new WeakMap();
const draftFields = ['title','genre-data','game-adult','description','isNew',...deviceIds,'name','caption',
  'by-link','link-site','link-url','link-window','entry','notifyGame','gameMessage'];
const draftUploads = ['html','folder','cover'];
let draftDatabase, restoringDraft = false;

function draftFiles(action,files) {
  draftDatabase ||= new Promise((resolve,reject)=>{
    const request = indexedDB.open(draftKey,1);
    request.onupgradeneeded = () => request.result.createObjectStore('attachments');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return draftDatabase.then(db=>new Promise((resolve,reject)=>{
    const transaction = db.transaction('attachments',action==='get'?'readonly':'readwrite');
    const store = transaction.objectStore('attachments');
    const request = action==='put' ? store.put(files,'game') : store[action]('game');
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  }));
}
function draftStatus(text) {
  field('game-draft').hidden = false;
  field('draft-status').textContent = text;
  field('restore-game').hidden = selectedGame==='new';
}
function clearGameDraft() {
  try { localStorage.removeItem(draftKey); } catch {}
  draftFiles('delete').catch(()=>{});
  field('game-draft').hidden = true;
}
function saveGameDraft(withFiles=false) {
  if (selectedGame!=='new' || restoringDraft) return;
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey) || '{}');
    draft.values = {};
    for (const id of draftFields) {
      const input = field(id);
      draft.values[id] = input.type==='checkbox' ? input.checked : input.value;
    }

    if (withFiles) draft.revision = draftUploads.some(id=>field(id).files.length) ? crypto.randomUUID() : '';
    localStorage.setItem(draftKey,JSON.stringify(draft));
    const saved = '✎ Черновик новой игры сохранён в этом браузере.';
    draftStatus(saved);
    if (!withFiles) return;
    if (!draft.revision) { draftFiles('delete').catch(()=>{}); return; }
    const attachments = {revision:draft.revision};
    for (const id of draftUploads) {
      const files = id==='folder' && field(id).files.length ? gameFiles().map(item=>item.file) : [...field(id).files];
      attachments[id] = files.map(file=>({file,path:draftPaths.get(file)||file.webkitRelativePath}));
    }
    draftStatus('Текст сохранён. Сохраняем файлы…');
    const finish = text=>{
      if (JSON.parse(localStorage.getItem(draftKey) || '{}').revision===draft.revision) draftStatus(text);
    };
    draftFiles('put',attachments).then(()=>finish(saved),()=>finish('Текст сохранён. После перезагрузки выберите файлы заново.'));
  } catch { draftStatus('Не удалось сохранить черновик полностью. Проверьте доступ к хранилищу браузера.'); }
}
async function restoreGameDraft() {
  let draft;
  try { draft = JSON.parse(localStorage.getItem(draftKey)); } catch { return; }
  if (!draft?.values || restoringDraft) return;
  restoringDraft = true;
  const form = field('editor');
  form.inert = true;
  try {
    field('game').value = 'new';
    loadGame();
    for (const id of draftFields) {
      const input = field(id);
      if (input.type==='checkbox') input.checked = draft.values[id];
      else input.value = draft.values[id] || '';
    }
    for (const id of ['title','description','caption','gameMessage']) field(id).refreshFormat();
    if (draft.values['genre-data']) renderGenreRows(JSON.parse(draft.values['genre-data']));
    else {
      const legacy = {genre:draft.values.genre || ''};
      field('game-adult').checked = isRestrictedGame(legacy);
      renderGenreRows(gameGenres(legacy));
    }
    showGameSource();
    refreshPrimary('new');
    gamePage('card');
    if (draft.revision) {
      const attachments = await draftFiles('get');
      if (attachments?.revision!==draft.revision) throw Error();
      for (const id of draftUploads) {
        const transfer = new DataTransfer();
        for (const {file,path} of attachments[id]) {
          transfer.items.add(file);
          if (path) draftPaths.set(file,path);
        }
        field(id).files = transfer.files;
      }
      const source = field('folder').files.length ? field('folder') : field('html');
      if (source.files.length) chooseFiles({target:source});
      if (draft.values.entry) field('entry').value = draft.values.entry;
      showCover();
    }
    draftStatus('✎ Восстановлен черновик новой игры. Проверьте его перед публикацией.');
  } catch { draftStatus('Текст восстановлен. Выберите файлы заново.'); }
  finally { restoringDraft = false; form.inert = false; }
}
field('editor').addEventListener('input',event=>{
  if (draftFields.includes(event.target.id)) saveGameDraft();
});
field('editor').addEventListener('change',event=>{
  if (draftUploads.includes(event.target.id)) saveGameDraft(true);
});
field('reset-files').addEventListener('click',()=>saveGameDraft(true));
field('restore-game').onclick = () => field('new-game').click();
field('discard-game').onclick = () => {
  if (!confirm('Удалить черновик новой игры из этого браузера?')) return;
  clearGameDraft();
  if (!current()) { loadGame(); gamePage('card'); }
};
