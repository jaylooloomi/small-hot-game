"""Playwright smoke test against the local Vite server. Uses a fresh browser profile."""
from playwright.sync_api import sync_playwright
from urllib.parse import urljoin
import sys

with sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":390,"height":844}, permissions=["clipboard-read","clipboard-write"])
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    url=urljoin(sys.argv[1],"games/living-pixels/?mode=lite&seed=16")
    page.goto(url)
    click=lambda name:page.locator("#"+name).click(timeout=5000)
    plan=lambda:page.evaluate("localStorage.getItem('glyph-harbor.quay.v1')")
    click("auto")
    click("next")
    click("studio")
    for kind in range(1,7):
        page.locator("#item").select_option(str(kind))
        click("place")
        click("slot")
        assert page.locator("#item").input_value()==str(kind)
    expected=plan()
    assert sorted(expected.replace('0',''))==list('123456')
    click("erase")
    assert plan()!=expected
    click("undo")
    assert plan()==expected
    page.wait_for_timeout(400)
    if "--screenshots" in sys.argv:
        page.screenshot(path="workshop.jpg")
    page.mouse.click(195,590)
    assert "南岸 2" in page.locator("#position").inner_text()
    click("done")
    click("next")
    page.reload()
    click("studio")
    assert plan()==expected
    page.set_viewport_size({"width":960,"height":540})
    page.wait_for_timeout(350)
    if "--screenshots" in sys.argv:
        page.screenshot(path="wide.jpg")
    click("done")
    click("share")
    page.wait_for_function("document.querySelector('#share').innerText.includes('已複製')")
    link=page.evaluate("navigator.clipboard.readText()")
    assert link.endswith("#quay="+expected)
    page.goto(url+"#quay="+"3"*24)
    click("studio")
    assert page.locator("#home").is_visible()
    click("erase")
    assert plan()==expected
    click("home")
    assert plan()==expected
    assert not errors,errors
    print("PASS",expected)
    browser.close()
