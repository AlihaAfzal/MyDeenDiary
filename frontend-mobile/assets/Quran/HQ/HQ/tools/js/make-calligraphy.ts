// Turns the cover's Urdu title (القرآن الکریم) into vector outlines centred on the medallion.
//
// Drawing the title as ordinary text makes its position depend on how each phone lays out the font
// (line boxes, font padding, the system font size). As outlines inside the medallion artwork it is
// placed by its real shape and scales with the artwork, so it is centred on every screen.
//
// Run from HQ/tools/js:  node make-calligraphy.ts
// Writes APPCODE/src/lib/calligraphy.ts, which the cover and make-icons.ts both draw.
import * as hb from 'harfbuzzjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { outlinePoints } from '../../APPCODE/src/lib/emblem.ts';

const here = dirname(fileURLToPath(import.meta.url));
const APP = join(here, '..', '..', 'APPCODE');
const FONT = join(APP, 'assets', 'fonts', 'IndopakNastaleeq.ttf');
const OUT = join(APP, 'src', 'lib', 'calligraphy.ts');

const LINES = ['القرآن', 'الکریم'];
const MAX_FIRST_LINE_WIDTH = 140; // largest ink width tried for the first line, in emblem units
const MIN_FIRST_LINE_WIDTH = 70;
const SECOND_LINE_SCALE = 0.86; // the second line is set this much smaller
const LINE_GAP = 8; // space between the lines' ink, in emblem units
const FIT_OUTLINE = 0.55; // every point must sit inside the medallion outline at this scale

type Cmd = { type: string; values: number[] };
type Pt = [number, number];

const data = readFileSync(FONT);
const face = new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
const font = new hb.Font(face);
const upem = face.upem;

/** Shapes one line and returns its outline commands in ems (y down, pen starting at x = 0). */
function shape(text: string): Cmd[] {
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  const infos = buffer.getGlyphInfos();
  const positions = buffer.getGlyphPositions();
  const out: Cmd[] = [];
  let pen = 0;
  infos.forEach((info, i) => {
    const p = positions[i];
    for (const cmd of font.glyphToJson(info.codepoint)) {
      const values = cmd.values.map((v, k) =>
        k % 2 === 0 ? (v + pen + p.xOffset) / upem : -(v + p.yOffset) / upem,
      );
      out.push({ type: cmd.type, values });
    }
    pen += p.xAdvance;
  });
  return out;
}

/** Points on the outline (curves sampled), for bounds and fit checks. */
function sample(cmds: Cmd[]): Pt[] {
  const pts: Pt[] = [];
  let cur: Pt = [0, 0];
  for (const { type, values: v } of cmds) {
    if (type === 'M' || type === 'L') {
      cur = [v[0], v[1]];
      pts.push(cur);
    } else if (type === 'Q') {
      for (let t = 0.1; t <= 1.001; t += 0.1) {
        const u = 1 - t;
        pts.push([u * u * cur[0] + 2 * u * t * v[0] + t * t * v[2], u * u * cur[1] + 2 * u * t * v[1] + t * t * v[3]]);
      }
      cur = [v[2], v[3]];
    } else if (type === 'C') {
      for (let t = 0.1; t <= 1.001; t += 0.1) {
        const u = 1 - t;
        const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        pts.push([
          k[0] * cur[0] + k[1] * v[0] + k[2] * v[2] + k[3] * v[4],
          k[0] * cur[1] + k[1] * v[1] + k[2] * v[3] + k[3] * v[5],
        ]);
      }
      cur = [v[4], v[5]];
    }
  }
  return pts;
}

const bounds = (pts: Pt[]) => ({
  minX: Math.min(...pts.map((p) => p[0])),
  maxX: Math.max(...pts.map((p) => p[0])),
  minY: Math.min(...pts.map((p) => p[1])),
  maxY: Math.max(...pts.map((p) => p[1])),
});

function inside(point: Pt, polygon: Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const shaped = LINES.map(shape);
const rawBounds = shaped.map((c) => bounds(sample(c)));
const fit = outlinePoints(FIT_OUTLINE);

/**
 * Lays the lines out with the first line's ink `firstWidth` wide: each line's ink centred horizontally,
 * stacked with a fixed gap, the whole block centred on (0, 0).
 */
function layout(firstWidth: number) {
  const size = firstWidth / (rawBounds[0].maxX - rawBounds[0].minX);
  const scales = [size, size * SECOND_LINE_SCALE];
  let top = 0;
  const placed = shaped.map((cmds, i) => {
    const b = rawBounds[i];
    const s = scales[i];
    const dx = -((b.minX + b.maxX) / 2) * s;
    const dy = top - b.minY * s;
    top += (b.maxY - b.minY) * s + LINE_GAP;
    return cmds.map((c) => ({ type: c.type, values: c.values.map((v, k) => (k % 2 === 0 ? v * s + dx : v * s + dy)) }));
  });
  const block = bounds(placed.flatMap(sample));
  const cx = (block.minX + block.maxX) / 2;
  const cy = (block.minY + block.maxY) / 2;
  const cmds = placed.map((line) =>
    line.map((c) => ({ type: c.type, values: c.values.map((v, k) => (k % 2 === 0 ? v - cx : v - cy)) })),
  );
  const points = cmds.flatMap(sample);
  return { cmds, scales, points, outside: points.filter((p) => !inside(p, fit)).length };
}

// The largest size at which everything fits inside the medallion.
let result = layout(MAX_FIRST_LINE_WIDTH);
for (let w = MAX_FIRST_LINE_WIDTH; result.outside > 0 && w > MIN_FIRST_LINE_WIDTH; w -= 2) result = layout(w);
if (result.outside > 0) throw new Error('calligraphy does not fit inside the medallion even at the smallest size');

const r = (n: number) => String(Math.round(n * 10) / 10);
const d = result.cmds.flat().map((c) => c.type + c.values.map(r).join(' ')).join('');
const b = bounds(result.points);
const width = b.maxX - b.minX;
const height = b.maxY - b.minY;
console.log(`block ${width.toFixed(1)} x ${height.toFixed(1)} units, centre (${((b.minX + b.maxX) / 2).toFixed(2)}, ${((b.minY + b.maxY) / 2).toFixed(2)})`);
console.log(`line scales ${result.scales.map((s) => s.toFixed(1)).join(', ')} units per em; all ${result.points.length} points inside the fit outline`);

writeFileSync(
  OUT,
  `// Generated by HQ/tools/js/make-calligraphy.ts: do not edit.
// The cover title (القرآن الکریم) as vector outlines in medallion units, centred on (0, 0).
export const CALLIGRAPHY_PATH =
  '${d}';
export const CALLIGRAPHY_SIZE = { width: ${r(width)}, height: ${r(height)} };
`,
);
console.log(`wrote ${OUT} (${(d.length / 1024).toFixed(1)} KB of path data)`);
