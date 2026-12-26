"""Run against local Vite with Python Playwright and Chromium."""
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:5173/games/stair-loop/?sky=day&clean=1"
SIZES = [(1000, 660), (390, 844), (320, 568), (640, 360), (768, 768), (568, 320)]
CHECK = """() => {
  const boxes = [...document.querySelectorAll('button,input')]
    .map(e => [e.id,e.getBoundingClientRect()]).filter(([,b]) => b.width);
  const issues = [];
  for (const [i,[id,b]] of boxes.entries()) {
    if (b.x<0 || b.y<0 || b.right>innerWidth || b.bottom>innerHeight) issues.push(id+' outside');
    if (b.height<30) issues.push(id+' small');
    for (const [j,c] of boxes.slice(i+1))
      if (b.left<c.right && c.left<b.right && b.top<c.bottom && c.top<b.bottom)
        issues.push(id+' overlaps '+j);
  }
  return issues;
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(has_touch=True, viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    page.wait_for_selector("body > canvas")
    assert not page.is_visible("#restoreHint") and not page.is_visible("#pause")
    page.keyboard.press("h")
    label = page.get_attribute("#pause", "aria-label")
    page.tap("#pause")
    assert page.get_attribute("#pause", "aria-label") != label
    for width, height in SIZES:
        page.set_viewport_size({"width": width, "height": height})
        issues = page.evaluate(CHECK)
        assert not issues, (width, height, issues)

    for slider in ["#speed", "#variation"]:
        old = page.inner_text(slider + "Value")
        page.press(slider, "ArrowRight")
        new = page.inner_text(slider + "Value")
        assert old != new and new == page.get_attribute(slider, "aria-valuetext")
    for button in ["#route", "#weather"]:
        old = page.inner_text(button)
        page.tap(button)
        assert old != page.inner_text(button)
    for key in ["minus", "plus"]:
        page.evaluate("id => {for(let i=0;i<15;i++)document.getElementById(id).click()}", key)
        assert page.is_disabled("#" + key)
    page.tap("#hide")
    assert page.is_visible("#restoreHint")
    page.keyboard.press("h")
    page.tap("#follow")
    page.tap("#back")
    page.tap("#start")
    page.tap("#exit")
    assert page.is_visible("#pause") and page.get_attribute("#pause", "aria-label") == label
    page.tap("#tour")
    assert page.get_attribute("#tour", "aria-pressed") == "true"
    page.mouse.move(250, 160)
    page.mouse.down()
    page.mouse.move(310, 170)
    page.mouse.up()
    assert page.get_attribute("#tour", "aria-pressed") == "false"
    page.keyboard.press("c")
    assert page.get_attribute("#tour", "aria-pressed") == "true"
    page.mouse.wheel(0, 100)
    page.wait_for_selector("#tour[aria-pressed=false]")
    assert not errors, errors
    browser.close()
    print("HUD controls and six layouts passed")
