import os, sqlite3, secrets, re, time, hashlib, json, shutil, zipfile, unicodedata, logging
from pathlib import Path
from flask import (
    Flask,
    request,
    g,
    abort,
    redirect,
    send_from_directory,
    render_template_string as render,
)
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.exceptions import HTTPException
from markupsafe import Markup
from PIL import Image
from logging.handlers import RotatingFileHandler

root = Path(__file__).resolve().parent
data = Path(os.getenv("SITE_DATA", root / "data")).resolve()
data.mkdir(parents=True, exist_ok=True)
if (root / ".env").exists():
    for line in (root / ".env").read_text("utf-8-sig").splitlines():
        k, _, v = line.partition("=")
        if k in (
            "HOST",
            "PORT",
            "HTTPS",
            "KEEP",
            "DATA_MIB",
            "RESERVE_MIB",
            "PUBLIC_PORT",
        ):
            os.environ.setdefault(k, v.strip())
app = Flask(__name__, static_folder=None)
app.config.update(MAX_CONTENT_LENGTH=64 * 1024**2, MAX_FORM_PARTS=80)
app.logger.addHandler(
    RotatingFileHandler(
        data / "errors.log", maxBytes=500000, backupCount=3, encoding="utf8"
    )
)


def uid():
    return secrets.token_hex(16)


def connect():
    db = sqlite3.connect(data / "site.sqlite", timeout=12)
    db.row_factory = sqlite3.Row
    db.execute("pragma foreign_keys=on")
    return db


def schema(sql):
    db = connect()
    db.executescript(sql)
    db.close()


schema("""
create table if not exists users(id integer primary key,name text unique collate nocase,pw text,role text default 'User',bio text default '',avatar text default '',private integer default 0,joined text default CURRENT_TIMESTAMP, muted integer default 0);
create table if not exists sessions(token text primary key,user integer,csrf text,expires integer,seen integer);
create table if not exists hits(ip text,stamp integer);
create index if not exists recent on hits(stamp);
create table if not exists audit(stamp text default CURRENT_TIMESTAMP,actor text,event text);
create table if not exists settings(k text primary key,v text);
create table if not exists notices(user integer,body text,stamp text default CURRENT_TIMESTAMP);
""")


def run(s, *a):
    return g.db.execute(s, a)


def one(s, *a):
    return run(s, *a).fetchone()


def need(s, *a):
    return one(s, *a) or abort(404)


def setting(k, default=""):
    r = one("select v from settings where k=?", k)
    return r[0] if r else default


def audit(action):
    run(
        "insert into audit(actor,event) values(?,?)",
        g.user["name"] if g.user else "-",
        action,
    )


def login(user=None, days=1):
    if g.get("token"):
        run("delete from sessions where token=?", g.token)
    g.cookie = uid() + uid()
    g.token = hashlib.sha256(g.cookie.encode()).hexdigest()
    g.csrf = uid()
    g.age = days * 86400
    run(
        "insert into sessions values(?,?,?,?,?)",
        g.token,
        user,
        g.csrf,
        time.time() + g.age,
        time.time(),
    )


from threading import Lock

upload_lock = Lock()


def reserve(size):
    if not hasattr(g, "created"):
        if not upload_lock.acquire(timeout=5):
            abort(503, "Диск занят другой загрузкой.")
        g.created = []
    used = sum(p.stat().st_size for p in data.rglob("*") if p.is_file())
    if (
        used + size > int(os.getenv("DATA_MIB", "10240")) * 1048576
        or shutil.disk_usage(data).free - size
        < int(os.getenv("RESERVE_MIB", "512")) * 1048576
    ):
        abort(413, "Дискета заполнена. Проверь лимит и свободное место.")


@app.before_request
def before():
    g.db = connect()
    g.user = None
    g.admin = g.mod = False
    g.csrf = ""
    g.public = (
        request.environ.get("site.public", False)
        or request.host.partition(":")[0].lower().endswith(".trycloudflare.com")
        or bool(request.headers.get("CF-Ray"))
    )
    g.client_ip = request.remote_addr
    if g.public:
        import ipaddress

        try:
            g.client_ip = str(
                ipaddress.ip_address(request.headers.get("CF-Connecting-IP", ""))
            )
        except ValueError:
            pass
        if (
            request.path.startswith("/admin")
            or request.endpoint == "build"
            and request.cookies.get("sid")
            and not one(
                "select 1 from releases r join games g on g.id=r.game where r.id=? and r.state='published' and g.state='published'",
                request.view_args["vid"],
            )
        ):
            abort(403, "Управдом работает на домашнем компьютере.")
        if (
            request.method == "POST"
            and request.headers.get("Origin") != "https://" + request.host
        ):
            abort(403)
    if request.method == "POST" and request.headers.get("Origin") == "null":
        abort(403)
    if request.endpoint in (
        "asset",
        "build",
        "picture",
        "health",
        "ads",
        "host_info",
        "snapshot",
    ):
        return
    now = int(time.time())
    g.token = hashlib.sha256(request.cookies.get("sid", "").encode()).hexdigest()
    if request.method == "POST":
        run("delete from hits where stamp<?", now - 60)
        if one(
            "select count(*) from hits where ip=?",
            str(g.client_ip) + "|" + str(request.endpoint),
        )[0] >= (10 if request.path == "/auth" else 40):
            abort(429)
        run(
            "insert into hits values(?,?)",
            str(g.client_ip) + "|" + str(request.endpoint),
            now,
        )
        g.db.commit()
    r = one("select * from sessions where token=? and expires>?", g.token, now)
    if request.method == "POST" and (not r or request.form.get("csrf") != r["csrf"]):
        abort(403)
    if r:
        g.csrf = r["csrf"]
        g.user = one("select * from users where id=?", r["user"])
        if g.user and (
            g.user["role"] == "Banned"
            or g.public
            and g.user["role"] in ("Admin", "Owner", "Developer")
        ):
            abort(403)
        if now - r["seen"] > 60:
            run("update sessions set seen=? where token=?", now, g.token)
    else:
        run("delete from sessions where expires<?", now)
        login()
    g.admin = bool(g.user and g.user["role"] in ("Owner", "Admin"))
    g.mod = g.admin or bool(g.user and g.user["role"] == "Moderator")
    if (
        setting("maintenance")
        and not g.admin
        and request.path not in ("/auth", "/health")
    ):
        abort(503, "Хомяк меняет батарейки.")


@app.after_request
def finish(res):
    if g.get("db"):
        if res.status_code < 400:
            g.db.commit()
            g.saved = True
        else:
            g.db.rollback()
    if g.get("cookie") and res.status_code < 400:
        res.set_cookie(
            "sid",
            g.cookie,
            max_age=g.age,
            httponly=True,
            samesite="Lax",
            secure=g.get("public", False) or os.getenv("HTTPS") == "1",
        )
    res.headers.update(
        {
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "same-origin",
            "Cache-Control": "no-store",
            "X-Frame-Options": "SAMEORIGIN",
        }
    )
    return res


@app.teardown_request
def close(e):
    if hasattr(g, "created"):
        try:
            if not g.get("saved"):
                for path in g.created:
                    if path.parent != data:
                        continue
                    if path.is_dir():
                        shutil.rmtree(path, ignore_errors=True)
                    else:
                        path.unlink(missing_ok=True)
        finally:
            del g.created
            upload_lock.release()
    if g.get("db"):
        g.db.close()


def member():
    if not g.user:
        abort(403, "Сначала войди, товарищ!")
    return g.user["id"]


def field(k, required=True, n=200):
    v = request.form.get(k, "").strip()
    if len(v) > n or required and not v:
        abort(400, "Проверь поле " + k)
    return v


def page(title, body, **ctx):
    return render(
        """<!doctype html><html lang=ru><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="/style.css"><title>{{heading}}</title>
<style>#wrap{width:920px;background:white;overflow-wrap:anywhere}main{padding:12px} input,textarea,select,button{max-width:100%;box-sizing:border-box;margin:3px;padding:5px}textarea{display:block;width:96%;height:75px}button{cursor:pointer;font-weight:bold;color:navy;background:silver;border:3px outset white}article,details{padding:8px;margin:7px 0;border:2px ridge silver;background:#ffffdf}summary{cursor:pointer;color:navy}pre{white-space:pre-wrap}img{max-width:100%}form{margin:5px 0}</style>
<div id=wrap><div class=win>▣ IgriOnlain.exe <span>56k</span></div><div class=menu><a href="/">Главная</a> | <a href="/forum">Форум</a> | <a href="/auth">{{g.user.name or 'Войти'}}</a> {% if g.mod or g.user.role=='Developer' %}| <a href="/admin">Админка</a>{% endif %}</div><main><h1>{{heading}}</h1>"""
        + re.sub(
            r"<form method=post([^>]*)>",
            lambda m: "<form method=post"
            + m[1]
            + ' enctype="multipart/form-data"><input type=hidden name=csrf value="{{g.csrf}}">',
            body,
        )
        + """<p><a href="#">▲ Наверх</a></main></div></html>""",
        heading=title,
        **ctx
    )


@app.errorhandler(HTTPException)
def error(e):
    return (
        page(
            "Ошибка " + str(e.code),
            "<b>{{msg}}</b><p>{{detail}}",
            msg={
                403: "Низзя! Вахтёр бдит.",
                404: "Эту страницу съел модем.",
                500: "Сервер упал со стула.",
            }.get(e.code, "Ой, приехали!"),
            detail=e.description,
        ),
        e.code,
    )


@app.errorhandler(500)
def crash(e):
    return error(e)


@app.get("/host-info")
def host_info():
    return (
        dict(
            service="IgriOnlain",
            protocol=1,
            games=one(
                "select count(*) from games where state='published' and exists(select 1 from releases where game=games.id and state='published')"
            )[0],
            topics=one("select count(*) from topics where not archived")[0],
        ),
        200,
        {"Access-Control-Allow-Origin": "*"},
    )


@app.get("/health")
def health():
    return {"ok": one("select 1")[0]}


@app.get("/")
@app.get("/index.html")
def home():
    run("insert into settings values('visits',1) on conflict(k) do update set v=v+1")
    if request.args.get("design") == "classic":
        return (
            (root / "index.html")
            .read_text("utf8")
            .replace('href="style.css"', 'href="/classic.css"')
            .replace(
                "<body>",
                '<body><center><a style="color:white;background:navy" href="/">Вернуться из 2008 года</a></center>',
            )
        )
    return send_from_directory(root, "index.html")


@app.get("/<name>")
def asset(name):
    if name == "classic.css":
        from flask import Response

        original = (
            (root / "style.css").read_text("utf8").split("/* Домашняя страничка,")[0]
        )
        return Response(
            original + "\n.win{display:none} #wrap{max-width:100%}", mimetype="text/css"
        )
    if name not in ["config.js", "site.js", "style.css"]:
        abort(404)
    return send_from_directory(root, name)


@app.get("/ads/<name>")
def ads(name):
    return send_from_directory(root / "ads", name)


def account(name, pw, role="User"):
    from names import reserved, skeleton

    if role == "User" and (
        reserved(name, setting("reserved_names"))
        or any(
            skeleton(name) == skeleton(row[0])
            for row in run(
                "select name from users where role in ('Owner','Admin','Moderator')"
            )
        )
    ):
        abort(400, "Служебный ник занят вахтёром. Выбери другой!")
    if not re.fullmatch(r"[\w-]{2,32}", name) or not 10 <= len(pw) <= 200:
        abort(400, "Ник 2–32 знака, пароль 10–200.")
    try:
        return run(
            "insert into users(name,pw,role) values(?,?,?)",
            name,
            generate_password_hash(pw),
            role,
        ).lastrowid
    except sqlite3.IntegrityError:
        abort(409, "Ник занят")


@app.route("/auth", methods=["GET", "POST"])
def auth():
    if request.method == "POST":
        action = field("action")
        pw = field("pw", False)
        if action == "out":
            login()
        elif action == "profile":
            from editor import image

            if request.files.get("avatar"):
                run("update users set avatar=? where id=?", image("avatar"), member())
            user = member()
            if pw:
                if len(pw) < 10 or not check_password_hash(g.user["pw"], field("old")):
                    abort(403)
                run(
                    "update users set pw=? where id=?", generate_password_hash(pw), user
                )
                run("delete from sessions where user=?", user)
                login(user)
            run(
                "update users set bio=?,private=? where id=?",
                field("bio", False, 800),
                int("private" in request.form),
                user,
            )
        else:
            name = field("name")
            if action == "register":
                if setting("closed"):
                    abort(403)
                user = account(name, pw)
            else:
                u = one("select * from users where name=?", name)
                if (
                    not u
                    or not check_password_hash(u["pw"], pw)
                    or u["role"] == "Banned"
                    or (g.public and u["role"] in ("Admin", "Owner", "Developer"))
                    or one(
                        "select 1 from suspensions where user=? and until>?",
                        u["id"],
                        time.time(),
                    )
                ):
                    abort(403, "Неверный вход")
                user = u["id"]
            login(user, 30 if "remember" in request.form else 1)
        return redirect("/auth")
    if not g.user:
        return page(
            "Кто тут?",
            """<form method=post>Ник <input required name=name> Пароль <input required type=password name=pw minlength=10><label><input type=checkbox name=remember>Помнить месяц</label><button name=action value=in>Войти</button><button name=action value=register>Регистрация</button></form>""",
        )
    return page(
        "Личный кабинет",
        """{{g.user.name}} • {{g.user.role}} • с {{g.user.joined}}
<form method=post>Аватар <input type=file name=avatar>Статус и о себе<textarea name=bio>{{g.user.bio}}</textarea><label><input type=checkbox name=private {% if g.user.private %}checked{% endif %}>Закрытый профиль</label>
<details><summary>Сменить пароль</summary><input type=password name=old placeholder=Старый><input type=password name=pw placeholder=Новый></details>
<button name=action value=profile>Сохранить</button></form><form method=post><button name=action value=out>Выход</button></form>
<a href="/user/{{g.user.id}}">Профиль</a> • <a href=/activity>Значки и история</a><h2>Недавно открывал</h2>{% for item in recent %}<p>{{"★" if item.fav else ""}} <a href="/game/{{item.id}}">{{item.title}}</a> {{item.stamp}}{% endfor %}<h2>Уведомления</h2>{% for n in notes %}<p>{{n.stamp}} {{n.body}}{% endfor %}""",
        recent=run(
            "select games.*,fav,stamp from library join games on game=games.id where user=? and state='published' order by fav desc,stamp desc limit 100",
            member(),
        ),
        notes=run(
            "select * from notices where user=? order by rowid desc limit 50", member()
        ),
    )


@app.get("/stats")
def stats():
    return dict(
        online=one("select count(*) from sessions where seen>?", time.time() - 300)[0],
        visits=setting("visits", "0"),
        announcement=setting("announcement"),
        links=json.loads(setting("links", "[]")),
        banner=setting("banner"),
        replace_menu=bool(setting("replace_menu")),
        bulletins=[
            dict(x)
            for x in run(
                "select body,stamp from bulletin where not hidden order by id desc limit 10"
            )
        ],
        title=setting("title"),
        welcome=setting("welcome"),
        news=setting("news"),
        slogans=setting("slogans").splitlines(),
    )
