"""Forward-only migrations after initial tables and original games are present."""

from core import connect, root, hashlib


def originals(db):
    db.execute(
        "create table if not exists originals(game text primary key,file text unique)"
    )
    for file in (root / "games").glob("*.html"):
        digest = hashlib.sha256(file.read_bytes()).hexdigest()
        row = db.execute(
            "select game,id from releases where digest=? and filename=? and name='Classic Edition' order by rowid limit 1",
            (digest, file.name),
        ).fetchone()
        if row:
            db.execute(
                "insert or ignore into originals values(?,?)", (row[0], file.name)
            )
            # 61f7b06 is the first publication of all four files in this repository.
            db.execute(
                "update releases set released='2026-12-12' where id=? and released='2026-12-17'",
                (row[1],),
            )


def indexes(db):
    for table, columns in [
        ("posts", "topic,deleted"),
        ("releases", "game,state"),
        ("library", "game,fav"),
        ("violations", "user,stamp"),
        ("sessions", "expires"),
        ("notices", "user"),
    ]:
        db.execute(f"create index if not exists lookup_{table} on {table}({columns})")


def migrate():
    db = connect()
    try:
        db.execute("begin immediate")
        db.execute(
            "create table if not exists migrations(version integer primary key,applied text default current_timestamp)"
        )
        for version, step in enumerate([originals, indexes], 1):
            if not db.execute(
                "select 1 from migrations where version=?", (version,)
            ).fetchone():
                step(db)
                db.execute("insert into migrations(version) values(?)", (version,))
        db.commit()
    finally:
        db.close()
