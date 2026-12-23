'use strict';

// Одна схема для публикации бюллетеней и подсчёта на сайте.
const Ballots = (() => {
  const repo = 'jo13337/igri-onlain';
  const issue = 2;
  const emoji = {'+1':'👍','-1':'👎',confused:'😕',eyes:'👀',laugh:'😄',hooray:'🎉',heart:'❤️',rocket:'🚀'};
  const stars = ['confused','eyes','laugh','hooray','heart'];
  const options = Object.keys(emoji);
  const starHint = stars.map((key,i)=>emoji[key]+' = '+(i+1)+'★').join(' · ');
  const api = 'https://api.github.com/repos/'+repo;
  const url = 'https://github.com/'+repo+'/issues/'+issue;
  function definitions(games,content) {
    const rows = games.map(game=>{
      const latest = game.versions.find(version=>version.file === game.defaultFile) || game.versions[0];
      return {key:'game:'+game.id,title:game.title,kind:'game',version:latest.name,genre:game.genre};
    });
    for (const article of content.news) {
      rows.push({key:'news:'+article.id,title:article.title || article.date,kind:'news',date:article.date,text:article.text});
    }
    const poll = content.poll;
    for (let i=0;i<poll.options.length;i+=options.length) {
      rows.push({key:'poll:'+poll.id+':'+i,kind:'poll',title:poll.title,offset:i,
        answers:poll.options.slice(i,i+options.length)});
    }
    return rows;
  }
  function marker(comment) {
    if (comment.user?.id !== 41898282 || comment.user.type !== 'Bot') return null;
    return /^<!-- igri-vote:([a-zA-Z0-9:_-]+) -->/.exec(comment.body)?.[1];
  }
  function count(rows,kindOfBallot) {
    const latest = new Map();
    for (const reaction of rows) {
      const {id,user,content} = reaction;
      if (!Number.isSafeInteger(user?.id) || user.type !== 'User' || !Object.hasOwn(emoji,content)) continue;
      let kind = 'opinion';
      let choice = content;
      if (kindOfBallot === 'poll' && reaction.poll) {
        const index = options.indexOf(content);
        if (index >= reaction.poll.answers.length) continue;
        kind = 'answer';
        choice = reaction.poll.offset + index;
      } else if (kindOfBallot === 'game' && stars.includes(content)) {
        kind = 'rating';
        choice = stars.indexOf(content)+1;
      } else if (kindOfBallot !== 'news' || (content !== '+1' && content !== '-1')) continue;
      const key = kind+':'+user.id;
      const time = Date.parse(reaction.created_at) || 0;
      const old = latest.get(key);
      if (!old || time > old.time || (time === old.time && id > old.id)) {
        latest.set(key,{id,time,choice,kind});
      }
    }
    const result = {likes:0,dislikes:0,scores:[0,0,0,0,0],ratings:0,average:0,answers:[],total:0};
    let sum=0;
    for (const {kind,choice} of latest.values()) {
      if (kind === 'answer') {
        result.answers[choice] = (result.answers[choice] || 0)+1;
        result.total++;
      } else if (kind === 'rating') {
        result.scores[choice-1]++;
        result.ratings++;
        sum += choice;
      } else if (choice === '+1') result.likes++;
      else result.dislikes++;
    }
    if (result.ratings) result.average = sum/result.ratings;

    return result;
  }
  return {repo,issue,api,url,stars,emoji,options,starHint,definitions,marker,count};
})();
if (typeof module !== 'undefined') module.exports = Ballots;
