/* ============================================================
   ВСЕ НАСТРОЙКИ САЙТА. Игры добавляются в games-list.js
   true = включено, false = выключено
   ============================================================ */

/* Категории (можно менять и добавлять свои) */
const CATEGORIES = ["Развевтельные", "Неразвивательные", "Возможно развивателньые", "Скорее всего неразвиватильные", "Развивательные но поменьще"];

/* ---------- ТЕКСТЫ (HTML-теги вроде <b> можно) ---------- */
const SITE = {
  title:        "igriOnlain - Лучшие мини игры онлайн БЕСПЛАТНО!!!",
  logo1:        "igri",
  logo2:        "Onlain",
  slogan:       "~ Лучшие мини-игры в интернете! ~",
  newBadge:     "igriOnlain!",   /* мигающая надпись, "" = убрать */
  welcomeTitle: "Добро пожаловать на IgriOnlain!",
  welcomeText:  "Самые <b>прикольные</b> мини-игры прямо в браузере. Никакой регистрации и СМС!",
  gamesTitle:   ":: Все игры ::",
  newsTitle:    ":: Новости сайта ::",
  ticker:       "<b>ВНИМАНИЕ!</b> Новые игры каждую неделю!!! Заходи чаще!!! Скачай бесплатно антивирус!!! Расскажи друзьям про IgriOnlain!!! Вы 1000000-й посетитель!!!",
  footerText:   "&copy; 2008-2026 IgriOnlain. Все права защищены. При копировании материалов ссылка обязательна!",
  footerNote:   "Лучше всего сайт виден в Internet Explorer 7 при разрешении 1024x768."
};

/* ---------- БЛОКИ: показать / скрыть ---------- */
const SHOW = {
  loadbar: true,     /* полоска загрузки сверху */
  topbar: true,      /* верхняя синяя полоска целиком */
  clock: true, date: true, online: true,
  snow: true, trail: true,   /* снег и звёздочки за мышкой */
  menu: true, ticker: true, totalGames: true,
  gotd: true,        /* игра дня */
  search: true, sort: true, tabs: true,
  news: true,
  categories: true, top10: true, favorites: true,
  counter: true, joke: true, horoscope: true, weather: true, poll: true,
  footerBadges: true,
  popup: true,       /* всплывающая реклама */
  ads: true          /* вся реклама сразу */
};

/* ---------- КНОПКИ: включить / выключить ---------- */
const BUTTONS = {
  start: true, bookmark: true, share: true,          /* верхняя полоска */
  randomSearch: true, onlyNew: true, view: true, resetFilters: true,  /* над списком игр */
  cardNewWindow: true,                               /* "в окне" у карточки игры */
  playerFav: true, playerReload: true, playerFullscreen: true, playerNewWindow: true,  /* плеер */
  jokeNext: true, horoNext: true,                    /* ещё анекдот / гороскоп */
  clearFavs: true, resetStats: true,                 /* очистки */
  scrollTop: true                                    /* "Наверх" */
};

/* ---------- ЧИСЛА И ПОВЕДЕНИЕ ---------- */
const SETTINGS = {
  width: 1000,               /* ширина сайта, px */
  perPage: 12,               /* игр на странице */
  defaultSort: "new",        /* new | old | az | pop | rate */
  defaultView: "list",       /* list | grid */
  top10Count: 10,
  favMax: 15,                /* сколько избранных показывать справа */
  snowCount: 35, snowDefaultOn: true,
  trailDefaultOn: true, trailEveryMs: 40,
  trailChars: ["★", "✦", "✶"],
  trailColors: ["#ff0", "#f0f", "#0ff", "#f90"],
  popupDelaySec: 2,          /* 0 = без попапа */
  onlineMin: 30, onlineMax: 320, onlineEverySec: 3,
  counterStart: 123456,
  tickerSpeed: 4,            /* скорость бегущей строки */
  fakeAds: true              /* смешные заглушки, пока нет своей рекламы */
};

/* ---------- ЦВЕТА ---------- */
const COLORS = {
  bg1: "#5a7fb5", bg2: "#6a8fc5",       /* фон страницы (полоски) */
  blue1: "#4aa3ff", blue2: "#0a4aa8",    /* синий градиент */
  menu1: "#ffe27a", menu2: "#ff9900",    /* меню и оранжевые рамки */
  dark: "#123a7a",                       /* тёмно-синий */
  red: "#cc0000",                        /* заголовки */
  link: "#0033cc"                        /* ссылки */
};

/* ---------- СПИСКИ ---------- */
/* Меню. action: "random" = случайная игра, go: "all" = показать все игры */
const MENU = [
  { text: "Главная", href: "#", go: "all" },
  { text: "Игры", href: "#games", go: "all" },
  { text: "Топ 10", href: "#top10" },
  { text: "Случайная игра!", href: "#", action: "random" },
  { text: "Форум", href: "/forum" }, { text: "Кабинет", href: "/auth" },
  { text: "Клуб и поиск", href: "/club" },
  { text: "GitHub", href: "https://github.com/jo13337/Igri-onlain" },
  { text: "Контакты", href: "https://github.com/jo13337/Igri-onlain/issues" }
];

const NEWS = [
  { date: "26.11.2026", text: "Сайт теперь называется IgriOnlain! Добавлен поиск, рейтинги и избранное." },
  { date: "01.09.2026", text: "Добавлены новые игры. Спасибо что вы с нами!" }
];

const JOKES = [
  "- Алло, это интернет? - Нет, это модем. - А почему он орёт?",
  "Скачал реферат. Оказалось - вирус. Теперь пишу реферат про вирусы.",
  "Windows XP не тормозит. Она просто глубоко задумалась.",
  "- Папа, а что такое ICQ? - Это когда 'уh-oh' и ты понял что тебе написали.",
  "Поставил пароль 12345. Хакеры плачут.",
  "Скорость интернета 56 кбит/с. Картинка загрузится к утру."
];

const HOROSCOPES = [
  "Сегодня вам повезёт в играх. Не жмите на рекламу!",
  "Звёзды советуют выбить рекорд в любимой игре.",
  "Ожидается встреча с интересной игрой. Не пропустите!",
  "Сегодня лучше не трогать системные файлы.",
  "Вас ждёт большой выигрыш! (Нет, не в рекламе.)"
];

/* Погода: температура берётся случайно от from до to */
const WEATHER = [
  /*{ city: "Москва", from: 1, to: 5, text: "облачно" },
  { city: "Питер", from: 0, to: 3, text: "дождь" }*/
];
const WEATHER_NOTE = "Ваш город: <b>всегда лето!</b>";

const POLL = {
  title: "Какие игры вам нравятся?",
  options: ["Аркады", "Головоломки", "Стрелялки"],
  button: "Голосовать",
  thanks: "Спасибо за ваш голос!"
};

/* Кнопки 88x31 внизу */
const FOOTER_BADGES = [
  "Rambler's<br>Top100", "LiveInternet", "Яндекс.<br>цитируется",
  "Valid<br>HTML 4.01", "IE 7<br>1024x768", "Made in<br>Notepad"
];

/* Смешные заглушки вместо рекламы: [заголовок, подпись] */
const FAKE_ADS = [
  ["ВЫ ВЫИГРАЛИ iPhone!!!", "Нажми сюда скорее!"],
  ["ПОХУДЕЙ НА 30 КГ", "За неделю! Без диет!"],
  ["ЗНАКОМСТВА РЯДОМ", "Девушки ждут тебя"],
  ["ЗАРАБОТОК В ИНТЕРНЕТЕ", "От 5000 руб в день"],
  ["СКАЧАЙ БЕСПЛАТНО", "Без СМС и регистрации"],
  ["СУПЕР СКИДКИ -90%", "Только сегодня!!!"],
  ["ВАШ КОМПЬЮТЕР В ОПАСНОСТИ", "Найдено 37 вирусов!"],
  ["УВЕЛИЧИМ ВАШ ПИНГ", "Пинг 1 мс навсегда"],
  ["МЕГА-РИНГТОНЫ НА МОБИЛУ", "Отправь СМС на 1234"]
];

/* ---------- РЕКЛАМА ----------
   Положи картинки в папку ads/ и впиши сюда.
   Размеры мест (ширина x высота):
     leaderboard  - 728x90      banner       - 468x60
     banner-small - 234x60      skyscraper   - 120x600
     rectangle    - 300x250     button       - 120x90
     popup        - 300x250  (всплывающее окно)
   Каждое место настраивается отдельно: rectangle1, rectangle2, rectangle3, rectangle4 и т.д.
   Картинки в месте меняются случайно. url - куда ведёт клик ("#" = никуда).
   Пример: rectangle: [ { img: "ads/cat.jpg", url: "#" }, { img: "ads/dog.jpg", url: "#" } ],
*/
const ADS = {
  leaderboard1:   [ { img: "ads/leaderboard1.png", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  leaderboard2:   [ { img: "ads/leaderboard2.jpg", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  banner1:        [ { img: "ads/banner.gif", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  banner2:        [ { img: "ads/banner.gif", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  "banner-small1": [],
  "banner-small2": [],
  skyscraper:     [ { img: "ads/skyscraper.png", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  rectangle1:     [ { img: "ads/rectangle1.jpg", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  rectangle2:     [ ],
  rectangle3:     [ { img: "ads/rectangle3.png", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  rectangle4:     [],
  button1:        [ { img: "ads/button1.jpg", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  button2:        [ { img: "ads/button2.jpg", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  button3:        [ { img: "ads/button3.jpg", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ],
  popup:          [ { img: "ads/popup.jpg", url: "https://www.youtube.com/watch?v=nJhtVdMyFFc" } ]
};

/* Включить / выключить отдельные места рекламы */
const AD_SLOTS = {
  leaderboard1: true, leaderboard2: true,
  banner1: true, banner2: true,
  "banner-small1": true, "banner-small2": true,
  skyscraper: true,
  rectangle1: true, rectangle2: true, rectangle3: true, rectangle4: true,
  button1: true, button2: true, button3: true,
  popup: true
};
