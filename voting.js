'use strict';

function sharedVoting(games, content, resort) {
  const project = document.querySelector('meta[name="vote-project"]')?.content;
  const endpoint = /^[a-z0-9]{20}$/.test(project || '') ? 'https://'+project+'.supabase.co/functions/v1/votes' : '';
  const status = document.getElementById('vote-status');
  const refresh = document.getElementById('refresh-votes');
  let results = {}, busy = false, queued = false, last = 0, retry, retries = 0, waiting = false;
  function missingTargets() {
    return games.some(g=>!results['game:'+g.id]) ||
      content.news.some(n=>!results['news:'+n.id]) || !results['poll:'+content.poll.id];
  }
  const errors = new Map();
  const total = score => score.counts.reduce((sum,n)=>sum+n,0);
  const average = score => score && total(score) ?
    score.counts.reduce((sum,n,i)=>sum+n*(i+1),0)/total(score) : 0;

  function render(node) {
    const key = node.dataset.ballot;
    if (!endpoint && !isPreview) {
      node.hidden = true;
      return;
    }
    const score = results[key] || (isPreview ? {
      counts:Array(key.startsWith('game:') ? 5 : key.startsWith('news:') ? 2 : content.poll.options.length).fill(0),mine:0
    } : null);
    const count = score ? total(score) : '…';
    const open = node.querySelector('details')?.open;
    node.replaceChildren();
    function button(i,label,title) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vote-link';
      formatted(b,label);
      b.title = plainText(title);
      b.setAttribute('aria-label',b.title);
      b.setAttribute('aria-pressed',String(score?.mine===i));
      b.disabled = busy || !score || isPreview;
      b.onclick = ()=>sync(key,i);
      return b;
    }
    if (key.startsWith('poll:')) {
      const title = document.createElement('b');
      formatted(title,content.poll.title);
      node.append(title);
      content.poll.options.forEach((name,i)=>{
        const n = score?.counts[i] ?? '…';
        const percent = count>0 ? Math.round(n*100/count) : 0;
        const row = document.createElement('div');
        row.className = 'poll-row';
        const bar = document.createElement('div');
        bar.className = 'poll-bar';
        const fill = document.createElement('div');
        fill.className = 'poll-fill';
        fill.style.width = percent+'%';
        bar.append(fill);
        row.append(button(i+1,name,content.poll.button+' · '+name),' — '+n+' ('+percent+'%)',bar);
        node.append(row);
      });
      const hint = document.createElement('p');
      formatted(hint,'Всего проголосовало: '+count+(score?.mine ? '. '+content.poll.thanks : ''));
      node.append(hint);
    } else if (key.startsWith('game:')) {
      const details = document.createElement('details');
      details.className = 'score';
      details.open = !!open;
      const summary = document.createElement('summary');
      summary.textContent = (count>0 ? average(score).toLocaleString('ru-RU',{maximumFractionDigits:2})+' из 5' : score ? 'Нет оценок' : 'Оценки')+' · Голосов: '+count;
      details.append(summary);
      const stars = document.createElement('span');
      stars.className = 'vote-stars';
      for (let i=1;i<=5;i++) {
        const b = button(i,'★','Оценить на '+i+' из 5');
        b.classList.toggle('lit',i<= (score?.mine || Math.round(average(score))));
        stars.append(b);
        const row = document.createElement('div');
        row.textContent = i+'★ — '+(score?.counts[i-1] ?? '…');
        details.append(row);
      }
      node.append(details,stars);
    } else {
      const row = document.createElement('div');
      row.className = 'vote-counts';
      row.append(button(1,'👍 '+(score?.counts[0] ?? '…'),'Нравится'),
        button(2,'👎 '+(score?.counts[1] ?? '…'),'Не нравится'),'Голосов: '+count);
      node.append(row);
    }
    if (score?.mine) node.append(' ',button(0,'Снять','Снять голос с этого IP'));
    const hint = document.createElement('small');
    hint.setAttribute('role','status');
    hint.textContent = errors.get(key) || (isPreview ? 'Предпросмотр · голоса не отправляются' :
      !score && !busy && last ? (waiting ? 'Готовим голосование…' : 'Голосование временно недоступно') : '');
    node.append(hint);
  }

  function widget(key) {
    const node = document.createElement('div');
    node.dataset.ballot = key==='poll' ? 'poll:'+content.poll.id : key;
    render(node);
    return node;
  }
  async function sync(key,value) {
    if (isPreview || !endpoint) {
      refresh.disabled = true;
      status.textContent = 'Голосование временно отключено.';
      return;
    }
    if (busy) { if (!key) queued = true; return; }
    if (key && results[key]?.mine===value) return;
    clearTimeout(retry);
    busy = refresh.disabled = true;
    last = Date.now();
    status.textContent = key ? 'Сохраняем голос…' : 'Обновляем…';
    document.querySelectorAll('button.vote-link').forEach(b=>b.disabled=true);
    try {
      const response = await fetch(endpoint,{method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'origin',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({key,value}),signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw Error(String(response.status));
      const {scores} = await response.json();
      if (!scores || (key && !scores[key])) throw Error();
      const changed = games.some(g=>average(results['game:'+g.id])!==average(scores['game:'+g.id]));
      results = scores;
      waiting = missingTargets();
      if (!waiting) retries = 0;
      else if (retries++ < 3) retry = setTimeout(()=>sync(), 8000);
      errors.clear();
      if (changed) resort();
      status.textContent = key ? (value ? 'Голос учтён' : 'Голос снят') : 'Обновлено в '+new Date().toLocaleTimeString('ru-RU');
    } catch (e) {
      waiting = false;
      status.textContent = e.message==='429' ? 'Подождите пару секунд и повторите.' : 'Нет связи с голосованием. Обновите голоса.';
      if (e.message==='400') status.textContent = 'Запись обновляется. Повторите через несколько секунд.';
      if (key) errors.set(key,status.textContent);
    } finally {
      busy = refresh.disabled = false;
      document.querySelectorAll('[data-ballot]').forEach(render);
      if (queued) { queued=false; sync(); }
    }
  }
  refresh.onclick = ()=>sync();
  window.addEventListener('online',()=>sync());
  document.addEventListener('visibilitychange',()=>{if (!document.hidden && Date.now()-last>15000) sync();});
  setInterval(()=>{if (!document.hidden && Date.now()-last>25000) sync();},30000);
  return {widget,sync,updateGames(next){ games=next; retries=0; sync(); },average:g=>average(results['game:'+g.id])};
}
