# IgriOnlain • Игры онлайн

**[▶ Играть на GitHub Pages](https://jo13337.github.io/Igri-onlain/)** · [Общий форум](https://jo13337.github.io/Igri-onlain/servers.html) · [Скачать сервер для Windows](https://github.com/jo13337/Igri-onlain/releases/latest) · [Сообщить об ошибке](https://github.com/jo13337/Igri-onlain/issues)

Четыре браузерные игры, мигающие надписи и техподдержка, которая разгоняет мышку до 120 км/ч.

| Игра | Что делать |
| --- | --- |
| [Фантомные Руки 3Д](https://jo13337.github.io/Igri-onlain/games/Phantom_Fists_3D.html) | Выбрать стенд и выстоять на арене |
| [Шахматы ДЖО](https://jo13337.github.io/Igri-onlain/games/jojo-chess.html) | Играть вдвоём или с компьютером |
| [Война](https://jo13337.github.io/Igri-onlain/games/night_guard.html) | Оборонять базу ночью |
| [Одесса 9](https://jo13337.github.io/Igri-onlain/games/odyssey9.html) | Разобраться, что попало на запись OdysseyCam |

Для игр на GitHub Pages достаточно браузера с JavaScript и WebGL. Некоторые библиотеки и шрифты загружаются из интернета. Игры открываются прямо на GitHub Pages. В разделе «Форум» можно читать свежие темы. Для входа, публикации и доступа к сборкам нажмите «Полный форум» или «Кабинет». Откроется общий Python-сервер. Если он выключен, зеркала могут показывать подписанную копию. Адрес временного туннеля может измениться. Открывайте форум через GitHub Pages.

## Помочь общему форуму

Скачайте [релиз](https://github.com/jo13337/Igri-onlain/releases/latest), распакуйте, установите Python 3.14 и запустите setup.bat, затем **mirror.bat**. Это зеркало для чтения. Оно получает публичные темы без паролей и сессий. Чтобы подключить компьютер к общей сети, предоставьте собственный HTTPS-адрес зеркала и предложите его в списке mirrors через Pull Request. Подробности в [инструкции](https://github.com/jo13337/Igri-onlain/blob/v1.0.0/HOSTING.md). Для отдельного форума используйте start.bat.

## Запустить свой сервер на Windows

1. Установите [Python 3.14 x64](https://www.python.org/downloads/windows/). Скачайте архив **IgriOnlain-1.0.0-Windows.zip** из [релиза v1.0.0](https://github.com/jo13337/Igri-onlain/releases/tag/v1.0.0) и распакуйте в отдельную папку.
2. Запустите **setup.bat**. Для первой установки нужен интернет. Скрипт создаст окружение Python и импортирует игры.
3. Один раз запустите **create_admin.bat**. Введите свой ник и дважды пароль от 10 символов. При вводе пароль не отображается. У каждой установки своя база и свой владелец.
4. Запустите **start.bat** и откройте [сайт на этом компьютере](http://127.0.0.1:8080/). Войдите через «Кабинет» и перейдите в [управление](http://127.0.0.1:8080/admin).

**127.0.0.1** ведёт на компьютер, с которого открыта ссылка. Для доступа с других устройств нужны отдельные [настройки хостинга](https://github.com/jo13337/Igri-onlain/blob/v1.0.0/HOSTING.md).

Для фонового запуска есть start_hidden.vbs, для проверки состояния — status.bat, для остановки — stop.bat. Перед обновлением запускайте backup.bat. Храните копии на отдельном диске. Не публикуйте data, backups или .env.

## Разработка и обновления

Ветка main обслуживает GitHub Pages. Для работы с сервером и update.bat нужен Git и клон рабочей ветки. Архив релиза не содержит истории Git.

```powershell
git clone --branch feature/site-overhaul https://github.com/jo13337/Igri-onlain.git
cd Igri-onlain
.\setup.bat
.\.venv314\Scripts\python.exe -m unittest
```

[Код сервера](https://github.com/jo13337/Igri-onlain/tree/v1.0.0) · [Администратору](https://github.com/jo13337/Igri-onlain/blob/v1.0.0/ADMIN_GUIDE.md) · [Сборки игр](https://github.com/jo13337/Igri-onlain/blob/v1.0.0/GAME_VERSIONS.md) · [Восстановление](https://github.com/jo13337/Igri-onlain/blob/v1.0.0/ROLLBACK.md) · [Безопасность](https://github.com/jo13337/Igri-onlain/blob/v1.0.0/SECURITY.md) · [Изменения](https://github.com/jo13337/Igri-onlain/blob/v1.0.0/CHANGELOG.md) · [Ограничения](https://github.com/jo13337/Igri-onlain/blob/v1.0.0/TODO.md)
