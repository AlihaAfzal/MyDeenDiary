import React, { useState } from 'react';
import {
    Keyboard,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';

interface ClockTimeDraft {
    hour: string;
    minute: string;
    period: 'AM' | 'PM';
}

const pad = (value: number) => String(value).padStart(2, '0');

export function createClockTime(hour: number, minute: number): ClockTimeDraft {
    return { hour: pad(hour % 12 || 12), minute: pad(minute), period: hour < 12 ? 'AM' : 'PM' };
}

export function parseClockTime(value: ClockTimeDraft) {
    const hour = Number(value.hour);
    const minute = Number(value.minute);
    if (!/^\d{1,2}$/.test(value.hour) || hour < 1 || hour > 12 ||
        !/^\d{1,2}$/.test(value.minute) || minute > 59) {
        return null;
    }
    return { hour: (hour % 12) + (value.period === 'PM' ? 12 : 0), minute };
}

export function formatClockTime(hour: number, minute: number) {
    const value = createClockTime(hour, minute);
    return `${value.hour}:${value.minute} ${value.period}`;
}

function normalizeDigits(text: string) {
    return text.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, digit => {
        const zero = digit >= '\u06F0' ? 0x06F0 : 0x0660;
        return String(digit.charCodeAt(0) - zero);
    })
        .replace(/[^0-9]/g, '').slice(0, 2);
}

interface ClockTimePickerProps {
    value: ClockTimeDraft;
    onChange: (value: ClockTimeDraft) => void;
}

export default function ClockTimePicker({ value, onChange }: ClockTimePickerProps) {
    const { colors } = useTheme();
    const { isUrdu, fonts } = useLanguage();
    const [showIosPicker, setShowIosPicker] = useState(false);
    const labels = { hour: isUrdu ? 'گھنٹہ' : 'Hour', minute: isUrdu ? 'منٹ' : 'Minute' };
    const pickerLabel = isUrdu ? 'گھڑی سے وقت منتخب کریں' : 'Choose time';
    const time = parseClockTime(value);
    const pickerDate = new Date();
    pickerDate.setHours(time?.hour ?? 9, time?.minute ?? 0, 0, 0);

    const applyTime = (selected: Date) => {
        onChange(createClockTime(selected.getHours(), selected.getMinutes()));
    };

    const openNativePicker = () => {
        Keyboard.dismiss();
        if (Platform.OS === 'android') {
            DateTimePickerAndroid.open({
                value: pickerDate,
                mode: 'time',
                display: 'clock',
                is24Hour: false,
                onValueChange: (_event, selected) => applyTime(selected),
            });
        } else if (Platform.OS === 'ios') {
            setShowIosPicker(previous => !previous);
        }
    };

    return (
        <View style={styles.picker}>
            {(Platform.OS === 'android' || Platform.OS === 'ios') && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityState={Platform.OS === 'ios' ? { expanded: showIosPicker } : undefined}
                    onPress={openNativePicker}
                    style={[styles.clockButton, { backgroundColor: colors.primaryLight, borderColor: colors.border }]}
                >
                    <Ionicons name="time-outline" size={20} color={colors.primary} />
                    <Text style={[styles.clockLabel, { color: colors.text, fontFamily: fonts.semiBold }]}>{pickerLabel}</Text>
                    {time && (
                        <Text style={{ color: colors.primary, fontFamily: fonts.bold }}>
                            {formatClockTime(time.hour, time.minute)}
                        </Text>
                    )}
                </Pressable>
            )}
            {Platform.OS === 'ios' && showIosPicker && (
                <DateTimePicker
                    value={pickerDate}
                    mode="time"
                    display="spinner"
                    onValueChange={(_event, selected) => applyTime(selected)}
                />
            )}

            <View style={styles.entryRow}>
                {(['hour', 'minute'] as const).map(key => (
                    <View key={key} style={styles.field}>
                        <Text style={[styles.fieldLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>{labels[key]}</Text>
                        <TextInput
                            accessibilityLabel={labels[key]}
                            keyboardType="number-pad"
                            maxLength={2}
                            selectTextOnFocus
                            value={value[key]}
                            onChangeText={text => onChange({ ...value, [key]: normalizeDigits(text) })}
                            style={[styles.input, {
                                color: colors.text,
                                backgroundColor: colors.background,
                                borderColor: colors.border,
                                fontFamily: fonts.bold,
                            }]}
                        />
                    </View>
                ))}
                <View style={styles.period}>
                    {(['AM', 'PM'] as const).map(period => (
                        <Pressable
                            key={period}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: value.period === period }}
                            onPress={() => onChange({ ...value, period })}
                            style={[styles.segment, { backgroundColor: value.period === period ? colors.primary : colors.background }]}
                        >
                            <Text style={{ color: value.period === period ? '#FFFFFF' : colors.text, fontFamily: fonts.bold }}>
                                {period}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            </View>
            {!parseClockTime(value) && (
                <Text accessibilityLiveRegion="polite" style={[styles.fieldLabel, { color: colors.danger, fontFamily: fonts.medium }]}>
                    {isUrdu ? 'گھنٹہ ۱ سے ۱۲ اور منٹ ۰۰ سے ۵۹ تک درج کریں۔' : 'Enter an hour from 1 to 12 and minutes from 00 to 59.'}
                </Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    picker: { gap: 12, paddingVertical: 8 },
    clockButton: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 48,
        paddingHorizontal: 12,
        gap: 8,
        borderRadius: 10,
        borderWidth: StyleSheet.hairlineWidth,
    },
    clockLabel: { flex: 1 },
    segment: { minWidth: 48, minHeight: 40, borderRadius: 10, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
    entryRow: { flexDirection: 'row', direction: 'ltr', alignItems: 'flex-end', justifyContent: 'center', gap: 8 },
    field: { flex: 1, maxWidth: 84 },
    fieldLabel: { textAlign: 'center', fontSize: 12, marginBottom: 4 },
    input: { minHeight: 42, borderWidth: 1, borderRadius: 10, fontSize: 18, padding: 4, textAlign: 'center', writingDirection: 'ltr' },
    period: { flexDirection: 'row', gap: 4 },
});
