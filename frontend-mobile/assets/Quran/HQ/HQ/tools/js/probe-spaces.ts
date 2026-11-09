// Probe: which space characters does the Quran font itself contain, and how wide are they?
import * as hb from 'harfbuzzjs';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FONT = join(here, '..', '..', 'APPCODE', 'assets', 'fonts', 'IndopakNastaleeq.ttf');
const data = readFileSync(FONT);
const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
const font = new hb.Font(face);
const upem = face.upem;

const candidates: [string, number][] = [
  ['space U+0020', 0x20], ['no-break U+00A0', 0xa0], ['en quad U+2000', 0x2000], ['em quad U+2001', 0x2001],
  ['en space U+2002', 0x2002], ['em space U+2003', 0x2003], ['3-per-em U+2004', 0x2004], ['4-per-em U+2005', 0x2005],
  ['6-per-em U+2006', 0x2006], ['figure U+2007', 0x2007], ['punct U+2008', 0x2008], ['thin U+2009', 0x2009],
  ['hair U+200A', 0x200a], ['ZWSP U+200B', 0x200b], ['ZWNJ U+200C', 0x200c], ['tatweel U+0640', 0x640],
];
for (const [name, cp] of candidates) {
  const gid = font.nominalGlyph(cp);
  if (!gid) { console.log(name.padEnd(20), 'NOT in the font'); continue; }
  const b = new hb.Buffer();
  b.addText(String.fromCodePoint(cp));
  b.guessSegmentProperties();
  hb.shape(font, b);
  const adv = b.getGlyphPositions().reduce((s, p) => s + p.xAdvance, 0) / upem;
  console.log(name.padEnd(20), `glyph ${gid}`, `advance ${adv.toFixed(3)} em`);
}
