/* ===== Логика сайта IgriOnlain ===== */
(function () {
"use strict";

function $(id) { return document.getElementById(id) || document.createElement("div"); }
function load(key, def) {
  try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch (e) { return def; }
}
function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function rnd(n) { return Math.floor(Math.random() * n); }
function pad2(n) { return n < 10 ? "0" + n : "" + n; }

/* ---------- применяем config.js ---------- */
var PER_PAGE = SETTINGS.perPage;
document.title = SITE.title;
var rootStyle = document.documentElement.style;
Object.keys(COLORS).forEach(function (k) { rootStyle.setProperty("--" + k, COLORS[k]); });
rootStyle.setProperty("--width", SETTINGS.width + "px");
document.querySelectorAll("[data-block]").forEach(function (n) {
  if (SHOW[n.getAttribute("data-block")] === false) n.remove();
});
document.querySelectorAll("[data-btn]").forEach(function (n) {
  if (BUTTONS[n.getAttribute("data-btn")] === false) n.remove();
});
var badge = SITE.newBadge ? ' <span class="blink">' + SITE.newBadge + "</span>" : "";
$("logo1").innerHTML = SITE.logo1;
$("logo2").innerHTML = SITE.logo2;
$("slogan").innerHTML = SITE.slogan + badge;
$("welcome-title").innerHTML = SITE.welcomeTitle;
$("welcome-text").innerHTML = SITE.welcomeText + badge;
$("games-title").innerHTML = SITE.gamesTitle;
$("news-title").innerHTML = SITE.newsTitle;
$("news-list").innerHTML = NEWS.map(function (n) { return "<b>" + n.date + "</b> - " + n.text; }).join("<br>");
$("ticker-text").innerHTML = SITE.ticker;
$("ticker-text").setAttribute("scrollamount", SETTINGS.tickerSpeed);
$("footer-text").innerHTML = SITE.footerText + "<br>" + SITE.footerNote;
FOOTER_BADGES.forEach(function (b) { var d = el("span", "b88"); d.innerHTML = b; $("badges").appendChild(d); });

/* ---------- состояние ---------- */
var prefs = load("io_prefs", {});
var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function savePref(k, v) { prefs[k] = v; save("io_prefs", prefs); }
var state = {
  cat: "Все", q: "", page: 1, onlyNew: false,
  sort: prefs.sort || SETTINGS.defaultSort,
  view: prefs.view || SETTINGS.defaultView
};
$("sort").value = state.sort;
var plays = load("io_plays", {});
var ratings = load("io_ratings", {});
var favs = load("io_favs", []);

GAMES.forEach(function (g, i) { g._i = i; });
$("total-games").textContent = GAMES.length;

var cloud = null;
function syncLibrary(op, game, score) {
  var options = {};
  if (op) {
    options.method = "POST";
    options.body = new URLSearchParams({csrf:cloud.csrf, op:op, gid:game ? game.gid : "", score:score || ""});
  }
  return fetch("/library",options).then(function(r) {
    if(!r.ok) throw Error();
    return r.json();
  }).then(function(data) {
    if(data.guest) return;
    cloud = data;
    favs = []; ratings = {};
    GAMES.forEach(function(item) {
      if(data.favorites.includes(item.gid)) favs.push(item.id);
      if(data.ratings[item.gid]) ratings[item.id] = data.ratings[item.gid];
    });
    renderAll(); playerFavLabel();
  }).catch(function(){ if(op) alert("Не записалось. Проверь связь и вход."); });
}
if (location.protocol !== "file:") syncLibrary();
function avgRating(g) { return ratings[g.id] || 0; }
function getGame(id) { for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i]; }

/* ---------- плеер ---------- */
var currentFile = "", currentGame = null;
function lastPlayed(g) {
  if (!g) return;
  $("again").hidden = false;
  $("again").textContent = "► Запустить ещё раз: " + g.title;
  $("again").onclick = function () { play(g); };
}
lastPlayed(getGame(prefs.lastGame));
var tips = ["Разогнали мышку до 120 км/ч.", "Лишние пиксели удалены.", "Скачано 2 кг оперативной памяти.", "Дальше только с горки."];
var secretClicks = 0;
$("logo1").addEventListener("click",function(){
  if (++secretClicks===5) location.href="/dial-up";
});
var step = 0;
$("turbo").onclick = function () {
  $("support").textContent = tips[step++ % tips.length];
};
function play(g) {
  if (!g) return;
  if (g.detailsOnly) { location.href = g.details; return; }
  savePref("lastGame", g.id);
  lastPlayed(g);
  plays[g.id] = (plays[g.id] || 0) + 1;
  save("io_plays", plays);
  currentFile = g.file;
  currentGame = g;
  playerFavLabel();
  $("player-title").textContent = g.title;
  $("player-frame").src = g.file;
  $("player-bg").style.display = "block";
  document.body.style.overflow = "hidden";
  try { history.replaceState(null, "", "#play=" + encodeURIComponent(g.id)); } catch (e) {}
  renderAll();
  $("player-close").focus();
}
function closePlayer() {
  if ($("player-bg").style.display !== "block") return;
  $("player-bg").style.display = "none";
  $("player-frame").src = "about:blank";
  document.body.style.overflow = "";
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
}
$("player-close").onclick = function (e) { e.preventDefault(); closePlayer(); };
$("player-bg").onclick = function (e) { if (e.target === this) closePlayer(); };
document.addEventListener("keydown", function (e) {
  if (e.key !== "Escape") return;
  if ($("popup-bg").style.display === "block") $("popup-bg").style.display = "none";
  else closePlayer();
});
$("player-new").onclick = function (e) {
  e.preventDefault();
  window.open(currentFile, "_blank");
};
function playerFavLabel() {
  $("player-fav").textContent = currentGame && favs.indexOf(currentGame.id) >= 0 ? "★ В избранном" : "☆ В избранное";
}
$("player-fav").onclick = function () {
  if (!currentGame) return;
  if (cloud) return syncLibrary("fav",currentGame);
  var k = favs.indexOf(currentGame.id);
  if (k >= 0) favs.splice(k, 1); else favs.push(currentGame.id);
  save("io_favs", favs);
  playerFavLabel();
  renderAll();
};
$("player-reload").onclick = function () { $("player-frame").src = currentFile; };
$("player-full").onclick = function () { var f = $("player-frame"); if (f.requestFullscreen) f.requestFullscreen(); };
function playRandom(e) {
  if (e) e.preventDefault();
  if (GAMES.length) play(GAMES[rnd(GAMES.length)]);
}
$("btn-random2").onclick = playRandom;

/* ---------- карточка игры ---------- */
function card(g, small) {
  var div = el("div", "game");
  var thumb = el("div", "thumb");
  if (g.thumb) thumb.style.backgroundImage = 'url("' + encodeURI(g.thumb).replace(/"/g, "%22") + '")';
  else {
    var icons = {"Phantom_Fists_3D.html":"🥊", "jojo-chess.html":"♞", "night_guard.html":"🌙", "odyssey9.html":"🪐"};
    thumb.textContent = icons[g.id] || g.title.charAt(0).toUpperCase();
    thumb.classList.add("sprite", "color" + g._i % 4);
  }
  thumb.onclick = function () { play(g); };
  thumb.setAttribute("role", "button");
  thumb.tabIndex = 0;
  thumb.setAttribute("aria-label", "Играть: " + g.title);
  thumb.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(g); } };

  var info = el("div", "ginfo");
  var title = el("div", "title", g.title + " ");
  if (g.isNew) title.appendChild(el("span", "new-tag", "NEW!"));
  info.appendChild(title);
  info.appendChild(el("div", "cat", "[" + g.cat + "]  Запусков: " + (plays[g.id] || 0)));
  if (g.desc) info.appendChild(el("div", "desc", g.desc));

  if (!small) {
    var stars = el("div", "stars");
    var r = avgRating(g);
    for (var s = 1; s <= 5; s++) {
      (function (s) {
        var st = el("span", s <= r ? "star on" : "star", "★");
        st.title = "Оценить на " + s;
        st.setAttribute("role", "button");
        st.tabIndex = 0;
        st.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); st.onclick(); } };
        st.onclick = function () { if(cloud) return syncLibrary("rate",g,s); ratings[g.id] = s; save("io_ratings", ratings); renderAll(); };
        stars.appendChild(st);
      })(s);
    }
    info.appendChild(stars);
  }

  var btns = el("div", "gbtns");
  var pb = el("a", "play", "ИГРАТЬ >>");
  pb.href = "#";
  pb.onclick = function (e) { e.preventDefault(); play(g); };
  var fb = el("a", "fav" + (favs.indexOf(g.id) >= 0 ? " on" : ""), favs.indexOf(g.id) >= 0 ? "★ в избранном" : "☆ в избранное");
  fb.href = "#";
  fb.onclick = function (e) {
    e.preventDefault();
    if (cloud) return syncLibrary("fav",g);
    var k = favs.indexOf(g.id);
    if (k >= 0) favs.splice(k, 1); else favs.push(g.id);
    save("io_favs", favs);
    renderAll();
  };
  if (g.details) {
    var details = el("a", "fav", "Версии и отзывы");
    details.href = g.details;
    btns.appendChild(details);
    if (g.detailsOnly) pb.textContent = "Открыть";
  }
  btns.appendChild(pb);
  btns.appendChild(fb);
  if (BUTTONS.cardNewWindow !== false) {
    var nb = el("a", "fav", "↗ в окне");
    nb.href = g.file; nb.target = "_blank"; nb.rel = "noopener";
    btns.appendChild(nb);
  }
  info.appendChild(btns);

  div.appendChild(thumb);
  div.appendChild(info);
  return div;
}

/* ---------- список игр ---------- */
function filtered() {
  var q = state.q.toLowerCase();
  var list = GAMES.filter(function (g) {
    if (state.cat === "Избранное") { if (favs.indexOf(g.id) < 0) return false; }
    else if (state.cat !== "Все" && g.cat !== state.cat) return false;
    if (state.onlyNew && !g.isNew) return false;
    if (q && (g.title + " " + g.desc + " " + g.cat).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  list.sort(function (a, b) {
    switch (state.sort) {
      case "old":  return a._i - b._i;
      case "az":   return a.title.localeCompare(b.title, "ru");
      case "pop":  return (plays[b.id] || 0) - (plays[a.id] || 0);
      case "rate": return avgRating(b) - avgRating(a);
      default:     return b._i - a._i;
    }
  });
  return list;
}

function renderList() {
  var list = filtered();
  var pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  if (state.page > pages) state.page = pages;
  var from = (state.page - 1) * PER_PAGE;
  var box = $("games");
  box.innerHTML = "";
  box.className = state.view === "grid" ? "grid" : "";
  $("btn-view").textContent = "Вид: " + (state.view === "grid" ? "сетка" : "список");
  $("btn-new").className = "btn" + (state.onlyNew ? " on" : "");
  $("found").textContent = "Найдено игр: " + list.length;
  if (!list.length) box.appendChild(el("p", "", "Ничего не найдено :-("));
  list.slice(from, from + PER_PAGE).forEach(function (g) { box.appendChild(card(g)); });

  var pager = $("pager");
  pager.innerHTML = "";
  if (pages > 1) {
    function pbtn(label, p, active) {
      var a = el("a", active ? "pg on" : "pg", label);
      a.href = "#games";
      a.onclick = function (e) { e.preventDefault(); state.page = p; renderList(); location.hash = "games"; };
      pager.appendChild(a);
    }
    pager.appendChild(el("span", "", "Страницы: "));
    if (state.page > 1) pbtn("<<", state.page - 1);
    var start = Math.max(1, state.page - 4), end = Math.min(pages, state.page + 4);
    if (start > 1) { pbtn("1", 1); if (start > 2) pager.appendChild(el("span", "", " ... ")); }
    for (var p = start; p <= end; p++) pbtn(String(p), p, p === state.page);
    if (end < pages) { if (end < pages - 1) pager.appendChild(el("span", "", " ... ")); pbtn(String(pages), pages); }
    if (state.page < pages) pbtn(">>", state.page + 1);
  }
}

/* ---------- вкладки категорий ---------- */
function renderCats() {
  var tabs = $("tabs"), side = $("catlist");
  tabs.innerHTML = ""; side.innerHTML = "";
  var names = ["Все"].concat(Array.from(new Set(CATEGORIES.concat(GAMES.map(function(g){return g.cat;}))))).concat(["Избранное"]);
  names.forEach(function (name) {
    var count = name === "Все" ? GAMES.length :
      name === "Избранное" ? favs.length :
      GAMES.filter(function (g) { return g.cat === name; }).length;
    var t = el("a", "tab" + (state.cat === name ? " on" : ""), name + " (" + count + ")");
    t.href = "#games";
    t.onclick = function (e) { e.preventDefault(); setCat(name); };
    tabs.appendChild(t);
    var li = el("li");
    var a = el("a", "", "» " + name + " (" + count + ")");
    a.href = "#games";
    a.onclick = function (e) { e.preventDefault(); setCat(name); location.hash = "games"; };
    li.appendChild(a);
    side.appendChild(li);
  });
}
function setCat(name) { state.cat = name; state.page = 1; renderAll(); }

/* ---------- игра дня ---------- */
function renderGotd() {
  var box = $("gotd");
  box.innerHTML = "";
  if (!GAMES.length) return;
  var d = new Date();
  var seed = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
  box.appendChild(card(GAMES[seed % GAMES.length], true));
}

/* ---------- топ-10 и избранное ---------- */
function renderTop() {
  var ol = $("top10");
  ol.innerHTML = "";
  GAMES.slice().sort(function (a, b) { return (plays[b.id] || 0) - (plays[a.id] || 0) || a._i - b._i; })
    .slice(0, SETTINGS.top10Count).forEach(function (g) {
      var li = el("li");
      var a = el("a", "", g.title);
      a.href = "#";
      a.onclick = function (e) { e.preventDefault(); play(g); };
      li.appendChild(a);
      li.appendChild(el("small", "", " (" + (plays[g.id] || 0) + ")"));
      ol.appendChild(li);
    });
}
function renderFavs() {
  var box = $("favlist");
  box.innerHTML = "";
  var items = favs.map(getGame).filter(Boolean);
  if (!items.length) { box.innerHTML = "<i>Пусто. Нажми звёздочку у игры.</i>"; return; }
  items.slice(0, SETTINGS.favMax).forEach(function (g) {
    var d = el("div");
    var a = el("a", "", "★ " + g.title);
    a.href = "#";
    a.onclick = function (e) { e.preventDefault(); play(g); };
    d.appendChild(a);
    box.appendChild(d);
  });
}

function renderAll() { renderCats(); renderList(); renderGotd(); renderTop(); renderFavs(); }

/* ---------- поиск / сортировка ---------- */
$("search").oninput = function () { state.q = this.value; state.page = 1; renderList(); };
$("sort").onchange = function () { state.sort = this.value; savePref("sort", state.sort); state.page = 1; renderList(); };
function goHome() { state.onlyNew = false; state.cat = "Все"; state.q = ""; $("search").value = ""; state.page = 1; renderAll(); }
function renderMenu(items) {
$("menu").replaceChildren();
items.forEach(function (m, i) {
  if (i) $("menu").appendChild(document.createTextNode(" | "));
  var a = el("a", "", m.text);
  a.href = m.href || "#";
  if (m.action === "random") a.onclick = playRandom;
  else if (m.go) a.onclick = goHome;
  $("menu").appendChild(a);
});
}
renderMenu(MENU);
$("btn-new").onclick = function () { state.onlyNew = !state.onlyNew; state.page = 1; renderList(); };
$("btn-view").onclick = function () { state.view = state.view === "grid" ? "list" : "grid"; savePref("view", state.view); renderList(); };
$("btn-reset").onclick = function () {
  state.sort = SETTINGS.defaultSort; state.onlyNew = false;
  savePref("sort", state.sort);
  $("sort").value = state.sort;
  goHome();
};
$("btn-clear-favs").onclick = function () {
  if (confirm("Очистить избранное?")) { if(cloud) return syncLibrary("clear"); favs = []; save("io_favs", favs); renderAll(); }
};
$("btn-reset-stats").onclick = function () {
  if (confirm("Сбросить запуски и оценки?")) {
    plays = {}; if (!cloud) ratings = {};
    save("io_plays", plays); if (!cloud) save("io_ratings", ratings);
    renderAll();
  }
};

/* ---------- реклама ---------- */
var FAKE_TEXTS = FAKE_ADS;
var FAKE_COLORS = [["#ff0000", "#ffcc00"], ["#0066ff", "#00ccff"], ["#009900", "#99ff00"], ["#cc00cc", "#ff66ff"], ["#ff6600", "#ffcc00"]];
function fakeAd() {
  var t = FAKE_TEXTS[rnd(FAKE_TEXTS.length)], c = FAKE_COLORS[rnd(FAKE_COLORS.length)];
  var d = el("div", "fake-ad");
  d.style.background = "linear-gradient(" + c[0] + "," + c[1] + ")";
  d.appendChild(el("div", "t1", t[0]));
  d.appendChild(el("div", "t2", t[1]));
  d.onclick = function (event) { event.preventDefault(); playRandom(); };
  return d;
}
document.querySelectorAll(".ad[data-slot]").forEach(function (box) {
  var slot = box.getAttribute("data-slot");
  if (SHOW.ads === false || AD_SLOTS[slot] === false) { box.remove(); return; }
  var list = (typeof ADS !== "undefined" && ADS[slot]) || [];
  box.innerHTML = "";
  if (!list.length) { if (SETTINGS.fakeAds === false) box.remove(); else box.appendChild(fakeAd()); return; }
  var ad = list[rnd(list.length)];
  var a = el("a");
  a.href = ad.url || "#"; a.target = "_blank"; a.rel = "noopener noreferrer";
  var img = new Image();
  img.alt = "Реклама";
  img.onerror = function () { a.innerHTML = ""; a.appendChild(fakeAd()); };
  img.src = ad.img;
  a.appendChild(img);
  box.appendChild(a);
});

/* ---------- счётчик, часы, онлайн ---------- */
(function () {
  function refreshStats() {
    fetch("/stats").then(function (r) { return r.json(); }).then(function (stats) {
      $("online").textContent = stats.online;
      $("counter").textContent = String(stats.visits).padStart(6,"0");
      $("fakeip").textContent = "Сервер жив!";
      $("notice").textContent = stats.announcement;
      $("notice").hidden = !stats.announcement;
      document.querySelectorAll(".server-item").forEach(function (n) { n.remove(); });
      var customMenu = stats.links.map(function (item) {
        return {text:item[0],href:item[1]==="@random"?"#":item[1],
          action:item[1]==="@random"?"random":"",go:item[1]==="#games"?"all":""};
      });
      renderMenu(stats.replace_menu ? customMenu : MENU.concat(customMenu));
      if (stats.banner) {
        var banner = el("img", "server-item");
        banner.style.maxWidth = "100%";
        banner.src = stats.banner;
        $("menu").after(banner);
      }
      if (stats.title) document.title = stats.title;
      if (stats.welcome) $("welcome-text").textContent = stats.welcome;
      if (stats.news) $("news-list").textContent = stats.news;
      stats.bulletins.slice().reverse().forEach(function (entry) {
        $("news-list").prepend(el("div", "server-item", entry.stamp.slice(0,10) + " — " + entry.body));
      });
      if (stats.slogans.length) $("slogan").textContent = stats.slogans[rnd(stats.slogans.length)];
    }).catch(function () { $("fakeip").textContent = "Нет связи"; });
  }
  refreshStats();
  setInterval(refreshStats, 60000);
})();
var DAYS = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];
function tick() {
  var d = new Date();
  $("clock").textContent = pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
  $("date").textContent = pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + "." + d.getFullYear() + ", " + DAYS[d.getDay()];
}
tick(); setInterval(tick, 1000);
/* ---------- анекдот, гороскоп, погода ---------- */
function joke() { $("joke").textContent = JOKES[rnd(JOKES.length)]; }
$("btn-joke").onclick = joke; joke();
function horo() { $("horo").textContent = HOROSCOPES[rnd(HOROSCOPES.length)]; }
$("zodiac").onchange = horo; $("btn-horo").onclick = horo; horo();
var weatherRows = WEATHER.map(function (w) {
  var t = w.from + rnd(w.to - w.from + 1);
  return w.city + ": <b>" + (t > 0 ? "+" : "") + t + "&deg;C</b>, " + w.text;
});
weatherRows.push(WEATHER_NOTE);
$("weather").innerHTML = weatherRows.join("<br>");
(function () {
  var f = $("poll");
  var voted = load("io_poll", null);   /* индекс выбранного варианта */
  function showResults() {
    f.innerHTML = "";
    f.appendChild(el("b", "", POLL.title));
    /* к реальному голосу прибавляем «базу», чтобы полоски выглядели живыми */
    var base = POLL.options.map(function (o, i) { return 20 + ((i * 37 + o.length * 11) % 40); });
    base[voted] += 1;
    var sum = base.reduce(function (a, b) { return a + b; }, 0);
    POLL.options.forEach(function (o, i) {
      var pct = Math.round(base[i] * 100 / sum);
      var row = el("div", "poll-row");
      row.appendChild(el("div", "", o + (i === voted ? " ✔" : "") + " - " + pct + "%"));
      var bar = el("div", "poll-bar");
      var fill = el("div", "poll-fill");
      fill.style.width = pct + "%";
      bar.appendChild(fill);
      row.appendChild(bar);
      f.appendChild(row);
    });
    f.appendChild(el("small", "", POLL.thanks));
  }
  if (voted !== null && POLL.options[voted] !== undefined) { showResults(); return; }
  f.appendChild(el("b", "", POLL.title));
  f.appendChild(el("br"));
  POLL.options.forEach(function (o, i) {
    var l = el("label"), r = el("input");
    r.type = "radio"; r.name = "p"; r.value = i;
    l.appendChild(r); l.appendChild(document.createTextNode(" " + o));
    f.appendChild(l); f.appendChild(el("br"));
  });
  var b = el("input");
  b.type = "submit"; b.value = POLL.button;
  f.appendChild(b);
  f.onsubmit = function (e) {
    e.preventDefault();
    var picked = f.querySelector("input[name=p]:checked");
    if (!picked) { alert("Выберите вариант!"); return; }
    voted = parseInt(picked.value, 10);
    save("io_poll", voted);
    showResults();
  };
})();

/* ---------- кнопки закладок ---------- */
$("btn-share").onclick = function (e) {
  e.preventDefault();
  var u = location.href.split("#")[0];
  if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { alert("Ссылка скопирована: " + u); }, function () { prompt("Скопируй ссылку:", u); });
  else prompt("Скопируй ссылку:", u);
};
window.addEventListener("scroll", function () { $("btn-top").style.display = window.pageYOffset > 300 ? "block" : "none"; });
$("btn-top").onclick = function () { window.scrollTo(0, 0); };
$("btn-bookmark").onclick = function (e) { e.preventDefault(); alert("Нажмите Ctrl+D чтобы добавить IgriOnlain в закладки!"); };
$("btn-start").onclick = function (e) { e.preventDefault(); alert("Ваш браузер запретил это действие. Сделайте стартовой вручную :-)"); };

/* ---------- полоска загрузки ---------- */
(function () {
  var f = $("loadfill"), w = 0;
  var t = setInterval(function () {
    w += rnd(15) + 5;
    if (w >= 100) { w = 100; clearInterval(t); setTimeout(function () { $("loadbar").style.display = "none"; }, 300); }
    f.style.width = w + "%";
  }, 80);
})();

/* ---------- снег ---------- */
(function () {
  var box = $("snow"), chk = $("chk-snow");
  if (SHOW.snow === false) return;
  chk.checked = prefs.snow !== undefined ? prefs.snow : (SETTINGS.snowDefaultOn && !reduceMotion);
  box.style.display = chk.checked ? "block" : "none";
  for (var i = 0; i < SETTINGS.snowCount; i++) {
    var s = el("span", "flake", "❄");
    s.style.left = rnd(100) + "%";
    s.style.fontSize = (10 + rnd(14)) + "px";
    s.style.animationDuration = (8 + rnd(12)) + "s";
    s.style.animationDelay = "-" + rnd(15) + "s";
    box.appendChild(s);
  }
  chk.onchange = function () { box.style.display = chk.checked ? "block" : "none"; savePref("snow", chk.checked); };
})();

/* ---------- звёздочки за мышкой ---------- */
(function () {
  var chk = $("chk-trail"), last = 0;
  if (SHOW.trail === false) return;
  chk.checked = prefs.trail !== undefined ? prefs.trail : (SETTINGS.trailDefaultOn && !reduceMotion);
  chk.addEventListener("change", function () { savePref("trail", chk.checked); });
  document.addEventListener("mousemove", function (e) {
    if (!chk.checked) return;
    var now = Date.now();
    if (now - last < SETTINGS.trailEveryMs) return;
    last = now;
    var s = el("span", "trail", SETTINGS.trailChars[rnd(SETTINGS.trailChars.length)]);
    s.style.left = e.pageX + "px";
    s.style.top = e.pageY + "px";
    s.style.color = SETTINGS.trailColors[rnd(SETTINGS.trailColors.length)];
    document.body.appendChild(s);
    setTimeout(function () { s.remove(); }, 700);
  });
})();

/* ---------- попап ---------- */
var popupSeen = false;
try { popupSeen = sessionStorage.getItem("io_popup") === "1"; } catch (e) {}
if (SETTINGS.popupDelaySec && SHOW.popup !== false && !popupSeen) {
  setTimeout(function () {
    if ($("player-bg").style.display === "block") return;  /* не мешаем игре */
    $("popup-bg").style.display = "block";
    try { sessionStorage.setItem("io_popup", "1"); } catch (e) {}
  }, SETTINGS.popupDelaySec * 1000);
}
$("popup-close").onclick = function (e) { e.preventDefault(); $("popup-bg").style.display = "none"; };
$("popup-bg").onclick = function (e) { if (e.target === this) this.style.display = "none"; };

renderAll();

/* ссылка на конкретную игру: index.html#play=game1.html */
(function () {
  var m = /^#play=(.+)$/.exec(location.hash);
  if (!m) return;
  var g = getGame(decodeURIComponent(m[1]));
  if (g) play(g);
})();
})();
