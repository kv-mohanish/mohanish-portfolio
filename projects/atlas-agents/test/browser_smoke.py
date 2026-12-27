"""Optional browser test (Python + Playwright Chromium); no external app services."""
from pathlib import Path
import os
import subprocess
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
PORT=3185
url=f"http://127.0.0.1:{PORT}/"
server=subprocess.Popen(["node","server.js"],cwd=ROOT,env={**os.environ,"PORT":str(PORT)})
try:
    for _ in range(40):
        try:
            with urlopen(url,timeout=1) as response:
                assert response.status==200
            break
        except OSError:
            time.sleep(.25)
    else:
        raise RuntimeError("Atlas server did not start")
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        page=browser.new_page(viewport={"width":1440,"height":1000},accept_downloads=True)
        errors=[]
        page.on("pageerror",lambda err:errors.append(str(err)))
        page.goto(url)
        page.locator("#run").click()
        page.wait_for_function("document.querySelector('#state').textContent.startsWith('COMPLETE')",timeout=10000)
        assert page.locator("#task-graph .task-node").count()==5
        assert page.locator("#trace-list .trace-entry").count()==5
        assert page.locator("#report-content .finding").count()>0
        assert page.locator("#external").inner_text()=="0"
        with page.expect_download() as event:
            page.locator("#download").click()
        assert event.value.suggested_filename.endswith(".json")
        page.locator("#preset").select_option("answer")
        page.locator("#run").click()
        page.wait_for_function("document.querySelector('#state').textContent.startsWith('COMPLETE')",timeout=10000)
        assert page.locator("#task-graph .task-node").count()==3
        page.locator("#preset").select_option("custom")
        page.locator("#run").click()
        assert "objective" in page.locator("#message").inner_text().lower()
        mobile=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
        mobile.goto(url)
        mobile.locator("#run").click()
        mobile.wait_for_function("document.querySelector('#state').textContent.startsWith('COMPLETE')",timeout=10000)
        assert mobile.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        assert not errors,errors
        browser.close()
    print("PASS: desktop compare and export, answer routing, validation, responsive mobile run")
finally:
    server.terminate()
    server.wait(timeout=5)
