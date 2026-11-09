import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

/**
 * The ornamental frame: an arabesque border band (vines with spiral curls, leaves and beads)
 * between two rails, rosette blocks in the corners and crests at the middle of each edge.
 * Drawn entirely in code, so it scales to any screen and recolours for light screens or the cover.
 */

/** Room the frame takes on each side; content inside a FramedScreen starts this far in. */
export const FRAME_INSET = 50;

/** Proportions of a frame. The screens use a light one; the cover a wide, dense, embossed one. */
export type FrameDims = {
  outer: number; // gap from the screen edge to the outer rail
  band: number; // height of the vine band between the rails
  tile: number; // target length of one vine repeat
  double: boolean; // a second vine interlaced with the first
  crest: number; // size of the crests at the middle of the top and bottom edges
  sideCrests: boolean; // crests at the middle of the left and right edges too
};

export const SCREEN_FRAME: FrameDims = { outer: 6, band: 22, tile: 40, double: false, crest: 0.65, sideCrests: true };
// No side crests on the cover: they would reach in and touch the medallion's side points.
export const COVER_FRAME: FrameDims = { outer: 8, band: 38, tile: 56, double: true, crest: 1.05, sideCrests: false };

type Pt = [number, number];
type Edge = 'top' | 'bottom' | 'left' | 'right';

/** Maps a point in band space (u along the edge, v across it, 0 at the outer rail) to the screen. */
function mapper(edge: Edge, w: number, h: number, start: number, o: number) {
  switch (edge) {
    case 'top':
      return ([u, v]: Pt): Pt => [start + u, o + v];
    case 'bottom':
      return ([u, v]: Pt): Pt => [start + u, h - o - v];
    case 'left':
      return ([u, v]: Pt): Pt => [o + v, start + u];
    case 'right':
      return ([u, v]: Pt): Pt => [w - o - v, start + u];
  }
}

const f = (n: number) => Math.round(n * 10) / 10;

/**
 * One repeat of a vine in band space starting at u = 0. `flip` mirrors it across the band, which
 * makes the second vine of a double band cross the first at every half-repeat.
 */
function vineTile(L: number, B: number, at: (p: Pt) => Pt, u0: number, flip: boolean) {
  const m = B / 2;
  const a = B * 0.32;
  const P = (u: number, v: number) => at([u0 + u, flip ? B - v : v]);
  const s = (p: Pt) => `${f(p[0])} ${f(p[1])}`;
  // The vine: one full S-wave per repeat.
  let stroke = `M${s(P(0, m))} C${s(P(L * 0.2, m - a * 1.4))} ${s(P(L * 0.3, m - a * 1.4))} ${s(P(L * 0.5, m))} `;
  stroke += `C${s(P(L * 0.7, m + a * 1.4))} ${s(P(L * 0.8, m + a * 1.4))} ${s(P(L, m))} `;
  // A spiral curl springing from each hump, curling back toward the vine.
  stroke += `M${s(P(L * 0.34, m - a * 0.95))} C${s(P(L * 0.42, m - a * 2.1))} ${s(P(L * 0.6, m - a * 1.2))} ${s(P(L * 0.5, m - a * 0.5))} `;
  stroke += `C${s(P(L * 0.45, m - a * 0.2))} ${s(P(L * 0.4, m - a * 0.6))} ${s(P(L * 0.45, m - a * 0.8))} `;
  stroke += `M${s(P(L * 0.84, m + a * 0.95))} C${s(P(L * 0.92, m + a * 2.1))} ${s(P(L * 1.1, m + a * 1.2))} ${s(P(L, m + a * 0.5))} `;
  stroke += `C${s(P(L * 0.95, m + a * 0.2))} ${s(P(L * 0.9, m + a * 0.6))} ${s(P(L * 0.95, m + a * 0.8))} `;
  // Leaves: a teardrop pointing back along each hump.
  const leaf = (cu: number, cv: number, dir: number) =>
    `M${s(P(cu, cv))} C${s(P(cu - L * 0.08, cv + dir * a * 0.9))} ${s(P(cu - L * 0.2, cv + dir * a * 0.4))} ${s(P(cu - L * 0.22, cv))} ` +
    `C${s(P(cu - L * 0.16, cv - dir * a * 0.25))} ${s(P(cu - L * 0.06, cv - dir * a * 0.2))} ${s(P(cu, cv))} Z `;
  const leaves = leaf(L * 0.24, m - a * 0.75, 1) + leaf(L * 0.74, m + a * 0.75, -1);
  const dots: Pt[] = [P(L * 0.12, m + a * 0.6), P(L * 0.62, m - a * 0.6)];
  return { stroke, leaves, dots };
}

/** The vine band along one edge, between `start` and `end` (screen units along that edge). */
function band(edge: Edge, w: number, h: number, start: number, end: number, d: FrameDims) {
  const len = end - start;
  const n = Math.max(1, Math.round(len / d.tile));
  const L = len / n;
  const at = mapper(edge, w, h, start, d.outer);
  let stroke = '';
  let leaves = '';
  const dots: Pt[] = [];
  for (const flip of d.double ? [false, true] : [false]) {
    for (let i = 0; i < n; i++) {
      const t = vineTile(L, d.band, at, i * L, flip);
      stroke += t.stroke;
      leaves += t.leaves;
      dots.push(...t.dots);
    }
  }
  return { stroke, leaves, dots };
}

// Small shapes as path data, so hundreds of beads and petals become a single <Path> (much cheaper
// for Android to create than one SVG element each).
const circleD = (x: number, y: number, r: number) =>
  `M${f(x - r)} ${f(y)} a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0 `;

function ellipseD(cx: number, cy: number, rx: number, ry: number, deg: number) {
  const t = (deg * Math.PI) / 180;
  const dx = rx * Math.cos(t);
  const dy = rx * Math.sin(t);
  const arc = `A${f(rx)} ${f(ry)} ${f(deg)} 1 0`;
  return `M${f(cx + dx)} ${f(cy + dy)} ${arc} ${f(cx - dx)} ${f(cy - dy)} ${arc} ${f(cx + dx)} ${f(cy + dy)} Z `;
}

/** A corner rosette's petals and centre, as filled path data, centred on (cx, cy). */
function rosetteFill(cx: number, cy: number, r: number) {
  let d = '';
  const ring = (count: number, at: number, rx: number, ry: number, offset: number) => {
    for (let k = 0; k < count; k++) {
      const ang = (k * 360) / count + offset;
      const rad = (ang * Math.PI) / 180;
      d += ellipseD(cx + Math.cos(rad) * r * at, cy + Math.sin(rad) * r * at, r * rx, r * ry, ang);
    }
  };
  ring(12, 0.62, 0.3, 0.12, 0);
  ring(12, 0.62, 0.16, 0.06, 15);
  return d + circleD(cx, cy, r * 0.13);
}

/** A corner rosette's rings, drawn as strokes. */
function Rosette({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  return (
    <G>
      <Circle cx={cx} cy={cy} r={r} stroke={color} strokeWidth={1.4} fill="none" />
      <Circle cx={cx} cy={cy} r={r * 0.86} stroke={color} strokeWidth={0.7} fill="none" />
      <Circle cx={cx} cy={cy} r={r * 0.3} stroke={color} strokeWidth={1.2} fill="none" />
    </G>
  );
}

/** A crest (onion arch with curls) breaking inward from the middle of an edge, drawn pointing down at (0, 0). */
function Crest({ color }: { color: string }) {
  return (
    <G>
      <Path d="M-34 0 C-34 18 -10 22 0 40 C10 22 34 18 34 0" stroke={color} strokeWidth={1.8} fill="none" />
      <Path d="M-22 0 C-22 12 -6 15 0 28 C6 15 22 12 22 0" stroke={color} strokeWidth={1.1} fill="none" />
      <Path d="M-10 0 C-10 7 -3 9 0 16 C3 9 10 7 10 0" fill={color} />
      <Circle cx={0} cy={45} r={2.6} fill={color} />
      <Path d="M-34 0 C-46 4 -54 14 -46 20 C-41 24 -36 18 -40 15" stroke={color} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Path d="M34 0 C46 4 54 14 46 20 C41 24 36 18 40 15" stroke={color} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </G>
  );
}

/** All of a frame's vines, and all its filled shapes (leaves, beads, rosette petals), as two paths. */
function frameGeometry(w: number, h: number, d: FrameDims) {
  const o = d.outer;
  const c = o + d.band; // the corner blocks are band-sized squares, inside the rails
  const r = d.band / 2;
  const bead = d.band > 30 ? 1.8 : 1.3;
  let vines = '';
  let fills = '';
  for (const b of [
    band('top', w, h, c, w - c, d),
    band('bottom', w, h, c, w - c, d),
    band('left', w, h, c, h - c, d),
    band('right', w, h, c, h - c, d),
  ]) {
    vines += b.stroke;
    fills += b.leaves + b.dots.map(([x, y]) => circleD(x, y, bead)).join('');
  }
  const corners: Pt[] = [
    [o + r, o + r],
    [w - o - r, o + r],
    [o + r, h - o - r],
    [w - o - r, h - o - r],
  ];
  for (const [x, y] of corners) fills += rosetteFill(x, y, r - 1.5);
  return { o, c, r, vines, fills, corners };
}

type Geometry = ReturnType<typeof frameGeometry>;

function FrameArt({ w, h, color, d, g }: { w: number; h: number; color: string; d: FrameDims; g: Geometry }) {
  const { o, c, r } = g;
  return (
    <G>
      {/* Rails: a doubled outer rail, the inner rail, and a fine line just inside the band. */}
      <Rect x={o} y={o} width={w - o * 2} height={h - o * 2} stroke={color} strokeWidth={2} fill="none" />
      <Rect x={o + 3} y={o + 3} width={w - (o + 3) * 2} height={h - (o + 3) * 2} stroke={color} strokeWidth={0.7} fill="none" />
      <Rect x={c} y={c} width={w - c * 2} height={h - c * 2} stroke={color} strokeWidth={1.8} fill="none" />
      <Rect x={c + 5} y={c + 5} width={w - (c + 5) * 2} height={h - (c + 5) * 2} rx={8} stroke={color} strokeWidth={0.8} fill="none" />
      <Path d={g.vines} stroke={color} strokeWidth={d.band > 30 ? 1.7 : 1.3} fill="none" strokeLinecap="round" />
      <Path d={g.fills} fill={color} />
      {g.corners.map(([x, y], i) => (
        <Rosette key={i} cx={x} cy={y} r={r - 1.5} color={color} />
      ))}
      <G transform={`translate(${w / 2} ${c}) scale(${d.crest})`}>
        <Crest color={color} />
      </G>
      <G transform={`translate(${w / 2} ${h - c}) scale(${d.crest} ${-d.crest})`}>
        <Crest color={color} />
      </G>
      {d.sideCrests ? (
        <>
          <G transform={`translate(${c} ${h / 2}) rotate(-90) scale(${d.crest * 0.77})`}>
            <Crest color={color} />
          </G>
          <G transform={`translate(${w - c} ${h / 2}) rotate(90) scale(${d.crest * 0.77})`}>
            <Crest color={color} />
          </G>
        </>
      ) : null}
    </G>
  );
}

/**
 * The frame at a given size. `shadow` and `highlight` emboss it: the same art drawn twice more
 * underneath, offset down-right in the shadow colour and up-left in the highlight colour.
 */
export function OrnateFrame({
  width,
  height,
  color,
  shadow,
  highlight,
  dims = SCREEN_FRAME,
}: {
  width: number;
  height: number;
  color: string;
  shadow?: string;
  highlight?: string;
  dims?: FrameDims;
}) {
  // Built once per size and shared by the shadow, highlight and main layers.
  const g = useMemo(() => (width > 0 && height > 0 ? frameGeometry(width, height, dims) : null), [width, height, dims]);
  if (!g) return null;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      {shadow ? (
        <G transform="translate(1.6 2)">
          <FrameArt w={width} h={height} color={shadow} d={dims} g={g} />
        </G>
      ) : null}
      {highlight ? (
        <G transform="translate(-0.8 -0.8)">
          <FrameArt w={width} h={height} color={highlight} d={dims} g={g} />
        </G>
      ) : null}
      <FrameArt w={width} h={height} color={color} d={dims} g={g} />
    </Svg>
  );
}

/** A screen body inside the ornamental frame, as on the home, index and settings screens. */
export function FramedScreen({
  children,
  color,
  background,
  style,
}: {
  children: ReactNode;
  color: string;
  background: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  // The frame stops above the system navigation buttons; the background carries on beneath them.
  const { bottom } = useSafeAreaInsets();
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
  };
  return (
    <View style={[{ flex: 1, backgroundColor: background, paddingBottom: bottom }, style]}>
      <View style={{ flex: 1 }} onLayout={onLayout}>
        <OrnateFrame width={size.width} height={size.height} color={color} shadow="#0000001F" />
        <View style={styles.inner}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { flex: 1, marginHorizontal: FRAME_INSET - 8, marginTop: FRAME_INSET, marginBottom: FRAME_INSET },
});
