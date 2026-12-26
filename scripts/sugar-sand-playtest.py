"""Optional Chromium endurance check. Requires Python Playwright and a local dev server."""
import argparse
import time

from playwright.sync_api import sync_playwright


def play(url, duration, accelerated):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
        if accelerated:
            # No changes to question generation, scoring, physics or WebGL.
            page.add_init_script('window.requestAnimationFrame = cb => window.advance = cb')
        page.goto(url.rstrip('/') + '/games/sugar-sand/?quiz=452&clean=1')
        page.wait_for_selector('canvas')
        page.evaluate("""() => {
          const number = document.querySelector('#number')
          const board = document.querySelector('canvas')
          window.tickTime = performance.now()
          window.roundChanges = 0
          window.lost = 0
          board.addEventListener('webglcontextlost', () => lost++)
          new MutationObserver(() => roundChanges++).observe(number, {childList: true})
        }""")
        started = time.monotonic()
        previous = 0
        for seconds in range(30, duration + 1, 30):
            if accelerated:
                # Step in quarter seconds and allow mutation observers to run.
                page.evaluate("""async () => {
                    for (let i = 0; i < 120; i++) {
                      advance(tickTime += 250)
                      await Promise.resolve()
                    }
                }""")
            else:
                page.wait_for_timeout(max(0, (started + seconds - time.monotonic()) * 1000))
            changes, lost, options, clock = page.evaluate("""() => [
                roundChanges, lost, document.querySelectorAll('nav button:not([hidden])').length,
                document.querySelector('#clock').textContent
            ]""")
            print(f'{seconds}s | {changes} transitions | {clock}', flush=True)
            if errors or lost or changes <= previous or options != 6:
                raise RuntimeError((errors, lost, previous, changes, options))
            previous = changes
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('url', help='origin of the running local Vite server')
    parser.add_argument('--seconds', type=int, default=120)
    parser.add_argument('--accelerated', action='store_true')
    args = parser.parse_args()
    if args.seconds < 30 or args.seconds % 30:
        parser.error('--seconds must be a positive multiple of 30')
    play(args.url, args.seconds, args.accelerated)

