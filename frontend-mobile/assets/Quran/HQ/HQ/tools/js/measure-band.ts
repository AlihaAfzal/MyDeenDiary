// Builds the text of each surah's opening band (the row with the surah's name, its bismillah and its ayat and
// ruku counts) and measures it with real text shaping (HarfBuzz) and the app's own font, so the app can size
// it to fit any screen without a layout pass. Stores it in meta.json (surah.band, bismillahEms).
// Run after tools/build_data.py:  node measure-band.ts
import * as hb from 'harfbuzzjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const APP = join(here, '..', '..', 'APPCODE');
const META = join(APP, 'src', 'data', 'meta.json');
const FONT = join(APP, 'assets', 'fonts', 'IndopakNastaleeq.ttf');

// Rukus per surah, as marked in IndoPak mushafs (558 in all).
// prettier-ignore
const RUKUS = [
  1, 40, 20, 24, 16, 20, 24, 10, 16, 11, 10, 12, 6, 7, 6, 16, 12, 12, 6, 8, 7, 10, 6, 9, 6, 11, 7, 9, 7, 6,
  4, 3, 9, 6, 5, 5, 5, 5, 8, 9, 6, 5, 7, 3, 4, 4, 4, 4, 2, 3, 3, 2, 3, 3, 3, 3, 4, 3, 3, 2,
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
];

const URDU_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const urdu = (n: number) => String(n).replace(/\d/g, (d) => URDU_DIGITS[Number(d)]);

const fontData = readFileSync(FONT);
const face = new hb.Face(new hb.Blob(fontData.buffer.slice(fontData.byteOffset, fontData.byteOffset + fontData.byteLength)));
const font = new hb.Font(face);

/** A run of text's advance width in ems. Throws if the font has no glyph for some character. */
function ems(text: string): number {
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  if (buffer.getGlyphInfos().some((g) => g.codepoint === 0)) throw new Error(`missing glyph in "${text}"`);
  return Math.round((buffer.getGlyphPositions().reduce((sum, p) => sum + p.xAdvance, 0) / face.upem) * 1000) / 1000;
}

type Surah = { n: number; arabic: string; place: string; verses: number; band?: unknown };
const meta = JSON.parse(readFileSync(META, 'utf8')) as { bismillah: string[]; surahs: Surah[]; bismillahEms?: number };

if (RUKUS.length !== 114 || RUKUS.reduce((a, b) => a + b, 0) !== 558) throw new Error('ruku table is off');

meta.bismillahEms = ems(meta.bismillah.join(' '));
let widest = 0;
for (const s of meta.surahs) {
  const name = `سُوْرَۃُ ${s.arabic}`;
  const place = s.place === 'makkah' ? 'مَکِّیَّۃٌ' : 'مَدَنِیَّۃٌ';
  const ayat = `اٰیَاتُہَا ${urdu(s.verses)}`;
  const ruku = `رُکُوْعَاتُہَا ${urdu(RUKUS[s.n - 1])}`;
  // [text, width in ems] for each of the four labels.
  // The band's left cartouche holds Makki/Madani and the ayat count on one line.
  const info = `${place}  ۔  ${ayat}`;
  s.band = {
    name: [name, ems(name)],
    place: [place, ems(place)],
    ayat: [ayat, ems(ayat)],
    ruku: [ruku, ems(ruku)],
    info: [info, ems(info)],
  };
  widest = Math.max(widest, ems(name), ems(info));
}
writeFileSync(META, JSON.stringify(meta));
console.log(`bismillah ${meta.bismillahEms} ems; widest band label ${widest} ems`);
