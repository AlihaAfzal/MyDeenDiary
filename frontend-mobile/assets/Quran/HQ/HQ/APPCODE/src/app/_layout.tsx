import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

import Cover from '@/components/cover';
import { useColors } from '@/components/ui';
import { FONT_FAMILY } from '@/lib/quran';
import { StoreProvider, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

// How long the cover page stays up at launch before fading: exactly this long (a tap doesn't skip it).
const COVER_MS = 3000;

/** The Home header: the app's full title, "Holy Quran (16 Lines Double Tracker)", on two lines. */
function HomeTitle() {
  return (
    <View style={styles.homeTitle}>
      <Text allowFontScaling={false} style={styles.homeTitleMain}>
        Holy Quran
      </Text>
      <Text allowFontScaling={false} style={styles.homeTitleSub}>
        16 Lines · Double Tracker
      </Text>
    </View>
  );
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <AppStack />
    </StoreProvider>
  );
}

function AppStack() {
  const { ready, settings } = useStore();
  const c = useColors();
  const [fontsLoaded, fontError] = useFonts({
    [FONT_FAMILY]: require('../../assets/fonts/IndopakNastaleeq.ttf'),
  });
  const done = ready && (fontsLoaded || !!fontError);

  // The cover page shows over the app at launch, then fades away (or on tap).
  const [coverShown, setCoverShown] = useState(true);
  const [coverOpacity] = useState(() => new Animated.Value(1));
  const hideCover = useCallback(() => {
    Animated.timing(coverOpacity, { toValue: 0, duration: 450, useNativeDriver: Platform.OS !== 'web' }).start(() =>
      setCoverShown(false),
    );
  }, [coverOpacity]);

  // The 3 s count starts once the cover has actually been drawn, not when loading finishes: on a phone,
  // drawing the cover takes a moment, and counting from earlier cut its time on screen short.
  const coverOn = settings.coverOnLaunch;
  const [coverDrawn, setCoverDrawn] = useState(false);
  useEffect(() => {
    if (!done) return;
    if (!coverOn) {
      SplashScreen.hideAsync();
      return;
    }
    if (!coverDrawn) return;
    SplashScreen.hideAsync();
    const timer = setTimeout(hideCover, COVER_MS);
    return () => clearTimeout(timer);
  }, [done, coverOn, coverDrawn, hideCover]);

  if (!done) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.header },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
        }}>
        <Stack.Screen
          name="index"
          options={{ title: 'Holy Quran', headerTitleAlign: 'center', headerTitle: () => <HomeTitle /> }}
        />
        <Stack.Screen name="read" options={{ headerShown: false }} />
        <Stack.Screen name="surahs" options={{ title: 'Surah Index' }} />
        <Stack.Screen name="juz" options={{ title: 'Juz Index' }} />
        <Stack.Screen name="bookmarks" options={{ title: 'Bookmarks' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="goto" options={{ title: 'Go to page #' }} />
        <Stack.Screen name="cover" options={{ headerShown: false, animation: 'fade' }} />
      </Stack>
      {coverShown && coverOn ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: coverOpacity }]}
          // One frame after layout, the cover is on screen.
          onLayout={() => requestAnimationFrame(() => setCoverDrawn(true))}>
          <Cover />
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  homeTitle: { alignItems: 'center' },
  homeTitleMain: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', lineHeight: 23 },
  homeTitleSub: { color: '#D3E4D2', fontSize: 12, fontWeight: '600', letterSpacing: 0.4, lineHeight: 15 },
});
