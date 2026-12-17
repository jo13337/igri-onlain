"""Sign a public, read-only forum snapshot. Never share local accounts or credentials."""

import base64, json, time, functools, threading
from cryptography.hazmat.primitives.asymmetric import ec, utils
from cryptography.hazmat.primitives import serialization, hashes
from core import app, data, run, setting, abort


def b64(b):
    return base64.b64encode(b).decode("ascii")


@functools.lru_cache
def signer():
    path = data / "forum-signing.pem"
    if not path.exists():
        key = ec.generate_private_key(ec.SECP256R1())
        with path.open("xb") as f:
            f.write(
                key.private_bytes(
                    serialization.Encoding.PEM,
                    serialization.PrivateFormat.PKCS8,
                    serialization.NoEncryption(),
                )
            )
    return serialization.load_pem_private_key(path.read_bytes(), password=None)


def public_key():
    return b64(
        signer()
        .public_key()
        .public_bytes(
            serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo
        )
    )


def signed(info):
    payload = json.dumps(info, ensure_ascii=False, separators=(",", ":")).encode()
    sig = signer().sign(payload, ec.ECDSA(hashes.SHA256()))
    return dict(
        data=b64(payload),
        signature=b64(
            b"".join(x.to_bytes(32, "big") for x in utils.decode_dss_signature(sig))
        ),
    )


lock = threading.Lock()
cached = None


@app.get("/network/forum")
def snapshot():
    global cached
    if setting("forumoff") or setting("maintenance"):
        abort(503)
    with lock:
        now = int(time.time())
        if not cached or cached[0] + 5 <= now:
            topics = [
                dict(t)
                for t in run(
                    """select id,section,title,status,stamp,pin,locked from topics where archived=0 order by pin desc,stamp desc,id desc limit 100"""
                )
            ]
            for t in topics:
                t["posts"] = [
                    dict(p)
                    for p in run(
                        """select p.id,p.body,p.stamp,case when u.private then 'Участник' else u.name end as name from posts p join users u on p.author=u.id where p.topic=? and p.deleted=0 order by p.id desc limit 10""",
                        t["id"],
                    )
                ][::-1]
            cached = (now, signed(dict(protocol=1, issued=now, topics=topics)))
        return cached[1], 200, {"Access-Control-Allow-Origin": "*"}
