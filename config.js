const SITE = {
  description: "IgriOnlain - бесплатные мини-игры прямо в браузере. Без регистрации и СМС.",
  windowTitle: "IgriOnlain.exe — Домашняя страничка",
  gameOfDay: "★ ИГРА ДНЯ ★",
  play: "ИГРАТЬ >>",
  random: "Мне повезёт!",
  search: "Поиск игры...",
  popupTitle: "Сообщение с веб-страницы",
  announcement: "",
  newGames:"Только новые",reset:"Сбросить фильтры",again:"Запустить ещё раз",
  reload:"↻ Заново",full:"⛶ На весь экран",newWindow:"В новом окне",
  turbo:"УСКОРИТЬ ПК",jokeNext:"Ещё анекдот",horoNext:"Другой прогноз",
  bookmark:"Добавить в закладки",share:"Рассказать друзьям",start:"Сделать стартовой",
  scrollTop:"↑ Наверх",clearFavs:"Очистить избранное",
  title:        "igriOnlain - Лучшие мини игры онлайн БЕСПЛАТНО!!!",
  logo1:        "igri",
  logo2:        "Onlain",
  slogan:       "~ Лучшие мини-игры в интернете! ~ #igriOnlain!#",
  welcomeTitle: "Добро пожаловать на IgriOnlain!",
  welcomeText:  "Самые **прикольные** мини-игры прямо в браузере. Никакой регистрации и СМС! #igriOnlain!#",
  gamesTitle:   ":: Все игры ::",
  newsTitle:    ":: Новости сайта ::",
  footerText:   "© jo13337 · Igri Onlain. Все права на новые авторские материалы защищены.",
};

/* ---------- БЛОКИ: показать / скрыть ---------- */
const SHOW = {
  menu: true, ticker: true, totalGames: true, loadbar: true,     /* полоска загрузки сверху */
  topbar: true,      /* верхняя синяя полоска целиком */
  clock: true, date: true, online: true,
  snow: true, trail: true,   /* снег и звёздочки за мышкой */
  gotd: true,        /* игра дня */
  search: true, sort: true, tabs: true,
  news: true,
  categories: true, top10: true, favorites: true,
  counter: true, joke: true, horoscope: true, weather: true, poll: true, support: true,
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
  clearFavs: true,                  /* очистки */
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
  newsOpen: true,
  tickerSpeed: 4,            /* скорость бегущей строки */
  fakeAds: true              /* смешные заглушки, пока нет своей рекламы */
};

/* ---------- ЦВЕТА ---------- */
const COLORS = {
  sky: "#35147e", marquee: "#00ff00", blink: "#ff0000", welcome: "#c00070",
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
  { text: "Новости", href: "#news" },
  { text: "Топ 10", href: "#top10" },
  { text: "Случайная игра!", href: "#", action: "random" },
  { text: "Админка", href: "admin.html" },
  { text: "GitHub", href: "https://github.com/jo13337/igri-onlain" },
  { text: "Контакты", href: "https://github.com/jo13337/igri-onlain/issues" }
];

const FAKE_ADS = [
  ["МЫШКА УСТАЛА?", "Отправь её в отпуск на коврик!"],
  ["ПРОДАМ ЛИШНИЙ FPS", "Самовывоз из видеокарты"],
  ["КУПЛЮ КНОПКУ ПАУЗЫ", "Для понедельника. Срочно!"],
  ["БЮРО ВТОРЫХ ШАНСОВ", "Первая попытка за наш счёт!"],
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
