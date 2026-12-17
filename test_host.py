import test_site as t
import unittest
from pathlib import Path
import host, tempfile, shutil
from unittest.mock import patch


class Backups(unittest.TestCase):
    def test_restore(self):
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            d = base / "data"
            from core import data

            shutil.copytree(data, d, ignore=shutil.ignore_patterns("*.log*"))
            with patch.object(host, "data", d), patch.object(
                host, "copies", base / "backups"
            ), patch.object(host, "root", base):
                (d / "avatar").write_text("old")
                src = host.backup()
                (d / "avatar").write_text("new")
                host.restore(src)
                self.assertEqual((d / "avatar").read_text(), "old")

    def test_corruption_and_space(self):
        from core import data
        from types import SimpleNamespace

        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            d = base / "data"
            shutil.copytree(data, d, ignore=shutil.ignore_patterns("*.log*"))
            with patch.object(host, "data", d), patch.object(
                host, "copies", base / "backups"
            ), patch.object(host, "root", base):
                with patch.object(
                    host.shutil, "disk_usage", return_value=SimpleNamespace(free=0)
                ):
                    with self.assertRaises(RuntimeError):
                        host.backup()
                (d / "avatar").write_bytes(b"original")
                src = host.backup()
                (src / "avatar").write_bytes(b"broken")
                with self.assertRaises(ValueError):
                    host.restore(src)
                self.assertEqual((d / "avatar").read_bytes(), b"original")
                (src / "avatar").write_bytes(b"original")
                (d / "site.sqlite").write_bytes(b"corrupt database")
                host.restore(src)
                host.verify(d)
                self.assertTrue(list(host.copies.glob("quarantine-*")))

    def test_failed_update(self):
        with tempfile.TemporaryDirectory() as folder:
            stage = Path(folder)
            with patch.object(
                host, "git", side_effect=["", "", "old", "new", "", "changes", "", ""]
            ) as git, patch.object(
                host, "install", side_effect=[RuntimeError("broken"), None]
            ), patch.object(
                host, "backup", return_value=stage
            ), patch.object(
                host, "restore"
            ) as restore, patch.object(
                host, "stop"
            ), patch.object(
                host, "start"
            ) as start, patch(
                "builtins.input", return_value="YES"
            ):
                with self.assertRaisesRegex(RuntimeError, "broken"):
                    host.update()
                git.assert_called_with("switch", "--detach", "old")
                restore.assert_called_with(stage)
                start.assert_called_once()
