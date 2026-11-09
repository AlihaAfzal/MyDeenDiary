import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { FramedScreen } from '@/components/ornate-frame';
import { Button, useColors } from '@/components/ui';
import { PAGE_COUNT, surahForPage } from '@/lib/quran';
import { toReadMode } from '@/lib/store';

export default function GoToPage() {
  const c = useColors();
  // Opened from the reader it keeps that reader's tracker; from Home it's extra reading.
  const mode = toReadMode(useLocalSearchParams<{ mode?: string }>().mode);
  const [value, setValue] = useState('');
  const n = Number(value);
  const valid = Number.isInteger(n) && n >= 1 && n <= PAGE_COUNT;

  const open = () => {
    if (!valid) return;
    router.dismissTo({ pathname: '/read', params: { page: String(n), mode } });
  };

  return (
    <FramedScreen color={c.frame} background={c.bg}>
      <View style={styles.wrap}>
        <View style={[styles.card, { borderColor: c.frame, backgroundColor: c.card }]}>
          <Text style={[styles.label, { color: c.heading }]}>Please enter a page number</Text>
          <TextInput
            value={value}
            onChangeText={(t) => setValue(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            autoFocus
            maxLength={3}
            onSubmitEditing={open}
            placeholder={`1 to ${PAGE_COUNT}`}
            placeholderTextColor="#9AA9B8"
            style={[styles.input, { color: c.text, borderBottomColor: c.primary }]}
          />
          <Text style={[styles.hint, { color: c.muted }]}>
            {value === '' ? ' ' : valid ? `Surah ${surahForPage(n).name}` : 'Please enter a valid page number'}
          </Text>
        </View>
        <View style={styles.buttons}>
          <View style={{ flex: 1 }}>
            <Button label="Cancel" onPress={() => router.back()} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Open" onPress={open} />
          </View>
        </View>
      </View>
    </FramedScreen>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 28 },
  card: { borderWidth: 2, borderRadius: 14, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 10 },
  label: { fontSize: 17 },
  input: { fontSize: 40, borderBottomWidth: 2, paddingVertical: 4, marginTop: 6 },
  hint: { fontSize: 13, marginTop: 6 },
  buttons: { flexDirection: 'row', gap: 10 },
});
