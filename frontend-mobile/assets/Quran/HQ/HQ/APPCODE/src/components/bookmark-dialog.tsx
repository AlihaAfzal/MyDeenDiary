import { useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, useColors } from '@/components/ui';
import { PAGE_COUNT, surahForPage } from '@/lib/quran';

/**
 * Add-bookmark dialog. Pass `page` to bookmark that page (from the reader);
 * leave it out to let the user type a page number (from the Bookmarks screen).
 */
export function BookmarkDialog({
  page,
  onCancel,
  onSave,
}: {
  page?: number;
  onCancel: () => void;
  onSave: (title: string, page: number) => void;
}) {
  const c = useColors();
  const [title, setTitle] = useState(page ? `${surahForPage(page).name} – page ${page}` : '');
  const [pageText, setPageText] = useState(page ? String(page) : '');
  const n = Number(pageText);
  const valid = Number.isInteger(n) && n >= 1 && n <= PAGE_COUNT;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.frame }]}>
          <Text style={[styles.heading, { color: c.text }]}>Add New Bookmark</Text>
          {page ? null : (
            <TextInput
              value={pageText}
              onChangeText={(t) => setPageText(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              maxLength={3}
              autoFocus
              placeholder={`Page 1 – ${PAGE_COUNT}`}
              placeholderTextColor={c.muted}
              style={[styles.input, { color: c.text, borderColor: c.border }]}
            />
          )}
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Bookmark title"
            placeholderTextColor={c.muted}
            autoFocus={!!page}
            selectTextOnFocus
            style={[styles.input, { color: c.text, borderColor: c.border }]}
          />
          <View style={styles.buttons}>
            <View style={{ flex: 1 }}>
              <Button label="Cancel" onPress={onCancel} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Save" onPress={() => valid && onSave(title, n)} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 24 },
  card: { borderRadius: 14, borderWidth: 2, padding: 20, gap: 14 },
  heading: { fontSize: 18, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  buttons: { flexDirection: 'row', gap: 10 },
});
