"""Check SVG strokes in Chromium against a running Vite development server."""

import sys
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright


def check(origin):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=pw.chromium.executable_path)
        page = browser.new_page()
        page.goto(urljoin(origin.rstrip("/") + "/", "games/bead-pen/"))
        count = page.evaluate("""async () => {
          const { pattern, textPages, greetings, columns } = await import('/src/bead-pen/art.ts')
          const phrases = ['生日快樂','元旦快樂','新年快樂','中秋快樂','天天開心','平安大吉']
          const words = new Set([...greetings, ...phrases.flatMap(textPages)])
          const latin = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].flatMap(ch =>
            [1, 2, 3, 4].map(n => ch.repeat(n)))
          for (const label of [...words, ...latin]) {
            const ids = pattern(label, () => .5)
            if (!ids.length) throw Error(label)
            for (const r of [0, .999]) {
              const test = pattern(label, () => r)
              const shift = (r === 0 ? -1 : 1) * (columns + 1)
              if (test.length !== ids.length || test.some((id,i) => id !== ids[i]+shift))
                throw Error('Clipped stroke ' + label)
            }
            if (words.has(label) || label.length === 4) {
              const size = words.has(label) ? 16 : 8
              const order = ids.map(id => Math.floor((id % columns) / size))
              if (order.some((v,i) => i && v < order[i-1]) || new Set(order).size !== label.length)
                throw Error('Interleaved or missing glyph ' + label)
            }
          }
          return words.size + latin.length
        }""")
        browser.close()
        print(f"Checked {count} distinct layouts")


if __name__ == "__main__":
    check(sys.argv[1])
