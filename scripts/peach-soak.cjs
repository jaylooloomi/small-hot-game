// Run against an isolated copy of the production build, with Playwright available to Node.
const { chromium } = require('playwright');
const { performance } = require('node:perf_hooks');
const { setTimeout: wait } = require('node:timers/promises');
const { readFile } = require('node:fs/promises');

async function run() {
  const local = process.argv[2] === 'dist';
  const url = local
    ? 'http://localhost/games/peach-studio/?clean=1'
    : process.argv[2];
  const minutes = Number(process.argv[3] ?? 30);
  if (!url || !(minutes > 0))
    throw new Error('Usage: node scripts/peach-soak.cjs URL [minutes]');
  const browser = await chromium.launch({
    executablePath: process.env.PEACH_CHROME || undefined,
    args: process.env.PEACH_SOFTWARE ? ['--enable-unsafe-swiftshader'] : [],
  });
  const errors = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 640 },
    });
    if (local) {
      const html = await readFile('dist/games/peach-studio/index.html');
      const files = new Map();
      for (const match of html
        .toString()
        .matchAll(/"(\/assets\/[\w.-]+\.js)"/g)) {
        files.set(match[1], await readFile('dist' + match[1]));
      }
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
    }
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('crash', () => errors.push('Page crashed'));
    await page.goto(url);
    await page.waitForSelector('body > canvas');
    const client = await page.context().newCDPSession(page);
    const renderer = await page.evaluate(() => {
      const canvas = document.querySelector('body > canvas');
      const gl = canvas.getContext('webgl2');
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const state = (window.peachSample = { frames: [], modes: [], lost: 0 });
      canvas.addEventListener('webglcontextlost', () => state.lost++);
      let last = performance.now();
      let mode;
      function frame(now) {
        const hint = document.querySelector('#hint').textContent;
        if (hint !== mode) {
          mode = hint;
          state.modes.push(mode);
        }
        if (now > last) state.frames.push(now - last);
        last = now;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      return info
        ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
    });
    console.log(
      JSON.stringify({ started: new Date().toISOString(), renderer, minutes }),
    );
    const start = performance.now();
    const stop = start + minutes * 60000;
    let lastChange = start;
    let transitions = 0;
    do {
      await wait(Math.min(30000, stop - performance.now()));
      const sample = await page.evaluate(() => {
        const state = window.peachSample;
        const frames = state.frames.splice(0).sort((a, b) => a - b);
        return {
          modes: state.modes.splice(0),
          lost: state.lost,
          frames: frames.length,
          fps:
            Math.round(
              (10000 * frames.length) / frames.reduce((a, b) => a + b, 0),
            ) / 10,
          p95ms: Math.round(frames[Math.floor(frames.length * 0.95)]),
        };
      });
      if (sample.modes.length) lastChange = performance.now();
      transitions += sample.modes.length;
      const heap = await client.send('Runtime.getHeapUsage');
      const nodes = await client.send('Memory.getDOMCounters');
      console.log(
        JSON.stringify({
          seconds: Math.round((performance.now() - start) / 1000),
          ...sample,
          heapMB: Math.round(heap.usedSize / 1048576),
          nodes: nodes.nodes,
          errors,
        }),
      );
      if (
        errors.length ||
        sample.lost ||
        performance.now() - lastChange > 120000
      )
        throw new Error('Playback failure or no scene change in two minutes');
    } while (performance.now() < stop);
    if (minutes >= 2 && transitions < 4) throw new Error('Incomplete cycle');
    console.log(
      JSON.stringify({ finished: new Date().toISOString(), transitions }),
    );
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
