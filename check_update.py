"""Offline integration check with two disposable Git repositories and real Waitress."""

import os, sys, socket, tempfile, subprocess, urllib.request, sqlite3, time
from pathlib import Path


def check():
    root = Path(__file__).resolve().parent
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "source"
        instance = Path(temp) / "instance"
        env = dict(
            os.environ,
            HOST="127.0.0.1",
            PIP_NO_INDEX="1",
            PIP_DISABLE_PIP_VERSION_CHECK="1",
            HTTPS="0",
            GIT_AUTHOR_NAME="test",
            GIT_AUTHOR_EMAIL="test@example.invalid",
            GIT_COMMITTER_NAME="test",
            GIT_COMMITTER_EMAIL="test@example.invalid",
        )
        for k in ["SITE_DATA", "GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]:
            env.pop(k, None)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            env["PORT"] = str(sock.getsockname()[1])

        def run(cwd, *cmd, fail=False):
            result = subprocess.run(
                cmd,
                cwd=cwd,
                input="YES\n",
                env=env,
                text=True,
                capture_output=True,
                errors="replace",
                timeout=120,
            )
            if (result.returncode != 0) != fail:
                raise RuntimeError(result.stdout[-900:] + result.stderr[-900:])
            return result

        def control(op, fail=False):
            return run(instance, sys.executable, "host.py", op, fail=fail)

        def online():
            with urllib.request.urlopen(
                "http://127.0.0.1:" + env["PORT"] + "/health", timeout=5
            ) as r:
                assert r.status == 200

        def publish(name):
            run(source, "git", "add", "requirements.txt", "CHANGELOG.md")
            run(source, "git", "commit", "-m", name)
            return run(source, "git", "rev-parse", "HEAD").stdout.strip()

        run(
            root,
            "git",
            "clone",
            "--no-local",
            "--single-branch",
            str(root),
            str(source),
        )
        run(root, "git", "clone", "--no-local", str(source), str(instance))
        try:
            control("start")
            online()
            control("start")
            import http.client

            conn = http.client.HTTPConnection("127.0.0.1", int(env["PORT"]), timeout=8)
            try:
                conn.request("GET", "/health")
                conn.getresponse().read()
                assert conn.sock is not None
                control("restart")
                online()
            finally:
                conn.close()
            (instance / "data" / "sentinel").write_text("retain")
            with (source / "CHANGELOG.md").open("a") as f:
                f.write("integration")
            good = publish("test fast forward")
            control("update")
            online()
            assert run(instance, "git", "rev-parse", "HEAD").stdout.strip() == good
            print("fast forward passed", flush=True)
            with (source / "requirements.txt").open("a") as f:
                f.write("\nnonexistent-integration-dependency==0.0.0\n")
            publish("offline dependency failure")
            error = control("update", fail=True)
            assert "nonexistent-integration-dependency" in error.stderr, error.stderr[
                -400:
            ]
            online()
            assert run(instance, "git", "rev-parse", "HEAD").stdout.strip() == good
            assert (instance / "data" / "sentinel").read_text() == "retain"
            db = sqlite3.connect(instance / "data" / "site.sqlite")
            try:
                assert db.execute("select count(*) from releases").fetchone()[0] >= 4
            finally:
                db.close()
            print("failed upgrade rolled back and health passed")
        finally:
            control("stop")
            time.sleep(1)


if __name__ == "__main__":
    check()
