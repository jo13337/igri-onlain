from test_site import Site, s


class Catalog(Site):
    def test_concurrent_launches(self):
        from concurrent.futures import ThreadPoolExecutor
        from core import connect

        db = connect()
        self.addCleanup(db.close)
        vid, count = db.execute(
            "select id,plays from releases where entry!='' limit 1"
        ).fetchone()

        def hit(_):
            return s.app.test_client().get("/play/" + vid).status_code

        with ThreadPoolExecutor(max_workers=5) as pool:
            self.assertEqual(list(pool.map(hit, range(15))), [302] * 15)
        self.assertEqual(
            db.execute("select plays from releases where id=?", (vid,)).fetchone()[0],
            count + 15,
        )

    def test_migrations(self):
        from migrations import migrate, connect

        migrate()
        migrate()
        db = connect()
        self.addCleanup(db.close)
        self.assertEqual(db.execute("select count(*) from migrations").fetchone()[0], 2)
        self.assertEqual(
            db.execute(
                "select count(*) from originals o join releases r on o.game=r.game where released='2026-12-12'"
            ).fetchone()[0],
            4,
        )

    def test_catalog(self):
        import json, hashlib

        rows = json.loads(self.c.get("/games-list.js").text[10:-1])
        self.assertGreaterEqual(len(rows), 4)
        for row in rows[:4]:
            self.assertEqual(self.c.get(row["details"]).status_code, 200)
            self.assertEqual(
                self.c.get(row["thumb"], buffered=True).mimetype, "image/jpeg"
            )
            self.assertIn('sandbox="allow-scripts', self.c.get(row["file"]).text)
            res = self.c.get(
                row["file"].replace("player", "play"),
                follow_redirects=True,
                buffered=True,
            )
            self.assertIn("sandbox", res.headers["Content-Security-Policy"])
            self.assertEqual(
                res.data,
                self.c.get(
                    row["file"].replace("player", "download"), buffered=True
                ).data,
            )
