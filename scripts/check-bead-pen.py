"""Run against the Vite server with Python Playwright and its Chromium browser."""

import argparse
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright


def verify(origin):
    base = urljoin(origin.rstrip("/") + "/", "games/bead-pen/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=playwright.chromium.executable_path,
            args=["--enable-unsafe-swiftshader"],
        )
        context = browser.new_context(
            viewport={"width": 375, "height": 680}, has_touch=True
        )
        # Capture share actions without replacing the tester's clipboard.
        context.add_init_script("""
          Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: async text => { window.lastShare = text } }
          })
        """)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(20000)
        # Correct answer is first for all five questions in this fixture.
        link = base + "#quiz=06n0dr0kv0rz0z3"
        page.goto(link)
        page.click("#start")
        for i in range(5):
            page.wait_for_selector("#answers button:enabled")
            if i < 4:
                page.keyboard.press("2" if i == 2 else "1")
            page.wait_for_selector("#answers button:first-child.right")
        page.wait_for_selector("#invite")
        assert page.locator("#recap .hit").count() == 3
        page.click("#invite")
        assert page.evaluate("window.lastShare") == link
        points = page.evaluate("localStorage.getItem('bead-pen:best')")
        assert 300 <= int(points) <= 600

        page.click("#again")
        page.click("#exit")
        page.click("#clear")
        page.keyboard.press("ArrowRight")
        page.keyboard.press("Space")
        page.keyboard.press("Shift+ArrowDown")
        page.keyboard.press("Shift+ArrowLeft")
        draft = "sessionStorage.getItem('bead-pen:draft')"
        three = page.evaluate(draft)
        assert len(three) == 6
        page.keyboard.press("Control+z")
        assert len(page.evaluate(draft)) == 4
        page.keyboard.press("Control+Shift+z")
        assert page.evaluate(draft) == three
        page.click("#clear")
        for i in range(5):
            page.touchscreen.tap(146 + i * 10, 310)
        page.click("#play")
        page.click("#draw")
        page.click("#share")
        drawing = page.evaluate("window.lastShare")
        assert len(drawing.split("#art=")[1]) == 10
        page.goto(base + "?reload")
        page.click("#draw")
        page.click("#share")
        assert page.evaluate("window.lastShare") == drawing

        page.click("#play")
        with page.expect_popup() as opened:
            page.click("#project")
        screen = opened.value
        screen.on("pageerror", lambda error: errors.append(str(error)))
        screen.set_viewport_size({"width": 840, "height": 472})
        page.click("#schedule")
        page.fill("#entries", "73,2027")
        assert "73,2027" not in screen.content()
        assert not screen.locator("button, input, textarea").count()
        snapshot = screen.screenshot()
        page.wait_for_timeout(700)
        assert screen.screenshot() != snapshot
        page.click("#add")
        page.locator("#motifs button").first.click()
        page.click("#playNow")
        assert "1/3" in page.locator("#schedule").inner_text()
        page.click("#next")
        assert "2/3" in page.locator("#schedule").inner_text()
        page.click("#schedule")
        page.fill("#entries", "HI")
        page.click("#playLater")
        page.click("#next")
        assert "3/4" in page.locator("#schedule").inner_text()
        page.click("#schedule")
        page.click("#stopList")
        assert not page.locator("#schedule.active").count()

        page.click("#live")
        screen.wait_for_selector("#options span")
        assert screen.locator("#options span").all_text_contents() == page.locator("#answers button").all_text_contents()
        page.wait_for_function("document.querySelector('progress')?.value >= .55")
        page.wait_for_timeout(500)
        assert page.locator("progress").evaluate("p => p.value") == .55
        page.click("#autoHost")
        screen.wait_for_function("document.querySelector('#prompt').textContent.includes('秒揭曉')")
        page.click("#autoHost")
        screen.wait_for_function("!document.querySelector('#prompt').textContent.includes('秒揭曉')")
        page.keyboard.press("Space")
        page.wait_for_selector(".right")
        screen.wait_for_selector(".correct")
        assert screen.locator(".correct").inner_text() == page.locator(".right").inner_text()
        page.click("#autoHost")
        screen.wait_for_function("document.querySelector('#prompt').textContent.includes('第 2 題')")
        screen.wait_for_function("document.querySelector('#prompt').textContent.includes('秒揭曉')")
        screen.wait_for_selector(".correct")
        assert "秒換題" in screen.locator("#prompt").inner_text()
        page.click("#autoHost")
        screen.close()
        page.wait_for_selector("#project:not(.active)")
        page.click("#host")
        assert page.locator("progress").evaluate("p => p.value") < .2
        # Lose the GPU context in the middle of a live question. A stalled
        # renderer must not consume any more of the players' answering time.
        page.evaluate("""() => {
          const gl = document.querySelector('canvas').getContext('webgl2')
          window.loss = gl.getExtension('WEBGL_lose_context')
          loss.loseContext()
        }""")
        page.wait_for_selector("#recovery[open]")
        progress = page.locator("progress")
        frozen = progress.evaluate("p => p.value")
        page.set_viewport_size({"width": 740, "height": 390})
        page.wait_for_timeout(600)
        assert progress.evaluate("p => p.value") == frozen
        page.evaluate("loss.restoreContext()")
        page.wait_for_selector("#recovery", state="hidden")
        page.wait_for_function("v => document.querySelector('progress').value > v", arg=frozen)
        page.goto(origin)
        best = page.locator('[data-game-id="bead-pen"] .card-best').first
        assert points in best.text_content()
        # On systems without WebGL2 the user should have an actionable retry.
        page.add_init_script("""
          const original = HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext = function(type, ...args) {
            return type === 'webgl2' ? null : original.call(this, type, ...args)
          }
        """)
        page.goto(base)
        page.wait_for_selector("#recovery[open] #retry")
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("origin", help="Local Vite root, including any base path")
    verify(parser.parse_args().origin)
    print("Bead Pen browser checks passed")
