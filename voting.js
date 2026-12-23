'use strict';

function sharedVoting(games, content, resort) {
  const {api,issue,url,emoji,options,starHint} = Ballots;
  let definitions = Ballots.definitions(games,content);
  const pollRows = definitions.filter(row=>row.kind === 'poll');
  const status = document.getElementById('vote-status');
  const refresh = document.getElementById('refresh-votes');
  const cacheKey = 'igri:github-votes:4';
  let cache = {};
  try { localStorage.removeItem('igri:github-votes:3'); } catch {}
  try { cache = JSON.parse(localStorage.getItem(cacheKey)) || {}; } catch {}
  let results = new Map();
  let loading = false;
  let lastRequest = 0;
  let pending = false;
  let retry, retries = 0, queued = false, limitedUntil = 0;
  function updateGames(next) {
    definitions = Ballots.definitions(next,content);
    const active = new Set(definitions.map(row=>row.key));
    for (const key of results.keys()) if (key.startsWith('game:') && !active.has(key)) {
      results.delete(key);
      links.delete(key);
    }
    keys = definitions.filter(row=>row.kind!=='poll' || !row.offset);
    retries = 0;
    if (loading) queued = true;
    else {
      clearTimeout(retry);
      retry = setTimeout(()=>sync(),Math.max(0,5100-(Date.now()-lastRequest)));
    }
  }
  let keys = definitions.filter(row=>row.kind!=='poll' || !row.offset);
  const keyOf = row=>row.kind==='poll' ? 'poll' : row.key;
  const links = new Map();

  async function snapshot() {
    const missing = keys.find(row=>!results.has(keyOf(row)));
    const suffix = missing ? '?new='+encodeURIComponent(missing.key)+'&t='+Math.floor(Date.now()/30000) : '';
    const response = await fetch('https://raw.githubusercontent.com/'+Ballots.repo+'/vote-data/votes.json'+suffix,
      {credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout?.(10000)});
    if (!response.ok) throw Error('snapshot');
    const data = await response.json();
    for (const row of keys) {
      const key = keyOf(row);
      const entry = data[key];
      if (entry?.rowKey!==row.key || !Number.isSafeInteger(entry.id) || !entry.score) continue;
      const old = results.get(key);
      if (!old?.checked || Date.parse(response.headers.get('last-modified'))>old.checked) results.set(key,entry);
    }
    redraw();
  }

  async function pages(path) {
    const list = [];
    for (let page=1;;page++) {
      const response = await fetch(api+path+'?per_page=100&page='+page,{
        credentials:'omit', cache:'no-cache', signal:AbortSignal.timeout?.(15000)
      });
      if (response.status===403 || response.status===429) {
        const reset = Number(response.headers.get('x-ratelimit-reset'))*1000;
        limitedUntil = reset>Date.now() ? reset : Date.now()+60000;
      }
      if (!response.ok) throw Error(String(response.status));
      const batch = await response.json();
      list.push(...batch);
      if (batch.length<100) return list;
    }
  }

  function link(id,text,hint) {
    if (!Number.isSafeInteger(id)) {
      const label = document.createElement('span');
      label.textContent = text.replace(' ↗','')+' · ждём GitHub';
      label.title = 'Ссылка появится автоматически';
      return label;
    }
    const anchor = document.createElement('a');
    anchor.href = url+(Number.isSafeInteger(id) ? '#issuecomment-'+id : '');
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.className = 'vote-link';
    anchor.textContent = text;
    anchor.title = hint+' • Открыть голосование на GitHub';
    anchor.onclick = () => { pending = true; };
    return anchor;
  }
  function render(node) {
    const key = node.dataset.ballot;
    const data = results.get(key);
    const score = data?.score;
    node.replaceChildren();
    if (key === 'poll') {
      const title = document.createElement('b');
      title.textContent = content.poll.title;
      node.append(title);
      content.poll.options.forEach((name,index) => {
        const slot = Math.floor(index/options.length);
        const symbol = emoji[options[index%options.length]];
        const count = score?.answers[index] || 0;
        const percent = score?.total ? Math.round(count*100/score.total) : 0;
        const item = document.createElement('div');
        item.className = 'poll-row';
        const answer = link(data?.ids[slot],symbol+' '+name,'Выберите '+symbol);
        item.append(answer,score ? ' — '+count+' ('+percent+'%)' : ' — …');
        const bar = document.createElement('div');
        bar.className = 'poll-bar';
        const fill = document.createElement('div');
        fill.className = 'poll-fill';
        fill.style.width = percent+'%';
        bar.append(fill);
        item.append(bar);
        node.append(item);
      });
      const hint = document.createElement('p');
      hint.textContent = 'Всего проголосовало: '+(score?.total ?? '…')+'. Нажмите на ответ и поставьте такой же смайлик в GitHub.';
      node.append(hint,link(data?.ids[0],content.poll.button+' ↗','Выберите реакцию для ответа'));
      if (score?.total) {
        const thanks = document.createElement('small');
        thanks.textContent = content.poll.thanks;
        node.append(' ',thanks);
      }
      return;
    }
    if (key.startsWith('game:')) {
      const stars = document.createElement('details');
      stars.className = 'score';
      const summary = document.createElement('summary');
      const average = score?.average || 0;
      const rating = score?.ratings ? average.toLocaleString('ru-RU',{maximumFractionDigits:2})+' из 5' : score ? 'Нет оценок' : '…';
      const icon = document.createElement('span');
      icon.className = 'score-stars';
      icon.style.setProperty('--fill',average*20+'%');
      icon.textContent = '★★★★★';
      summary.append(icon,' '+rating+' · Оценок: '+(score?.ratings ?? '…'));
      stars.append(summary);
      if (score) score.scores.forEach((count,i)=>{
        const row = document.createElement('div');
        row.textContent = emoji[Ballots.stars[i]]+' '+(i+1)+'★ — '+count;
        stars.append(row);
      });
      node.append(stars,link(data?.id || links.get(key),'Оценить ↗',starHint));
      return;
    }
    const counts = document.createElement('div');
    counts.className = 'vote-counts';
    counts.append(link(data?.id,'👍 '+(score?.likes ?? '…'),'Нравится'),
      link(data?.id,'👎 '+(score?.dislikes ?? '…'),'Не нравится'),
      'Голосов: '+(score ? score.likes+score.dislikes : '…'));
    counts.append(link(data?.id,'Голосовать ↗','Выберите 👍 или 👎'));
    node.append(counts);
  }

  function widget(key) {
    const node = document.createElement('div');
    node.dataset.ballot = key;
    render(node);
    return node;
  }
  function redraw() {
    const open = new Set([...document.querySelectorAll('[data-ballot] details[open]')].map(el=>el.parentNode.dataset.ballot+el.className));
    resort();
    for (const node of document.querySelectorAll('[data-ballot]')) {
      render(node);
      for (const details of node.querySelectorAll('details')) {
        if (open.has(node.dataset.ballot+details.className)) details.open = true;
      }
    }
  }
  function restore() {
    for (const row of definitions) {
      const key = row.kind === 'poll' ? 'poll' : row.key;
      const entry = cache[key];
      if (entry?.score && entry.rowKey === row.key) results.set(key,entry);
    }
  }
  function remember() {
    cache = Object.fromEntries(results);
    try { localStorage.setItem(cacheKey,JSON.stringify(cache)); } catch {}
  }
  async function sync(force=false) {
    if (loading || Date.now()-lastRequest < 5000) return;
    loading = true;
    lastRequest = Date.now();
    clearTimeout(retry);
    const backup = snapshot().then(()=>true,()=>false);
    refresh.disabled = true;
    status.textContent = 'Сверяем голоса…';
    try {
      if (Date.now()<limitedUntil && !force) throw Error('403');
      const comments = new Map();
      for (const comment of await pages('/issues/'+issue+'/comments')) {
        const key = Ballots.marker(comment);
        if (key && !comments.has(key)) comments.set(key,comment);
      }
      for (const [key,comment] of comments) links.set(key,comment.id);
      redraw();
      let missing = false;
      for (const row of definitions) {
        const poll = row.kind === 'poll';
        if (poll && row.offset !== 0) continue;
        const key = poll ? 'poll' : row.key;
        const group = poll ? pollRows : [row];
        const entries = group.map(item=>comments.get(item.key));
        if (entries.some(entry=>!entry)) {
          missing = true;
          continue;
        }
        const signature = JSON.stringify(entries.map(item=>[item.id,item.reactions]));
        const previous = results.get(key);
        if (!force && previous?.signature === signature && Date.now()-previous.checked<1800000) continue;
        const reactions = [];
        for (const [index,item] of entries.entries()) {
          if (item.reactions?.total_count === 0) continue;
          const batch = await pages('/issues/comments/'+item.id+'/reactions');
          for (const reaction of batch) {
            if (poll) reaction.poll = group[index];
            reactions.push(reaction);
          }
        }
        results.set(key,{id:entries[0].id,ids:entries.map(item=>item.id),rowKey:row.key,
          signature,checked:Date.now(),score:Ballots.count(reactions,row.kind)});
      }
      status.textContent = missing ? 'Новые голосования готовятся.' : 'GitHub · '+new Date().toLocaleTimeString('ru-RU');
    } catch (error) {
      status.textContent = await backup ? 'Показаны итоги из GitHub Actions.' : ['403','429'].includes(error.message) ? 'Лимит GitHub. Повторите позже.' : 'Голоса не обновились. Проверьте связь.';
    } finally {
      await backup;
      const waiting = keys.some(row=>!results.has(keyOf(row)));
      if (queued) {
        queued = false;
        retry = setTimeout(()=>sync(),Math.max(0,5100-(Date.now()-lastRequest)));
      } else if (waiting && retries++<10) {
        status.textContent = 'Готовим голосование. Ссылки обновятся автоматически.';
        retry = setTimeout(()=>sync(),15000);
      }
      if (!waiting) retries=0;
      remember();
      redraw();
      loading = false;
      setTimeout(()=>{refresh.disabled=false;},Math.max(0,5000-(Date.now()-lastRequest)));
    }
  }
  restore();
  refresh.onclick = ()=>sync(true);
  window.addEventListener('focus',()=>{
    if (!pending) return;
    pending = false;
    setTimeout(()=>sync(),Math.max(1300,5100-(Date.now()-lastRequest)));
  });
  window.addEventListener('online',()=>sync());
  setInterval(()=>{if (!document.hidden) sync();},300000);
  return {widget,sync,updateGames,average:game=>results.get('game:'+game.id)?.score.average || 0};
}
