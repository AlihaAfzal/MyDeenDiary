import metaJson from '@/data/meta.json';
import pagesJson from '@/data/pages.json';
import quartersJson from '@/data/quarters.json';

/**
 * One line of a mushaf page, built by HQ/tools/build_data.py and measured by HQ/tools/js/measure-lines.ts:
 * [type, centered, surah, words, width in ems, juz number if a new juz begins on this line (else 0)].
 */
export type LineType = 'a' | 's' | 'b';
export type Line = [type: LineType, centered: 0 | 1, surah: number, words: string[], ems: number, juzStart: number];

export type Surah = {
  n: number;
  name: string;
  translit: string;
  arabic: string;
  place: 'makkah' | 'madinah';
  verses: number;
  order: number;
  page: number;
  /** The labels of the surah's opening band, each as [text, width in ems] (HQ/tools/js/measure-band.ts). */
  band: Record<'name' | 'place' | 'ayat' | 'ruku' | 'info', [text: string, ems: number]>;
};

export type Juz = { n: number; arabic: string; start: string; page: number };

export const FONT_FAMILY = 'IndopakNastaleeq';

/** Customary transliterated names of the 30 paras, by juz number - 1. */
export const JUZ_NAMES = [
  'Alif Lam Meem', 'Sayaqool', 'Tilkal Rusul', 'Lan Tanaloo', 'Wal Mohsanat', 'La Yuhibbullah',
  'Wa Iza Samiu', 'Wa Lau Annana', 'Qalal Malao', 'Wa Alamu', 'Yatazeroon', 'Wa Mamin Daabbah',
  'Wa Ma Ubarrio', 'Rubama', 'Subhanallazi', 'Qal Alam', 'Iqtaraba', 'Qad Aflaha',
  'Wa Qalallazina', 'Amman Khalaq', 'Utlu Ma Oohi', 'Wa Man Yaqnut', 'Wa Mali', 'Faman Azlam',
  'Elahe Yuraddu', 'Ha Meem', 'Qala Fama Khatbukum', 'Qad Sami Allah', 'Tabarakallazi', 'Amma',
];

const pages = pagesJson as unknown as Line[][];
export const PAGE_COUNT: number = metaJson.pageCount;
export const BISMILLAH: string[] = metaJson.bismillah;
/** The bismillah's width on one line, in ems. */
export const BISMILLAH_EMS: number = metaJson.bismillahEms;
export const SURAHS = metaJson.surahs as unknown as Surah[];
export const JUZ = metaJson.juz as Juz[];

export function getPage(page: number): Line[] {
  return pages[page - 1] ?? [];
}

export function clampPage(page: number): number {
  return Math.min(PAGE_COUNT, Math.max(1, Math.round(page)));
}

/** Surah being read on a page: the last surah that starts on or before it. */
export function surahForPage(page: number): Surah {
  let found = SURAHS[0];
  for (const s of SURAHS) {
    if (s.page > page) break;
    found = s;
  }
  return found;
}

export function juzForPage(page: number): Juz {
  let found = JUZ[0];
  for (const j of JUZ) {
    if (j.page > page) break;
    found = j;
  }
  return found;
}

/** Surahs that fall inside a juz (by page range). */
export function surahsInJuz(juz: Juz): Surah[] {
  const end = JUZ[juz.n]?.page ?? PAGE_COUNT + 1;
  const first = surahForPage(juz.page);
  return SURAHS.filter((s) => s.n === first.n || (s.page >= juz.page && s.page < end));
}

/**
 * A ruku that ends on a page, for the sign in the page's margin: the line it ends on (an index into
 * getPage's lines), its number in its surah, how many ayat it holds, and its number in its juz.
 */
export type RukuMark = { line: number; inSurah: number; ayat: number; inJuz: number };

// The text marks an ayah that closes a ruku with U+06E0 before its number, which is one glyph per ayah from
// U+F500 (ayah 1). Six ruku ends are written with a combined glyph instead (sajdah ayat and two others), so
// they are listed here; with them the count is the 558 rukus of IndoPak mushafs.
const AYAH_GLYPH = 0xf500;
const AYAH_GLYPH_END = 0xf61e;
const RUKU_SIGN = '\u06e0';
const OTHER_RUKU_ENDS = new Set(['3:171', '7:206', '16:50', '25:60', '53:62', '96:19']);

let rukuByPage: RukuMark[][] | null = null;

function buildRukus(): RukuMark[][] {
  const out: RukuMark[][] = pages.map(() => []);
  let surah = 0;
  let ayah = 0;
  let lastEnd = 0;
  let inSurah = 0;
  let inJuz = 0;
  pages.forEach((lines, p) =>
    lines.forEach((l, i) => {
      if (l[5] > 0) inJuz = 0;
      if (l[0] === 's') {
        surah = l[2];
        ayah = lastEnd = inSurah = 0;
        return;
      }
      if (l[0] !== 'a') return;
      for (const w of l[3]) {
        // An ayah's number is a word of its own: marks, then the number's glyph.
        const chars = Array.from(w);
        const code = chars[chars.length - 1].codePointAt(0) ?? 0;
        if (chars[0] !== '\u06df' || code < AYAH_GLYPH) continue;
        ayah = code < AYAH_GLYPH_END ? code - AYAH_GLYPH + 1 : ayah + 1;
        if (chars.includes(RUKU_SIGN) || OTHER_RUKU_ENDS.has(`${surah}:${ayah}`)) {
          inSurah += 1;
          inJuz += 1;
          out[p].push({ line: i, inSurah, ayat: ayah - lastEnd, inJuz });
          lastEnd = ayah;
        }
      }
    }),
  );
  return out;
}

/** The rukus that end on a page, top to bottom. */
export function rukusOnPage(page: number): RukuMark[] {
  rukuByPage ??= buildRukus();
  return rukuByPage[page - 1] ?? [];
}

/** Where a para's quarter, half and three-quarter points fall: the line their sign stands beside. */
export type QuarterMark = { line: number; kind: 'rub' | 'nisf' | 'thuluth' };

// Per juz: [page, line] of its ربع, نصف and ثلثہ, lines counted from 1 as printed (src/data/quarters.json). IndoPak
// mushafs place these by their own reckoning, not at the Madani rub' al-hizb, so they were read off the margins of
// a printed 16-line Taj mushaf.
const QUARTER_KINDS = ['rub', 'nisf', 'thuluth'] as const;
let quartersByPage: Map<number, QuarterMark[]> | null = null;

/** The quarter signs on a page, top to bottom. */
export function quartersOnPage(page: number): QuarterMark[] {
  if (!quartersByPage) {
    quartersByPage = new Map();
    for (const row of quartersJson as number[][]) {
      QUARTER_KINDS.forEach((kind, k) => {
        const p = row[2 * k];
        const marks = quartersByPage!.get(p) ?? [];
        marks.push({ line: row[2 * k + 1] - 1, kind });
        quartersByPage!.set(p, marks);
      });
    }
  }
  return quartersByPage.get(page) ?? [];
}
