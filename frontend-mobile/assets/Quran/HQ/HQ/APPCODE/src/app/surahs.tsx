import { router } from 'expo-router';
import { Alert, FlatList, StyleSheet, Text } from 'react-native';

import { FramedScreen } from '@/components/ornate-frame';
import { ListRow, useColors } from '@/components/ui';
import { FONT_FAMILY, juzForPage, SURAHS, type Surah } from '@/lib/quran';

const placeName = (s: Surah) => (s.place === 'makkah' ? 'Meccan' : 'Medinan');

function showInfo(s: Surah) {
  Alert.alert(
    `${s.n} - ${s.name}`,
    [
      `Name: ${s.translit} (${s.arabic})`,
      `Ayat: ${s.verses}`,
      `Revealed: ${placeName(s)}`,
      `Revelation order: ${s.order}`,
      `Starts: page ${s.page}, Juz ${juzForPage(s.page).n}`,
    ].join('\n'),
  );
}

export default function SurahIndex() {
  const c = useColors();
  return (
    <FramedScreen color={c.frame} background={c.bg}>
      <FlatList
        data={SURAHS}
        keyExtractor={(s) => String(s.n)}
        contentContainerStyle={styles.list}
        renderItem={({ item: s }) => (
          <ListRow
            title={`${s.n} - ${s.name}`}
            subtitle={`Page no:  ${s.page}  ·  ${s.verses} ayat  ·  ${placeName(s)}`}
            onPress={() => router.push({ pathname: '/read', params: { page: String(s.page), mode: 'extra' } })}
            onLongPress={() => showInfo(s)}
            right={
              <Text allowFontScaling={false} style={[styles.arabic, { color: c.onPrimary, fontFamily: FONT_FAMILY }]}>
                {s.arabic}
              </Text>
            }
          />
        )}
      />
    </FramedScreen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 8 },
  arabic: { fontSize: 24, lineHeight: 48, alignSelf: 'flex-end' },
});
