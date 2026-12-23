
/* Встроенные аудио: тема босса (Riversmelt — Evil Morty) и звук ZA WARUDO */
const BGM_SRC = "bgm.mp3";
const KC_VID_SRC = "kc_vid.mp4";
const ZW_SRC = "zw.mp3";
'use strict';
/* ==========================================================================
   1. ЧИСТЫЕ ПРАВИЛА ШАХМАТ (без DOM) — тестируются отдельно
   ========================================================================== */
// <PURE>
const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };
const opp = c => (c === 'w' ? 'b' : 'w');
const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const sqName = i => (i < 0 || i > 63 ? '??' : 'abcdefgh'[i & 7] + (8 - (i >> 3)));
const dist = (a, b) => (a < 0 || b < 0 ? Infinity : Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7))));
const blocks = it => it === 'stone' || it === 'wood';
/* Зоны-ловушки 2×2 (Super Fly): FLY — список левых верхних клеток. Войти можно, выйти нельзя. */
let FLY = [];
const flyZone = sq => { const r = sq >> 3, c = sq & 7;
  for (let k = 0; k < FLY.length; k++) { const a = FLY[k], ar = a >> 3, ac = a & 7; if (r >= ar && r <= ar + 1 && c >= ac && c <= ac + 1) return k; }
  return -1; };
const flyOk = (from, to) => { const z = flyZone(from); return z < 0 || flyZone(to) === z; };
const START = [
  'bR','bN','bB','bQ','bK','bB','bN','bR', 'bP','bP','bP','bP','bP','bP','bP','bP',
  ...Array(32).fill(null),
  'wP','wP','wP','wP','wP','wP','wP','wP', 'wR','wN','wB','wQ','wK','wB','wN','wR'
];
const KN = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const ORTHO = [[-1,0],[1,0],[0,-1],[0,1]];
const DIAG = [[-1,-1],[-1,1],[1,-1],[1,1]];

function findKing(board, color) { return board.indexOf(color + 'K'); }

function attacked(board, items, sq, by) {
  const tr = sq >> 3, tc = sq & 7;
  const pr = tr - (by === 'w' ? -1 : 1);
  for (const dc of [-1, 1]) if (inB(pr, tc + dc) && board[pr * 8 + tc + dc] === by + 'P' && flyOk(pr * 8 + tc + dc, sq)) return true;
  for (const [dr, dc] of KN) { const r = tr + dr, c = tc + dc; if (inB(r, c) && board[r * 8 + c] === by + 'N' && flyOk(r * 8 + c, sq)) return true; }
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue; const r = tr + dr, c = tc + dc;
    if (inB(r, c) && board[r * 8 + c] === by + 'K' && flyOk(r * 8 + c, sq)) return true;
  }
  const ray = (dirs, a, b) => {
    for (const [dr, dc] of dirs) {
      let r = tr + dr, c = tc + dc;
      while (inB(r, c)) {
        const i = r * 8 + c, pc = board[i];
        if (pc) { if (pc[0] === by && (pc[1] === a || pc[1] === b) && flyOk(i, sq)) return true; break; }
        if (blocks(items[i]) || flyZone(i) >= 0) break;
        r += dr; c += dc;
      }
    }
    return false;
  };
  return ray(ORTHO, 'R', 'Q') || ray(DIAG, 'B', 'Q');
}
function inCheck(board, items, color) {
  const k = findKing(board, color);
  return k !== -1 && attacked(board, items, k, opp(color));
}

function pseudo(board, items, from, castle, ep) {
  const out = pseudoBase(board, items, from, castle, ep), z = flyZone(from);
  return z < 0 ? out : out.filter(m => flyZone(m.to) === z);
}
function pseudoBase(board, items, from, castle, ep) {
  const pc = board[from]; if (!pc) return [];
  const color = pc[0], type = pc[1], r = from >> 3, c = from & 7, out = [];
  if (type === 'P') {
    const dir = color === 'w' ? -1 : 1, start = color === 'w' ? 6 : 1, promoRow = color === 'w' ? 0 : 7;
    const r1 = r + dir;
    if (inB(r1, c)) {
      const s1 = r1 * 8 + c;
      if (!board[s1] && items[s1] !== 'stone') {
        out.push({ from, to: s1, isPromo: r1 === promoRow });
        const r2 = r + dir * 2, s2 = r2 * 8 + c;
        if (r === start && items[s1] !== 'wood' && !board[s2] && items[s2] !== 'stone') out.push({ from, to: s2, dbl: true });
      }
    }
    for (const dc of [-1, 1]) {
      if (!inB(r1, c + dc)) continue;
      const t = r1 * 8 + c + dc;
      if (items[t] === 'stone') continue;
      if (board[t] && board[t][0] !== color) out.push({ from, to: t, isPromo: r1 === promoRow });
      else if (!board[t] && items[t] === 'wood') out.push({ from, to: t, isPromo: r1 === promoRow });
      else if (t === ep && ep !== -1) out.push({ from, to: t, enPassant: true });
    }
    return out;
  }
  if (type === 'N' || type === 'K') {
    const jumps = type === 'N' ? KN : [...ORTHO, ...DIAG];
    for (const [dr, dc] of jumps) {
      const nr = r + dr, nc = c + dc; if (!inB(nr, nc)) continue;
      const t = nr * 8 + nc;
      if (items[t] === 'stone') continue;
      if (!board[t] || board[t][0] !== color) out.push({ from, to: t });
    }
    if (type === 'K') {
      const enemy = opp(color), row = color === 'w' ? 7 : 0, h = row * 8;
      if (from === h + 4 && !attacked(board, items, from, enemy)) {
        const free = (...s) => s.every(x => !board[h + x] && !blocks(items[h + x]));
        const safe = (...s) => s.every(x => !attacked(board, items, h + x, enemy));
        if (castle[color + 'K'] && board[h + 7] === color + 'R' && free(5, 6) && safe(5, 6)) out.push({ from, to: h + 6, castle: 'K' });
        if (castle[color + 'Q'] && board[h] === color + 'R' && free(1, 2, 3) && safe(2, 3)) out.push({ from, to: h + 2, castle: 'Q' });
      }
    }
    return out;
  }
  const dirs = type === 'R' ? ORTHO : type === 'B' ? DIAG : [...ORTHO, ...DIAG];
  for (const [dr, dc] of dirs) {
    let nr = r + dr, nc = c + dc;
    while (inB(nr, nc)) {
      const t = nr * 8 + nc, it = items[t];
      if (it === 'stone') break;
      if (board[t]) { if (board[t][0] !== color) out.push({ from, to: t }); break; }
      out.push({ from, to: t });
      if (it === 'wood' || flyZone(t) >= 0) break;
      nr += dr; nc += dc;
    }
  }
  return out;
}

function applyMove(board, m, promo) {
  const nb = board.slice(), pc = nb[m.from], color = pc[0];
  if (m.enPassant) nb[color === 'w' ? m.to + 8 : m.to - 8] = null;
  if (m.castle) {
    const h = (color === 'w' ? 7 : 0) * 8;
    if (m.castle === 'K') { nb[h + 5] = color + 'R'; nb[h + 7] = null; } else { nb[h + 3] = color + 'R'; nb[h] = null; }
  }
  nb[m.to] = m.isPromo ? (promo || color + 'Q') : pc;
  nb[m.from] = null;
  return nb;
}
function nextCastle(c, pc, from, to) {
  const n = { ...c };
  if (pc === 'wK') n.wK = n.wQ = false;
  if (pc === 'bK') n.bK = n.bQ = false;
  if (from === 63 || to === 63) n.wK = false;
  if (from === 56 || to === 56) n.wQ = false;
  if (from === 7 || to === 7) n.bK = false;
  if (from === 0 || to === 0) n.bQ = false;
  return n;
}
function nextEp(m, color) { return m.dbl ? (color === 'w' ? m.from - 8 : m.from + 8) : -1; }

function legalFrom(board, items, from, castle, ep) {
  const pc = board[from]; if (!pc) return [];
  const color = pc[0], out = [];
  for (const m of pseudo(board, items, from, castle, ep)) {
    const nb = applyMove(board, m), ni = items.slice();
    if (ni[m.to] === 'wood') ni[m.to] = null;
    if (!inCheck(nb, ni, color)) out.push(m);
  }
  return out;
}
function legalAll(board, items, color, castle, ep, frozenSq = -1) {
  const out = [];
  for (let i = 0; i < 64; i++) {
    if (board[i] && board[i][0] === color && i !== frozenSq) for (const m of legalFrom(board, items, i, castle, ep)) out.push(m);
  }
  return out;
}

/* ---- ИИ: negamax + alpha-beta ---- */
function evalWhite(board) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const pc = board[i]; if (!pc) continue;
    const t = pc[1], r = i >> 3, c = i & 7;
    let v = VAL[t] || 0;
    if (t === 'N' || t === 'B') v += ((3.5 - Math.abs(3.5 - r)) + (3.5 - Math.abs(3.5 - c))) * 5;
    if (t === 'P') v += (pc[0] === 'w' ? 6 - r : r - 1) * 6 + ((3.5 - Math.abs(3.5 - c)) * 3);
    s += pc[0] === 'w' ? v : -v;
  }
  return s;
}
function simMove(board, items, m, promo) {
  const nb = applyMove(board, m, promo), ni = items.slice(), it = ni[m.to];
  ni[m.to] = null;
  if (it === 'powder' && nb[m.to] && nb[m.to][1] !== 'K') nb[m.to] = null;
  return [nb, ni, it];
}
function orderMoves(board, moves) {
  return moves.map(m => {
    const v = board[m.to] ? VAL[board[m.to][1]] * 10 - VAL[board[m.from][1]] / 10 : 0;
    return [v + (m.isPromo ? 8000 : 0), m];
  }).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
function negamax(board, items, color, depth, alpha, beta, castle) {
  if (depth === 0) { const e = evalWhite(board); return color === 'w' ? e : -e; }
  const moves = legalAll(board, items, color, castle, -1);
  if (!moves.length) return inCheck(board, items, color) ? -90000 - depth : 0;
  let best = -Infinity;
  for (const m of orderMoves(board, moves)) {
    const [nb, ni] = simMove(board, items, m);
    const sc = -negamax(nb, ni, opp(color), depth - 1, -beta, -alpha, castle);
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
const ITEM_AI = { gold: 45, diamond: 40, clock: 45, heart: 40, scope: 40, iron: -70, powder: -120 };
function aiPick(board, items, color, level, castle, ep, frozenSq) {
  const moves = legalAll(board, items, color, castle, ep, frozenSq);
  if (!moves.length) return null;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  if (level <= 1) {
    const safe = moves.filter(m => items[m.to] !== 'powder' && items[m.to] !== 'iron');
    const pool = safe.length ? safe : moves;
    const caps = pool.filter(m => board[m.to]);
    return Math.random() < 0.6 && caps.length ? pick(caps) : pick(pool);
  }
  const depth = level >= 3 ? 3 : 2;
  let bestScore = -Infinity, bests = [];
  for (const m of orderMoves(board, moves)) {
    const [nb, ni, it] = simMove(board, items, m);
    let sc = -negamax(nb, ni, opp(color), depth - 1, -Infinity, Infinity, castle);
    sc += ITEM_AI[it] || 0;
    if (sc > bestScore + 3) { bestScore = sc; bests = [m]; } else if (Math.abs(sc - bestScore) <= 3) bests.push(m);
  }
  return pick(bests);
}
// </PURE>

/* ==========================================================================
   2. КОНСТАНТЫ ИГРЫ: ресурсы, рецепты
   ========================================================================== */
const GLYPH = { P: '♟', N: '♞', B: '♝', R: '♜', Q: '♛', K: '♚' };
const glyph = pc => GLYPH[pc[1]] + '︎';
const ITEMS = {
  wood:    { ico: '🪵', name: 'Дерево',      place: true, desc: 'Баррикада: перекрывает луч, но любая фигура может её срубить' },
  stone:   { ico: '🪨', name: 'Камень',      place: true, desc: 'Стена: непроходима для всех, кроме прыжка коня' },
  iron:    { ico: '⛓️', name: 'Железо',      place: true, desc: 'Капкан: замораживает (❄️) наступившую фигуру на 1 ход' },
  gold:    { ico: '🪙', name: 'Золото',      place: true, desc: 'Жила: при подборе даёт случайный ресурс' },
  diamond: { ico: '💎', name: 'Алмаз',       place: true, desc: 'Ускорение: −2 к перезарядке способностей' },
  powder:  { ico: '🧨', name: 'Порох',       place: true, desc: 'Мина: уничтожает наступившую фигуру (кроме короля)' },
  clock:   { ico: '⏱️', name: 'Хроно-ядро',  place: true, desc: 'Сбрасывает перезарядку The World и Mandom' },
  heart:   { ico: '💖', name: 'Душа стенда', place: true, desc: 'Перезаряжает Killer Queen и Death Thirteen, лечит босса' },
  scope:   { ico: '🔭', name: 'Прицел',      place: true, desc: 'Фигура становится снайпером, +1 патрон АВП' },
  awp:       { ico: '🔫', name: 'АВП',              use: 'awp',    desc: 'Использовать: +1 патрон Manhattan Transfer' },
  bomb:      { ico: '💣', name: 'Заряд KQ',         use: 'bomb',   desc: 'Использовать: перезаряжает Killer Queen' },
  potion:    { ico: '🧪', name: 'Эликсир КД',       use: 'potion', desc: 'Использовать: обнуляет все перезарядки' },
  portalgun: { ico: '🌀', name: 'Портальная пушка', use: 'portal', desc: 'Телепортирует вашу фигуру на пустую клетку и делает её Боссом (4 HP + 3 силы)' },
  arrow:     { ico: '🏹', name: 'Странная стрела Бизаррини', use: 'arrow', desc: 'Использовать: пронзите свою фигуру — она пробудит случайный стенд (из игры или новый)' }
};
const RECIPES = [
  { out: 'awp',       grid: [null,'scope',null,'iron','iron','powder',null,'wood',null],   hint: 'Снайперская винтовка' },
  { out: 'bomb',      grid: [null,'powder',null,'powder','heart','powder',null,'iron',null], hint: 'Заряд Killer Queen' },
  { out: 'potion',    grid: [null,'diamond',null,'gold','clock','gold',null,'stone',null],  hint: 'Сброс всех КД' },
  { out: 'portalgun', grid: [null,'diamond',null,'clock','heart','diamond',null,'iron',null], hint: 'Рик и Морти: фигура → Босс' },
  { out: 'arrow',     grid: [null,'iron','diamond',null,'wood','iron','heart',null,null],  hint: 'Странная стрела Бизаррини: даёт стенд фигуре' }
];
const LOOT_POOL = ['wood', 'stone', 'iron', 'powder', 'diamond', 'clock', 'heart', 'scope'];

/* ==========================================================================
   3. АУДИО
   ========================================================================== */
const $ = id => document.getElementById(id);
const Snd = (() => {
  let ctx = null, zwAudio = null;
  const on = () => $('sound').checked;
  const ac = () => {
    if (!on()) return null;
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  function tone({ f, f2, d = .1, v = .2, type = 'sine', at = 0 }) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .012);
    g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .03);
  }
  function noise({ d = .4, v = .4, f, f2, type = 'lowpass', at = 0, q = 1 }) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + at, len = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0); for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(t); s.stop(t + d + .02);
  }
  function say(text, lang = 'ja-JP', pitch = 1, rate = 1.05) {
    if (!on() || !$('voice').checked || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang; u.pitch = pitch; u.rate = rate; u.volume = .9;
      const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(lang.slice(0, 2)));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { /* озвучка необязательна */ }
  }
  const arp = (notes, o = {}) => notes.forEach((f, i) => tone({ f, d: o.d || .18, v: o.v || .2, type: o.type || 'triangle', at: i * (o.step || .09) }));
  return {
    select: () => tone({ f: 540, f2: 720, d: .05, v: .08 }),
    move:   () => tone({ f: 220, f2: 95, d: .09, v: .22, type: 'triangle' }),
    capture:() => tone({ f: 165, f2: 42, d: .14, v: .28, type: 'sawtooth' }),
    rock:   () => tone({ f: 140, f2: 48, d: .15, v: .3, type: 'triangle' }),
    hit:    () => tone({ f: 300, f2: 90, d: .25, v: .3, type: 'square' }),
    freeze: () => arp([1320, 1760, 2093], { d: .18, step: .03, v: .13, type: 'sine' }),
    craft:  () => arp([587, 880], { d: .25, v: .2 }),
    admin:  () => { tone({ f: 440, d: .06, v: .12 }); tone({ f: 660, d: .1, v: .12, at: .06 }); },
    click:  () => { tone({ f: 1200, d: .035, v: .15, type: 'square' }); tone({ f: 1650, d: .035, v: .15, type: 'square', at: .07 }); },
    awp:    () => noise({ d: .7, v: .55, f: 900, f2: 150, type: 'bandpass' }),
    boom()  { say('キラークイーン！スイッチオン！', 'ja-JP', .95, 1.08); this.click(); noise({ d: .9, v: .6, f: 650, f2: 60, at: .12 }); },
    mineBoom() { noise({ d: .7, v: .5, f: 650, f2: 60 }); },
    zawarudo() { if (!on()) return;
      try { if (zwAudio) { zwAudio.pause(); } zwAudio = new Audio(ZW_SRC); zwAudio.volume = .9; zwAudio.play().catch(() => {}); } catch (e) { /* звук необязателен */ } },
    resume() { say('そして時は動き出す', 'ja-JP', .85, 1); tone({ f: 42, f2: 360, d: .45, v: .26, type: 'sawtooth' }); },
    mandom() { say('マンダム！六秒の世界！', 'ja-JP', .85, 1); tone({ f: 180, f2: 880, d: .25, v: .22 }); tone({ f: 880, f2: 440, d: .2, v: .2, at: .25 }); },
    kc()     { say('キング・クリムゾン！時間を消し飛ばした！', 'ja-JP', .72, 1.08); },
    fly()    { noise({ d: .55, v: .45, f: 3400, f2: 300, type: 'bandpass', q: 3 }); tone({ f: 95, f2: 55, d: .5, v: .3, type: 'sawtooth' });
      tone({ f: 880, f2: 660, d: .35, v: .1, type: 'triangle', at: .25 }); tone({ f: 1320, f2: 990, d: .3, v: .08, type: 'triangle', at: .32 }); },
    flyFall() { noise({ d: .35, v: .25, f: 900, f2: 200, type: 'bandpass', q: 2 });
      noise({ d: 1, v: .75, f: 700, f2: 40, at: .5 }); tone({ f: 75, f2: 26, d: .9, v: .5, type: 'sine', at: .5 }); tone({ f: 200, f2: 60, d: .5, v: .25, type: 'sawtooth', at: .5 }); },
    arrow()  { arp([392, 523, 784, 1175], { d: .2, step: .07, v: .18, type: 'sawtooth' }); noise({ d: .3, v: .3, f: 3200, f2: 500, type: 'bandpass', q: 2 }); },
    ora()    { say('オラオラオラオラ！', 'ja-JP', .8, 1.3); tone({ f: 260, f2: 90, d: .12, v: .26, type: 'square' }); tone({ f: 300, f2: 100, d: .12, v: .26, type: 'square', at: .1 }); },
    dream()  { arp([587, 784, 659, 587, 494], { d: .2, step: .17, v: .22 }); say('ラリホー！デスサーティーン！', 'ja-JP', 1.48, 1.05); },
    foresight() { arp([587, 740, 880, 1109, 988, 880, 740, 659, 587, 740, 880, 1175], { d: .12, step: .09, v: .18 }); },
    acShot(w) { w === 0 ? noise({ d: .12, v: .3, f: 1800, f2: 400, type: 'bandpass' }) : tone({ f: w === 1 ? 190 : 110, f2: 40, d: w === 1 ? .2 : .4, v: .35, type: 'square' }); },
    acBoom(w) { noise({ d: [.25, .6, 1.4][w], v: [.25, .45, .75][w], f: [1200, 700, 500][w], f2: 40 }); if (w === 2) tone({ f: 70, f2: 24, d: 1.1, v: .5 }); },
    portal() { say('Wubba Lubba Dub-Dub!', 'en-US', 1.15, 1.15);
      tone({ f: 240, f2: 1180, d: .28, v: .24 }); tone({ f: 1180, f2: 360, d: .28, v: .22, at: .28 }); }
  };
})();

/* Музыка босса: синтез-секвенсор или свой файл */
const BGM = (() => {
  const mel = [587.33,659.25,698.46,659.25,587.33,523.25,587.33,440,466.16,523.25,587.33,523.25,466.16,440,392,440];
  const bass = [146.83,146.83,146.83,146.83,130.81,130.81,130.81,110,116.54,116.54,116.54,116.54,98,98,110,110];
  let ctx = null, timer = null, step = 0, playing = false, held = false, custom = new Audio(BGM_SRC);
  custom.loop = true; custom.volume = .7;
  const ui = () => { const b = $('bgmBtn'); b.classList.toggle('on', playing); b.textContent = playing ? '😈 Трек: ВКЛ' : '😈 Трек'; };
  function tick() {
    if (!playing || held || custom || !$('sound').checked) return;
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); }
    if (!ctx) return; if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime, i = step++ % mel.length;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1650;
    const mg = ctx.createGain(); mg.gain.setValueAtTime(.001, t); mg.gain.linearRampToValueAtTime(.09, t + .02); mg.gain.exponentialRampToValueAtTime(.001, t + .23);
    [['sawtooth', mel[i]], ['triangle', mel[i] * 2]].forEach(([ty, f]) => { const o = ctx.createOscillator(); o.type = ty; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + .24); });
    lp.connect(mg); mg.connect(ctx.destination);
    const bo = ctx.createOscillator(), bg = ctx.createGain(); bo.type = 'triangle'; bo.frequency.value = bass[i];
    bg.gain.setValueAtTime(.001, t); bg.gain.linearRampToValueAtTime(.12, t + .015); bg.gain.exponentialRampToValueAtTime(.001, t + .22);
    bo.connect(bg); bg.connect(ctx.destination); bo.start(t); bo.stop(t + .23);
  }
  return {
    start() { playing = true;
      if (custom) { custom.currentTime = 0; if ($('sound').checked && !held) custom.play().catch(() => {}); }
      else if (!timer) { step = 0; tick(); timer = setInterval(tick, 240); }
      ui(); },
    stop() { playing = false; if (timer) { clearInterval(timer); timer = null; } if (custom) custom.pause(); ui(); },
    toggle() { playing ? this.stop() : this.start(); },
    isOn: () => playing,
    hold(on) { held = on; if (!custom) return; if (on) custom.pause(); else if (playing && $('sound').checked) custom.play().catch(() => {}); },
    setFile(file) { if (custom) custom.pause(); custom = new Audio(URL.createObjectURL(file)); custom.loop = true; custom.volume = .7; this.stop(); this.start(); }
  };
})();

/* ==========================================================================
   4. СОСТОЯНИЕ
   ========================================================================== */
const newAb = sniper => ({ mg: 0, ts: 0, tsOn: false, md: 0, kc: 0, fs: 0, sf: 0, ammo: 3, sniper, d13Used: false, kqUsed: false, kqHolder: -1, kqBomb: -1, st: [] });
const newInv = () => ({ wood: 0, stone: 0, iron: 0, powder: 0, gold: 0, diamond: 0, clock: 0, heart: 0, scope: 0 });
/* кошелёк и снаряжение для Dust2: живут в пределах одной шахматной партии, у каждого цвета свои */
const newCs = () => ({ money: 800, primary: null, pistol: 'glock', armor: 0 });
const S = { flipped: false };
const el = { board: $('board') };
async function getChessStorage() {
  try { return window.localStorage; } catch { /* Запуск в изолированном плеере. */ }
  const values = {};
  const {port1, port2} = new MessageChannel();
  if (window.parent !== window) {
    await new Promise(resolve => {
      const timeout = setTimeout(resolve, 1500);
      port1.onmessage = ({data}) => {
        clearTimeout(timeout);
        Object.assign(values, data);
        resolve();
      };
      window.parent.postMessage('jojochess-storage', location.origin, [port2]);
    });
  }
  return {
    getItem(key) { return values[key] ?? null; },
    setItem(key, value) {
      values[key] = String(value);
      port1.postMessage({key, value: values[key]});
    }
  };
}
let chessStorage;
const prefs = {
  load() { try { return JSON.parse(chessStorage.getItem('jojochess') || '{}'); } catch (e) { return {}; } },
  save() { try { chessStorage.setItem('jojochess', JSON.stringify({
    mode: $('mode').value, side: $('side').value, level: $('level').value, sound: $('sound').checked, voice: $('voice').checked })); } catch (e) { /* no-op */ } }
};

function resetState() {
  Object.assign(S, {
    board: START.slice(), items: Array(64).fill(null), turn: 'w', sel: -1, last: [-1, -1],
    castle: { wK: true, wQ: true, bK: true, bQ: true }, ep: -1, frozen: { w: -1, b: -1 },
    captured: { w: [], b: [] }, moves: [], hist: [], over: null, bonus: null,
    dream: { owner: null, plies: 0 }, boss: { w: null, b: null },
    fly: [], flyDelay: 0, cs: { w: newCs(), b: newCs() }, ab: { w: newAb(52), b: newAb(12) }, inv: { w: newInv(), b: newInv() }, craft: { w: Array(9).fill(null), b: Array(9).fill(null) },
    selItem: null, placed: false, mode: null, portalFrom: -1, predict: null, plan: null, promo: null,
    note: '', noteKind: '', aiTimer: null, aiX: { n: 0, acts: 0, done: {}, acReady: 6, acUses: 0, log: [] }
  });
}

/* --- удобные геттеры --- */
const isAi = () => $('mode').value === 'ai';
const humanSide = () => $('side').value;
const isHumanTurn = () => !isAi() || S.turn === humanSide();
const viewSide = () => (isAi() ? humanSide() : S.turn);        // чей инвентарь и способности показываем
const dreamLocked = c => !!S.dream.owner && S.dream.plies > 0 && c !== S.dream.owner;
const canAct = () => !S.over && !S.promo && isHumanTurn() && !dreamLocked(S.turn);
const bossAt = sq => (['w', 'b'].find(c => S.boss[c] && S.boss[c].sq === sq) || null);

function setNote(msg, kind = '') { S.note = msg; S.noteKind = kind; }

/* ==========================================================================
   5. ПРИВЯЗКИ (снайпер, KQ, босс, заморозка) И УБИЙСТВО ФИГУР
   ========================================================================== */
function moveTags(from, to) {
  for (const c of ['w', 'b']) {
    const a = S.ab[c];
    if (a.sniper === from) a.sniper = to;
    if (a.kqHolder === from) a.kqHolder = to;
    if (a.kqBomb === from) a.kqBomb = to;
    a.st.forEach(s => { if (s.sq === from) s.sq = to; });
    if (S.boss[c] && S.boss[c].sq === from) S.boss[c].sq = to;
    if (S.frozen[c] === from) S.frozen[c] = to;
  }
}
function swapTags(a, b) { moveTags(a, 64); moveTags(b, a); moveTags(64, b); }
function dropTags(sq) {
  for (const c of ['w', 'b']) {
    const a = S.ab[c];
    if (a.sniper === sq) a.sniper = -1;
    if (a.kqHolder === sq) { a.kqHolder = -1; a.kqBomb = -1; }
    if (a.kqBomb === sq) a.kqBomb = -1;
    a.st = a.st.filter(s => s.sq !== sq);
    if (S.frozen[c] === sq) S.frozen[c] = -1;
    if (S.boss[c] && S.boss[c].sq === sq) { S.boss[c] = null; if (!S.boss.w && !S.boss.b) BGM.stop(); }
  }
}
function killAt(sq, killer) {
  const pc = S.board[sq]; if (!pc) return;
  S.captured[killer].push(pc); dropTags(sq); S.board[sq] = null;
}
/* Урон по клетке: босс с HP > урона выживает. 'hurt' | 'killed' | 'none' */
function strike(sq, dmg, src, killer) {
  if (!S.board[sq]) return 'none';
  const bc = bossAt(sq);
  if (bc) {
    const b = S.boss[bc]; b.hp -= dmg;
    if (b.hp > 0) { Snd.hit(); setNote(`🛡️ ${src}: Босс на ${sqName(sq)} выдержал удар! Осталось ${b.hp}/${b.max} HP.`, 'good'); return 'hurt'; }
  }
  killAt(sq, killer); return 'killed';
}
function makeBoss(color, sq) {
  S.boss[color] = { sq, hp: 4, max: 4, rift: 0, swap: 0, nova: 0 };
  BGM.start();
}

/* ==========================================================================
   6. СНИМКИ ДЛЯ MANDOM И ОТКАТА СПОСОБНОСТЕЙ
   ========================================================================== */
function invTotals() {
  const out = {};
  for (const c of ['w', 'b']) {
    out[c] = { ...S.inv[c] };
    for (const id of S.craft[c]) if (id) out[c][id] = (out[c][id] || 0) + 1;
  }
  return out;
}
function snap() {
  return JSON.stringify({
    board: S.board, items: S.items, turn: S.turn, castle: S.castle, ep: S.ep, frozen: S.frozen, captured: S.captured,
    moves: S.moves, last: S.last, dream: S.dream, boss: S.boss, fly: S.fly, inv: invTotals(),
    tags: ['w', 'b'].map(c => [S.ab[c].sniper, S.ab[c].kqHolder, S.ab[c].kqBomb]),
    st: ['w', 'b'].map(c => S.ab[c].st)
  });
}
function restore(str) {
  const s = JSON.parse(str);
  Object.assign(S, { board: s.board, items: s.items, turn: s.turn, castle: s.castle, ep: s.ep, frozen: s.frozen, captured: s.captured,
    moves: s.moves, last: s.last, dream: s.dream, boss: s.boss, fly: s.fly || [], inv: s.inv, craft: { w: Array(9).fill(null), b: Array(9).fill(null) } });
  ['w', 'b'].forEach((c, i) => { [S.ab[c].sniper, S.ab[c].kqHolder, S.ab[c].kqBomb] = s.tags[i]; });
  ['w', 'b'].forEach((c, i) => { S.ab[c].st = s.st ? s.st[i] : []; });
  S.sel = -1; S.mode = null; S.portalFrom = -1; S.over = null; S.predict = null; S.force = null; S.promo = null;
  if (!S.boss.w && !S.boss.b) BGM.stop();
}
function pushHist() { S.hist.push({ turn: S.turn, s: snap() }); if (S.hist.length > 60) S.hist.shift(); }

/* Способность не должна оставлять вашего короля под шахом (если до неё его не было) */
function guarded(effect) {
  const me = S.turn, wasChecked = inCheck(S.board, S.items, me), before = snap();
  effect();
  if (!wasChecked && inCheck(S.board, S.items, me)) {
    restore(before); setNote('❌ Это действие оставило бы вашего короля под шахом.', 'warn'); return false;
  }
  return true;
}

/* ==========================================================================
   7. ХОД, ЭФФЕКТЫ РЕСУРСОВ, СМЕНА ХОДА
   ========================================================================== */
function notation(m, promo) {
  if (m.castle) return m.castle === 'K' ? 'O-O' : 'O-O-O';
  const pc = S.board[m.from], cap = !!S.board[m.to] || m.enPassant || S.items[m.to] === 'wood';
  const pre = pc[1] === 'P' ? '' : pc[1];
  const tail = m.isPromo ? '=' + (promo ? promo[1] : 'Q') : '';
  return `${pre}${cap ? (pre ? 'x' : 'abcdefgh'[m.from & 7] + 'x') : ''}${sqName(m.to)}${tail}`;
}

function stepOnItem(id, color, sq) {
  const a = S.ab[color], cell = sqName(sq), enemy = opp(color);
  switch (id) {
    case 'wood': Snd.capture(); setNote(`🪵 Баррикада на ${cell} срублена.`); break;
    case 'iron': S.frozen[color] = sq; Snd.freeze(); setNote(`⛓️ Капкан на ${cell}! Фигура заморожена на 1 ход.`, 'warn'); break;
    case 'powder': {
      const pc = S.board[sq];
      if (pc && pc[1] !== 'K') {
        if (strike(sq, 1, '🧨 Мина', enemy) === 'killed') setNote(`🧨 Мина на ${cell} взорвалась — фигура уничтожена!`, 'warn');
      } else setNote(`🧨 Мина на ${cell} взорвалась, но король устоял.`);
      Snd.mineBoom(); break; }
    case 'gold': {
      const rnd = LOOT_POOL[Math.floor(Math.random() * LOOT_POOL.length)];
      S.inv[color][rnd] = (S.inv[color][rnd] || 0) + 1; Snd.craft();
      setNote(`🪙 Золотая жила на ${cell}: получено ${ITEMS[rnd].ico} ${ITEMS[rnd].name}.`, 'good'); break; }
    case 'diamond': {
      a.ts = Math.max(0, a.ts - 2); a.md = Math.max(0, a.md - 2); a.kc = Math.max(0, a.kc - 2); a.fs = Math.max(0, a.fs - 2); a.sf = Math.max(0, (a.sf || 0) - 2);
      const b = S.boss[color];
      if (b) { b.rift = Math.max(0, b.rift - 1); b.swap = Math.max(0, b.swap - 1); b.nova = Math.max(0, b.nova - 1); b.hp = Math.min(b.max, b.hp + 1); }
      Snd.craft(); setNote(`💎 Алмаз: перезарядка способностей −2${b ? ', Босс +1 HP' : ''}.`, 'good'); break; }
    case 'clock': a.ts = 0; a.md = 0; Snd.mandom(); setNote('⏱️ Хроно-ядро: The World и Mandom перезаряжены!', 'good'); break;
    case 'heart': {
      a.kqUsed = false; a.d13Used = false;
      if (S.boss[color]) S.boss[color].hp = Math.min(S.boss[color].max, S.boss[color].hp + 2);
      Snd.craft(); setNote('💖 Душа стенда: Killer Queen и Death Thirteen перезаряжены.', 'good'); break; }
    case 'scope': a.ammo++; a.sniper = sq; Snd.craft(); setNote(`🔭 Прицел: +1 патрон АВП, фигура на ${cell} стала снайпером.`, 'good'); break;
  }
}

function playMove(m, promo = null) {
  const pc = S.board[m.from]; if (!pc) return;
  const color = pc[0], enemy = opp(color);
  setNote(''); if (!(S.force && S.force.color !== color)) S.predict = null; S.sel = -1; S.mode = null;
  if (S.force && S.force.color === color) S.force = null;
  if (S.frozen[color] !== -1 && S.frozen[color] !== m.from) S.frozen[color] = -1;
  const note = notation(m, promo);

  const capSq = m.enPassant ? (color === 'w' ? m.to + 8 : m.to - 8) : m.to;
  const victim = S.board[capSq];
  if (victim && victim[0] !== color) {
    if (strike(capSq, 1, 'Удар по боссу', color) === 'hurt') {            // босс устоял: ход потрачен, атакующий остался на месте
      S.last = [m.from, capSq]; S.moves.push(note + '🛡'); return afterMove(color);
    }
  }
  moveTags(m.from, m.to);
  if (m.castle) { const h = (color === 'w' ? 7 : 0) * 8; m.castle === 'K' ? moveTags(h + 7, h + 5) : moveTags(h, h + 3); }
  S.castle = nextCastle(S.castle, pc, m.from, m.to);
  S.board = applyMove(S.board, m, promo);
  S.last = [m.from, m.to]; S.ep = nextEp(m, color);

  const it = S.items[m.to];
  if (it) { S.items[m.to] = null; stepOnItem(it, color, m.to); }
  else if (victim) Snd.capture(); else Snd.move();
  S.moves.push(note);
  afterMove(color);
}

function afterMove(color) {
  const a = S.ab[color];
  if (a.tsOn) {                                                            // The World: бонусный ход
    a.tsOn = false; S.bonus = color; Snd.resume();
    if (!legalAll(S.board, S.items, color, S.castle, S.ep, S.frozen[color]).length) return finishTurn(color);
    setNote('⏳ Время снова пошло! Сделайте ещё один ход (бонус The World).', 'good');
    syncFx(); render(); return;
  }
  finishTurn(color);
}

function finishTurn(color) {
  if (isAi() && color !== humanSide() && S.aiX) { S.aiX.acts = 0; S.aiX.done = {}; S.aiX.n++; }
  const a = S.ab[color];
  ['ts', 'md', 'kc', 'fs', 'sf', 'mg'].forEach(k => { if (a[k] > 0) a[k]--; });
  const b = S.boss[color]; if (b) ['rift', 'swap', 'nova'].forEach(k => { if (b[k] > 0) b[k]--; });
  if (S.dream.owner) {
    S.dream.plies--;
    if (S.dream.plies <= 0) { S.dream = { owner: null, plies: 0 }; setNote('🧸 Мир снов Death Thirteen рассеялся.'); }
  }
  S.flyDelay = 0; flyTick();
  S.turn = opp(color); S.placed = false; S.bonus = null; S.sel = -1; S.mode = null;
  checkEnd(S.turn);
  pushHist(); syncFx(); render(); aiSchedule();
}

function checkEnd(side) {
  if (findKing(S.board, 'w') === -1) { S.over = 'Победа чёрных! Белый король повержен.'; return; }
  if (findKing(S.board, 'b') === -1) { S.over = 'Победа белых! Чёрный король повержен.'; return; }
  const some = legalAll(S.board, S.items, side, S.castle, S.ep, S.frozen[side]);
  if (some.length) return;
  if (legalAll(S.board, S.items, side, S.castle, S.ep, -1).length) { S.frozen[side] = -1; return; }   // двигаться может только замороженная
  S.over = inCheck(S.board, S.items, side) ? (side === 'w' ? 'ШАХ И МАТ! Победа чёрных!' : 'ШАХ И МАТ! Победа белых!') : 'ПАТ! Ничья.';
}

/* ==========================================================================
   8. ИИ-ПЛАНИРОВЩИК
   ========================================================================== */
const sig = () => S.board.join() + '|' + S.items.join() + '|' + S.turn + '|' + S.ep;
function aiChoose(color) {
  return aiPick(S.board, S.items, color, Number($('level').value) || 2, S.castle, S.ep, S.frozen[color]);
}
function aiSchedule() {
  clearTimeout(S.aiTimer); S.aiTimer = null;
  if (!isAi() || S.over || S.promo || S.turn === humanSide() || gunship.phase !== 'off') return;
  S.aiTimer = setTimeout(aiMove, 450 + (S.flyDelay || 0)); S.flyDelay = 0;
}
function aiMove() {
  if (S.over || S.turn === humanSide() || gunship.phase !== 'off') return;
  const color = S.turn;
  if (isSuper()) {
    if (S.kcBusy || aim.phase !== 'off' || d2.phase !== 'off') { S.aiTimer = setTimeout(aiMove, 400); return; }
    const r = aiSuperStep(color);
    if (r === 'ac') return;
    if (r === 'ended') { if (S.turn === color && !S.over) aiSchedule(); return; }
    if (r) { S.aiTimer = setTimeout(aiMove, typeof r === 'number' ? r : 850); return; }
  }
  let m = null;
  if (S.force && S.force.color === color) {
    const f = S.force.move; S.force = null; S.predict = null;
    if (S.frozen[color] !== f.from && S.board[f.from] && S.board[f.from][0] === color)
      m = legalFrom(S.board, S.items, f.from, S.castle, S.ep).find(x => x.to === f.to) || null;
    if (m) setNote(`🔮 Epitaph: враг вынужден сходить ${sqName(m.from)} → ${sqName(m.to)}.`, 'good');
  }
  if (!m) m = aiChoose(color);
  if (!m) { checkEnd(color); render(); return; }
  playMove(m, m.isPromo ? color + 'Q' : null);
  if (S.turn === color && !S.over && !S.promo) aiSchedule();           // бонусный ход (The World)
}

/* ==========================================================================
   9. ЭФФЕКТЫ ЭКРАНА
   ========================================================================== */
function flash(id, ms) { const e = $(id); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), ms); }
function syncFx() {
  document.body.classList.toggle('ts-world', S.ab.w.tsOn || S.ab.b.tsOn);
  document.body.classList.toggle('d13-world', !!S.dream.owner && S.dream.plies > 0);
}
let toastT = null;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); }

/* ==========================================================================
   10. СПОСОБНОСТИ СТЕНДОВ (реестр)
   ========================================================================== */
function hasSniper(c) { const a = S.ab[c]; return a.sniper !== -1 && !!S.board[a.sniper] && S.board[a.sniper][0] === c; }
function rewindIndex(me) {
  let seen = 0;
  for (let i = S.hist.length - 1; i >= 0; i--) if (S.hist[i].turn === me && ++seen === 2) return i;
  return -1;
}
function toggleMode(mode, msg) {
  S.selItem = null; S.mode = S.mode === mode ? null : mode;
  Snd.select(); setNote(S.mode ? msg : 'Режим отменён.'); render();
}

const ABIL = [
  { id: 'ts', cls: 'c-ts', ico: '♞', name: 'The World', info: (a) =>
      a.tsOn ? { t: 'Активно — сделайте 2 хода', armed: 1, off: 1 } : a.ts ? { t: `Перезарядка: ${a.ts}`, off: 1 } : { t: 'Остановка времени · 2 хода подряд' },
    run: (me, a) => { a.tsOn = true; a.ts = 5; S.mode = null; S.selItem = null; flash('fxTs', 1200); Snd.zawarudo(); syncFx();
      setNote('♞ ZA WARUDO! Время остановлено — сделайте 2 хода подряд.', 'good'); render(); } },
  { id: 'md', cls: 'c-md', ico: '♛', name: 'Mandom', info: (a, me) =>
      a.md ? { t: `Перезарядка: ${a.md}`, off: 1 } : rewindIndex(me) < 0 ? { t: 'Пока некуда откатываться', off: 1 } : { t: 'Откат к началу вашего прошлого хода' },
    run: (me, a) => {
      const k = rewindIndex(me); if (k < 0) return;
      clearTimeout(S.aiTimer); restore(S.hist[k].s); S.hist.length = k + 1;
      S.ab[me].md = 5; S.placed = false; S.bonus = null; Snd.mandom(); syncFx();
      setNote('♛ Mandom! Время отмотано на раунд назад.', 'good'); render(); } },
  { id: 'sn', cls: 'c-sn', ico: '🎯', name: 'Manhattan Transfer', info: (a, me) =>
      !hasSniper(me) ? { t: 'Снайпер потерян (найдите 🔭)', off: 1 } : a.ammo <= 0 ? { t: 'Нет патронов', off: 1 } : { t: `Патронов: ${a.ammo} · радиус 4`, armed: S.mode === 'snipe' },
    run: () => toggleMode('snipe', '🎯 Выберите вражескую пешку в радиусе 4 клеток от снайпера.') },
  { id: 'fs', cls: 'c-fs', ico: '🔮', name: 'Epitaph', info: (a) =>
      !isAi() ? { t: 'Только против ИИ', off: 1 } : a.fs ? { t: `Перезарядка: ${a.fs}`, off: 1 } : { t: 'Враг обязан сходить на отмеченную клетку' },
    run: (me, a) => {
      const best = aiChoose(opp(me)); a.fs = 3; Snd.foresight();
      S.force = best ? { color: opp(me), move: best } : null; S.predict = best;
      setNote(best ? `🔮 Epitaph: враг будет вынужден сходить ${sqName(best.from)} → ${sqName(best.to)}!` : '🔮 У противника нет ходов.', 'good'); render(); } },
  { id: 'kc', cls: 'c-kc', ico: '👑', name: 'King Crimson', info: (a) =>
      a.kc ? { t: `Перезарядка: ${a.kc}`, off: 1 } : { t: 'Стереть пешку в радиусе 2', armed: S.mode === 'kc' },
    run: () => toggleMode('kc', '👑 Выберите вражескую пешку в радиусе 2 от вашего короля или выбранной фигуры.') },
  { id: 'sf', cls: 'c-sf', ico: '🗼', name: 'Super Fly', info: (a) =>
      a.sf ? { t: `Перезарядка: ${a.sf}`, off: 1 } : { t: 'Невидимая для врага башня 2×2 · 6 ходов', armed: S.mode === 'sf_place' },
    run: () => toggleMode('sf_place', '🗼 Наведите курсор и кликните: зона 2×2 вправо-вниз от клетки (внутри не должно быть фигур).') },
  { id: 'd13', cls: 'c-d13', ico: '🧸', name: 'Death Thirteen', info: (a) =>
      S.dream.owner ? { t: `Активна · ещё ${S.dream.plies} полуход.`, off: 1 } : a.d13Used ? { t: 'Использовано (нужна 💖)', off: 1 } : { t: 'Детская: стенды врага отключены' },
    run: (me, a) => { a.d13Used = true; S.dream = { owner: me, plies: 4 }; S.mode = null; Snd.dream(); syncFx();
      setNote('🧸 LALI-HO! Стенды противника отключены на 2 его хода.', 'good'); render(); } },
  { id: 'kq', cls: 'c-kq', ico: '💗', name: 'Killer Queen', dyn: true, info: (a, me) => {
      if (a.kqBomb !== -1 && S.board[a.kqBomb]) return { t: `Подорвать заряд на ${sqName(a.kqBomb)}`, title: 'Killer Queen: ВЗРЫВ' };
      if (a.kqHolder !== -1 && S.board[a.kqHolder] && S.board[a.kqHolder][0] === me) return { t: 'Заминировать врага в радиусе 2', title: 'Killer Queen: заряд', armed: S.mode === 'kq_plant' };
      return a.kqUsed ? { t: 'Использовано (нужна 💖 или 💣)', off: 1 } : { t: 'Призвать на свою фигуру', armed: S.mode === 'kq_summon' };
    },
    run: (me, a) => {
      if (a.kqBomb !== -1 && S.board[a.kqBomb]) {
        const sq = a.kqBomb;
        const ok = guarded(() => { if (S.board[sq][1] !== 'K' && strike(sq, 2, '💗 Killer Queen', me) === 'killed') setNote(`💗 Killer Queen нажал на детонатор — фигура на ${sqName(sq)} исчезла!`, 'good'); });
        if (ok) { a.kqBomb = -1; a.kqHolder = -1; S.moves.push(`💥×${sqName(sq)}`); Snd.boom(); }
        return render();
      }
      if (a.kqHolder !== -1 && S.board[a.kqHolder] && S.board[a.kqHolder][0] === me) return toggleMode('kq_plant', '💣 Выберите вражескую фигуру (не короля) в радиусе 2 от носителя.');
      toggleMode('kq_summon', '💗 Выберите свою фигуру, чтобы привязать к ней Killer Queen.'); } }
];

const BOSS_ABIL = [
  { id: 'rift', cls: 'rift', ico: '⚡', name: 'Портальный разлом', cd: 'rift', def: 'Удар по врагу в радиусе 2',
    run: () => toggleMode('boss_rift', '⚡ Выберите вражескую фигуру (не короля) в радиусе 2 от Босса.') },
  { id: 'swap', cls: 'swap', ico: '🔄', name: 'Квантовая рокировка', cd: 'swap', def: 'Поменяться местами с любой фигурой',
    run: () => toggleMode('boss_swap', '🔄 Выберите любую фигуру для обмена местами с Боссом.') },
  { id: 'nova', cls: '', ico: '☢️', name: 'Сверхновая цитадели', cd: 'nova', def: 'Снести барьеры и отбросить врагов',
    run: (me, b) => {
      const enemy = opp(me); let cleared = 0, pushed = 0;
      const ok = guarded(() => {
        const br = b.sq >> 3, bc = b.sq & 7;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nr = br + dr, nc = bc + dc; if (!inB(nr, nc)) continue;
          const n = nr * 8 + nc;
          if (S.items[n]) { S.items[n] = null; cleared++; }
          const t = S.board[n];
          if (t && t[0] === enemy && t[1] !== 'K') {
            const pr = nr + dr, pc = nc + dc, p = pr * 8 + pc;
            if (inB(pr, pc) && !S.board[p] && S.items[p] !== 'stone') { moveTags(n, p); S.board[p] = t; S.board[n] = null; pushed++; }
            else if (strike(n, 1, '☢️ Сверхновая', me) === 'killed') pushed++;
          }
        }
      });
      if (!ok) return render();
      b.nova = 5; S.moves.push(`☢️${sqName(b.sq)}`); Snd.boom();
      setNote(`☢️ Сверхновая! Снесено объектов: ${cleared}, отброшено/поражено врагов: ${pushed}.`, 'good'); render(); } }
];

/* ---- режимы прицеливания ---- */
function kcOrigins(me) {
  const o = [findKing(S.board, me)];
  if (S.sel !== -1 && S.board[S.sel] && S.board[S.sel][0] === me) o.push(S.sel);
  return o.filter(x => x !== -1);
}
const enemyAt = (i, me) => S.board[i] && S.board[i][0] !== me;
/* ---- King Crimson: рука пронзает фигуру + видео-эффект со звуком ---- */
function kcPierce(target, me, commit) {
  const stage = $('kcStage'), vid = $('kcVid');
  const tEl = el.board.querySelector(`.sq[data-i="${target}"]`);
  const origin = kcOrigins(me).filter(o => dist(o, target) <= 2).sort((a, b) => dist(a, target) - dist(b, target))[0];
  const oEl = origin === undefined ? null : el.board.querySelector(`.sq[data-i="${origin}"]`);
  if (!tEl || !oEl) { commit(); return; }
  const r1 = oEl.getBoundingClientRect(), r2 = tEl.getBoundingClientRect(), sq = r2.width;
  const ox = r1.left + r1.width / 2, oy = r1.top + r1.height / 2, tx = r2.left + sq / 2, ty = r2.top + r2.height / 2;
  const dx = tx - ox, dy = ty - oy, len = Math.hypot(dx, dy) + sq * .55, H = sq * .62;
  const ang = Math.atan2(dy, dx) * 180 / Math.PI;
  const HAND = '<svg viewBox="0 0 130 100"><defs><linearGradient id="kcHandG" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#fff0fa"/><stop offset=".45" stop-color="#ff5fb0"/><stop offset="1" stop-color="#7a14a8"/></linearGradient></defs>' +
    '<g fill="url(#kcHandG)" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linejoin="round">' +
    '<path d="M0 16 L46 12 L46 86 L0 90Z"/><path d="M8 78 L52 68 L88 96 L40 94Z"/>' +
    '<path d="M40 16 L128 26 L40 36Z"/><path d="M40 34 L131 43 L40 53Z"/><path d="M40 51 L130 60 L40 70Z"/><path d="M40 68 L120 76 L40 86Z"/></g></svg>';
  stage.replaceChildren();
  const arm = document.createElement('div');
  arm.className = 'kc-arm';
  arm.style.cssText = `left:${ox}px;top:${oy - H / 2}px;height:${H}px;--len:${len}px;transform:rotate(${ang}deg)`;
  arm.innerHTML = '<div class="kc-arm-body"></div><div class="kc-hand">' + HAND + '</div>';
  const hole = document.createElement('div');
  hole.className = 'kc-hole';
  hole.style.cssText = `left:${tx}px;top:${ty}px;width:${sq * .7}px;height:${sq * .7}px`;
  stage.append(hole, arm);
  for (let k = 0; k < 12; k++) {
    const s = document.createElement('i'), a = Math.random() * Math.PI * 2, d = sq * (.5 + Math.random() * .9);
    s.className = 'kc-spark'; s.style.cssText = `left:${tx}px;top:${ty}px;--sx:${Math.cos(a) * d}px;--sy:${Math.sin(a) * d}px`;
    stage.appendChild(s);
  }
  const pc = tEl.querySelector('.pc'); if (pc) pc.classList.add('kc-pierced');
  el.board.classList.add('kc-shake');
  stage.classList.add('on'); vid.classList.add('on');
  try { if (vid.src !== KC_VID_SRC) vid.src = KC_VID_SRC; vid.muted = !$('sound').checked; vid.currentTime = 0; vid.play().catch(() => {}); } catch (e) { /* звук необязателен */ }
  setTimeout(commit, 680);
  setTimeout(() => {
    stage.classList.remove('on'); vid.classList.remove('on'); el.board.classList.remove('kc-shake');
    try { vid.pause(); } catch (e) { }
    stage.replaceChildren();
  }, 1050);
}
/* ---- Super Fly: стальная башня-ловушка ---- */
const flyCells = a => [a, a + 1, a + 8, a + 9];
const flyAnchorFor = i => Math.min(i >> 3, 6) * 8 + Math.min(i & 7, 6);
const flyFree = a => flyCells(a).every(c => !S.board[c] && !S.items[c] && flyZone(c) < 0);
const FLY_SVG = (() => {
  const ys = [12, 30, 48, 66, 84, 96], xl = y => 38 - (y - 12) * (24 / 84), xr = y => 100 - xl(y);
  let d = `M${xl(12)} 12L${xl(96)} 96M${xr(12)} 12L${xr(96)} 96M50 12V2`;
  for (let k = 0; k < ys.length; k++) {
    const y1 = ys[k]; d += `M${xl(y1)} ${y1}H${xr(y1)}`;
    if (k + 1 < ys.length) { const y2 = ys[k + 1]; d += `M${xl(y1)} ${y1}L${xr(y2)} ${y2}M${xr(y1)} ${y1}L${xl(y2)} ${y2}`; }
  }
  d += 'M10 22H90M18 36H82M10 22v7M30 22v6M50 22v6M70 22v6M90 22v7M18 36v6M82 36v6';
  return `<svg class="fly-svg" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${d}" stroke="#16202c" stroke-width="5.4"/><path d="${d}" stroke="#cfe0f2" stroke-width="2.6"/>` +
    `<path d="M12 96h20M68 96h20" stroke="#ffd23f" stroke-width="4"/><circle cx="50" cy="2" r="2.4" fill="#ff5a3c" stroke="#16202c" stroke-width="1"/></svg>`;
})();
/* башня видна хозяину; врагу — только после срабатывания ловушки */
const flyVisible = z => z.owner === viewSide() || !!z.revealed;
function flyTowerEl(z) {
  const age = Date.now() - ((z.owner === viewSide() ? z.t0 : z.rt) || 0), d = document.createElement('div');
  d.className = 'fly-tower' + (age < 1300 ? ' spawn' : '');
  if (age < 1300) d.style.setProperty('--d', `-${age}ms`);
  d.innerHTML = '<div class="fly-zone"></div>' + FLY_SVG + `<b class="fly-cd" title="Ходов до падения">${z.ttl}</b>` +
    (age < 1300 ? '<i class="fly-dust" style="left:8%"></i><i class="fly-dust" style="left:36%;width:30%"></i><i class="fly-dust" style="right:8%"></i>' : '');
  return d;
}
/* обратный отсчёт: после каждого полухода; на нуле башня падает и давит всех внутри (короли выживают) */
function flyTick() {
  if (!S.fly.length) return;
  for (const z of S.fly) if (!z.revealed && flyCells(z.a).some(c => S.board[c] && S.board[c][0] !== z.owner)) {
    z.revealed = true; z.rt = Date.now(); Snd.fly(); setNote(`🗼 Ловушка! Враг попал в невидимую башню Super Fly на ${sqName(z.a)}.`, 'good'); }
  const fell = [];
  for (const z of S.fly) if (--z.ttl <= 0) fell.push(z);
  if (!fell.length) return;
  for (const z of fell) {
    const cells = flyCells(z.a), victims = cells.filter(c => S.board[c] && S.board[c][1] !== 'K');
    flyFallFx(z, victims.map(c => [c, S.board[c]]));
    victims.forEach(c => strike(c, 4, '🗼 Super Fly', z.owner));
    S.moves.push(`🗼💥${sqName(z.a)}`);
    setNote(victims.length ? `🗼 Super Fly рухнул на ${sqName(z.a)}! Раздавлено фигур: ${victims.length}.` : `🗼 Super Fly рухнул на ${sqName(z.a)} — внутри никого.`, 'good');
  }
  S.fly = S.fly.filter(z => !fell.includes(z)); syncFly(); S.flyDelay = 1400;
}
function flyFallFx(z, victims) {
  const st = $('flyStage'), rects = flyCells(z.a).map(c => { const q = el.board.querySelector(`.sq[data-i="${c}"]`); return q && q.getBoundingClientRect(); });
  if (rects.some(r => !r)) return;
  const L = Math.min(...rects.map(r => r.left)), T = Math.min(...rects.map(r => r.top)), R = Math.max(...rects.map(r => r.right)), B = Math.max(...rects.map(r => r.bottom));
  st.replaceChildren();
  const box = document.createElement('div'); box.className = 'fly-fall'; box.style.cssText = `left:${L}px;top:${T}px;width:${R - L}px;height:${B - T}px`;
  const tw = document.createElement('div'); tw.className = 'fly-tower';
  tw.innerHTML = '<div class="fly-zone"></div>' + FLY_SVG; box.appendChild(tw);
  for (let k = 0; k < 9; k++) { const p = document.createElement('i'), a = Math.random() * Math.PI * 2, d = (R - L) * (.35 + Math.random() * .45);
    p.className = 'fly-puff'; p.style.cssText = `left:${30 + Math.random() * 40}%;top:${35 + Math.random() * 40}%;--px:${Math.cos(a) * d}px;--py:${Math.sin(a) * d * .6}px;animation-delay:${.58 + Math.random() * .1}s`;
    box.appendChild(p); }
  st.appendChild(box);
  for (const [c, pc] of victims) {
    const q = el.board.querySelector(`.sq[data-i="${c}"]`), r = q.getBoundingClientRect(), g = document.createElement('div');
    g.className = 'fly-ghost'; g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;font-size:${getComputedStyle(q).fontSize}`;
    const s = document.createElement('span'); s.className = 'pc ' + pc[0]; s.textContent = glyph(pc); g.appendChild(s); st.appendChild(g);
  }
  st.classList.add('on'); Snd.flyFall();
  el.board.classList.remove('fly-shake2'); void el.board.offsetWidth; el.board.classList.add('fly-shake2');
  setTimeout(() => { st.classList.remove('on'); st.replaceChildren(); el.board.classList.remove('fly-shake2'); }, 1400);
}
/* предпросмотр зоны 2×2 под курсором */
(() => {
  const clear = () => el.board.querySelectorAll('.fly-prev,.fly-prev-bad').forEach(n => n.classList.remove('fly-prev', 'fly-prev-bad'));
  el.board.addEventListener('mouseover', e => {
    clear(); if (S.mode !== 'sf_place') return;
    const sq = e.target.closest && e.target.closest('.sq'); if (!sq) return;
    const a = flyAnchorFor(Number(sq.dataset.i)), good = flyFree(a);
    flyCells(a).forEach(c => { const q = el.board.querySelector(`.sq[data-i="${c}"]`); if (q) q.classList.add(good ? 'fly-prev' : 'fly-prev-bad'); });
  });
  el.board.addEventListener('mouseleave', clear);
})();
/* ---- Странная стрела Бизаррини: стенды, привязанные к фигуре (1 применение) ---- */
const ARROW_ST = {    // новые стенды: живут на фигуре, пока она на доске
  sp:  { ico: '⭐', name: 'Star Platinum', cls: 'c-sp', sub: 'ORA! Удар вплотную', msg: '⭐ Выберите вражескую фигуру (не короля) вплотную к носителю.' },
  cd:  { ico: '💠', name: 'Crazy Diamond', cls: 'c-cd', sub: 'Вернуть павшую фигуру', msg: '💠 Выберите пустую клетку вплотную к носителю: вернётся ваша последняя потерянная фигура.' },
  ge:  { ico: '🌿', name: 'Gold Experience', cls: 'c-ge', sub: 'Пешка → конь/слон', msg: '🌿 Выберите свою пешку в радиусе 2 от носителя.' },
  hg:  { ico: '💚', name: 'Hierophant Green', cls: 'c-hg', sub: 'Изумрудный всплеск, линия до 3', msg: '💚 Выберите вражескую фигуру (не короля) на одной линии с носителем, до 3 клеток.' },
  zip: { ico: '🤐', name: 'Sticky Fingers', cls: 'c-zip', sub: 'Телепорт в радиусе 2', msg: '🤐 Выберите пустую клетку в радиусе 2 от носителя.' },
  hd:  { ico: '📖', name: 'Heaven’s Door', cls: 'c-hd', sub: 'Заморозить фигуру врага', msg: '📖 Выберите вражескую фигуру (не короля): она пропустит ход.' }
};
ARROW_ST.cd.can = me => lostPc(me) >= 0; ARROW_ST.cd.off = me => lostPc(me) < 0; ARROW_ST.cd.offT = 'Нет павших фигур';

const W = me => { const s = S.ab[me].st[S.stIdx]; return s ? s.sq : -1; };
const spend = me => { S.ab[me].st.splice(S.stIdx, 1); S.stIdx = -1; S.mode = null; };
const lostPc = me => { const arr = S.captured[opp(me)]; for (let k = arr.length - 1; k >= 0; k--) if (arr[k][0] === me && arr[k][1] !== 'K') return k; return -1; };
const stLine = (w, i) => ((i >> 3) === (w >> 3) || (i & 7) === (w & 7)) && dist(w, i) <= 3;
const OLD_ST = ['ts', 'md', 'sn', 'fs', 'kc', 'sf', 'd13', 'kq'];   // способности из основной игры: открываются только стрелой
function arrowRoll(i, me) {
  const a = S.ab[me], oldPool = OLD_ST.filter(k => !a.st.some(x => x.old && x.id === k) && (k !== 'fs' || (isAi() && me === humanSide())));
  const newPool = Object.keys(ARROW_ST).filter(k => !ARROW_ST[k].can || ARROW_ST[k].can(me));
  const pool = [...oldPool.map(k => 'old:' + k), ...newPool], pick = pool[Math.floor(Math.random() * pool.length)];
  if (pick.startsWith('old:')) {
    const id = pick.slice(4), d = ABIL.find(x => x.id === id);
    a.st.push({ id, sq: i, old: true });
    if (id === 'sn' && !hasSniper(me)) { a.sniper = i; a.ammo = Math.max(a.ammo, 3); }   // стенд-снайпер живёт на пронзённой фигуре
    return setNote(`🏹 Стрела пронзила ${sqName(i)} и пробудила ${d.ico} ${d.name}: способность привязана к этой фигуре: погибнет фигура — исчезнет и способность.`, 'good');
  }
  const d = ARROW_ST[pick];
  a.st.push({ id: pick, sq: i });
  setNote(`🏹 Стрела пронзила ${sqName(i)}: фигура получила стенд ${d.ico} ${d.name} — ${d.sub}.`, 'good');
}
function arrowFx(i) {
  const q = el.board.querySelector(`.sq[data-i="${i}"]`); if (!q) return;
  const r = q.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'arrow-fx'; f.textContent = '🏹';
  f.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;font-size:${r.width * 1.1}px`;
  document.body.appendChild(f); q.classList.add('arrow-hit'); setTimeout(() => f.remove(), 1100);
}
function renderArrow() {
  const me = viewSide(), a = S.ab[me], active = canAct() && S.turn === me;
  $('arrowCard').classList.toggle('show', a.st.some(x => !x.old));
  $('arrowAbil').replaceChildren(...a.st.map((s, k) => {
    if (s.old) return document.createDocumentFragment();
    const d = ARROW_ST[s.id], key = 'st_' + s.id, off = !!(d.off && d.off(me));
    const info = { t: off ? d.offT : `${d.sub} · носитель ${sqName(s.sq)}`, off, armed: S.mode === key && S.stIdx === k };
    return abilityButton({ cls: 'c-ar ' + d.cls, ico: d.ico, name: d.name }, info, !active || off, () => {
      if (!(canAct() && S.turn === me)) return;
      if (d.inst) { S.stIdx = k; S.mode = null; return d.run(me, a); }
      if (S.mode === key && S.stIdx !== k) { S.stIdx = k; return render(); }
      S.stIdx = k; toggleMode(key, d.msg); });
  }));
}
const stHit = (ico, name, dmg, near, say, snd, pred) => ({ kind: 'enemy', hint: `❌ ${name}: нужна вражеская фигура (не король) — ${near}.`,
  ok: (i, me) => enemyAt(i, me) && S.board[i][1] !== 'K' && pred(W(me), i),
  apply: (i, me) => {
    if (!guarded(() => { if (strike(i, dmg, `${ico} ${name}`, me) === 'killed') setNote(`${ico} ${say} Фигура на ${sqName(i)} уничтожена!`, 'good'); })) return;
    spend(me); S.moves.push(`${ico}×${sqName(i)}`); snd(); render(); } });
const MODES = {
  sf_place: { kind: 'ally', hint: '❌ Для башни нужна зона 2×2 без фигур, ресурсов и других башен.',
    ok: (i) => flyFree(flyAnchorFor(i)),
    apply: (i, me) => {
      const a = flyAnchorFor(i); if (!flyFree(a)) return;
      S.fly.push({ a, ttl: 6, owner: me, t0: Date.now(), revealed: false }); syncFly();
      S.ab[me].sf = 4; S.mode = null; Snd.fly();
      el.board.classList.remove('fly-shake'); void el.board.offsetWidth; el.board.classList.add('fly-shake'); setTimeout(() => el.board.classList.remove('fly-shake'), 1000);
      setNote(`🗼 Super Fly вырос на ${sqName(a)}–${sqName(a + 9)}: войти можно, выйти нельзя. Враг её не видит. Рухнет через 6 ходов.`, 'good'); render(); } },
  kc: { kind: 'enemy', hint: '❌ Нужна вражеская пешка в радиусе 2 от короля или выбранной фигуры.',
    ok: (i, me) => enemyAt(i, me) && S.board[i][1] === 'P' && kcOrigins(me).some(o => dist(o, i) <= 2),
    apply: (i, me) => {
      if (S.kcBusy) return;
      const a = S.ab[me]; S.kcBusy = true; S.mode = null; render();
      document.body.classList.add('kc-world'); flash('fxKc', 1300); Snd.kc();
      setTimeout(() => document.body.classList.remove('kc-world'), 1400);
      kcPierce(i, me, () => {
        S.kcBusy = false;
        if (!guarded(() => { if (strike(i, 1, '👑 King Crimson', me) === 'killed') setNote(`👑 King Crimson стёр пешку на ${sqName(i)} из времени!`, 'good'); })) return render();
        a.kc = 4; S.moves.push(`KC×${sqName(i)}`); render(); }); } },
  snipe: { kind: 'enemy', hint: '❌ Нужна вражеская пешка в радиусе 4 от снайпера 🎯.',
    ok: (i, me) => enemyAt(i, me) && S.board[i][1] === 'P' && hasSniper(me) && dist(S.ab[me].sniper, i) <= 4,
    apply: (i, me) => {
      const a = S.ab[me]; if (!guarded(() => { if (strike(i, 1, '🎯 АВП', me) === 'killed') setNote(`🎯 Manhattan Transfer поразил пешку на ${sqName(i)}!`, 'good'); })) return;
      a.ammo = Math.max(0, a.ammo - 1); S.mode = null; S.moves.push(`🎯×${sqName(i)}`); Snd.awp(); render(); } },
  kq_summon: { kind: 'ally', hint: '❌ Выберите свою фигуру.',
    ok: (i, me) => S.board[i] && S.board[i][0] === me,
    apply: (i, me) => { const a = S.ab[me]; a.kqHolder = i; a.kqUsed = true; S.mode = 'kq_plant'; Snd.click();
      setNote(`💗 Killer Queen на ${sqName(i)}. Теперь выберите вражескую фигуру в радиусе 2.`, 'good'); render(); } },
  kq_plant: { kind: 'enemy', hint: '❌ Нужна вражеская фигура (не король) в радиусе 2 от носителя.',
    ok: (i, me) => enemyAt(i, me) && S.board[i][1] !== 'K' && dist(S.ab[me].kqHolder, i) <= 2,
    apply: (i, me) => { S.ab[me].kqBomb = i; S.mode = null; Snd.click(); setNote(`💣 Бомба установлена на ${sqName(i)}. Нажмите Killer Queen для детонации.`, 'good'); render(); } },
  portal_src: { kind: 'ally', hint: '❌ Выберите свою фигуру (не короля и не замороженную).',
    ok: (i, me) => S.board[i] && S.board[i][0] === me && S.board[i][1] !== 'K' && S.frozen[me] !== i,
    apply: (i) => { S.portalFrom = i; S.mode = 'portal_dst'; Snd.select(); setNote(`🌀 Выбрана ${sqName(i)}. Кликните по клетке с порталом.`); render(); } },
  portal_dst: { kind: 'portal', hint: '❌ Сюда портал не открыть (занято, камень или ваш король окажется под шахом).',
    ok: (i, me) => canPortalTo(S.portalFrom, i, me),
    apply: (i, me) => {
      const mover = S.board[S.portalFrom], promoRow = me === 'w' ? 0 : 7;
      if (mover[1] === 'P' && (i >> 3) === promoRow) promoDialog({ from: S.portalFrom, to: i, isPromo: true, portal: true });
      else doPortal(S.portalFrom, i); } },
  arrow: { kind: 'ally', hint: '❌ Стрела пронзает вашу фигуру, у которой ещё нет стенда.',
    ok: (i, me) => S.board[i] && S.board[i][0] === me && !S.ab[me].st.some(s => s.sq === i) && (S.inv[me].arrow || 0) > 0,
    apply: (i, me) => { S.inv[me].arrow--; S.mode = null; S.moves.push('🏹' + sqName(i)); Snd.arrow(); arrowRoll(i, me); render(); arrowFx(i); } },
  st_sp: stHit('⭐', 'Star Platinum', 2, 'вплотную к носителю', 'ORA ORA ORA!', () => Snd.ora(), (w, i) => dist(w, i) <= 1),
  st_hg: stHit('💚', 'Hierophant Green', 1, 'на линии носителя, до 3 клеток', 'Emerald Splash!', () => Snd.hit(), stLine),
  st_cd: { kind: 'ally', hint: '❌ Crazy Diamond: нужна пустая клетка вплотную к носителю и павшая фигура.',
    ok: (i, me) => !S.board[i] && !S.items[i] && dist(W(me), i) <= 1 && lostPc(me) >= 0,
    apply: (i, me) => { const arr = S.captured[opp(me)], pc = arr[lostPc(me)];
      if (!guarded(() => { arr.splice(arr.lastIndexOf(pc), 1); S.board[i] = pc; })) return;
      spend(me); S.moves.push(`💠+${sqName(i)}`); Snd.craft(); setNote(`💠 Crazy Diamond починил ${glyph(pc)} на ${sqName(i)}!`, 'good'); render(); } },
  st_ge: { kind: 'ally', hint: '❌ Gold Experience: нужна ваша пешка в радиусе 2 от носителя.',
    ok: (i, me) => S.board[i] === me + 'P' && dist(W(me), i) <= 2,
    apply: (i, me) => { const t = Math.random() < .5 ? 'N' : 'B';
      if (!guarded(() => { S.board[i] = me + t; })) return;
      spend(me); S.moves.push(`🌿${sqName(i)}=${t}`); Snd.craft(); setNote(`🌿 Gold Experience: пешка на ${sqName(i)} ожила как ${t === 'N' ? 'конь' : 'слон'}!`, 'good'); render(); } },
  st_zip: { kind: 'ally', hint: '❌ Sticky Fingers: пустая клетка в радиусе 2 от носителя (король не должен оказаться под шахом).',
    ok: (i, me) => dist(W(me), i) <= 2 && canPortalTo(W(me), i, me),
    apply: (i, me) => { const w = W(me), pc = S.board[w]; spend(me); moveTags(w, i);
      S.castle = nextCastle(S.castle, pc, w, i); S.board[i] = pc[1] === 'P' && (i >> 3) === (me === 'w' ? 0 : 7) ? me + 'Q' : pc;
      S.board[w] = null; S.ep = -1; S.last = [w, i]; S.moves.push(`🤐${sqName(w)}→${sqName(i)}`); Snd.click();
      setNote(`🤐 Sticky Fingers: фигура прошла сквозь «молнию» на ${sqName(i)}.`, 'good');
      const it = S.items[i]; if (it) { S.items[i] = null; stepOnItem(it, me, i); } render(); } },
  st_hd: { kind: 'enemy', hint: '❌ Heaven’s Door: выберите вражескую фигуру (не короля).',
    ok: (i, me) => enemyAt(i, me) && S.board[i][1] !== 'K',
    apply: (i, me) => { S.frozen[opp(me)] = i; spend(me); S.moves.push(`📖${sqName(i)}`); Snd.freeze();
      setNote(`📖 Heaven’s Door: фигура на ${sqName(i)} заморожена и пропустит ход.`, 'good'); render(); } },
  boss_rift: { kind: 'enemy', hint: '❌ Нужна вражеская фигура (не король) в радиусе 2 от Босса.',
    ok: (i, me) => S.boss[me] && enemyAt(i, me) && S.board[i][1] !== 'K' && dist(S.boss[me].sq, i) <= 2,
    apply: (i, me) => {
      const b = S.boss[me]; if (!guarded(() => { if (strike(i, 1, '⚡ Разлом', me) === 'killed') setNote(`⚡ Портальный разлом аннигилировал фигуру на ${sqName(i)}!`, 'good'); })) return;
      b.rift = 3; S.mode = null; S.moves.push(`⚡×${sqName(i)}`); Snd.portal(); render(); } },
  boss_swap: { kind: 'portal', hint: '❌ Выберите любую другую фигуру на доске.',
    ok: (i, me) => S.boss[me] && S.board[i] && i !== S.boss[me].sq,
    apply: (i, me) => {
      const b = S.boss[me], from = b.sq;
      if (!guarded(() => { swapTags(from, i); [S.board[from], S.board[i]] = [S.board[i], S.board[from]];
        setNote(`🔄 Квантовая рокировка! Босс поменялся местами с фигурой на ${sqName(i)}.`, 'good'); })) return;
      b.swap = 4; S.mode = null; S.last = [from, i]; S.moves.push(`🔄${sqName(from)}↔${sqName(i)}`); Snd.portal(); render(); } }
};
function targetSet() {
  const t = new Set(), m = MODES[S.mode]; if (!m) return t;
  for (let i = 0; i < 64; i++) if (m.ok(i, S.turn)) t.add(i);
  return t;
}

/* ---- портальная пушка ---- */
function canPortalTo(from, to, me) {
  if (from < 0 || to < 0 || from === to) return false;
  const pc = S.board[from];
  if (!pc || pc[0] !== me || S.board[to] || S.items[to] === 'stone') return false;
  const nb = S.board.slice(), ni = S.items.slice();
  nb[to] = (pc[1] === 'P' && (to >> 3) === (me === 'w' ? 0 : 7)) ? me + 'Q' : pc; nb[from] = null;
  if (ni[to] === 'wood') ni[to] = null;
  return !inCheck(nb, ni, me);
}
function doPortal(from, to, promo = null) {
  const pc = S.board[from], me = pc[0];
  setNote(''); if (!(S.force && S.force.color !== me)) S.predict = null; S.sel = -1; S.mode = null; S.portalFrom = -1;
  S.inv[me].portalgun--;
  if (S.frozen[me] !== -1 && S.frozen[me] !== from) S.frozen[me] = -1;
  moveTags(from, to);
  S.castle = nextCastle(S.castle, pc, from, to);
  const isPromo = pc[1] === 'P' && (to >> 3) === (me === 'w' ? 0 : 7);
  S.board[to] = isPromo ? (promo || me + 'Q') : pc; S.board[from] = null; S.ep = -1;
  makeBoss(me, to); S.last = [from, to];
  Snd.portal(); S.moves.push(`🌀👑${sqName(from)}→${sqName(to)}`);
  setNote(`👑 Фигура телепортировалась на ${sqName(to)} и стала Портальным Боссом (4 HP + 3 силы)!`, 'good');
  const it = S.items[to]; if (it) { S.items[to] = null; stepOnItem(it, me, to); }
  afterMove(me);
}

/* ==========================================================================
   11. РЕСУРСЫ, ВЕРСТАК
   ========================================================================== */
function placeResource(id, sq) {
  const me = viewSide(), inv = S.inv[me];
  if (!ITEMS[id] || !ITEMS[id].place || !inv[id]) return false;
  if (S.board[sq] || S.items[sq]) { setNote('❌ Клетка занята — ресурс ставится на пустую клетку.', 'warn'); render(); return false; }
  if (S.placed) { setNote('❌ Один ресурс за ход — вы уже поставили его.', 'warn'); render(); return false; }
  inv[id]--; if (!inv[id] && S.selItem === id) S.selItem = null;
  S.items[sq] = id; S.placed = true;
  id === 'stone' ? Snd.rock() : Snd.select();
  setNote(`${ITEMS[id].ico} ${ITEMS[id].name} → ${sqName(sq)}. ${ITEMS[id].desc}.`);
  render(); return true;
}
function useConsumable(id) {
  const me = viewSide(), inv = S.inv[me], a = S.ab[me];
  if (!inv[id]) return;
  if (id === 'arrow') {
    if (!canAct()) return setNote('❌ Стрела: сейчас нельзя (не ваш ход или стенды отключены).', 'warn'), render();
    S.selItem = null; S.sel = -1; S.mode = S.mode === 'arrow' ? null : 'arrow'; Snd.select();
    setNote(S.mode ? '🏹 Выберите свою фигуру без стенда: стрела пронзит её и пробудит стенд.' : 'Стрела убрана.'); return render();
  }
  if (id === 'portalgun') {
    if (!canAct()) return setNote('❌ Сейчас нельзя открыть портал (не ваш ход или стенды отключены).', 'warn'), render();
    if (S.boss[me]) return setNote('❌ У вас уже есть Портальный Босс.', 'warn'), render();
    S.selItem = null; S.sel = -1; S.portalFrom = -1;
    S.mode = (S.mode === 'portal_src' || S.mode === 'portal_dst') ? null : 'portal_src';
    Snd.select(); setNote(S.mode ? '🌀 Выберите свою фигуру, чтобы сделать её Портальным Боссом.' : 'Портальная пушка убрана.'); return render();
  }
  inv[id]--;
  if (id === 'awp') {
    a.ammo++;
    if (!hasSniper(me)) { const k = S.board.findIndex(p => p && p[0] === me && p[1] !== 'K'); if (k !== -1) a.sniper = k; }
    setNote('🔫 АВП: +1 патрон для Manhattan Transfer.', 'good');
  } else if (id === 'bomb') { a.kqUsed = false; setNote('💣 Заряд KQ: Killer Queen готов к призыву.', 'good'); }
  else if (id === 'potion') {
    a.ts = a.md = a.kc = a.fs = a.sf = 0;
    if (S.boss[me]) Object.assign(S.boss[me], { rift: 0, swap: 0, nova: 0 });
    setNote('🧪 Эликсир: все перезарядки обнулены.', 'good');
  }
  Snd.craft(); render();
}
function craftMatch(side) { return RECIPES.find(r => r.grid.every((v, i) => v === S.craft[side][i])); }
function craftReturnAll(side) {
  S.craft[side].forEach((id, i) => { if (id) { S.inv[side][id] = (S.inv[side][id] || 0) + 1; S.craft[side][i] = null; } });
}
function craftAuto(r) {
  const me = viewSide(); craftReturnAll(me);
  const need = {}; r.grid.forEach(id => { if (id) need[id] = (need[id] || 0) + 1; });
  const miss = Object.keys(need).filter(id => (S.inv[me][id] || 0) < need[id]);
  if (miss.length) { setNote(`❌ Не хватает: ${miss.map(id => ITEMS[id].ico + ' ' + ITEMS[id].name).join(', ')}.`, 'warn'); return render(); }
  r.grid.forEach((id, i) => { if (id) { S.inv[me][id]--; S.craft[me][i] = id; } });
  Snd.select(); setNote(`🛠 Рецепт разложен: заберите ${ITEMS[r.out].ico} справа.`, 'good'); render();
}

/* ==========================================================================
   12. ВЗАИМОДЕЙСТВИЕ С ДОСКОЙ
   ========================================================================== */
function promoDialog(m) {
  S.promo = m; const box = $('promoBox'), color = S.turn; box.innerHTML = '';
  ['Q', 'R', 'B', 'N'].forEach(t => {
    const b = document.createElement('button'); b.type = 'button'; b.className = color; b.textContent = GLYPH[t] + '︎';
    b.onclick = () => { $('promo').classList.remove('show'); S.promo = null; m.portal ? doPortal(m.from, m.to, color + t) : playMove(m, color + t); };
    box.appendChild(b);
  });
  $('promo').classList.add('show');
}
let hintMap = new Map();
function onSquare(i) {
  if (S.promo) return;
  if (S.mode === 'admin') return adminSpawn(i);
  if (S.over || !isHumanTurn()) return;
  const me = S.turn, p = S.board[i];

  if (S.selItem && !p && !S.items[i]) return placeResource(S.selItem, i);

  if (S.mode) {
    const mode = MODES[S.mode];
    if (S.mode === 'kc' && p && p[0] === me && !mode.ok(i, me)) { S.sel = S.sel === i ? -1 : i; Snd.select(); return render(); }
    if (S.mode === 'portal_dst' && MODES.portal_src.ok(i, me)) { S.portalFrom = i; Snd.select(); return render(); }
    if (!dreamLocked(me) && mode.ok(i, me)) return mode.apply(i, me);
    setNote(mode.hint, 'warn'); return render();
  }
  const hint = hintMap.get(i);
  if (hint) return hint.isPromo ? promoDialog(hint) : playMove(hint);
  if (p && p[0] === me) {
    if (S.frozen[me] === i) { setNote('❄️ Эта фигура заморожена капканом и пропускает ход.', 'warn'); Snd.select(); return render(); }
    S.selItem = null; S.sel = S.sel === i ? -1 : i; Snd.select();
  } else S.sel = -1;
  render();
}

/* ==========================================================================
   13. ОТРИСОВКА
   ========================================================================== */
function renderBoard() {
  const me = S.turn, files = 'abcdefgh', frag = document.createDocumentFragment();
  hintMap = new Map();
  if (S.sel !== -1 && !S.mode && S.board[S.sel]) for (const m of legalFrom(S.board, S.items, S.sel, S.castle, S.ep)) hintMap.set(m.to, m);
  const targets = targetSet(), kind = S.mode ? MODES[S.mode].kind : '';
  const wK = findKing(S.board, 'w'), bK = findKing(S.board, 'b');
  const flyVis = S.fly.filter(z => flyVisible(z)), flyIn = new Set(flyVis.flatMap(z => flyCells(z.a))), flyDom = new Map(flyVis.map(z => [S.flipped ? z.a + 9 : z.a, z]));
  const chk = new Set();
  if (wK !== -1 && attacked(S.board, S.items, wK, 'b')) chk.add(wK);
  if (bK !== -1 && attacked(S.board, S.items, bK, 'w')) chk.add(bK);

  for (let n = 0; n < 64; n++) {
    const i = S.flipped ? 63 - n : n, r = i >> 3, c = i & 7, p = S.board[i], it = S.items[i];
    const sq = document.createElement('div');
    sq.className = 'sq ' + ((r + c) % 2 ? 'd' : 'l'); sq.dataset.i = i;
    sq.setAttribute('role', 'gridcell'); sq.setAttribute('aria-label', sqName(i) + (p ? ' ' + p : ''));
    if (S.sel === i) sq.classList.add('sel');
    if (S.last.includes(i)) sq.classList.add('last');
    if (flyIn.has(i)) sq.classList.add('fly-z');
    if (chk.has(i)) sq.classList.add('check');
    if (S.selItem && !p && !it) sq.classList.add('place');
    const add = (cls, ch) => { const e = document.createElement('span'); e.className = cls; if (ch) e.textContent = ch; sq.appendChild(e); return e; };

    if (n % 8 === 0) add('coord r', String(8 - r));
    if (n >= 56) add('coord f', files[c]);

    if (targets.has(i)) add('ring ' + (kind === 'portal' ? 'ally' : kind));
    if (kind === 'portal' && targets.has(i) && !p) add('mk portal', '🌀');
    if (hintMap.has(i)) { const cap = (p && p[0] !== me) || hintMap.get(i).enPassant || it === 'wood'; add('ring hint' + (cap ? ' cap' : '')); }
    if (S.predict && S.predict.from === i) add('ring pred');
    if (S.predict && S.predict.to === i) add('mk tr', '🔮');

    if (p) {
      if (S.frozen[p[0]] === i) add('mk tl', '❄️');
      if (S.ab.w.kqBomb === i || S.ab.b.kqBomb === i) add('mk br', '💣');
      const stw = S.ab[p[0]].st.find(s => s.sq === i); if (stw) add('mk bl', stw.old ? ABIL.find(x => x.id === stw.id).ico : ARROW_ST[stw.id].ico);
      const b = bossAt(i);
      if (b) add('hp', '❤'.repeat(S.boss[b].hp));
      const pc = add('pc ' + p[0] + (b ? ' boss' : '') + (S.ab[p[0]].sniper === i ? ' sn' : ''), glyph(p));
      if (b) pc.title = `Портальный босс (${S.boss[b].hp}/${S.boss[b].max} HP)`;
    }
    if (flyDom.has(i)) sq.appendChild(flyTowerEl(flyDom.get(i)));
    if (it) { const e = add('item', ITEMS[it].ico); e.title = `${ITEMS[it].name}: ${ITEMS[it].desc}`; }
    frag.appendChild(sq);
  }
  el.board.replaceChildren(frag);
}

function renderBars() {
  const top = S.flipped ? 'w' : 'b', bot = opp(top);
  const bars = [['Top', top, 'barTop'], ['Bot', bot, 'barBot']];
  let mat = 0; S.board.forEach(p => { if (p && p[1] !== 'K') mat += (p[0] === 'w' ? 1 : -1) * VAL[p[1]]; });
  const diff = Math.round(mat / 100);
  for (const [k, col, bar] of bars) {
    $('dot' + k).className = 'pdot ' + col;
    $('name' + k).textContent = col === 'w' ? 'Белые' : 'Чёрные';
    $(bar).classList.toggle('turn', S.turn === col && !S.over);
    $('cap' + k).innerHTML = S.captured[col].map(p => `<span class="${p[0]}">${glyph(p)}</span>`).join('');
    const adv = col === 'w' ? diff : -diff; $('score' + k).textContent = adv > 0 ? '+' + adv : '';
  }
}

function abilityButton(def, info, disabled, onclick) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'ab ' + (def.cls.startsWith('c-') || !def.cls ? def.cls : 'c-boss ' + def.cls);
  if (!def.cls) b.className = 'ab c-boss';
  b.disabled = disabled; b.classList.toggle('armed', !!info.armed);
  b.innerHTML = `<span class="ico">${def.ico}</span><b>${info.title || def.name}</b><span class="sub">${info.t}</span>`;
  b.onclick = onclick; return b;
}
function renderAbilities() {
  const me = viewSide(), a = S.ab[me], list = $('abil'), active = canAct() && S.turn === me;
  $('sideBadge').textContent = me === 'w' ? 'Белые' : 'Чёрные';
  const shown = ABIL.filter(d => a.st.some(x => x.old && x.id === d.id) || (d.id === 'kq' && a.kqBomb !== -1 && S.board[a.kqBomb]));
  if (!shown.length) { const m = document.createElement('div'); m.className = 'muted'; m.style.padding = '8px'; m.textContent = '🏹 Способностей пока нет — скрафтите Странную стрелу Бизаррини и пронзите ею свою фигуру.'; list.replaceChildren(m); }
  else list.replaceChildren(...shown.map(d => {
    const info = d.info(a, me);
    return abilityButton(d, info, !active || !!info.off, () => { if (canAct() && S.turn === me) d.run(me, a); });
  }));
  const bc = S.boss[me] ? me : S.boss[opp(me)] ? opp(me) : null, card = $('bossCard');
  card.classList.toggle('show', !!bc);
  if (!bc) return;
  const b = S.boss[bc], mine = bc === me;
  $('bossWhere').textContent = `${bc === 'w' ? 'Белые' : 'Чёрные'} · ${sqName(b.sq)}`;
  $('bossHp').textContent = `${'❤️'.repeat(b.hp)}${'🖤'.repeat(Math.max(0, b.max - b.hp))}  (${b.hp}/${b.max} HP)`;
  $('bossAbil').replaceChildren(...BOSS_ABIL.map(d => {
    const info = { t: b[d.cd] ? `Перезарядка: ${b[d.cd]}` : d.def, armed: S.mode === 'boss_' + d.id };
    return abilityButton(d, info, !mine || !active || b[d.cd] > 0, () => { if (canAct() && S.turn === me && S.boss[me]) d.run(me, S.boss[me]); });
  }));
}

function renderStatus() {
  $('turnDot').className = S.turn;
  const st = $('status'); st.className = 'status ' + (S.noteKind || '');
  const a = S.ab[S.turn];
  let main, sub;
  if (S.over) { main = S.over; sub = 'Нажмите «Новая партия», чтобы сыграть ещё.'; }
  else {
    main = (S.turn === 'w' ? 'Ход белых' : 'Ход чёрных') + (a.tsOn ? ' · ВРЕМЯ ОСТАНОВЛЕНО' : S.bonus === S.turn ? ' · бонусный ход' : '');
    sub = S.note
      || (S.selItem && ITEMS[S.selItem] ? `Выбран ${ITEMS[S.selItem].ico} ${ITEMS[S.selItem].name}: кликните по пустой клетке.`
      : dreamLocked(S.turn) ? '🧸 Вы в Детской Death Thirteen: способности отключены, ходить можно.'
      : isHumanTurn() ? 'Выберите фигуру, способность или ресурс.' : 'ИИ думает…');
  }
  $('stMain').textContent = main; $('stSub').textContent = sub;
  $('dreamLeft').textContent = `${Math.ceil(S.dream.plies / 2)} хода`;
}

function renderCraft() {
  const me = viewSide(), grid = S.craft[me], inv = S.inv[me], gridEl = $('cgrid'), frag = document.createDocumentFragment();
  grid.forEach((id, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cs'; b.textContent = id ? ITEMS[id].ico : '';
    if (id) b.title = `${ITEMS[id].name} (клик — вернуть)`;
    b.onclick = () => {
      if (grid[i]) { inv[grid[i]] = (inv[grid[i]] || 0) + 1; grid[i] = null; Snd.select(); }
      else if (S.selItem && inv[S.selItem] > 0) { grid[i] = S.selItem; if (!--inv[S.selItem]) S.selItem = null; Snd.select(); }
      render();
    };
    b.ondragover = e => e.preventDefault();
    b.ondrop = e => { e.preventDefault(); try { const d = JSON.parse(e.dataTransfer.getData('text/plain'));
      if (d.id && inv[d.id] > 0) { if (grid[i]) inv[grid[i]]++; grid[i] = d.id; if (!--inv[d.id] && S.selItem === d.id) S.selItem = null; Snd.select(); render(); } } catch (err) { /* чужой drop */ } };
    frag.appendChild(b);
  });
  gridEl.replaceChildren(frag);

  const out = $('cout'), match = craftMatch(me);
  out.classList.toggle('ready', !!match); out.textContent = match ? ITEMS[match.out].ico : '';
  out.onclick = match ? () => { S.craft[me] = Array(9).fill(null); inv[match.out] = (inv[match.out] || 0) + 1; Snd.craft();
    setNote(`🛠 Скрафчено: ${ITEMS[match.out].ico} ${ITEMS[match.out].name}. Нажмите на предмет в инвентаре.`, 'good'); render(); } : null;

  const invEl = $('inv'), ifrag = document.createDocumentFragment();
  Object.keys(ITEMS).forEach(id => {
    if (!inv[id]) return;
    const m = ITEMS[id], b = document.createElement('button'); b.type = 'button';
    b.className = 'it' + (S.selItem === id ? ' sel' : ''); b.draggable = true; b.title = `${m.name} ×${inv[id]}: ${m.desc}`;
    b.innerHTML = `${m.ico}<i>${inv[id]}</i>`;
    b.ondragstart = e => e.dataTransfer.setData('text/plain', JSON.stringify({ id }));
    b.onclick = () => { if (m.use) return useConsumable(id); S.selItem = S.selItem === id ? null : id; S.mode = null; Snd.select(); render(); };
    ifrag.appendChild(b);
  });
  invEl.replaceChildren(ifrag);

  const bn = $('itemBanner'), si = S.selItem && ITEMS[S.selItem];
  bn.classList.toggle('show', !!si);
  if (si) bn.innerHTML = `<b>${si.ico} ${si.name}:</b> ${si.desc}. <i>Клик по пустой клетке или слоту верстака; повторный клик по предмету — отмена.</i>`;

  const rec = $('recipes'); if (!rec.childElementCount) {
    RECIPES.forEach(r => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'recipe';
      b.innerHTML = `<div class="mini">${r.grid.map(id => `<span>${id ? ITEMS[id].ico : ''}</span>`).join('')}</div>
        <div><b>${ITEMS[r.out].ico} ${ITEMS[r.out].name}</b><small>${r.hint}</small></div>`;
      b.onclick = () => craftAuto(r); rec.appendChild(b);
    });
  }
}

function renderMoves() {
  const box = $('moves'), frag = document.createDocumentFragment();
  for (let i = 0; i < S.moves.length; i += 2) {
    const row = document.createElement('div'); row.className = 'mrow';
    row.innerHTML = `<span class="mn">${i / 2 + 1}.</span><span></span><span></span>`;
    row.children[1].textContent = S.moves[i] || ''; row.children[2].textContent = S.moves[i + 1] || '';
    frag.appendChild(row);
  }
  box.replaceChildren(frag); box.scrollTop = box.scrollHeight;
  $('moveCount').textContent = `${S.moves.length} ход.`;
}

function syncFly() { FLY = S.fly.map(z => z.a); }
function render() { syncFly(); syncFx(); renderBoard(); renderBars(); renderAbilities(); renderStatus(); renderCraft(); renderArrow(); renderAimButton(); renderMoves(); renderAiCard(); }

/* ==========================================================================
   13а. МИНИ-ИГРА «10 МЕТОК»: ресурсы за скорость
   ========================================================================== */
const AIM = {
  targets: 10,        // сколько меток нужно поразить
  cooldown: 3,        // через сколько своих ходов можно играть снова
  penalty: 0.5,       // штраф за промах, сек
  limit: 25,          // после этого времени попытка проваливается, сек
  tiers: [            // max — итоговое время (сек) включительно; common/rare — сколько ресурсов выдать
    { rank: 'S', max: 5,   common: 3, rare: 2 },
    { rank: 'A', max: 6.5, common: 3, rare: 1 },
    { rank: 'B', max: 8.5, common: 2, rare: 1 },
    { rank: 'C', max: 12,  common: 2, rare: 0 },
    { rank: 'D', max: 20,  common: 1, rare: 0 }
  ],
  commonPool: ['wood', 'stone', 'iron', 'powder', 'gold'],
  rarePool: ['diamond', 'clock', 'heart', 'scope']
};
const aim = { phase: 'off', side: 'w', hits: 0, misses: 0, start: 0, timer: null, raf: 0, last: null };
const aimBest = {
  get() { try { return Number(chessStorage.getItem('jojochess-aim')) || 0; } catch (e) { return 0; } },
  set(v) { try { chessStorage.setItem('jojochess-aim', String(v)); } catch (e) { /* рекорд необязателен */ } }
};
const aimSec = v => v.toFixed(2) + ' с';
const aimElapsed = () => (performance.now() - aim.start) / 1000 + aim.misses * AIM.penalty;
const aimAllowed = () => !S.over && !S.promo && isHumanTurn() && !(S.ab[viewSide()].mg > 0);

function renderAimButton() {
  const b = $('aimOpen'), cd = S.ab[viewSide()].mg;
  b.disabled = !aimAllowed();
  b.textContent = cd > 0 ? `🎯 Мини-игра: перезарядка, ходов: ${cd}` : '🎯 Мини-игра: добыть ресурсы';
  const d = $('d2Open'); d.disabled = b.disabled;
  d.textContent = cd > 0 ? `💣 Dust2: перезарядка, ходов: ${cd}` : '💣 Dust2: раунд за ресурсы';
}
function aimHud(time) {
  $('aimHits').textContent = `Метки: ${aim.hits}/${AIM.targets}`;
  $('aimMiss').textContent = `Промахи: ${aim.misses}`;
  $('aimTime').textContent = aimSec(time);
  const best = aimBest.get();
  $('aimBest').textContent = best ? `🏆 Рекорд: ${aimSec(best)}` : '🏆 Рекорда пока нет';
}
function aimTable(rank) {
  return `<table class="aim-table">${AIM.tiers.map(t => `<tr class="${t.rank === rank ? 'hit' : ''}"><td><b>${t.rank}</b></td>
    <td>до ${t.max} с</td><td>📦 ×${t.common}${t.rare ? ` + ✨ редких ×${t.rare}` : ''}</td></tr>`).join('')}</table>`;
}
function aimScreen(html) {
  const d = document.createElement('div'); d.className = 'aim-screen'; d.innerHTML = html;
  $('aimField').replaceChildren(d); return d;
}
function aimOpen() {
  if (!aimAllowed()) return;
  Object.assign(aim, { phase: 'intro', side: viewSide(), hits: 0, misses: 0, last: null });
  S.sel = -1; S.mode = null; S.selItem = null; render();
  $('aim').classList.add('show'); document.body.style.overflow = 'hidden';
  aimHud(0);
  aimScreen(`<b>Поразите ${AIM.targets} меток как можно быстрее!</b>
    <div class="muted">Промах: +${AIM.penalty} с. Чем меньше время, тем богаче добыча.</div>
    <button class="btn primary" id="aimStart" type="button">▶ Старт</button>
    ${aimTable()}
    <div class="muted" style="font-size:11.5px">📦 обычные: ${AIM.commonPool.map(id => ITEMS[id].ico).join(' ')} · ✨ редкие: ${AIM.rarePool.map(id => ITEMS[id].ico).join(' ')}<br>
    После старта следующая попытка — через ${AIM.cooldown} ваших хода.</div>`);
  $('aimStart').onclick = aimCountdown; $('aimStart').focus();
}
function aimCountdown() {
  if (aim.phase !== 'intro') return;
  aim.phase = 'count';
  let n = 3;
  const step = () => {
    if (!n) return aimGo();
    aimScreen(`<div class="aim-big">${n}</div><div class="muted">Приготовьтесь…</div>`); Snd.select(); n--;
    aim.timer = setTimeout(step, 600);
  };
  step();
}
function aimGo() {
  aim.phase = 'play'; aim.start = performance.now();
  S.ab[aim.side].mg = AIM.cooldown; render();          // попытка потрачена, даже если выйти досрочно
  $('aimField').replaceChildren(); $('aimField').classList.add('live');
  aimSpawn();
  const loop = () => {
    if (aim.phase !== 'play') return;
    const t = aimElapsed();
    if (t >= AIM.limit) return aimFinish(false);
    aimHud(t); aim.raf = requestAnimationFrame(loop);
  };
  loop();
}
function aimSpawn() {
  const field = $('aimField'), b = document.createElement('button'), size = 56, pad = 8;
  b.type = 'button'; b.className = 'aim-target'; b.setAttribute('aria-label', 'Метка');
  const w = field.clientWidth - size - pad * 2, h = field.clientHeight - size - pad * 2;
  let x, y, tries = 0;
  do { x = pad + Math.random() * w; y = pad + Math.random() * h; tries++; }       // новая метка — подальше от прошлой
  while (aim.last && Math.hypot(x - aim.last.x, y - aim.last.y) < Math.min(w, h) * .45 && tries < 40);
  aim.last = { x, y };
  b.style.left = x + 'px'; b.style.top = y + 'px';
  field.replaceChildren(b);
}
function aimShot(e) {
  if (aim.phase !== 'play' || e.button !== 0) return;
  e.preventDefault();
  if (aimElapsed() >= AIM.limit) return aimFinish(false);
  if (e.target.classList.contains('aim-target')) {
    aim.hits++; Snd.select();
    if (aim.hits >= AIM.targets) return aimFinish(true);
    aimSpawn();
  } else {
    aim.misses++; Snd.move();
    const f = $('aimField'); f.classList.add('miss'); setTimeout(() => f.classList.remove('miss'), 120);
  }
  aimHud(aimElapsed());
}
function aimReward(tier) {
  const got = {};
  const give = (pool, n) => { for (let i = 0; i < n; i++) {
    const id = pool[Math.floor(Math.random() * pool.length)];
    got[id] = (got[id] || 0) + 1; S.inv[aim.side][id] = (S.inv[aim.side][id] || 0) + 1;
  } };
  give(AIM.commonPool, tier.common); give(AIM.rarePool, tier.rare);
  return got;
}
function aimStopTimers() { clearTimeout(aim.timer); cancelAnimationFrame(aim.raf); $('aimField').classList.remove('live', 'miss'); }
function aimFinish(done) {
  const time = done ? Math.round(aimElapsed() * 100) / 100 : AIM.limit;
  aim.phase = 'end'; aimStopTimers();
  const tier = done ? AIM.tiers.find(t => time <= t.max) : null;
  const record = done && (!aimBest.get() || time < aimBest.get());
  if (record) aimBest.set(time);
  const loot = tier ? Object.entries(aimReward(tier)).map(([id, n]) => `${ITEMS[id].ico} ${ITEMS[id].name} ×${n}`) : [];
  if (tier) { Snd.craft(); setNote(`🎯 Мини-игра (${aimSec(time)}, ранг ${tier.rank}): ${loot.join(', ')}.`, 'good'); }
  else setNote('🎯 Мини-игра: слишком медленно, ресурсы не получены.', 'warn');
  render(); aimHud(time);
  aimScreen(`<div class="aim-big">${tier ? tier.rank : '⌛'}</div>
    <b>${done ? `Время: ${aimSec(time)}` : 'Время вышло!'}${record ? ' · 🏆 новый рекорд!' : ''}</b>
    ${done && aim.misses ? `<div class="muted">С учётом штрафа за промахи: +${aimSec(aim.misses * AIM.penalty)}</div>` : ''}
    ${tier ? `<div class="aim-loot">${loot.map(x => `<span>${x}</span>`).join('')}</div>` : '<div class="muted">Добычи нет — попробуйте в следующий раз.</div>'}
    <button class="btn primary" id="aimDone" type="button">Вернуться к партии</button>
    ${aimTable(tier && tier.rank)}`);
  const ok = $('aimDone'); ok.onclick = aimClose;
  setTimeout(() => { if (aim.phase === 'end') ok.focus({ preventScroll: true }); }, 500);   // чтобы лишний клик/Enter не закрыл итог
}
function aimClose() {
  if (aim.phase === 'off') return;
  if (aim.phase === 'play') setNote('🎯 Мини-игра прервана: ресурсы не получены.', 'warn');
  aim.phase = 'off'; aimStopTimers();
  $('aim').classList.remove('show'); document.body.style.overflow = '';
  render();
}
function initAim() {
  $('aimOpen').onclick = aimOpen; $('aimClose').onclick = aimClose;
  $('aimField').addEventListener('pointerdown', aimShot);
  addEventListener('keydown', e => { if (e.key === 'Escape' && aim.phase !== 'off') { e.stopImmediatePropagation(); aimClose(); } }, true);
}

/* ==========================================================================
   13б. МИНИ-ИГРА «DUST2»: раунд в стиле CS:GO — ресурсы за фраги и бомбу
   Вы — террорист (T). Убивайте ботов-CT, заложите бомбу на A или B и удержите её.
   ========================================================================== */
const D2 = {
  W: 1000, H: 700, T: 25, COLS: 40, ROWS: 28,
  roundTime: 90,      // сек до закладки бомбы
  bombTime: 20,       // сек от закладки до взрыва
  plantTime: 2.5,     // сек удержания E
  blast: 170,         // радиус взрыва, px (игрок внутри — погибает)
  vis: 440,           // дальность видимости, px
  rankKills: 8,       // сколько фрагов максимум идёт в очки ранга
  maxMoney: 16000, winMoney: 3250, lossMoney: 1400, plantMoney: 300,   // базовые суммы, ×mul сложности
  armorPrice: 650,
  tiers: [            // очки = фраги (до 8) + 2 за бомбу + 3 за выигранный раунд
    { rank: 'S', min: 10, common: 3, rare: 2, awp: 1 },
    { rank: 'A', min: 8,  common: 3, rare: 1, awp: 0 },
    { rank: 'B', min: 6,  common: 2, rare: 1, awp: 0 },
    { rank: 'C', min: 4,  common: 2, rare: 0, awp: 0 },
    { rank: 'D', min: 1,  common: 1, rare: 0, awp: 0 }
  ]
};
/* сложности: mul — множитель денег и ресурсов; spread/fire — разброс и пауза между выстрелами ботов (меньше = опаснее) */
const D2_DIFF = {
  easy:   { ico: '🟢', name: 'Новичок',      mul: 1,   hp: 60,  dmg: 6,  react: .62, spread: 1.5, fire: 1.25, speed: .85, start: 3, max: 6,  every: 9, defuse: 9, awp: 1 },
  normal: { ico: '🟡', name: 'Боец',         mul: 1.5, hp: 70,  dmg: 9,  react: .42, spread: 1.1, fire: 1.05, speed: 1,   start: 4, max: 8,  every: 7, defuse: 7, awp: 1 },
  hard:   { ico: '🟠', name: 'Ветеран',      mul: 2,   hp: 90,  dmg: 12, react: .30, spread: .9,  fire: .95,  speed: 1.1, start: 4, max: 10, every: 6, defuse: 6, awp: 2 },
  elite:  { ico: '🔴', name: 'Global Elite', mul: 3,   hp: 100, dmg: 15, react: .21, spread: .7,  fire: .85,  speed: 1.2, start: 5, max: 12, every: 5, defuse: 5, awp: 3 }
};
/* оружие: rate — пауза между выстрелами, spread/move — разброс стоя и на ходу, hs — множитель хедшота, kill — деньги за фраг */
const D2_GUNS = {
  glock:  { slot: 2, name: 'Glock-18',     price: 0,    dmg: 22,  hs: 3,   rate: .16, mag: 20, reload: 1.5, spread: .016, move: .035, rec: .008, speed: 1,    kill: 300, note: 'выдаётся бесплатно' },
  deagle: { slot: 2, name: 'Desert Eagle', price: 700,  dmg: 55,  hs: 2,   rate: .38, mag: 7,  reload: 1.8, spread: .010, move: .09,  rec: .022, speed: 1,    kill: 300, note: 'мощный пистолет' },
  nova:   { slot: 1, name: 'Nova',         price: 1050, dmg: 14,  hs: 1,   rate: .75, mag: 8,  reload: 2.4, spread: .13,  move: .02,  rec: 0,    speed: .98,  kill: 900, pellets: 8, range: 330, note: 'дробовик ближнего боя' },
  mp9:    { slot: 1, name: 'MP9',          price: 1250, dmg: 21,  hs: 2.5, rate: .07, mag: 30, reload: 1.6, spread: .026, move: .018, rec: .007, speed: 1.07, kill: 600, note: 'точен на бегу' },
  galil:  { slot: 1, name: 'Galil AR',     price: 1800, dmg: 27,  hs: 3.5, rate: .10, mag: 35, reload: 2.1, spread: .019, move: .06,  rec: .011, speed: .96,  kill: 300, note: 'доступная винтовка' },
  ak47:   { slot: 1, name: 'AK-47',        price: 2700, dmg: 36,  hs: 4,   rate: .10, mag: 30, reload: 1.6, spread: .013, move: .06,  rec: .011, speed: .94,  kill: 300, note: 'хедшот убивает сразу' },
  awp:    { slot: 1, name: 'AWP',          price: 4750, dmg: 120, hs: 1,   rate: 1.35, mag: 5, reload: 2.8, spread: .003, move: .17,  rec: 0,    speed: .85,  kill: 100, note: 'один выстрел — один труп' }
};
const D2_BOT_SPAWNS = [[33, 4], [8, 4], [17, 14], [21, 5], [20, 3]];
const d2Diff = {
  get() { try { const v = chessStorage.getItem('jojochess-d2-diff'); if (D2_DIFF[v]) return v; } catch (e) { /* необязательно */ } return this.mem; },
  set(v) { this.mem = v; try { chessStorage.setItem('jojochess-d2-diff', v); } catch (e) { /* необязательно */ } },
  mem: 'normal'
};
const d2Cash = v => Math.round(v / 50) * 50;                       // суммы кратны $50
const d2Kill$ = (gun, cfg) => d2Cash(D2_GUNS[gun].kill * cfg.mul);
const d2Loot = (tier, cfg) => ({ common: Math.round(tier.common * cfg.mul), rare: Math.round(tier.rare * cfg.mul), awp: tier.awp ? cfg.awp : 0 });

/* карта: 0 — пол, 1 — стена, 2 — ящик. Всё вырезается из сплошной стены прямоугольниками. */
const D2_GRID = (() => {
  const g = Array.from({ length: D2.ROWS }, () => Array(D2.COLS).fill(1));
  const carve = (x1, y1, x2, y2, v = 0) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) g[y][x] = v; };
  carve(14, 22, 25, 26);   // T-спавн
  carve(26, 21, 36, 25);   // выход T → Long
  carve(31, 8, 36, 21);    // Long A
  carve(4, 10, 8, 25);     // B-туннели
  carve(4, 21, 13, 25);    // нижние туннели
  carve(18, 8, 21, 22);    // Mid
  carve(16, 12, 23, 16);   // Mid (площадка)
  carve(16, 2, 24, 7);     // CT-спавн
  carve(3, 2, 12, 9);      // B-плент
  carve(13, 4, 15, 5);     // окно B ↔ CT
  carve(27, 2, 37, 9);     // A-плент
  carve(25, 3, 26, 5);     // рампа CT ↔ A
  carve(22, 10, 28, 11);   // Catwalk
  carve(27, 8, 28, 10);    // подъём на A
  carve(9, 17, 17, 18);    // проход Mid ↔ B-туннели
  [[29, 3, 30, 4], [35, 6, 36, 7], [4, 3, 5, 4], [10, 7, 11, 8], [6, 12, 7, 13], [19, 13, 20, 14], [33, 14, 34, 15], [22, 24, 23, 25]]
    .forEach(c => carve(c[0], c[1], c[2], c[3], 2));
  return g;
})();
const D2_ZONES = { A: { x: 32.5 * 25, y: 6.5 * 25, r: 58 }, B: { x: 8.5 * 25, y: 5.5 * 25, r: 58 } };
const D2_PTS = [[32, 6], [8, 5], [17, 14], [20, 4], [33, 16], [6, 16], [25, 10], [12, 17], [33, 22], [10, 23], [20, 19]];
const D2_CT_SPAWNS = [[18, 3], [20, 3], [22, 3], [18, 5], [22, 5]];
const D2_LABELS = [['CT SPAWN', 20.5, 2.9], ['T SPAWN', 19.5, 25.7], ['MID', 19.5, 10.5], ['LONG A', 33.5, 19], ['B TUNNELS', 6.5, 20],
  ['CATWALK', 25, 10.95], ['MID → B', 13, 17.5], ['LOWER TUNNELS', 8.5, 23.5], ['B WINDOW', 14.5, 4.95], ['A RAMP', 25.5, 4.95]];

const d2 = { phase: 'off', side: 'w', raf: 0, timer: null, last: 0 };
const d2inp = { keys: new Set(), ax: 500, ay: 200, fire: false, plant: false, fireId: null, joy: null };
let G = null, D2_BG = null, D2_FOG = null, d2Ctx = null, botSeq = 0;
const d2Best = {                     // рекорд отдельно для каждой сложности
  get(d) { try { return Number(chessStorage.getItem('jojochess-d2-' + d)) || 0; } catch (e) { return 0; } },
  set(d, v) { try { chessStorage.setItem('jojochess-d2-' + d, String(v)); } catch (e) { /* рекорд необязателен */ } }
};

/* ---- геометрия ---- */
const d2Solid = (tx, ty) => tx < 0 || ty < 0 || tx >= D2.COLS || ty >= D2.ROWS || D2_GRID[ty][tx] > 0;
function d2Block(x, y, r) {
  const T = D2.T;
  for (let ty = Math.floor((y - r) / T); ty <= Math.floor((y + r) / T); ty++)
    for (let tx = Math.floor((x - r) / T); tx <= Math.floor((x + r) / T); tx++) if (d2Solid(tx, ty)) return true;
  return false;
}
function d2Move(e, dx, dy, r = 9) {
  let moved = false;
  if (dx && !d2Block(e.x + dx, e.y, r)) { e.x += dx; moved = true; }
  if (dy && !d2Block(e.x, e.y + dy, r)) { e.y += dy; moved = true; }
  return moved;
}
/* луч (DDA по тайлам): расстояние до первой стены, но не больше max */
function d2Cast(x, y, ang, max) {
  const T = D2.T, dx = Math.cos(ang), dy = Math.sin(ang);
  let tx = Math.floor(x / T), ty = Math.floor(y / T);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const tdx = dx ? T / Math.abs(dx) : Infinity, tdy = dy ? T / Math.abs(dy) : Infinity;
  let nx = dx > 0 ? ((tx + 1) * T - x) / dx : dx < 0 ? (tx * T - x) / dx : Infinity;
  let ny = dy > 0 ? ((ty + 1) * T - y) / dy : dy < 0 ? (ty * T - y) / dy : Infinity;
  for (;;) {
    if (nx < ny) { if (nx > max) return max; tx += sx; if (d2Solid(tx, ty)) return nx; nx += tdx; }
    else { if (ny > max) return max; ty += sy; if (d2Solid(tx, ty)) return ny; ny += tdy; }
  }
}
function d2LOS(a, b) {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return d2Cast(a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x), d) >= d - 1;
}
/* поиск пути по тайлам (8 направлений, без срезания углов) */
function d2Path(sx, sy, tx, ty) {
  const C = D2.COLS, R = D2.ROWS, si = sy * C + sx, ti = ty * C + tx;
  if (si === ti || d2Solid(tx, ty) || d2Solid(sx, sy)) return [];
  const prev = new Int16Array(C * R).fill(-2), q = [si]; prev[si] = -1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let h = 0; h < q.length; h++) {
    const cur = q[h]; if (cur === ti) break;
    const cx = cur % C, cy = (cur / C) | 0;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (d2Solid(nx, ny) || (dx && dy && (d2Solid(cx + dx, cy) || d2Solid(cx, cy + dy)))) continue;
      const ni = ny * C + nx; if (prev[ni] !== -2) continue;
      prev[ni] = cur; q.push(ni);
    }
  }
  if (prev[ti] === -2) return [];
  const out = [];
  for (let i = ti; i !== si; i = prev[i]) out.push([i % C, (i / C) | 0]);
  return out.reverse();
}

/* ---- звук (маленький синтезатор, уважает переключатель «Звук») ---- */
function d2Audio() {
  if (!$('sound').checked) return null;
  try {
    d2Ctx = d2Ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (d2Ctx.state === 'suspended') d2Ctx.resume();
    return d2Ctx;
  } catch (e) { return null; }
}
function d2Noise(dur, vol, f0, f1) {
  const c = d2Audio(); if (!c) return;
  const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass';
  f.frequency.setValueAtTime(f0, c.currentTime); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), c.currentTime + dur);
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(c.destination); s.start();
}
function d2Tone(freq, dur, vol, type = 'sine') {
  const c = d2Audio(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + dur);
  o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + dur + .02);
}
const d2Sfx = {
  shot: () => d2Noise(.07, .22, 5000, 500), botShot: () => d2Noise(.06, .08, 2500, 400),
  hit: () => d2Tone(1500, .05, .12, 'square'), hurt: () => d2Tone(150, .12, .2, 'sawtooth'),
  awp: () => d2Noise(.4, .45, 2600, 90), shotgun: () => d2Noise(.22, .38, 3000, 150),
  beep: () => d2Tone(1100, .06, .12, 'square'), plant: () => { d2Tone(700, .12, .15, 'square'); setTimeout(() => d2Tone(1000, .2, .15, 'square'), 120); },
  boom: () => d2Noise(1.1, .5, 1800, 60), reload: () => d2Tone(300, .08, .1, 'square')
};

/* ---- раунд ---- */
function d2Bot(tx, ty, hp) {
  const T = D2.T;
  return { id: ++botSeq, x: (tx + .5) * T, y: (ty + .5) * T, hp, max: hp, ang: Math.PI / 2, path: [], pathT: 0, wait: Math.random() * 1.2,
    react: 0, cd: .5, strafe: Math.random() < .5 ? 1 : -1, strafeT: 1, last: null, lastT: 0, defuse: 0 };
}
/* kit — снаряжение на раунд: { primary, pistol, armor }, money — остаток после закупа */
function d2NewRound(diff, kit, money) {
  const T = D2.T, cfg = D2_DIFF[diff];
  const bots = D2_BOT_SPAWNS.slice(0, cfg.start).map(s => d2Bot(s[0], s[1], cfg.hp));
  const gun = id => id ? { id, ammo: D2_GUNS[id].mag } : null;
  return {
    t: D2.roundTime, diff, cfg,
    p: { x: 17.5 * T, y: 24.5 * T, hp: 100, armor: kit.armor, guns: { 1: gun(kit.primary), 2: gun(kit.pistol) }, slot: kit.primary ? 1 : 2,
      reload: 0, cd: 0, rec: 0, ang: -Math.PI / 2, moving: false, plant: 0, hurt: 0, hurtAng: 0, flash: 0 },
    bots, spawned: bots.length, spawnT: cfg.every, kills: 0, hs: 0, planted: false, bomb: null, money, killMoney: 0,
    tracers: [], feed: [], floaters: [], over: false, res: null, endT: 0, boomT: 0, beepT: 0
  };
}
const d2Held = () => G.p.guns[G.p.slot];
function d2Switch(slot) {
  const p = G && G.p; if (!p || d2.phase !== 'play') return;
  const to = slot || (p.slot === 1 ? 2 : 1);
  if (to === p.slot || !p.guns[to]) return;
  p.slot = to; p.reload = 0; p.rec = 0; p.cd = Math.max(p.cd, .35); d2Sfx.reload();
}
function d2Zone(p) {
  for (const k of ['A', 'B']) { const z = D2_ZONES[k]; if (Math.hypot(p.x - z.x, p.y - z.y) <= z.r) return k; }
  return null;
}
function d2Reload() {
  const p = G && G.p; if (!p || d2.phase !== 'play' || p.reload > 0) return;
  const h = d2Held(), w = D2_GUNS[h.id]; if (h.ammo >= w.mag) return;
  p.reload = w.reload; d2Sfx.reload();
}
function d2KillBot(b, hs, gun) {
  const reward = d2Kill$(gun, G.cfg);
  G.bots.splice(G.bots.indexOf(b), 1);
  G.kills++; const paid = Math.min(reward, D2.maxMoney - G.money); G.money += paid; G.killMoney += paid; if (hs) G.hs++;
  G.feed.unshift({ t: 3.5, txt: `Вы [${D2_GUNS[gun].name}] ▸ CT-бот${hs ? ' ☠ в голову' : ''}` }); G.feed.length = Math.min(G.feed.length, 4);
  G.floaters.push({ x: b.x, y: b.y - 14, t: 1.1, txt: `+$${reward}` });
}
function d2PlayerShoot() {
  const p = G.p, h = d2Held(), w = D2_GUNS[h.id]; h.ammo--; p.cd = w.rate; p.flash = .05;
  (h.id === 'awp' ? d2Sfx.awp : w.pellets ? d2Sfx.shotgun : d2Sfx.shot)();
  const spread = w.spread + (p.moving ? w.move : 0) + p.rec * w.rec;
  p.rec = Math.min(p.rec + 1, 8);
  let landed = false;
  for (let n = 0; n < (w.pellets || 1); n++) {
    const a = p.ang + (Math.random() - .5) * 2 * spread, ca = Math.cos(a), sa = Math.sin(a);
    const wall = d2Cast(p.x, p.y, a, w.range || 1100);
    let hitB = null, hitT = wall;
    for (const b of G.bots) {
      const bx = b.x - p.x, by = b.y - p.y, t = bx * ca + by * sa;
      if (t > 0 && t < hitT && Math.abs(-bx * sa + by * ca) < 11) { hitB = b; hitT = t; }
    }
    G.tracers.push({ x1: p.x + ca * 14, y1: p.y + sa * 14, x2: p.x + ca * hitT, y2: p.y + sa * hitT, t: .08, me: true, show: true });
    if (!hitB) continue;
    const hs = w.hs > 1 && Math.random() < .18;
    hitB.hp -= w.dmg * (hs ? w.hs : 1); hitB.last = { x: p.x, y: p.y }; hitB.lastT = 6; landed = true;
    if (hitB.hp <= 0) d2KillBot(hitB, hs, h.id);
  }
  if (landed) d2Sfx.hit();
  if (h.ammo <= 0) d2Reload();
}
function d2BotShoot(b, dist, ang) {
  const p = G.p, spread = (.035 + dist * .0003) * G.cfg.spread, err = (Math.random() - .5) * 2 * spread, a = ang + err;
  const hit = Math.abs(Math.sin(err)) * dist < 11;
  const len = hit ? dist : Math.min(dist + 40, d2Cast(b.x, b.y, a, dist + 40));
  G.tracers.push({ x1: b.x + Math.cos(a) * 14, y1: b.y + Math.sin(a) * 14, x2: b.x + Math.cos(a) * len, y2: b.y + Math.sin(a) * len, t: .08, me: false, show: dist < D2.vis + 80 });
  d2Sfx.botShot();
  if (hit) {
    let dmg = G.cfg.dmg;
    if (p.armor > 0) { p.armor = Math.max(0, p.armor - dmg * .8); dmg *= .6; }     // броня гасит 40% урона и изнашивается
    p.hp -= dmg; p.hurt = .4; p.hurtAng = Math.atan2(b.y - p.y, b.x - p.x); d2Sfx.hurt();
  }
}
function d2Follow(b, dt, speed) {
  if (!b.path.length) return;
  const T = D2.T, [tx, ty] = b.path[0], cx = (tx + .5) * T, cy = (ty + .5) * T, dx = cx - b.x, dy = cy - b.y, d = Math.hypot(dx, dy);
  if (d < 5) { b.path.shift(); return; }
  b.ang = Math.atan2(dy, dx);
  const v = speed * G.cfg.speed * dt;
  d2Move(b, dx / d * v, dy / d * v);
}
function d2Goto(b, tx, ty) { const T = D2.T; b.path = d2Path(Math.floor(b.x / T), Math.floor(b.y / T), tx, ty); }
function d2BotUpdate(b, dt) {
  const p = G.p, T = D2.T, dx = p.x - b.x, dy = p.y - b.y, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
  const sees = p.hp > 0 && dist < 560 && d2LOS(b, p);
  b.cd -= dt; b.pathT -= dt; b.lastT -= dt;
  const bomb = G.bomb, atBomb = bomb && Math.hypot(b.x - bomb.x, b.y - bomb.y) < 34;
  if (sees) { b.react += dt; b.last = { x: p.x, y: p.y }; b.lastT = 6; } else b.react = 0;
  if (sees && b.react > G.cfg.react && b.cd <= 0) { b.cd = (.42 + Math.random() * .25) * G.cfg.fire; d2BotShoot(b, dist, ang); }
  if (atBomb) {                                   // стоит на бомбе и разминирует
    b.defuse += dt; b.path = []; if (sees) b.ang = ang;
    if (b.defuse >= G.cfg.defuse) d2End('defused');
    return;
  }
  b.defuse = 0;
  if (sees) {                                     // бой: сближается, потом стрейфится
    if (dist > 230) {
      if (b.pathT <= 0) { d2Goto(b, Math.floor(p.x / T), Math.floor(p.y / T)); b.pathT = .5; }
      d2Follow(b, dt, 110);
    } else {
      b.path = []; b.strafeT -= dt;
      if (b.strafeT <= 0) { b.strafe = -b.strafe; b.strafeT = .8 + Math.random() * .9; }
      const sa = ang + Math.PI / 2 * b.strafe;
      const sv = 70 * G.cfg.speed * dt;
      if (!d2Move(b, Math.cos(sa) * sv, Math.sin(sa) * sv)) b.strafe = -b.strafe;
    }
    b.ang = ang; return;
  }
  if (bomb) {                                     // бомба поставлена — бежим разминировать
    if (b.pathT <= 0) { d2Goto(b, Math.floor(bomb.x / T), Math.floor(bomb.y / T)); b.pathT = 1; }
    d2Follow(b, dt, 120); return;
  }
  if (b.last && b.lastT > 0) {                    // потеряли из виду — идём к последней позиции
    if (b.pathT <= 0) { d2Goto(b, Math.floor(b.last.x / T), Math.floor(b.last.y / T)); b.pathT = .8; }
    d2Follow(b, dt, 105); if (!b.path.length && b.pathT > .3) b.lastT = 0; return;
  }
  if (b.path.length) { d2Follow(b, dt, 90); if (!b.path.length) b.wait = 1 + Math.random() * 1.5; }
  else if ((b.wait -= dt) <= 0) {                 // патруль: точки карты или «слышим» игрока
    const pt = Math.random() < .4 ? [Math.floor(p.x / T), Math.floor(p.y / T)] : D2_PTS[Math.floor(Math.random() * D2_PTS.length)];
    d2Goto(b, pt[0], pt[1]); if (!b.path.length) b.wait = .5;
  }
}
function d2Plant(zone) {
  const p = G.p;
  G.planted = true; G.bomb = { x: p.x, y: p.y, t: D2.bombTime, zone };
  G.feed.unshift({ t: 4, txt: `💣 Бомба заложена на ${zone}` }); G.feed.length = Math.min(G.feed.length, 4);
  d2Sfx.plant();
}
function d2Update(dt) {
  const p = G.p, T = D2.T, inp = d2inp;
  // --- игрок ---
  let mx = 0, my = 0;
  const k = inp.keys;
  if (k.has('KeyA') || k.has('ArrowLeft')) mx--; if (k.has('KeyD') || k.has('ArrowRight')) mx++;
  if (k.has('KeyW') || k.has('ArrowUp')) my--; if (k.has('KeyS') || k.has('ArrowDown')) my++;
  if (inp.joy) { mx += inp.joy.vx; my += inp.joy.vy; }
  const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
  p.moving = len > .08;
  const pv = 165 * D2_GUNS[d2Held().id].speed * dt;
  d2Move(p, mx * pv, my * pv);
  p.ang = Math.atan2(inp.ay - p.y, inp.ax - p.x);
  p.cd -= dt; p.rec = Math.max(0, p.rec - dt * 6); p.hurt = Math.max(0, p.hurt - dt); p.flash = Math.max(0, p.flash - dt);
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) { const h = d2Held(); h.ammo = D2_GUNS[h.id].mag; } }
  if (inp.fire && p.reload <= 0 && p.cd <= 0) { if (d2Held().ammo > 0) d2PlayerShoot(); else d2Reload(); }
  const zone = d2Zone(p);
  if (inp.plant && !G.planted && zone && !p.moving) { p.plant += dt; if (p.plant >= D2.plantTime) { p.plant = 0; d2Plant(zone); } }
  else p.plant = Math.max(0, p.plant - dt * 2);
  // --- боты ---
  for (const b of G.bots.slice()) d2BotUpdate(b, dt);
  if (G.over) return;
  G.spawnT -= dt;
  if (G.spawned < G.cfg.max && G.spawnT <= 0) {
    const s = D2_CT_SPAWNS[Math.floor(Math.random() * D2_CT_SPAWNS.length)];
    G.bots.push(d2Bot(s[0], s[1], G.cfg.hp)); G.spawned++; G.spawnT = G.planted ? G.cfg.every / 2 : G.cfg.every;
  }
  // --- таймеры ---
  if (G.bomb) {
    G.bomb.t -= dt; G.beepT -= dt;
    if (G.beepT <= 0) { d2Sfx.beep(); G.beepT = .08 + Math.max(0, G.bomb.t) * .05; }
    if (G.bomb.t <= 0) return d2End(Math.hypot(p.x - G.bomb.x, p.y - G.bomb.y) < D2.blast ? 'blast' : 'boom');
  } else {
    G.t -= dt; if (G.t <= 0) return d2End('time');
  }
  G.tracers = G.tracers.filter(t => (t.t -= dt) > 0);
  G.floaters = G.floaters.filter(f => { f.t -= dt; f.y -= 22 * dt; return f.t > 0; });
  G.feed = G.feed.filter(f => (f.t -= dt) > 0);
  if (p.hp <= 0) return d2End('dead');
  if (G.spawned >= G.cfg.max && !G.bots.length) d2End('wipe');
}

/* ---- конец раунда и награда ---- */
const D2_END = {
  boom:    { win: true,  ico: '💥', title: 'Бомба взорвана',             sub: 'Террористы победили' },
  wipe:    { win: true,  ico: '☠',  title: 'Все CT уничтожены',          sub: 'Террористы победили' },
  dead:    { win: false, ico: '💀', title: 'Вы погибли',                 sub: 'Контр-террористы победили' },
  blast:   { win: false, ico: '💥', title: 'Вы попали под свой взрыв',   sub: 'Нужно было отойти от бомбы' },
  defused: { win: false, ico: '🛡', title: 'Бомбу разминировали',        sub: 'Контр-террористы победили' },
  time:    { win: false, ico: '⌛', title: 'Время раунда вышло',          sub: 'Бомба так и не заложена' }
};
function d2End(reason) {
  if (G.over) return;
  G.over = true;
  const info = D2_END[reason], win = info.win;
  const cfg = G.cfg, pts = Math.min(G.kills, D2.rankKills) + (G.planted ? 2 : 0) + (win ? 3 : 0);
  const tier = D2.tiers.find(t => pts >= t.min) || null;
  const record = pts > d2Best.get(G.diff); if (record) d2Best.set(G.diff, pts);
  const got = {};
  if (tier) {
    const give = (id, n = 1) => { got[id] = (got[id] || 0) + n; S.inv[d2.side][id] = (S.inv[d2.side][id] || 0) + n; };
    const roll = (pool, n) => { for (let i = 0; i < n; i++) give(pool[Math.floor(Math.random() * pool.length)]); };
    const n = d2Loot(tier, cfg);
    roll(AIM.commonPool, n.common); roll(AIM.rarePool, n.rare); if (n.awp) give('awp', n.awp);
  }
  // деньги: поражение без единого фрага и без бомбы не умножается, чтобы не фармить мгновенными смертями
  const base = win ? D2.winMoney : D2.lossMoney, active = win || G.kills > 0 || G.planted;
  const earned = d2Cash(base * (active ? cfg.mul : 1)) + (G.planted ? d2Cash(D2.plantMoney * cfg.mul) : 0);
  const bonus = Math.min(earned, D2.maxMoney - G.money);   // не выше потолка кошелька
  G.money += bonus;
  // как в CS: выжил — оружие и остаток брони переходят в следующий раунд
  const alive = reason !== 'dead' && reason !== 'blast', p = G.p, wallet = S.cs[d2.side];
  wallet.money = G.money;
  if (alive) wallet.armor = Math.ceil(p.armor);
  else Object.assign(wallet, { primary: null, pistol: 'glock', armor: 0 });
  const loot = Object.entries(got).map(([id, n]) => `${ITEMS[id].ico} ${ITEMS[id].name} ×${n}`);
  G.res = { reason, info, win, pts, tier, record, loot, bonus, alive };
  const tag = `💣 Dust2 · ${cfg.name} (${win ? 'победа' : 'поражение'}`, cash = `💵 +$${G.killMoney + bonus}`;
  if (tier) { Snd.craft(); setNote(`${tag}, ${pts} очк., ранг ${tier.rank}): ${loot.join(', ')} · ${cash}.`, 'good'); }
  else setNote(`${tag}): ни фрагов, ни бомбы — ресурсов нет · ${cash}.`, 'warn');
  if (reason === 'boom' || reason === 'blast') { G.boomT = .001; d2Sfx.boom(); if (reason === 'blast') G.p.hp = 0; }
  d2.phase = 'ending'; G.endT = 1.8; d2inp.fire = false; d2inp.plant = false;
  render();
}
function d2ShowEnd() {
  const r = G.res;
  d2.phase = 'end';
  d2Hud(); d2Draw();
  d2Screen(`<div class="aim-big">${r.tier ? r.tier.rank : '✖'}</div>
    <b>${r.info.ico} ${r.info.title}${r.record ? ' · 🏆 новый рекорд!' : ''}</b>
    <div class="muted">${G.cfg.ico} ${G.cfg.name} (награда ×${G.cfg.mul}) · ${r.info.sub} · фраги: ${G.kills}${G.hs ? ` (в голову: ${G.hs})` : ''} · бомба: ${G.planted ? 'заложена ✔' : 'нет'} · очки: ${r.pts}</div>
    <div><span class="d2-money">$${G.money}</span> <span class="muted">за фраги +$${G.killMoney} · за раунд +$${r.bonus} · ${r.alive ? 'вы выжили — снаряжение сохранено' : 'вы погибли — снаряжение потеряно'}</span></div>
    ${r.tier ? `<div class="aim-loot">${r.loot.map(x => `<span>${x}</span>`).join('')}</div>` : '<div class="muted">Добычи нет — попробуйте в следующий раз.</div>'}
    <button class="btn primary" id="d2Done" type="button">Вернуться к партии</button>
    ${d2Table(G.cfg, r.tier && r.tier.rank)}`);
  const ok = $('d2Done'); ok.onclick = d2Close;
  setTimeout(() => { if (d2.phase === 'end') ok.focus({ preventScroll: true }); }, 500);
}

/* ---- отрисовка ---- */
function d2BuildBg() {
  const W = D2.W, H = D2.H, T = D2.T, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), hash = (a, b) => ((a * 73856093) ^ (b * 19349663)) >>> 0;
  x.fillStyle = '#2b2218'; x.fillRect(0, 0, W, H);
  for (let ty = 0; ty < D2.ROWS; ty++) for (let tx = 0; tx < D2.COLS; tx++) {
    const v = D2_GRID[ty][tx], h = hash(tx, ty), px = tx * T, py = ty * T;
    if (v === 1) {
      x.fillStyle = `hsl(30,24%,${21 + h % 5}%)`; x.fillRect(px, py, T, T);
      x.strokeStyle = '#00000035'; x.lineWidth = 1; x.strokeRect(px + .5, py + .5, T - 1, T - 1);
      continue;
    }
    x.fillStyle = `hsl(38,${42 + h % 8}%,${57 + h % 7}%)`; x.fillRect(px, py, T, T);
    x.fillStyle = '#00000012';
    for (let i = 0; i < 3; i++) x.fillRect(px + (h >> (i * 4)) % 22, py + (h >> (i * 3 + 2)) % 22, 2, 2);
    if (d2Solid(tx, ty - 1)) { x.fillStyle = '#00000038'; x.fillRect(px, py, T, 6); }
    if (d2Solid(tx - 1, ty)) { x.fillStyle = '#00000024'; x.fillRect(px, py, 5, T); }
    if (v === 2) {
      x.fillStyle = '#00000040'; x.fillRect(px + 3, py + 4, T - 2, T - 2);
      x.fillStyle = '#a2713a'; x.fillRect(px + 1, py + 1, T - 2, T - 2);
      x.strokeStyle = '#5b3b17'; x.lineWidth = 2; x.strokeRect(px + 2, py + 2, T - 4, T - 4);
      x.beginPath(); x.moveTo(px + 3, py + 3); x.lineTo(px + T - 3, py + T - 3); x.moveTo(px + T - 3, py + 3); x.lineTo(px + 3, py + T - 3); x.lineWidth = 1.5; x.stroke();
    }
  }
  for (const k of ['A', 'B']) {
    const z = D2_ZONES[k];
    x.beginPath(); x.arc(z.x, z.y, z.r, 0, Math.PI * 2);
    x.fillStyle = 'rgba(255,190,40,.22)'; x.fill(); x.setLineDash([8, 6]); x.lineWidth = 3; x.strokeStyle = 'rgba(255,170,20,.9)'; x.stroke(); x.setLineDash([]);
    x.font = '900 54px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText(k, z.x, z.y + 2);
  }
  x.font = '800 11px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(40,24,8,.62)';
  for (const [t, tx, ty] of D2_LABELS) x.fillText(t, tx * T, ty * T);
  return c;
}
function d2Hud() {
  if (!G) return;
  $('d2Kills').textContent = `${G.cfg.ico} Фраги: ${G.kills}/${G.cfg.max} · ${G.planted ? '💣 заложена' : '💣 не заложена'}`;
  const t = G.bomb ? `💣 ${Math.max(0, G.bomb.t).toFixed(1)} с` : `${Math.floor(Math.max(0, G.t) / 60)}:${String(Math.ceil(Math.max(0, G.t)) % 60).padStart(2, '0')}`;
  $('d2Time').textContent = t;
  $('d2Time').style.color = G.bomb ? 'var(--red)' : 'var(--gold)';
  $('d2Hp').textContent = `♥ ${Math.max(0, Math.ceil(G.p.hp))}${G.p.armor > 0 ? ` · 🛡 ${Math.ceil(G.p.armor)}` : ''}`;
  const best = d2Best.get(G.diff);
  $('d2Best').textContent = `${G.cfg.name} · ` + (best ? `🏆 Рекорд: ${best} очк.` : '🏆 Рекорда пока нет');
}
function d2Unit(ctx, u, fill, stroke, flash) {
  ctx.save(); ctx.translate(u.x, u.y); ctx.rotate(u.ang);
  ctx.fillStyle = '#1b1b1f'; ctx.fillRect(5, -2.5, 15, 5);
  if (flash) { ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(30, -4); ctx.lineTo(28, 0); ctx.lineTo(30, 4); ctx.closePath(); ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke();
  ctx.restore();
}
function d2Draw() {
  const cv = $('d2Cv'), ctx = cv.getContext('2d'), W = D2.W, H = D2.H;
  D2_BG = D2_BG || d2BuildBg();
  ctx.drawImage(D2_BG, 0, 0);
  if (!G) return;
  const p = G.p, now = performance.now();
  // бомба
  if (G.bomb) {
    const b = G.bomb, pulse = (Math.sin(now / 120) + 1) / 2;
    ctx.fillStyle = '#222'; ctx.fillRect(b.x - 8, b.y - 5, 16, 10); ctx.fillStyle = pulse > .5 ? '#ff3b3b' : '#6a1111'; ctx.fillRect(b.x - 5, b.y - 2, 10, 4);
  }
  // боты (только в зоне видимости)
  const seen = G.bots.filter(b => Math.hypot(b.x - p.x, b.y - p.y) < D2.vis && d2LOS(p, b));
  for (const b of seen) {
    d2Unit(ctx, b, '#4aa3ff', '#173a66', b.cd > .3);
    if (b.hp < b.max) { ctx.fillStyle = '#000b'; ctx.fillRect(b.x - 12, b.y - 19, 24, 4); ctx.fillStyle = '#ff4d6d'; ctx.fillRect(b.x - 12, b.y - 19, 24 * Math.max(0, b.hp) / b.max, 4); }
  }
  // трассеры
  for (const t of G.tracers) if (t.show) {
    ctx.strokeStyle = t.me ? `rgba(255,235,150,${t.t / .08})` : `rgba(130,195,255,${t.t / .08})`; ctx.lineWidth = t.me ? 2 : 1.4;
    ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke();
  }
  if (p.hp > 0) d2Unit(ctx, p, '#f6c453', '#6b4a0a', p.flash > 0);
  // туман видимости
  D2_FOG = D2_FOG || document.createElement('canvas'); D2_FOG.width = W; D2_FOG.height = H;
  const f = D2_FOG.getContext('2d'); f.globalCompositeOperation = 'source-over'; f.fillStyle = 'rgba(6,4,3,.74)'; f.fillRect(0, 0, W, H);
  f.globalCompositeOperation = 'destination-out';
  const g = f.createRadialGradient(p.x, p.y, 10, p.x, p.y, D2.vis);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.72, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,.15)');
  f.fillStyle = g; f.beginPath();
  const N = 170;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, d = d2Cast(p.x, p.y, a, D2.vis); f[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); }
  f.closePath(); f.fill();
  ctx.drawImage(D2_FOG, 0, 0);
  // бомба поверх тумана (маяк) + радиус взрыва
  if (G.bomb) {
    const b = G.bomb, pulse = (Math.sin(now / 120) + 1) / 2;
    ctx.fillStyle = '#222'; ctx.fillRect(b.x - 8, b.y - 5, 16, 10); ctx.fillStyle = pulse > .5 ? '#ff3b3b' : '#6a1111'; ctx.fillRect(b.x - 5, b.y - 2, 10, 4);
    ctx.beginPath(); ctx.arc(b.x, b.y, D2.blast, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,70,70,${.25 + pulse * .3})`; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.stroke(); ctx.setLineDash([]);
    const dfs = Math.max(0, ...G.bots.map(x => x.defuse));
    if (dfs > 0) { ctx.fillStyle = '#000b'; ctx.fillRect(b.x - 24, b.y - 24, 48, 6); ctx.fillStyle = '#38d9c0'; ctx.fillRect(b.x - 24, b.y - 24, 48 * dfs / G.cfg.defuse, 6); }
  }
  // взрыв
  if (G.boomT > 0 && G.bomb) {
    const k = Math.min(1, G.boomT / 1.2), b = G.bomb, gr = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 40 + k * 260);
    gr.addColorStop(0, `rgba(255,240,170,${1 - k * .5})`); gr.addColorStop(.5, `rgba(255,120,30,${.9 - k * .7})`); gr.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(b.x, b.y, 40 + k * 260, 0, Math.PI * 2); ctx.fill();
  }
  // прогресс закладки
  if (p.plant > 0) {
    ctx.fillStyle = '#000b'; ctx.fillRect(p.x - 26, p.y - 26, 52, 7); ctx.fillStyle = '#f6c453'; ctx.fillRect(p.x - 26, p.y - 26, 52 * p.plant / D2.plantTime, 7);
  }
  // указатель, откуда стреляют
  if (p.hurt > 0) {
    ctx.beginPath(); ctx.arc(p.x, p.y, 26, p.hurtAng - .45, p.hurtAng + .45); ctx.strokeStyle = `rgba(255,50,70,${Math.min(1, p.hurt * 3)})`; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = `rgba(255,0,30,${p.hurt * .35})`; ctx.fillRect(0, 0, W, H);
  }
  // всплывающие надписи
  ctx.font = '800 16px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const fl of G.floaters) { ctx.fillStyle = `rgba(143,227,107,${Math.min(1, fl.t * 2)})`; ctx.fillText(fl.txt, fl.x, fl.y); }
  d2DrawHud(ctx, W, H);
  // джойстик (тач)
  const j = d2inp.joy;
  if (j && d2.phase === 'play') {
    ctx.beginPath(); ctx.arc(j.ox, j.oy, 50, 0, Math.PI * 2); ctx.strokeStyle = '#ffffff60'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(j.ox + j.vx * 50, j.oy + j.vy * 50, 20, 0, Math.PI * 2); ctx.fillStyle = '#ffffff50'; ctx.fill();
  }
  // баннер конца раунда
  if (G.over && G.res) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, H / 2 - 56, W, 112);
    ctx.fillStyle = G.res.win ? '#f6c453' : '#6fb7ff'; ctx.font = '900 38px system-ui,sans-serif'; ctx.fillText(`${G.res.info.ico} ${G.res.info.title}`, W / 2, H / 2 - 12);
    ctx.fillStyle = '#fff'; ctx.font = '700 20px system-ui,sans-serif'; ctx.fillText(G.res.info.sub, W / 2, H / 2 + 26);
  }
}
function d2DrawHud(ctx, W, H) {
  const p = G.p;
  ctx.save(); ctx.font = '800 17px system-ui,sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000a'; ctx.fillRect(12, H - 46, 196, 34);
  ctx.fillStyle = p.hp > 35 ? '#4ade80' : '#ff4d6d'; ctx.fillRect(18, H - 41, 184 * Math.max(0, p.hp) / 100, 8);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText('♥ ' + Math.max(0, Math.ceil(p.hp)) + (p.armor > 0 ? `   🛡 ${Math.ceil(p.armor)}` : ''), 18, H - 21);
  const held = d2Held(), gw = D2_GUNS[held.id];
  ctx.fillStyle = '#000a'; ctx.fillRect(W / 2 - 120, H - 46, 240, 34);
  ctx.textAlign = 'center'; ctx.fillStyle = p.reload > 0 ? '#f6c453' : '#fff';
  ctx.fillText(p.reload > 0 ? 'Перезарядка…' : `${gw.name}   ${held.ammo} / ${gw.mag}`, W / 2, H - 29);
  if (p.guns[1]) {
    const slots = [1, 2].map(n => `${p.slot === n ? '▶ ' : ''}[${n}] ${D2_GUNS[p.guns[n].id].name}`).join('     ');
    ctx.font = '700 13px system-ui,sans-serif'; const sw = ctx.measureText(slots).width + 18;
    ctx.fillStyle = '#000a'; ctx.fillRect(W / 2 - sw / 2, H - 72, sw, 22); ctx.fillStyle = '#ddd'; ctx.fillText(slots, W / 2, H - 60);
    ctx.font = '800 17px system-ui,sans-serif';
  }
  ctx.fillStyle = '#000a'; ctx.fillRect(W - 142, H - 46, 130, 34); ctx.textAlign = 'right'; ctx.fillStyle = '#8fe36b'; ctx.fillText('$' + G.money, W - 20, H - 29);
  ctx.font = '700 14px system-ui,sans-serif';
  G.feed.forEach((fe, i) => { const w = ctx.measureText(fe.txt).width + 16; ctx.fillStyle = '#000b'; ctx.fillRect(W - 12 - w, 10 + i * 26, w, 22); ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(fe.txt, W - 20, 21 + i * 26); });
  const zone = d2Zone(p);
  let hint = '';
  if (d2.phase === 'play') {
    if (G.bomb && G.bomb.t < 9 && Math.hypot(p.x - G.bomb.x, p.y - G.bomb.y) < D2.blast) hint = '⚠ Отойдите от бомбы — взрыв заденет вас!';
    else if (G.bomb && G.bots.some(b => b.defuse > 0)) hint = '⚠ Бомбу разминируют!';
    else if (!G.planted && zone) hint = p.moving ? 'Остановитесь и удерживайте E — заложить бомбу' : 'Удерживайте E — заложить бомбу';
  }
  if (hint) { ctx.textAlign = 'center'; ctx.font = '800 18px system-ui,sans-serif'; const w = ctx.measureText(hint).width + 24; ctx.fillStyle = '#000c'; ctx.fillRect(W / 2 - w / 2, 12, w, 30); ctx.fillStyle = '#ffd36b'; ctx.fillText(hint, W / 2, 28); }
  ctx.restore();
}

/* ---- экраны, цикл, ввод ---- */
function d2Fit() {
  const box = $('d2Box'), fld = $('d2Field');
  const w = Math.max(300, Math.min(box.clientWidth - 40, (innerHeight - 190) * D2.W / D2.H));
  fld.style.width = w + 'px'; fld.style.height = w * D2.H / D2.W + 'px';
}
function d2Screen(html, lite) {
  d2ScreenOff();
  const d = document.createElement('div'); d.className = 'aim-screen d2-scr' + (lite ? ' lite' : ''); d.innerHTML = html;
  $('d2Field').appendChild(d); return d;
}
function d2ScreenOff() { $('d2Field').querySelectorAll('.d2-scr').forEach(n => n.remove()); }
function d2Table(cfg, rank) {
  return `<table class="aim-table">${D2.tiers.map(t => { const n = d2Loot(t, cfg);
    return `<tr class="${t.rank === rank ? 'hit' : ''}"><td><b>${t.rank}</b></td><td>от ${t.min} очк.</td>
    <td>📦 ×${n.common}${n.rare ? ` + ✨ редких ×${n.rare}` : ''}${n.awp ? ` + 🔫 АВП ×${n.awp}` : ''}</td></tr>`; }).join('')}</table>`;
}
/* корзина: что игрок возьмёт в раунд; платим только за то, чего ещё нет */
function d2Cost(cart, own) {
  let c = 0;
  if (cart.primary && cart.primary !== own.primary) c += D2_GUNS[cart.primary].price;
  if (cart.pistol !== own.pistol) c += D2_GUNS[cart.pistol].price;
  if (cart.buyArmor) c += D2.armorPrice;
  return c;
}
/* клик по товару: взять или отменить выбор */
function d2Pick(cart, own, id) {
  const next = { ...cart };
  if (id === 'armor') next.buyArmor = !cart.buyArmor;
  else if (D2_GUNS[id].slot === 1) next.primary = cart.primary === id ? own.primary : id;
  else next.pistol = cart.pistol === id ? own.pistol : id;
  return next;
}
function d2Shop(focusKey) {
  const own = S.cs[d2.side], cart = d2.cart, diff = d2Diff.get(), cfg = D2_DIFF[diff];
  const cost = d2Cost(cart, own), left = own.money - cost, best = d2Best.get(diff);
  const gunCard = id => {
    const w = D2_GUNS[id], slot = w.slot === 1 ? 'primary' : 'pistol', on = cart[slot] === id, mine = own[slot] === id;
    const can = on || d2Cost(d2Pick(cart, own, id), own) <= own.money;
    const price = mine ? '✔ есть' : w.price ? `$${w.price}` : 'бесплатно';
    return `<button type="button" class="d2-opt${on ? ' on' : ''}" data-buy="${id}" data-k="${id}" aria-pressed="${on}" ${can ? '' : 'disabled'}>
      <b>${w.name}</b><span class="pr">${price}</span>
      <small>урон ${w.pellets ? `${w.dmg}×${w.pellets}` : w.dmg} · ${(1 / w.rate).toFixed(1)} выстр/с · ${w.mag} патр.<br>${w.note} · фраг +$${d2Kill$(id, cfg)}</small></button>`;
  };
  const armorCan = cart.buyArmor || (own.armor < 100 && left >= D2.armorPrice);
  const group = slot => Object.keys(D2_GUNS).filter(id => D2_GUNS[id].slot === slot).map(gunCard).join('');
  $('d2Shop').innerHTML = `
    <div class="d2-sh"><span>1. Сложность — чем выше, тем больше награда</span></div>
    <div class="d2-diffs">${Object.entries(D2_DIFF).map(([id, c]) => `<button type="button" class="d2-opt${id === diff ? ' on' : ''}" data-diff="${id}" data-k="${id}" aria-pressed="${id === diff}">
      <b>${c.ico} ${c.name}</b><span class="pr">награда ×${c.mul}</span><small>ботов ${c.max} · ♥ ${c.hp} · урон ${c.dmg}<br>разминируют за ${c.defuse} с</small></button>`).join('')}</div>
    <div class="d2-reward">
      <div><b>${cfg.ico} Награда на «${cfg.name}»</b><br>🏆 победа +$${d2Cash(D2.winMoney * cfg.mul)}<br>💀 поражение +$${d2Cash(D2.lossMoney * cfg.mul)} <span class="muted">(без фрагов и бомбы $${D2.lossMoney})</span><br>💣 закладка +$${d2Cash(D2.plantMoney * cfg.mul)}<br>${best ? `🏆 рекорд: ${best} очк.` : '🏆 рекорда пока нет'}</div>
      ${d2Table(cfg)}
    </div>
    <div class="d2-sh"><span>2. Закуп · пистолеты и броня</span><span class="d2-money">💵 $${own.money}</span></div>
    <div class="d2-grid">${group(2)}
      <button type="button" class="d2-opt${cart.buyArmor ? ' on' : ''}" data-buy="armor" data-k="armor" aria-pressed="${cart.buyArmor}" ${armorCan ? '' : 'disabled'}>
        <b>🛡 Бронежилет</b><span class="pr">${own.armor >= 100 ? '✔ есть' : `$${D2.armorPrice}`}</span><small>урон по вам −40%<br>прочность сейчас: ${own.armor}${cart.buyArmor ? ' → 100' : ''}</small></button>
    </div>
    <div class="d2-sh"><span>Основное оружие</span></div>
    <div class="d2-grid">${group(1)}</div>
    <div class="muted" style="font-size:11.5px;text-align:center">Выжили в раунде — оружие и броня остаются. Погибли или вышли — снова только Glock. Деньги копятся до конца партии (максимум $${D2.maxMoney}).<br>
      Убивайте CT и заложите бомбу на A или B. Очки ранга: фраг +1 (до ${D2.rankKills}), бомба +2, победа +3. Следующий раунд — через ${AIM.cooldown} ваших хода.</div>
    <div class="d2-keys"><span><kbd>WASD</kbd>движение</span><span><kbd>Мышь</kbd>прицел · клик — огонь</span><span><kbd>E</kbd>держать — бомба</span><span><kbd>R</kbd>перезарядка</span><span><kbd>1</kbd><kbd>2</kbd><kbd>Q</kbd>оружие</span><span>📱 слева — джойстик, справа — огонь</span></div>
    <div class="d2-foot"><span>Покупка: <b>$${cost}</b> · останется <b class="pr" style="color:#8fe36b">$${left}</b></span>
      <button class="btn primary" id="d2Start" data-k="start" type="button">▶ ${cost ? 'Купить и начать' : 'Начать раунд'}</button></div>`;
  $('d2Start').onclick = d2Countdown;
  const f = focusKey && $('d2Shop').querySelector(`[data-k="${focusKey}"]`);
  if (f) f.focus({ preventScroll: true });
}
function d2ShopClick(e) {
  if (d2.phase !== 'intro') return;
  const b = e.target.closest('[data-diff],[data-buy]'); if (!b || b.disabled) return;
  if (b.dataset.diff) d2Diff.set(b.dataset.diff);
  else d2.cart = d2Pick(d2.cart, S.cs[d2.side], b.dataset.buy);
  Snd.select(); d2Shop(b.dataset.k);
}
function d2Open() {
  if (!aimAllowed()) return;
  const side = viewSide(), own = S.cs[side];
  Object.assign(d2, { phase: 'intro', side, cart: { primary: own.primary, pistol: own.pistol, buyArmor: false } });
  S.sel = -1; S.mode = null; S.selItem = null; render();
  G = null; d2ScreenOff(); d2inp.keys.clear(); d2inp.fire = d2inp.plant = false; d2inp.joy = null;
  $('d2Box').classList.add('shop'); $('d2Best').textContent = '';
  $('d2').classList.add('show'); document.body.style.overflow = 'hidden';
  d2Shop('start'); $('d2').scrollTop = 0;
}
function d2Countdown() {
  if (d2.phase !== 'intro') return;
  const own = S.cs[d2.side], c = d2.cart, cost = d2Cost(c, own);
  if (cost > own.money) return;
  d2.kit = { primary: c.primary, pistol: c.pistol, armor: c.buyArmor ? 100 : own.armor };
  d2.phase = 'count'; d2Audio();
  G = d2NewRound(d2Diff.get(), d2.kit, own.money - cost);
  $('d2Box').classList.remove('shop'); d2Fit(); $('d2').scrollTop = 0; d2Hud(); d2Draw();
  let n = 3;
  const step = () => {
    if (!n) return d2Go();
    d2Screen(`<div class="aim-big">${n}</div><div class="muted">Freeze time… займите позицию</div>`, true); Snd.select(); n--;
    d2.timer = setTimeout(step, 700);
  };
  step();
}
function d2Go() {
  d2.phase = 'play'; d2ScreenOff();
  S.ab[d2.side].mg = AIM.cooldown;                     // попытка потрачена, даже если выйти досрочно
  Object.assign(S.cs[d2.side], d2.kit, { money: G.money });   // покупка оплачена
  render();
  d2.last = performance.now(); d2.raf = requestAnimationFrame(d2Loop);
}
function d2Loop(ts) {
  if (d2.phase !== 'play' && d2.phase !== 'ending') return;
  const dt = Math.min(.05, Math.max(0, (ts - d2.last) / 1000) || 0); d2.last = ts;
  if (d2.phase === 'play') d2Update(dt);
  else {
    G.endT -= dt; if (G.boomT > 0) G.boomT += dt;
    G.tracers = G.tracers.filter(t => (t.t -= dt) > 0);
    if (G.endT <= 0) { d2ShowEnd(); return; }
  }
  d2Hud(); d2Draw();
  d2.raf = requestAnimationFrame(d2Loop);
}
function d2Close() {
  if (d2.phase === 'off') return;
  if (d2.phase === 'play') {                          // выход из боя = потеря снаряжения и наград раунда
    Object.assign(S.cs[d2.side], { primary: null, pistol: 'glock', armor: 0 });
    setNote('💣 Dust2: раунд прерван — ресурсы не получены, снаряжение потеряно.', 'warn');
  }
  d2.phase = 'off'; clearTimeout(d2.timer); cancelAnimationFrame(d2.raf);
  d2inp.keys.clear(); d2inp.fire = d2inp.plant = false; d2inp.joy = null;
  d2ScreenOff(); $('d2').classList.remove('show'); document.body.style.overflow = '';
  render();
}
function initD2() {
  $('d2Open').onclick = d2Open; $('d2Close').onclick = d2Close;
  $('d2Shop').addEventListener('click', d2ShopClick);
  const cv = $('d2Cv'), pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * D2.W / r.width, y: (e.clientY - r.top) * D2.H / r.height }; };
  const live = () => d2.phase === 'play';
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    if (!live()) return; e.preventDefault(); d2Audio();
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* не критично */ }
    const q = pos(e);
    if (e.pointerType === 'touch' && q.x < D2.W * .42 && !d2inp.joy) { d2inp.joy = { id: e.pointerId, ox: q.x, oy: q.y, vx: 0, vy: 0 }; return; }
    if (e.pointerType !== 'touch' && e.button !== 0) return;
    d2inp.ax = q.x; d2inp.ay = q.y; d2inp.fire = true; d2inp.fireId = e.pointerId;
  });
  cv.addEventListener('pointermove', e => {
    if (!live()) return; const q = pos(e), j = d2inp.joy;
    if (j && j.id === e.pointerId) { let vx = (q.x - j.ox) / 50, vy = (q.y - j.oy) / 50; const l = Math.hypot(vx, vy); if (l > 1) { vx /= l; vy /= l; } j.vx = vx; j.vy = vy; return; }
    if (e.pointerType !== 'touch' || d2inp.fireId === e.pointerId) { d2inp.ax = q.x; d2inp.ay = q.y; }
  });
  const up = e => {
    if (d2inp.joy && d2inp.joy.id === e.pointerId) d2inp.joy = null;
    if (d2inp.fireId === e.pointerId) { d2inp.fire = false; d2inp.fireId = null; }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const hold = (id, on, off) => {
    const b = $(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); on(); }); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  };
  hold('d2Plant', () => { d2inp.plant = true; }, () => { d2inp.plant = false; });
  hold('d2Reload', () => d2Reload(), () => {});
  hold('d2Swap', () => d2Switch(), () => {});
  const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  addEventListener('keydown', e => {
    if (d2.phase === 'off') return;
    if (e.key === 'Escape') { e.stopImmediatePropagation(); d2Close(); return; }
    if (d2.phase === 'intro' || d2.phase === 'end') return;   // в меню клавиши работают как обычно
    if (MOVE.has(e.code)) { d2inp.keys.add(e.code); e.preventDefault(); }
    else if (e.code === 'Digit1' || e.code === 'Digit2') { d2Switch(e.code === 'Digit1' ? 1 : 2); e.preventDefault(); }
    else if (e.code === 'KeyQ') { d2Switch(); e.preventDefault(); }
    else if (e.code === 'KeyE') { d2inp.plant = true; e.preventDefault(); }
    else if (e.code === 'KeyR') { d2Reload(); e.preventDefault(); }
  }, true);
  addEventListener('keyup', e => { d2inp.keys.delete(e.code); if (e.code === 'KeyE') d2inp.plant = false; });
  addEventListener('blur', () => { d2inp.keys.clear(); d2inp.plant = false; d2inp.fire = false; d2inp.joy = null; });
  addEventListener('resize', () => { if (d2.phase !== 'off' && d2.phase !== 'intro') d2Fit(); });
}

/* ==========================================================================
   13в. АПГРЕЙДЕР: ставим ресурс и с шансом получаем следующий по цепочке
   ========================================================================== */
const UPGRADES = {      // что ставим → что получаем и с каким шансом
  wood:    { to: 'stone',   chance: .50 },
  stone:   { to: 'iron',    chance: .45 },
  iron:    { to: 'powder',  chance: .45 },
  powder:  { to: 'gold',    chance: .40 },
  gold:    { to: 'diamond', chance: .35 },
  diamond: { to: 'clock',   chance: .35 },
  clock:   { to: 'heart',   chance: .30 },
  heart:   { to: 'scope',   chance: .30 },
  scope:   { to: 'awp',     chance: .20 }
};
const UPG_TIME = 1300;      // длительность прокрутки, мс
const upg = { open: false, side: 'w', id: 'wood', busy: false, timer: null };
const upgPct = id => Math.round(UPGRADES[id].chance * 100) + '%';

function upgRender() {
  const inv = S.inv[upg.side], id = upg.id, u = UPGRADES[id], have = inv[id] || 0;
  $('upgPick').innerHTML = Object.keys(UPGRADES).map(k => `<button type="button" data-id="${k}" class="${k === id ? 'on' : ''}" aria-pressed="${k === id}"
    title="${ITEMS[k].name} ×${inv[k] || 0}" ${inv[k] && !upg.busy ? '' : 'disabled'}>${ITEMS[k].ico}<i>${inv[k] || 0}</i></button>`).join('');
  $('upgFrom').innerHTML = `<span>${ITEMS[id].ico}</span>${ITEMS[id].name}<small class="muted">у вас: ${have}</small>`;
  $('upgTo').innerHTML = `<span>${ITEMS[u.to].ico}</span>${ITEMS[u.to].name}<small class="muted">у вас: ${inv[u.to] || 0}</small>`;
  $('upgChance').textContent = upgPct(id);
  $('upgZone').style.width = upgPct(id);
  const go = $('upgGo');
  go.disabled = upg.busy || !have;
  go.textContent = upg.busy ? 'Улучшаем…' : have ? `⬆️ Улучшить (−1 ${ITEMS[id].ico})` : `Нет ресурса «${ITEMS[id].name}»`;
  $('upgChain').innerHTML = Object.entries(UPGRADES).map(([k, v]) => `<span class="${k === id ? 'on' : ''}">${ITEMS[k].ico} → ${ITEMS[v.to].ico} <b>${upgPct(k)}</b></span>`).join('');
}
function upgReset() {
  $('upgResult').textContent = ''; $('upgFrom').className = $('upgTo').className = 'upg-slot';
  const pin = $('upgPin'); pin.style.transition = 'none'; pin.style.left = '0%';
}
function upgOpen() {
  const side = viewSide(), inv = S.inv[side];
  const id = [S.selItem, ...Object.keys(UPGRADES)].find(k => UPGRADES[k] && inv[k] > 0) || 'wood';
  Object.assign(upg, { open: true, side, id, busy: false });
  S.selItem = null; S.mode = null; render();
  upgReset(); upgRender();
  $('upg').classList.add('show'); document.body.style.overflow = 'hidden';
  $('upgClose').focus({ preventScroll: true });
}
/* исход решается и записывается сразу, анимация только показывает его — закрытие окна ничего не теряет */
function upgRoll() {
  const inv = S.inv[upg.side], id = upg.id, u = UPGRADES[id];
  if (upg.busy || !(inv[id] > 0)) return;
  upgReset(); upg.busy = true;
  const roll = Math.random(), win = roll < u.chance;
  inv[id]--; if (win) inv[u.to] = (inv[u.to] || 0) + 1;
  const msg = win ? `✅ Успех! ${ITEMS[id].ico} → ${ITEMS[u.to].ico} ${ITEMS[u.to].name}` : `💥 Неудача! Ресурс сгорел: ${ITEMS[id].ico} ${ITEMS[id].name}`;
  setNote(`⬆️ Апгрейдер: ${msg}.`, win ? 'good' : 'warn');
  // кнопки блокируем, а счётчики обновим только после прокрутки, чтобы не выдать результат заранее
  $('upgGo').disabled = true; $('upgGo').textContent = 'Улучшаем…';
  $('upgPick').querySelectorAll('button').forEach(b => { b.disabled = true; });
  const pin = $('upgPin'); void pin.offsetWidth;
  pin.style.transition = `left ${UPG_TIME}ms cubic-bezier(.12,.7,.15,1)`; pin.style.left = roll * 100 + '%';
  Snd.select();
  upg.timer = setTimeout(() => {
    upg.busy = false; upgRender();
    $(win ? 'upgTo' : 'upgFrom').classList.add(win ? 'win' : 'lose');
    $('upgResult').textContent = msg; $('upgResult').style.color = win ? 'var(--green)' : 'var(--red)';
    win ? Snd.craft() : Snd.rock();
    render();
  }, UPG_TIME + 50);
}
function upgClose() {
  if (!upg.open) return;
  upg.open = false; upg.busy = false; clearTimeout(upg.timer);
  $('upg').classList.remove('show'); document.body.style.overflow = '';
  render();
}
function initUpg() {
  $('upgOpen').onclick = upgOpen; $('upgClose').onclick = upgClose; $('upgGo').onclick = upgRoll;
  $('upgPick').addEventListener('click', e => {
    const b = e.target.closest('[data-id]'); if (!b || b.disabled || upg.busy) return;
    upg.id = b.dataset.id; upgReset(); upgRender(); Snd.select();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && upg.open) { e.stopImmediatePropagation(); upgClose(); } }, true);
}

/* ==========================================================================
   13б. СЕКРЕТ: AC-130 (набрать на клавиатуре A C 1 3 0)
   ========================================================================== */
const AC_IMG = "ac_img.webp";
const AC_VOICE_SRC = "ac_voice.mp3";
const AC_SONG_SRC = "ac_song.mp3";
const AC_CODE = [['KeyA'], ['KeyC'], ['Digit1', 'Numpad1'], ['Digit3', 'Numpad3'], ['Digit0', 'Numpad0']];
const PLUS = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
const SQUARE = [-1, 0, 1].flatMap(r => [-1, 0, 1].map(c => [r, c]));
const AC_GUNS = [
  { name: '25 мм', sub: '1 клетка · урон 1',    dmg: 1, reload: 450,  delay: 150, cells: [[0, 0]], size: 1.1 },
  { name: '40 мм', sub: 'крест · урон 1',       dmg: 1, reload: 1500, delay: 450, cells: PLUS,     size: 2.6 },
  { name: '105 мм', sub: 'зона 3×3 · урон 2',   dmg: 2, reload: 4000, delay: 900, cells: SQUARE,   size: 4.2 }
];
const gunship = { phase: 'off', side: 'w', gun: 0, ready: [0, 0, 0], firing: false, aim: null, shells: [], kills: 0, hits: 0, raf: 0, timer: null, home: null, typed: 0, typedAt: 0, auto: true, mode: 1, fightAt: 0, clock: 0, last: 0, next: new Map(), spawnAt: 0, spawned: 0, result: null, before: null };

const acAllowed = () => !S.over && !S.promo && !S.kcBusy && aim.phase === 'off' && d2.phase === 'off' && !upg.open;
function acStart(botSide) {
  if (gunship.phase !== 'off' || !acAllowed()) return;
  clearTimeout(S.aiTimer); S.aiTimer = null;
  S.sel = -1; S.mode = null; S.selItem = null; S.portalFrom = -1;
  // снимок партии: «Отбой» возвращает всё как было до вызова
  const before = { snap: snap(), craft: JSON.stringify(S.craft), inv: JSON.stringify(S.inv), force: S.force, predict: S.predict, music: BGM.isOn() };
  Object.assign(gunship, { phase: 'intro', side: botSide || viewSide(), ai: !!botSide, bot: { think: 0, draw: 0, want: null }, gun: 0, ready: [0, 0, 0], firing: false, aim: null, shells: [], kills: 0,
    clock: 0, next: new Map(), spawnAt: ASSAULT.firstSpawn, spawned: 0, result: null, before, mode: acSavedMode(), fightAt: 0 });
  $('acScope').classList.remove('danger'); acGunButtons(); render();
  if (document.activeElement) document.activeElement.blur();
  const wrap = $('boardWrap');                                   // настоящая доска временно переезжает в прицел
  gunship.home = document.createComment('board'); wrap.before(gunship.home); $('acScope').prepend(wrap);
  document.body.classList.add('ac-on'); $('ac').classList.add('show');
  const intro = $('acIntro'); intro.classList.remove('on'); void intro.offsetWidth; intro.classList.add('on');
  $('acExit').style.visibility = botSide ? 'hidden' : ''; $('ac').querySelector('.ac-title b').textContent = botSide ? 'AC-130 · ИИ ЗАЩИЩАЕТ СВОЕГО КОРОЛЯ' : 'AC-130 · ЗАЩИТИ КОРОЛЯ';
  BGM.hold(true); acSoundStart(); acInfo(botSide ? 'ИИ вызвал AC-130: ваши фигуры идут на его короля!' : 'Враги идут на вашего короля! Не дайте им дойти.');
  gunship.timer = setTimeout(acShowMenu, 2800);
}
function acShowMenu() {
  if (gunship.phase !== 'intro') return;
  clearTimeout(gunship.timer); gunship.phase = 'menu'; $('acIntro').classList.remove('on'); $('acMenu').classList.add('on');
  [...$('acMenu').querySelectorAll('.ac-mode')].forEach((b, k) => b.classList.toggle('on', k === gunship.mode));
  acInfo('Выберите сложность штурма.'); acDraw();
  if (gunship.ai) { clearTimeout(gunship.timer); gunship.timer = setTimeout(() => acBegin(acSavedMode(), true), 1100); }
}
function acBegin(mode, force) {
  if (gunship.phase !== 'menu' || (gunship.ai && !force)) return;
  gunship.mode = mode; try { chessStorage.setItem('jojochess_ac', mode); } catch (e) { /* выбор просто не запомнится */ }
  gunship.phase = 'gun'; gunship.fightAt = performance.now(); $('acMenu').classList.remove('on'); Snd.click();
  gunship.last = performance.now(); assaultStatus(); acDraw(); gunship.raf = requestAnimationFrame(acLoop);
}
const acInfo = t => { $('acInfo').textContent = t; };

/* озвучка и песня: песня приглушена, пока звучит голос, а с начала боя плавно стихает до тишины */
const AC_MUSIC = { full: .8, duck: .3, voice: 2.9, fade: 45, out: .6 };    // громкости 0…1 и длительности в секундах
const acAudio = { voice: null, song: null, timer: null };
function acSongVolume(t) {
  const m = AC_MUSIC; if (t < m.voice) return m.duck;
  if (t < m.voice + .5) return m.duck + (m.full - m.duck) * (t - m.voice) / .5;
  return m.full * Math.max(0, 1 - (t - m.voice - .5) / m.fade) ** 1.6;
}
function acSoundStop() {
  clearInterval(acAudio.timer);
  for (const k of ['voice', 'song']) { if (acAudio[k]) acAudio[k].pause(); acAudio[k] = null; }
}
function acSoundStart() {
  acSoundStop(); if (!$('sound').checked) return;
  const play = (src, volume) => { const a = new Audio(src); a.volume = volume; a.play().catch(() => {}); return a; };
  if ($('voice').checked) acAudio.voice = play(AC_VOICE_SRC, 1);
  const t0 = performance.now(), duck = !!acAudio.voice;
  const full = AC_MUSIC.voice + .5;
  const at = () => {                                             // «время» на кривой громкости
    const now = performance.now(), t = (now - t0) / 1000 + (duck ? 0 : full);   // без голоса — сразу с полной громкости
    if (t < full) return t;
    return full + (gunship.fightAt ? Math.max(0, now - Math.max(gunship.fightAt, t0 + (duck ? full : 0) * 1000)) / 1000 : 0);
  };
  const song = acAudio.song = play(AC_SONG_SRC, acSongVolume(at()));
  acAudio.timer = setInterval(() => { const v = acSongVolume(at()); song.volume = v; if (!v) { song.pause(); clearInterval(acAudio.timer); } }, 100);
}
function acSoundFadeOut() {                                     // отбой: короткое затухание вместо обрыва
  clearInterval(acAudio.timer);
  if (acAudio.voice) acAudio.voice.pause();
  const song = acAudio.song; if (!song) return;
  const from = song.volume, t0 = performance.now();
  acAudio.timer = setInterval(() => {
    const k = 1 - (performance.now() - t0) / 1000 / AC_MUSIC.out;
    if (k > 0) song.volume = from * k; else { acSoundStop(); BGM.hold(false); }
  }, 50);
}

/* ---- штурм короля: враги идут в реальном времени, подкрепления прибывают 30 секунд ---- */
const ASSAULT = {
  spawnFor: 30000, firstSpawn: 300, banner: 3000,
  step:  { P: 1900, N: 2400, B: 1700, R: 1800, Q: 1400 },        // мс на один шаг фигуры
  pool:  'PPPPPPPPPPNNNNBBBRRQ'                                  // чем чаще буква, тем чаще такое подкрепление
};
/* режимы: every — пауза между волнами (мс), batch — врагов в волне, pace — множитель времени на шаг (меньше — быстрее) */
const AC_MODES = [
  { name: 'Лёгкий',    color: '#8dffab', every: 1200, batch: 1, pace: 1.2 },
  { name: 'Средний',   color: '#ffd23f', every: 800,  batch: 1, pace: 1 },
  { name: 'Сложный',   color: '#ff9a3c', every: 550,  batch: 1, pace: .85 },
  { name: 'Кошмар',    color: '#ff4d3d', every: 700,  batch: 2, pace: .7 }
];
const acSavedMode = () => { try { const v = chessStorage.getItem('jojochess_ac'); return v !== null && AC_MODES[v] ? Number(v) : 1; } catch (e) { return 1; } };
const assaultJumps = pc => (pc[1] === 'N' ? KN : [...ORTHO, ...DIAG]);   // конь прыгает буквой «Г», остальные делают шаг на соседнюю клетку
const assaultAround = (i, pc) => assaultJumps(pc).map(([dr, dc]) => [(i >> 3) + dr, (i & 7) + dc]).filter(([r, c]) => inB(r, c)).map(([r, c]) => r * 8 + c);
const assaultPause = pc => ASSAULT.step[pc[1]] * AC_MODES[gunship.mode].pace * (.85 + Math.random() * .3);
const attackers = () => S.board.map((p, i) => (p && p[0] !== gunship.side && p[1] !== 'K' ? i : -1)).filter(i => i >= 0);
/* цена входа в клетку: пустая дешевле, чем пробиваться через фигуру или баррикаду; камень непроходим */
function assaultCost(i) {
  if (S.items[i] === 'stone') return Infinity;
  const p = S.board[i];
  if (p && p[1] !== 'K') return p[0] === gunship.side ? 2.5 : 1.8;
  if (p && p[0] !== gunship.side) return Infinity;
  return S.items[i] === 'wood' ? 2 : 1;
}
/* расстояния до короля для всех клеток (алгоритм Дейкстры от короля) */
function assaultField(pc, king) {
  const d = Array(64).fill(Infinity), done = Array(64).fill(false); d[king] = 0;
  for (;;) {
    let v = -1; for (let i = 0; i < 64; i++) if (!done[i] && d[i] < Infinity && (v < 0 || d[i] < d[v])) v = i;
    if (v < 0) return d;
    done[v] = true; const through = d[v] + assaultCost(v);
    for (const u of assaultAround(v, pc)) if (through < d[u]) d[u] = through;
  }
}
function assaultMove(from) {
  const pc = S.board[from], enemy = pc[0], king = findKing(S.board, gunship.side), field = assaultField(pc, king);
  let to = -1, best = Infinity;
  for (const v of assaultAround(from, pc)) {
    if (v !== king && ((S.board[v] && S.board[v][0] === enemy) || !(field[v] < field[from]))) continue;
    const score = v === king ? -1 : field[v] + assaultCost(v) + Math.random() * .4;
    if (score < best) { best = score; to = v; }
  }
  if (to < 0) return gunship.next.set(from, gunship.clock + 500);          // путь занят своими или камнями — ждёт
  if (to === king) return assaultEnd('lose', from, king);
  let pause = assaultPause(pc);
  if (S.board[to]) {                                                       // атака на фигуру игрока (босс теряет HP)
    if (strike(to, 1, '⚔️ Атака', enemy) === 'hurt') return gunship.next.set(from, gunship.clock + pause);
    Snd.capture();
  }
  const item = S.items[to];
  moveTags(from, to); S.board[to] = pc; S.board[from] = null; gunship.next.delete(from);
  if (item === 'wood') { S.items[to] = null; pause += 700; }
  else if (item === 'iron') { S.items[to] = null; pause += 2500; Snd.freeze(); }
  else if (item === 'powder') { S.items[to] = null; Snd.mineBoom(); if (strike(to, 1, '🧨 Мина', gunship.side) === 'killed') { gunship.kills++; return; } }
  gunship.next.set(to, gunship.clock + pause);
}
function assaultSpawn() {
  const side = gunship.side, enemy = opp(side), king = findKing(S.board, side), home = enemy === 'b' ? 0 : 7;
  const free = i => !S.board[i] && !S.items[i], all = [...Array(64).keys()];
  const rows = i => Math.abs((i >> 3) - home), safe = all.filter(i => free(i) && dist(i, king) >= 4);
  let cells = safe.filter(i => rows(i) === 0 || (rows(i) <= 3 && ((i & 7) === 0 || (i & 7) === 7)));   // дальний край и фланги
  if (!cells.length) cells = safe.filter(i => rows(i) <= 3);                                           // край занят — половина врага
  if (!cells.length) cells = safe;
  if (!cells.length) return false;
  const i = cells[Math.floor(Math.random() * cells.length)], pc = enemy + ASSAULT.pool[Math.floor(Math.random() * ASSAULT.pool.length)];
  S.board[i] = pc; gunship.spawned++; gunship.next.set(i, gunship.clock + 700 + assaultPause(pc)); Snd.select();
  const mark = acBox('ac-spawn', acRect(i)); setTimeout(() => mark.remove(), 800);
  return true;
}
function assaultStatus() {
  const left = Math.max(0, Math.ceil((ASSAULT.spawnFor - gunship.clock) / 1000));
  const text = `${AC_MODES[gunship.mode].name} · ${left ? `подкрепления: ещё ${left} с` : 'подкрепления кончились — добейте остальных'} · врагов: ${attackers().length} · уничтожено: ${gunship.kills}`;
  if ($('acInfo').textContent !== text) acInfo(text);
}
function assaultTick(dt) {
  gunship.clock += dt;
  const king = findKing(S.board, gunship.side); let changed = false;
  if (gunship.spawnAt < ASSAULT.spawnFor && gunship.clock >= gunship.spawnAt) {
    const m = AC_MODES[gunship.mode];
    for (let n = 0; n < m.batch; n++) changed = assaultSpawn() || changed;
    gunship.spawnAt += m.every;
  }
  const alive = attackers();
  for (const i of [...gunship.next.keys()]) if (!alive.includes(i)) gunship.next.delete(i);
  for (const i of alive) if (!gunship.next.has(i)) gunship.next.set(i, gunship.clock + 600 + Math.random() * 2400 + assaultPause(S.board[i]));
  const due = [...gunship.next].filter(([, t]) => t <= gunship.clock).sort((a, b) => a[1] - b[1]);
  for (const [i] of due) {
    if (gunship.phase !== 'gun') return;
    if (gunship.next.get(i) <= gunship.clock && S.board[i] && S.board[i][0] !== gunship.side) { assaultMove(i); changed = true; }
  }
  if (gunship.phase !== 'gun') return;
  if (changed) { renderBoard(); acDraw(); }
  $('acScope').classList.toggle('danger', attackers().some(i => assaultAround(i, S.board[i]).includes(king)));
  assaultStatus();
  if (gunship.clock >= ASSAULT.spawnFor && !attackers().length) assaultEnd('win');
}
function assaultEnd(result, from, king) {
  gunship.phase = 'end'; gunship.result = result; gunship.firing = false; cancelAnimationFrame(gunship.raf);
  acCancelShells(); $('acScope').classList.remove('danger');
  if (result === 'lose') {
    const pc = S.board[from]; killAt(king, pc[0]); moveTags(from, king); S.board[king] = pc; S.board[from] = null; S.last = [from, king];
    Snd.boom();
  } else Snd.craft();
  render(); $('acFx').replaceChildren(); acDraw();
  const b = document.createElement('div'); b.className = 'ac-banner'; b.style.color = result === 'win' ? '#8dffab' : '#ff6a5e';
  b.innerHTML = `${result === 'win' ? 'КОРОЛЬ СПАСЁН' : 'КОРОЛЬ ПАЛ'}<small>Уничтожено врагов: ${gunship.kills}</small>`; $('acFx').appendChild(b);
  acInfo(result === 'win' ? 'Штурм отбит.' : 'Враг добрался до короля.');
  gunship.timer = setTimeout(acExit, ASSAULT.banner);
}
function acCancelShells() {
  gunship.shells.forEach(s => { s.done = true; clearTimeout(s.timer); }); gunship.shells = [];
  $('acFx').querySelectorAll('.ac-mark').forEach(n => n.remove());
}

/* прямоугольник клетки относительно прицела */
function acRect(i) {
  const q = el.board.querySelector(`.sq[data-i="${i}"]`).getBoundingClientRect(), f = $('acFx').getBoundingClientRect();
  return { x: q.left - f.left, y: q.top - f.top, w: q.width, h: q.height };
}
function acSquareAt(x, y) {
  for (let i = 0; i < 64; i++) { const r = acRect(i); if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i; }
  return -1;
}
const acCells = (i, g) => g.cells.map(([dr, dc]) => [(i >> 3) + dr, (i & 7) + dc]).filter(([r, c]) => inB(r, c)).map(([r, c]) => r * 8 + c);
function acBox(cls, r, parent = $('acFx')) {
  const d = document.createElement('div'); d.className = cls;
  d.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`; parent.appendChild(d); return d;
}
/* постоянный слой: свои фигуры, король, зона поражения, перекрестие */
function acDraw() {
  const fx = $('acFx'); fx.querySelectorAll('.ac-friend,.ac-king,.ac-zone,.ac-cross').forEach(n => n.remove());
  S.board.forEach((p, i) => { if (p && p[0] === gunship.side) acBox(p[1] === 'K' ? 'ac-king' : 'ac-friend', acRect(i)); });
  const a = gunship.aim; if (!a) return;
  const i = acSquareAt(a.x, a.y);
  if (i >= 0) acCells(i, AC_GUNS[gunship.gun]).forEach(c => acBox('ac-zone', acRect(c)));
  const x = document.createElement('div'); x.className = 'ac-cross'; x.style.cssText = `display:block;left:${a.x}px;top:${a.y}px`; fx.appendChild(x);
}
/* тумблеры на панели: включено ровно одно орудие, отдельный тумблер — режим огня */
function acSwitch(key, title, sub, onclick) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'ac-sw'; b.setAttribute('role', 'switch');
  b.innerHTML = `<em>${key}</em><span class="ac-toggle"><span class="ac-lever"></span></span><span class="ac-lbl"><b>${title}</b><small>${sub}</small></span><span class="ac-led"></span><i></i>`;
  b.onclick = onclick; return b;
}
function acGunButtons() {
  const now = performance.now();
  [...$('acGuns').children].forEach((b, k) => {
    const left = Math.max(0, gunship.ready[k] - now);
    b.classList.toggle('on', k === gunship.gun); b.classList.toggle('load', left > 0); b.setAttribute('aria-checked', k === gunship.gun);
    b.querySelector('i').style.width = (100 - left / AC_GUNS[k].reload * 100) + '%';
  });
  const a = $('acAuto'); a.classList.toggle('on', gunship.auto); a.setAttribute('aria-checked', gunship.auto);
  const title = gunship.auto ? 'АВТО' : 'ОДИНОЧНЫЙ';
  if (a.querySelector('b').textContent !== title) {
    a.querySelector('b').textContent = title; a.querySelector('small').textContent = gunship.auto ? 'зажми и стреляй' : 'клик — выстрел';
  }
}
function acSelect(k) { gunship.gun = k; Snd.click(); if (gunship.phase === 'gun') acDraw(); acGunButtons(); }
function acToggleAuto() { gunship.auto = !gunship.auto; gunship.firing = false; Snd.click(); acGunButtons(); }
function acFire() {
  const k = gunship.gun, g = AC_GUNS[k], a = gunship.aim, now = performance.now();
  if (gunship.phase !== 'gun' || !a || now < gunship.ready[k]) return;
  const i = acSquareAt(a.x, a.y); if (i < 0) return;
  gunship.ready[k] = now + g.reload; Snd.acShot(k);
  const r = acRect(i), mark = acBox('ac-mark', r); mark.style.animationDuration = g.delay + 'ms';
  gunship.shells = gunship.shells.filter(x => !x.done);
  const shell = { done: false };
  shell.land = () => { if (shell.done) return; shell.done = true; clearTimeout(shell.timer); mark.remove(); acImpact(i, k); };
  shell.timer = setTimeout(shell.land, g.delay); gunship.shells.push(shell);
}
function acImpact(i, k) {
  const g = AC_GUNS[k], enemy = opp(gunship.side), r = acRect(i);
  Snd.acBoom(k);
  const boom = document.createElement('div'); boom.className = 'ac-boom';
  boom.style.cssText = `left:${r.x + r.w / 2}px;top:${r.y + r.h / 2}px;width:${r.w * g.size}px;height:${r.w * g.size}px`;
  $('acFx').appendChild(boom); setTimeout(() => boom.remove(), 800);
  if (k === 2) { const s = $('acScope'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); }
  const say = (c, text, color) => { const q = acRect(c), d = document.createElement('div'); d.className = 'ac-text'; d.textContent = text;
    d.style.cssText = `left:${q.x + q.w / 2}px;top:${q.y + q.h / 2}px;color:${color}`; $('acFx').appendChild(d); setTimeout(() => d.remove(), 1150); };
  for (const c of acCells(i, g)) {
    const p = S.board[c]; if (!p || p[0] !== enemy) continue;
    if (p[1] === 'K') { say(c, 'КОРОЛЬ ЦЕЛ', '#ffd23f'); continue; }
    if (strike(c, g.dmg, '✈️ AC-130', gunship.side) === 'killed') { gunship.kills++; say(c, 'УНИЧТОЖЕН', '#ff8a7a'); }
    else say(c, `БОСС: ${S.boss[enemy].hp} HP`, '#8dffab');
  }
  if (S.predict && !S.board[S.predict.from]) S.predict = null;
  assaultStatus(); render(); acDraw();
}
function acLoop() {
  if (gunship.phase !== 'gun') return;
  const now = performance.now(), dt = Math.min(100, now - gunship.last); gunship.last = now;   // в скрытой вкладке штурм стоит на паузе
  if (gunship.firing) acFire();
  if (gunship.ai) acBot(now, dt);
  assaultTick(dt);
  if (gunship.phase !== 'gun') return;
  acGunButtons(); gunship.raf = requestAnimationFrame(acLoop);
}
function acExit() {
  if (gunship.phase === 'off') return;
  const { result, before, side, kills } = gunship;
  if (gunship.ai) aiLog(result === 'win' ? `✈️ AC-130 ИИ: король спасён, сбито ${kills}` : result === 'lose' ? '✈️ AC-130 ИИ: король пал!' : '✈️ AC-130 ИИ отозван');
  acCancelShells();
  gunship.phase = 'off'; gunship.firing = false; clearTimeout(gunship.timer); cancelAnimationFrame(gunship.raf); $('acMenu').classList.remove('on');
  $('acFx').replaceChildren(); $('acScope').classList.remove('danger'); $('acIntro').classList.remove('on'); $('ac').classList.remove('show');
  gunship.home.replaceWith($('boardWrap')); document.body.classList.remove('ac-on');
  acAudio.song && !acAudio.song.paused ? acSoundFadeOut() : (acSoundStop(), BGM.hold(false));
  if (!result) {                                                 // отбой: штурм отменяется, партия возвращается к моменту вызова
    restore(before.snap); S.craft = JSON.parse(before.craft); S.inv = JSON.parse(before.inv); S.force = before.force; S.predict = before.predict;
    if (before.music && (S.boss.w || S.boss.b) && !BGM.isOn()) BGM.start();
    setNote('✈️ AC-130 отозван: штурм отменён, доска возвращена.'); render(); return aiSchedule();
  }
  // убитые ладьи больше не дают рокировку, убитая пешка — взятие на проходе
  [['wK', 63, 'wR'], ['wQ', 56, 'wR'], ['bK', 7, 'bR'], ['bQ', 0, 'bR']].forEach(([key, sq, pc]) => { if (S.board[sq] !== pc) S.castle[key] = false; });
  S.ep = -1; S.predict = null; S.force = null; S.moves.push(`✈️${result === 'win' ? '🛡' : '💀'}×${kills}`);
  if (result === 'lose') {
    S.over = `Штурм прорвался: ${side === 'w' ? 'белый король повержен. Победа чёрных!' : 'чёрный король повержен. Победа белых!'}`;
    setNote(''); return render();
  }
  setNote(`✈️ Король спасён! Уничтожено врагов: ${kills}.`, 'good');
  const waiting = opp(S.turn);
  if (inCheck(S.board, S.items, waiting)) { S.ab[S.turn].tsOn = false; return finishTurn(S.turn); }   // шах стороне, которая не ходит: ход переходит ей
  checkEnd(S.turn); pushHist(); render(); aiSchedule();
}
function initGunship() {
  $('acPlane').src = $('acIntroImg').src = AC_IMG;
  AC_GUNS.forEach((g, k) => $('acGuns').appendChild(acSwitch(k + 1, g.name, g.sub, () => acSelect(k))));
  const auto = acSwitch('F', 'АВТО', 'зажми и стреляй', acToggleAuto); auto.id = 'acAuto'; $('acGuns').after(auto);
  $('acExit').onclick = () => { if (!gunship.ai) acExit(); }; $('acIntro').onclick = acShowMenu;
  AC_MODES.forEach((m, k) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ac-btn ac-mode'; b.style.setProperty('--c', m.color);
    const total = Math.ceil((ASSAULT.spawnFor - ASSAULT.firstSpawn) / m.every) * m.batch;
    b.innerHTML = `${k + 1} · <b>${m.name}</b><span>≈${total} подкреплений за 30 с · ${['враги медленные', 'обычная скорость', 'враги быстрые', 'очень быстрые, по двое'][k]}</span>`;
    b.onclick = () => acBegin(k); $('acMenu').appendChild(b);
  });
  const fx = $('acFx'), point = e => { const f = fx.getBoundingClientRect(); gunship.aim = { x: e.clientX - f.left, y: e.clientY - f.top }; };
  fx.addEventListener('pointermove', e => { if (gunship.ai) return; point(e); if (gunship.phase === 'gun') acDraw(); });
  fx.addEventListener('pointerdown', e => { if (e.button || gunship.ai) return; e.preventDefault(); point(e); gunship.firing = gunship.auto; acDraw(); acFire(); });
  fx.addEventListener('pointerleave', () => { if (gunship.ai) return; gunship.aim = null; gunship.firing = false; if (gunship.phase === 'gun') acDraw(); });
  ['pointerup', 'pointercancel', 'blur'].forEach(t => addEventListener(t, () => { gunship.firing = false; }));
  addEventListener('resize', () => { if (gunship.phase === 'gun') { gunship.aim = null; acDraw(); } });
  addEventListener('keydown', e => {
    if (gunship.phase !== 'off') {                               // пока летит AC-130, остальные клавиши игры не работают
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.key === 'Escape') return gunship.ai ? undefined : acExit();
      if (e.code === 'KeyF' && gunship.phase === 'gun' && !gunship.ai && !e.repeat) return acToggleAuto();
      const k = ['1', '2', '3', '4'].findIndex(n => e.code === 'Digit' + n || e.code === 'Numpad' + n);
      if (k < 0 || gunship.ai) return;
      if (gunship.phase === 'menu') acBegin(k); else if (k < AC_GUNS.length) acSelect(k);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.code.startsWith('Shift')) return;
    const now = Date.now(); if (now - gunship.typedAt > 2000) gunship.typed = 0;
    gunship.typedAt = now;                                       // по физическим клавишам: работает и в русской раскладке
    gunship.typed = AC_CODE[gunship.typed].includes(e.code) ? gunship.typed + 1 : AC_CODE[0].includes(e.code) ? 1 : 0;
    if (gunship.typed === AC_CODE.length) { gunship.typed = 0; if (acAllowed()) { e.preventDefault(); acStart(); } }
  }, true);
}

/* ==========================================================================
   13г. ИИ «ЛЕГЕНДА»: пользуется всеми привилегиями игрока — стенды, Стрела, портал-пушка,
   крафт, апгрейдер, мини-игры («10 меток», Dust2) и AC-130 (с автонаводчиком)
   ========================================================================== */
const isSuper = () => isAi() && Number($('level').value) === 4;
const aiLog = t => { const x = S.aiX; if (!x) return; x.log.unshift(t); x.log.length = Math.min(x.log.length, 9); renderAiCard(); };
const aiHas = (me, id) => S.ab[me].st.some(s => s.old && s.id === id);
const aiMat = (board, c) => board.reduce((s, p) => (p && p[1] !== 'K' ? s + (p[0] === c ? VAL[p[1]] : -VAL[p[1]]) : s), 0);
const aiOwn = me => S.board.map((p, i) => (p && p[0] === me ? i : -1)).filter(i => i >= 0);
const aiFoes = me => S.board.map((p, i) => (p && p[0] !== me && p[1] !== 'K' ? i : -1)).filter(i => i >= 0);
const aiAdv = (i, c) => (c === 'w' ? 6 - (i >> 3) : (i >> 3) - 1);       // насколько пешка цвета c продвинулась
const aiPickBest = (list, f) => list.reduce((b, i) => { const s = f(i); return s > b.s ? { i, s } : b; }, { i: -1, s: -Infinity });
const aiPickRnd = a => a[Math.floor(Math.random() * a.length)];

function renderAiCard() {
  const c = $('aiCard'); if (!c) return;
  const on = isSuper(); c.style.display = on ? '' : 'none'; if (!on) return;
  const me = opp(humanSide()), a = S.ab[me], inv = S.inv[me];
  const st = [...a.st.map(s => s.old ? ABIL.find(d => d.id === s.id).ico : ARROW_ST[s.id].ico), S.boss[me] ? '👑босс' : ''].filter(Boolean).join(' ') || '—';
  const total = Object.values(inv).reduce((s, v) => s + (v || 0), 0);
  $('aiStands').textContent = `Стенды: ${st} · мини-игра: ${a.mg ? 'КД ' + a.mg : 'готова'} · ресурсов: ${total}`;
  $('aiLog').replaceChildren(...S.aiX.log.map(t => { const d = document.createElement('div'); d.textContent = t; return d; }));
}

/* какие рецепты ИИ сейчас нужны (по приоритету) и что для первого из них нужно зарезервировать */
function aiWants(me) {
  const a = S.ab[me], inv = S.inv[me], o = [];
  if (a.st.length < 3 && !inv.arrow) o.push('arrow');
  if (!S.boss[me] && !inv.portalgun) o.push('portalgun');
  if (!inv.potion) o.push('potion');
  if (aiHas(me, 'kq') && !inv.bomb) o.push('bomb');
  if (aiHas(me, 'sn') && a.ammo <= 1 && !inv.awp) o.push('awp');
  return o.map(id => RECIPES.find(r => r.out === id));
}
const aiNeed = r => { const n = {}; r.grid.forEach(id => { if (id) n[id] = (n[id] || 0) + 1; }); return n; };
const aiReserve = me => { const w = aiWants(me)[0]; return w ? aiNeed(w) : {}; };

/* ---- мини-игры: ИИ «играет» без окна, результат зависит от навыка и от выбранной вами сложности Dust2 ---- */
function aiMinigame(me) {
  const a = S.ab[me], inv = S.inv[me], got = {};
  const give = (pool, n) => { for (let i = 0; i < n; i++) { const id = aiPickRnd(pool); got[id] = (got[id] || 0) + 1; inv[id] = (inv[id] || 0) + 1; } };
  a.mg = AIM.cooldown;
  const fmt = () => Object.entries(got).map(([id, n]) => `${ITEMS[id].ico}×${n}`).join(' ');
  if (Math.random() < .5) {
    const time = Math.round((4.3 + Math.random() * 6 + Math.random() * 1.5) * 100) / 100, tier = AIM.tiers.find(t => time <= t.max);
    if (tier) { give(AIM.commonPool, tier.common); give(AIM.rarePool, tier.rare); }
    const msg = tier ? `🎯 ИИ сыграл в «10 меток»: ${time.toFixed(2)} с, ранг ${tier.rank} → ${fmt()}` : '🎯 ИИ сыграл в «10 меток»: не уложился';
    aiLog(msg); toast(msg); return;
  }
  const dk = d2Diff.get(), cfg = D2_DIFF[dk];
  const skill = { easy: 7, normal: 5.5, hard: 4.2, elite: 3.2 }[dk], winP = { easy: .8, normal: .65, hard: .5, elite: .38 }[dk];
  const kills = Math.max(0, Math.min(cfg.max, Math.round(skill + (Math.random() - .5) * 4))), win = Math.random() < winP, planted = win || Math.random() < .5;
  const pts = Math.min(kills, D2.rankKills) + (planted ? 2 : 0) + (win ? 3 : 0), tier = D2.tiers.find(t => pts >= t.min);
  if (tier) { const n = d2Loot(tier, cfg); give(AIM.commonPool, n.common); give(AIM.rarePool, n.rare); if (n.awp) { got.awp = (got.awp || 0) + n.awp; inv.awp = (inv.awp || 0) + n.awp; } }
  S.cs[me].money = Math.min(D2.maxMoney, S.cs[me].money + d2Cash((win ? D2.winMoney : D2.lossMoney) * cfg.mul));
  const msg = `💣 ИИ сыграл в Dust2 (${cfg.name}): ${win ? 'победа' : 'поражение'}, ${kills} фрагов${tier ? ', ранг ' + tier.rank + ' → ' + fmt() : ', без добычи'}`;
  aiLog(msg); toast(msg);
}

/* ---- размещение ресурса (один за ход) ---- */
function aiPlace(me) {
  const inv = S.inv[me], hu = opp(me), res = aiReserve(me), a = S.ab[me];
  const spare = id => (inv[id] || 0) - (res[id] || 0) > 0;
  const empty = i => !S.board[i] && !S.items[i] && flyZone(i) < 0;
  const hm = legalAll(S.board, S.items, hu, S.castle, -1), land = new Map();
  for (const m of hm) if (!S.board[m.to]) land.set(m.to, (land.get(m.to) || 0) + VAL[S.board[m.from][1]] / 100);
  const put = (id, sq, why) => { inv[id]--; S.items[sq] = id; S.placed = true; Snd.select(); aiLog(`${ITEMS[id].ico} ИИ: ${why} на ${sqName(sq)}`); render(); return true; };
  const cells = [...Array(64).keys()].filter(empty);
  for (const id of ['powder', 'iron']) if (spare(id)) {
    const t = aiPickBest(cells, i => land.get(i) || 0);
    if (t.i >= 0 && t.s >= 3) return put(id, t.i, id === 'powder' ? 'мина' : 'капкан');
  }
  const threat = () => { let s = 0; for (const m of legalAll(S.board, S.items, hu, S.castle, -1)) { const t = S.board[m.to]; if (t && t[0] === me && t[1] !== 'K') s += VAL[t[1]]; } return s; };
  const base = threat(), cand = cells.filter(i => land.has(i)).sort((x, y) => land.get(y) - land.get(x)).slice(0, 14);
  for (const id of ['wood', 'stone']) if (spare(id)) {
    let bc = -1, bs = 0;
    for (const c of cand) { S.items[c] = id; const red = base - threat(); S.items[c] = null; if (red > bs) { bs = red; bc = c; } }
    if (bc >= 0 && bs >= 250) return put(id, bc, id === 'wood' ? 'баррикада' : 'стена');
  }
  const mine = new Set(legalAll(S.board, S.items, me, S.castle, S.ep, S.frozen[me]).filter(m => empty(m.to)).map(m => m.to));
  const safe = [...mine].filter(i => !land.has(i));
  const want = [];
  if (a.ts || a.md || a.kc || a.sf) want.push('diamond'); if (a.ts || a.md) want.push('clock');
  if (a.kqUsed || a.d13Used) want.push('heart'); if (!hasSniper(me) || a.ammo <= 0) want.push('scope'); want.push('gold');
  for (const id of want) if (spare(id) && safe.length) return put(id, aiPickRnd(safe), 'ресурс');
  return false;
}

/* ---- стенды, Стрела, босс ---- */
function aiStands(me, can, mark) {
  const a = S.ab[me], hu = opp(me), foes = aiFoes(me), king = findKing(S.board, me), val = i => VAL[S.board[i][1]];
  const run = id => ABIL.find(d => d.id === id).run(me, a);
  if (aiHas(me, 'd13') && !a.d13Used && !S.dream.owner && can('d13') && (S.ab[hu].st.length || S.boss[hu] || S.ab[hu].tsOn)) {
    mark('d13'); run('d13'); aiLog('🧸 ИИ: Death Thirteen — ваши стенды отключены'); return true;
  }
  if (aiHas(me, 'kq')) {
    if (a.kqBomb !== -1 && S.board[a.kqBomb] && can('kq3')) { mark('kq3'); const sq = a.kqBomb; run('kq'); aiLog(`💗 ИИ: Killer Queen взрывает ${sqName(sq)}`); return true; }
    const holder = a.kqHolder !== -1 && S.board[a.kqHolder] && S.board[a.kqHolder][0] === me;
    if (holder && a.kqBomb === -1 && can('kq2')) {
      mark('kq2'); const t = aiPickBest(foes.filter(i => MODES.kq_plant.ok(i, me) && val(i) >= 300), val);
      if (t.i >= 0) { MODES.kq_plant.apply(t.i, me); aiLog(`💗 ИИ: заряд Killer Queen на ${sqName(t.i)}`); return true; }
    }
    if (!holder && !a.kqUsed && can('kq1')) {
      mark('kq1');
      const t = aiPickBest(aiOwn(me), i => Math.max(-1, ...foes.filter(f => val(f) >= 300 && dist(i, f) <= 2).map(val)));
      if (t.i >= 0 && t.s >= 300) { MODES.kq_summon.apply(t.i, me); S.mode = null; aiLog(`💗 ИИ: призвал Killer Queen на ${sqName(t.i)}`); return true; }
    }
  }
  if (aiHas(me, 'kc') && a.kc === 0 && !S.kcBusy && can('kc')) {
    mark('kc'); let bt = null; const origins = [king, ...aiOwn(me)];
    for (const i of foes) if (S.board[i][1] === 'P') for (const o of origins) if (dist(o, i) <= 2) {
      const sc = aiAdv(i, hu) * 2 + (dist(king, i) <= 3 ? 4 : 0);
      if (!bt || sc > bt.sc) bt = { i, o, sc };
    }
    if (bt && bt.sc >= 4) { S.sel = bt.o === king ? -1 : bt.o; MODES.kc.apply(bt.i, me); aiLog(`👑 ИИ: King Crimson стёр пешку ${sqName(bt.i)}`); return 1800; }
  }
  if (aiHas(me, 'sn') && hasSniper(me) && a.ammo > 0 && can('sn')) {
    mark('sn'); const t = aiPickBest(foes.filter(i => MODES.snipe.ok(i, me)), i => aiAdv(i, hu) * 2 + (dist(king, i) <= 3 ? 4 : 0));
    if (t.i >= 0 && t.s >= 4) { MODES.snipe.apply(t.i, me); aiLog(`🎯 ИИ: снайпер сбил пешку ${sqName(t.i)}`); return true; }
  }
  for (let k = 0; k < a.st.length; k++) {                                   // стенды Стрелы
    const s = a.st[k]; if (s.old || !can('st_' + s.id)) continue;
    const key = 'st_' + s.id, M = MODES[key]; mark(key); S.stIdx = k; let t = null;
    if (s.id === 'sp' || s.id === 'hg') t = aiPickBest(foes.filter(i => M.ok(i, me)), val);
    else if (s.id === 'hd') { const bm = aiPick(S.board, S.items, hu, 2, S.castle, S.ep, -1); t = bm && M.ok(bm.from, me) ? { i: bm.from } : aiPickBest(foes.filter(i => M.ok(i, me)), val); }
    else if (s.id === 'cd') { const arr = S.captured[hu], p = arr[lostPc(me)]; if (p && VAL[p[1]] >= 300) t = aiPickBest([...Array(64).keys()].filter(i => M.ok(i, me)), i => -dist(i, king)); }
    else if (s.id === 'ge') t = aiPickBest([...Array(64).keys()].filter(i => M.ok(i, me)), i => aiAdv(i, me));
    else if (s.id === 'zip') { const pr = me === 'w' ? 0 : 7, c = [...Array(64).keys()].filter(i => M.ok(i, me) && (i >> 3) === pr && S.board[W(me)][1] === 'P'); if (c.length) t = { i: c[0] }; }
    if (t && t.i >= 0 && M.ok(t.i, me)) {
      const nm = ARROW_ST[s.id].name, ic = ARROW_ST[s.id].ico; M.apply(t.i, me); S.stIdx = -1; aiLog(`${ic} ИИ: ${nm} → ${sqName(t.i)}`); return true;
    }
    S.stIdx = -1;
  }
  const b = S.boss[me];
  if (b) {
    if (b.rift === 0 && can('rift')) {
      mark('rift'); const t = aiPickBest(foes.filter(i => MODES.boss_rift.ok(i, me)), val);
      if (t.i >= 0) { MODES.boss_rift.apply(t.i, me); aiLog(`⚡ ИИ: Портальный разлом → ${sqName(t.i)}`); return true; }
    }
    if (b.nova === 0 && can('nova') && foes.filter(i => dist(i, b.sq) <= 1).length >= 2) { mark('nova'); BOSS_ABIL[2].run(me, b); aiLog('☢️ ИИ: Сверхновая цитадели'); return true; }
  }
  if (aiHas(me, 'ts') && a.ts === 0 && !a.tsOn && can('ts')) {
    mark('ts');
    if (legalAll(S.board, S.items, me, S.castle, S.ep, S.frozen[me]).some(m => S.board[m.to] && S.board[m.to][0] !== me && VAL[S.board[m.to][1]] >= 300)) { run('ts'); aiLog('♞ ИИ: The World — два хода подряд'); return true; }
  }
  if (aiHas(me, 'md') && a.md === 0 && can('md')) {
    mark('md'); const k = rewindIndex(me);
    if (k >= 0 && aiMat(S.board, me) <= aiMat(JSON.parse(S.hist[k].s).board, me) - 300) { run('md'); aiLog('♛ ИИ: Mandom — время отмотано'); return 1100; }
  }
  if (aiHas(me, 'sf') && a.sf === 0 && can('sf')) {
    mark('sf'); const hm = legalAll(S.board, S.items, hu, S.castle, -1), mm = legalAll(S.board, S.items, me, S.castle, S.ep, -1), seen = new Set(); let best = { a: -1, s: 299 };
    for (let i = 0; i < 64; i++) {
      const an = flyAnchorFor(i); if (seen.has(an)) continue; seen.add(an); if (!flyFree(an)) continue;
      const cs = flyCells(an); let s = 0;
      hm.forEach(m => { if (cs.includes(m.to)) s += VAL[S.board[m.from][1]]; }); mm.forEach(m => { if (cs.includes(m.to)) s -= VAL[S.board[m.from][1]] * 1.2; });
      if (s > best.s) best = { a: an, s };
    }
    if (best.a >= 0) { MODES.sf_place.apply(best.a, me); aiLog(`🗼 ИИ: Super Fly на ${sqName(best.a)}`); return true; }
  }
  return false;
}

/* ---- одно действие ИИ перед ходом: true | число (пауза, мс) | 'ended' | 'ac' | false ---- */
function aiSuperStep(me) {
  const x = S.aiX, a = S.ab[me], inv = S.inv[me], hu = opp(me), dl = dreamLocked(me);
  const can = (k, max = 1) => (x.done[k] || 0) < max, mark = k => { x.done[k] = (x.done[k] || 0) + 1; x.acts++; };
  if (x.acts >= 16) return false;
  try {
    if (a.mg === 0 && can('mg')) { mark('mg'); aiMinigame(me); Snd.craft(); render(); return 1300; }
    const wants = aiWants(me), res = aiReserve(me), need = wants[0] ? aiNeed(wants[0]) : {};
    const missing = Object.keys(need).filter(id => (inv[id] || 0) < need[id]);
    for (const id of Object.keys(UPGRADES)) {
      const sp = (inv[id] || 0) - (res[id] || 0), u = UPGRADES[id];
      if (sp >= 1 && can('upg', 5) && (missing.includes(u.to) || (sp >= 3 && (id === 'wood' || id === 'stone')))) {
        mark('upg'); inv[id]--; const ok = Math.random() < u.chance; if (ok) inv[u.to] = (inv[u.to] || 0) + 1;
        aiLog(`⬆️ ИИ: апгрейдер ${ITEMS[id].ico}→${ITEMS[u.to].ico} ${ok ? 'успех' : 'сгорело'}`); ok ? Snd.craft() : Snd.rock(); render(); return 800;
      }
    }
    for (const r of wants) if (can('craft_' + r.out) && Object.entries(aiNeed(r)).every(([id, n]) => (inv[id] || 0) >= n)) {
      mark('craft_' + r.out); Object.entries(aiNeed(r)).forEach(([id, n]) => { inv[id] -= n; }); inv[r.out] = (inv[r.out] || 0) + 1;
      aiLog(`🛠 ИИ скрафтил ${ITEMS[r.out].ico} ${ITEMS[r.out].name}`); Snd.craft(); render(); return 800;
    }
    if (inv.awp && can('awp')) { mark('awp'); inv.awp--; a.ammo++; if (!hasSniper(me)) { const k = S.board.findIndex(p => p && p[0] === me && p[1] !== 'K'); if (k !== -1) a.sniper = k; } aiLog('🔫 ИИ: +1 патрон АВП'); render(); return true; }
    if (inv.bomb && a.kqUsed && can('bomb')) { mark('bomb'); inv.bomb--; a.kqUsed = false; aiLog('💣 ИИ: Killer Queen перезаряжен'); render(); return true; }
    if (inv.potion && can('potion') && [a.ts, a.md, a.kc, a.sf].filter(v => v > 0).length >= 2) {
      mark('potion'); inv.potion--; a.ts = a.md = a.kc = a.fs = a.sf = 0; if (S.boss[me]) Object.assign(S.boss[me], { rift: 0, swap: 0, nova: 0 });
      aiLog('🧪 ИИ: эликсир — все перезарядки обнулены'); render(); return true;
    }
    if (!dl) {
      if (inv.arrow && can('arrow')) {
        mark('arrow'); const t = aiPickBest(aiOwn(me).filter(i => MODES.arrow.ok(i, me)), i => VAL[S.board[i][1]] === 100 ? -200 : VAL[S.board[i][1]] === 20000 ? -999 : VAL[S.board[i][1]] + Math.random() * 50);
        if (t.i >= 0 && t.s > -500) { MODES.arrow.apply(t.i, me); aiLog(`🏹 ИИ пронзил Стрелой ${sqName(t.i)}`); return 1300; }
      }
      if (inv.portalgun && !S.boss[me] && can('portal')) {
        mark('portal'); const ek = findKing(S.board, hu); let best = { f: -1, t: -1, s: -Infinity };
        for (const f of aiOwn(me)) { const pc = S.board[f]; if (pc[1] === 'K' || pc[1] === 'P' || S.frozen[me] === f) continue;
          for (let t = 0; t < 64; t++) { if (!canPortalTo(f, t, me)) continue;
            const s = -dist(t, ek) * 10 + aiFoes(me).filter(q => dist(q, t) <= 2).length * 12 + VAL[pc[1]] / 50;
            if (s > best.s) best = { f, t, s }; } }
        if (best.f >= 0) { doPortal(best.f, best.t); aiLog(`🌀 ИИ: портал → Босс на ${sqName(best.t)}`); return 'ended'; }
      }
      if (gunship.phase === 'off' && can('ac') && aiWantsAC(me)) {
        mark('ac'); x.acReady = x.n + 14; x.acUses++; aiLog('✈️ ИИ вызвал AC-130!'); acStart(me);
        if (gunship.phase !== 'off') return 'ac';
      }
      const r = aiStands(me, can, mark); if (r) return r;
    }
    if (!S.placed && can('place')) { mark('place'); if (aiPlace(me)) return 900; }
  } catch (e) { console.error('AI super step', e); }
  return false;
}
function aiWantsAC(me) {
  const x = S.aiX; if (x.n < x.acReady || x.acUses >= 2 || !acAllowed()) return false;
  if (aiFoes(me).length < 5) return false;
  return aiMat(S.board, me) <= -200 || Math.random() < .3;
}

/* ---- наводчик AC-130 для ИИ: выбирает самые опасные цели, подбирает орудие и стреляет с упреждением ---- */
function acBot(now, dt) {
  const g = gunship, b = g.bot, king = findKing(S.board, g.side); if (king < 0) return;
  if (!g.aim) { const kr = acRect(king); g.aim = { x: kr.x + kr.w / 2, y: kr.y + kr.h / 2 }; }
  if (b.tx !== undefined) {
    const a = g.aim, k = Math.min(1, dt / 90); a.x += (b.tx - a.x) * k; a.y += (b.ty - a.y) * k;
    if (now - b.draw > 50) { b.draw = now; acDraw(); }
    if (b.want && (Math.hypot(b.tx - a.x, b.ty - a.y) < b.r || now > b.want.by)) { acFire(); b.want = null; }
  }
  if (now < b.think || b.want) return;
  b.think = now + 260 + Math.random() * 200;
  const foes = attackers(); if (!foes.length) return;
  const fN = assaultField('bN', king), fO = assaultField('bB', king);
  const fld = i => (S.board[i][1] === 'N' ? fN : fO)[i], w = {};
  foes.forEach(i => { w[i] = 1 / (.6 + Math.min(fld(i), 30)); });
  const stepOf = i => {
    const pc = S.board[i], f = pc[1] === 'N' ? fN : fO; let to = i, best = Infinity;
    for (const v of assaultAround(i, pc)) {
      if (v !== king && (S.board[v] || !(f[v] < f[i]))) continue;
      const sc = f[v] + assaultCost(v); if (sc < best) { best = sc; to = v; }
    }
    return to;
  };
  let bestS = 0, pick = null;
  for (let k = 0; k < 3; k++) {
    if (g.ready[k] > now + 60) continue;
    const gun = AC_GUNS[k], lead = gun.delay + 120, pos = {};
    foes.forEach(i => { pos[i] = (g.next.get(i) - g.clock < lead) ? stepOf(i) : i; });
    for (let c = 0; c < 64; c++) {
      const cells = acCells(c, gun); let s = 0;
      for (const i of foes) if (cells.includes(pos[i])) s += w[i];
      s *= [1, .85, .72][k];
      if (s > bestS) { bestS = s; pick = { k, c }; }
    }
  }
  if (!pick) return;
  if (Math.random() < .08) pick.c = aiPickRnd(acCells(pick.c, { cells: SQUARE }));      // иногда наводчик мажет на клетку
  g.gun = pick.k; acGunButtons();
  const r = acRect(pick.c); b.tx = r.x + r.w / 2; b.ty = r.y + r.h / 2; b.r = r.w * .22; b.want = { by: now + 900 };
}

/* ==========================================================================
   14. НОВАЯ ПАРТИЯ, КОНТРОЛЫ, АДМИНКА
   ========================================================================== */
function initGame() {
  clearTimeout(S.aiTimer); BGM.stop();
  resetState();
  S.flipped = isAi() && humanSide() === 'b';
  $('promo').classList.remove('show');
  $('side').disabled = !isAi(); $('level').disabled = !isAi();
  setNote('Выберите фигуру, способность или ресурс.');
  pushHist(); Snd.select(); render(); aiSchedule(); prefs.save();
}

function adminSpawn(i) {
  const type = $('admType').value, col = $('admColor').value;
  killOrClear(i);
  if (type !== 'DEL') S.board[i] = col + type;
  setNote(type === 'DEL' ? `⚡ Админ: клетка ${sqName(i)} очищена.` : `⚡ Админ: фигура установлена на ${sqName(i)}.`);
  Snd.admin(); render();
}
function killOrClear(i) { dropTags(i); S.board[i] = null; S.items[i] = null; }

function initAdmin() {
  const side = () => ($('admSide').value === 'cur' ? S.turn : $('admSide').value);
  const act = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = label;
    b.onclick = () => { fn(S.ab[side()], side()); Snd.admin(); render(); }; $('admBtns').appendChild(b); };
  act('✨ Зарядить всё', (a, c) => { Object.assign(a, { mg: 0, ts: 0, md: 0, kc: 0, fs: 0, sf: 0, d13Used: false, kqUsed: false }); a.ammo += 3;
    if (S.boss[c]) Object.assign(S.boss[c], { hp: S.boss[c].max, rift: 0, swap: 0, nova: 0 }); });
  act('♞ КД The World', a => { a.ts = 0; a.tsOn = false; });
  act('♛ КД Mandom', a => { a.md = 0; });
  act('🎯 +3 патрона', a => { a.ammo += 3; });
  act('🎯 Снайпер на выбранную', (a, c) => { if (S.sel !== -1 && S.board[S.sel]) S.ab[S.board[S.sel][0]].sniper = S.sel; });
  act('🔮 КД Epitaph', a => { a.fs = 0; });
  act('👑 КД King Crimson', a => { a.kc = 0; });
  act('🗼 КД Super Fly', a => { a.sf = 0; });
  act('🎯 КД мини-игры', a => { a.mg = 0; });
  act('🗼 Убрать башни', () => { S.fly = []; syncFly(); });
  act('🧸 Заряд Death 13', a => { a.d13Used = false; });
  act('💤 Вкл/выкл сон', (a, c) => { S.dream = S.dream.owner ? { owner: null, plies: 0 } : { owner: c, plies: 4 }; });
  act('💗 Заряд KQ', a => { a.kqUsed = false; });
  Object.keys(ITEMS).forEach(id => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = `${ITEMS[id].ico} +1`; b.title = ITEMS[id].name;
    b.onclick = () => { S.inv[side()][id] = (S.inv[side()][id] || 0) + 1; Snd.admin(); render(); }; $('admItems').appendChild(b);
  });
  const more = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = label;
    b.onclick = () => { fn(); Snd.admin(); render(); }; $('admItems').appendChild(b); };
  more('📦 Все ×5', () => Object.keys(ITEMS).forEach(id => { if (ITEMS[id].place) S.inv[side()][id] = (S.inv[side()][id] || 0) + 5; }));
  more('🗑 Очистить', () => { S.inv[side()] = {}; S.selItem = null; });
  more('🔓 Сброс лимита ресурса', () => { S.placed = false; });
  $('admSpawn').onclick = e => { S.mode = S.mode === 'admin' ? null : 'admin'; e.currentTarget.classList.toggle('act', S.mode === 'admin');
    setNote(S.mode === 'admin' ? '⚡ Админ: кликайте по клеткам, чтобы ставить/удалять фигуры.' : 'Режим спавна выключен.'); render(); };
}

function bindUi() {
  const bd = el.board;
  bd.addEventListener('click', e => { const s = e.target.closest('.sq'); if (s) onSquare(Number(s.dataset.i)); });
  bd.addEventListener('dragover', e => { const s = e.target.closest('.sq'); if (s) { e.preventDefault(); s.classList.add('over'); } });
  bd.addEventListener('dragleave', e => { const s = e.target.closest('.sq'); if (s) s.classList.remove('over'); });
  bd.addEventListener('drop', e => {
    const s = e.target.closest('.sq'); if (!s) return; e.preventDefault(); s.classList.remove('over');
    try { const d = JSON.parse(e.dataTransfer.getData('text/plain')); if (d && d.id && isHumanTurn() && !S.over) placeResource(d.id, Number(s.dataset.i)); } catch (err) { /* чужой drop */ }
  });
  $('newBtn').onclick = initGame; $('mode').onchange = initGame; $('side').onchange = initGame;
  $('level').onchange = () => { prefs.save(); render(); }; $('sound').onchange = () => { prefs.save(); if (!$('sound').checked) BGM.stop(); }; $('voice').onchange = prefs.save;
  $('flipBtn').onclick = () => { S.flipped = !S.flipped; render(); };
  $('bgmBtn').onclick = () => BGM.toggle();
  $('bgmFileBtn').onclick = () => $('bgmFile').click();
  $('bgmFile').onchange = e => { const f = e.target.files && e.target.files[0]; if (f) { BGM.setFile(f); toast('🎵 Трек: ' + f.name); } };
  $('craftClear').onclick = () => { craftReturnAll(viewSide()); Snd.select(); render(); };
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { S.mode = null; S.sel = -1; S.selItem = null; S.portalFrom = -1; S.promo = null; $('promo').classList.remove('show'); setNote(''); render(); }
  });
}

/* ---- запуск ---- */
(async function boot() {
  chessStorage = await getChessStorage();
  const p = prefs.load();
  if (p.mode) $('mode').value = p.mode; if (p.side) $('side').value = p.side; if (p.level) $('level').value = p.level;
  if (p.sound === false) $('sound').checked = false; if (p.voice === false) $('voice').checked = false;
  bindUi(); initAim(); initD2(); initUpg(); initAdmin(); initGunship(); initGame();
  window.__jojo = { S, playMove, legalAll, aiPick };   // для отладки из консоли
})();
