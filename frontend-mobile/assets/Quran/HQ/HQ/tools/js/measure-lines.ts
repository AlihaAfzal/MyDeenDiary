// Measures every ayah line's natural width with real text shaping (HarfBuzz) and the app's own font,
// and stores it in pages.json (line[4], in ems). The reader uses it to pick a large font size and
// to gently shrink just the few lines that would otherwise overflow the page.
// Run after tools/build_data.py:  node measure-lines.ts
import * as hb from 'harfbuzzjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const APP = join(here, '..', '..', 'APPCODE');
const PAGES = join(APP, 'src', 'data', 'pages.json');
const FONT = join(APP, 'assets', 'fonts', 'IndopakNastaleeq.ttf');

type Line = [string, number, number, string[], number, number];

const fontData = readFileSync(FONT);
const face = new hb.Face(new hb.Blob(fontData.buffer.slice(fontData.byteOffset, fontData.byteOffset + fontData.byteLength)));
const font = new hb.Font(face);
const upem = face.upem;

const cache = new Map<string, number>();
/** A word's advance width in ems; each word is drawn as its own Text in the app, so it's shaped alone. */
function wordWidth(word: string): number {
  const hit = cache.get(word);
  if (hit !== undefined) return hit;
  const buffer = new hb.Buffer();
  buffer.addText(word);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  const width = buffer.getGlyphPositions().reduce((sum, p) => sum + p.xAdvance, 0) / upem;
  cache.set(word, width);
  return width;
}

const pages = JSON.parse(readFileSync(PAGES, 'utf8')) as Line[][];
const widths: number[] = [];
for (const page of pages) {
  for (const line of page) {
    if (line[0] !== 'a') continue;
    const w = line[3].reduce((sum, word) => sum + wordWidth(word), 0);
    line[4] = Math.round(w * 1000) / 1000;
    widths.push(line[4]);
  }
}
writeFileSync(PAGES, JSON.stringify(pages));

widths.sort((a, b) => a - b);
const pct = (p: number) => widths[Math.floor((widths.length - 1) * p)].toFixed(2);
console.log(`measured ${widths.length} lines (${cache.size} distinct words)`);
console.log(`width in ems: median ${pct(0.5)}, p90 ${pct(0.9)}, p97 ${pct(0.97)}, max ${pct(1)}`);
