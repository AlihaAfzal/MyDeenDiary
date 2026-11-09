import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { COVER_FRAME, OrnateFrame } from '@/components/ornate-frame';
import { CALLIGRAPHY_PATH } from '@/lib/calligraphy';
import { BEADS, cusped, EMBLEM_COLORS as E, finials, outline, palmettes, scallops, wavyRing } from '@/lib/emblem';

// The emblem's full extent in its own units, finials included.
const EMBLEM_W = 360;
const EMBLEM_H = 480;

// A fixed scatter of fine light and dark specks: the grain of the leather cover, tiled.
const GRAIN = Array.from({ length: 90 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return { x: r(1) * 48, y: r(2) * 48, s: 0.5 + r(3) * 1.3, light: r(4) > 0.5 };
});

// Computed once: the medallion's ornament doesn't change with screen size (it's scaled as a group).
const SCALLOPS = scallops();
const FINIALS = finials();
const PALMETTES = palmettes(16);
const RING_A = wavyRing(0.77, 28, 7, 0);
const RING_B = wavyRing(0.77, 28, 7, Math.PI);
const CARTOUCHE = cusped(0.62);

/** The medallion, drawn in emblem units around (0, 0) in one colour scheme. */
function MedallionArt({ line, fill, inner }: { line: string; fill: string; inner: string }) {
  const f = fill;
  return (
    <G>
      {SCALLOPS.map((d, i) => (
        <Circle key={`s${i}`} cx={d.cx} cy={d.cy} r={d.r} fill={f} stroke={line} strokeWidth={1.4} />
      ))}
      {FINIALS.map((d, i) => (
        <Path key={`f${i}`} d={d} fill={f} stroke={line} strokeWidth={1.6} />
      ))}
      {BEADS.map((d, i) => (
        <Circle key={`b${i}`} cx={d.cx} cy={d.cy} r={d.r} fill={line} />
      ))}
      <Path d={outline(1)} fill={f} stroke={line} strokeWidth={3.2} />
      <Path d={outline(0.94)} fill="none" stroke={line} strokeWidth={1.1} />
      <Path d={RING_A} fill="none" stroke={line} strokeWidth={1.5} />
      <Path d={RING_B} fill="none" stroke={line} strokeWidth={1.5} />
      {PALMETTES.map((d, i) => (
        <Path key={`p${i}`} d={d} fill="none" stroke={line} strokeWidth={1.8} strokeLinecap="round" />
      ))}
      <Path d={outline(0.67)} fill="none" stroke={line} strokeWidth={1} />
      <Path d={CARTOUCHE} fill={inner} stroke={line} strokeWidth={2} />
      <Path d={outline(0.55)} fill="none" stroke={line} strokeWidth={0.8} />
    </G>
  );
}

/** The medallion, embossed: a dark shadow down-right and a pale highlight up-left underneath. */
export function Medallion() {
  return (
    <G>
      <G transform="translate(3 3.5)">
        <MedallionArt line="#00000070" fill="#00000030" inner="#00000030" />
      </G>
      <G transform="translate(-1.2 -1.2)">
        <MedallionArt line="#FFFFFF55" fill="#00000000" inner="#00000000" />
      </G>
      <MedallionArt line={E.gold} fill={E.medallion} inner={E.coverMid} />
    </G>
  );
}

/**
 * The title, القرآن الکریم, as gold outlines in medallion units. It is generated centred on (0, 0) by
 * tools/js/make-calligraphy.ts, so it sits in the middle of the medallion at any size and on any phone,
 * whatever the system font or font size: it is a shape, not text.
 */
function Calligraphy() {
  return (
    <G>
      <G transform="translate(2.2 2.8)">
        <Path d={CALLIGRAPHY_PATH} fill="#00000066" />
      </G>
      <G transform="translate(1.2 1.5)">
        <Path d={CALLIGRAPHY_PATH} fill="#7A5A14" />
      </G>
      <Path d={CALLIGRAPHY_PATH} fill={E.goldBright} />
    </G>
  );
}

/** The app's cover page, shown on launch (and from Settings) like the cover of a printed mushaf. */
export default function Cover() {
  // The cover art fills the safe area, measured (the window size on some Android phones doesn't match
  // the real screen); dark green fills behind the status and navigation bars, as on a printed cover.
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
  };
  const { width, height } = size;
  const scale = Math.min((width * 0.84) / EMBLEM_W, (height * 0.6) / EMBLEM_H);
  const cx = width / 2;
  const cy = height * 0.47;
  const frameEdge = COVER_FRAME.outer + COVER_FRAME.band;

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: E.coverDark }]}>
      <StatusBar style="light" />
      <View
        style={{ position: 'absolute', left: 0, right: 0, top: insets.top, bottom: insets.bottom }}
        onLayout={onLayout}>
      {width > 0 ? (
        <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id="leather" cx="50%" cy="46%" r="80%">
                <Stop offset="0" stopColor={E.coverLight} />
                <Stop offset="0.55" stopColor={E.coverMid} />
                <Stop offset="1" stopColor={E.coverDark} />
              </RadialGradient>
              <Pattern id="grain" x="0" y="0" width="48" height="48" patternUnits="userSpaceOnUse">
                {GRAIN.map((g, i) => (
                  <Circle key={i} cx={g.x} cy={g.y} r={g.s} fill={g.light ? '#FFFFFF' : '#000000'} opacity={g.light ? 0.08 : 0.14} />
                ))}
              </Pattern>
            </Defs>
            <Rect x={0} y={0} width={width} height={height} fill="url(#leather)" />
            <Rect x={0} y={0} width={width} height={height} fill="url(#grain)" />
            <G transform={`translate(${cx} ${cy}) scale(${scale})`}>
              <Medallion />
              <Calligraphy />
            </G>
          </Svg>
          <OrnateFrame width={width} height={height} color={E.cream} shadow="#00000099" highlight="#FFFFFF40" dims={COVER_FRAME} />

          <View pointerEvents="none" style={[styles.brand, { bottom: frameEdge + 44 }]}>
            <View style={styles.plaque}>
              {/* Fixed size: the plaque must not grow or shift with the phone's font-size setting. */}
              <Text allowFontScaling={false} style={styles.brandText}>
                Holy Quran
              </Text>
            </View>
          </View>
        </>
      ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  plaque: {
    borderWidth: 1,
    borderColor: '#E8D18A99',
    borderRadius: 4,
    paddingHorizontal: 24,
    paddingVertical: 4,
    backgroundColor: '#0000002E',
  },
  brandText: {
    color: E.cream,
    fontSize: 24,
    fontStyle: 'italic',
    fontWeight: '700',
    fontFamily: 'serif',
    letterSpacing: 1,
    textShadowColor: '#00000099',
    textShadowOffset: { width: 1, height: 1.5 },
    textShadowRadius: 2,
  },
});
