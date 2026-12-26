// All test builds are served in-memory. No development server, real accounts
// or external assets are needed for the browser checks.
const { chromium } = require('playwright');
const { readFile } = require('node:fs/promises');

function launch() {
  return chromium.launch({
    executablePath: process.env.PEACH_CHROME || undefined,
    args: process.env.PEACH_SOFTWARE ? ['--enable-unsafe-swiftshader'] : [],
  });
}

const gamePath = '/games/peach-studio/';
const localURL = 'http://localhost' + gamePath;
async function serve(page, files) {
  const index = gamePath + 'index.html';
  if (!files) {
    const html = await readFile('dist' + index);
    files = new Map([[index, html]]);
    for (const match of html
      .toString()
      .matchAll(/"(\/assets\/[\w.-]+\.(?:js|css))"/g)) {
      files.set(match[1], await readFile('dist' + match[1]));
    }
  }
  await page.route('**/*', (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== 'http://localhost') return route.abort();
    const body = files.get(pathname === gamePath ? index : pathname);
    if (!body) return route.abort();
    const contentType =
      pathname === gamePath
        ? 'text/html; charset=utf-8'
        : pathname.endsWith('.css')
          ? 'text/css'
          : 'text/javascript';
    return route.fulfill({ body, contentType });
  });
}
module.exports = { launch, serve, localURL };
