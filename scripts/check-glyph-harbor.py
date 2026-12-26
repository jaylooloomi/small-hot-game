"""Run with Python Playwright and Chromium against a local Vite server.

python scripts/check-glyph-harbor.py http://localhost:5173/
"""
import sys
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright


def run(base):
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        url = urljoin(base, "games/living-pixels/")
        page.goto(url + "?seed=1729")
        quality = page.locator("#quality")
        for label in ["流暢", "精緻", "自動畫質"]:
            quality.click()
            assert quality.inner_text() == label
            page.wait_for_timeout(400)
        # Stop walking before planting so this also works on a slow renderer.
        page.locator("#auto").click()
        page.locator("#next").click()
        page.locator("#build").click()
        page.locator("#auto").click()
        page.wait_for_function(
            "document.querySelector('#score').innerText.includes('第 3 夜')",
            timeout=90000,
        )
        assert "◆ 流螢之舞" in page.locator("#journal").inner_text()
        page.set_viewport_size({"width": 960, "height": 560})
        page.goto(url + "?seed=16&mode=lite")
        for index, status in [(1, "帶貓回家"), (3, "已送達")]:
            page.locator("#quest").click()
            page.locator("#chart button").nth(index).click()
            page.wait_for_function(
                "s => document.querySelector('#quest').innerText.includes(s)",
                arg=status,
                timeout=60000,
            )
        page.reload()
        page.wait_for_function("document.querySelector('#quest').innerText.includes('1/4')")
        assert "◆ 流螢之舞" in page.locator("#journal").inner_text()
        assert not errors, errors
        browser.close()
        print("PASS: quality, planting, night transition, rescue, local collections")


if __name__ == "__main__":
    run(sys.argv[1])
