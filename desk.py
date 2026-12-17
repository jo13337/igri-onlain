from editor import image
from core import *
from urllib.parse import urlsplit

schema("""
create table if not exists bulletin(id integer primary key,body text,stamp text default current_timestamp,hidden integer default 0);
create table if not exists suspensions(user integer primary key,until integer);
create table if not exists featured(game text primary key references games);
""")


def suspended(user):
    return one("select 1 from suspensions where user=? and until>?", user, time.time())


@app.route("/admin/site", methods=["GET", "POST"])
def desk():
    from community import sections

    if not g.admin:
        abort(403)
    if request.method == "POST":
        op = field("op")
        if op == "layout":
            links = []
            for line in field("links", False, 4000).splitlines():
                if not line.strip():
                    continue
                label, _, url = line.partition("|")
                url = url.strip()
                try:
                    parsed = urlsplit(url)
                except ValueError:
                    abort(400)
                if (
                    not label.strip()
                    or "\\" in url
                    or not (
                        url in ("#games", "#top10", "@random")
                        or (url.startswith("/") and not url.startswith("//"))
                        or (url.startswith("https://") and parsed.hostname)
                    )
                ):
                    abort(400, "Нужен путь /... или https://")
                links.append([label.strip(), url])
            if not links and "replace_menu" in request.form:
                abort(400, "Добавь хотя бы один пункт меню")
            hidden = set(request.form.getlist("hidden_board"))
            if not hidden.issubset(sections) or len(hidden) == len(sections):
                abort(400, "Оставь хотя бы один раздел")
            for k, v in [
                ("replace_menu", "1" if "replace_menu" in request.form else ""),
                ("hidden_boards", json.dumps(sorted(hidden))),
                ("links", json.dumps(links)),
                (
                    "banner",
                    (
                        ""
                        if "remove" in request.form
                        else image("banner", setting("banner"))
                    ),
                ),
            ]:
                run("insert or replace into settings values(?,?)", k, v)
            run("delete from featured")
            for gid in request.form.getlist("pick"):
                need("select id from games where id=?", gid)
                run("insert or ignore into featured values(?)", gid)
        elif op == "news":
            run("insert into bulletin(body) values(?)", field("body", True, 2000))
        elif op == "toggle":
            run("update bulletin set hidden=1-hidden where id=?", field("item"))
        elif op == "backup":
            from host import backup

            g.db.commit()
            try:
                backup("admin")
            except Exception:
                app.logger.exception("Backup failed")
                abort(503, "Ошибка копирования, проверь диск и журнал.")
        elif op == "ban":
            target = need(
                "select id from users where name=? and role in ('User','Developer')",
                field("name"),
            )
            hours = field("hours")
            if hours not in ["0", "1", "24", "168"]:
                abort(400)
            run(
                "insert or replace into suspensions values(?,?)",
                target[0],
                time.time() + int(hours) * 3600,
            )
            run("delete from sessions where user=?", target[0])
            run("update users set muted=0 where id=?", target[0])
        else:
            abort(400)
        audit(op + " " + field("name", False) + " " + field("hours", False))
        return redirect("/admin/site?done=" + op)
    logs = ""
    if g.user["role"] == "Owner":
        with (data / "errors.log").open("rb") as file:
            file.seek(max(0, os.fstat(file.fileno()).st_size - 14000))
            logs = file.read().decode("utf8", "replace")
    return page(
        "Пульт главной страницы",
        """
<a href="/admin">← Управдом</a> {% if request.args.done %}<b>Готово ✔</b>{% endif %}
<p>Сервер работает • Пользователи {{counts.users}} • Темы {{counts.topics}} • Игры {{counts.games}} • Версии {{counts.releases}}
<p>Запуски {{stats[0] or 0}} • Скачивания {{stats[1] or 0}}
<form method=post><button name=op value=backup onclick="return confirm('Создать приватную копию на сервере?')">Создать резервную копию</button></form>
<p><a href="https://jo13337.github.io/Igri-onlain/servers.html?go=forum">Общий форум на GitHub Pages</a></p>
<h2>Меню и оформление</h2><form method=post>Пункты по одному на строку, например Клуб|/club, Игры|#games, Топ|#top10 или Случайная игра|@random.
<p><label><input type=checkbox name=replace_menu {% if replace_menu %}checked{% endif %}>Заменить встроенное меню на главной</label>
<p>Скрыть из списка разделов и закрыть создание новых тем (старые темы остаются доступны)
{% for section in boards %}<label><input type=checkbox name=hidden_board value="{{section}}" {% if section in hidden %}checked{% endif %}>{{section}}</label>{% endfor %}
<textarea name=links>{{links}}</textarea>Баннер <input type=file name=banner accept="image/png,image/jpeg,image/webp"><label><input type=checkbox name=remove>Убрать</label>
<p>В начало каталога {% for x in games %}<label><input type=checkbox name=pick value="{{x.id}}" {% if x.chosen %}checked{% endif %}>{{x.title}}</label>{% endfor %}
<button name=op value=layout>Записать</button></form>
<h2>Лента новостей</h2><form method=post><textarea name=body required></textarea><button name=op value=news>Опубликовать</button></form>
{% for n in news %}<article>{{n.stamp}} • {{n.body}}<form method=post><input type=hidden name=item value={{n.id}}><button name=op value=toggle>{{'Вернуть' if n.hidden else 'Скрыть'}}</button></form></article>{% endfor %}
<h2>Временная блокировка входа</h2><form method=post><input required name=name placeholder=Ник><select name=hours><option value=1>Час</option><option value=24>Сутки</option><option value=168>Неделя</option><option value=0>Снять ограничения</option></select><button name=op value=ban onclick="return confirm('Изменить доступ?')">Применить</button></form>
{% if logs %}<details><summary>Последние ошибки</summary><pre>{{logs}}</pre></details>{% endif %}""",
        replace_menu=setting("replace_menu"),
        boards=sections,
        hidden=json.loads(setting("hidden_boards", "[]")),
        logs=logs,
        links="\n".join("|".join(pair) for pair in json.loads(setting("links", "[]"))),
        news=run("select * from bulletin order by id desc"),
        games=run(
            "select games.*,featured.game chosen from games left join featured on games.id=featured.game"
        ),
        counts={
            t: one("select count(*) from " + t)[0]
            for t in ("users", "topics", "games", "releases")
        },
        stats=one("select sum(plays),sum(downloads) from releases"),
    )
