from core import *


@app.get("/club")
def club():
    q = request.args.get("q", "").strip().casefold()[:100]
    g.db.create_function("fold", 1, str.casefold)
    return page(
        "Клуб любителей диалапа",
        """
<form><input type=search name=q value="{{q}}" placeholder="Что потеряли?"><button>Найти по сайту</button></form>
<a href="/forum?section=Гостевая+книга">Гостевая книга</a> • <a href="/forum?section=Новые+игры">Предложить игру</a> • <a href="/forum?section=Баги">Сломалось!</a>
{% if q %}<h2>Игры и сборки</h2>
{% for x in games %}<p><a href="/game/{{x.game}}?v={{x.id}}">{{x.title}} — {{x.name}}</a>{% else %}Модем ничего не нашёл.{% endfor %}
<h2>Обсуждения</h2>{% for x in topics %}<p><a href="/topic/{{x.id}}">{{x.title}}</a>{% endfor %}{% endif %}
<h2>Зал славы</h2>{% for x in hall %}<p>{{loop.index}}. <a href="/user/{{x.id}}">{{x.name}}</a> — {{x.n}} сообщений{% else %}Место вакантно. Клавиатуру в руки!{% endfor %}
<h2>Любимые игры народа</h2>{% for x in poll %}<p><a href="/game/{{x.id}}">{{x.title}}</a> ★{{x.score}} ({{x.n}} голосов){% else %}Голосуй на странице игры.{% endfor %}
<h2>Лаборатория • наденьте каску</h2>{% for x in lab %}<p><a href="/game/{{x.game}}?v={{x.id}}">{{x.title}} — {{x.name}}</a>{% else %}Сегодня без взрывов.{% endfor %}
<h2>Кладбище игр</h2>{% for x in dead %}<p>† {{x.title}}{% else %}Все живы!{% endfor %}
<h2>Музей дизайна</h2><a href="/?design=classic">Оформление 2008 года</a> | <a href="/">Звёзды и окошки</a>
<details><summary>Летопись сайта</summary><pre>{{changes}}</pre></details>""",
        q=q,
        games=run(
            """select r.*,title from games g join releases r on g.id=r.game where g.state='published' and r.state='published' and instr(fold(title||' '||g.description||' '||cat||' '||name||' '||changes),?) limit 100""",
            q,
        ),
        topics=run(
            """select distinct t.id,title from topics t join posts p on t.id=topic where not archived and not deleted and instr(fold(title||' '||body),?) limit 50""",
            q,
        ),
        hall=run(
            "select u.id,name,count(*) n from users u join posts on author=u.id where not private and not deleted group by u.id order by n desc limit 10"
        ),
        poll=run(
            "select id,title,round(avg(stars),2) score,count(*) n from reviews join games on game=id where state='published' group by game order by score desc,n desc limit 10"
        ),
        lab=run(
            """select r.*,title from games g join releases r on g.id=r.game where g.state='published' and r.state='published' and (instr(labels,',BROKEN,') or instr(labels,',EXPERIMENTAL,'))"""
        ),
        dead=run("select title from games where state='archive'"),
        changes=(
            (root / "CHANGELOG.md").read_text("utf8")
            if (root / "CHANGELOG.md").exists()
            else ""
        ),
    )


@app.get("/dial-up")
def modem():
    return page(
        "Модем поймал НЛО",
        """<pre>   .-------.
  /  o   o  &#92;
==|  56 К   |==
   '-------'
   /   |   &#92;</pre><p>Вы пять раз нажали на логотип. Больше так не делайте. Модем думает, что ему звонят.</p>
<a href="/?design=classic">Перезвонить в 2008 год</a>""",
    )
