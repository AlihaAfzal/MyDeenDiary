import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Platform,
    Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import {
    loadPerPrayerAlertModes,
    savePerPrayerAlertModes,
    PrayerNotificationAlertMode,
    PrayerKey,
    DEFAULT_PRAYER_ALERT_MODES,
} from '../services/prayerTimeService';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export interface PrayerAlertsSheetProps {
    visible?: boolean;
    onClose?: () => void;
    inline?: boolean;
    userEmail?: string;
    onSaved?: (modes: Record<PrayerKey, PrayerNotificationAlertMode>) => void;
}

interface AlertModeOption {
    id: PrayerNotificationAlertMode;
    labelEn: string;
    labelUr: string;
    icon: keyof typeof Ionicons.glyphMap;
    shortLabelEn: string;
    shortLabelUr: string;
}

const ALERT_MODE_OPTIONS: AlertModeOption[] = [
    {
        id: 'adhan',
        labelEn: 'Adhan Sound',
        labelUr: 'اذان کی آواز',
        shortLabelEn: 'Adhan',
        shortLabelUr: 'اذان',
        icon: 'volume-high',
    },
    {
        id: 'tone',
        labelEn: 'Standard Tone',
        labelUr: 'معیاری ٹون',
        shortLabelEn: 'Tone',
        shortLabelUr: 'ٹون',
        icon: 'musical-notes',
    },
    {
        id: 'silent',
        labelEn: 'Silent Banner',
        labelUr: 'خاموش بینر',
        shortLabelEn: 'Silent',
        shortLabelUr: 'خاموش',
        icon: 'notifications-outline',
    },
    {
        id: 'off',
        labelEn: 'Off',
        labelUr: 'بند',
        shortLabelEn: 'Off',
        shortLabelUr: 'بند',
        icon: 'notifications-off-outline',
    },
];

const PRAYERS_LIST: { key: PrayerKey; nameEn: string; nameUr: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'fajr', nameEn: 'Fajr', nameUr: 'فجر', icon: 'partly-sunny-outline' },
    { key: 'dhuhr', nameEn: 'Dhuhr', nameUr: 'ظہر', icon: 'sunny-outline' },
    { key: 'asr', nameEn: 'Asr', nameUr: 'عصر', icon: 'sunny' },
    { key: 'maghrib', nameEn: 'Maghrib', nameUr: 'مغرب', icon: 'cloudy-night-outline' },
    { key: 'isha', nameEn: 'Isha', nameUr: 'عشاء', icon: 'moon-outline' },
];

export default function PrayerAlertsSheet({
    visible = false,
    onClose,
    inline = false,
    userEmail,
    onSaved,
}: PrayerAlertsSheetProps) {
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();

    const [alertModes, setAlertModes] = useState<Record<PrayerKey, PrayerNotificationAlertMode>>(DEFAULT_PRAYER_ALERT_MODES);
    const [loading, setLoading] = useState(true);
    const [isPlayingAdhan, setIsPlayingAdhan] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(false);

    const loadModes = useCallback(async () => {
        try {
            setLoading(true);
            const loaded = await loadPerPrayerAlertModes(userEmail);
            setAlertModes(loaded);
        } catch {
            setAlertModes(DEFAULT_PRAYER_ALERT_MODES);
        } finally {
            setLoading(false);
        }
    }, [userEmail]);

    useEffect(() => {
        if (visible || inline) {
            loadModes();
        }
        return () => {
            soundHapticService.stopAdhanPreview();
            setIsPlayingAdhan(false);
        };
    }, [visible, inline, loadModes]);

    const handleSelectModeForPrayer = async (prayer: PrayerKey, mode: PrayerNotificationAlertMode) => {
        soundHapticService.triggerFeedback();
        const updated = {
            ...alertModes,
            [prayer]: mode,
        };
        setAlertModes(updated);
        await savePerPrayerAlertModes(updated, userEmail);
        if (onSaved) {
            onSaved(updated);
        }
    };

    const handleApplyAll = async (mode: PrayerNotificationAlertMode) => {
        soundHapticService.triggerFeedback();
        const updated: Record<PrayerKey, PrayerNotificationAlertMode> = {
            fajr: mode,
            dhuhr: mode,
            asr: mode,
            maghrib: mode,
            isha: mode,
        };
        setAlertModes(updated);
        await savePerPrayerAlertModes(updated, userEmail);
        if (onSaved) {
            onSaved(updated);
        }
    };

    const handleToggleAdhanPreview = async () => {
        soundHapticService.triggerFeedback();
        if (isPlayingAdhan) {
            soundHapticService.stopAdhanPreview();
            setIsPlayingAdhan(false);
        } else {
            setIsPlayingAdhan(true);
            const started = await soundHapticService.playAdhanPreview(() => {
                setIsPlayingAdhan(false);
            });
            if (!started) {
                setIsPlayingAdhan(false);
            }
        }
    };

    const handleClose = () => {
        soundHapticService.triggerFeedback();
        soundHapticService.stopAdhanPreview();
        setIsPlayingAdhan(false);
        if (onClose) {
            onClose();
        }
    };

    const renderContent = () => (
        <View style={inline ? styles.inlineContainer : styles.sheetInner}>
            {!inline && (
                <View style={styles.sheetHandleContainer}>
                    <View style={[styles.sheetHandleBar, { backgroundColor: isDark ? '#374151' : '#D1D5DB' }]} />
                </View>
            )}

            {/* Header with Title and Preview Sound Button */}
            <View style={styles.headerRow}>
                <View style={styles.headerTextGroup}>
                    <View style={styles.titleWithIconRow}>
                        <View style={[styles.titleIconBox, { backgroundColor: isDark ? 'rgba(52, 211, 153, 0.15)' : 'rgba(13, 92, 58, 0.1)' }]}>
                            <Ionicons name="notifications" size={18} color={colors.primary} />
                        </View>
                        <Text style={[styles.sheetTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.sheetTitleUrdu]}>
                            {isUrdu ? 'نماز کی اذان و نوٹیفکیشن الرٹس' : 'Prayer Notification Alerts'}
                        </Text>
                    </View>
                    <Text style={[styles.sheetSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.sheetSubtitleUrdu]}>
                        {isUrdu
                            ? 'ہر نماز کے لیے انفرادی طور پر اذان کی آواز، معیاری ٹون یا خاموش الرٹ سیٹ کریں۔'
                            : 'Set custom Adhan sound, standard tone, silent banner, or turn off alerts for each prayer.'}
                    </Text>
                </View>

                {!inline && (
                    <TouchableOpacity
                        style={[styles.closeIconButton, { backgroundColor: isDark ? '#1F2937' : '#F3F4F6' }]}
                        onPress={handleClose}
                        activeOpacity={0.7}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="close" size={20} color={colors.text} />
                    </TouchableOpacity>
                )}
            </View>

            {/* 3 Clean Global Mode Cards (Default View) */}
            <View style={{ gap: 8, marginBottom: 14 }}>
                {[
                    {
                        id: 'adhan' as PrayerNotificationAlertMode,
                        titleEn: 'Adhan Sound',
                        titleUr: 'اذان کی آواز',
                        descEn: 'Hear the call to prayer for all 5 daily prayers',
                        descUr: 'پانچوں نمازوں پر اذان کی آواز سنیں',
                        icon: 'volume-high-outline' as const,
                    },
                    {
                        id: 'silent' as PrayerNotificationAlertMode,
                        titleEn: 'Silent',
                        titleUr: 'خاموش',
                        descEn: 'Quiet visual notification banner without sound',
                        descUr: 'بغیر آواز کے صرف خاموش نوٹیفکیشن بینر',
                        icon: 'notifications-off-outline' as const,
                    },
                    {
                        id: 'off' as PrayerNotificationAlertMode,
                        titleEn: 'Off',
                        titleUr: 'بند',
                        descEn: 'Turn off prayer alert notifications',
                        descUr: 'نماز کے نوٹیفکیشن الرٹس بند رکھیں',
                        icon: 'close-circle-outline' as const,
                    },
                ].map((opt) => {
                    const allMatch = Object.values(alertModes).every((m) => m === opt.id);
                    return (
                        <TouchableOpacity
                            key={opt.id}
                            style={[
                                styles.prayerRowCard,
                                {
                                    backgroundColor: allMatch ? (isDark ? 'rgba(13, 92, 58, 0.22)' : '#F0FDF4') : (isDark ? '#17221B' : '#FFFFFF'),
                                    borderColor: allMatch ? colors.primary : colors.border,
                                    paddingVertical: 11,
                                },
                            ]}
                            onPress={() => handleApplyAll(opt.id)}
                            activeOpacity={0.75}
                        >
                            <View style={[styles.prayerInfoLeft, { flex: 1 }]}>
                                <View style={[styles.prayerMiniIconBox, { backgroundColor: allMatch ? colors.primary : (isDark ? 'rgba(52, 211, 153, 0.1)' : 'rgba(13, 92, 58, 0.08)') }]}>
                                    <Ionicons name={opt.icon} size={17} color={allMatch ? '#FFFFFF' : colors.primary} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={[styles.prayerRowName, { color: colors.text, fontFamily: allMatch ? fonts.bold : fonts.semiBold }, isUrdu && styles.prayerRowNameUrdu]}>
                                        {isUrdu ? opt.titleUr : opt.titleEn}
                                    </Text>
                                    <Text style={{ fontSize: 11.5, color: colors.secondaryText, fontFamily: fonts.regular, marginTop: 1 }} numberOfLines={1}>
                                        {isUrdu ? opt.descUr : opt.descEn}
                                    </Text>
                                </View>
                            </View>
                            <Ionicons
                                name={allMatch ? 'checkmark-circle' : 'ellipse-outline'}
                                size={20}
                                color={allMatch ? colors.primary : colors.secondaryText}
                            />
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Audio Preview Action Card (Visible when Adhan is active) */}
            {Object.values(alertModes).some((m) => m === 'adhan') && (
            <View style={[styles.previewSoundCard, { backgroundColor: isDark ? '#14241C' : '#F0F8F3', borderColor: isDark ? 'rgba(52, 211, 153, 0.25)' : 'rgba(13, 92, 58, 0.18)' }]}>
                <View style={styles.previewLeft}>
                    <Ionicons
                        name={isPlayingAdhan ? 'volume-high' : 'musical-note-outline'}
                        size={20}
                        color={colors.primary}
                    />
                    <View style={styles.previewTextCol}>
                        <Text style={[styles.previewTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 13.5 }]}>
                            {isUrdu ? 'اذان کی آواز سنیں' : 'Preview Adhan Sound'}
                        </Text>
                        <Text style={[styles.previewSubtext, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 11.5 }]}>
                            {isPlayingAdhan
                                ? (isUrdu ? 'اذان کی آواز چل رہی ہے...' : 'Audio playing now...')
                                : (isUrdu ? 'اذان الرٹ سننے کے لیے دبائیں' : 'Tap to listen to the Adhan alert')}
                        </Text>
                    </View>
                </View>

                <TouchableOpacity
                    style={[
                        styles.previewPlayButton,
                        {
                            backgroundColor: isPlayingAdhan ? '#DC2626' : colors.primary,
                        },
                    ]}
                    onPress={handleToggleAdhanPreview}
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name={isPlayingAdhan ? 'stop' : 'play'}
                        size={15}
                        color="#FFFFFF"
                        style={{ marginRight: 5 }}
                    />
                    <Text style={[styles.previewPlayButtonText, { fontFamily: fonts.bold }]}>
                        {isPlayingAdhan ? (isUrdu ? 'روکیں' : 'Stop') : (isUrdu ? 'آواز سنیں' : 'Preview')}
                    </Text>
                </TouchableOpacity>
            </View>
            )}

            <View style={[styles.divider, { backgroundColor: colors.borderLight }]} />

            {/* Collapsible Advanced Settings Toggle */}
            <TouchableOpacity
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 10,
                    paddingHorizontal: 4,
                }}
                onPress={() => {
                    soundHapticService.triggerFeedback();
                    setShowAdvanced((prev) => !prev);
                }}
                activeOpacity={0.7}
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Ionicons name="options-outline" size={17} color={colors.primary} />
                    <View>
                        <Text style={[styles.sectionHeading, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 13.5 }]}>
                            {isUrdu ? 'ایڈوانسڈ سیٹنگز' : 'Advanced Settings'}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: colors.secondaryText, fontFamily: fonts.regular }}>
                            {isUrdu ? 'ہر نماز کے لیے الگ الرٹ ترتیب دیں' : 'Customize per prayer'}
                        </Text>
                    </View>
                </View>
                <Ionicons
                    name={showAdvanced ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.secondaryText}
                />
            </TouchableOpacity>

            {/* Per-Prayer Individual Rows (Hidden until Advanced Settings expanded) */}
            {showAdvanced && (
            <View style={[styles.prayerListContainer, { marginTop: 6 }]}>

                {loading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="small" color={colors.primary} />
                    </View>
                ) : (
                    <View style={styles.prayerRowsList}>
                        {PRAYERS_LIST.map((prayerItem) => {
                            const currentMode = alertModes[prayerItem.key] || 'adhan';
                            return (
                                <View
                                    key={prayerItem.key}
                                    style={[
                                        styles.prayerRowCard,
                                        {
                                            backgroundColor: isDark ? '#17221B' : '#FFFFFF',
                                            borderColor: colors.border,
                                        },
                                    ]}
                                >
                                    {/* Left: Prayer Name & Icon */}
                                    <View style={styles.prayerInfoLeft}>
                                        <View style={[styles.prayerMiniIconBox, { backgroundColor: isDark ? 'rgba(52, 211, 153, 0.1)' : 'rgba(13, 92, 58, 0.08)' }]}>
                                            <Ionicons name={prayerItem.icon} size={16} color={colors.primary} />
                                        </View>
                                        <Text style={[styles.prayerRowName, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && styles.prayerRowNameUrdu]}>
                                            {isUrdu ? prayerItem.nameUr : prayerItem.nameEn}
                                        </Text>
                                    </View>

                                    {/* Right: 4-Segment Compact Mode Selector */}
                                    <View style={[styles.modeSelectorSegment, { backgroundColor: isDark ? '#111827' : '#F3F4F6' }]}>
                                        {ALERT_MODE_OPTIONS.map((opt) => {
                                            const isSelected = currentMode === opt.id;
                                            return (
                                                <TouchableOpacity
                                                    key={opt.id}
                                                    style={[
                                                        styles.segmentButton,
                                                        isSelected && [
                                                            styles.segmentButtonActive,
                                                            { backgroundColor: colors.primary },
                                                        ],
                                                    ]}
                                                    onPress={() => handleSelectModeForPrayer(prayerItem.key, opt.id)}
                                                    activeOpacity={0.75}
                                                >
                                                    <Ionicons
                                                        name={opt.icon}
                                                        size={13}
                                                        color={isSelected ? '#FFFFFF' : (isDark ? '#9CA3AF' : '#6B7280')}
                                                        style={{ marginBottom: 1 }}
                                                    />
                                                    <Text
                                                        style={[
                                                            styles.segmentButtonText,
                                                            {
                                                                color: isSelected ? '#FFFFFF' : (isDark ? '#9CA3AF' : '#6B7280'),
                                                                fontFamily: isSelected ? fonts.bold : fonts.medium,
                                                            },
                                                            isUrdu && { fontSize: 10 },
                                                        ]}
                                                    >
                                                        {isUrdu ? opt.shortLabelUr : opt.shortLabelEn}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                )}
            </View>
            )}

            {/* Bottom Note */}
            <View style={styles.infoNoteRow}>
                <Ionicons name="information-circle-outline" size={14} color={colors.secondaryText} style={{ marginTop: 2, marginRight: 6 }} />
                <Text style={[styles.infoNoteText, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 11 }]}>
                    {isUrdu
                        ? 'الرٹس آپ کے منتخب شہر کے اوقات کے مطابق خودکار طریقے سے ری شیڈول ہو جاتے ہیں۔'
                        : 'Prayer notifications sync automatically with your active city and calculation method.'}
                </Text>
            </View>

            {/* Bottom Done Button (Modal Mode Only) */}
            {!inline && (
                <TouchableOpacity
                    style={[styles.doneButton, { backgroundColor: colors.primary }]}
                    onPress={handleClose}
                    activeOpacity={0.8}
                >
                    <Ionicons name="checkmark-sharp" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={[styles.doneButtonText, { fontFamily: fonts.bold }]}>
                        {isUrdu ? 'مکمل' : 'Done'}
                    </Text>
                </TouchableOpacity>
            )}
        </View>
    );

    if (inline) {
        return renderContent();
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={handleClose}
        >
            <View style={styles.modalBackdrop}>
                <TouchableOpacity
                    style={styles.backdropDismiss}
                    activeOpacity={1}
                    onPress={handleClose}
                />
                <View
                    style={[
                        styles.bottomSheetContainer,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        bounces={false}
                        contentContainerStyle={styles.scrollContent}
                    >
                        {renderContent()}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        justifyContent: 'flex-end',
    },
    backdropDismiss: {
        flex: 1,
    },
    bottomSheetContainer: {
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        borderWidth: 1,
        borderBottomWidth: 0,
        maxHeight: SCREEN_HEIGHT * 0.88,
        ...Platform.select({
            ios: {
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: -6 },
                shadowOpacity: 0.16,
                shadowRadius: 14,
            },
            android: {
                elevation: 16,
            },
        }),
    },
    scrollContent: {
        paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    },
    sheetInner: {
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    inlineContainer: {
        paddingVertical: 4,
    },
    sheetHandleContainer: {
        alignItems: 'center',
        paddingVertical: 8,
    },
    sheetHandleBar: {
        width: 44,
        height: 5,
        borderRadius: 3,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        marginTop: 4,
        marginBottom: 12,
    },
    headerTextGroup: {
        flex: 1,
        marginRight: 10,
    },
    titleWithIconRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 4,
    },
    titleIconBox: {
        width: 32,
        height: 32,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    sheetTitle: {
        fontSize: 18,
        letterSpacing: -0.2,
    },
    sheetTitleUrdu: {
        fontSize: 17,
        lineHeight: 25,
    },
    sheetSubtitle: {
        fontSize: 13,
        lineHeight: 18,
        marginTop: 2,
    },
    sheetSubtitleUrdu: {
        fontSize: 12.5,
        lineHeight: 19,
    },
    closeIconButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    previewSoundCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 14,
    },
    previewLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: 10,
    },
    previewTextCol: {
        marginLeft: 10,
        flex: 1,
    },
    previewTitle: {
        fontSize: 13.5,
    },
    previewSubtext: {
        fontSize: 11.5,
        marginTop: 1,
    },
    previewPlayButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 20,
    },
    previewPlayButtonText: {
        color: '#FFFFFF',
        fontSize: 12,
    },
    applyAllSection: {
        marginBottom: 12,
    },
    sectionTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    sectionHeading: {
        fontSize: 13,
        marginLeft: 6,
    },
    applyAllPillsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 6,
    },
    applyAllPill: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
    },
    applyAllPillText: {
        fontSize: 11.5,
    },
    divider: {
        height: 1,
        marginVertical: 12,
    },
    prayerListContainer: {
        marginBottom: 12,
    },
    loadingContainer: {
        paddingVertical: 20,
        alignItems: 'center',
    },
    prayerRowsList: {
        gap: 8,
    },
    prayerRowCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 14,
        borderWidth: 1,
    },
    prayerInfoLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: 8,
    },
    prayerMiniIconBox: {
        width: 28,
        height: 28,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 8,
    },
    prayerRowName: {
        fontSize: 14.5,
    },
    prayerRowNameUrdu: {
        fontSize: 14,
    },
    modeSelectorSegment: {
        flexDirection: 'row',
        borderRadius: 10,
        padding: 2,
    },
    segmentButton: {
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 5,
        paddingHorizontal: 8,
        borderRadius: 8,
        minWidth: 46,
    },
    segmentButtonActive: {
        ...Platform.select({
            ios: {
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.15,
                shadowRadius: 3,
            },
            android: {
                elevation: 2,
            },
        }),
    },
    segmentButtonText: {
        fontSize: 10,
    },
    infoNoteRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 16,
        paddingHorizontal: 2,
    },
    infoNoteText: {
        fontSize: 11.5,
        lineHeight: 16,
        flex: 1,
    },
    doneButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 13,
        borderRadius: 14,
    },
    doneButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
    },
});
