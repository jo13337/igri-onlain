'use strict';

const deviceNames = {pc:'Компьютер', phone:'Телефон', vr:'VR-шлем'};
function gameDevices(game) {
  return Object.keys(deviceNames).filter(key => (game?.devices || ['pc']).includes(key));
}

// Весь пользовательский текст попадает в DOM через текстовые узлы.
function formatted(node, value) {
  node.replaceChildren();
  function append(parent, text, marks) {
    const [mark, ...rest] = marks;
    if (!mark) { parent.append(text); return; }
    const parts = text.split(mark);
    if (parts.length % 2 === 0) {
      const tail = parts.pop();
      parts[parts.length-1] += mark + tail;
    }
    parts.forEach((part,index) => {
      let child = parent;
      if (index % 2) {
        child = document.createElement(mark === '#' ? 'span' : 'b');
        if (mark === '#') child.className = 'blink';
        parent.append(child);
      }
      append(child,part,rest);
    });
  }
  append(node,String(value ?? ''),['**','#']);
}
function safeLink(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  if (url === '@random' || url.startsWith('#')) return true;
  try {
    const parsed = new URL(url,location.href);
    return ['http:','https:'].includes(parsed.protocol) && !parsed.username && !parsed.password;
  } catch { return false; }
}

function isRestrictedGame(game) {
  return /nsfw|18\s*\+/i.test(game.genre);
}

// Один URL для браузера и сервера голосования в пределах короткого интервала.
function publicDataURL(file) {
  return file+'?rev='+Math.floor(Date.now()/15000);
}

function setupInbox(catalog, content, load, save, preview=false, refreshCatalog, openGame) {
  const byId = id => document.getElementById(id);
  const toggle = byId('mail-toggle');
  const panel = byId('mail');
  const list = byId('mail-items');
  const system = byId('push-toggle');
  const status = byId('mail-status');
  const supported = !preview && 'Notification' in window && window.isSecureContext;
  let messages = [];
  let checking = false;
  let lastCheck = 0;

  function enabled() {
    return supported && Notification.permission === 'granted' && load('io_notify',false);
  }
  function label() {
    system.hidden = !supported;
    system.textContent = enabled() ? 'Отключить уведомления браузера' : 'Включить уведомления браузера';
  }
  function markRead(ids) {
    const read = new Set([...load('io_read',[]), ...ids]);
    save('io_read',Array.from(read).slice(-500));
    render();
  }
  function render() {
    const read = new Set(load('io_read',[]));
    const unread = messages.filter(item => !read.has(item.id));
    toggle.textContent = '✉ Входящие (' + unread.length + ')';
    toggle.classList.toggle('unread',!!unread.length);
    byId('read-mail').disabled = !unread.length;
    list.replaceChildren();
    if (!messages.length) list.textContent = 'Новых сообщений пока нет.';
    for (const item of messages) {
      const row = document.createElement('div');
      const link = document.createElement('a');
      link.href = item.game ? './?update=' + encodeURIComponent(item.id) + '#play=' + encodeURIComponent(item.game) : './?update=' + encodeURIComponent(item.id);
      link.textContent = item.text;
      link.onclick = event => {
        event.preventDefault();
        if (preview) return;
        markRead([item.id]);
        if (item.game && !openGame(item.game)) location.assign(link.href);
      };
      row.className = read.has(item.id) ? '' : 'unread';
      row.append(new Date(item.at).toLocaleDateString('ru-RU') + ' » ',link);
      list.append(row);
    }
    label();
  }
  async function notify(item) {
    if (!enabled()) return;
    const sent = load('io_notified',[]);
    if (sent.includes(item.id)) return;
    try {
      const note = new Notification(SITE.title,{body:item.text,tag:'igri-'+item.id});
      note.onclick = () => { window.focus(); openInbox(true); note.close(); };
      save('io_notified',[...sent,item.id].slice(-500));
    } catch {
      save('io_notify',false);
      status.textContent = 'Браузер не поддерживает системные уведомления. Откройте входящие.';
      label();
    }
  }
  function update(games, data, initial) {
    const hidden = new Set(games.filter(isRestrictedGame).map(game=>game.id));
    const next = (data.alerts || []).filter(item=>!hidden.has(item.game));
    for (const game of games) if (game.alert && !hidden.has(game.id)) next.push({...game.alert,game:game.id});
    next.sort((a,b) => Date.parse(b.at)-Date.parse(a.at));
    if (!initial && JSON.stringify(messages) === JSON.stringify(next)) return;
    const incoming = next.filter(item => !messages.some(old => old.id === item.id));
    messages = next;
    render();
    if (!initial && incoming.length) {
      status.textContent = 'Получено сообщение! Откройте входящие.';
      notify(incoming[0]);
    }
  }
  async function check() {
    if (preview || checking || Date.now()-lastCheck < 15000 || !navigator.onLine) return;
    checking = true;
    lastCheck = Date.now();
    try {
      const [games,data] = await Promise.all(['catalog.json','content.json'].map(async file => {
        const response = await fetch(publicDataURL(file),{cache:'no-cache',signal:AbortSignal.timeout?.(12000)});
        if (!response.ok) throw Error(file);
        return response.json();
      }));
      refreshCatalog(games,data);
      update(games,data,false);
    } catch { /* При обрыве связи сохраняем список до следующей проверки. */ }
    finally { checking = false; }
  }
  function openInbox(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded',String(open));
    if (open) { status.textContent = ''; check(); }
  }
  toggle.onclick = () => openInbox(panel.hidden);
  byId('read-mail').onclick = () => markRead(messages.map(item=>item.id));
  system.onclick = async () => {
    if (enabled()) save('io_notify',false);
    else {
      try {
        const permission = await Notification.requestPermission();
        save('io_notify',permission === 'granted');
        status.textContent = permission === 'granted' ? 'Уведомления включены.' : 'Разрешите уведомления в настройках браузера.';
      } catch { status.textContent = 'Уведомления недоступны в этом браузере.'; }
    }
    label();
  };
  if (preview) {
    update(catalog,content,true);
    byId('read-mail').hidden = true;
    if (content.previewInbox) openInbox(true);
    return;
  }
  window.addEventListener('storage',event => {
    if (event.key === 'io_read' || event.key === 'io_notify') render();
  });
  update(catalog,content,true);
  setInterval(check,60000);
  window.addEventListener('online',check);
  window.addEventListener('focus',check);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) check(); });
}
