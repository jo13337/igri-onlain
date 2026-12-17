from catalog import *
from datetime import date, datetime
import subprocess


def metadata(*args):
    try:
        return subprocess.check_output(
            ["git", *args], cwd=root, timeout=3, stderr=subprocess.DEVNULL, text=True
        ).strip()
    except (OSError, subprocess.SubprocessError):
        return "без Git"


revision = metadata("rev-parse", "--short", "HEAD")
started = datetime.now().isoformat(timespec="seconds")


def image(key, old="", upload=None):
    f = upload or request.files.get(key)
    if not f:
        return old
    try:
        with Image.open(f, formats=["PNG", "JPEG", "WEBP"]) as im:
            if im.width * im.height > 12000000:
                abort(413)
            im.thumbnail((1200, 900))
            key = uid() + ".png"
            reserve(im.width * im.height * 5 + 2048)
            g.created.append(data / key)
            im.convert("RGBA").save(data / key)
            return "/pic/" + key
    except (OSError, ValueError, Image.DecompressionBombError):
        abort(400, "Картинка сломана")


@app.get("/pic/<name>")
def picture(name):
    if not re.fullmatch("[a-f0-9]{32}.png", name) or not name.endswith(".png"):
        abort(404)
    return send_from_directory(data, name)


def safe(path):
    if not path or len(path) > 200 or "\\" in path:
        abort(400)
    for part in path.split("/"):
        if (
            not re.fullmatch(r"[\w .@+-]+", part)
            or part.endswith((".", " "))
            or (
                os.path.isreserved(part)
                if hasattr(os.path, "isreserved")
                else Path(part).is_reserved()
            )
        ):
            abort(400, "Опасный путь в архиве")
    return path


def store(vid):
    f = request.files.get("file")
    url = field("url", False, 1500)
    if url:
        if f or not url.startswith("https://") or not urlsplit(url).hostname:
            abort(400)
        return "", "", url, 0, ""
    if not f:
        abort(400, "Где дискета?")
    filename = safe(f.filename)
    if "/" in filename:
        abort(400)
    reserve(request.content_length or 67108864)
    d = data / vid
    d.mkdir()
    g.created.append(d)
    src = d / "source"
    f.save(src)
    entry = ""
    web = d / "web"
    try:
        if filename.lower().endswith(".html"):
            reserve(src.stat().st_size)
            web.mkdir()
            entry = filename
            shutil.copyfile(src, web / entry)
        elif filename.lower().endswith(".zip"):
            with zipfile.ZipFile(src) as z:
                files = z.infolist()
                if len(files) > 2000 or sum(i.file_size for i in files) > 200 * 1024**2:
                    abort(413)
                reserve(sum(i.file_size for i in files))
                for i in files:
                    dest = web / safe(i.filename.rstrip("/"))
                    if i.is_dir():
                        continue
                    dest.parent.mkdir(exist_ok=True, parents=True)
                    with z.open(i) as source, dest.open("xb") as target:
                        shutil.copyfileobj(source, target)
            entry = field("entry", False)
            if entry and (
                not safe(entry).lower().endswith(".html") or not (web / entry).is_file()
            ):
                abort(400, "Нет входного HTML")
        elif not filename.lower().endswith((".exe", ".apk", ".7z")):
            abort(400)
        with src.open("rb") as stream:
            return (
                filename,
                entry,
                "",
                src.stat().st_size,
                hashlib.file_digest(stream, "sha256").hexdigest(),
            )
    except (OSError, RuntimeError, zipfile.BadZipFile, ValueError):
        abort(400, "Плохой архив")
    finally:
        import sys

        if sys.exc_info()[0]:
            shutil.rmtree(d, ignore_errors=True)


def save_version(game):
    gid = game["id"]
    vid = field("vid", False)
    old = (
        need("select * from releases where game=? and id=?", gid, vid) if vid else None
    )
    tags = set(request.form.getlist("labels"))
    if not tags.issubset({r[0] for r in run("select name from labels")}):
        abort(400)
    state = field("state")
    if state not in ("published", "draft", "archive"):
        abort(400)
    if state != "published":
        tags.discard("LATEST")
    if "LATEST" in tags:
        if "STABLE" not in tags or tags & set(
            "BROKEN BETA ALPHA PRE-ALPHA NIGHTLY PROTOTYPE EXPERIMENTAL".split()
        ):
            abort(400, "LATEST требует стабильную сборку")
        run(
            "update releases set labels=replace(labels,',LATEST,',',') where game=?",
            gid,
        )
    values = [
        field("name"),
        state,
        "," + ",".join(sorted(tags)) + ",",
        *[
            field(k, False, 5000)
            for k in ("description", "changes", "issues", "platform", "spec")
        ],
        image("screen", old["screen"] if old else ""),
        date.fromisoformat(field("released")).isoformat(),
    ]
    if old:
        run(
            "update releases set name=?,state=?,labels=?,description=?,changes=?,issues=?,platform=?,spec=?,screen=?,released=? where id=?",
            *values,
            vid
        )
    else:
        vid = uid()
        run(
            "insert into releases(id,game,filename,entry,url,size,digest,name,state,labels,description,changes,issues,platform,spec,screen,released) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            vid,
            gid,
            *store(vid),
            *values
        )
    for picture_file in request.files.getlist("gallery"):
        if picture_file:
            run(
                "insert into gallery values(?,?)",
                vid,
                image("gallery", upload=picture_file),
            )
    if state == "published":
        if "main" in request.form or "LATEST" in tags:
            run("update games set main=? where id=?", vid, gid)
        if not old or old["state"] != "published":
            run(
                "insert into notices(user,body) select user,? from library where game=? and fav=1",
                game["title"] + " — " + values[0],
                gid,
            )
    audit("release " + vid + " " + str(values[:3]))


@app.route("/admin", methods=["GET", "POST"])
def admin():
    member()
    if not (g.mod or g.user["role"] == "Developer"):
        abort(403)
    if request.method == "POST":
        act = field("action")
        gid = field("gid", False)
        game = need("select * from games where id=?", gid) if gid else None
        if not g.admin and not (game and manager(game) and act in ("game", "release")):
            abort(403)
        if act == "relabel":
            old = field("old")
            new = field("name", False).upper()
            if (
                old in colors
                or new in colors
                or new
                and not re.fullmatch(r"[\w -]{1,40}", new)
            ):
                abort(400)
            if one("select 1 from labels where name=?", new):
                abort(409)
            if new:
                run("update labels set name=? where name=?", new, old)
            else:
                run("delete from labels where name=?", old)
            run(
                "update releases set labels=replace(labels,?,?)",
                "," + old + ",",
                "," + new + "," if new else ",",
            )
        elif act == "release":
            try:
                save_version(game)
            except ValueError:
                abort(400)
        elif act == "game":
            if not game:
                gid = uid()
                run("insert into games(id) values(?)", gid)
            if field("state") not in ("published", "draft", "archive", "deleted"):
                abort(400)
            pos = field("position", False) or "0"
            if not re.fullmatch("-?[0-9]{1,6}", pos):
                abort(400)
            run(
                "update games set title=?,cat=?,description=?,author=?,cover=?,position=?,state=?,developer=? where id=?",
                field("title"),
                field("cat"),
                field("description", False, 5000),
                field("author", False),
                image("cover", game["cover"] if game else ""),
                int(pos),
                field("state"),
                field("developer", False) if g.admin else game["developer"],
                gid,
            )
        elif act == "label":
            name = field("name").upper()
            color = field("color")
            if not re.fullmatch(r"[\w -]{1,40}", name) or not re.fullmatch(
                "#[A-Fa-f0-9]{6}", color
            ):
                abort(400)
            run(
                "insert or replace into labels values(?,?,?,?)",
                name,
                color,
                field("info", False),
                int("hidden" in request.form),
            )
        elif act == "settings":
            for line in field("sections", False, 3000).splitlines():
                if len(line) > 160 or line.count("/") > 5:
                    abort(400, "До 6 уровней и 160 символов на раздел")
            for k in [
                "closed",
                "maintenance",
                "forumoff",
                "words",
                "exceptions",
                "announcement",
                "title",
                "welcome",
                "news",
                "slogans",
                "sections",
                "strict",
                "reserved_names",
            ]:
                run(
                    "insert or replace into settings values(?,?)",
                    k,
                    field(k, False, 3000),
                )
        elif act == "role":
            role = field("role")
            if g.user["role"] != "Owner" or role not in (
                "User",
                "Admin",
                "Developer",
                "Moderator",
                "Banned",
            ):
                abort(403)
            run(
                "update users set role=?,muted=0 where name=? and role!='Owner'",
                role,
                field("name"),
            )
            run(
                "delete from sessions where user in (select id from users where role='Banned')"
            )
        else:
            abort(400)
        audit(act + " " + gid + " " + field("name", False))
        return redirect("/admin?game=" + gid)
    games = [x for x in run("select * from games") if manager(x)]
    game = next((x for x in games if x["id"] == request.args.get("game")), None)
    vs = (
        run(
            "select * from releases where game=? order by uploaded desc", game["id"]
        ).fetchall()
        if game
        else []
    )
    v = next((x for x in vs if x["id"] == request.args.get("edit")), None)
    return page(
        "Управдом",
        """
{% if g.mod %}<a href=/forum>Модерация на форуме</a>{% endif %}
{% if g.admin %}<a href="/admin/site">Меню, новости, статистика, блокировки и копии</a> • Свободно {{space}} МБ
<details><summary>IgriOnlain v1.0.0 • {{revision}} • Запуск {{started}}</summary><pre>{{changes}}
{{tags}}</pre></details>
{% if custom %}<details><summary>Переименовать / удалить свою метку</summary><form method=post><select name=old>{% for l in custom %}<option>{{l}}</option>{% endfor %}</select><input name=name placeholder="Пусто = удалить"><button name=action value=relabel onclick="return confirm('Изменить во всех версиях?')">Применить</button></form></details>{% endif %}
<details><summary>Настройки и словарь (одно слово на строку)</summary>Подразделы в поле «Разделы» вводите через /, например Игры/Шахматы. После удаления строки старые темы остаются в общем списке.<form method=post>
{% for key,title in [('closed','Отключить регистрацию'),('maintenance','Ремонт'),('forumoff','Выключить форум')] %}<label><input type=checkbox name={{key}} {% if setting(key) %}checked{% endif %}>{{title}}</label>{% endfor %}
<p>Чёрный список ников для регистрации, по одному в строке. Служебные имена запрещены всегда.<textarea name=reserved_names>{{setting('reserved_names')}}</textarea>Строгость <select name=strict>{% for val,label in [('normal','Обычная'),('high','Строгая'),('custom','Только мой словарь')] %}<option value={{val}} {% if setting('strict')==val %}selected{% endif %}>{{label}}</option>{% endfor %}</select>
{% for k in ['title','announcement','welcome','news','slogans','sections','words','exceptions'] %}{{ {'title':'Название вкладки','announcement':'Объявление','welcome':'Приветствие','news':'Новости','slogans':'Случайные надписи','sections':'Разделы','words':'Запрещённые слова','exceptions':'Исключения'}[k]}}<textarea name="{{k}}">{{setting(k)}}</textarea>{% endfor %}<button name=action value=settings>Применить</button></form></details>
{% if g.user.role=='Owner' %}<details><summary>Назначение ролей</summary><form method=post><input name=name placeholder=Ник required><select name=role>{% for r in ['User','Moderator','Admin','Developer','Banned'] %}<option>{{r}}</option>{% endfor %}</select><button name=action value=role onclick="return confirm('Сменить права?')">Назначить</button></form></details>{% endif %}
<details><summary>Добавить или изменить метку по имени</summary><form method=post><input required name=name><input type=color name=color><input name=info placeholder=Описание><label><input name=hidden type=checkbox>Скрыть</label><button name=action value=label>Записать</button></form></details>
<a href=/admin>+ Новая игра</a>{% endif %}
{% for x in games %}<p><a href="?game={{x.id}}">{{x.title}}</a> {{states[x.state]}}{% endfor %}
{% if game or g.admin %}<h2>{{game.title or 'Новая игра'}}</h2>
<form method=post><input type=hidden name=gid value="{{game.id}}">
{% for k,t in [('title','Название'),('cat','Категория'),('author','Автор'),('position','Порядок'),('developer','Ник разработчика')] %}<label>{{t}}<input name="{{k}}" value="{{game[k]}}"></label>{% endfor %}
<textarea name=description placeholder=Описание>{{game.description}}</textarea>Обложка<input type=file name=cover>
<select name=state>{% for state in ['draft','published','archive','deleted'] %}<option value="{{state}}" {% if game.state==state %}selected{% endif %}>{{states[state]}}</option>{% endfor %}</select><button name=action value=game onclick="return confirm('Сохранить игру?')">Сохранить игру</button></form>{% endif %}
{% if game %}<a href="?game={{game.id}}">+ Новая версия</a>
{% for x in vs %}<article>{{x.name}} {{states[x.state]}} {{x.labels}} • запусков {{x.plays}}, скачано {{x.downloads}}
<a href="?game={{game.id}}&edit={{x.id}}">Изменить / откатить</a> | <a href="?game={{game.id}}&edit={{x.id}}&copy=1">Копировать настройки</a> {% if x.entry %}<a target=_blank href="/player/{{x.id}}">Проверить</a>{% endif %}</article>{% endfor %}
<h2>Запись дискеты</h2><form method=post id=upload><input type=hidden name=gid value="{{game.id}}">
{% if v and not request.args.copy %}<input type=hidden name=vid value="{{v.id}}">{% else %}
Файл HTML, ZIP, EXE, APK или 7z <input type=file name=file><input name=entry placeholder="Для веб-ZIP: index.html"> или <input name=url placeholder="https://...">{% endif %}
<p>Название <input name=name value="{{v.name}}" required> Выпуск <input type=date required name=released value="{{v.released or today}}">
{% for k,t in [('description','Описание'),('changes','Изменения'),('issues','Ошибки'),('spec','Требования'),('platform','Платформы')] %}{{t}}<textarea name={{k}}>{{v[k]}}</textarea>{% endfor %}
Скриншот<input type=file name=screen>Ещё снимки <input type=file multiple name=gallery accept="image/jpeg,image/png,image/webp"><p>
{% for l in labels %}<label><input type=checkbox name=labels value="{{l.name}}" {% if v and l.name in v.labels.split(',') %}checked{% endif %}>{{l.name}}</label> {% endfor %}
<p><select name=state>{% for state in ['draft','published','archive'] %}<option value="{{state}}" {% if v.state==state and not request.args.copy %}selected{% endif %}>{{states[state]}}</option>{% endfor %}</select>
<label><input type=checkbox name=main>Основная (при отсутствии LATEST)</label><input type=hidden name=action value=release><button>Сохранить версию</button><progress value=0 max=100></progress></form>
<script>const form=document.querySelector('#upload');form.onsubmit=e=>{e.preventDefault();if(!confirm('Записать версию?'))return;const x=new XMLHttpRequest();x.open('POST','/admin');x.upload.onprogress=e=>form.querySelector('progress').value=100*e.loaded/e.total;x.onload=()=>{if(x.status===200)location.href=x.responseURL;else alert(new DOMParser().parseFromString(x.responseText,'text/html').body.innerText)};x.onerror=()=>alert('Обрыв связи');x.send(new FormData(form))}</script>{% endif %}
{% if g.mod %}<details><summary>Журнал</summary>{% for x in logs %}<p>{{x.stamp}} {{x.actor}} {{x.event}}{% endfor %}</details>{% endif %}""",
        states=dict(
            published="Опубликовано",
            archive="В архиве",
            draft="Черновик",
            deleted="Удалено",
        ),
        revision=revision,
        started=started,
        changes=(
            (root / "CHANGELOG.md").read_text("utf8")
            if (root / "CHANGELOG.md").exists()
            else ""
        ),
        tags=metadata("tag", "-l", "checkpoint-*") if g.admin else "",
        custom=[l[0] for l in run("select name from labels") if l[0] not in colors],
        game=game or {},
        games=games,
        v=v or {},
        vs=vs,
        labels=run("select * from labels"),
        today=date.today(),
        space=shutil.disk_usage(data).free // 1048576,
        setting=setting,
        logs=run("select * from audit order by rowid desc limit 100"),
    )
