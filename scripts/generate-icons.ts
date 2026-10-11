// Rasterize the in-app SVG so installed app icons cannot drift from the logo.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const source = await readFile(
  new URL('../public/favicon.svg', import.meta.url),
  'utf8',
);
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE_PATH,
});
try {
  const page = await browser.newPage();
  async function render(size: number, maskable = false) {
    const svg = maskable
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#141414"/><g transform="translate(8.8 8.8) scale(.56)">${source.replace(/<svg[^>]*>|<\/svg>/g, '')}</g></svg>`
      : source;
    const bytes = await page.evaluate(
      async ({ svg, size }) => {
        const url = URL.createObjectURL(
          new Blob([svg], { type: 'image/svg+xml' }),
        );
        try {
          const image = new Image();
          image.src = url;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = size;
          canvas.getContext('2d')!.drawImage(image, 0, 0, size, size);
          const blob = await new Promise<Blob>((resolve) =>
            canvas.toBlob((blob) => resolve(blob!), 'image/png'),
          );
          return Array.from(new Uint8Array(await blob.arrayBuffer()));
        } finally {
          URL.revokeObjectURL(url);
        }
      },
      { svg, size },
    );
    return Buffer.from(bytes);
  }

  for (const [name, size, maskable] of [
    ['icon-192.png', 192, false],
    ['icon-512.png', 512, false],
    ['icon-maskable.png', 512, true],
    ['apple-touch-icon.png', 180, true],
  ] as const) {
    await writeFile(
      new URL('../public/' + name, import.meta.url),
      await render(size, maskable),
    );
  }

  // PNG-backed ICO entries support Chromium and Windows taskbar shortcuts.
  const sizes = [16, 32, 48];
  const images = await Promise.all(sizes.map((size) => render(size)));
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  images.forEach((png, index) => {
    const entry = 6 + index * 16;
    header[entry] = header[entry + 1] = sizes[index];
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  await writeFile(
    new URL('../public/favicon.ico', import.meta.url),
    Buffer.concat([header, ...images]),
  );
} finally {
  await browser.close();
}
