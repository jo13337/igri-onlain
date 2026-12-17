"""Smoke test only the public pages, without sending login details."""

import sys, threading
from flask import Flask, send_from_directory
from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server

app = Flask(__name__, static_folder=None)


@app.get("/<filename>")
def asset(filename):
    if filename not in ("servers.html", "servers.js", "servers.json", "style.css"):
        return "", 404
    return send_from_directory(app.root_path, filename)


if __name__ == "__main__":
    srv = make_server("127.0.0.1", 0, app)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", headless=True)
        page = b.new_page(viewport=dict(width=380, height=800))
        page.on("pageerror", lambda e: print("ERROR", str(e)[:200]))
        page.on("requestfailed", lambda r: print("failed", r.url[:80], r.failure))
        page.on(
            "response",
            lambda r: print(r.status, r.url[:85]) if "network/forum" in r.url else None,
        )
        url = (
            sys.argv[1]
            if len(sys.argv) > 1
            else f"http://127.0.0.1:{srv.server_port}/servers.html"
        )
        page.goto(url)
        page.wait_for_function(
            "!document.querySelector('#refresh').disabled", timeout=22000
        )
        print(page.inner_text("#notice"))
        assert page.locator("#links a").count() == 4
        page.locator("#links a").first.click()
        page.locator("select[name=section]").first.wait_for(timeout=20000)
        print(page.title(), page.url,page.inner_text("body")[:330])
        assert page.locator("select[name=section]").count() > 0
        b.close()
    srv.shutdown()
