import { useMemo, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

// Width of the soft shadow the turning page casts on the page underneath, in px.
const SHADOW = 22;

/**
 * Wraps one page of the reader's horizontal list so pages turn like a book's instead of sliding side by side.
 *
 * The page you're on lifts off with your finger and the next page lies still underneath it, as in a printed
 * book. The turning page casts a soft shadow along its edge onto the page below, and the page below is a
 * little darker while it's still covered. Later items in the list draw on top, and the list runs from the
 * last page to the first, so the page you're on (higher index) always covers the next one.
 *
 * Only translation and opacity change, so it all runs on the native thread and the page is never re-drawn
 * while it moves.
 */
export function CurlPage({
  scrollX,
  index,
  width,
  enabled,
  children,
}: {
  scrollX: Animated.Value;
  index: number;
  width: number;
  enabled: boolean;
  children: ReactNode;
}) {
  // Built once per page: rebuilding these on every render would detach and re-attach the native
  // animation nodes each time the page changes.
  const anim = useMemo(() => {
    const here = index * width;
    // Scrolled toward the next page (here - width … here) this page moves with the finger; scrolled the other
    // way (here … here + width) it is the page underneath and is held still while the page above lifts off.
    const range = [here - width, here, here + width];
    return {
      translateX: scrollX.interpolate({ inputRange: range, outputRange: [0, 0, width], extrapolate: 'clamp' }),
      under: scrollX.interpolate({ inputRange: range, outputRange: [0, 0, 0.28], extrapolate: 'clamp' }),
      edge: scrollX.interpolate({
        inputRange: [here - width, here - width * 0.85, here - width * 0.04, here],
        outputRange: [0, 1, 1, 0],
        extrapolate: 'clamp',
      }),
    };
  }, [scrollX, index, width]);

  if (!enabled) return <>{children}</>;

  return (
    <Animated.View style={{ width, transform: [{ translateX: anim.translateX }] }}>
      {children}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.under, { opacity: anim.under }]} />
      {/* The shadow sits just past the page's leading edge, over the page being uncovered. */}
      <Animated.View pointerEvents="none" style={[styles.edge, { opacity: anim.edge }]}>
        <View style={StyleSheet.absoluteFill}>
          <Svg width={SHADOW} height="100%">
            <Defs>
              <LinearGradient id="edge" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#000" stopOpacity={0} />
                <Stop offset="1" stopColor="#000" stopOpacity={0.38} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={SHADOW} height="100%" fill="url(#edge)" />
          </Svg>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  under: { backgroundColor: '#000' },
  edge: { position: 'absolute', top: 0, bottom: 0, left: -SHADOW, width: SHADOW },
});
