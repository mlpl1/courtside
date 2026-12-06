// Draws the app icon (a volleyball on the board's dark ink) and the README header, and writes them as files.
// Run: node scripts/icons.mjs   -> src/app/public/icon*.{svg,png}, apple-touch-icon.png and docs/img/readme-*.png
// The PNGs are committed: Playwright's Chromium rasterises them here, so the build needs no image tool.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pub = path.join(root, 'src', 'app', 'public');
const img = path.join(root, 'docs', 'img');

// colours from src/styles.css: --board (ink), --r-s (setter yellow), --r-oh (hitter blue)
const INK = '#101820',
  WHITE = '#ffffff',
  YELLOW = '#ffc933',
  BLUE = '#2468d2';

// The ball, on a 512 x 512 canvas. Three seams run from a junction point a little above and left of the centre
// to the rim; each is an arc of a circle of radius RHO. The three strips beside a seam are arcs of the same
// circle with a larger radius, so they run parallel to it and end at the next seam and at the rim.
const C = 256,
  R = 172, // inside the maskable safe zone, a circle of radius 205 (40% of 512)
  J = [C - 16, C - 20],
  RHO = 1.25 * R,
  STEP = 0.34 * R, // strip width
  SEAM = 7;
const TH = [-100, 20, 140]; // where the seams meet the rim, in degrees (0 = right, clockwise)
const STRIPS = [
  [BLUE, YELLOW, BLUE], // top group, nearest its trailing seam first
  [WHITE, WHITE, WHITE], // bottom group
  [YELLOW, BLUE, YELLOW] // left group
];
const rad = a => (a * Math.PI) / 180,
  f = n => n.toFixed(1);
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const rim = a => [C + R * Math.cos(rad(a)), C + R * Math.sin(rad(a))];

const seams = TH.map(a => {
  const P = rim(a),
    M = [(J[0] + P[0]) / 2, (J[1] + P[1]) / 2],
    h = dist(J, P) / 2,
    d = Math.sqrt(RHO * RHO - h * h);
  let n = [-(P[1] - J[1]) / (2 * h), (P[0] - J[0]) / (2 * h)];
  const bulge = [Math.cos(rad(a - 90)), Math.sin(rad(a - 90))]; // bowed anticlockwise, so the strips sit on its outer side
  if (n[0] * bulge[0] + n[1] * bulge[1] < 0) n = [-n[0], -n[1]];
  const O = [M[0] - d * n[0], M[1] - d * n[1]];
  const cross = (J[0] - O[0]) * (P[1] - O[1]) - (J[1] - O[1]) * (P[0] - O[0]);
  return { P, O, sweep: cross > 0 ? 1 : 0 };
});
const seamPath = s => `M${f(J[0])} ${f(J[1])}A${f(RHO)} ${f(RHO)} 0 0 ${s.sweep} ${f(s.P[0])} ${f(s.P[1])}`;
// the panel group between seam k and the next one, clockwise
const group = k => {
  const s = seams[k],
    t = seams[(k + 1) % 3];
  return `${seamPath(s)}A${R} ${R} 0 0 1 ${f(t.P[0])} ${f(t.P[1])}A${f(RHO)} ${f(RHO)} 0 0 ${1 - t.sweep} ${f(J[0])} ${f(J[1])}Z`;
};
const ring = (O, r, colour, w) => `<circle cx="${f(O[0])}" cy="${f(O[1])}" r="${f(r)}" fill="none" stroke="${colour}" stroke-width="${f(w)}"/>`;

function ballMarkup(id) {
  let defs = '',
    body = '';
  for (let k = 0; k < 3; k++) {
    const t = seams[(k + 1) % 3],
      [c0, c1, c2] = STRIPS[k];
    defs += `<clipPath id="${id}g${k}"><path d="${group(k)}"/></clipPath>`;
    body += `<g clip-path="url(#${id}g${k})"><path d="${group(k)}" fill="${c2}"/>`;
    body += ring(t.O, RHO + STEP * 0.5, c0, STEP + 1) + ring(t.O, RHO + STEP * 1.5, c1, STEP + 1);
    body += ring(t.O, RHO + STEP, INK, SEAM * 0.8) + ring(t.O, RHO + STEP * 2, INK, SEAM * 0.8) + '</g>';
  }
  for (const s of seams) body += `<path d="${seamPath(s)}" fill="none" stroke="${INK}" stroke-width="${SEAM}" stroke-linecap="round"/>`;
  // shade: a crescent on the lower right, away from the light
  const r2 = R * 1.04;
  defs += `<clipPath id="${id}ball"><circle cx="${C}" cy="${C}" r="${R}"/></clipPath>`;
  body +=
    `<g clip-path="url(#${id}ball)"><path fill-rule="evenodd" fill="${INK}" opacity=".14" d="M${C - R} ${C}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z` +
    `M${f(C - 26 - r2)} ${C - 30}a${f(r2)} ${f(r2)} 0 1 0 ${f(2 * r2)} 0a${f(r2)} ${f(r2)} 0 1 0 ${f(-2 * r2)} 0Z"/></g>`;
  return { defs, body };
}

// rounded: corners cut to the 22% radius launchers and tabs use; otherwise the ink fills the square (maskable, iOS)
export function iconSvg({ rounded = false, size = 512, id = 'i' } = {}) {
  const { defs, body } = ballMarkup(id);
  const bg = rounded ? `<rect width="512" height="512" rx="112" fill="${INK}"/>` : `<rect width="512" height="512" fill="${INK}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512"><title>Courtside</title><defs>${defs}</defs>${bg}${body}</svg>`;
}

// The README header: "courtside" in Titillium Web Bold, the app icon on its right. One for each GitHub theme.
function headerHtml(fg) {
  const font = fs
    .readFileSync(path.join(root, 'node_modules', '@fontsource', 'titillium-web', 'files', 'titillium-web-latin-700-normal.woff2'))
    .toString('base64');
  return `<!DOCTYPE html><html><head><style>
@font-face { font-family: T; font-weight: 700; src: url(data:font/woff2;base64,${font}) format('woff2'); }
html, body { margin: 0; background: transparent; }
#h { display: inline-flex; align-items: center; gap: 30px; padding: 8px 4px; }
#h span { font: 700 104px/1 T; color: ${fg}; letter-spacing: -1.5px; padding-bottom: 10px; }
</style></head><body><div id="h"><span>courtside</span>${iconSvg({ rounded: true, size: 124, id: 'h' })}</div></body></html>`;
}

fs.mkdirSync(pub, { recursive: true });
fs.mkdirSync(img, { recursive: true });
fs.writeFileSync(path.join(pub, 'icon.svg'), iconSvg({ rounded: true }) + '\n');

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage();
async function png(svg, size, file) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!DOCTYPE html><html><body style="margin:0">${svg.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`)}</body></html>`
  );
  await page.screenshot({ path: file, omitBackground: true });
}
await png(iconSvg({ rounded: true }), 192, path.join(pub, 'icon-192.png'));
await png(iconSvg({ rounded: true }), 512, path.join(pub, 'icon-512.png'));
await png(iconSvg(), 512, path.join(pub, 'icon-maskable-512.png'));
await png(iconSvg(), 180, path.join(pub, 'apple-touch-icon.png')); // iOS rounds the corners itself

const wide = await browser.newPage({ deviceScaleFactor: 2 });
for (const [theme, fg] of [
  ['light', INK],
  ['dark', '#e8edf2'] // --fg in the dark palette
]) {
  await wide.setContent(headerHtml(fg));
  await wide.evaluate(() => document.fonts.ready);
  await wide.locator('#h').screenshot({ path: path.join(img, `readme-${theme}.png`), omitBackground: true });
}
await browser.close();
console.log('icons written to src/app/public/ and docs/img/');
