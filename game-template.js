'use strict';

const gameTemplate = String.raw`<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>__TITLE__</title>
    <style>
        :root {
            --bg1: #5a7fb5;
            --bg2: #6a8fc5;
            --blue1: #4aa3ff;
            --blue2: #0a4aa8;
            --menu1: #ffe27a;
            --menu2: #ff9900;
            --dark: #123a7a;
            --red: #cc0000;
            --sky: #35147e;
        }

        html, body {
            margin: 0;
            padding: 0;
            min-height: 100%;
            font-family: Tahoma, Verdana, Arial, sans-serif;
            font-size: 13px;
            color: #000;
            background-color: #100345;
            background-image:
                radial-gradient(#fff 1px, transparent 1.6px),
                radial-gradient(#53ffff 1px, transparent 2px),
                radial-gradient(#f6f 1px, transparent 1.8px),
                linear-gradient(120deg, #120036, var(--sky), #07002a);
            background-size: 43px 57px, 71px 83px, 97px 67px, 100% 100%;
            background-position: 0 0, 12px 18px, 29px 5px, 0 0;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            box-sizing: border-box;
        }

        /* центрирует только body, иначе окно сжимается */
        html {
            display: block;
            padding: 0;
        }

        body {
            width: 100%;
            min-height: 100vh;
        }

        #wrap {
            width: 100%;
            max-width: min(1400px, calc((100vh - 135px) * 16 / 9 + 38px));
            background: #ededed;
            border: 4px ridge #ddd;
            box-shadow: 6px 6px 0 #000;
        }

        .win-bar {
            background: linear-gradient(90deg, navy, #1561d6 74%, #65cdff);
            color: #fff;
            font: bold 14px Tahoma, Arial, sans-serif;
            padding: 5px 10px;
            text-shadow: 1px 1px #000;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }

        .win-btns {
            display: flex;
            gap: 3px;
        }

        .win-btn {
            background: silver;
            color: #000;
            text-shadow: none;
            border: 2px outset #fff;
            font: bold 11px monospace;
            padding: 0 6px;
            line-height: 18px;
            cursor: default;
        }

        .launcher {
            padding: 44px 24px;
            text-align: center;
            background: repeating-linear-gradient(
                transparent 0 3px,
                rgba(0, 23, 100, 0.08) 3px 4px
            ), #fff8dc;
            border: 3px ridge #ddd;
            margin: 12px;
        }

        h1 {
            margin: 0 0 24px;
            font: bold italic 34px "Comic Sans MS", cursive, sans-serif;
            color: #c00070;
            text-shadow: 2px 2px #ffed00, 3px 3px 0 #000;
        }

        .sub {
            margin: 0 0 24px;
            color: #002266;
            font-size: 13px;
            font-weight: bold;
        }

        /* Убогая кнопка вайбкодинга из 2000-х */
        #play-btn {
            display: inline-block;
            font-family: "Comic Sans MS", Impact, Arial, sans-serif;
            font-size: 22px;
            font-weight: bold;
            font-style: italic;
            color: #ffff00;
            text-shadow: 2px 2px 0 #c00070, -1px -1px 0 #000080;
            background: linear-gradient(
                180deg,
                #ff00cc 0%,
                #4aa3ff 48%,
                #0a4aa8 52%,
                #00ff99 100%
            );
            border: 5px outset #ffffff;
            outline: 3px dashed #ffea00;
            outline-offset: 3px;
            padding: 13px 34px;
            cursor: pointer;
            box-shadow: 4px 4px 0 #000;
            letter-spacing: 1px;
            transform: rotate(-1.5deg);
        }

        #play-btn:hover {
            background: linear-gradient(
                180deg,
                #ffee00 0%,
                #ff6600 50%,
                #cc0000 100%
            );
            color: #ffffff;
            transform: rotate(1.5deg) scale(1.04);
        }

        #play-btn:active {
            border-style: inset;
            box-shadow: 1px 1px 0 #000;
            transform: rotate(0deg) scale(0.99);
        }

        #game-stage {
            display: none;
            margin: 12px;
            border: 3px inset silver;
            background: #000;
        }

        #game-stage.active {
            display: block;
        }

        iframe {
            /* 16:9, вся игра помещается по высоте экрана */
            width: min(100%, calc((100vh - 135px) * 16 / 9));
            aspect-ratio: 16 / 9;
            margin: 0 auto;
            border: none;
            display: block;
            background: #000;
        }

        .win-bar {
            flex-wrap: wrap;
            min-height: 26px;
        }

        .controls {
            display: none;
            flex-wrap: wrap;
            gap: 4px;
        }

        .controls button {
            background: silver;
            border: 2px outset #fff;
            font: bold 11px Tahoma, sans-serif;
            cursor: pointer;
            padding: 3px 10px;
        }

        .controls button:active {
            border-style: inset;
        }

        /* во время игры вместо декоративных кнопок показываем рабочие */
        .playing .controls {
            display: flex;
        }

        .playing .win-btns {
            display: none;
        }

        iframe:fullscreen {
            width: 100%;
            height: 100%;
            aspect-ratio: auto;
        }

        @media (max-width: 640px) {
            body {
                padding: 10px;
            }

            .launcher {
                padding: 28px 14px;
            }

            h1 {
                font-size: 28px;
            }

            #play-btn {
                font-size: 19px;
                padding: 11px 22px;
            }
        }
    </style>
</head>
<body>
    <div id="wrap">
        <div class="win-bar">
            <span>__TITLE__</span>
            <div id="controls" class="controls">
                <button id="full-btn" type="button">На весь экран</button>
                <button id="window-btn" type="button">В новом окне</button>
                <button id="reload-btn" type="button">Перезапуск</button>
                <button id="stop-btn" type="button">Закрыть</button>
            </div>
            <div class="win-btns">
                <span class="win-btn">_</span>
                <span class="win-btn">□</span>
                <span class="win-btn">X</span>
            </div>
        </div>

        <div id="launcher" class="launcher">
            <h1>__TITLE__</h1>
            <button id="play-btn" type="button">__BUTTON__</button>
        </div>

        <div id="game-stage" aria-live="polite">
            <div id="iframe-host"></div>
        </div>
    </div>

    <script>
        (function () {
            const GAME_URL = __URL__;
            const launcher = document.getElementById("launcher");
            const stage = document.getElementById("game-stage");
            const host = document.getElementById("iframe-host");
            const playBtn = document.getElementById("play-btn");
            const reloadBtn = document.getElementById("reload-btn");
            const stopBtn = document.getElementById("stop-btn");

            function mountGame() {
                host.innerHTML = "";
                const iframe = document.createElement("iframe");
                iframe.src = GAME_URL;
                iframe.allowFullscreen = true;
                iframe.allow = "fullscreen; autoplay; gamepad";
                iframe.loading = "eager";
                host.appendChild(iframe);
                launcher.style.display = "none";
                stage.classList.add("active");
                document.getElementById("wrap").classList.add("playing");
            }

            function unmountGame() {
                host.innerHTML = "";
                stage.classList.remove("active");
                document.getElementById("wrap").classList.remove("playing");
                launcher.style.display = "";
            }

            const fullBtn = document.getElementById("full-btn");
            const windowBtn = document.getElementById("window-btn");

            // скрываем кнопку, если браузер или сайт запрещает полный экран
            fullBtn.hidden = !document.fullscreenEnabled;
            fullBtn.addEventListener("click", function () {
                const iframe = host.querySelector("iframe");
                iframe.requestFullscreen();
                iframe.focus();
            });
            if (window !== window.top) windowBtn.remove();
            windowBtn.addEventListener("click", function () {
                // закрываем встроенную игру, чтобы не было двойного звука
                window.open(GAME_URL, "_blank", "noopener");
                unmountGame();
            });

            playBtn.addEventListener("click", mountGame);
            reloadBtn.addEventListener("click", mountGame);
            stopBtn.addEventListener("click", unmountGame);
        })();
    </script>
</body>
</html>
`;
