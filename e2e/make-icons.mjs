// Renders the app icons from src/app/icon.svg (it needs a browser, which is why it
// lives with the e2e tools). Run from e2e/: node make-icons.mjs
//
// - public/icons/icon-{192,512}.png: the logo as-is, rounded tile, transparent corners
// - public/icons/icon-maskable-512.png: full-bleed background, shapes shrunk into the
//   circle Android keeps when it crops icons to its own shape
// - src/app/apple-icon.png (180): full-bleed, since iOS fills transparent corners with
//   black and rounds the corners itself. Next serves it as the apple-touch-icon.
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const root = new URL("../", import.meta.url);
const svg = fs.readFileSync(new URL("src/app/icon.svg", root), "utf8");
const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
// the shapes only, without the outlined tile
const shapes = inner.replace(/<rect x="2"[^>]*\/>/, "");
const background = svg.match(/<rect x="2"[^>]*fill="([^"]+)"/)[1];

const fullBleed = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="${background}"/>
  <g transform="translate(32.75 32.75) scale(${scale}) translate(-32.75 -32.75)">${shapes}</g>
</svg>`;

const outputs = [
  { file: "public/icons/icon-192.png", size: 192, svg },
  { file: "public/icons/icon-512.png", size: 512, svg },
  { file: "public/icons/icon-maskable-512.png", size: 512, svg: fullBleed(0.8) },
  { file: "src/app/apple-icon.png", size: 180, svg: fullBleed(1) },
];

const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const page = await browser.newPage();
for (const { file, size, svg } of outputs) {
  await page.setViewport({ width: size, height: size });
  const sized = svg.replace("<svg ", `<svg width="${size}" height="${size}" `);
  await page.setContent(`<html><body style="margin:0;background:transparent">${sized}</body></html>`);
  await page.screenshot({ path: new URL(file, root).pathname, omitBackground: true });
  console.log("wrote", file);
}
await browser.close();
