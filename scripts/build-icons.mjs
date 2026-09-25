// Rasterize the shared vector mark at native sizes for browsers, PWA and Chrome.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const svg = await readFile('public/todo.svg', 'utf8');
await writeFile('public/favicon.svg', svg);
const browser = await chromium.launch({ args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [path, size, maskable] of [
    ['public/icon-192.png', 192],
    ['public/icon-512.png', 512],
    ['public/icon-maskable.png', 512, true],
    ['public/apple-touch-icon.png', 180],
    ['extension/icon-16.png', 16],
    ['extension/icon-32.png', 32],
    ['extension/icon-128.png', 128],
  ]) {
    await page.setViewportSize({ width: size, height: size });
    const mark = maskable ? svg.replace('rx="15"', 'rx="0"') : svg;
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block;width:100vw;height:100vh}</style>${mark}`,
    );
    await page.screenshot({ path, omitBackground: true });
  }
} finally {
  await browser.close();
}
