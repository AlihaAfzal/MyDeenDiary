// Prints the Quran font's vertical metrics (hhea and OS/2), in ems: Android sizes a line of text from these.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const buf = readFileSync(join(here, '..', '..', 'APPCODE', 'assets', 'fonts', 'IndopakNastaleeq.ttf'));
const tables = new Map<string, number>();
for (let i = 0; i < buf.readUInt16BE(4); i++) {
  const rec = 12 + i * 16;
  tables.set(buf.toString('latin1', rec, rec + 4), buf.readUInt32BE(rec + 8));
}
const head = tables.get('head')!;
const hhea = tables.get('hhea')!;
const os2 = tables.get('OS/2')!;
const upem = buf.readUInt16BE(head + 18);
const em = (v: number) => (v / upem).toFixed(3);
console.log('upem', upem);
console.log('head yMin/yMax', em(buf.readInt16BE(head + 38)), em(buf.readInt16BE(head + 42)));
console.log('hhea ascent/descent/gap', em(buf.readInt16BE(hhea + 4)), em(buf.readInt16BE(hhea + 6)), em(buf.readInt16BE(hhea + 8)));
console.log('typo asc/desc/gap', em(buf.readInt16BE(os2 + 68)), em(buf.readInt16BE(os2 + 70)), em(buf.readInt16BE(os2 + 72)));
console.log('win asc/desc', em(buf.readUInt16BE(os2 + 74)), em(buf.readUInt16BE(os2 + 76)));
