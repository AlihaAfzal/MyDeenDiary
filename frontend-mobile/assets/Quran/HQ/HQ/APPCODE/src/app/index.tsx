import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FramedScreen } from '@/components/ornate-frame';
import { confirm, MenuButton, useColors } from '@/components/ui';
import { juzForPage, PAGE_COUNT, surahForPage } from '@/lib/quran';
import { useStore } from '@/lib/store';

/** Khatm progress as a percentage, with a decimal while it's still small. */
function percent(page: number): string {
  const p = (page / PAGE_COUNT) * 100;
  return p < 10 ? p.toFixed(1) : String(Math.round(p));
}

export default function Home() {
  const c = useColors();
  const { daily, extra, completeKhatm } = useStore();
  const dailySurah = surahForPage(daily.page);
  const extraSurah = surahForPage(extra.page);

  const startNewKhatm = async () => {
    const ok = await confirm(
      'Start a new khatm?',
      `Your daily reading goes back to page 1. You're currently on page ${daily.page}.`,
      'Start new',
    );
    if (ok) completeKhatm();
  };

  return (
    <FramedScreen color={c.frame} background={c.bg}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.trackerHead}>
          <Text style={[styles.trackerTitle, { color: c.heading }]}>Double Tracker</Text>
        </View>
        <Pressable
          onPress={() => router.push({ pathname: '/read', params: { mode: 'daily' } })}
          style={({ pressed }) => [styles.daily, { backgroundColor: c.primary, opacity: pressed ? 0.9 : 1 }]}>
          <Text style={[styles.dailyLabel, { color: c.onPrimaryMuted }]}>DAILY READING</Text>
          <Text style={[styles.dailyTitle, { color: c.onPrimary }]}>Resume</Text>
          <Text style={[styles.dailySub, { color: c.onPrimaryMuted }]}>
            {dailySurah.name} · Page {daily.page} · Juz {juzForPage(daily.page).n}
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${(daily.page / PAGE_COUNT) * 100}%` }]} />
          </View>
          <View style={styles.dailyFooter}>
            <Text style={[styles.dailySub, { color: c.onPrimaryMuted, flex: 1 }]}>
              Khatm {percent(daily.page)}%{daily.khatms > 0 ? ` · Completed ${daily.khatms}` : ''}
            </Text>
            <Pressable onPress={startNewKhatm} hitSlop={8}>
              <Text style={[styles.newKhatm, { color: c.onPrimary }]}>Start new</Text>
            </Pressable>
          </View>
        </Pressable>

        <MenuButton
          label="Extra Reading"
          detail={`${extraSurah.name} · Page ${extra.page}`}
          onPress={() => router.push({ pathname: '/read', params: { mode: 'extra' } })}
        />
        <MenuButton label="Juz Index" onPress={() => router.push('/juz')} />
        <MenuButton label="Surah Index" onPress={() => router.push('/surahs')} />
        <MenuButton label="Go to page #" onPress={() => router.push('/goto')} />
        <MenuButton label="Bookmarks" onPress={() => router.push('/bookmarks')} />
        <MenuButton label="Settings" onPress={() => router.push('/settings')} />
      </ScrollView>
    </FramedScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 8, paddingTop: 10 },
  trackerHead: { alignItems: 'center', marginBottom: 10 },
  trackerTitle: { fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
  daily: {
    borderRadius: 6,
    padding: 16,
    marginBottom: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
  dailyLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1, textAlign: 'center' },
  dailyTitle: { fontSize: 22, fontWeight: '600', textAlign: 'center', marginTop: 2 },
  dailySub: { fontSize: 13, textAlign: 'center', marginTop: 4 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: '#ffffff33', overflow: 'hidden', marginTop: 12 },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: '#E9C46A' },
  dailyFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  newKhatm: { fontSize: 13, fontWeight: '700', textDecorationLine: 'underline', marginTop: 4 },
});
