"""Opt-in smoke test for a built Pages bundle. No requests leave the browser."""
from pathlib import Path
from urllib.parse import urlsplit
import argparse
import base64
import subprocess
from tempfile import TemporaryDirectory

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

BASE = "https://jaylooloomi.github.io/vtuber-playbox/"
ROOT = Path(__file__).resolve().parents[1] / "dist"


def local_asset(route):
    url = route.request.url
    if not url.startswith(BASE):
        route.abort()
        return
    rel = urlsplit(url[len(BASE):]).path
    file = (ROOT / rel).resolve()
    if file.is_dir():
        file = file / "index.html"
    if ROOT not in file.parents or not file.is_file():
        route.abort()
        return
    route.fulfill(path=str(file))


def check_codec(image, source, expected):
    widths = {1080: [1080, 720, 540, 360], 1920: [1920, 1280, 960, 640]}
    if source not in widths:
        return
    with TemporaryDirectory() as directory:
        frame = Path(directory) / "frame.png"
        clip = Path(directory) / "sample.mp4"
        frame.write_bytes(image)
        for width in widths[source]:
            subprocess.run([
                "ffmpeg", "-loglevel", "error", "-y", "-loop", "1",
                "-i", str(frame), "-frames:v", "12", "-vf", f"scale={width}:-2",
                "-c:v", "libx264", "-crf", "27", "-pix_fmt", "yuv420p", str(clip)
            ], check=True)
            video = cv2.VideoCapture(str(clip))
            try:
                video.set(cv2.CAP_PROP_POS_FRAMES, 10)
                ok, pixels = video.read()
                assert ok
                actual = cv2.QRCodeDetector().detectAndDecode(pixels)[0]
                print(f"H.264 {source} -> {width}: {actual == expected}", flush=True)
                assert actual == expected
            finally:
                video.release()


def solo_smoke(page, output):
    """Use the same seeded stream page and its manual animation clock."""
    def click(selector):
        page.locator(selector).evaluate("button => button.click()")

    def advance(n=1):
        page.evaluate("(n) => step(n, 100)", n)

    def first_clear():
        for taps in range(1, 61):
            click("nav button.suggested")
            advance(2)
            score = int(page.locator(".stats b").first.text_content())
            if score >= 100:
                return taps, score
        raise AssertionError("No first clear after following 60 suggestions")

    page.keyboard.press("h")
    click("footer button:nth-child(2)")
    advance(150)
    assert page.locator("#time").text_content() == "1:00"
    assert page.locator(".stats b").all_text_contents() == ["00000", "00000"]
    click("#options button:first-child")
    advance()
    assert page.locator("#landing i").count()
    page.keyboard.press("g")
    advance()
    assert page.locator("#landing i").count() == 0
    assert page.locator("nav .suggested").count() == 0
    page.keyboard.press("g")
    advance()
    if output:
        page.screenshot(path=output / "practice.png")
    first = first_clear()
    if output:
        page.screenshot(path=output / "first-clear.png")
    page.evaluate("""for(let i=0;i<65 && !document.querySelector('#result').textContent;i++)
                       step(1,1000)""")
    advance(50)
    assert page.locator("#result .retry").is_visible()
    if output:
        page.screenshot(path=output / "solo-result.png")
    score = int(page.locator(".stats b").first.text_content())
    assert int(page.evaluate("localStorage.getItem('orbit-clash.v1.best.0')")) == score
    click("#result .retry")
    advance()
    assert first_clear() == first
    print("Practice and retry matched", first)


def play_series(viewer, output):
    """Use real touch events. A synthetic click after drop must not trigger retry."""
    viewer.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined})")
    pad = viewer.locator(".pad button")
    for stage in (1, 2, 3):
        viewer.locator("#next-move").tap()
        assert viewer.locator("#objective").text_content() == f"一塊消 {stage} 行"
        if stage == 1:
            pad.nth(4).tap()
            assert not viewer.locator("#next-move").is_visible()
            viewer.locator("#retry").tap()
        if stage == 2:
            viewer.locator("#hint").tap()
        viewer.locator("#copy").tap()
        token = viewer.locator("#link").input_value().split("#move=1.")[1]
        _, turns, x, _, target = base64.urlsafe_b64decode(token + "===")[:5]
        assert target == stage
        for _ in range(turns):
            pad.nth(1).tap()
        start = viewer.evaluate("""
            Math.min(...Array.from(document.querySelectorAll('.puzzle-grid i'))
              .slice(0,36).flatMap((c,k)=>c.classList.contains('solid')?[k%9]:[]))
        """)
        for _ in range(abs(x - start)):
            pad.nth(0 if x < start else 2).tap()
        pad.nth(4).tap()
        assert viewer.locator("#next-move").is_visible()
    assert "首試無提示 1 / 3" in viewer.locator("#challenge small").text_content()
    if output:
        viewer.screenshot(path=output / "series.png")
    print("Touch series solved after one retry and one hint.")


def run(browser, output, codec):
    errors = []
    host = browser.new_page(viewport={"width": 540, "height": 960})
    host.route("**/*", local_asset)
    host.on("pageerror", lambda exc: errors.append(str(exc)))
    # Force a known three-line reversal, with a controllable render clock.
    host.add_init_script("""
      const queue = [];
      let t = 0;
      window.requestAnimationFrame = fn => queue.push(fn);
      window.step = (n, dt) => {
        for (let i=0; i<n; i++) {
          t += dt;
          queue.splice(0).forEach(fn => fn(t));
        }
      };
      Math.random = () => 0.314159;
    """)
    host.goto(BASE + "games/ink-drop/?clean=1&qr=1", wait_until="networkidle")
    host.evaluate("step(1, 1); step(50, 200)")
    assert host.locator("#time").text_content() == "0:50"
    host.evaluate("""for (let i=0; i<120 && !document.querySelector('#result').textContent; i++)
                         step(1, 500)""")
    host.wait_for_function("document.querySelector('#source').textContent.includes('NOVA')",
                           polling=100, timeout=4000)
    host.evaluate("step(44, 500)")
    assert host.locator("#round").text_content() == "ROUND 02"
    link = host.locator("#invite").get_attribute("href")
    assert link.startswith(BASE + "games/ink-drop/#move=1.")
    for width, height in [(540, 960), (1080, 1920), (1920, 1080), (390, 844)]:
        host.set_viewport_size({"width": width, "height": height})
        host.wait_for_timeout(250)
        host.evaluate("step(1,20)")
        img = host.screenshot()
        if output:
            (output / f"stream-{width}.png").write_bytes(img)
        pixels = cv2.imdecode(np.frombuffer(img, dtype=np.uint8), cv2.IMREAD_COLOR)
        text = cv2.QRCodeDetector().detectAndDecode(pixels)[0]
        print(f"{width}x{height} QR {text == link}", flush=True)
        assert text == link
        if codec:
            check_codec(img, width, link)
        assert host.evaluate("document.body.scrollHeight <= innerHeight && document.body.scrollWidth <= innerWidth")

    viewer = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    viewer.route("**/*", local_asset)
    viewer.on("pageerror", lambda exc: errors.append(str(exc)))
    viewer.goto(text, wait_until="networkidle")
    assert viewer.locator("#objective").text_content() == "一塊消 3 行"
    for action in [1, 0, 0, 4]:
        viewer.locator(".pad button").nth(action).tap()
    assert viewer.locator("output").text_content().startswith("成功")
    if output:
        viewer.screenshot(path=output / "viewer.png")
    play_series(viewer, output)
    viewer.locator("#join").tap()
    viewer.locator("nav button").last.tap()
    viewer.wait_for_function("document.querySelector('.stats b').textContent === '00005'")
    assert host.locator("#round").text_content() == "ROUND 02"
    solo_smoke(host, output)
    assert not errors, errors
    print("Shared move solved and single-player started.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--codec", action="store_true", help="Also test FFmpeg H.264 scaling")
    args = parser.parse_args()
    if args.output:
        args.output.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        run(chromium, args.output, args.codec)
