import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useStore } from '@/lib/store';
import { uiColors, type UIColors } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Yes/no prompt. React Native's Alert does nothing on web, so the browser's dialog is used there. */
export function confirm(title: string, message: string, okLabel = 'OK'): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: okLabel, onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
}

export function useColors(): UIColors {
  return uiColors(useStore().settings.night);
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
}

export function ListRow({
  title,
  subtitle,
  right,
  onPress,
  onLongPress,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, { backgroundColor: c.primary, opacity: pressed ? 0.8 : 1 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: c.onPrimary }]}>{title}</Text>
        {subtitle ? <Text style={[styles.rowSub, { color: c.onPrimaryMuted }]}>{subtitle}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

/** A large green menu button, as on the home screen. */
export function MenuButton({ label, detail, onPress }: { label: string; detail?: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuButton, { backgroundColor: c.primary, opacity: pressed ? 0.85 : 1 }]}>
      <Text style={[styles.menuLabel, { color: c.onPrimary }]}>{label}</Text>
      {detail ? <Text style={[styles.menuDetail, { color: c.onPrimaryMuted }]}>{detail}</Text> : null}
    </Pressable>
  );
}

export function Button({
  label,
  icon,
  onPress,
  kind = 'primary',
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  kind?: 'primary' | 'plain';
}) {
  const c = useColors();
  const primary = kind === 'primary';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? c.primary : 'transparent', borderColor: primary ? c.primary : c.border },
        pressed && { opacity: 0.7 },
      ]}>
      {icon ? <Ionicons name={icon} size={18} color={primary ? '#fff' : c.text} /> : null}
      <Text style={[styles.buttonText, { color: primary ? '#fff' : c.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 3,
    gap: 12,
  },
  rowTitle: { fontSize: 18, fontWeight: '700' },
  rowSub: { fontSize: 14, marginTop: 4, fontStyle: 'italic' },
  menuButton: {
    borderRadius: 6,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
  menuLabel: { fontSize: 20, fontWeight: '500' },
  menuDetail: { fontSize: 13, marginTop: 4 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 4,
    borderWidth: 1,
  },
  buttonText: { fontSize: 15, fontWeight: '600' },
});
