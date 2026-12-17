/* ============================================================
   СПИСОК ИГР. Можно добавлять сколько угодно (хоть тысячи).

   1. Положи файл игры в папку games/
   2. Добавь строку:  g("файл.html", "Название", "Категория", "Описание");

   Всё кроме файла - по желанию:
     g("snake.html");                       <- название возьмётся из имени файла
     g("snake.html", "Змейка");
     g("snake.html", "Змейка", "Аркады", "Классика!", { isNew: true, thumb: "images/snake.png" });

   Категория должна быть из списка CATEGORIES в config.js (иначе будет "Разное").
   ============================================================ */

function g(file, title, cat, desc, opts) {
  var auto = file.replace(/\.html?$/i, "").replace(/[_\-]+/g, " ");
  auto = auto.charAt(0).toUpperCase() + auto.slice(1);
  GAMES.push(Object.assign({
    id: file,
    file: "games/" + file,
    title: title || auto,
    cat: cat || "Разное",
    desc: desc || ""
  }, opts || {}));
}
var GAMES = [];

/* ----- ТВОИ ИГРЫ НИЖЕ (примеры - замени) ----- */
g("Phantom_Fists_3D.html", "Фантомные Руки 3Д", "Возможно развивателньые", "", { isNew: false });
g("jojo-chess.html", "Шахматы ДЖО", "Развевтельные", "", { isNew: true });
g("night_guard.html", "Война", "Неразвивательные", "", { isNew: false });
g("odyssey9.html", "Одесса 9", "Возможно развивателньые", "", { isNew: false });
