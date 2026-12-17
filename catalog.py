from core import *
from flask import Response
from urllib.parse import urlsplit

schema("""
create table if not exists games(id text primary key,title text,cat text,description text,author text,cover text default '',state text default 'published',position int default 0,developer text default '',main text,created text default CURRENT_TIMESTAMP);
create table if not exists gallery(release text,src text);
create table if not exists releases(id text primary key,game text references games,name text,filename text,entry text,url text,size int,digest text,state text,labels text,description text,changes text,issues text,platform text,spec text,screen text,released text,uploaded text default CURRENT_TIMESTAMP,plays integer default 0,downloads integer default 0);
create unique index if not exists latest on releases(game) where instr(labels,',LATEST,')>0;
create table if not exists labels(name text primary key,color text,info text default '',hidden int default 0);
create table if not exists reviews(user integer,game text,stars integer,body text,stamp text default CURRENT_TIMESTAMP,primary key(user,game));
create table if not exists library(user integer,game text,fav integer default 0,stamp text default CURRENT_TIMESTAMP,primary key(user,game));
""")
colors = dict(
    zip(
        "LATEST STABLE BETA ALPHA PRE-ALPHA LEGACY EXPERIMENTAL BROKEN NIGHTLY PROTOTYPE CLASSIC RECOMMENDED HOTFIX DISCONTINUED NEW".split(),
        "00aa00 006400 0066ff 9933cc 999999 777777 ff8800 dd0000 000080 885522 eebb00 00bbaa ffdd00 444444 00ff00".split(),
    )
)


def seed():
    with app.app_context():
        g.db = connect()
        run("begin immediate")
        if not setting("seed"):
            for key, col in colors.items():
                run("insert into labels(name,color) values(?,?)", key, "#" + col)
            for file, title, cat in re.findall(
                r'^g\("([^"]+)", "([^"]+)", "([^"]+)"',
                (root / "games-list.js").read_text("utf8"),
                re.M,
            ):
                a, b = uid(), uid()
                d = data / b
                d.mkdir()
                content = (root / "games" / file).read_bytes()
                (d / "source").write_bytes(content)
                (d / "web").mkdir()
                (d / "web" / file).write_bytes(content)
                run(
                    "insert into games(id,title,cat,description,author,main) values(?,?,?,'Оригинал из IgriOnlain','',?)",
                    a,
                    title,
                    cat,
                    b,
                )
                run(
                    """insert into releases(id,game,name,filename,entry,url,size,digest,state,labels,description,changes,issues,platform,spec,screen,released)
    values(?,?,'Classic Edition',?,?,'',?,?,'published',',STABLE,LATEST,CLASSIC,','','Исходная сборка','','Браузер','JavaScript, для 3D — WebGL','','2026-12-17')""",
                    b,
                    a,
                    file,
                    file,
                    len(content),
                    hashlib.sha256(content).hexdigest(),
                )
            run("insert into settings values('seed','1')")
        if not setting("covers_v1"):
            descriptions = {
                "jojo-chess.html": "Шахматы со стендами. Играйте вдвоём или бросьте вызов компьютеру.",
                "night_guard.html": "Защитите базу ночью, вызывая поддержку с воздуха.",
                "odyssey9.html": "29 августа 2011 года. Запись с камеры OdysseyCam, патронов в обрез.",
                "Phantom_Fists_3D.html": "Выберите стенд и продержитесь на трёхмерной арене.",
            }
            for file, desc in descriptions.items():
                digest = hashlib.sha256(
                    (root / "games" / file).read_bytes()
                ).hexdigest()
                url = "/ads/" + file + ".jpg"
                run(
                    "update games set cover=case when cover='' then ? else cover end,description=case when description='Оригинал из IgriOnlain' then ? else description end where id in (select game from releases where digest=? and name='Classic Edition')",
                    url,
                    desc,
                    digest,
                )
                run(
                    "update releases set screen=? where digest=? and name='Classic Edition' and screen=''",
                    url,
                    digest,
                )
            run("insert into settings values('covers_v1','1')")
        g.db.commit()
        g.db.close()


seed()


def manager(game):
    return g.admin or (
        g.user and g.user["role"] == "Developer" and game["developer"] == g.user["name"]
    )


def visible(game):
    if game["state"] != "published" and not manager(game):
        abort(404)


def versions(game):
    return run(
        """select * from releases where game=? and state='published' order by instr(labels,',LATEST,')>0 desc,id=? desc,released desc,uploaded desc""",
        game["id"],
        game["main"],
    ).fetchall()


@app.get("/games-list.js")
def catalog():
    originals = dict(run("select game,file from originals"))
    rows = []
    for game in run(
        "select * from games where state='published' order by id in (select game from featured) desc,position,rowid"
    ):
        vs = versions(game)
        if not vs:
            continue
        v = vs[0]
        details = "/game/" + game["id"]
        special = not v["entry"] or ",BROKEN," in v["labels"]
        rows.append(
            dict(
                id=originals.get(game["id"], game["id"]),
                gid=game["id"],
                title=game["title"],
                cat=game["cat"],
                desc=game["description"],
                thumb=game["cover"],
                file=details if special else "/player/" + v["id"],
                details=details,
                detailsOnly=special,
                isNew=",NEW," in v["labels"] or v["filename"] == "jojo-chess.html",
            )
        )
    return Response(
        "var GAMES=" + json.dumps(rows) + ";", mimetype="application/javascript"
    )


@app.get("/player/<vid>")
def player(vid):
    from flask import render_template

    v = need("select * from releases where id=? and entry!=''", vid)
    game = need("select * from games where id=?", v["game"])
    visible(game)
    if v["state"] != "published" and not manager(game):
        abort(404)
    if ",BROKEN," in v["labels"] and not request.args.get("ok"):
        return page(
            "BROKEN! Серьёзные ошибки", '<a href="?ok=1">Я предупреждён, продолжить</a>'
        )
    key = None
    source = data / vid / "web" / v["entry"]
    if source.stat().st_size < 8000000 and (
        v["filename"].lower().endswith(".zip") or b"localStorage" in source.read_bytes()
    ):
        key = "io_save_" + str(g.user["id"] if g.user else "guest") + "_" + vid
    return render_template(
        "player.html", title=game["title"], key=key, launch="/play/" + vid + "?ok=1"
    )


@app.get("/play/<vid>")
@app.get("/download/<vid>")
def action(vid):
    v = need("select * from releases where id=?", vid)
    game = need("select * from games where id=?", v["game"])
    visible(game)
    if v["state"] != "published" and not manager(game):
        abort(404)
    if ",BROKEN," in v["labels"] and not request.args.get("ok"):
        return page(
            "BROKEN! Серьёзные ошибки", '<a href="?ok=1">Я предупреждён, продолжить</a>'
        )
    if request.path.startswith("/play"):
        if not v["entry"]:
            abort(404)
        if g.user:
            run(
                "insert into library(user,game) values(?,?) on conflict(user,game) do update set stamp=CURRENT_TIMESTAMP",
                member(),
                game["id"],
            )
        run("update releases set plays=plays+1 where id=?", vid)
        return redirect("/build/" + vid + "/" + v["entry"])
    run("update releases set downloads=downloads+1 where id=?", vid)
    if v["url"]:
        return redirect(v["url"])
    return send_from_directory(
        data / vid, "source", as_attachment=True, download_name=v["filename"]
    )


@app.get("/build/<vid>/<path:name>")
def build(vid, name):
    v = need("select * from releases where id=? and entry!=''", vid)
    game = need("select * from games where id=?", v["game"])
    if v["state"] != "published" or game["state"] != "published":
        g.user = one(
            "select users.* from users join sessions on users.id=sessions.user where token=? and expires>?",
            hashlib.sha256(request.cookies.get("sid", "").encode()).hexdigest(),
            time.time(),
        )
        g.admin = g.user and g.user["role"] in ("Admin", "Owner")
        if not manager(game):
            abort(404)
    r = send_from_directory(data / vid / "web", name)
    r.headers["Content-Security-Policy"] = (
        "sandbox allow-scripts allow-pointer-lock allow-modals; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' 'self' https://cdnjs.cloudflare.com https://cdn.tailwindcss.com blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self'; base-uri 'none'"
    )
    r.headers["Access-Control-Allow-Origin"] = "*"
    return r


@app.route("/game/<gid>", methods=["GET", "POST"])
def game_page(gid):
    game = need("select * from games where id=?", gid)
    visible(game)
    vs = versions(game)
    if not vs:
        abort(404)
    v = next(
        (x for x in vs if x["id"] == request.args.get("v", vs[0]["id"])), None
    ) or abort(404)
    if g.user:
        run(
            "insert into library(user,game) values(?,?) on conflict(user,game) do update set stamp=CURRENT_TIMESTAMP",
            member(),
            gid,
        )
        if request.method == "POST":
            if "fav" in request.form:
                run(
                    "update library set fav=1-fav where user=? and game=?",
                    member(),
                    gid,
                )
            else:
                stars = field("stars")
                if stars not in list("12345"):
                    abort(400)
                run(
                    "insert or replace into reviews(user,game,stars,body) values(?,?,?,?)",
                    member(),
                    gid,
                    stars,
                    field("body", False, 2000),
                )
            return redirect(request.full_path)
    labels = {l["name"]: l for l in run("select * from labels where hidden=0")}
    archive = [
        x
        for x in vs
        if not request.args.get("tag") or request.args["tag"] in x["labels"].split(",")
    ]
    from difflib import unified_diff

    other = next((x for x in vs if x["id"] == request.args.get("other")), None)
    diff = (
        list(
            unified_diff(
                v["changes"].splitlines(), other["changes"].splitlines(), lineterm=""
            )
        )
        if other
        else []
    )
    return page(
        game["title"],
        """
{% if game.cover %}<img width=200 src="{{game.cover}}">{% endif %} {{game.description}} <p>{{game.cat}} • {{game.author or 'Автор не указан'}} • Добавлено {{game.created}} • Обновлено {{updated}}
<h2>Выберите диск</h2><select onchange="location.search='?v='+this.value">{% for x in vs %}<option value="{{x.id}}" {% if x.id==v.id %}selected{% endif %}>{{x.name}}</option>{% endfor %}</select>
{% for key in v.labels.split(',') if key in labels %}<b title="{{labels[key].info}}" style="background:{{labels[key].color}};color:white;text-shadow:1px 1px black;padding:3px">{{key}}</b> {% endfor %}
<article>{{v.description}}<p>{{"Публикация в репозитории" if original else "Релиз"}} {{v.released}} • Залито {{v.uploaded}}<p>{{v.platform}} • {{v.spec}}
<p>{% for src in shots if src %}<a href="{{src}}" target=_blank rel=noopener><img width=260 loading=lazy alt="Снимок {{loop.index}}" src="{{src}}"></a>{% endfor %}
<p>{% if v.entry %}<a href="/player/{{v.id}}" target=player>► ИГРАТЬ ({{v.plays}})</a> | {% endif %}<a href="/download/{{v.id}}">Скачать ({{v.downloads}})</a>
{% if v.digest %}{{v.size}} байт • SHA256 {{v.digest}}{% endif %}
<p><button onclick="navigator.clipboard.writeText(this.dataset.url).then(()=>this.textContent='Скопировано!',()=>prompt('Ссылка',this.dataset.url))" data-url="{{request.base_url}}?v={{v.id}}">Копировать ссылку</button>
<pre>Изменения: {{v.changes}}
Баги: {{v.issues}}</pre></article>
{% if v.entry %}<iframe title="Игра" name=player width="100%" height=480 allowfullscreen style="display:none"></iframe><script>document.querySelector('a[target]').onclick=()=>document.querySelector('iframe').style.display='block'</script>{% endif %}
<a href="/forum?game={{game.id}}">Обсуждение игры</a> | <a href="/forum?game={{game.id}}&v={{v.id}}">Форум версии и баги</a>
<h2>Архив и сравнение</h2>
{% if vs|length>1 %}<form><input type=hidden name=v value="{{v.id}}">Сравнить {{v.name}} с <select name=other>{% for x in vs if x.id!=v.id %}<option value="{{x.id}}" {% if x.id==request.args.other %}selected{% endif %}>{{x.name}}</option>{% endfor %}</select><button>Сравнить</button></form>{% endif %}
{% if other %}<article><strong>{{v.name}} → {{other.name}}</strong><pre>{% for line in diff %}<span style="color:{{'green' if line.startswith('+') else 'maroon' if line.startswith('-') else 'black'}}">{{line}}</span>{{newline}}{% endfor %}</pre>Размеры в байтах {{v.size}} → {{other.size}}<p>Известные ошибки {{v.issues or '—'}} → {{other.issues or '—'}}</article>{% endif %}<form><input type=hidden name=v value="{{v.id}}"><select name=tag><option value="">Все метки</option>{% for k in labels %}<option {% if request.args.tag==k %}selected{% endif %}>{{k}}</option>{% endfor %}</select><label><input type=checkbox name=asc {% if request.args.asc %}checked{% endif %}>Сначала старые</label><button>Показать</button></form>
{% for x in archive %}<article><a href="?v={{x.id}}">{{x.released}} • {{x.name}}</a> {% if x.entry %}<a href="/player/{{x.id}}">Запуск</a>{% endif %} <a href="/download/{{x.id}}">Скачать</a><pre>{{x.changes}}</pre></article>{% endfor %}
<h2>Отзывы</h2>{% if g.user %}<form method=post><button name=fav>★ Добавить / убрать из избранного</button></form><form method=post><input type=number min=1 max=5 name=stars value=5> из 5<textarea name=body></textarea><button>Оставить отзыв</button></form>{% else %}<a href=/auth>Войти для оценки</a>{% endif %}
{% for r in reviews %}<article>{{r.name}} ★{{r.stars}} {{r.body}}</article>{% endfor %}""",
        game=game,
        v=v,
        vs=vs,
        original=one(
            "select 1 from originals where game=? and file=?", gid, v["filename"]
        )
        and v["name"] == "Classic Edition",
        shots=[v["screen"]]
        + [r[0] for r in run("select src from gallery where release=?", v["id"])],
        other=other,
        diff=diff or ["Списки изменений совпадают"],
        newline=chr(10),
        updated=max(x["uploaded"] for x in vs),
        archive=sorted(
            archive, key=lambda x: x["released"], reverse=not request.args.get("asc")
        ),
        labels=labels,
        reviews=run(
            "select * from reviews join users on users.id=reviews.user where game=?",
            gid,
        ),
    )
