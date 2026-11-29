import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    ScrollView,
    Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import {
    getLocalDateStr,
    getEmailKey,
    getMonthlyMatrixStorageKey,
} from '../services/trackingService';
import {
    recordAppMissedPrayersForDate,
    recordExemptPrayersForDate,
    getExemptDaysEnabled,
    QazaPrayerKey,
} from '../services/qazaService';
import { API_BASE_URL } from '../screens/config';

export interface UnmarkedPrayerItem {
    key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
    nameEn: string;
    nameUr: string;
    icon: keyof typeof Ionicons.glyphMap;
}

export const ALL_FARZ_PRAYERS: UnmarkedPrayerItem[] = [
    { key: 'fajr', nameEn: 'Fajr', nameUr: 'فجر', icon: 'partly-sunny-outline' },
    { key: 'dhuhr', nameEn: 'Dhuhr', nameUr: 'ظہر', icon: 'sunny-outline' },
    { key: 'asr', nameEn: 'Asr', nameUr: 'عصر', icon: 'cloud-outline' },
    { key: 'maghrib', nameEn: 'Maghrib', nameUr: 'مغرب', icon: 'moon-outline' },
    { key: 'isha', nameEn: 'Isha', nameUr: 'عشاء', icon: 'cloudy-night-outline' },
];

interface UnmarkedPrayersResolutionModalProps {
    visible: boolean;
    yesterdayDate: Date;
    unmarkedPrayers: UnmarkedPrayerItem[];
    onClose: () => void;
    onSaveSuccess?: () => void;
}

export default function UnmarkedPrayersResolutionModal({
    visible,
    yesterdayDate,
    unmarkedPrayers,
    onClose,
    onSaveSuccess,
}: UnmarkedPrayersResolutionModalProps) {
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();

    // Map prayer key -> 'prayed' | 'missed' | 'exempt' (default to 'prayed' for ease)
    const [resolutions, setResolutions] = useState<Record<string, 'prayed' | 'missed' | 'exempt'>>(() => {
        const init: Record<string, 'prayed' | 'missed' | 'exempt'> = {};
        unmarkedPrayers.forEach((p) => {
            init[p.key] = 'prayed';
        });
        return init;
    });
    const [exemptDaysEnabled, setExemptDaysEnabled] = useState(false);

    useEffect(() => {
        const init: Record<string, 'prayed' | 'missed' | 'exempt'> = {};
        unmarkedPrayers.forEach((p) => {
            init[p.key] = 'prayed';
        });
        setResolutions(init);

        AsyncStorage.getItem('userEmail').then((email) => {
            getExemptDaysEnabled(email).then((enabled) => {
                setExemptDaysEnabled(enabled);
            });
        });
    }, [unmarkedPrayers]);

    const [saving, setSaving] = useState(false);

    if (!visible || unmarkedPrayers.length === 0) {
        return null;
    }

    const formattedDate = yesterdayDate.toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });

    const handleSetAllPrayed = () => {
        soundHapticService.triggerFeedback();
        const next: Record<string, 'prayed' | 'missed' | 'exempt'> = {};
        unmarkedPrayers.forEach((p) => {
            next[p.key] = 'prayed';
        });
        setResolutions(next);
    };

    const handleSetAllExempt = () => {
        soundHapticService.triggerFeedback();
        const next: Record<string, 'prayed' | 'missed' | 'exempt'> = {};
        unmarkedPrayers.forEach((p) => {
            next[p.key] = 'exempt';
        });
        setResolutions(next);
    };

    const handleToggleSelection = (key: string, choice: 'prayed' | 'missed' | 'exempt') => {
        soundHapticService.triggerFeedback();
        setResolutions((prev) => ({
            ...prev,
            [key]: choice,
        }));
    };

    const handleDismiss = async () => {
        soundHapticService.triggerFeedback();
        const yesterdayStr = getLocalDateStr(yesterdayDate);
        await AsyncStorage.setItem(`dismissedUnmarkedReview_${yesterdayStr}`, 'true').catch(() => {});
        onClose();
    };

    const handleSaveReview = async () => {
        soundHapticService.triggerFeedback();
        setSaving(true);
        try {
            const userEmail = (await AsyncStorage.getItem('userEmail')) || 'guest';
            const emailKey = getEmailKey(userEmail);
            const yesterdayDateStr = getLocalDateStr(yesterdayDate);
            const yesterdayDay = yesterdayDate.getDate();

            // 1. Update Daily Prayer storage for yesterday
            const prayersStorageKey = `todayPrayers_${emailKey}_${yesterdayDateStr}`;
            let dailyPrayers: Record<string, boolean> = {};
            const rawDaily = await AsyncStorage.getItem(prayersStorageKey);
            if (rawDaily) {
                try {
                    dailyPrayers = JSON.parse(rawDaily);
                } catch {
                    dailyPrayers = {};
                }
            }

            // 2. Update Monthly Matrix storage
            const matrixKey = getMonthlyMatrixStorageKey(userEmail);
            let matrix: Record<string, boolean> = {};
            const rawMatrix = await AsyncStorage.getItem(matrixKey);
            if (rawMatrix) {
                try {
                    matrix = JSON.parse(rawMatrix);
                } catch {
                    matrix = {};
                }
            }

            // 3. Load Qaza state and history in case of missed prayers
            const qazaCountsKey = `userQazaCounts_${userEmail || 'guest'}`;
            const qazaHistKey = `userQazaHistory_${userEmail || 'guest'}`;
            const qazaResolvedKey = `userQazaResolvedDates_${userEmail || 'guest'}`;

            let qazaCounts: any = {
                fajr: { remaining: 0, completed: 0 },
                dhuhr: { remaining: 0, completed: 0 },
                asr: { remaining: 0, completed: 0 },
                maghrib: { remaining: 0, completed: 0 },
                isha: { remaining: 0, completed: 0 },
                witr: { remaining: 0, completed: 0 },
            };
            const rawQazaCounts = await AsyncStorage.getItem(qazaCountsKey);
            if (rawQazaCounts) {
                try {
                    qazaCounts = JSON.parse(rawQazaCounts);
                } catch {}
            }

            let qazaHistory: any[] = [];
            const rawQazaHist = await AsyncStorage.getItem(qazaHistKey);
            if (rawQazaHist) {
                try {
                    qazaHistory = JSON.parse(rawQazaHist);
                } catch {}
            }

            let qazaResolved: string[] = [];
            const rawQazaResolved = await AsyncStorage.getItem(qazaResolvedKey);
            if (rawQazaResolved) {
                try {
                    qazaResolved = JSON.parse(rawQazaResolved);
                } catch {}
            }

            let hasNewMissed = false;
            const newHistoryRecords: any[] = [];
            const apiUpdates: Record<string, boolean> = {};
            const missedKeys: QazaPrayerKey[] = [];
            const exemptKeys: QazaPrayerKey[] = [];

            unmarkedPrayers.forEach((p) => {
                const choice = resolutions[p.key] || 'prayed';
                const isCompleted = choice === 'prayed';
                const isExempt = choice === 'exempt';

                // Daily & Matrix flags
                dailyPrayers[p.key] = isCompleted;

                if (isCompleted) {
                    matrix[`${p.key}_${yesterdayDay}`] = true;
                    apiUpdates[p.key] = true;
                } else if (isExempt) {
                    exemptKeys.push(p.key as QazaPrayerKey);
                    // Distinct marker in matrix for monthly log and streak preservation
                    matrix[`${p.key}_${yesterdayDay}`] = true;
                    matrix[`${p.key}_exempt_${yesterdayDay}`] = true;
                } else {
                    missedKeys.push(p.key as QazaPrayerKey);
                    matrix[`${p.key}_${yesterdayDay}`] = false;
                    apiUpdates[p.key] = false;
                    hasNewMissed = true;
                    if (qazaCounts[p.key]) {
                        qazaCounts[p.key].remaining = (qazaCounts[p.key].remaining || 0) + 1;
                    }
                    newHistoryRecords.push({
                        id: `qaza_missed_${Date.now()}_${p.key}`,
                        prayerKey: p.key,
                        prayerName: p.nameEn,
                        timestamp: yesterdayDate.getTime(),
                        dateString: yesterdayDateStr,
                        count: 1,
                    });
                    qazaResolved.push(`${yesterdayDateStr}_${p.key}`);
                }
            });

            // Save app-tracked missed prayers (keyed by date YYYY-MM-DD, ignoring pre-install dates)
            if (missedKeys.length > 0) {
                await recordAppMissedPrayersForDate(yesterdayDateStr, missedKeys, userEmail);
            }
            // Save exempt prayers
            if (exemptKeys.length > 0) {
                await recordExemptPrayersForDate(yesterdayDateStr, exemptKeys, userEmail);
            }

            // Save Daily & Matrix
            await AsyncStorage.setItem(prayersStorageKey, JSON.stringify(dailyPrayers));
            await AsyncStorage.setItem(matrixKey, JSON.stringify(matrix));
            const yesterdayMonthKey = `${yesterdayDate.getFullYear()}_${yesterdayDate.getMonth()}`;
            const specificMonthKey = `userMonthlyMatrix_${emailKey}_${yesterdayMonthKey}`;
            await AsyncStorage.setItem(specificMonthKey, JSON.stringify(matrix)).catch(() => {});
            if (userEmail === 'guest') {
                await AsyncStorage.setItem('userMonthlyMatrix_guest', JSON.stringify(matrix)).catch(() => {});
                await AsyncStorage.setItem(`userMonthlyMatrix_guest_${yesterdayMonthKey}`, JSON.stringify(matrix)).catch(() => {});
            }

            // Save Qaza if any prayers were missed
            if (hasNewMissed) {
                await AsyncStorage.setItem(qazaCountsKey, JSON.stringify(qazaCounts));
                await AsyncStorage.setItem(qazaHistKey, JSON.stringify([...newHistoryRecords, ...qazaHistory]));
                await AsyncStorage.setItem(qazaResolvedKey, JSON.stringify(qazaResolved));
            }

            // Mark yesterday as permanently reviewed so it never reappears
            await AsyncStorage.setItem(`lastReviewedUnmarkedDate_${emailKey}`, yesterdayDateStr);

            // Cloud sync if available
            try {
                const token = await AsyncStorage.getItem('userToken');
                if (token && userEmail !== 'guest') {
                    fetch(`${API_BASE_URL}/save-progress`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({
                            email: userEmail,
                            date_str: yesterdayDateStr,
                            ...apiUpdates,
                        }),
                    }).catch(() => {});
                }
            } catch {}

            onSaveSuccess?.();
            onClose();
        } catch {
            onClose();
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={handleDismiss}>
            <View style={styles.backdrop}>
                <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={handleDismiss} />
                <View
                    style={[
                        styles.sheet,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    {/* Drag Handle */}
                    <View style={styles.handleWrapper}>
                        <View style={[styles.handle, { backgroundColor: colors.border }]} />
                    </View>

                    {/* Modal Header */}
                    <View style={styles.headerRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.title, { color: colors.text, fontFamily: fonts.bold }]}>
                                {isUrdu
                                    ? `گزشتہ کل کی نمازوں کا جائزہ (${formattedDate})`
                                    : `Review Yesterday's Prayers (${formattedDate})`}
                            </Text>
                            <Text style={[styles.subtext, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {isUrdu
                                    ? 'کیا آپ نے یہ نمازیں ادا کیں یا قضا ہو گئیں؟'
                                    : 'Did you offer these prayers or were they missed?'}
                            </Text>
                        </View>
                        <TouchableOpacity
                            onPress={handleDismiss}
                            style={styles.closeButton}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Ionicons name="close" size={22} color={colors.secondaryText} />
                        </TouchableOpacity>
                    </View>

                    {/* Quick Action: Mark All as Prayed (and optional Exempt All) */}
                    <View style={styles.quickActionRow}>
                        <TouchableOpacity
                            style={[
                                styles.quickActionBtn,
                                {
                                    backgroundColor: isDark ? '#143323' : '#E8F5E9',
                                    borderColor: colors.primary,
                                },
                            ]}
                            onPress={handleSetAllPrayed}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="checkmark-done-outline" size={16} color={colors.primary} />
                            <Text style={[styles.quickActionText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                                {isUrdu ? 'سبھی ادا شدہ درج کریں' : 'Mark All as Prayed'}
                            </Text>
                        </TouchableOpacity>

                        {exemptDaysEnabled && (
                            <TouchableOpacity
                                style={[
                                    styles.quickActionBtn,
                                    {
                                        backgroundColor: isDark ? '#261D36' : '#F5F3FF',
                                        borderColor: '#8B5CF6',
                                        marginLeft: 8,
                                    },
                                ]}
                                onPress={handleSetAllExempt}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="shield-checkmark-outline" size={15} color="#8B5CF6" />
                                <Text style={[styles.quickActionText, { color: '#8B5CF6', fontFamily: fonts.semiBold }]}>
                                    {isUrdu ? 'سبھی رخصت' : 'Exempt All'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {/* Unmarked Prayers List */}
                    <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent}>
                        {unmarkedPrayers.map((prayer) => {
                            const choice = resolutions[prayer.key] || 'prayed';
                            const isPrayed = choice === 'prayed';
                            const isMissed = choice === 'missed';
                            const isExempt = choice === 'exempt';

                            return (
                                <View
                                    key={prayer.key}
                                    style={[
                                        styles.prayerCard,
                                        {
                                            backgroundColor: isDark ? '#1a2923' : '#f8fafc',
                                            borderColor: colors.border,
                                        },
                                    ]}
                                >
                                    <View style={styles.prayerLeft}>
                                        <View
                                            style={[
                                                styles.prayerIconBox,
                                                { backgroundColor: isDark ? '#22382c' : '#e2e8f0' },
                                            ]}
                                        >
                                            <Ionicons name={prayer.icon} size={18} color={colors.primary} />
                                        </View>
                                        <Text style={[styles.prayerName, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                            {isUrdu ? prayer.nameUr : prayer.nameEn}
                                        </Text>
                                    </View>

                                    {/* Action Pills */}
                                    <View style={styles.pillsRow}>
                                        <TouchableOpacity
                                            style={[
                                                styles.pillBtn,
                                                isPrayed
                                                    ? [styles.pillActivePrayed, { backgroundColor: colors.primary, borderColor: colors.primary }]
                                                    : [styles.pillInactive, { borderColor: colors.border }],
                                            ]}
                                            onPress={() => handleToggleSelection(prayer.key, 'prayed')}
                                            activeOpacity={0.8}
                                        >
                                            <Ionicons
                                                name="checkmark"
                                                size={14}
                                                color={isPrayed ? '#FFFFFF' : colors.secondaryText}
                                            />
                                            <Text
                                                style={[
                                                    styles.pillText,
                                                    {
                                                        color: isPrayed ? '#FFFFFF' : colors.text,
                                                        fontFamily: isPrayed ? fonts.bold : fonts.medium,
                                                    },
                                                ]}
                                            >
                                                {isUrdu ? 'ادا کی' : 'I Prayed'}
                                            </Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={[
                                                styles.pillBtn,
                                                isMissed
                                                    ? [styles.pillActiveMissed, { backgroundColor: '#DC2626', borderColor: '#DC2626' }]
                                                    : [styles.pillInactive, { borderColor: colors.border }],
                                            ]}
                                            onPress={() => handleToggleSelection(prayer.key, 'missed')}
                                            activeOpacity={0.8}
                                        >
                                            <Ionicons
                                                name="time-outline"
                                                size={14}
                                                color={isMissed ? '#FFFFFF' : colors.secondaryText}
                                            />
                                            <Text
                                                style={[
                                                    styles.pillText,
                                                    {
                                                        color: isMissed ? '#FFFFFF' : colors.text,
                                                        fontFamily: isMissed ? fonts.bold : fonts.medium,
                                                    },
                                                ]}
                                            >
                                                {isUrdu ? 'قضا' : 'Missed'}
                                            </Text>
                                        </TouchableOpacity>

                                        {exemptDaysEnabled && (
                                            <TouchableOpacity
                                                style={[
                                                    styles.pillBtn,
                                                    isExempt
                                                        ? [{ backgroundColor: '#8B5CF6', borderColor: '#8B5CF6' }]
                                                        : [styles.pillInactive, { borderColor: colors.border }],
                                                ]}
                                                onPress={() => handleToggleSelection(prayer.key, 'exempt')}
                                                activeOpacity={0.8}
                                            >
                                                <Ionicons
                                                    name="shield-checkmark-outline"
                                                    size={13}
                                                    color={isExempt ? '#FFFFFF' : colors.secondaryText}
                                                />
                                                <Text
                                                    style={[
                                                        styles.pillText,
                                                        {
                                                            color: isExempt ? '#FFFFFF' : colors.text,
                                                            fontFamily: isExempt ? fonts.bold : fonts.medium,
                                                        },
                                                    ]}
                                                >
                                                    {isUrdu ? 'رخصت' : 'Exempt'}
                                                </Text>
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </View>
                            );
                        })}
                    </ScrollView>

                    {/* Bottom Save Action Button */}
                    <View style={styles.footer}>
                        <TouchableOpacity
                            style={[
                                styles.saveButton,
                                { backgroundColor: colors.primary },
                                saving && { opacity: 0.7 },
                            ]}
                            onPress={handleSaveReview}
                            disabled={saving}
                            activeOpacity={0.85}
                        >
                            <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" />
                            <Text style={[styles.saveButtonText, { fontFamily: fonts.bold }]}>
                                {isUrdu ? 'جائزہ محفوظ کریں' : 'Save Review'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    sheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderWidth: 1,
        borderBottomWidth: 0,
        maxHeight: '85%',
        paddingBottom: 24,
    },
    handleWrapper: {
        alignItems: 'center',
        paddingVertical: 10,
    },
    handle: {
        width: 38,
        height: 4,
        borderRadius: 2,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingBottom: 8,
    },
    title: {
        fontSize: 16.5,
        lineHeight: 22,
    },
    subtext: {
        fontSize: 13,
        marginTop: 3,
    },
    closeButton: {
        padding: 4,
        marginLeft: 10,
    },
    quickActionRow: {
        flexDirection: 'row',
        paddingHorizontal: 20,
        paddingVertical: 6,
    },
    quickActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
    },
    quickActionText: {
        fontSize: 12,
    },
    listScroll: {
        maxHeight: 260,
    },
    listContent: {
        paddingHorizontal: 20,
        paddingVertical: 8,
        gap: 10,
    },
    prayerCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    prayerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    prayerIconBox: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
    },
    prayerName: {
        fontSize: 14.5,
    },
    pillsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    pillBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        borderWidth: 1,
    },
    pillActivePrayed: {},
    pillActiveMissed: {},
    pillInactive: {
        backgroundColor: 'transparent',
    },
    pillText: {
        fontSize: 12,
    },
    footer: {
        paddingHorizontal: 20,
        paddingTop: 12,
    },
    saveButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 13,
        borderRadius: 12,
    },
    saveButtonText: {
        color: '#FFFFFF',
        fontSize: 14.5,
    },
});
