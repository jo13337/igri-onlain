import test_site as t
from core import connect


class Forum(t.Site):
    def test_forum(self):
        name = t.s.uid()
        self.post("/auth", action="register", name=name, pw=t.s.uid())
        self.token()
        self.assertEqual(self.c.get("/forum").status_code, 200)
        self.assertIn("Шахматы", self.c.get("/club?q=шахматы").text)
        db = connect()
        self.addCleanup(db.close)
        v = db.execute("select * from releases limit 1").fetchone()
        r = self.post(
            "/forum",
            section="Баги",
            game=v["game"],
            v=v["id"],
            body="<script>bad()</script>",
            steps="click",
            title="bug",
        )
        self.assertEqual(r.status_code, 302)
        self.assertIn("&lt;script&gt;", self.c.get(r.location).text)
        self.assertEqual(self.post(r.location, action="manage").status_code, 403)
        self.assertEqual(
            self.post(r.location, action="reply", body="hello").status_code, 302
        )
        db.execute("update users set role='Moderator' where name=?", (name,))
        db.commit()
        self.assertEqual(
            self.post(
                r.location,
                action="manage",
                title="bug",
                section="Баги",
                status="FIXED",
                fix=v["id"],
                locked="1",
            ).status_code,
            302,
        )
        self.assertIn("FIXED", self.c.get(r.location).text)
        db.execute(
            "insert or replace into settings values('sections','Игры/Аркады/Космос')"
        )
        db.commit()
        self.assertEqual(
            self.post(
                "/forum", section="Игры/Аркады/Космос", title="Deep post", body="test"
            ).status_code,
            302,
        )
        self.assertIn("Deep post", self.c.get("/forum?section=Игры").text)
        self.assertNotIn("Deep post", self.c.get("/forum?section=Баги").text)
        tid = int(r.location.split("/")[-1])
        user = db.execute("select id from users where name=?", (name,)).fetchone()[0]
        db.executemany(
            "insert into posts(topic,author,body) values(?,?,?)",
            [(tid, user, "row-" + str(i)) for i in range(22)],
        )
        db.commit()
        self.assertIn("row-21", self.c.get(r.location + "?page=2").text)
        pid = str(
            db.execute("select max(id) from posts where topic=?", (tid,)).fetchone()[0]
        )
        self.assertEqual(
            self.post(r.location, action="bulk", op="hide", ids=pid).status_code, 302
        )
        self.assertEqual(
            db.execute("select deleted from posts where id=?", (pid,)).fetchone()[0], 1
        )
        for word in ["f.u uCk", "х у\u200bй", "п1здa"]:
            self.assertEqual(
                self.post(r.location, action="reply", body=word).status_code, 400
            )
        self.assertEqual(
            self.post(r.location, action="reply", body="hello").status_code, 403
        )
