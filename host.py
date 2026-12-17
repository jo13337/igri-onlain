"""Windows control commands. No web endpoints."""

import os, sys, shutil, sqlite3, subprocess, time, datetime, urllib.request, json, msvcrt
from pathlib import Path
from contextlib import contextmanager

root = Path(__file__).resolve().parent
os.chdir(root)
data = Path(os.getenv("SITE_DATA", root / "data")).resolve()
copies = data.parent / "backups"
stopfile = root / ".stop"
python = sys.executable


def config(key, default):
    opts = (
        dict(
            line.split("=", 1)
            for line in (root / ".env").read_text("utf-8-sig").splitlines()
            if "=" in line
        )
        if (root / ".env").exists()
        else {}
    )
    return os.getenv(key, opts.get(key, default))


@contextmanager
def lock(name):
    with open(root / ("." + name + ".lock"), "a+b") as f:
        f.seek(0)
        msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
        yield


def active(name):
    try:
        with lock(name):
            return False
    except OSError:
        return True


def ping():
    host = config("HOST", "127.0.0.1")
    if host == "0.0.0.0":
        host = "127.0.0.1"
    try:
        with urllib.request.urlopen(
            "http://" + host + ":" + config("PORT", "8080") + "/health", timeout=2
        ) as r:
            return json.load(r)["ok"] == 1
    except Exception:
        return False


def digests(folder):
    import hashlib

    result = {}
    for path in folder.rglob("*"):
        if path.is_symlink() or path.is_junction():
            raise ValueError("Unexpected link in backup")
        if path.is_file() and path not in (folder / "manifest.json", folder / "commit"):
            with path.open("rb") as stream:
                result[path.relative_to(folder).as_posix()] = hashlib.file_digest(
                    stream, "sha256"
                ).hexdigest()
    return result


def verify(folder):
    manifest = folder / "manifest.json"
    if manifest.exists() and digests(folder) != json.loads(manifest.read_text("utf8")):
        raise ValueError("Damaged backup files")
    db = sqlite3.connect((folder / "site.sqlite").as_uri() + "?mode=ro", uri=True)
    try:
        if db.execute("pragma integrity_check").fetchone()[0] != "ok":
            raise ValueError("Invalid database")
        import hashlib

        for vid, digest in db.execute(
            "select id,digest from releases where digest!=''"
        ):
            with (folder / vid / "source").open("rb") as src:
                if hashlib.file_digest(src, "sha256").hexdigest() != digest:
                    raise ValueError("Corrupt release")
    finally:
        db.close()


def backup(kind="manual"):
    with lock("backup"):
        if not (data / "site.sqlite").is_file():
            raise RuntimeError("Run setup first")
        now = datetime.datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        target = copies / (kind + "-" + now)
        stage = copies / (".partial-" + now)
        required = sum(p.stat().st_size for p in data.rglob("*") if p.is_file())
        if (
            shutil.disk_usage(data).free - required
            < int(config("RESERVE_MIB", "512")) * 1048576
        ):
            raise RuntimeError("Insufficient disk space for backup")
        stage.mkdir(parents=True)
        src = sqlite3.connect(data / "site.sqlite", timeout=20)
        dest = sqlite3.connect(stage / "site.sqlite")
        try:
            src.backup(dest)
        finally:
            src.close()
            dest.close()
        shutil.copytree(
            data,
            stage,
            dirs_exist_ok=True,
            ignore=shutil.ignore_patterns("site.sqlite*", "*.log*"),
        )
        if (root / ".env").exists():
            shutil.copy2(root / ".env", stage / ".env")
        (stage / "manifest.json").write_text(json.dumps(digests(stage)), "utf8")
        verify(stage)
        stage.rename(target)
        if kind == "daily":
            for old in sorted(copies.glob("daily-*"))[
                : -max(2, int(config("KEEP", "14")))
            ]:
                if (
                    old.resolve().parent == copies.resolve()
                    and not old.is_symlink()
                    and not old.is_junction()
                ):
                    shutil.rmtree(old)
        print(target, flush=True)
        return target


def restore(source):
    if active("worker") or active("supervisor"):
        raise RuntimeError("Stop first")
    if source.resolve().parent != copies.resolve() or source.name.startswith("."):
        raise ValueError("Invalid backup path")
    verify(source)
    try:
        backup("before-restore")
    except (sqlite3.DatabaseError, ValueError, FileNotFoundError):
        # Offline only. Preserve even a corrupt database and journal byte for byte.
        shutil.copytree(data, copies / ("quarantine-" + str(time.time_ns())))
    size = sum(p.stat().st_size for p in source.rglob("*") if p.is_file())
    if (
        shutil.disk_usage(data).free - size
        < int(config("RESERVE_MIB", "512")) * 1048576
    ):
        raise RuntimeError("Insufficient disk space for restore")
    stage = data.with_name("restore-" + str(time.time_ns()))
    shutil.copytree(source, stage)
    verify(stage)
    (stage / "manifest.json").unlink(missing_ok=True)
    (stage / "commit").unlink(missing_ok=True)
    old = copies / ("previous-" + str(time.time_ns()))
    data.rename(old)
    try:
        stage.rename(data)
    except Exception:
        old.rename(data)
        raise
    if (data / ".env").exists():
        (data / ".env").replace(root / ".env")


def supervise():
    with lock("supervisor"):
        while not stopfile.exists():
            worker = subprocess.Popen([python, "server.py"])
            while worker.poll() is None:
                if (
                    not stopfile.exists()
                    and ping()
                    and not list(copies.glob("daily-" + time.strftime("%Y%m%d") + "*"))
                ):
                    try:
                        backup("daily")
                    except Exception:
                        import traceback

                        traceback.print_exc()
                time.sleep(3)
            if not stopfile.exists():
                time.sleep(3)


def start():
    if not active("supervisor"):
        if active("worker") or ping():
            raise RuntimeError("Port already in use")
        stopfile.unlink(missing_ok=True)
        log = root / "host.log"
        if log.exists() and log.stat().st_size > 1000000:
            log.replace(root / "previous.log")
        with log.open("ab") as out:
            subprocess.Popen(
                [python, "host.py", "supervise"],
                creationflags=subprocess.CREATE_NO_WINDOW,
                stdin=subprocess.DEVNULL,
                stdout=out,
                stderr=out,
            )
    for _ in range(20):
        if ping() and active("worker"):
            print("OK")
            return
        time.sleep(0.5)
    stop()
    raise RuntimeError("Startup failed. Check host.log")


def stop():
    stopfile.touch()
    for _ in range(70):
        if not active("worker") and not active("supervisor"):
            print("Stopped")
            return
        time.sleep(0.5)
    raise RuntimeError("Still running")


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def install():
    subprocess.check_call([python, "-m", "pip", "install", "-r", "requirements.txt"])
    subprocess.check_call([python, "-c", "import server"])


def update():
    if git("status", "--porcelain"):
        raise RuntimeError("Commit local changes first")
    git("fetch", "origin")
    old = git("rev-parse", "HEAD")
    new = git("rev-parse", "@{u}")
    if old == new:
        print("Already current")
        return
    git("merge-base", "--is-ancestor", old, new)
    print(git("log", "--oneline", old + ".." + new))
    if input("Install " + new + "? Type YES: ") != "YES":
        return
    stop()
    try:
        source = backup("before-update")
    except Exception:
        start()
        raise
    (source / "commit").write_text(old)
    try:
        git("merge", "--ff-only", new)
        install()
        start()
    except Exception:
        stop()
        git("switch", "--detach", old)
        restore(source)
        install()
        start()
        raise


def interactive():
    options = sorted(
        p
        for p in copies.glob("*")
        if p.is_dir() and not p.name.startswith((".", "quarantine-"))
    )
    for i, p in enumerate(options):
        print(i, p.name)
    source = options[int(input("Backup number: "))]
    if input("Restore " + source.name + "? Type YES: ") == "YES":
        stop()
        restore(source)
        start()


if __name__ == "__main__":
    command = sys.argv[1]
    if command == "status":
        print("Online" if ping() else "Offline")
    elif command == "restart":
        stop()
        start()
    else:
        dict(
            start=start,
            stop=stop,
            supervise=supervise,
            restore=interactive,
            backup=backup,
            update=update,
        )[command]()
