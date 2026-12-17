import test_site as t
import network, mirror
from cryptography.exceptions import InvalidSignature


class Network(t.Site):
    def test_mirror(self):
        network.cached = None
        packet = self.c.get("/network/forum").json
        key = network.public_key()
        self.assertGreater(mirror.verify(packet, key), 0)
        self.assertEqual(set(packet), {"data", "signature"})
        with self.assertRaises(InvalidSignature):
            mirror.verify(dict(packet, data="e30="), key)
        import tempfile, pathlib, json
        from unittest.mock import patch

        with tempfile.TemporaryDirectory() as d:
            folder = pathlib.Path(d)
            (folder / "servers.json").write_text(json.dumps(dict(key=key)))
            with patch.object(mirror, "root", folder), patch.object(
                mirror, "cache", folder / "mirror"
            ):
                mirror.cache.write_text(json.dumps(packet))
                self.assertEqual(
                    mirror.app.test_client().get("/network/forum").json, packet
                )
                self.assertEqual(mirror.app.test_client().get("/auth").status_code, 404)
