from editor import *

schema("""
create table if not exists topics(id integer primary key,title text,section text,game text,version text,stamp text default CURRENT_TIMESTAMP,pin int default 0,locked int default 0,archived int default 0,views int default 0,status text,fix text default '',screen text);
create table if not exists posts(id integer primary key,topic integer references topics,author integer,body text,stamp text default CURRENT_TIMESTAMP,deleted integer default 0,reported int default 0);
create table if not exists likes(post integer,user integer,primary key(post,user));
create table if not exists history(post integer,actor integer,body text,stamp text default CURRENT_TIMESTAMP);
create table if not exists violations(user integer,stamp integer);
""")
sections = [
    "Болталка",
    "Игры",
    "Баги",
    "Предложения",
    "Новые игры",
    "Мемы",
    "Объявления",
    "Техподдержка",
    "Гостевая книга",
]
statuses = [
    "OPEN",
    "CONFIRMED",
    "IN PROGRESS",
    "FIXED",
    "DUPLICATE",
    "WONTFIX",
    "NOT A BUG",
]


def board_sections():
    names = dict.fromkeys(sections)
    for line in setting("sections").splitlines():
        parts = [part.strip() for part in line.split("/") if part.strip()]
        for depth in range(1, len(parts) + 1):
            names["/".join(parts[:depth])] = None
    hidden = set(json.loads(setting("hidden_boards", "[]")))
    return [name for name in names if name.split("/")[0] not in hidden]


def norm(text):
    text = (
        unicodedata.normalize("NFKC", text)
        .casefold()
        .translate(
            str.maketrans(dict(zip("аевкмнопстухіїё0134@$", "aebkmhopctyxiieoieaas")))
        )
    )
    return re.sub(r"(.)\1+", r"\1", re.sub(r"[\W_]+", "", text))


def check(text):
    if len(text) > 8000:
        abort(413)
    if g.user and g.user["muted"] > time.time():
        abort(403, "Вам временно выдали режим читателя.")
    strict = setting("strict", "normal")
    plain = norm(text)
    for word in setting("exceptions").splitlines():
        plain = plain.replace(norm(word), "")
    words = (
        "хуй хуя хуе хуйло пизд пізд бляд блять бляхаёб їбат ебать ёб твоюмать сука fuck shit bitch pizd blyat huy khuy hui suka ебан йоб довбойоб".split()
        + setting("words").splitlines()
    )
    if strict == "high":
        words += ["дурень", "идиот", "idiot", "дебіл", "дебил"]
    if strict == "custom":
        words = setting("words").splitlines()
    if any(norm(w) and norm(w) in plain for w in words):
        if g.user:
            user = member()
            run("insert into violations values(?,?)", user, time.time())
            if (
                one(
                    "select count(*) from violations where user=? and stamp>?",
                    user,
                    time.time() - 600,
                )[0]
                >= 3
            ):
                run("update users set muted=? where id=?", time.time() + 600, user)
        audit("Антимат " + request.path)
        g.db.commit()
        abort(400, "Модем покраснел. Перефразируй без мата!")


@app.before_request
def moderate():
    if request.method == "POST" and request.endpoint in (
        "auth",
        "game_page",
        "forum",
        "thread",
    ):
        for key in ("bio", "body", "title", "steps", "name"):
            if key == "name" and request.form.get("action") != "register":
                continue
            if key == "body" and request.form.get("action") in (
                "report",
                "delete",
                "mute",
                "unmute",
                "warn",
                "clear",
                "like",
            ):
                continue
            if request.form.get(key):
                check(request.form[key])
    if request.endpoint in ("forum", "thread") and setting("forumoff") and not g.mod:
        abort(503)


def publish(tid, body):
    user = member()
    run("insert into posts(topic,author,body) values(?,?,?)", tid, user, body)
    run("update topics set stamp=CURRENT_TIMESTAMP where id=?", tid)
    run(
        "insert into notices(user,body) select distinct author,? from posts where topic=? and author!=?",
        f"Ответ в /topic/{tid}",
        tid,
        user,
    )
    for name in set(re.findall(r"@([\w-]+)", body)):
        run(
            "insert into notices(user,body) select id,? from users where name=?",
            (f"Упоминание в /topic/{tid}"),
            name,
        )


def listing(gid):
    return run(
        "select * from releases where game=? and state='published'", gid
    ).fetchall()


@app.route("/forum", methods=["POST", "GET"])
def forum():
    sections = board_sections()
    gid = request.values.get("game", "")
    vid = request.values.get("v", "")
    section = (request.form if request.method == "POST" else request.args).get(
        "section", ""
    )
    parent = section.split("/")[0]
    if gid:
        need("select * from games where id=? and state='published'", gid)
    if vid:
        need(
            "select * from releases where game=? and id=? and state='published'",
            gid,
            vid,
        )
    if request.method == "POST":
        member()
        if section not in sections or parent == "Объявления" and not g.mod:
            abort(403)
        body = field("body", True, 7000)
        if parent == "Баги":
            if not vid:
                abort(400, "Выбери игру и версию")
            body += "\nКак повторить: " + field("steps", True, 2000)
        tid = run(
            "insert into topics(title,section,game,version,status,screen) values(?,?,?,?,?,?)",
            field("title"),
            section,
            gid,
            vid,
            "OPEN" if parent == "Баги" else "",
            image("screen"),
        ).lastrowid
        publish(tid, body)
        return redirect("/topic/" + str(tid))
    q = request.args.get("q", "")[:100]
    offset = max(0, min(1000000, request.args.get("p", 0, type=int)))
    sql = """select * from topics where (archived=0 or ?) and (game=? or ?='') and (version=? or ?='') and (section=? or ?='' or instr(section,?||'/')=1) and (instr(lower_ru(title),?) or exists(select 1 from posts where topic=topics.id and deleted=0 and instr(lower_ru(body),?))) order by pin desc,"""
    g.db.create_function("lower_ru", 1, str.casefold)
    rows = run(
        sql
        + ("views" if request.args.get("popular") else "stamp")
        + " desc,id desc limit 21 offset ?",
        g.mod,
        gid,
        gid,
        vid,
        vid,
        section,
        section,
        section,
        q.casefold(),
        q.casefold(),
        offset * 20,
    ).fetchall()
    return page(
        "Форум • модем занят",
        """
<details><summary>Дерево разделов</summary>{% for branch in sections|sort %}<div style="padding-left:{{[branch.count('/'),6]|min * 14}}px">└ <a href="{{url_for('forum',section=branch,game=gid,v=vid)}}">{{branch.split('/')[-1]}}</a></div>{% endfor %}</details>
{% if g.mod %}{% for r in reports %}<p><a href="/topic/{{r.topic}}">Жалоба №{{r.id}}</a>{% endfor %}{% endif %}
<form><select name=game onchange="this.form.v.value='';this.form.submit()"><option value="">Все игры</option>{% for x in games %}<option value="{{x.id}}" {% if gid==x.id %}selected{% endif %}>{{x.title}}</option>{% endfor %}</select>
<select name=v><option value="">Все версии</option>{% for x in vs %}<option value="{{x.id}}" {% if vid==x.id %}selected{% endif %}>{{x.name}}</option>{% endfor %}</select>
<select name=section><option value="">Все разделы</option>{% for k in sections %}<option value="{{k}}" {% if k==section %}selected{% endif %}>{{k.replace('/', ' → ')}}</option>{% endfor %}</select>
<input name=q placeholder=Поиск value="{{q}}"><label><input type=checkbox name=popular {% if request.args.popular %}checked{% endif %}>По просмотрам</label><button>Искать</button>
{% for x in rows[:20] %}<article>{{'📌' if x.pin else ''}}{{'🔒' if x.locked else ''}} [{{x.section}}] <a href="/topic/{{x.id}}">{{x.title}}</a> <b>{{x.status}}</b> • {{x.views}} просмотров • {{x.stamp}}</article>{% endfor %}
{% if p %}<button name=p value="{{p-1}}">Назад</button>{% endif %}{% if rows|length>20 %}<button name=p value="{{p+1}}">Ещё</button>{% endif %}</form>
{% if g.user %}<h2>Новая тема</h2>Для бага выбери игру и версию вверху и нажми «Искать».
<form method=post action=/forum><input type=hidden name=game value="{{gid}}"><input type=hidden name=v value="{{vid}}">
<select name=section>{% for k in sections %}<option value="{{k}}" {% if k==section %}selected{% endif %}>{{k.replace('/', ' → ')}}</option>{% endfor %}</select><input required name=title placeholder=Заголовок><textarea required name=body id=draft></textarea><input name=steps placeholder="Как повторить баг">Снимок<input type=file name=screen><button>Создать</button></form>{% else %}<a href=/auth>Войти и написать</a>{% endif %}"""
        + draft,
        sections=sections,
        games=run("select * from games where state='published'"),
        vs=listing(gid),
        gid=gid,
        vid=vid,
        section=section,
        q=q,
        p=offset,
        rows=rows,
        reports=run("select * from posts where reported=1"),
    )


draft = """{% if g.user %}<script>const box=document.querySelector('#draft'),key='draft{{g.user.id}}'+location.pathname+location.search;if(box){box.value=localStorage.getItem(key)||'';box.oninput=()=>localStorage.setItem(key,box.value);box.form.onsubmit=async e=>{
 e.preventDefault();
 const submit=e.submitter, data=new FormData(box.form,submit);
 if(submit)submit.disabled=true;
 try{
 const r=await fetch(box.form.getAttribute("action")||location.href,{method:'POST',body:data});
 if(r.ok && r.redirected){localStorage.removeItem(key);location.assign(r.url);return}
 alert(new DOMParser().parseFromString(await r.text(),'text/html').body.innerText)
 }catch{alert('Обрыв связи, черновик сохранён')}finally{if(submit)submit.disabled=false}
}}</script>{% endif %}"""


@app.route("/topic/<int:tid>", methods=["GET", "POST"])
def thread(tid):
    sections = board_sections()
    t = need("select * from topics where id=?", tid)
    if t["archived"] and not g.mod:
        abort(404)
    if request.method == "POST":
        user = member()
        action = field("action")
        if action == "bulk":
            if not g.mod:
                abort(403)
            op = field("op")
            ids = request.form.getlist("ids")
            if not 1 <= len(ids) <= 20 or op not in ("clear", "hide", "show"):
                abort(400)
            for pid in ids:
                need("select id from posts where topic=? and id=?", tid, pid)
                if op == "clear":
                    run("update posts set reported=0 where id=?", pid)
                else:
                    run("update posts set deleted=? where id=?", op == "hide", pid)
                audit(op + " post " + pid)
            return redirect(request.full_path)
        if action == "manage" and not g.mod:
            abort(403)
        if action == "manage" and g.mod:
            status = field("status", False)
            fix = field("fix", False)
            if status and status not in statuses:
                abort(400)
            if fix:
                need("select * from releases where id=? and game=?", fix, t["game"])
            if field("section") not in sections:
                abort(400)
            run(
                "update topics set title=?,section=?,pin=?,locked=?,archived=?,status=?,fix=? where id=?",
                field("title"),
                field("section"),
                *["%s" % k in request.form for k in ("pin", "locked", "archived")],
                status,
                fix,
                tid,
            )
            audit("topic " + str(tid) + " " + status)
        elif action == "reply":
            if t["locked"] and not g.mod:
                abort(403)
            publish(tid, field("body", True, 7000))
        else:
            p = need("select * from posts where topic=? and id=?", tid, field("pid"))
            pid = p["id"]
            if action == "like":
                run("insert or ignore into likes values(?,?)", pid, user)
            elif action == "report":
                run("update posts set reported=1 where id=?", pid)
            elif g.mod and action == "clear":
                run("update posts set reported=0 where id=?", pid)
            elif g.mod and action in ["mute", "unmute", "warn"]:
                target = need(
                    "select * from users where id=? and role in ('User','Developer')",
                    p["author"],
                )
                if action == "warn":
                    run(
                        "insert into notices(user,body) values(?,'Предупреждение от модератора')",
                        p["author"],
                    )
                else:
                    run(
                        "update users set muted=? where id=?",
                        time.time() + 3600 if action == "mute" else 0,
                        p["author"],
                    )
            elif (
                g.mod or (p["author"] == user and not t["locked"] and not p["deleted"])
            ) and action in ["edit", "delete"]:
                run(
                    "insert into history(post,actor,body) values(?,?,?)",
                    pid,
                    user,
                    p["body"],
                )
                if action == "edit":
                    run(
                        "update posts set body=? where id=?",
                        field("body", True, 7000),
                        pid,
                    )
                else:
                    run("update posts set deleted=1-deleted where id=?", pid)
            else:
                abort(403)
            if g.mod:
                audit(action + " post " + str(pid))
        return redirect(request.path)
    offset = max(0, min(request.args.get("page", 1, type=int) - 1, 1000000))
    total = one(
        "select count(*) from posts where topic=? and (deleted=0 or ?)", tid, g.mod
    )[0]
    run("update topics set views=views+1 where id=?", tid)
    return page(
        t["title"],
        """
{{t.section}} • {{game.title}} {{version.name}} <b>{{t.status}}</b> {% if t.fix %}<a href="/game/{{t.game}}?v={{t.fix}}">Исправлено здесь</a>{% endif %}
{% if t.screen %}<p><img src="{{t.screen}}">{% endif %}
{% if g.mod %}<details><summary>Модерация</summary><details><summary>История правок</summary>{% for h in edits %}<article>№{{h.post}} • {{h.stamp}} • редактор {{h.name}}<pre>{{h.body}}</pre></article>{% endfor %}</details><form method=post><input name=title value="{{t.title}}"><select name=section>{% for x in sections %}<option {% if t.section==x %}selected{% endif %}>{{x}}</option>{% endfor %}</select>
{% for k in ['pin','locked','archived'] %}<label><input type=checkbox name={{k}} {% if t[k] %}checked{% endif %}>{{ {'pin':'Закрепить','locked':'Закрыть ответы','archived':'В архив'}[k]}}</label>{% endfor %}
{% if t.status %}<select name=status>{% for x in statuses %}<option {% if t.status==x %}selected{% endif %}>{{x}}</option>{% endfor %}</select>Исправлено в <select name=fix><option value="">—</option>{% for x in vs %}<option value="{{x.id}}" {% if t.fix==x.id %}selected{% endif %}>{{x.name}}</option>{% endfor %}</select>{% endif %}<button name=action value=manage>Применить</button></form></details>{% endif %}
<p>{% if offset %}<a href="?page={{offset}}">← Раньше</a>{% endif %} Страница {{offset+1}} • {{total}} сообщений {% if total>(offset+1)*20 %}<a href="?page={{offset+2}}">Дальше →</a>{% endif %}
{% if g.mod %}<form method=post><input name=action type=hidden value=bulk><select name=op><option value=hide>Скрыть</option><option value=show>Вернуть</option><option value=clear>Закрыть жалобы</option></select><button onclick="return confirm('Применить ко всем выбранным?')">Выполнить</button>{% for p in posts %}<label><input type=checkbox name=ids value="{{p.id}}">№{{p.id}}</label>{% endfor %}</form>{% endif %}
{% for p in posts %}<article>№{{p.id}} <a href="/user/{{p.author}}">{{p.name}}</a> • {{p.stamp}} {{'Удалено' if p.deleted else ''}} ★{{p.likes}}<pre>{{p.body}}</pre>
{% if g.user %}<form method=post><input type=hidden name=pid value="{{p.id}}"><button name=action value=like>+1</button><button name=action value=report>Жалоба</button>
{% if not t.locked or g.mod %}<button type=button onclick="const b=document.getElementById('draft');b.value+='@{{p.name}} > '+this.closest('article').querySelector('pre').textContent+'\\n';b.dispatchEvent(new Event('input'));b.focus()">Цитата</button>{% endif %}
{% if g.mod %}{% for a in ['warn','mute','unmute','clear'] %}<button name=action value="{{a}}">{{ {'warn':'Предупредить','mute':'Запретить писать','unmute':'Разрешить писать','clear':'Закрыть жалобу'}[a]}}</button>{% endfor %}{% endif %}
{% if g.mod or p.author==g.user.id and not t.locked %}<details><summary>Правка</summary><textarea name=body>{{p.body}}</textarea><button name=action value=edit>Изменить</button><button name=action value=delete onclick="return confirm('Точно?')">Удалить / вернуть</button></details>{% endif %}</form>{% endif %}</article>{% endfor %}
{% if g.user and (not t.locked or g.mod) %}<form method=post><textarea id=draft name=body required></textarea><button name=action value=reply>Ответить</button></form>{% endif %}"""
        + draft,
        t=t,
        offset=offset,
        total=total,
        game=one("select * from games where id=?", t["game"]),
        version=one("select * from releases where id=?", t["version"]),
        sections=sections,
        edits=(
            run(
                "select h.*,name from history h join users u on u.id=h.actor join posts p on p.id=h.post where p.topic=? order by h.rowid desc",
                tid,
            )
            if g.mod
            else []
        ),
        statuses=statuses,
        vs=listing(t["game"]),
        posts=run(
            "select p.*,name,(select count(*) from likes where post=p.id) likes from posts p join users on users.id=author where topic=? and (deleted=0 or ?) order by p.id limit 20 offset ?",
            tid,
            g.mod,
            offset * 20,
        ).fetchall(),
    )


@app.get("/user/<int:user>")
def profile(user):
    u = need("select * from users where id=?", user)
    if u["private"] and not g.mod and (not g.user or user != g.user["id"]):
        abort(403)
    return page(
        u["name"],
        """{% if u.avatar %}<img width=90 src="{{u.avatar}}">{% endif %} {{u.role}} • {{u.bio}} • На сайте с {{u.joined}} • Сообщений {{count}} • {{'Гуру модема' if count>9 else 'Чайник'}}""",
        u=u,
        count=one("select count(*) from posts where author=? and deleted=0", user)[0],
    )
