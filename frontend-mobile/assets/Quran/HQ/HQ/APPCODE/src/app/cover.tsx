import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import Cover from '@/components/cover';

/** The cover page on its own, opened from Settings. Tap anywhere to go back. */
export default function CoverScreen() {
  return (
    <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()}>
      <Cover />
    </Pressable>
  );
}
