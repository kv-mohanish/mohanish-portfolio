"""Optional browser smoke test: pip install playwright; install Chromium."""
import os
import json
from playwright.sync_api import sync_playwright

url = os.getenv("TALENTGRAPH_URL", "http://127.0.0.1:4173")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox"])
    page = browser.new_page(viewport={"width":1440,"height":1000},accept_downloads=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.get_by_role("heading", name="Talent overview.").wait_for()
    assert page.locator("tbody tr").count()==8
    page.screenshot(path="/tmp/talentgraph-desktop.png", full_page=True)
    page.get_by_role("textbox", name="Search profiles or skills").fill("Python")
    assert page.locator("tbody tr").count()==3
    page.get_by_role("button",name="Clear",exact=True).click()
    page.get_by_role("button",name="Inspect Demo profile 01").click()
    assert page.get_by_role("dialog").get_by_text("92%",exact=True).count()>=1
    page.locator("#drawer-stage").select_option("Interview")
    page.get_by_role("button",name="Close profile").click()
    page.get_by_role("button",name="Pipeline",exact=True).click()
    assert page.locator(".column").count()==4
    page.get_by_role("button",name="Overview",exact=True).click()
    page.reload()
    assert page.locator("tbody tr").filter(has_text="Demo profile 01").get_by_text("Interview",exact=True).count()==1
    payload={"candidates":[{"id":"TG-SMOKE-01","label":"Synthetic smoke profile","headline":"Sample engineer","skills":["Python"],"stage":"New","evidence":"Fictional test"}]}
    page.locator('input[type="file"]').set_input_files({"name":"synthetic.json","mimeType":"application/json","buffer":json.dumps(payload).encode()})
    page.get_by_text("Imported 1 synthetic profiles.").wait_for()
    assert page.locator("tbody tr").count()==9
    with page.expect_download() as d:
        page.get_by_role("button",name="Export CSV",exact=True).click()
    assert d.value.suggested_filename=="talentgraph-coverage.csv"
    page.get_by_role("button",name="Roles",exact=True).click()
    assert page.get_by_role("heading",name="AI Solutions Engineer").count()>=1
    page.get_by_role("button",name="Inspect coverage").nth(1).click()
    assert page.get_by_role("heading",name="Candidate workspace.").count()==1
    page.set_viewport_size({"width":390,"height":844})
    page.get_by_role("button",name="Open navigation").click()
    page.get_by_role("button",name="Overview",exact=True).click()
    page.screenshot(path="/tmp/talentgraph-mobile.png", full_page=True)
    assert page.evaluate("document.documentElement.scrollWidth") <=390
    assert not errors,errors
    browser.close()
    print("TalentGraph UI smoke passed: load, search, details, manual stages, persistence, import, export, role switching, mobile layout, no JS errors.")
