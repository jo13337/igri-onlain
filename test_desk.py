import test_site as t
from core import connect


class Desk(t.Site):
    def test_desk(self):
        self.assertEqual(self.c.get("/admin/site").status_code, 403)
        name = t.s.uid()
        self.post("/auth", action="register", name=name, pw=t.s.uid())
        self.token()
        db = connect()
        self.addCleanup(db.close)
        db.execute("update users set role='Owner' where name=?", (name,))
        db.commit()
        self.assertEqual(self.c.get("/admin/site").status_code, 200)
        self.assertEqual(
            self.post(
                "/admin/site", op="layout", links="x|javascript:alert(1)"
            ).status_code,
            400,
        )
        self.assertEqual(
            self.post("/admin/site", op="layout", links="Поиск|/club").status_code, 302
        )
        self.assertEqual(
            self.post("/admin/site", op="news", body="Hello").status_code, 302
        )
        self.assertEqual(self.c.get("/stats").json["bulletins"][0]["body"], "Hello")
        self.assertEqual(self.c.get("/stats").json["links"][0][1], "/club")
        try:
            self.assertEqual(
                self.post(
                    "/admin/site",
                    op="layout",
                    links="Удача|@random",
                    replace_menu="1",
                    hidden_board="Мемы",
                ).status_code,
                302,
            )
            self.assertTrue(self.c.get("/stats").json["replace_menu"])
            self.assertEqual(
                self.post(
                    "/forum", section="Мемы", title="Hidden", body="test"
                ).status_code,
                403,
            )
        finally:
            self.post("/admin/site", op="layout", links="")
        guest = t.s.app.test_client()
        import re

        key = re.search('name=csrf value="(.*?)"', guest.get("/auth").text)[1]
        cred = dict(name=t.s.uid(), pw=t.s.uid())
        guest.post("/auth", data=dict(action="register", csrf=key, **cred))
        self.assertEqual(
            self.post(
                "/admin/site", op="ban", hours="1", name=cred["name"]
            ).status_code,
            302,
        )
        self.assertEqual(self.post("/auth", action="in", **cred).status_code, 403)
