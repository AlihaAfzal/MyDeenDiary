import { memo, useRef, useState, type ReactNode } from 'react';
import { I18nManager, Platform, StyleSheet, Text, View } from 'react-native';

import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';

import {
  BISMILLAH,
  BISMILLAH_EMS,
  FONT_FAMILY,
  getPage,
  PAGE_COUNT,
  juzForPage,
  quartersOnPage,
  rukusOnPage,
  SURAHS,
  surahForPage,
  type Line,
  type QuarterMark,
  type RukuMark,
} from '@/lib/quran';
import type { PageColors } from '@/lib/theme';

const LINES_PER_PAGE = 16;
// Words run right-to-left; flip the row unless the whole app is already laid out RTL.
const RTL_ROW = I18nManager.isRTL ? 'row' : 'row-reverse';

const URDU_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
/** Page and surah numbers in the Eastern Arabic (Urdu) digits used in IndoPak mushafs. */
export const toUrduDigits = (n: number) => String(n).replace(/\d/g, (d) => URDU_DIGITS[Number(d)]);

// Lines are measured in ems (tools/js/measure-lines.ts). This size lets ~95% of lines fill the width;
// the few longer ones shrink just enough to fit, keeping room for this much space between words.
const BASE_EMS = 16.9;
const MIN_GAP_EMS = 0.12;
// The Quran font's space character is this many ems wide (measured with HarfBuzz: tools/js/probe-spaces.ts).
const SPACE_EM = 0.295;
// Lines are fitted to this much of the page width, so rounding in a phone's text engine can never push a line
// past the edge and clip its last word.
const FIT = 0.996;
// Spare room on each side of a line's text box, in px.
const ROOM = 12;
// Clear space between a line's text and the frame (or a para box's border) on each side, in px.
const PAD_X = 3;
// A pause mark written after a word (as "space + mark") is drawn past the word's end, in the gap before the
// next word, and with a normal gap it lands on that word's first letter. The gap after such a word gets this
// much more room, in ems. Browsers place the mark as HarfBuzz does, at most 0.43 em out
// (tools/js/probe-pause-marks.ts); Android draws it about 0.7 em out (measured on a phone).
const HANG_EMS = Platform.OS === 'web' ? 0.44 : 0.6;
const NO_FIXES: Record<number, number> = {};

// Space on each side taken by the page margin and the double frame (2 + 2 gap + 1 + 1 padding).
const MARGIN = 1;
const FRAME = 2 + 2 + 1 + 1;
// The same frame from top to bottom (no padding there): the rows start this far below the frame's edge.
const FRAME_Y = 2 + 2 + 1;
// The margin beside the frame (on the right) where a ruku's sign stands level with the line it ends on.
const GUTTER = 16;
// The ruku sign's text box: three short lines, with room for the font's tall glyphs.
const RUKU_H = 62;
// A quarter sign's word, turned to run down the margin: its length there, and its text box across (tall enough
// for the font's glyphs, which Android would otherwise cut off).
const QUARTER_H = 46;
const QUARTER_BOX = 35;
// The strip above the frame (surah, page number, juz). Tall enough for its text's whole glyphs (2 em).
const HEADER = 36;

type Props = {
  page: number;
  width: number;
  height: number;
  colors: PageColors;
  textScale: number;
};

function MushafPage({ page, width, height, colors, textScale }: Props) {
  const innerW = width - 2 * (MARGIN + FRAME) - GUTTER;
  const bodyH = height - 2 * (MARGIN + FRAME) - HEADER;
  const all = getPage(page);
  // The row each of the page's lines is drawn in (a line carried in the band above shares the band's row).
  const rowOf: number[] = [];
  // A bismillah line right under a surah's band is written inside the band instead (its middle cartouche), so
  // every band is one line and the ayat start straight after it. The page's remaining rows share its height.
  const centres: Record<number, BandCentre> = {};
  const lines: Line[] = [];
  all.forEach((l, i) => {
    const prev = all[i - 1];
    // Carried in the band above: a bismillah line, or Al-Fatihah's first ayah (which is its bismillah).
    if (prev?.[0] === 's' && (l[0] === 'b' || (prev[2] === 1 && l[0] === 'a'))) {
      rowOf[i] = lines.length - 1;
      return;
    }
    rowOf[i] = lines.length;
    if (l[0] === 's') centres[lines.length] = bandCentre(l[2], all[i + 1]);
    lines.push(l);
  });
  const merged = all.length - lines.length;
  // The first pages (Al-Fatihah, the start of Al-Baqarah) and the last page get a design of their own.
  const layout = page <= 2 || page === PAGE_COUNT ? featureLayout(lines, innerW, bodyH) : null;
  const lineH = layout ? layout.rowH : bodyH / (LINES_PER_PAGE - merged);
  const textW = layout ? layout.textW : innerW;
  // The font's glyphs reach 1.9 em top to bottom, so a line's text never grows past about half its row, even
  // at a larger text size: any taller and its marks run into the lines above and below (and Android cuts
  // off the tops of the letters).
  const fontSize = Math.min(lineH / LINE_EMS, (layout ? layout.fontSize : (innerW - 2 * PAD_X) / BASE_EMS) * textScale);
  const surah = surahForPage(page);
  const juz = juzForPage(page);

  // A phone's text engine can place glyphs a little differently from the font's ideal widths. Each justified
  // line reports how wide it really came out and gets its gaps corrected, at most twice and only if it's off.
  const sig = `${width}x${height}x${textScale}`;
  const [fixes, setFixes] = useState<{ sig: string; map: Record<number, number> }>({ sig, map: NO_FIXES });
  const tries = useRef<Record<string, number>>({});
  const report = (index: number, measured: number, target: number) => {
    const error = measured - target;
    const key = `${sig}:${index}`;
    if (Math.abs(error) < 0.75 || (tries.current[key] ?? 0) >= 2) return;
    tries.current[key] = (tries.current[key] ?? 0) + 1;
    setFixes((f) => {
      const map = f.sig === sig ? f.map : NO_FIXES;
      return { sig, map: { ...map, [index]: (map[index] ?? 0) + error } };
    });
  };
  const fixMap = fixes.sig === sig ? fixes.map : NO_FIXES;

  const ink: Ink = { fontFamily: FONT_FAMILY, color: colors.ink };

  // Every page's rows (the feature pages' panel too) are centred in the frame, so a row's place is known.
  const rowsTop = FRAME_Y + (height - 2 * MARGIN - HEADER - 2 * FRAME_Y - lines.length * lineH) / 2;
  const pageRukus = rukusOnPage(page);
  const rukus = pageRukus.map((r) => (
    <RukuSign key={r.line} mark={r} top={rowsTop + rowOf[r.line] * lineH} height={lineH} ink={ink} />
  ));
  // A quarter sign stands level with its line; where a ruku sign is there already it sits just above that sign
  // (below it on a page's first line), as the printed mushaf stacks them.
  const quarters = quartersOnPage(page).map((q) => {
    const row = rowOf[q.line];
    const mid = rowsTop + row * lineH + lineH / 2;
    const shared = pageRukus.some((r) => rowOf[r.line] === row);
    const offset = (RUKU_H + QUARTER_H) / 2 - 6;
    const centre = !shared ? mid : row > 0 ? mid - offset : mid + offset;
    return <QuarterSign key={q.kind} kind={q.kind} centre={centre} ink={ink} />;
  });
  const header = { ...ink, fontSize: 17, lineHeight: HEADER };

  // Every page's lines, the feature pages' too, go through the same one-text-per-line renderer (proven on
  // phones); the feature pages only set it narrower, with their own row height and type size.
  const body = lines.map((line, i) =>
    line[0] === 's' ? (
      <SurahBand
        key={i}
        surahNo={line[2]}
        centre={centres[i] ?? null}
        width={textW}
        height={lineH}
        ink={ink}
        colors={colors}
      />
    ) : (
      <View key={i} style={{ width: textW, alignSelf: 'center' }}>
        <PageLine
          line={line}
          height={lineH}
          width={textW}
          fontSize={fontSize}
          ink={ink}
          colors={colors}
          ruled={!layout && i < lines.length - 1}
          fix={fixMap[i] ?? 0}
          // Web has no text-layout event; phones do.
          onWidth={Platform.OS === 'web' ? undefined : (measured, target) => report(i, measured, target)}
        />
      </View>
    ),
  );

  return (
    <View style={{ width, height, padding: MARGIN, backgroundColor: colors.paper }}>
      <View style={[styles.header, { height: HEADER, flexDirection: RTL_ROW }]}>
        <Text allowFontScaling={false} style={[styles.glyphs, header, styles.headerSide]}>
          {`${surah.arabic} ${toUrduDigits(surah.n)}`}
        </Text>
        <Text allowFontScaling={false} style={[styles.glyphs, header, { fontSize: 20 }]}>
          {toUrduDigits(page)}
        </Text>
        <Text allowFontScaling={false} style={[styles.glyphs, header, styles.headerSide, { textAlign: 'left' }]}>
          {`${juz.arabic} ${toUrduDigits(juz.n)}`}
        </Text>
      </View>
      <View style={{ flex: 1, flexDirection: RTL_ROW }}>
        {/* Above the frame, so the sign's edges may overlap it. */}
        <View style={{ width: GUTTER, zIndex: 1 }}>
          {rukus}
          {quarters}
        </View>
        <View style={[styles.outerFrame, { borderColor: colors.frame }]}>
          <View style={[styles.innerFrame, { borderColor: colors.frame }]}>
            {layout ? (
              <View style={[styles.feature, { width: layout.frameW, height: layout.frameH }]}>
                <FeatureFrame width={layout.frameW} height={layout.frameH} colors={colors} />
                {body}
              </View>
            ) : (
              body
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

// The text has no shadow: the soft same-colour shadow that once thickened its strokes blurred their edges.
type Ink = { fontFamily: string; color: string };

/**
 * The ruku sign in the margin, level with the line where a ruku ends, as in IndoPak mushafs: an ع with the
 * ruku's number in its surah above, the number of its ayat inside, and its number in the para below.
 */
function RukuSign({ mark, top, height, ink }: { mark: RukuMark; top: number; height: number; ink: Ink }) {
  // One text view for the whole sign: Android cuts off glyphs outside a text view's box, and this font's
  // glyphs reach far above and below their line, so small separate boxes lose parts of their digits.
  return (
    <Text
      allowFontScaling={false}
      style={[styles.glyphs, ink, styles.ruku, { top: top + (height - RUKU_H) / 2, height: RUKU_H }]}>
      {`${toUrduDigits(mark.inSurah)}\n`}
      <Text style={styles.rukuAin}>ع</Text>
      {/* The ayat count sits in the open side of the ع. */}
      <Text style={styles.rukuAyat}>{toUrduDigits(mark.ayat)}</Text>
      {`\n${toUrduDigits(mark.inJuz)}`}
    </Text>
  );
}

const QUARTER_LABELS: Record<QuarterMark['kind'], string> = { rub: 'الربع', nisf: 'النصف', thuluth: 'الثلثة' };

/**
 * A para's quarter (الربع), half (النصف) or three-quarter (الثلثة) point in the margin, written down the margin as
 * in the printed mushaf: the word turned a quarter-turn anticlockwise, so it reads from the top.
 */
function QuarterSign({ kind, centre, ink }: { kind: QuarterMark['kind']; centre: number; ink: Ink }) {
  // The holder spans the margin and centres the word, which then turns about its own centre.
  return (
    <View style={[styles.quarterHolder, { top: centre - QUARTER_H / 2, height: QUARTER_H }]}>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={[styles.glyphs, ink, styles.quarter, { width: QUARTER_H, height: QUARTER_BOX }]}>
        {QUARTER_LABELS[kind]}
      </Text>
    </View>
  );
}

function PageLine({
  line,
  height,
  width,
  fontSize,
  ink,
  colors,
  ruled,
  fix,
  onWidth,
}: {
  line: Line;
  height: number;
  width: number;
  fontSize: number;
  ink: Ink;
  colors: PageColors;
  ruled: boolean;
  /** Px this line came out too wide (+) or too narrow (-) when measured; taken off the word gaps. */
  fix: number;
  /** Reports how wide the line really laid out, against the width it was aiming for. */
  onWidth?: (measured: number, target: number) => void;
}) {
  const [type, centered, , words, ems, juzStart] = line;
  const rule = ruled ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.frame } : null;
  const shown = type === 'b' ? BISMILLAH : words;
  const isCentered = type === 'b' || centered === 1;
  const usable = (width - 2 * PAD_X) * FIT;
  // Words followed by a pause mark (written "space + mark") need room for the mark past their end.
  const hangs = shown.map((w) => w.includes(' '));
  const hangEms = HANG_EMS * hangs.filter(Boolean).length;

  // Shrink only lines too long for the page at the common size (with a little space between words).
  let size = fontSize;
  if (!isCentered) {
    const needed = ((ems || 0) + hangEms + MIN_GAP_EMS * Math.max(0, shown.length - 1)) * fontSize;
    if (needed > usable) size = fontSize * (usable / needed);
  }
  // A mark after the line's last word hangs into the line's end: the text is set that much short of it.
  const endHang = hangs[hangs.length - 1] ? HANG_EMS * size : 0;
  // The gap between words, in px: centred lines use a natural gap; justified lines share out what's left,
  // so every word gap on the line is equal and the line is exactly as wide as the page.
  const justified = !isCentered && shown.length > 1;
  const gap = justified ? (usable - ((ems || 0) + hangEms) * size - fix) / (shown.length - 1) : size * 0.35;

  // The whole line is ONE text view, with gaps exactly `gap` wide (plus room for a pause mark before a gap).
  // (A text view per word was ~170 views a page, which froze phones for seconds.)
  const parts: ReactNode[] = [];
  shown.forEach((w, i) => {
    if (i > 0) parts.push(...gapParts(i, gap + (hangs[i - 1] ? HANG_EMS * size : 0), size));
    parts.push(w);
  });

  // The row holds the ruled line (or, where a new para opens, its shaded box). The text sits inside it,
  // reaching ROOM px past both sides and centred on the row, so a line that comes out a pixel or two too
  // wide spills harmlessly instead of wrapping and losing its last word. (Absolutely positioned, so every
  // layout engine, phone or browser, treats it the same way.)
  return (
    <View
      style={[
        { height },
        // Para boxes mark a new para inside the book; juz 1 is the book's opening and has none.
        juzStart > 1 ? [styles.juzOpening, { borderColor: colors.frame, backgroundColor: colors.band }] : rule,
      ]}>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        onTextLayout={
          justified && onWidth
            ? (e) => onWidth(e.nativeEvent.lines.reduce((m, l) => Math.max(m, l.width), 0), usable - endHang)
            : undefined
        }
        style={[
          styles.glyphs,
          ink,
          styles.lineText,
          // maxWidth overrides the web's default of 100%, which would cut the spare room off again.
          // The box starts endHang further in on the left (where the line ends), so the text centred in it
          // leaves the last word's pause mark that much room.
          { fontSize: size, lineHeight: height, left: endHang - ROOM, right: -ROOM, maxWidth: width + ROOM * 2 - endHang },
        ]}>
        {parts}
      </Text>
    </View>
  );
}

/**
 * The space between two words, exactly `gap` px wide, as text pieces for one line.
 *
 * Phones: whole spaces at the line's own size, plus one smaller space for the remainder. Android skips
 * letter-spacing inside Arabic-script text (it would break the letters' joins), and a space set in a bigger
 * size enlarges the line box and pushes the words down out of their row, so neither can be used there.
 * Web: one space widened with letter-spacing (browsers apply it, and they collapse runs of spaces).
 * There is always at least one space character, so the words on either side never join up.
 */
function gapParts(key: number, gap: number, size: number): ReactNode[] {
  const spaceW = size * SPACE_EM;
  if (Platform.OS === 'web') {
    return [
      <Text key={key} style={{ letterSpacing: gap - spaceW }}>
        {' '}
      </Text>,
    ];
  }
  const whole = Math.max(0, Math.floor(gap / spaceW));
  const rest = gap - whole * spaceW;
  const out: ReactNode[] = [];
  if (whole > 0) out.push(' '.repeat(whole));
  if (whole === 0 || rest > 0.2) {
    out.push(
      <Text key={key} style={{ fontSize: Math.max(rest, 0.5) / SPACE_EM }}>
        {' '}
      </Text>,
    );
  }
  return out;
}

/** What a surah band's middle cartouche holds: its text and that text's width in ems, or null for a star. */
type BandCentre = [text: string, ems: number] | null;

/**
 * Every surah's band carries the bismillah in the middle, except At-Tawbah's (which has none: a star).
 * Al-Fatihah's bismillah is its first ayah, so the band carries that ayah line itself, with its ayah marker,
 * in place of the line below it.
 */
function bandCentre(surahNo: number, next: Line | undefined): BandCentre {
  if (surahNo === 9) return null;
  if (surahNo === 1 && next?.[0] === 'a') return [next[3].join(' '), next[4] + SPACE_EM * (next[3].length - 1)];
  return [BISMILLAH.join(' '), BISMILLAH_EMS];
}

// A line's row is at least this many ems of its text tall. The font's glyphs reach from -0.70 to +1.21 em
// (tools/js/probe-metrics.ts); a phone's text engine cuts off whatever pokes out of a shorter row.
const LINE_EMS = 1.92;
// The feature pages' text block: its share of the page's height, and the width of its ornamental border.
const FEATURE_HEIGHT = 0.6;
const FEATURE_BORDER = 14;

/**
 * The first pages (Al-Fatihah, the start of Al-Baqarah) and the last page are set apart as in a printed mushaf:
 * their few lines sit in an ornamental panel 60% of the page's height, centred on the page, with larger type.
 * Only the sizes differ: the lines are drawn exactly like every other page's.
 */
function featureLayout(lines: Line[], width: number, height: number) {
  const frameW = width * 0.94;
  const frameH = height * FEATURE_HEIGHT;
  const textW = frameW - 2 * FEATURE_BORDER - 8;
  const rowH = (frameH - 2 * FEATURE_BORDER - 8) / lines.length;
  // The widest justified line, with a little space between its words, sets the type size.
  const widest = Math.max(
    1,
    ...lines.filter((l) => l[0] === 'a').map((l) => l[4] + MIN_GAP_EMS * 2 * (l[3].length - 1)),
    BISMILLAH_EMS,
  );
  const fontSize = Math.min((textW * FIT) / widest, rowH / LINE_EMS);
  return { frameW, frameH, textW, rowH, fontSize };
}

/** The feature pages' panel border: a patterned band between double rules, with a star in each corner square. */
function FeatureFrame({ width, height, colors }: { width: number; height: number; colors: PageColors }) {
  const b = FEATURE_BORDER;
  const corners = [
    [0, 0],
    [width - b, 0],
    [0, height - b],
    [width - b, height - b],
  ];
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id="feature-band" width={8} height={8} patternUnits="userSpaceOnUse">
          <Path d="M0 4L4 0L8 4L4 8Z" fill="none" stroke={colors.frame} strokeOpacity={0.45} strokeWidth={0.7} />
          <Circle cx={4} cy={4} r={0.9} fill={colors.frame} fillOpacity={0.5} />
        </Pattern>
      </Defs>
      <Path
        d={`M0 0H${width}V${height}H0Z M${b} ${b}V${height - b}H${width - b}V${b}Z`}
        fill={colors.band}
        fillRule="evenodd"
      />
      <Path
        d={`M0 0H${width}V${height}H0Z M${b} ${b}V${height - b}H${width - b}V${b}Z`}
        fill="url(#feature-band)"
        fillRule="evenodd"
      />
      <Rect x={0.75} y={0.75} width={width - 1.5} height={height - 1.5} fill="none" stroke={colors.frame} strokeWidth={1.5} />
      <Rect x={3} y={3} width={width - 6} height={height - 6} fill="none" stroke={colors.frame} strokeWidth={0.5} />
      <Rect x={b} y={b} width={width - 2 * b} height={height - 2 * b} fill="none" stroke={colors.frame} strokeWidth={1.2} />
      <Rect
        x={b - 3}
        y={b - 3}
        width={width - 2 * b + 6}
        height={height - 2 * b + 6}
        fill="none"
        stroke={colors.frame}
        strokeWidth={0.5}
      />
      {corners.map(([x, y]) => (
        <G key={`${x}-${y}`}>
          <Rect x={x} y={y} width={b} height={b} fill={colors.paper} stroke={colors.frame} strokeWidth={1} />
          <Path d={star(x + b / 2, y + b / 2, b * 0.36)} fill="none" stroke={colors.frame} strokeWidth={0.8} />
        </G>
      ))}
      {[
        [width / 2, b / 2],
        [width / 2, height - b / 2],
      ].map(([x, y]) => (
        <Path key={y} d={star(x, y, b * 0.42)} fill={colors.paper} stroke={colors.frame} strokeWidth={0.8} />
      ))}
    </Svg>
  );
}

/** An eight-pointed star (two overlapping squares) of radius r around (cx, cy). */
function star(cx: number, cy: number, r: number): string {
  const d = r * Math.SQRT1_2;
  return (
    `M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z` +
    `M${cx - d} ${cy - d}H${cx + d}V${cy + d}H${cx - d}Z`
  );
}

/** A cartouche: a rectangle whose corners are cut by quarter circles, as on the surah bands of IndoPak mushafs. */
function cartouche(x: number, y: number, w: number, h: number, r: number): string {
  return (
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 0 ${x + w} ${y + r}V${y + h - r}` +
    `A${r} ${r} 0 0 0 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 0 ${x} ${y + h - r}` +
    `V${y + r}A${r} ${r} 0 0 0 ${x + r} ${y}Z`
  );
}

/**
 * The band that opens every surah, after the 16-line Taj mushaf: a patterned band holding three cartouches.
 * Each holds one line. Right: the surah's name. Middle: the bismillah (see bandCentre; a star for At-Tawbah).
 * Left: Makki/Madani and the ayat count. The cartouches are page-white
 * (black at night) with the text in full black (white), so the band reads as clearly as the page.
 */
// Phones draw these labels a little narrower than HarfBuzz measures them, so they can fill almost all of it.
const BAND_FILL = 0.96;
function SurahBand({
  surahNo,
  centre,
  width,
  height,
  ink,
  colors,
}: {
  surahNo: number;
  centre: BandCentre;
  width: number;
  height: number;
  ink: Ink;
  colors: PageColors;
}) {
  const s = SURAHS[surahNo - 1];
  if (!s) return <View style={{ height }} />;

  const H = height - 1;
  const pad = 2;
  const gap = 4;
  const cy = pad + 1;
  const ch = H - 2 * cy;
  const r = Math.min(ch * 0.18, 5);
  const b = s.band;

  // Each cartouche is as wide as its one line of text needs, all three at one size: the largest that fits
  // the band (text fills BAND_FILL of its cartouche, leaving slack for a phone's own text measuring).
  const avail = width - 2 * pad - 2 * gap;
  const edge = 2 * r + 4;
  // Without a bismillah the middle cartouche holds only a small star.
  const midEms = centre ? centre[1] : 0;
  const numberW = ch * 1.6;
  const ems = b.name[1] + b.info[1] + midEms;
  const room = avail - 2 * edge - (centre ? edge : numberW);
  // The font's glyphs reach about 1.9 em top to bottom; at more than half the cartouche's height Android
  // would cut their tops off.
  const size = Math.min((room * BAND_FILL) / ems, ch * 0.5);
  const need = (e: number) => (e * size) / BAND_FILL + edge;
  const spare = (avail - need(b.name[1]) - need(b.info[1]) - (centre ? need(midEms) : numberW)) / 3;
  const rightW = need(b.name[1]) + spare;
  const leftW = need(b.info[1]) + spare;
  const midW = avail - rightW - leftW;
  const xLeft = pad;
  const xMid = pad + leftW + gap;
  const xRight = xMid + midW + gap;

  // Each label's text box is wider than its cartouche (and centred on it), so a phone that measures the
  // text a little wider than HarfBuzz did can never wrap it onto a second line or cut it short.
  const label = [styles.glyphs, ink, styles.label, { fontSize: size, lineHeight: ch, width: width / 2 }];

  const pattern = `band-${surahNo}`;
  const box = (x: number, w: number) => ({ left: x, top: cy, width: w, height: ch });

  return (
    <View style={{ width, height, justifyContent: 'center' }}>
      <View style={{ width, height: H }}>
        <Svg width={width} height={H} style={StyleSheet.absoluteFill}>
          <Defs>
            <Pattern id={pattern} width={8} height={8} patternUnits="userSpaceOnUse">
              <Path d="M0 4L4 0L8 4L4 8Z" fill="none" stroke={colors.frame} strokeOpacity={0.4} strokeWidth={0.7} />
              <Circle cx={4} cy={4} r={0.9} fill={colors.frame} fillOpacity={0.45} />
            </Pattern>
          </Defs>
          <Rect x={0.75} y={0.75} width={width - 1.5} height={H - 1.5} fill={colors.band} />
          <Rect x={0.75} y={0.75} width={width - 1.5} height={H - 1.5} fill={`url(#${pattern})`} />
          <Rect x={0.75} y={0.75} width={width - 1.5} height={H - 1.5} fill="none" stroke={colors.frame} strokeWidth={1.5} />
          {[
            [xLeft, leftW],
            [xMid, midW],
            [xRight, rightW],
          ].map(([x, w]) => (
            <G key={x}>
              <Path d={cartouche(x, cy, w, ch, r)} fill={colors.paper} stroke={colors.frame} strokeWidth={1.2} />
              <Path
                d={cartouche(x + 2.2, cy + 2.2, w - 4.4, ch - 4.4, Math.max(1, r - 2.2))}
                fill="none"
                stroke={colors.frame}
                strokeWidth={0.5}
              />
            </G>
          ))}
          {centre ? null : (
            <G>
              <Path d={star(xMid + midW / 2, H / 2, ch * 0.36)} fill="none" stroke={colors.frame} strokeWidth={1} />
              <Circle cx={xMid + midW / 2} cy={H / 2} r={ch * 0.09} fill={colors.frame} />
            </G>
          )}
        </Svg>
        <View style={[styles.cell, box(xRight, rightW)]}>
          <Text allowFontScaling={false} numberOfLines={1} style={label}>
            {b.name[0]}
          </Text>
        </View>
        {centre ? (
          <View style={[styles.cell, box(xMid, midW)]}>
            <Text allowFontScaling={false} numberOfLines={1} style={label}>
              {centre[0]}
            </Text>
          </View>
        ) : null}
        <View style={[styles.cell, box(xLeft, leftW)]}>
          <Text allowFontScaling={false} numberOfLines={1} style={label}>
            {b.info[0]}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  headerSide: { flex: 1, textAlign: 'right' },
  outerFrame: { flex: 1, borderWidth: 2, padding: 2 },
  innerFrame: { flex: 1, borderWidth: 1, paddingHorizontal: 1, justifyContent: 'center' },
  lineText: { position: 'absolute', top: 0, bottom: 0, textAlign: 'center' },
  glyphs: { includeFontPadding: false, textAlignVertical: 'center' },
  juzOpening: { borderWidth: 1.5, borderRadius: 3 },
  label: { textAlign: 'center' },
  feature: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  // This font draws its digits small, so they need a large size to read.
  ruku: { position: 'absolute', left: -6, right: -6, fontSize: 17, lineHeight: 20, textAlign: 'center' },
  rukuAin: { fontSize: 24 },
  rukuAyat: { fontSize: 15 },
  quarterHolder: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  quarter: { fontSize: 18, lineHeight: QUARTER_BOX, textAlign: 'center', transform: [{ rotate: '-90deg' }] },
});

export default memo(MushafPage);
