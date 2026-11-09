// Probe: where the font draws a pause (waqf) mark written after a word as "space + mark".
// Prints, in ems, the word's advance and how far the mark's ink reaches past the word's end (to the left).
import * as hb from 'harfbuzzjs';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FONT = join(here, '..', '..', 'APPCODE', 'assets', 'fonts', 'IndopakNastaleeq.ttf');
const PAGES = join(here, '..', '..', 'APPCODE', 'src', 'data', 'pages.json');
const data = readFileSync(FONT);
const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
const font = new hb.Font(face);
const upem = face.upem;

// Ink extents of a shaped run: [min x, max x] in ems, x growing to the right from the run's start (its left).
function ink(text: string) {
  const b = new hb.Buffer();
  b.addText(text);
  b.guessSegmentProperties();
  hb.shape(font, b);
  const infos = b.getGlyphInfos();
  const pos = b.getGlyphPositions();
  let x = 0;
  let lo = Infinity;
  let hi = -Infinity;
  infos.forEach((g, i) => {
    const e = font.glyphExtents(g.codepoint);
    if (e && e.width !== 0) {
      lo = Math.min(lo, x + pos[i].xOffset + e.xBearing);
      hi = Math.max(hi, x + pos[i].xOffset + e.xBearing + e.width);
    }
    x += pos[i].xAdvance;
  });
  return { adv: x / upem, lo: lo / upem, hi: hi / upem };
}

const pages = JSON.parse(readFileSync(PAGES, 'utf8')) as [string, number, number, string[], number, number][][];
const seen = new Map<string, number>();
let worst = 0;
for (const page of pages)
  for (const line of page)
    for (const w of line[3]) {
      const i = w.indexOf(' ');
      if (i < 0) continue;
      const tail = w.slice(i);
      const r = ink(w);
      // RTL: the run's left edge (x = 0) is the end of the word; ink left of 0 hangs past it.
      const hang = -Math.min(0, r.lo);
      worst = Math.max(worst, hang);
      const key = [...tail].map((c) => c.codePointAt(0)!.toString(16)).join(',');
      seen.set(key, Math.max(seen.get(key) ?? 0, hang));
    }
console.log('worst hang past a word end:', worst.toFixed(3), 'em');
for (const [k, v] of [...seen].sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log(k.padEnd(20), v.toFixed(3));
