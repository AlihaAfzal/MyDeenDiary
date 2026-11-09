import { router } from 'expo-router';
import { Alert, FlatList, StyleSheet, Text } from 'react-native';

import { FramedScreen } from '@/components/ornate-frame';
import { ListRow, useColors } from '@/components/ui';
import { FONT_FAMILY, JUZ, JUZ_NAMES, surahsInJuz, type Juz } from '@/lib/quran';

function showInfo(j: Juz) {
  const surahs = surahsInJuz(j);
  const first = surahs[0];
  const last = surahs[surahs.length - 1];
  Alert.alert(
    `Juz ${j.n} - ${JUZ_NAMES[j.n - 1]}`,
    [
      `Name: ${j.arabic}`,
      `Starts at: ${j.start} (page ${j.page})`,
      `Surahs: ${first.name}${last.n !== first.n ? ` – ${last.name}` : ''}`,
    ].join('\n'),
  );
}

export default function JuzIndex() {
  const c = useColors();
  return (
    <FramedScreen color={c.frame} background={c.bg}>
      <FlatList
        data={JUZ}
        keyExtractor={(j) => String(j.n)}
        contentContainerStyle={styles.list}
        renderItem={({ item: j }) => (
          <ListRow
            title={`${j.n} - ${JUZ_NAMES[j.n - 1]}`}
            subtitle={`Page no:  ${j.page}`}
            onPress={() => router.push({ pathname: '/read', params: { page: String(j.page), mode: 'extra' } })}
            onLongPress={() => showInfo(j)}
            right={
              <Text allowFontScaling={false} style={[styles.arabic, { color: c.onPrimary, fontFamily: FONT_FAMILY }]}>
                {j.arabic}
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
