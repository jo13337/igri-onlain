from core import *


@app.route("/library", methods=["GET", "POST"])
def library():
    if not g.user:
        if request.method == "POST":
            abort(403)
        return {"guest": True}
    user = member()
    if request.method == "POST":
        op = field("op")
        if op == "clear":
            run("update library set fav=0 where user=?", user)
        else:
            gid = field("gid")
            need("select id from games where id=? and state='published'", gid)
            if op == "fav":
                run(
                    "insert into library(user,game,fav) values(?,?,1) on conflict(user,game) do update set fav=1-fav",
                    user,
                    gid,
                )
            elif op == "rate":
                score = field("score")
                if score not in list("12345"):
                    abort(400)
                run(
                    "insert into reviews(user,game,stars,body) values(?,?,?,'') on conflict(user,game) do update set stars=excluded.stars,stamp=CURRENT_TIMESTAMP",
                    user,
                    gid,
                    score,
                )
            else:
                abort(400)
    return {
        "csrf": g.csrf,
        "favorites": [
            x[0] for x in run("select game from library where user=? and fav=1", user)
        ],
        "ratings": dict(run("select game,stars from reviews where user=?", user)),
    }


@app.get("/activity")
def activity():
    user = member()
    awards = []
    if one("select count(*) from library where user=?", user)[0] >= 4:
        awards.append("Обошёл весь ларёк — 4 игры")
    if one("select 1 from reviews where user=?", user):
        awards.append("Диванный эксперт — первая оценка")
    if one("select 1 from posts where author=? and deleted=0", user):
        awards.append("Разбудил модем — первое сообщение")
    if one(
        "select 1 from posts join topics on topics.id=topic where author=? and section=? and deleted=0",
        user,
        "Баги",
    ):
        awards.append("Энтомолог — участник охоты на баги")
    return page(
        "Моя трудовая книжка",
        """<h2>Значки</h2>🏆 Получил прописку — регистрация
{% for x in awards %}<p>🏆 {{x}}{% endfor %}<h2>Последние действия</h2>{% for x in rows %}<p>{{x.stamp}} • {{x.kind}} <a href="{{x.url}}">{{x.title}}</a>{% endfor %}""",
        awards=awards,
        rows=run(
            """select l.stamp,'Открывал' kind,'/game/'||g.id url,g.title from library l join games g on g.id=l.game where user=? and state='published'
 union all select r.stamp,'Оценка '||stars,'/game/'||g.id,g.title from reviews r join games g on g.id=r.game where user=? and state='published'
 union all select p.stamp,'Писал','/topic/'||topic,t.title from posts p join topics t on t.id=topic where author=? and not deleted and not archived order by stamp desc limit 100""",
            user,
            user,
            user,
        ),
    )
