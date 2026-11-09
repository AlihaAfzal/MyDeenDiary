// Renders the HQ Quran emblem (APPCODE/src/lib/emblem.ts) into the app's icon and splash PNGs.
// Usage (from HQ/tools/js, after `npm install` and make-calligraphy.ts):  node make-icons.ts
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CALLIGRAPHY_PATH } from '../../APPCODE/src/lib/calligraphy.ts';
import { BEADS, cusped, EMBLEM_COLORS as E, finials, outline, palmettes, scallops } from '../../APPCODE/src/lib/emblem.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', '..', 'APPCODE', 'assets', 'images');

/** The medallion with calligraphy, in emblem units around (0, 0). `mono` draws it in one colour. */
function emblem(mono?: string): string {
  const gold = mono ?? E.gold;
  const fill = mono ? 'none' : E.medallion;
  const inner = mono ? 'none' : E.coverMid;
  const text = mono ?? E.goldBright;
  return [
    ...scallops().map((d) => `<circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" fill="${fill}" stroke="${gold}" stroke-width="2"/>`),
    ...finials().map((d) => `<path d="${d}" fill="${fill}" stroke="${gold}" stroke-width="2.2"/>`),
    ...BEADS.map((d) => `<circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" fill="${gold}"/>`),
    `<path d="${outline(1)}" fill="${fill}" stroke="${gold}" stroke-width="4"/>`,
    `<path d="${outline(0.92)}" fill="none" stroke="${gold}" stroke-width="1.6"/>`,
    ...palmettes().map((d) => `<path d="${d}" fill="none" stroke="${gold}" stroke-width="2.2" stroke-linecap="round"/>`),
    `<path d="${cusped(0.62)}" fill="${inner}" stroke="${gold}" stroke-width="2.4"/>`,
    `<path d="${outline(0.55)}" fill="none" stroke="${gold}" stroke-width="1.1"/>`,
    // The title as outlines centred on the medallion (see make-calligraphy.ts), same as on the cover.
    `<path d="${CALLIGRAPHY_PATH}" fill="${text}"/>`,
  ].join('\n');
}

const background = (size: number) => `
  <defs>
    <radialGradient id="leather" cx="50%" cy="45%" r="75%">
      <stop offset="0" stop-color="${E.coverLight}"/>
      <stop offset="0.6" stop-color="${E.coverMid}"/>
      <stop offset="1" stop-color="${E.coverDark}"/>
    </radialGradient>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#leather)"/>`;

/** An SVG of `size`, with the emblem scaled so its 480-unit height fills `fraction` of it. */
function svg(size: number, fraction: number, { bg = false, mono }: { bg?: boolean; mono?: string } = {}): string {
  const scale = (size * fraction) / 480;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    ${bg ? background(size) : ''}
    <g transform="translate(${size / 2} ${size / 2}) scale(${scale})">${emblem(mono)}</g>
  </svg>`;
}

function render(name: string, markup: string, width: number, dir = OUT) {
  const png = new Resvg(markup, { fitTo: { mode: 'width', value: width } }).render().asPng();
  writeFileSync(join(dir, name), png);
  console.log(`${name}  ${width}px  ${(png.length / 1024).toFixed(0)} KB`);
}

/** The Play Store feature graphic: the emblem on the left, the app's name and its Double Tracker line beside it. */
function featureGraphic(): string {
  const w = 1024;
  const h = 500;
  const scale = (h * 0.88) / 480;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <radialGradient id="leather" cx="35%" cy="50%" r="80%">
        <stop offset="0" stop-color="${E.coverLight}"/>
        <stop offset="0.6" stop-color="${E.coverMid}"/>
        <stop offset="1" stop-color="${E.coverDark}"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#leather)"/>
    <rect x="14" y="14" width="${w - 28}" height="${h - 28}" fill="none" stroke="${E.cream}" stroke-width="3"/>
    <rect x="24" y="24" width="${w - 48}" height="${h - 48}" fill="none" stroke="${E.cream}" stroke-width="1.2"/>
    <g transform="translate(270 ${h / 2}) scale(${scale})">${emblem()}</g>
    <g font-family="Georgia, 'Times New Roman', serif" text-anchor="middle">
      <text x="745" y="235" font-size="78" font-style="italic" font-weight="700" fill="${E.cream}">Holy Quran</text>
      <text x="745" y="295" font-size="34" fill="${E.gold}">16 Lines · Double Tracker</text>
      <line x1="590" y1="258" x2="900" y2="258" stroke="${E.gold}" stroke-width="1.5"/>
    </g>
  </svg>`;
}

// App icon: the full cover look on a square (the launcher applies its own mask).
render('icon.png', svg(1024, 0.82, { bg: true }), 1024);
// Android adaptive icon: the emblem kept inside the central safe zone, over a separate background layer.
render('android-icon-foreground.png', svg(1024, 0.6), 1024);
render('android-icon-background.png', `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${background(1024)}</svg>`, 1024);
render('android-icon-monochrome.png', svg(1024, 0.6, { mono: '#FFFFFF' }), 1024);
// Native splash image (shown on a green background before the app's own cover page appears).
render('splash-icon.png', svg(1024, 0.95), 1024);
render('favicon.png', svg(256, 0.9, { bg: true }), 48);

// Google Play store listing graphics (uploaded in the Play Console, not bundled in the app).
const STORE = join(here, '..', '..', 'store');
mkdirSync(STORE, { recursive: true });
render('play-store-icon-512.png', svg(512, 0.82, { bg: true }), 512, STORE);
render('play-store-feature-graphic-1024x500.png', featureGraphic(), 1024, STORE);
