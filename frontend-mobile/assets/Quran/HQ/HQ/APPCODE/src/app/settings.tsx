import Slider from '@react-native-community/slider';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { FramedScreen } from '@/components/ornate-frame';
import { Button, confirm, useColors } from '@/components/ui';
import { FONT_FAMILY, getPage } from '@/lib/quran';
import { useStore } from '@/lib/store';
import { OVERLAY_DIM, pageColors } from '@/lib/theme';

const PREVIEW_WORDS = getPage(3)[1]?.[3] ?? [];

export default function SettingsScreen() {
  const c = useColors();
  const { settings: s, updateSettings, resetSettings } = useStore();
  const page = pageColors(s);

  const restore = async () => {
    if (await confirm('Restore defaults?', 'Your bookmarks and reading places are kept.', 'Restore')) resetSettings();
  };

  return (
    <FramedScreen color={c.frame} background={c.bg}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.intro, { color: c.text, borderColor: c.frame }]}>Settings only affect the Quran pages</Text>

        <View style={[styles.preview, { backgroundColor: page.paper, borderColor: page.frame }]}>
          <Text
            allowFontScaling={false}
            style={{ fontFamily: FONT_FAMILY, color: page.ink, fontSize: 20 * s.textScale, lineHeight: 50, textAlign: 'center' }}>
            {PREVIEW_WORDS.join(' ')}
          </Text>
          {s.overlay.enabled ? (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: OVERLAY_DIM, opacity: s.overlay.opacity }]}
            />
          ) : null}
        </View>

        <ToggleRow label="Show Quick Toolbar" value={s.quickToolbar} onChange={(quickToolbar) => updateSettings({ quickToolbar })} />
        <ToggleRow label="Page Sound" value={s.pageSound} onChange={(pageSound) => updateSettings({ pageSound })} />
        <ToggleRow label="Page Turn Curl" value={s.pageCurl} onChange={(pageCurl) => updateSettings({ pageCurl })} />
        <ToggleRow label="Night Mode" value={s.night} onChange={(night) => updateSettings({ night })} />

        <ToggleRow label="Custom Brightness" value={s.brightness.enabled}
          onChange={(enabled) => updateSettings({ brightness: { ...s.brightness, enabled } })}>
          {s.brightness.enabled ? (
            <LabeledSlider label="Adjust Page Brightness" value={s.brightness.value} min={0.05} max={1} step={0.05}
              onChange={(value) => updateSettings({ brightness: { ...s.brightness, value } })} />
          ) : null}
        </ToggleRow>

        <ToggleRow label="Page Overlay" value={s.overlay.enabled}
          onChange={(enabled) => updateSettings({ overlay: { ...s.overlay, enabled } })}>
          {s.overlay.enabled ? (
            <LabeledSlider label="Overlay strength" value={s.overlay.opacity} min={0.05} max={0.5} step={0.05}
              onChange={(opacity) => updateSettings({ overlay: { ...s.overlay, opacity } })} />
          ) : null}
        </ToggleRow>

        <Row label="Text Size">
          <LabeledSlider value={s.textScale} min={0.85} max={1.1} step={0.05}
            onChange={(textScale) => updateSettings({ textScale })} />
        </Row>

        <ToggleRow label="Show Cover on Launch" value={s.coverOnLaunch}
          onChange={(coverOnLaunch) => updateSettings({ coverOnLaunch })}>
          <Button label="View Cover Page" onPress={() => router.push('/cover')} />
        </ToggleRow>

        <View style={{ marginTop: 16 }}>
          <Button label="Restore default settings" onPress={restore} />
        </View>

        <Text style={[styles.credit, { color: c.muted }]}>Quran text, layout and font: Quranic Universal Library</Text>
      </ScrollView>
    </FramedScreen>
  );
}

function Row({ label, right, children }: { label: string; right?: ReactNode; children?: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.row, { borderColor: c.frame }]}>
      <View style={styles.rowHead}>
        <Text style={[styles.rowLabel, { color: c.heading }]}>{label}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

function ToggleRow({ label, value, onChange, children }: {
  label: string; value: boolean; onChange: (v: boolean) => void; children?: ReactNode;
}) {
  const c = useColors();
  return (
    <Row label={label} right={<Switch value={value} onValueChange={onChange} trackColor={{ true: c.frame, false: c.muted }} thumbColor={value ? '#fff' : undefined} />}>
      {children}
    </Row>
  );
}

function LabeledSlider({ label, value, min, max, step, onChange }: {
  label?: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      {label ? <Text style={[styles.sliderLabel, { color: c.muted }]}>{label}</Text> : null}
      <View style={styles.sliderRow}>
        <Slider style={{ flex: 1 }} value={value} minimumValue={min} maximumValue={max} step={step}
          minimumTrackTintColor={c.frame} thumbTintColor={c.frame} onSlidingComplete={onChange} />
        <Text style={[styles.sliderValue, { color: c.text }]}>{Math.round(value * 100)}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 10, paddingVertical: 8 },
  intro: { fontSize: 16, textAlign: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  preview: { borderWidth: 1.5, borderRadius: 10, padding: 8, marginVertical: 12, overflow: 'hidden' },
  row: { borderBottomWidth: 1, paddingVertical: 16, gap: 12 },
  rowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  rowLabel: { fontSize: 17, fontWeight: '700' },
  note: { fontSize: 13 },
  sliderLabel: { fontSize: 15 },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sliderValue: { width: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
  credit: { textAlign: 'center', fontSize: 11, marginTop: 16 },
});
