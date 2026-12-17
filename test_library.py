import test_site as t
from core import connect


class Library(t.Site):
    def test_sync(self):
        self.post("/auth", action="register", name=t.s.uid(), pw=t.s.uid())
        self.token()
        db = connect()
        self.addCleanup(db.close)
        gid = db.execute("select id from games limit 1").fetchone()[0]
        self.post("/game/" + gid, stars="4", body="Good")
        self.assertIn(gid, self.post("/library", gid=gid, op="fav").json["favorites"])
        self.assertEqual(
            self.post("/library", gid=gid, op="rate", score="5").json["ratings"][gid], 5
        )
        self.assertIn("Good", self.c.get("/game/" + gid).text)
        self.assertIn("эксперт", self.c.get("/activity").text)
        self.assertFalse(self.post("/library", op="clear").json["favorites"])
