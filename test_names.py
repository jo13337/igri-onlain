import test_site as t
from names import reserved
from core import connect


class Names(t.Site):
    def test_variants(self):
        for name in [
            "ADMIN",
            "аdmіn",
            "a_d-m_i_n",
            "АдМиН123",
            "oWnEr",
            "овнер",
            "модератор",
            "m0derator",
            "moderаtоr",
            "Модер_77",
            "root",
            "superADM1N",
            "адмін",
            "ＡＤＭＩＮ",
            "адмииин",
            "x_admin_x",
        ]:
            with self.subTest(name=name):
                self.assertTrue(reserved(name))
        for name in ["Александр", "Модель", "Бобёр", "Игрок77", "Modest", "Девушка"]:
            self.assertFalse(reserved(name), name)

    def test_signup(self):
        db = connect()
        self.addCleanup(db.close)
        db.execute(
            "insert or replace into settings values('reserved_names','TestName')"
        )
        db.commit()
        try:
            for name in ["Админ", "теst_Name", "OWNER", "модератор"]:
                self.assertEqual(
                    self.post(
                        "/auth", action="register", name=name, pw=t.s.uid()
                    ).status_code,
                    400,
                    name,
                )
            self.assertEqual(
                self.post(
                    "/auth", action="register", name="Игрок77", pw=t.s.uid()
                ).status_code,
                302,
            )
        finally:
            db.execute("delete from settings where k='reserved_names'")
            db.commit()
