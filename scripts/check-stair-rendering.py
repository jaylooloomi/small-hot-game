"""Optional local WebGL regression check. Run with Vite and Python Playwright."""
import argparse
from statistics import median

from playwright.sync_api import sync_playwright

# Include all WebGL passes, including shadow-map rendering.
PROBE = """
(() => {
  const gl = WebGL2RenderingContext.prototype;
  let calls = 0, triangles = 0;
  window.stats = () => [calls, triangles];
  for (const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
    const original = gl[key];
    gl[key] = function(...args) {
      calls++;
      if (args[0] === this.TRIANGLES) {
        const vertices = key.includes('Elements') ? args[1] : args[2];
        triangles += vertices / 3 * (key.endsWith('Instanced') ? args.at(-1) : 1);
      }
      return original.apply(this, args);
    };
  }
})();
"""

SAMPLE = """
async () => {
  const rows = [];
  let prev = stats();
  for (let i=0; i<14; i++) {
    await new Promise(requestAnimationFrame);
    const now = stats();
    if (i>=4) rows.push([now[0]-prev[0],now[1]-prev[1]]);
    prev = now;
  }
  return rows;
}
"""


def measure(page, label, idle=False):
    rows = page.evaluate(SAMPLE)
    calls, triangles = map(median, zip(*rows))
    print(f"{label}: {calls:g} calls, {triangles:g} triangles")
    if idle:
        assert all(row == [0, 0] for row in rows), rows
    else:
        assert calls > 0 and triangles > 0, rows
    return calls, triangles


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:5173")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 640, "height": 450})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script(PROBE)
        page.goto(args.base.rstrip("/") + "/games/stair-loop/?sky=day")
        page.wait_for_selector("body > canvas")
        page.evaluate("for(let i=0;i<5;i++)document.querySelector('#plus').click()")
        assert page.inner_text("#count").startswith("15")
        active = measure(page, "running")
        page.click("#pause")
        measure(page, "paused", True)
        previous = page.evaluate("stats()[0]")
        page.click("#view")
        measure(page, "after view change", True)
        assert page.evaluate("stats()[0]") > previous
        page.click("#album")
        assert page.locator("#roster canvas").count() == 15
        measure(page, "album", True)
        page.keyboard.press("Escape")
        page.click("#pause")
        resumed = measure(page, "resumed")
        assert resumed == active
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
