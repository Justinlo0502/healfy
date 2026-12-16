// Rasterises the brand SVGs into docs/brand/png/ with the repo's Playwright
// (Chromium). Run after build-brand.mjs:
//   node docs/brand/export-png.mjs
// SVGs are drawn at the target size (not upscaled), so every PNG is crisp.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, "..", "..", "package.json"));
const { chromium } = require("playwright");

const out = path.join(here, "png");
fs.mkdirSync(out, { recursive: true });

// [source svg, output png, width, height, transparent background?]
const ICON_SIZES = [16, 32, 48, 64, 128, 180, 192, 256, 512, 1024];
const jobs = [
  ...ICON_SIZES.map((n) => ["logo/app-icon.svg", `healfy-icon-${n}.png`, n, n, true]),
  ["logo/app-icon-dark.svg", "healfy-icon-dark-512.png", 512, 512, true],
  ["logo/favicon.svg", "favicon-16.png", 16, 16, true],
  ["logo/favicon.svg", "favicon-32.png", 32, 32, true],
  ["logo/mark.svg", "healfy-mark-512.png", 512, 512, true],
  ["logo/mark-dark.svg", "healfy-mark-dark-512.png", 512, 512, true],
  ["logo/lockup.svg", "healfy-logo.png", null, 192, true],
  ["logo/lockup-dark.svg", "healfy-logo-dark.png", null, 192, true],
  ["cover.svg", "healfy-cover.png", 1280, 640, false],
  ["cover-dark.svg", "healfy-cover-dark.png", 1280, 640, false],
  ["cover.svg", "healfy-cover@2x.png", 2560, 1280, false],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [src, name, w0, h, transparent] of jobs) {
  const svg = fs.readFileSync(path.join(here, src), "utf8");
  const [, vw, vh] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
  const w = w0 ?? Math.round((h * vw) / vh);
  await page.setViewportSize({ width: w, height: h });
  const data = Buffer.from(svg).toString("base64");
  await page.setContent(
    `<html><body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,${data}" width="${w}" height="${h}" style="display:block"></body></html>`,
  );
  await page.waitForFunction(() => document.images[0].complete);
  await page.screenshot({ path: path.join(out, name), omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
  console.log(`png/${name}  ${w}x${h}`);
}
await browser.close();
