'use strict';
function setupSeasons(settings,show,reduceMotion) {
  const controls = document.getElementById('seasons');
  const sky = document.getElementById('weather-fx');
  if (!show.snow) { controls.hidden = true; return; }

  const buttons = [...controls.querySelectorAll('[data-season]')];
  const month = new Date().getMonth();
  const current = ['winter','spring','summer','autumn'][Math.floor(((month+1)%12)/3)];
  const random = (min,max) => min+Math.random()*(max-min);
  const layers = new Map();

  function particles(layer,kind,amount,minTime,maxTime) {
    const count = Math.ceil(amount * Math.min(1,Math.max(.45,innerWidth/1050)));
    for (let i=0;i<count;i++) {
      const holder = document.createElement('i');
      holder.className = 'particle '+kind;
      const shape = document.createElement('i');
      if (kind === 'snowflake') shape.textContent = ['❄','❅','❆'][i%3];
      const seconds = random(minTime,maxTime);
      const drift = kind === 'petal' ? random(15,35) : kind === 'rain' ? -18 :
        kind === 'leaf' ? random(-22,18) : random(-5,5);
      holder.style.left = random(Math.min(0,-drift),Math.max(100,100-drift))+'%';
      holder.style.setProperty('--dx',drift+'vw');
      holder.style.setProperty('--size',random(.55,1.25));
      holder.style.setProperty('--wind',random(2,5)+'s');
      holder.style.setProperty('--phase',-random(0,seconds)+'s');
      holder.style.animationDuration = seconds+'s';
      holder.append(shape);
      layer.append(holder);
    }
  }
  function layerFor(season) {
    const layer = document.createElement('div');
    layer.className = 'season-layer '+season;
    if (season === 'winter') particles(layer,'snowflake',settings.snowCount,11,23);
    if (season === 'spring') {
      particles(layer,'petal',31,8,17);
      particles(layer,'drop',5,6,13);
    }
    if (season === 'summer') {
      const sun = document.createElement('div');
      sun.className = 'sun';
      layer.append(sun);
      particles(layer,'glint',23,9,19);
    }
    if (season === 'autumn') {
      particles(layer,'leaf',21,9,17);
      particles(layer,'rain',43,1.3,2.3);
    }
    return layer;
  }
  function toggle(button,active) {
    const name = button.dataset.season;
    if (active && !layers.has(name)) {
      const layer = layerFor(name);
      layers.set(name,layer);
      sky.append(layer);
    } else if (!active) {
      layers.get(name)?.remove();
      layers.delete(name);
    }
    document.body.classList.toggle('has-'+name,active);
    button.setAttribute('aria-pressed',String(active));
  }
  for (const button of buttons) {
    toggle(button,settings.snowDefaultOn && button.dataset.season === current);
    button.onclick = () => {
      const hidden = document.body.classList.contains('quiet');
      if (hidden) {
        for (const other of buttons) toggle(other,false);
        document.getElementById('quiet').click();
      }
      if (reduceMotion) sky.classList.add('motion-requested');
      toggle(button,hidden || button.getAttribute('aria-pressed') !== 'true');
    };
  }
  function syncQuiet() {
    const quiet = document.body.classList.contains('quiet');
    for (const button of buttons) {
      button.setAttribute('aria-pressed',String(!quiet && layers.has(button.dataset.season)));
    }
  }
  document.addEventListener('quietchange',syncQuiet);
  syncQuiet();
}
