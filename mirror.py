"""Public cache node. No user DB, private key, administrator or login endpoint."""

import json, time, base64, threading, os
from pathlib import Path
from urllib.request import urlopen
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, utils
from flask import Flask, abort
from waitress import serve

root = Path(__file__).resolve().parent
app = Flask(__name__, static_folder=None)
cache = root / "forum-mirror.cache"


def verify(packet, key):
    raw = base64.b64decode(packet["data"], validate=True)
    sig = base64.b64decode(packet["signature"], validate=True)
    if len(sig) != 64:
        raise ValueError("Bad signature")
    public = serialization.load_der_public_key(base64.b64decode(key))
    public.verify(
        utils.encode_dss_signature(
            int.from_bytes(sig[:32], "big"), int.from_bytes(sig[32:], "big")
        ),
        raw,
        ec.ECDSA(hashes.SHA256()),
    )
    info = json.loads(raw)
    if info["protocol"] != 1 or not -60 <= time.time() - info["issued"] < 86400:
        raise ValueError("Expired")
    return info["issued"]


def get(url):
    with urlopen(url, timeout=10) as r:
        if not r.url.startswith("https://"):
            raise ValueError("HTTPS required")
        return json.loads(r.read(33554432))


def sync():
    cfg = json.loads((root / "servers.json").read_text("utf-8-sig"))
    key = cfg["key"]
    last = 0
    while True:
        try:
            remote = get("https://jo13337.github.io/Igri-onlain/servers.json")
            if remote["key"] == key:
                cfg = remote
        except Exception:
            pass
        for address in [cfg["primary"], *cfg["mirrors"]]:
            if not address.startswith("https://"):
                continue
            try:
                packet = get(address + "/network/forum")
                stamp = verify(packet, key)
                if stamp > last:
                    tmp = cache.with_suffix(".tmp")
                    tmp.write_text(json.dumps(packet), "ascii")
                    tmp.replace(cache)
                    last = stamp
                    print("Synced", stamp, flush=True)
                    break
            except Exception as err:
                print(type(err).__name__, flush=True)
        time.sleep(30)


@app.get("/network/forum")
def read():
    try:
        packet = json.loads(cache.read_text("ascii"))
        verify(
            packet, json.loads((root / "servers.json").read_text("utf-8-sig"))["key"]
        )
    except Exception:
        abort(503)
    return (
        packet,
        200,
        {"Access-Control-Allow-Origin": "*", "Cache-Control": "no-store"},
    )


if __name__ == "__main__":
    threading.Thread(target=sync, daemon=True).start()
    serve(app, host="127.0.0.1", port=int(os.getenv("MIRROR_PORT", "8091")))
