'use strict';

const portalStorage = (() => {
  const dialog = document.getElementById('cookies');
  const banner = document.getElementById('cookie-banner');
  const open = document.getElementById('cookie-open');
  const preview = parent !== window && location.search === '?preview';
  const options = [...dialog.querySelectorAll('input')];
  const memory = new Map();
  const groups = {
    io_prefs:'settings', io_device:'settings', 'io-holiday':'settings',
    io_favs:'favorites', io_visits:'history', io_recent:'history', io_last:'history',
    io_notify:'mail', io_read:'mail', io_notified:'mail', io_adult:'adult', io_popup:'ads'
  };
  function category(key) {
    if (key.startsWith('io_fold_')) return 'settings';
    if (key.startsWith('io-ad-')) return 'ads';
    if (key.startsWith('jojochess')) return 'chess';
    return groups[key];
  }
  function choice() {
    try {
      return document.cookie.split('; ').find(item=>item.startsWith('io_consent='))?.slice(11);
    } catch { return undefined; }
  }
  function allows(group) {
    return !preview && !!choice()?.split('.').includes(group);
  }
  function get(key,session=false) {
    if (allows(category(key))) {
      try { return (session ? sessionStorage : localStorage).getItem(key); } catch {}
    }
    return memory.get(key)?.value ?? null;
  }
  function set(key,value,session=false) {
    if (preview) return;
    if (allows(category(key))) {
      try {
        (session ? sessionStorage : localStorage).setItem(key,value);
        return;
      } catch {}
    }
    memory.set(key,{value,session});
  }
  function show() {
    for (const option of options) option.checked = allows(option.value);
    banner.hidden = true;
    dialog.showModal();
  }
  let firstVisit = !preview && choice() === undefined;
  banner.hidden = !firstVisit;
  open.hidden = preview;
  open.onclick = show;
  const footer = document.getElementById('footer-cookies');
  footer.hidden = preview;
  footer.onclick = show;
  if (!preview && location.hash==='#cookies') {
    show();
    history.replaceState(null,'',location.pathname+location.search);
  }
  document.getElementById('cookie-configure').onclick = show;
  document.getElementById('cookie-close').onclick = ()=>dialog.close();
  document.getElementById('cookie-accept').onclick = ()=>saveChoice('all');
  document.getElementById('cookie-reject').onclick = ()=>saveChoice('none');
  dialog.onclose = ()=>{ banner.hidden = !firstVisit; };
  dialog.querySelector('form').onsubmit = event=>{
    event.preventDefault();
    saveChoice(event.submitter?.value || 'save');
  };
  function saveChoice(mode) {
    const selected = options.filter(o=>mode==='all' || (mode==='save' && o.checked)).map(o=>o.value);
    const removed = options.filter(o=>allows(o.value) && !selected.includes(o.value)).map(o=>o.value);
    try {
      const path = new URL('.',location.href).pathname;
      document.cookie = 'io_consent=v1.'+selected.join('.')+'; Path='+path+'; Max-Age=15552000; SameSite=Lax'+
        (location.protocol==='https:' ? '; Secure' : '');
    } catch {}
    for (const name of ['localStorage','sessionStorage']) {
      try {
        const store = window[name];
        for (const key of Object.keys(store)) {
          if (removed.includes(category(key))) store.removeItem(key);
        }
      } catch {}
    }
    banner.hidden = true;
    if (dialog.open) dialog.close();
    if (!firstVisit && choice()!==undefined) {
      location.reload();
      return;
    }
    firstVisit = false;
    for (const [key,{value,session}] of memory) {
      if (allows(category(key))) set(key,value,session);
    }
    document.dispatchEvent(new Event('consentchange'));
  }
  return {get,set,allows};
})();
