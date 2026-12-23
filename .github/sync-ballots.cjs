'use strict';
const ballots = require('../ballots.js');
const definitions = ballots.definitions(require('../catalog.json'),require('../content.json'));

async function request(path,method='GET',body) {
  const response = await fetch(ballots.api + path,{
    method, headers:{ Authorization:'Bearer '+process.env.GH_TOKEN, 'Content-Type':'application/json' },
    body:body && JSON.stringify({body})
  });
  if (!response.ok) throw Error(method+' '+path+' '+response.status);
  if (response.status!==204) return response.json();
}
function plain(text) {
  return text.replace(/[#*]/g,'').replace(/\s+/g,' ').replaceAll('@','＠')
    .replaceAll('<','‹').replaceAll('>','›').replaceAll('[','［').replaceAll(']','］');
}
function describe(row) {
  const prefix = {game:'Игра',news:'Новость',poll:'Опрос'}[row.kind];
  const lines = ['<!-- igri-vote:'+row.key+' -->','### '+prefix+' • '+plain(row.title)];
  if (row.kind === 'poll') {
    row.answers.forEach((answer,i) => lines.push(ballots.emoji[ballots.options[i]]+' — '+plain(answer)));
  } else if (row.kind === 'game') {
    lines.push('Версия: '+plain(row.version)+' · '+plain(row.genre),ballots.starHint);
  } else {
    lines.push(plain(row.date)+' · '+plain(row.text).slice(0,180));
    lines.push('👍 Нравится · 👎 Не нравится');
  }
  lines.push('Нажмите на смайлик под этим сообщением и выберите реакцию.');
  return lines.join('\n\n');
}
async function sync() {
  if (process.env.GITHUB_REPOSITORY !== ballots.repo) throw Error('Неверный репозиторий');
  const path = '/issues/'+ballots.issue+'/comments';
  const comments = new Map();
  for (let page=1;;page++) {
    const batch = await request(path+'?per_page=100&page='+page);
    for (const comment of batch) {
      const key = ballots.marker(comment);
      if (key && !comments.has(key)) comments.set(key,comment);
    }
    if (batch.length<100) break;
  }
  const published = new Map();
  for (const row of definitions) {
    if (!/^[a-zA-Z0-9:_-]+$/.test(row.key)) throw Error('Некорректный идентификатор');
    const body = describe(row);
    const existing = comments.get(row.key);
    comments.delete(row.key);
    if (existing) published.set(row.key,existing);
    if (existing?.body === body) continue;
    if (existing) await request('/issues/comments/'+existing.id,'PATCH',body);
    else published.set(row.key,await request(path,'POST',body));
    console.log(row.key);
    await new Promise(resolve=>setTimeout(resolve,1200));
  }
  const snapshot = {};
  const pollRows = definitions.filter(r=>r.kind==='poll');
  for (const row of definitions) {
    const poll = row.kind==='poll';
    if (poll && row.offset) continue;
    const group = poll ? pollRows : [row];
    const ids = group.map(item=>published.get(item.key).id);
    const votes = [];
    for (const item of group) {
      const comment = published.get(item.key);
      if (comment.reactions?.total_count===0) continue;
      for (let page=1;;page++) {
        const batch = await request('/issues/comments/'+comment.id+'/reactions?per_page=100&page='+page);
        for (const vote of batch) votes.push(poll ? {...vote,poll:item} : vote);
        if (batch.length<100) break;
      }
    }
    snapshot[poll?'poll':row.key] = {rowKey:row.key,id:ids[0],ids,score:ballots.count(votes,row.kind)};
  }
  require('node:fs').writeFileSync('votes.json',JSON.stringify(snapshot)+'\n');
  for (const [key,comment] of comments) {
    if (key.startsWith('game:')) {
      await request('/issues/comments/'+comment.id,'DELETE');
      continue;
    }
    const archived = '<!-- igri-vote:'+key+' -->\n### Голосование завершено';
    if (comment.body !== archived) await request('/issues/comments/'+comment.id,'PATCH',archived);
  }
}
sync().catch(error=>{console.error(error.message);process.exitCode=1;});
