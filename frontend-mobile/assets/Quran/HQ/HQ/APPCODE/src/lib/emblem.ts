/**
 * Geometry of the Holy Quran emblem: a lozenge medallion with a scalloped edge and finials,
 * centred on (0, 0) and about 340 units tall. Plain functions with no imports, so both the app
 * (cover screen) and HQ/tools/make-icons.ts (app icon PNGs) draw exactly the same shape.
 */

type Pt = [number, number];

// The outline is four cubic curves, from the top tip clockwise round to it again.
// The sides bulge outward (control points pulled wide) so it reads as a medallion, not a plain diamond.
const SEGMENTS: [Pt, Pt, Pt, Pt][] = [
  [[0, -170], [18, -112], [138, -92], [130, 0]],
  [[130, 0], [138, 92], [18, 112], [0, 170]],
  [[0, 170], [-18, 112], [-138, 92], [-130, 0]],
  [[-130, 0], [-138, -92], [-18, -112], [0, -170]],
];

const fmt = (n: number) => Math.round(n * 100) / 100;

/** The medallion outline at a given scale, as SVG path data. */
export function outline(scale = 1): string {
  const p = (pt: Pt) => `${fmt(pt[0] * scale)} ${fmt(pt[1] * scale)}`;
  const [first] = SEGMENTS[0];
  return `M${p(first)} ` + SEGMENTS.map(([, c1, c2, end]) => `C${p(c1)} ${p(c2)} ${p(end)}`).join(' ') + ' Z';
}

function bezier([a, b, c, d]: [Pt, Pt, Pt, Pt], t: number): Pt {
  const u = 1 - t;
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]];
}

/** Small circles running round the outside of the outline: the scalloped edge. */
export function scallops(scale = 1.06, perSegment = 11, r = 7): { cx: number; cy: number; r: number }[] {
  const dots: { cx: number; cy: number; r: number }[] = [];
  for (const seg of SEGMENTS) {
    for (let i = 1; i < perSegment; i++) {
      const [x, y] = bezier(seg, i / perSegment);
      dots.push({ cx: fmt(x * scale), cy: fmt(y * scale), r });
    }
  }
  return dots;
}

/** Finials beyond the four tips: a spire with a bead above and below, a fleuron at each side. */
export function finials(): string[] {
  // A flame shape: swelling out from the base, then drawing in to a fine point.
  const spire = (dir: 1 | -1) =>
    `M-12 ${-180 * dir} C-24 ${-196 * dir} -6 ${-208 * dir} 0 ${-228 * dir} C6 ${-208 * dir} 24 ${-196 * dir} 12 ${-180 * dir} Z`;
  const fleuron = (dir: 1 | -1) =>
    `M${140 * dir} -12 C${156 * dir} -22 ${168 * dir} -14 ${176 * dir} 0 C${168 * dir} 14 ${156 * dir} 22 ${140 * dir} 12 C${148 * dir} 4 ${148 * dir} -4 ${140 * dir} -12 Z`;
  return [spire(1), spire(-1), fleuron(1), fleuron(-1)];
}

/** Beads at the very ends of the spires. */
export const BEADS = [
  { cx: 0, cy: -234, r: 6 },
  { cx: 0, cy: 234, r: 6 },
];

/** Leaf petals laid along the outline (at `scale`), each turned to follow the edge. */
export function petals(scale = 0.76, perSegment = 7): { cx: number; cy: number; rx: number; ry: number; angle: number }[] {
  const out: { cx: number; cy: number; rx: number; ry: number; angle: number }[] = [];
  for (const seg of SEGMENTS) {
    for (let i = 0; i < perSegment; i++) {
      const t = (i + 0.5) / perSegment;
      const [x, y] = bezier(seg, t);
      const [x2, y2] = bezier(seg, Math.min(1, t + 0.01));
      const angle = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI;
      out.push({ cx: fmt(x * scale), cy: fmt(y * scale), rx: 8, ry: 3.2, angle: fmt(angle) });
    }
  }
  return out;
}

/** The outline at `scale` traced as a row of small outward arches: a cusped cartouche border. */
export function cusped(scale = 0.62, perSegment = 9, bump = 7): string {
  const pts: Pt[] = [];
  for (const seg of SEGMENTS) {
    for (let i = 0; i < perSegment; i++) {
      const [x, y] = bezier(seg, i / perSegment);
      pts.push([x * scale, y * scale]);
    }
  }
  let d = `M${fmt(pts[0][0])} ${fmt(pts[0][1])} `;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const mx = (p[0] + q[0]) / 2;
    const my = (p[1] + q[1]) / 2;
    // Push the control point away from the centre to bulge each arch outward.
    const len = Math.hypot(mx, my) || 1;
    d += `Q${fmt(mx + (mx / len) * bump)} ${fmt(my + (my / len) * bump)} ${fmt(q[0])} ${fmt(q[1])} `;
  }
  return d + 'Z';
}

/**
 * Eight split palmettes (two curling half-leaves) ringed around the centre, each pointing outward,
 * set on an ellipse that follows the medallion's tall shape. Path data, one string per palmette.
 */
export function palmettes(count = 8): string[] {
  const out: string[] = [];
  for (let k = 0; k < count; k++) {
    // Sit each palmette on the outline itself (scaled into the band), at the tips and mid-sides.
    const seg = SEGMENTS[Math.floor(k / (count / 4)) % 4];
    const [ox, oy] = bezier(seg, (k % (count / 4)) / (count / 4));
    const cx = ox * 0.77;
    const cy = oy * 0.77;
    const rot = (Math.atan2(cy, cx) * 180) / Math.PI + 90;
    // Drawn pointing up (toward -y) around (0, 0), then rotated to face outward and moved into place.
    const shape = [
      'M0 10 C-14 6 -18 -8 -8 -16 C-3 -20 3 -14 -2 -10 C-6 -7 -4 -2 0 -4',
      'M0 10 C14 6 18 -8 8 -16 C3 -20 -3 -14 2 -10 C6 -7 4 -2 0 -4',
      'M0 -4 L0 -22',
    ];
    const r = (rot * Math.PI) / 180;
    const k2 = 0.8; // palmette size
    const tx = (x: number, y: number): string =>
      `${fmt(cx + k2 * (x * Math.cos(r) - y * Math.sin(r)))} ${fmt(cy + k2 * (x * Math.sin(r) + y * Math.cos(r)))}`;
    // Transform each coordinate pair of the shape into place.
    const moved = shape.map((d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_m, x, y) => tx(Number(x), Number(y))));
    out.push(moved.join(' '));
  }
  return out;
}

/**
 * A vine running round the medallion band: the outline at `scale`, waved in and out `waves` times.
 * Two of these half a wave apart (`phase` 0 and Math.PI) cross each other, like an interlaced chain.
 */
export function wavyRing(scale = 0.77, waves = 24, amp = 6, phase = 0): string {
  const steps = 240;
  const pts: Pt[] = [];
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const seg = SEGMENTS[Math.min(3, Math.floor(t * 4))];
    const [x, y] = bezier(seg, (t * 4) % 1);
    const len = Math.hypot(x, y) || 1;
    const wobble = amp * Math.sin(t * waves * Math.PI * 2 + phase);
    pts.push([x * scale + (x / len) * wobble, y * scale + (y / len) * wobble]);
  }
  return `M${pts.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join(' L')} Z`;
}

/** Points along the medallion outline at `scale`, in order: used to check that artwork fits inside it. */
export function outlinePoints(scale = 1, perSegment = 60): Pt[] {
  const pts: Pt[] = [];
  for (const seg of SEGMENTS) {
    for (let i = 0; i < perSegment; i++) {
      const [x, y] = bezier(seg, i / perSegment);
      pts.push([x * scale, y * scale]);
    }
  }
  return pts;
}

export const EMBLEM_COLORS = {
  coverDark: '#0B3B14',
  coverMid: '#1B5E20',
  coverLight: '#2E7D32',
  medallion: '#3F7F50',
  gold: '#E8D18A',
  goldBright: '#F6E7A8',
  cream: '#EFE6C8',
};
