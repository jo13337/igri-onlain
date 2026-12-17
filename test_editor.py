import test_site as t, io, zipfile
from core import connect


class Editor(t.Site):
    def test_versions(self):
        name = t.s.uid()
        self.post("/auth", action="register", name=name, pw=t.s.uid())
        self.token()
        self.assertEqual(self.c.get("/admin").status_code, 403)
        db = connect()
        self.addCleanup(db.close)
        db.execute("update users set role='Owner' where name=?", (name,))
        db.commit()
        self.assertEqual(self.c.get("/admin").status_code, 200)
        self.assertEqual(
            self.post(
                "/admin", action="game", title="Demo", cat="arcade", state="published"
            ).status_code,
            302,
        )
        gid = db.execute("select id from games where title='Demo'").fetchone()[0]
        self.assertEqual(self.c.get("/admin?game=" + gid).status_code, 200)
        self.assertEqual(
            self.post(
                "/admin", action="label", name="RETRO", color="#abc123"
            ).status_code,
            302,
        )
        args = dict(
            action="release",
            gid=gid,
            state="published",
            released="2026-12-01",
            labels=["LATEST", "STABLE", "RETRO"],
        )
        import os
        from unittest.mock import patch

        with patch.dict(os.environ, DATA_MIB="0"):
            self.assertEqual(
                self.post(
                    "/admin",
                    **args,
                    name="too large",
                    file=(io.BytesIO(b"x"), "index.html")
                ).status_code,
                413,
            )
        for title in ["Build 1", "v2"]:
            self.assertEqual(
                self.post(
                    "/admin",
                    **args,
                    name=title,
                    file=(io.BytesIO(title.encode()), "index.html")
                ).status_code,
                302,
            )
        old, new = db.execute(
            "select * from releases where game=? order by rowid", (gid,)
        ).fetchall()
        compare = self.c.get("/game/" + gid + "?v=" + old["id"] + "&other=" + new["id"])
        self.assertIn("Списки изменений совпадают", compare.text)
        self.assertNotIn("LATEST", old["labels"])
        self.assertIn("LATEST", new["labels"])
        self.assertEqual(
            self.post("/admin", **args, name="Build 1", vid=old["id"]).status_code, 302
        )
        for v in [old, new]:
            self.assertEqual(
                self.c.get("/download/" + v["id"], buffered=True).data,
                v["name"].encode(),
            )
        z = io.BytesIO()
        with zipfile.ZipFile(z, "w") as f:
            f.writestr("../bad", "x")
        z.seek(0)
        self.assertEqual(
            self.post("/admin", **args, name="bad", file=(z, "game.zip")).status_code,
            400,
        )
        z = io.BytesIO()
        with zipfile.ZipFile(z, "w") as f:
            f.writestr("web/index.html", "demo")
            f.writestr("web/a.txt", "asset")
        z.seek(0)
        args.update(state="draft", labels=["BETA"])
        self.assertEqual(
            self.post(
                "/admin",
                **args,
                name="ZIP",
                entry="web/index.html",
                file=(z, "demo.zip")
            ).status_code,
            302,
        )
        vid = db.execute("select id from releases where name='ZIP'").fetchone()[0]
        self.assertEqual(
            self.c.get("/play/" + vid, follow_redirects=True, buffered=True).data,
            b"demo",
        )
        guest = t.s.app.test_client()
        self.assertEqual(guest.get("/build/" + vid + "/web/a.txt").status_code, 404)
        args.update(state="published")
        self.assertEqual(
            self.post("/admin", **args, name="ZIP", vid=vid).status_code, 302
        )
        self.assertEqual(
            guest.get("/build/" + vid + "/web/a.txt", buffered=True).data, b"asset"
        )
        self.assertEqual(
            self.post(
                "/admin", action="relabel", old="RETRO", name="ARCADE"
            ).status_code,
            302,
        )
        self.assertIn("ARCADE", guest.get("/game/" + gid).text)
        args.update(labels=["BROKEN", "LATEST", "STABLE"])
        self.assertEqual(
            self.post("/admin", **args, name="ZIP", vid=vid).status_code, 400
        )
        args.update(labels=["BROKEN"])
        self.assertEqual(
            self.post("/admin", **args, name="ZIP", vid=vid).status_code, 302
        )
        for route in ["/player/", "/download/", "/play/"]:
            self.assertIn("BROKEN", guest.get(route + vid).text)
        db.execute("update users set role='Developer' where name=?", (name,))
        db.commit()
        self.assertEqual(
            self.post("/admin", **args, name="ZIP", vid=vid).status_code, 403
        )
        db.execute("update games set developer=? where id=?", (name, gid))
        db.commit()
        self.assertEqual(
            self.post("/admin", **args, name="ZIP", vid=vid).status_code, 302
        )
