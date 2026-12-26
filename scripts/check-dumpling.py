"""Optional Chromium smoke test. Run npm run build first, then use Python Playwright."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

def check(browser, url):
    page = browser.new_page(viewport={"width": 640, "height": 440})
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(url + "?quality=low&order=123456#pace=222222222222")
    page.wait_for_selector("#guide:visible")
    assert page.inner_text("#goalScore") == "目標 1200"
    page.keyboard.press("Space")
    page.wait_for_selector("#guide:visible")
    before = page.inner_text("#score")
    page.mouse.move(225, 230)
    page.mouse.down()
    page.mouse.move(278, 230)
    assert page.is_disabled("#tap")

    # Simulate the browser's hidden flag; Playwright sometimes keeps tabs visible.
    page.evaluate("""() => {
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    page.mouse.up()
    assert page.is_enabled("#tap")
    position = page.get_attribute("#guide", "style")
    page.wait_for_timeout(300)
    assert page.get_attribute("#guide", "style") == position
    page.evaluate("""() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    page.wait_for_function("old => document.querySelector('#guide').getAttribute('style') !== old", arg=position)
    assert page.inner_text("#score") == before

    # Lose the real WebGL context while waiting for the second action.
    page.evaluate("""() => {
      const gl = document.querySelector('canvas').getContext('webgl2');
      window.ext = gl.getExtension('WEBGL_lose_context');
      ext.loseContext();
    }""")
    page.wait_for_selector("#graphics:visible")
    page.wait_for_timeout(300)
    page.evaluate("window.ext.restoreContext()")
    page.wait_for_selector("#graphics", state="hidden")
    assert page.inner_text("#score") == before
    page.keyboard.press("Space")
    page.wait_for_selector("#guide:visible")
    assert page.inner_text("#score") != before
    assert page.locator('#stages [data-state="done"]').count() == 2
    for width, height in [(320, 568), (390, 844), (844, 390), (1280, 800)]:
        page.set_viewport_size({"width": width, "height": height})
        assert page.locator("#pace").evaluate("""el => el.scrollWidth <= el.clientWidth &&
            [...el.children].every(child => child.offsetHeight <= 24)"""), width
        guide = page.locator("#guide").bounding_box()
        tap = page.locator("#tap").bounding_box()
        for box in (guide, tap):
            assert box and 0 <= box["x"] <= width - box["width"], (width, box)
            assert 0 <= box["y"] <= height - box["height"], (height, box)
        assert guide["y"] + guide["height"] <= tap["y"], (width, guide, tap)
    assert not errors, errors
    page.close()

    # Pause the live table, switch to a challenge and restore the same frame.
    auto = browser.new_page(viewport={"width": 960, "height": 600})
    auto.on("pageerror", lambda exc: errors.append(str(exc)))
    auto.goto(url + "?quality=low")
    auto.wait_for_selector("#dish:not(:empty)")
    auto.click("#pause")
    auto.wait_for_selector('#pause[aria-pressed="true"]')
    label = auto.inner_text("#dish")
    auto.mouse.move(0, 0)
    image = auto.locator("canvas").screenshot()
    auto.click("#play")
    auto.wait_for_selector("#guide:visible")
    auto.keyboard.press("Escape")
    auto.wait_for_selector('#pause[aria-pressed="true"]')
    auto.mouse.move(0, 0)
    assert auto.inner_text("#dish") == label
    assert auto.locator("canvas").screenshot() == image, "Paused scene changed"
    assert not errors, errors
    auto.close()

    disabled = browser.new_page()
    disabled.add_init_script("""const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args){
        return type === 'webgl2' ? null : get.call(this,type,...args)
      };""")
    disabled.goto(url)
    disabled.wait_for_selector("#preview:visible")
    link = disabled.eval_on_selector("#preview", "a => a.href")
    response = disabled.request.get(link)
    assert response.ok and response.headers["content-type"] == "video/mp4"
    disabled.close()

if __name__ == "__main__":
    dist = Path(__file__).resolve().parents[1] / "dist"
    assert (dist / "games/dumpling/index.html").exists(), "Run npm run build first"
    handler = partial(SimpleHTTPRequestHandler, directory=str(dist))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = playwright.chromium.launch(channel="msedge")
            check(browser, f"http://127.0.0.1:{server.server_port}/games/dumpling/")
            browser.close()
            print("Visibility simulation, WebGL recovery and video fallback passed.")
        finally:
            server.shutdown()
