"""Desktop/mobile browser regression for portfolio navigation and animation."""
import os
import subprocess
import time
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = "http://127.0.0.1:8374/"
server = subprocess.Popen(
    ["python", "-m", "http.server", "8374", "--bind", "127.0.0.1", "--directory", "public"],
    cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
)
try:
    for _ in range(30):
        try:
            with urlopen(URL, timeout=1) as response:
                assert response.status == 200
            break
        except OSError:
            time.sleep(.1)
    else:
        raise RuntimeError("Portfolio server did not start")
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox"])
        page = browser.new_page(viewport={"width":1440,"height":900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(URL, wait_until="networkidle")
        page.wait_for_timeout(100)
        assert page.locator("canvas").evaluate(
            '(c) => c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(v=>v!==0)'
        )
        if os.getenv("PORTFOLIO_SCREENSHOTS"):
            page.screenshot(path="/tmp/portfolio-arcade-hero.png")
        page.get_by_role("button",name="Pause animation").click()
        assert page.get_by_role("button",name="Resume animation").get_attribute("aria-pressed") == "true"
        page.locator("nav").get_by_role("link",name="Work",exact=True).click()
        page.wait_for_timeout(700)
        assert page.locator("#work .project").count() == 4
        assert page.locator("#work .demo-link").count() == 3
        assert page.locator("#work h3").all_text_contents() == [
            "Verity · Visual Anomaly Lab", "TalentGraph", "Atlas Agents", "Signal Observatory"
        ]
        if os.getenv("PORTFOLIO_SCREENSHOTS"):
            page.screenshot(path="/tmp/portfolio-arcade-work.png")
        page.locator("nav").get_by_role("link",name="Archive").click()
        assert page.locator("#lab h3").all_text_contents() == ["AI Shopping Recommender", "Flight Booking API"]
        mobile = browser.new_page(viewport={"width":390,"height":844}, reduced_motion="reduce", is_mobile=True)
        mobile.on("pageerror", lambda error: errors.append(str(error)))
        mobile.goto(URL,wait_until="networkidle")
        assert mobile.get_by_role("button",name="Resume animation").get_attribute("aria-pressed") == "true"
        assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if os.getenv("PORTFOLIO_SCREENSHOTS"):
            mobile.screenshot(path="/tmp/portfolio-arcade-mobile.png")
        mobile.locator("nav").get_by_role("link",name="Work",exact=True).click()
        assert mobile.locator("#work .project").count() == 4
        assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if os.getenv("PORTFOLIO_SCREENSHOTS"):
            mobile.screenshot(path="/tmp/portfolio-arcade-mobile-work.png")
        mobile.get_by_role("button",name="Resume animation").click()
        assert mobile.get_by_role("button",name="Pause animation").get_attribute("aria-pressed") == "false"
        # Guard the mobile typography against excessively tight letter tracking.
        for width in (320, 390, 430, 768):
            phone = browser.new_page(viewport={"width": width, "height": 844}, reduced_motion="reduce", is_mobile=True, has_touch=True)
            phone.goto(URL, wait_until="networkidle")
            assert phone.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            bad = phone.locator("h2, h3").evaluate_all("""headings => headings.flatMap(h => {
                const s = getComputedStyle(h);
                const tracking = s.letterSpacing === "normal" ? 0 : parseFloat(s.letterSpacing);
                const line = s.lineHeight === "normal" ? parseFloat(s.fontSize) * 1.2 : parseFloat(s.lineHeight);
                return tracking >= 0 && parseFloat(s.wordSpacing) > 0 &&
                       line >= parseFloat(s.fontSize) && h.scrollWidth <= h.clientWidth + 2
                    ? [] : [{text:h.textContent, letter:s.letterSpacing, word:s.wordSpacing,
                              line:s.lineHeight, font:s.fontSize, scroll:h.scrollWidth, width:h.clientWidth}];
            })""")
            assert not bad, (width, bad)
            phone.close()
        assert not errors,errors
        browser.close()
    print("Desktop/mobile portfolio, animation controls, reduced motion and navigation passed")
finally:
    server.terminate()
    server.wait(timeout=5)
