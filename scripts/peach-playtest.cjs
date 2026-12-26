// npm run build, then node scripts/peach-playtest.cjs with Playwright available.
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { launch, serve, localURL } = require('./peach-browser.cjs');
const portrait = { width: 360, height: 640 };
const landscape = { width: 740, height: 360 };

async function run() {
  const browser = await launch();
  try {
    const page = await browser.newPage({
      viewport: portrait,
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.text().includes('INVALID_OPERATION'))
        errors.push(msg.text());
    });
    page.setDefaultTimeout(15000);
    await serve(page);
    await page.goto(localURL);
    const client = await page.context().newCDPSession(page);
    const tap = (selector) => page.locator(selector).tap();
    const touch = (type, x, y) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
      });
    async function drag(x, y, toX, toY) {
      await touch('touchStart', x, y);
      for (let i = 1; i <= 4; i++)
        await touch(
          'touchMove',
          x + ((toX - x) * i) / 4,
          y + ((toY - y) * i) / 4,
        );
      await touch('touchEnd');
    }
    async function photo() {
      const download = page.waitForEvent('download');
      await tap('#save');
      return readFile(await (await download).path());
    }
    async function compare() {
      await tap('#compare');
      await page.waitForSelector('#pair[open]');
      const download = page.waitForEvent('download');
      await tap('#pair-save');
      const png = await readFile(await (await download).path());
      assert.equal(png.readUInt32BE(16), 1440);
      assert.equal(png.readUInt32BE(20), 1460);
      const different = await page.evaluate(() => {
        const ctx = document.querySelector('#pair canvas').getContext('2d');
        const a = ctx.getImageData(110, 350, 510, 760).data;
        const b = ctx.getImageData(802, 350, 510, 760).data;
        return a.some((value, i) => Math.abs(value - b[i]) > 16);
      });
      assert(different, 'Both sides of the comparison show the same work');
      await tap('#pair [value=clear]');
      await page.waitForFunction(
        () => document.querySelector('#compare').textContent === '留作 A',
      );
    }
    await tap('#make');
    const labels = new Set();
    for (let i = 0; i < 3; i++) {
      await page.locator('#packs button').nth(i).tap();
      for (const label of await page
        .locator('#tray button')
        .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))))
        labels.add(label);
    }
    assert.equal(labels.size, 24);
    const sticker = page.locator('#tray button').nth(4);
    const box = await sticker.boundingBox();
    await drag(box.x + box.width / 2, box.y + box.height / 2, 180, 270);
    assert.equal(await sticker.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#preview').count(), 0);
    await tap('[data-edit=larger]');
    await page.locator('#packs button').nth(1).tap();
    await page.setViewportSize({ width: 568, height: 320 });
    for (const button of await page
      .locator('#tray button, #packs button, #case-tools button')
      .all()) {
      const rect = await button.boundingBox();
      assert(rect && rect.y >= 0 && rect.y + rect.height <= 320);
      if (await button.isEnabled()) await button.tap({ trial: true });
    }
    await page.setViewportSize(portrait);
    await drag(180, 270, 210, 344);
    await tap('[data-edit=remove]');
    assert(await page.isDisabled('#finish'));
    await tap('#undo');
    await tap('#redo');
    await tap('#undo');
    await tap('#finish');
    const before = await photo();
    await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const canvas = document.querySelector('body > canvas');
          const ext = canvas
            .getContext('webgl2')
            .getExtension('WEBGL_lose_context');
          const timer = setTimeout(
            () => reject(Error('WebGL restore timed out')),
            12000,
          );
          canvas.addEventListener(
            'webglcontextlost',
            () => setTimeout(() => ext.restoreContext(), 200),
            { once: true },
          );
          canvas.addEventListener(
            'webglcontextrestored',
            () => {
              clearTimeout(timer);
              requestAnimationFrame(() => resolve());
            },
            { once: true },
          );
          ext.loseContext();
        }),
    );
    assert(
      before.equals(await photo()),
      'Saved photo changed after WebGL restoration',
    );
    await tap('#compare');
    await page.setViewportSize(landscape);
    await tap('#theme');
    await tap('#finish');
    await compare();
    console.log('Case, WebGL recovery and landscape comparison passed');

    await page.setViewportSize(portrait);
    await page.waitForFunction(() => innerWidth === 360 && innerHeight === 640);
    await page.locator('header button').nth(1).tap();
    await page.touchscreen.tap(4, 530);
    assert(await page.isDisabled('#finish'));
    const glass = () =>
      page.screenshot({ clip: { x: 105, y: 157, width: 150, height: 280 } });
    const loose = await glass();
    await drag(130, 130, 130, 320);
    const half = await glass();
    assert(!loose.equals(half), 'Blade did not move');
    assert(half.equals(await glass()), 'Film moved after release');
    await tap('#undo');
    assert(
      loose.equals(await glass()),
      'Undo did not restore the film and bubbles',
    );
    assert((await page.textContent('#hint')).endsWith(' 0%'));
    for (let i = 0; i < 2; i++) {
      await drag(180, 115, 180, 550);
      await page.waitForSelector('#result:not([hidden])');
      if (i === 0) await tap('#compare');
    }
    await compare();
    console.log('Film progress, undo and comparison passed');

    await page.locator('header button').nth(2).tap();
    await tap('#coat');
    await page.locator('#tray button').nth(4).tap();
    async function pen(type, y, force) {
      await client.send('Input.dispatchMouseEvent', {
        type,
        x: 180,
        y,
        pointerType: 'pen',
        force,
        button: type === 'mouseMoved' ? 'none' : 'left',
        buttons: type === 'mouseReleased' ? 0 : 1,
        clickCount: 1,
      });
    }
    await pen('mousePressed', 205, 0.04);
    for (let i = 1; i <= 12; i++)
      await pen('mouseMoved', 205 + i * 10, 0.04 + i * 0.08);
    await pen('mouseReleased', 325, 0);
    const stroke = await glass();
    const widths = await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(
        new Blob([data], { type: 'image/png' }),
      );
      const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext(
        '2d',
      );
      c.drawImage(bitmap, 0, 0);
      return [220, 312].map((y) => {
        const pixels = c.getImageData(45, y - 157, 60, 1).data;
        let count = 0;
        for (let i = 0; i < pixels.length; i += 4)
          if (pixels[i + 2] > pixels[i] + 35) count++;
        return count;
      });
    }, new Uint8Array(stroke));
    console.log('Pen stroke widths in pixels', widths);
    assert(widths[0] > 0 && widths[1] > widths[0] * 1.3);
    await page.touchscreen.tap(155, 265);
    await tap('#undo');
    assert(stroke.equals(await glass()), 'Undo altered pen pressure');
    await tap('#undo');
    await tap('[data-tool=french]');
    await page.locator('#tray button').nth(7).tap();
    await page.touchscreen.tap(180, 220);
    await tap('[data-tool=pearl]');
    await page.touchscreen.tap(180, 300);
    await tap('#finish');
    await tap('#compare');
    await page.locator('#tray button').nth(4).tap();
    await tap('#coat');
    await tap('#finish');
    await compare();
    await tap('#resume');
    await page.keyboard.press('h');
    assert(await page.isHidden('header'));
    await page.touchscreen.tap(30, 250);
    assert(await page.isVisible('header'));
    assert.deepEqual(errors, []);
    console.log('Nail layers, comparison and clean view passed');
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
