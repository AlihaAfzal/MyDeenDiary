import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { BookmarkDialog } from '@/components/bookmark-dialog';
import { FramedScreen } from '@/components/ornate-frame';
import { confirm, ListRow, useColors } from '@/components/ui';
import { useStore, type Bookmark } from '@/lib/store';

export default function Bookmarks() {
  const c = useColors();
  const { bookmarks, removeBookmark, addBookmark } = useStore();
  const [adding, setAdding] = useState(false);

  const confirmDelete = async (b: Bookmark) => {
    if (await confirm('Delete bookmark?', b.title, 'Delete')) removeBookmark(b.id);
  };

  return (
    <View style={{ flex: 1 }}>
      <FramedScreen color={c.frame} background={c.bg}>
        <FlatList
          data={bookmarks}
          keyExtractor={(b) => b.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: c.muted }]}>Bookmark List Empty! Tap + to add one.</Text>
          }
          renderItem={({ item: b }) => (
            <ListRow
              title={b.title}
              subtitle={`Page no:  ${b.page}`}
              onPress={() => router.push({ pathname: '/read', params: { page: String(b.page), mode: 'extra' } })}
              onLongPress={() => confirmDelete(b)}
              right={
                <Pressable onPress={() => confirmDelete(b)} hitSlop={10}>
                  <Ionicons name="trash-outline" size={20} color={c.onPrimaryMuted} />
                </Pressable>
              }
            />
          )}
        />
      </FramedScreen>

      <Pressable
        onPress={() => setAdding(true)}
        style={({ pressed }) => [styles.fab, { backgroundColor: c.primary, opacity: pressed ? 0.85 : 1 }]}>
        <Ionicons name="add" size={34} color="#fff" />
      </Pressable>

      {adding ? (
        <BookmarkDialog
          onCancel={() => setAdding(false)}
          onSave={(title, page) => {
            addBookmark(title, page);
            setAdding(false);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: 8 },
  empty: { textAlign: 'center', padding: 32, fontSize: 15, lineHeight: 22 },
  fab: {
    position: 'absolute',
    right: 28,
    bottom: 64,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});
