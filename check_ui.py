from test_site import s
from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server
from threading import Thread
import logging

logging.getLogger("werkzeug").setLevel(logging.ERROR)
http = make_server("127.0.0.1", 0, s.app, threaded=True)
Thread(target=http.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True)
    page = b.new_page()
    page.on("pageerror", lambda err: print("JS ERROR", str(err)[:150]))
    page.on("requestfailed", lambda req: print("failed", req.url[:75], req.failure))
    base = "http://127.0.0.1:" + str(http.server_port)
    for w in [380, 1280]:
        page.set_viewport_size(dict(width=w, height=800))
        page.goto(base)
        print(
            w,
            page.locator("#games .game").count(),
            page.evaluate("document.documentElement.scrollWidth"),
        )
        assert page.locator("#games .game").count() == 4
        page.locator('#games a[href^="/game"]').first.click(timeout=3000, force=True)
        print(page.url, page.evaluate("document.documentElement.scrollWidth"))
    for url in ["/auth", "/forum", "/404"]:
        page.goto(base + url)
        print(url, page.title())
    page.goto(base)
    import os

    for row in ([] if os.getenv("FORMS_ONLY") else page.evaluate("GAMES")):
        page.goto(base + row["file"], wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(700)
        canvas = page.frame_locator("iframe").locator("canvas")
        canvas.first.wait_for(state="attached", timeout=15000)
        print(row["title"], page.title(), canvas.count())
        if row["id"] == "jojo-chess.html":
            child = page.frames[-1]
            assert (
                child.evaluate("()=>{try{return !!parent.document}catch{return false}}")
                is False
            )
            child.evaluate("localStorage.setItem('test-save','42')")
            page.wait_for_function(
                "Object.keys(localStorage).some(k=>k.startsWith('io_save_')&&localStorage[k].includes('test-save'))"
            )
            page.reload()
            canvas.first.wait_for(state="attached")
            assert page.frames[-1].evaluate("localStorage.getItem('test-save')") == "42"
            print("isolated save OK")
    page.set_default_timeout(7000)
    page.on("dialog", lambda d: (print(d.message[:250]), d.accept()))
    page.goto(base + "/auth")
    page.fill("[name=name]", "Tester")
    page.fill("[name=pw]", s.uid())
    page.click("button[value=register]")
    page.wait_for_selector("button[value=out]")
    page.goto(base + "/forum")
    page.fill("[name=title]", "Chrome topic")
    page.fill("#draft", "Test message")
    page.click("button:has-text('Создать')")
    page.wait_for_url("**/topic/*")
    page.fill("#draft", "f.u.c.k")
    with page.expect_response(lambda r: r.status == 400):
        page.click("button[value=reply]")
    page.reload()
    assert page.input_value("#draft") == "f.u.c.k"
    page.fill("#draft", "Clean reply")
    page.click("button[value=reply]")
    page.get_by_text("Clean reply", exact=True).first.wait_for()
    assert page.input_value("#draft") == ""
    print("registration, rejection, draft and reply OK")
    from core import connect

    db = connect()
    db.execute("update users set role='Owner' where name='Tester'")
    db.commit()
    db.close()
    page.goto(base + "/admin")
    page.fill("input[name=title]", "Browser demo")
    page.fill("[name=cat]", "Tests")
    page.select_option("select[name=state]", "published")
    page.click("button[value=game]")
    page.wait_for_selector("#upload")
    page.fill("#upload [name=name]", "Prototype")
    page.set_input_files(
        "#upload [name=file]",
        dict(
            name="play.html",
            mimeType="text/html",
            buffer=b"<title>Test</title><p>Playable</p>",
        ),
    )
    page.select_option("#upload [name=state]", "published")
    page.click("#upload button")
    page.wait_for_selector("a[href^='/player/']")
    import zipfile, io

    blob = io.BytesIO()
    with zipfile.ZipFile(blob, "w") as bundle:
        bundle.writestr(
            "web/start.html", '<body><script src="play.js"></script></body>'
        )
        bundle.writestr(
            "web/play.js",
            "const n=Number(localStorage.getItem('n'))+1;localStorage.setItem('n',n);document.body.textContent='step '+n",
        )
    page.fill("#upload [name=name]", "ZIP test")
    page.fill("#upload [name=entry]", "web/start.html")
    page.set_input_files(
        "#upload [name=file]",
        dict(name="test.zip", mimeType="application/zip", buffer=blob.getvalue()),
    )
    page.select_option("#upload [name=state]", "published")
    page.click("#upload button")
    row = page.locator("article").filter(has_text="ZIP test")
    href = row.locator("a[href^='/player/']").get_attribute("href")
    page.goto(base + href)
    page.frame_locator("iframe").get_by_text("step 1").wait_for()
    page.wait_for_function(
        "Object.keys(localStorage).some(k=>k.startsWith('io_save_')&&JSON.parse(localStorage[k]).some(pair=>pair[0]=='n'))"
    )
    page.reload()
    page.frame_locator("iframe").get_by_text("step 2").wait_for()
    print("ZIP save and relative assets OK")
    for route in [
        "/admin/site",
        "/admin",
        "/club",
        "/forum",
        "/auth",
        "/activity",
        "/?design=classic",
    ]:
        page.set_viewport_size(dict(width=380, height=800))
        assert page.goto(base + route).status == 200
        print(route, page.evaluate("document.documentElement.scrollWidth"))
    print("admin publication OK")
    b.close()
http.shutdown()
