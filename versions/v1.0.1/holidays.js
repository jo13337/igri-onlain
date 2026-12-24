(() => {
  const party = document.getElementById('celebration');
  const canvas = party.querySelector('canvas');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clocks = [...document.querySelectorAll('.clocks time')];
  const months = [11, 0, 5];
  const zone = document.getElementById('zone');
  let active, dismissed, frame, timer;
  try { dismissed = sessionStorage.getItem('archive:v1.0.1:'+'io-holiday'); } catch {}

  function stop() {
    cancelAnimationFrame(frame);
    party.hidden = true;
    canvas.width = 0;
  }

  document.getElementById('dismiss-party').onclick = () => {
    dismissed = active;
    try { sessionStorage.setItem('archive:v1.0.1:'+'io-holiday', active); } catch {}
    stop();
  };

  function fireworks(summer, start) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const palette = summer ? ['#ff388f','#fff443','#4dff64','#ff802a','#fff','#22ffff']
      : ['#fff','#72ffff','#95baff','#ffe258','#fbbcff'];
    const pieces = Array.from({length:160}, (_, i) => ({
      x:Math.random(), y:Math.random(), speed:0.12+Math.random()*0.2,
      spin:2+Math.random()*5, size:6+Math.random()*13, color:palette[i%palette.length]
    }));
    function paint() {
      const t = (Date.now()-start)/1000;
      if (t < 0 || t >= 60) return tick();
      if (motion.matches || document.body.classList.contains('quiet')) {
        canvas.width = 0;
        return;
      }
      const w = innerWidth, h = innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0,0,w,h);
      for (let i=0; i<3; i++) {
        const cycle = t/3.6+i/3;
        const age = cycle%1, seed = Math.floor(cycle)*3+i;
        const x = w*(0.5+0.37*Math.sin(seed*8+2));
        const y = h*(0.31+0.2*Math.cos(seed*4));
        const radius = Math.min(w,h)*0.34;
        const color = palette[seed%palette.length];
        const glow = ctx.createRadialGradient(x,y,0,x,y,radius);
        glow.addColorStop(0,'white');
        glow.addColorStop(0.3,color);
        glow.addColorStop(1,'transparent');
        ctx.globalAlpha = 0.8*Math.exp(-age*10);
        ctx.fillStyle = glow;
        ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
        ctx.globalAlpha = (1-age)**2;
        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        for(let n=0;n<36;n++) {
          const angle = n*Math.PI/18+seed;
          const length = radius*Math.sqrt(age)*(n%2 ? 0.65 : 1);
          const dx = length*Math.cos(angle), dy = length*Math.sin(angle);
          const fall = summer ? 0 : radius*age*age;
          ctx.moveTo(x+dx*0.8,y+dy*0.8+fall);
          ctx.lineTo(x+dx,y+dy+fall);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const p of pieces) {
        ctx.save();
        ctx.translate(p.x*w+32*Math.sin(t*p.speed*5+p.y*20), (p.y+t*p.speed)%1*(h+50)-25);
        ctx.rotate(t*p.spin);
        ctx.fillStyle = p.color;
        if (!summer && p.size>16) {
          ctx.font = '24px serif';
          ctx.fillText('❄',0,0);
        } else ctx.fillRect(-p.size/2,-4,p.size,9*Math.cos(t*p.spin));
        ctx.restore();
      }
      frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
  }

  function tick() {
    clearTimeout(timer);
    const now = new Date();
    let event;
    clocks.forEach((clock,i) => {
      const month = months[i];
      const target = new Date(now.getFullYear(),month,1);
      if (now-target >= 60000) target.setFullYear(target.getFullYear()+1);
      else if (now>=target && month!==11) event = target;
      const seconds = Math.max(0,Math.ceil((target-now)/1000));
      const [days,h,m,s] = [seconds/86400,seconds/3600%24,seconds/60%60,seconds%60]
        .map(n=>String(Math.floor(n)).padStart(2,'0'));
      clock.dateTime = 'PT'+seconds+'S';
      clock.textContent = days+' д. '+h+':'+m+':'+s;
    });
    const key = event && String(+event);
    if (key !== active) {
      stop();
      active = key;
      if (event && key !== dismissed) {
        const summer = event.getMonth()===5;
        party.className = summer ? 'june' : 'january';
        party.querySelector('strong').textContent = summer ? 'С ПЕРВЫМ ДНЕМ ЛЕТА!!!' : 'С НОВЫМ ГОДОМ!!!';
        party.querySelector('span').textContent = summer ? '🌴 ☀ 🌊 🍉 🌴' : '❄ 🎄 '+now.getFullYear()+' 🎄 ❄';
        document.getElementById('popup-bg').style.display = 'none';
        party.hidden = false;
        fireworks(summer,+event);
      }
    }
    timer = setTimeout(tick,1000-Date.now()%1000);
  }
  function refresh() {
    zone.textContent = Intl.DateTimeFormat().resolvedOptions().timeZone;
    tick();
  }
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  refresh();
})();
