// Isolated, seeded 24-frame probes for comparing two checkouts.
// Run from the checkout root with Playwright available to Node.
const { chromium } = require('playwright');
const { mkdir } = require('node:fs/promises');
const path = require('node:path');

async function run() {
  const dir = process.argv[2];
  if (dir) await mkdir(dir, { recursive: true });
  const url = 'http://localhost/games/peach-studio/?clean=1';
  const browser = await chromium.launch({
    executablePath: process.env.PEACH_CHROME || undefined,
    args: process.env.PEACH_SOFTWARE ? ['--enable-unsafe-swiftshader'] : [],
  });
  const errors = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 640 },
    });
    const { build } = await import('vite');
    const result = await build({
      configFile: false,
      logLevel: 'error',
      plugins: [
        {
          name: 'peach-replay',
          enforce: 'pre',
          transform(code, id) {
            if (!id.includes('/src/peach-studio/') || !id.endsWith('.ts'))
              return;

            return code.replaceAll('Math.random()', 'window.seeded()');
          },
        },
      ],
      build: {
        write: false,
        target: 'es2022',
        rollupOptions: { input: path.resolve('games/peach-studio/index.html') },
      },
    });
    const files = new Map(
      result.output.map((item) => [
        '/' + item.fileName,
        Buffer.from(item.code || item.source),
      ]),
    );
    const html = files.get('/games/peach-studio/index.html');
    await page.route('**/*', (route) => {
      const request = route.request().url();
      if (request === url)
        return route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: html,
        });
      const body = files.get(new URL(request).pathname);
      return body
        ? route.fulfill({ contentType: 'text/javascript', body })
        : route.abort();
    });
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('crash', () => errors.push('Page crashed'));
    await page.addInitScript(() => {
      let seed = 862;
      window.seeded = () =>
        (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
      const gl = WebGL2RenderingContext.prototype;
      window.stats = { draws: 0, uploads: 0, tris: 0 };
      for (const k of ['drawArrays', 'drawElements', 'texSubImage2D']) {
        const orig = gl[k];
        gl[k] = function (...args) {
          if (k === 'texSubImage2D') stats.uploads++;
          else {
            stats.draws++;
            stats.tris += (k === 'drawArrays' ? args[2] : args[1]) / 3;
          }
          return orig.apply(this, args);
        };
      }
      const raf = window.requestAnimationFrame.bind(window);
      let t = performance.now();
      window.requestAnimationFrame = (fn) =>
        raf(() => fn(window.running ? (t += 50) : t));
      window.framesOf = (n) =>
        new Promise((ok) => {
          function step() {
            if (--n) raf(step);
            else ok();
          }
          raf(step);
        });
    });
    await page.goto(url);
    await page.waitForSelector('body > canvas');
    for (const i of [0, 1, 2]) {
      await page.evaluate((i) => {
        document.querySelectorAll('header button')[i].click();
        window.running = true;
      }, i);
      await page.evaluate(() => framesOf(7));
      console.log(
        ['case', 'film', 'nail'][i],
        await page.evaluate(async () => {
          const start = performance.now();
          window.stats = { draws: 0, uploads: 0, tris: 0 };
          await framesOf(24);
          window.running = false;
          return { ...stats, fps: 24000 / (performance.now() - start) };
        }),
      );
      await page.evaluate(() => document.getElementById('play').click());
      if (dir)
        await page.screenshot({ path: path.join(dir, 'mode-' + i + '.png') });
      await page.evaluate(() => document.getElementById('play').click());
    }
    if (errors.length) throw Error(errors.join('\n'));
  } finally {
    await browser.close();
  }
}
run();
