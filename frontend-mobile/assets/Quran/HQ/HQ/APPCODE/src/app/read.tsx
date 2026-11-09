import Ionicons from "@expo/vector-icons/Ionicons";
import * as Brightness from "expo-brightness";
import { useKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BookmarkDialog } from "@/components/bookmark-dialog";
import { CurlPage } from "@/components/curl-page";
import MushafPage from "@/components/mushaf-page";
import { confirm, useColors } from "@/components/ui";
import { usePageSound } from "@/lib/page-sound";
import { clampPage, juzForPage, PAGE_COUNT, surahForPage } from "@/lib/quran";
import { toReadMode, useStore, type ReadMode } from "@/lib/store";
import { OVERLAY_DIM, pageColors } from "@/lib/theme";

// Pages are listed last-to-first so page 1 sits at the right and you swipe right to move forward.
const DATA = Array.from({ length: PAGE_COUNT }, (_, i) => PAGE_COUNT - i);
const indexOfPage = (page: number) => PAGE_COUNT - page;
const TOOLBAR_HEIGHT = 56;
// The pages are built once the screen has slid in, or after this long if no slide-in ends first.
const TRANSITION_FALLBACK_MS = 450;

export default function ReadScreen() {
  const params = useLocalSearchParams<{ page?: string; mode?: string }>();
  const mode = toReadMode(params.mode);
  // A new ?page= or ?mode= (e.g. from "Go to page") remounts the reader there.
  return (
    <Reader
      key={`${mode}-${params.page ?? "resume"}`}
      mode={mode}
      requestedPage={Number(params.page)}
    />
  );
}

function Reader({
  mode,
  requestedPage,
}: {
  mode: ReadMode;
  requestedPage: number;
}) {
  useKeepAwake();
  const store = useStore();
  const {
    settings,
    addBookmark,
    setTrackerPage,
    setDailyPage,
    completeKhatm,
    updateSettings,
  } = store;
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const c = useColors();
  const colors = useMemo(() => pageColors(settings), [settings]);
  // Pages fill exactly the space left for them (measured, not computed from the window, which on some
  // Android phones doesn't match the real screen and left a gap under the page).
  const [pageHeight, setPageHeight] = useState(0);

  const [initialPage] = useState(() =>
    clampPage(requestedPage || store[mode].page),
  );
  const [page, setPage] = useState(initialPage);
  const [chrome, setChrome] = useState(false);
  const [bookmarkOpen, setBookmarkOpen] = useState(false);
  const listRef = useRef<FlatList<number>>(null);
  const khatmPrompted = useRef(false);

  useBrightness(settings.brightness.enabled, settings.brightness.value);
  const playTurn = usePageSound(settings.pageSound);

  // Opening a surah, juz or bookmark counts as reading it, even before the first swipe.
  // Only this session's own tracker moves; the other one keeps its place.
  useEffect(() => setTrackerPage(mode, initialPage), []); // eslint-disable-line react-hooks/exhaustive-deps

  const changePage = (p: number) => {
    setPage(p);
    setTrackerPage(mode, p);
    if (mode === "daily" && p === PAGE_COUNT && !khatmPrompted.current) {
      khatmPrompted.current = true;
      confirm(
        "Khatm complete",
        "You have reached the last page. Start a new khatm from page 1?",
        "Start new",
      ).then((yes) => {
        if (!yes) return;
        completeKhatm();
        // Move the open reader to page 1 too, or the next swipe would write page 547 back into the new khatm.
        listRef.current?.scrollToIndex({
          index: indexOfPage(1),
          animated: false,
        });
        setPage(1);
      });
    }
  };

  const makeDailyPlace = async () => {
    const ok = await confirm(
      "Set as daily place?",
      `Your daily reading will continue from page ${page} (${surahForPage(page).name}) instead of page ${store.daily.page}.`,
      "Set",
    );
    if (ok) setDailyPage(page);
  };

  // The scroll position drives the page-curl animation on the native thread, with no per-frame work in JS.
  const [scrollX] = useState(
    () => new Animated.Value(indexOfPage(initialPage) * width),
  );
  const [scrollHandler] = useState(() =>
    Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
      useNativeDriver: Platform.OS !== "web",
    }),
  );

  // Show the reader's frame at once and build the pages after the screen has finished sliding in, so
  // opening a surah never looks frozen.
  // (When the screen opens without a slide, e.g. from a link, no transition event comes: build soon anyway.)
  const navigation = useNavigation();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const done = () => setReady(true);
    const unsubscribe = navigation.addListener("transitionEnd" as never, done);
    const fallback = setTimeout(done, TRANSITION_FALLBACK_MS);
    return () => {
      unsubscribe();
      clearTimeout(fallback);
    };
  }, [navigation]);

  const settle = (offsetX: number) => {
    const p = clampPage(PAGE_COUNT - Math.round(offsetX / width));
    if (p !== page) {
      changePage(p);
      playTurn();
    }
  };

  // On a phone the page is read once, when a swipe comes to rest: one JS event per page turn.
  // (Listening to the animated value instead sends an event to JS on every single frame.)
  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    settle(e.nativeEvent.contentOffset.x);

  // On the web preview momentum-end doesn't fire for every snap, so follow the scroll value there.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const id = scrollX.addListener(({ value }) => settle(value));
    return () => scrollX.removeListener(id);
  });

  const renderItem = ({ item, index }: { item: number; index: number }) => (
    <CurlPage
      scrollX={scrollX}
      index={index}
      width={width}
      enabled={settings.pageCurl}
    >
      <Pressable onPress={() => setChrome((v) => !v)}>
        <MushafPage
          page={item}
          width={width}
          height={pageHeight}
          colors={colors}
          textScale={settings.textScale}
        />
      </Pressable>
    </CurlPage>
  );

  const surah = surahForPage(page);
  const juz = juzForPage(page);
  const overlay = settings.overlay;

  const quickToolbar = (
    <View
      style={[
        styles.quick,
        // Carries on under the system navigation buttons, so the bottom of the screen matches the toolbar.
        {
          backgroundColor: settings.night ? "#000" : c.header,
          height: TOOLBAR_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <IconButton
        icon="settings-outline"
        color="#fff"
        onPress={() => router.push("/settings")}
      />
      <IconButton
        icon="documents-outline"
        color="#fff"
        onPress={() => router.push({ pathname: "/goto", params: { mode } })}
      />
      <IconButton
        icon={settings.night ? "sunny-outline" : "moon-outline"}
        color="#fff"
        onPress={() => updateSettings({ night: !settings.night })}
      />
      <IconButton
        icon="pricetag-outline"
        color="#fff"
        onPress={() => setBookmarkOpen(true)}
      />
      <IconButton
        icon="home-outline"
        color="#fff"
        onPress={() => router.dismissTo("/")}
      />
    </View>
  );

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.paper,
        paddingTop: insets.top,
        // Without the pinned toolbar, the page itself stops above the system navigation buttons.
        paddingBottom: settings.quickToolbar ? 0 : insets.bottom,
      }}
    >
      <StatusBar style={settings.night ? "light" : "dark"} />
      <View
        style={{ flex: 1 }}
        onLayout={(e) => {
          const h = Math.floor(e.nativeEvent.layout.height);
          setPageHeight((old) => (old === h ? old : h));
        }}
      >
        {pageHeight > 0 && ready ? (
          <Animated.FlatList
            ref={listRef}
            data={DATA}
            keyExtractor={String}
            renderItem={renderItem}
            horizontal
            // Phones snap to whole pages with a light touch: a short, quick swipe is enough to turn, and
            // "fast" deceleration settles the page at once instead of drifting. (The browser keeps plain paging.)
            pagingEnabled={Platform.OS === "web"}
            snapToInterval={Platform.OS === "web" ? undefined : width}
            snapToAlignment="start"
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={indexOfPage(initialPage)}
            getItemLayout={(_, index) => ({
              length: width,
              offset: width * index,
              index,
            })}
            onScroll={scrollHandler}
            onMomentumScrollEnd={onMomentumScrollEnd}
            // One page per swipe: a fast flick doesn't race through several pages.
            disableIntervalMomentum
            scrollEventThrottle={16}
            // Only the page on screen is built up front; its neighbours follow one page at a time.
            initialNumToRender={1}
            windowSize={3}
            maxToRenderPerBatch={1}
            updateCellsBatchingPeriod={60}
            extraData={[colors, settings.pageCurl, pageHeight]}
          />
        ) : null}
      </View>

      {overlay.enabled ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: OVERLAY_DIM, opacity: overlay.opacity },
          ]}
        />
      ) : null}

      {settings.quickToolbar ? quickToolbar : null}

      {chrome ? (
        <>
          <View
            style={[
              styles.bar,
              {
                top: insets.top,
                backgroundColor: c.card,
                borderColor: c.border,
              },
            ]}
          >
            <IconButton
              icon="arrow-back"
              color={c.text}
              onPress={() => router.back()}
            />
            <View style={{ flex: 1 }}>
              <View style={styles.titleRow}>
                <Text
                  style={[styles.barTitle, { color: c.text, flexShrink: 1 }]}
                  numberOfLines={1}
                >
                  {surah.n}. {surah.name}
                </Text>
                <View
                  style={[
                    styles.modeChip,
                    {
                      backgroundColor: mode === "daily" ? c.primary : c.accent,
                    },
                  ]}
                >
                  <Text style={styles.modeChipText}>
                    {mode === "daily" ? "Daily" : "Extra"}
                  </Text>
                </View>
              </View>
              <Text style={[styles.barSub, { color: c.muted }]}>
                Juz {juz.n} · Page {page} of {PAGE_COUNT}
              </Text>
            </View>
            {mode === "extra" ? (
              <IconButton
                icon="flag-outline"
                color={c.text}
                onPress={makeDailyPlace}
              />
            ) : null}
          </View>
          {/* Without the pinned toolbar, the same icons appear over the page while the top bar is shown. */}
          {settings.quickToolbar ? null : (
            <View style={[styles.floatingQuick, { bottom: 0 }]}>
              {quickToolbar}
            </View>
          )}
        </>
      ) : null}

      {bookmarkOpen ? (
        <BookmarkDialog
          page={page}
          onCancel={() => setBookmarkOpen(false)}
          onSave={(title, p) => {
            addBookmark(title, p);
            setBookmarkOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}

/** Applies the custom brightness while reading and gives the screen back to the system afterwards. */
function useBrightness(enabled: boolean, value: number) {
  const original = useRef<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      try {
        if (original.current === null)
          original.current = await Brightness.getBrightnessAsync();
        if (!cancelled) await Brightness.setBrightnessAsync(value);
      } catch {}
    })();
    return () => {
      cancelled = true;
      (async () => {
        try {
          if (Platform.OS === "android")
            await Brightness.restoreSystemBrightnessAsync();
          else if (original.current !== null)
            await Brightness.setBrightnessAsync(original.current);
        } catch {}
      })();
    };
  }, [enabled, value]);
}

function IconButton({
  icon,
  color,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.5 }]}
    >
      <Ionicons name={icon} size={24} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 10,
    right: 10,
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 4,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  modeChip: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  modeChipText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  barTitle: { fontSize: 16, fontWeight: "700" },
  barSub: { fontSize: 12, marginTop: 1 },
  quick: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 12,
  },
  floatingQuick: { position: "absolute", left: 0, right: 0 },
  iconBtn: { padding: 8 },
});
