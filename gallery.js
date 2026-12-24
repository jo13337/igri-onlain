'use strict';

function setupGallery(content,preview) {
  const album = document.getElementById('gallery');
  const tabs = document.getElementById('album-tabs');
  const grid = document.getElementById('album-items');
  const viewer = document.getElementById('viewer');
  const media = document.getElementById('viewer-media');
  const categories = {all:'Все',photo:'Фото',video:'Видео',screen:'Скриншоты'};
  let filter = 'all', items = [], position = 0;
  function show(index) {
    position = (index+items.length)%items.length;
    const item = items[position];
    const video = item.kind==='video';
    const node = document.createElement(video?'video':'img');
    if (video) node.controls = node.playsInline = true;
    else node.alt = item.title;
    node.src = item.src;
    media.replaceChildren(node);
    document.getElementById('viewer-title').textContent = item.title;
    document.getElementById('viewer-pos').textContent = (position+1)+' / '+items.length;
    if (!viewer.open) viewer.showModal();
  }
  document.getElementById('viewer-prev').onclick = ()=>show(position-1);
  document.getElementById('viewer-next').onclick = ()=>show(position+1);
  document.getElementById('viewer-close').onclick = ()=>viewer.close();
  viewer.onclose = ()=>media.replaceChildren();
  viewer.onkeydown = event=>{
    if (event.target.tagName==='VIDEO') return;
    if (event.key==='ArrowLeft') show(position-1);
    if (event.key==='ArrowRight') show(position+1);
  };
  function render() {
    const all = content.gallery || [];
    grid.replaceChildren();
    tabs.replaceChildren();
    for (const [kind,title] of Object.entries(categories)) {
      const subset = kind==='all' ? all : all.filter(item=>item.kind===kind);
      const button = document.createElement('button');
      button.className = 'tab'+(kind===filter?' on':'');
      button.textContent = title+' ('+subset.length+')';
      button.setAttribute('aria-pressed',String(kind===filter));
      button.onclick = ()=>{ filter = kind; render(); };
      tabs.append(button);
      if (kind===filter) items = subset;
    }
    if (!items.length) {
      const empty = document.createElement('p');
      empty.textContent = all.length ? 'В этой папке пока пусто.' : 'Здесь появятся фотографии, видео и скриншоты игроков.';
      grid.append(empty);
    }
    items.forEach((item,index)=>{
      const tile = document.createElement('button');
      const video = item.kind==='video';
      const thumb = document.createElement(video?'video':'img');
      if (video) {
        thumb.preload = 'metadata';
        thumb.muted = thumb.playsInline = true;
      } else {
        thumb.loading = 'lazy';
        thumb.alt = '';
      }
      thumb.src = item.src;
      tile.append(thumb,(video?'▶ ':'')+item.title);
      tile.onclick = ()=>show(index);
      grid.append(tile);
    });
  }
  album.ontoggle = ()=>{ if (album.open) render(); };
  document.getElementById('gallery-link').onclick = ()=>{ album.open = true; };
  album.open = location.hash==='#gallery' || (preview && content.previewGallery);
  return next=>{
    if (JSON.stringify(content.gallery)===JSON.stringify(next)) return;
    viewer.close();
    content.gallery = next;
    if (album.open) render();
  };
}
