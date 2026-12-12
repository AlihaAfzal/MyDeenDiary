import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    BackHandler,
    Modal,
    TextInput,
    Alert,
    Switch,
    NativeSyntheticEvent,
    NativeScrollEvent,
    Dimensions,
    KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { azkarCollections } from '../data/azkarData';
import { DAILY_SURAHS, DailySurahItem, UrduTranslationEdition } from '../data/dailySurahsData';
import ClockTimePicker, { createClockTime, formatClockTime, parseClockTime } from '../components/ClockTimePicker';
import AyahMarker from '../components/AyahMarker';
import WalkthroughModal, { useFirstWalkthrough } from '../components/WalkthroughModal';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic } from '../context/ArabicContext';
import { soundHapticService } from '../services/soundHapticsService';
import { scheduleCustomDuaReminder, cancelCustomDuaReminder } from '../services/notificationService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TAB_KEYS: ('azkar' | 'surahs' | 'custom')[] = ['azkar', 'surahs', 'custom'];
const AZKAR_CATEGORY_LEGACY_KEYS = Object.keys(azkarCollections).map(key => `azkar_category_${key}`);

const MORNING_SURAH_TITLES = [
    { en: 'Al-Ikhlas', ur: 'سورۃ الاخلاص' },
    { en: 'Al-Falaq', ur: 'سورۃ الفلق' },
    { en: 'An-Nas', ur: 'سورۃ الناس' },
];

export interface CustomDuaItem {
    id: string;
    title: string;
    arabic?: string;
    meaning?: string;
    targetCount: number;
    currentCount: number;
    reminderEnabled: boolean;
    reminderHour?: number;
    reminderMinute?: number;
    notificationId?: string;
    createdAt: number;
}

export default function AzkarLibraryScreen({ navigation, route }: any) {
    const { colors, isDark } = useTheme();
    const { t, isUrdu, fonts } = useLanguage();
    const { getArabicStyle: getDefaultArabicStyle, getUrduStyle, fontFamily, arabicFont, arabicFontSize: globalArabicFontSize, arabicColor, urduColor } = useArabic();
    const [arabicFontSize, setArabicFontSize] = useState(24);
    const getArabicStyle = (factor = 1) => getDefaultArabicStyle(factor * arabicFontSize / globalArabicFontSize);

    // Synchronously parse route params on initial render to prevent 1-second flash glitch
    const rawInitialParams = route?.params?.params || route?.params;
    const initialCategory =
        rawInitialParams?.category ||
        rawInitialParams?.initialCategory ||
        (rawInitialParams?.initialTab === 'morning' || rawInitialParams?.initialTab === 'evening'
            ? rawInitialParams?.initialTab
            : null);
    const initialTab: 'azkar' | 'surahs' | 'custom' =
        rawInitialParams?.initialTab === 'surahs' || rawInitialParams?.initialTab === 'custom'
            ? rawInitialParams?.initialTab
            : 'azkar';

    // Primary Tab: 'azkar' | 'surahs' | 'custom'
    const [activeTab, setActiveTab] = useState<'azkar' | 'surahs' | 'custom'>(initialTab);
    const pagerScrollRef = useRef<any>(null);

    // Azkar Collection States (immediately opens Morning/Evening Azkar on render #1 without flashing hub)
    const [selectedCategoryKey, setSelectedCategoryKey] = useState<string | null>(
        initialCategory === 'morning' || initialCategory === 'evening' ? initialCategory : null
    );
    const [counterState, setCounterState] = useState<Record<string, number>>({});
    const [showRecitationOptions, setShowRecitationOptions] = useState(false);
    const [showTransliteration, setShowTransliteration] = useState(false);
    const [showTranslation, setShowTranslation] = useState(false);

    // Daily Surahs States
    const [selectedSurah, setSelectedSurah] = useState<DailySurahItem | null>(null);
    const [urduEdition, setUrduEdition] = useState<UrduTranslationEdition>('jalandhari');
    const [surahReadingMode, setSurahReadingMode] = useState<'translation' | 'mushaf'>('mushaf');
    const [surahSettingsModalVisible, setSurahSettingsModalVisible] = useState<boolean>(false);
    const mushafScrollRef = useRef<any>(null);
    const [hasResumedBookmark, setHasResumedBookmark] = useState<boolean>(false);

    const firstAzkarItemRef = useRef<React.ComponentRef<typeof View>>(null);
    const azkarSpotlightKey = selectedCategoryKey
        ? 'azkar_category'
        : selectedSurah ? null : 'azkar';
    const azkarSpotlight = useFirstWalkthrough(
        azkarSpotlightKey,
        selectedCategoryKey ? AZKAR_CATEGORY_LEGACY_KEYS : undefined
    );

    // Handle deep-linking via route params (from Home Azkar "Read Now" or Notifications)
    const applyRouteParams = useCallback(() => {
        const rawParams = route?.params?.params || route?.params;
        const cat =
            rawParams?.category ||
            rawParams?.initialCategory ||
            (rawParams?.initialTab === 'morning' || rawParams?.initialTab === 'evening' ? rawParams?.initialTab : null);
        const tab = rawParams?.initialTab;

        if (cat === 'morning' || cat === 'evening') {
            setSelectedSurah(null);
            setActiveTab('azkar');
            setSelectedCategoryKey(cat);
            pagerScrollRef.current?.scrollTo({ x: 0, animated: false });
        } else if (tab === 'surahs') {
            setSelectedCategoryKey(null);
            setActiveTab('surahs');
            const idx = TAB_KEYS.indexOf('surahs');
            pagerScrollRef.current?.scrollTo({ x: idx * SCREEN_WIDTH, animated: false });
        } else if (tab === 'custom') {
            setSelectedCategoryKey(null);
            setActiveTab('custom');
            const idx = TAB_KEYS.indexOf('custom');
            pagerScrollRef.current?.scrollTo({ x: idx * SCREEN_WIDTH, animated: false });
        }
    }, [route?.params]);

    useEffect(() => {
        applyRouteParams();
    }, [applyRouteParams]);

    useFocusEffect(
        useCallback(() => {
            applyRouteParams();
        }, [applyRouteParams])
    );

    const handleTabPress = (tabKey: 'azkar' | 'surahs' | 'custom') => {
        soundHapticService.triggerFeedback();
        setActiveTab(tabKey);
        const idx = TAB_KEYS.indexOf(tabKey);
        if (idx >= 0) {
            pagerScrollRef.current?.scrollTo({ x: idx * SCREEN_WIDTH, animated: true });
        }
    };

    const handleHorizontalScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = event.nativeEvent.contentOffset.x;
        const pageIndex = Math.round(offsetX / SCREEN_WIDTH);
        if (pageIndex >= 0 && pageIndex < TAB_KEYS.length) {
            const nextTab = TAB_KEYS[pageIndex];
            if (nextTab !== activeTab) {
                soundHapticService.triggerFeedback();
                setActiveTab(nextTab);
            }
        }
    };

    // Keep pager synced when returning to main hub from category or surah reader
    useEffect(() => {
        if (selectedCategoryKey === null && selectedSurah === null) {
            const idx = TAB_KEYS.indexOf(activeTab);
            if (idx >= 0) {
                setTimeout(() => {
                    pagerScrollRef.current?.scrollTo({ x: idx * SCREEN_WIDTH, animated: false });
                }, 40);
            }
        }
    }, [selectedCategoryKey, selectedSurah]);

    const handleSelectSurahReadingMode = (mode: 'translation' | 'mushaf') => {
        soundHapticService.triggerFeedback();
        setSurahReadingMode(mode);
        AsyncStorage.setItem('azkarSurahMode_' + userEmail, mode).catch(() => {});
    };

    const handleAdjustFontSize = (delta: number) => {
        soundHapticService.triggerFeedback();
        const newSize = Math.min(40, Math.max(16, arabicFontSize + delta));
        setArabicFontSize(newSize);
        void AsyncStorage.setItem('azkarArabicFontSize_' + userEmail, String(newSize)).catch(() => {});
    };

    // Auto-Resume / Bookmark restoration when opening Surah in Mushaf mode
    useEffect(() => {
        if (selectedSurah && surahReadingMode === 'mushaf') {
            const key = `mushafBookmark_${selectedSurah.id}`;
            AsyncStorage.getItem(key).then((savedY) => {
                if (savedY) {
                    const y = Number(savedY);
                    if (y > 40) {
                        setTimeout(() => {
                            mushafScrollRef.current?.scrollTo({ y, animated: true });
                            setHasResumedBookmark(true);
                            setTimeout(() => setHasResumedBookmark(false), 3500);
                        }, 280);
                    }
                }
            }).catch(() => {});
        } else {
            setHasResumedBookmark(false);
        }
    }, [selectedSurah, surahReadingMode]);

    const handleMushafScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const y = event.nativeEvent.contentOffset.y;
        if (selectedSurah && surahReadingMode === 'mushaf' && y >= 0) {
            const key = `mushafBookmark_${selectedSurah.id}`;
            AsyncStorage.setItem(key, String(Math.round(y))).catch(() => {});
        }
    };

    // Arabic-Urdu Numeral converter for traditional Quran ayah symbols (e.g. ۝۱)
    const toArabicUrduNumerals = (num: number): string => {
        const arabicDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
        return num
            .toString()
            .split('')
            .map((digit) => arabicDigits[parseInt(digit, 10)] ?? digit)
            .join('');
    };

    // Custom Duas States
    const [customDuas, setCustomDuas] = useState<CustomDuaItem[]>([]);
    const [customModalVisible, setCustomModalVisible] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newArabic, setNewArabic] = useState('');
    const [newMeaning, setNewMeaning] = useState('');
    const [newTarget, setNewTarget] = useState('33');
    const [newReminderEnabled, setNewReminderEnabled] = useState(false);
    const [newReminderTime, setNewReminderTime] = useState(() => createClockTime(9, 0));
    const selectedReminderTime = parseClockTime(newReminderTime);
    const [userEmail, setUserEmail] = useState<string>('guest');

    useEffect(() => {
        let active = true;
        setArabicFontSize(24);
        void AsyncStorage.multiGet([
            'azkarArabicFontSize_' + userEmail,
            'azkarShowTranslation_' + userEmail,
            'azkarShowTransliteration_' + userEmail,
            'azkarUrduEdition_' + userEmail,
            'azkarSurahMode_' + userEmail,
        ]).then(preferences => {
            if (!active) return;
            const [fontSize, translation, transliteration, edition, mode] = preferences.map(([, value]) => value);
            const size = Number(fontSize);
            setArabicFontSize(size >= 16 && size <= 40 ? size : 24);
            setShowTranslation(translation === 'true');
            setShowTransliteration(transliteration === 'true');
            setUrduEdition(edition === 'kanzuliman' ? 'kanzuliman' : 'jalandhari');
            setSurahReadingMode(mode === 'translation' ? 'translation' : 'mushaf');
        }).catch(() => {});
        return () => { active = false; };
    }, [userEmail]);

    const getCustomDuasKey = (email: string) => `userCustomDuas_${email || 'guest'}`;

    // Load custom duas on mount
    const loadCustomDuas = async () => {
        try {
            const email = (await AsyncStorage.getItem('userEmail')) || 'guest';
            setUserEmail(email);
            const raw = await AsyncStorage.getItem(getCustomDuasKey(email));
            if (raw) {
                setCustomDuas(JSON.parse(raw));
            } else {
                setCustomDuas([]);
            }
        } catch {
            setCustomDuas([]);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadCustomDuas();
        }, [])
    );

    const persistCustomDuas = async (duas: CustomDuaItem[]) => {
        setCustomDuas(duas);
        try {
            await AsyncStorage.setItem(getCustomDuasKey(userEmail), JSON.stringify(duas));
        } catch {
            // Non-blocking fallback
        }
    };

    // Hardware Back Button
    const handleBackPress = () => {
        soundHapticService.triggerFeedback();
        if (selectedSurah !== null) {
            setSelectedSurah(null);
            return true;
        }
        if (selectedCategoryKey !== null) {
            setSelectedCategoryKey(null);
            return true;
        }
        if (navigation?.canGoBack?.()) {
            navigation.goBack();
            return true;
        }
        if (navigation?.navigate) {
            navigation.navigate('Tracker');
            return true;
        }
        return false;
    };

    useFocusEffect(
        useCallback(() => {
            const subscription = BackHandler.addEventListener('hardwareBackPress', handleBackPress);
            return () => subscription.remove();
        }, [selectedCategoryKey, selectedSurah])
    );

    // Azkar counter increment
    const handleIncrement = (id: string, targetRepeat: number) => {
        soundHapticService.playTasbeehFeedback();
        setCounterState((prev) => {
            const cur = prev[id] || 0;
            const next = cur >= targetRepeat ? 0 : cur + 1;
            return { ...prev, [id]: next };
        });
    };

    // Custom Dua Counter Increment
    const handleCustomIncrement = (dua: CustomDuaItem) => {
        soundHapticService.playTasbeehFeedback();
        const next = dua.currentCount + 1;
        const updated = customDuas.map((d) => {
            if (d.id === dua.id) {
                return { ...d, currentCount: next };
            }
            return d;
        });
        persistCustomDuas(updated);
    };

    const handleCustomReset = (id: string) => {
        soundHapticService.triggerFeedback();
        const updated = customDuas.map((d) => (d.id === id ? { ...d, currentCount: 0 } : d));
        persistCustomDuas(updated);
    };

    const handleCustomDelete = (dua: CustomDuaItem) => {
        Alert.alert(
            isUrdu ? 'دعا حذف کریں' : 'Delete Custom Dua',
            isUrdu ? 'کیا آپ اس دعا کو حذف کرنا چاہتے ہیں؟' : `Are you sure you want to delete "${dua.title}"?`,
            [
                { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                {
                    text: isUrdu ? 'حذف کریں' : 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        soundHapticService.triggerFeedback();
                        if (dua.notificationId) {
                            await cancelCustomDuaReminder(dua.notificationId);
                        }
                        const filtered = customDuas.filter((d) => d.id !== dua.id);
                        persistCustomDuas(filtered);
                    },
                },
            ]
        );
    };

    const handleSaveNewCustomDua = async () => {
        const titleTrimmed = newTitle.trim();
        if (!titleTrimmed) {
            Alert.alert(isUrdu ? 'عنوان درکار ہے' : 'Title Required', isUrdu ? 'براہ کرم دعا کا عنوان درج کریں۔' : 'Please provide a title for your custom dua.');
            return;
        }

        const targetParsed = parseInt(newTarget.trim(), 10) || 33;
        if (newReminderEnabled && !selectedReminderTime) return;
        const { hour, minute } = selectedReminderTime ?? { hour: 9, minute: 0 };

        soundHapticService.triggerFeedback();

        const newId = `custom_dua_${Date.now()}`;
        let notifId: string | undefined = undefined;

        if (newReminderEnabled) {
            notifId = await scheduleCustomDuaReminder(newId, titleTrimmed, hour, minute);
        }

        const newItem: CustomDuaItem = {
            id: newId,
            title: titleTrimmed,
            arabic: newArabic.trim() || undefined,
            meaning: newMeaning.trim() || undefined,
            targetCount: Math.max(1, targetParsed),
            currentCount: 0,
            reminderEnabled: newReminderEnabled,
            reminderHour: newReminderEnabled ? hour : undefined,
            reminderMinute: newReminderEnabled ? minute : undefined,
            notificationId: notifId,
            createdAt: Date.now(),
        };

        const updated = [newItem, ...customDuas];
        await persistCustomDuas(updated);

        // Reset inputs
        setNewTitle('');
        setNewArabic('');
        setNewMeaning('');
        setNewTarget('33');
        setNewReminderEnabled(false);
        setNewReminderTime(createClockTime(9, 0));
        setCustomModalVisible(false);
    };

    const categoryKeys = Object.keys(azkarCollections);
    const isFriday = new Date().getDay() === 5; // 5 = Friday

    return (
        <View style={[styles.fullBackground, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />
            <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
                {/* Standardized Header Container */}
                <View style={[styles.headerContainer, { backgroundColor: colors.primary }]}>
                    <TouchableOpacity style={styles.backButton} onPress={handleBackPress} activeOpacity={0.7}>
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>

                    <Text
                        style={[
                            styles.headerTitle,
                            { fontFamily: fonts.bold, includeFontPadding: false },
                            isUrdu && { fontSize: 20, lineHeight: 28 },
                        ]}
                        numberOfLines={1}
                    >
                        {selectedSurah
                            ? (isUrdu ? selectedSurah.nameUr : selectedSurah.nameEn)
                            : selectedCategoryKey
                            ? (isUrdu
                                ? ((azkarCollections as any)[selectedCategoryKey]?.titleUr || (azkarCollections as any)[selectedCategoryKey]?.title)
                                : (azkarCollections as any)[selectedCategoryKey]?.title)
                            : (isUrdu ? 'تلاوت، اذکار و دعائیں' : 'Recitations & Azkar')}
                    </Text>

                    {selectedSurah ? (
                        <TouchableOpacity
                            style={styles.headerRightMenuBtn}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setSurahSettingsModalVisible(true);
                            }}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="ellipsis-vertical" size={22} color="#FFFFFF" />
                        </TouchableOpacity>
                    ) : selectedCategoryKey ? (
                        <TouchableOpacity
                            style={styles.headerRightMenuBtn}
                            onPress={() => setShowRecitationOptions(true)}
                            accessibilityRole="button"
                            accessibilityLabel={isUrdu ? 'تلاوت کے اختیارات' : 'Recitation display options'}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="ellipsis-vertical" size={22} color="#FFFFFF" />
                        </TouchableOpacity>
                    ) : activeTab === 'custom' ? (
                        <TouchableOpacity
                            style={styles.headerAddBtn}
                            onPress={() => setCustomModalVisible(true)}
                            activeOpacity={0.8}
                        >
                            <Ionicons name="add-circle" size={26} color="#FFFFFF" />
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.rightSpacer} />
                    )}
                </View>

                {/* Top Section Segmented Tabs (When in Top-Level Hub) */}
                {selectedCategoryKey === null && selectedSurah === null && (
                    <View style={[styles.segmentedTabBar, { backgroundColor: colors.primary }]}>
                        {[
                            { key: 'azkar' as const, labelEn: 'Azkar & Duas', labelUr: 'اذکار و دعائیں', icon: 'book-outline' },
                            { key: 'surahs' as const, labelEn: 'Daily Surahs', labelUr: 'روزانہ سورتیں', icon: 'bookmark-outline' },
                            { key: 'custom' as const, labelEn: 'Custom Duas', labelUr: 'ذاتی دعائیں', icon: 'heart-outline' },
                        ].map((tab) => {
                            const isSelected = activeTab === tab.key;
                            return (
                                <TouchableOpacity
                                    key={tab.key}
                                    style={[
                                        styles.tabBtn,
                                        isSelected && [styles.tabBtnActive, { borderBottomColor: '#F59E0B' }],
                                    ]}
                                    onPress={() => handleTabPress(tab.key)}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons
                                        name={tab.icon as any}
                                        size={15}
                                        color={isSelected ? '#F59E0B' : 'rgba(255, 255, 255, 0.7)'}
                                        style={{ marginRight: 5 }}
                                    />
                                    <Text
                                        style={[
                                            styles.tabBtnText,
                                            {
                                                color: isSelected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.7)',
                                                fontFamily: isSelected ? fonts.bold : fonts.medium,
                                                includeFontPadding: false,
                                            },
                                            isUrdu && { fontSize: 13.5 },
                                        ]}
                                    >
                                        {isUrdu ? tab.labelUr : tab.labelEn}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}
            </SafeAreaView>

            <View style={[styles.bodyContainer, { backgroundColor: colors.background }]}>
                {selectedCategoryKey !== null ? (
                    /* Azkar List Detail View */
                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.scrollContent}
                        stickyHeaderIndices={[1]}
                    >
                        <View style={styles.categorySubHeader}>
                            <View style={[styles.cardIconCircle, { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                <Ionicons
                                    name={(azkarCollections as any)[selectedCategoryKey]?.icon || 'book-outline'}
                                    size={16}
                                    color={colors.primary}
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.categoryDetailTitle, { color: colors.primary, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16, lineHeight: 22 }]} numberOfLines={1}>
                                    {isUrdu
                                        ? ((azkarCollections as any)[selectedCategoryKey]?.titleUr || (azkarCollections as any)[selectedCategoryKey]?.title)
                                        : (azkarCollections as any)[selectedCategoryKey]?.title}
                                </Text>
                                <Text style={[styles.categoryCardSub, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 13, lineHeight: 18 }]} numberOfLines={1}>
                                    {isUrdu
                                        ? ((azkarCollections as any)[selectedCategoryKey]?.subtitleUr || (azkarCollections as any)[selectedCategoryKey]?.subtitle)
                                        : (azkarCollections as any)[selectedCategoryKey]?.subtitle}
                                </Text>
                            </View>
                        </View>

                        {(() => {
                            const items = azkarCollections[selectedCategoryKey]?.items ?? [];
                            const completed = items.filter(item => (counterState[item.id] || 0) >= item.repeat).length;
                            const progress = items.length ? completed / items.length : 0;
                            const percentage = Math.round(progress * 100);
                            return (
                                <View style={[styles.recitationProgress, { backgroundColor: colors.background }]}>
                                    <View style={styles.recitationProgressHeading}>
                                        <Text style={[styles.recitationProgressText, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                            {isUrdu ? 'مکمل اذکار' : 'Recitation progress'}
                                        </Text>
                                        <Text style={[styles.recitationProgressCount, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                            {completed} / {items.length} · {percentage}%
                                        </Text>
                                    </View>
                                    <View
                                        accessible
                                        accessibilityRole="progressbar"
                                        accessibilityLabel={isUrdu ? 'مکمل اذکار' : 'Recitation progress'}
                                        accessibilityValue={{ min: 0, max: 100, now: percentage }}
                                        style={[styles.recitationProgressTrack, { backgroundColor: colors.borderLight }]}
                                    >
                                        <View style={[styles.recitationProgressFill, { backgroundColor: colors.primary, width: `${progress * 100}%` }]} />
                                    </View>
                                </View>
                            );
                        })()}

                        {/* List of items */}
                        {(azkarCollections[selectedCategoryKey]?.items ?? []).map((item, index) => {
                            const current = counterState[item.id] || 0;
                            const isDone = current >= item.repeat;
                            const isMorningSurahCard = item.id === 'm_muawwidhat';
                            const counterProgress = isUrdu
                                ? `${item.repeat} میں سے ${current}`
                                : `${current} of ${item.repeat}`;

                            return (
                                <View
                                    key={item.id}
                                    ref={index === 0 ? firstAzkarItemRef : undefined}
                                    collapsable={index !== 0}
                                    style={[
                                        styles.dhikrCard,
                                        { backgroundColor: colors.surface, borderColor: colors.border },
                                        isUrdu && { paddingVertical: 10 },
                                    ]}
                                >
                                    {isMorningSurahCard ? (
                                        <>
                                            <Text style={[styles.recitationNote, { color: colors.secondaryText, fontFamily: fonts.medium }, isUrdu && { textAlign: 'right' }]}>
                                                {isUrdu ? 'ہر سورت تین بار پڑھیں۔' : 'Recite each surah three times.'}
                                            </Text>
                                            {item.arabic.split('\n\n').map((section, sectionIndex) => {
                                                const sectionLines = section.split('\n');
                                                const hasBismillahLine = sectionLines.length > 1;
                                                const bismillah = hasBismillahLine ? sectionLines.shift() : '';
                                                const verseText = sectionLines.join('\n') || section;
                                                const title = MORNING_SURAH_TITLES[sectionIndex];
                                                return (
                                                    <View
                                                        key={title.en}
                                                        style={sectionIndex > 0 && [styles.recitationSection, { borderTopColor: colors.borderLight }]}
                                                    >
                                                        <Text
                                                            accessibilityRole="header"
                                                            style={[styles.surahSectionTitle, { color: colors.primary, fontFamily: fonts.semiBold }, isUrdu && { textAlign: 'right' }]}
                                                        >
                                                            {isUrdu ? title.ur : title.en}
                                                        </Text>
                                                        <Text style={[styles.arabicScript, getArabicStyle(), { color: arabicColor !== 'default' ? arabicColor : colors.text }]}>
                                                            {bismillah}
                                                            {'\n'}
                                                            {verseText.split(/\s*\u2022\s*/).map((verse, verseIndex) => (
                                                                <React.Fragment key={verseIndex}>
                                                                    {verseIndex > 0 ? ' ' : ''}
                                                                    {verse}
                                                                    <AyahMarker
                                                                        verseNumber={verseIndex + 1}
                                                                        arabicFontSize={arabicFontSize}
                                                                        fontFamily={arabicFont}
                                                                        color={colors.primary}
                                                                    />
                                                                </React.Fragment>
                                                            ))}
                                                        </Text>
                                                    </View>
                                                );
                                            })}
                                        </>
                                    ) : (
                                        <Text style={[styles.arabicScript, getArabicStyle(), { color: arabicColor !== 'default' ? arabicColor : colors.text }]}>{item.arabic}</Text>
                                    )}

                                    {(showTransliteration || showTranslation || item.reference) && (
                                        <View style={[styles.recitationDetails, { borderColor: colors.borderLight }]}>
                                            {showTransliteration && Boolean(item.transliteration) && (
                                                <Text style={[styles.detailBody, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                    {item.transliteration}
                                                </Text>
                                            )}
                                            {showTranslation && (
                                                <Text style={[
                                                    styles.detailBody,
                                                    { fontFamily: fonts.regular },
                                                    isUrdu && getUrduStyle({ isMultiLine: true, tightPadding: true }),
                                                    styles.translationBody,
                                                    { color: isDark ? '#B9E4C8' : '#347452', backgroundColor: isDark ? '#20382A' : '#EDF7EF' },
                                                ]}>
                                                    {isUrdu ? item.urdu : item.english}
                                                </Text>
                                            )}
                                            {Boolean(item.reference) && (
                                                <Text style={[styles.referenceText, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                                    {item.reference}
                                                </Text>
                                            )}
                                        </View>
                                    )}

                                    <TouchableOpacity
                                        style={[
                                            styles.tapCounterBtn,
                                            { backgroundColor: colors.background, borderColor: colors.border },
                                        ]}
                                        onPress={() => handleIncrement(item.id, item.repeat)}
                                        accessibilityRole="button"
                                        accessibilityLabel={isDone
                                            ? (isUrdu ? 'دوبارہ شروع کریں' : 'Start again')
                                            : (isUrdu ? 'گنتی میں ایک بڑھائیں' : 'Add one recitation')}
                                        accessibilityValue={{ text: counterProgress }}
                                        activeOpacity={0.75}
                                    >
                                        {isDone && <Ionicons name="checkmark" size={16} color={colors.primary} />}
                                        <Text style={[styles.tapCounterText, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                            {counterProgress}
                                        </Text>
                                        <View style={[styles.tapCounterIcon, { backgroundColor: colors.primaryLight }]}>
                                            <Ionicons name={isDone ? 'refresh-outline' : 'add'} size={18} color={colors.primary} />
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            );
                        })}
                    </ScrollView>
                ) : selectedSurah !== null ? (
                    /* Surah Reader View */
                    <ScrollView
                        ref={mushafScrollRef}
                        onScroll={handleMushafScroll}
                        scrollEventThrottle={250}
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={styles.scrollContent}
                    >
                        {/* Auto-Resume Bookmark Indicator */}
                        {hasResumedBookmark && (
                            <View style={[styles.resumeBookmarkBadge, { backgroundColor: isDark ? '#1A2922' : '#EEF7F2', borderColor: colors.primary }]}>
                                <Ionicons name="bookmark" size={14} color={colors.primary} style={{ marginRight: 6 }} />
                                <Text style={[styles.resumeBookmarkText, { color: colors.primary, fontFamily: fonts.medium }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu ? 'جہاں سے تلاوت چھوڑی تھی، وہیں سے صفحہ جاری کر دیا گیا ہے' : 'Resumed from where you left off'}
                                </Text>
                            </View>
                        )}

                        {/* Surah Cartouche Header (Clean, responsive, no bulky toggle) */}
                        <View
                            style={[
                                styles.surahHeaderCartouche,
                                {
                                    backgroundColor: isDark ? '#1A2722' : '#F6FAF7',
                                    borderColor: isDark ? '#2F463B' : '#D1E3D8',
                                },
                            ]}
                        >
                            <View style={{ alignItems: 'center' }}>
                                <Text
                                    style={[
                                        styles.surahCartoucheTitle,
                                        {
                                            fontFamily: arabicFont,
                                            color: colors.primary,
                                            fontSize: Math.round(arabicFontSize * 1.05),
                                        },
                                    ]}
                                >
                                    {selectedSurah.nameUr}
                                </Text>
                                <Text style={[styles.surahCartoucheSub, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                    {selectedSurah.nameEn} • {selectedSurah.totalAyahs} {isUrdu ? 'آیات' : 'Ayahs'}
                                </Text>
                            </View>
                        </View>

                        {/* Bismillah Header (except Surah 9) */}
                        {selectedSurah.surahNumber !== 9 && (
                            <View style={styles.surahBismillahRow}>
                                <Text
                                    style={[
                                        styles.surahBismillahText,
                                        {
                                            fontFamily: arabicFont,
                                            fontSize: Math.round(arabicFontSize * 1.15),
                                            lineHeight: Math.round(arabicFontSize * 2.3),
                                            color: arabicColor !== 'default' ? arabicColor : colors.primary,
                                            textAlign: 'center',
                                        },
                                    ]}
                                >
                                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                                </Text>
                            </View>
                        )}

                        {surahReadingMode === 'mushaf' ? (
                            /* MUSHAF MODE: Responsive Continuous Arabic Flow */
                            <View style={styles.mushafContinuousContainer}>
                                <Text
                                    style={[
                                        styles.mushafContinuousText,
                                        {
                                            fontFamily: arabicFont,
                                            fontSize: arabicFontSize,
                                            lineHeight: Math.round(arabicFontSize * 2.25),
                                            color: arabicColor !== 'default' ? arabicColor : colors.text,
                                            textAlign: 'right',
                                            writingDirection: 'rtl',
                                            includeFontPadding: false,
                                        },
                                    ]}
                                >
                                    {selectedSurah.ayahs.map((ayah) => {
                                        const markerSize = Math.max(26, Math.round(arabicFontSize * 1.15));
                                        const numSize = Math.max(10, Math.round(arabicFontSize * 0.42));
                                        const markerColor = colors.goldDark || colors.primary;

                                        return (
                                            <React.Fragment key={ayah.numberInSurah}>
                                                <Text style={{ fontFamily: arabicFont }}>
                                                    {ayah.arabic}
                                                </Text>
                                                <View
                                                    style={[
                                                        styles.ayahEndSymbolWrapper,
                                                        {
                                                            width: markerSize,
                                                            height: markerSize,
                                                            borderRadius: markerSize / 2,
                                                            borderWidth: 1.2,
                                                            borderColor: markerColor,
                                                            backgroundColor: isDark ? 'rgba(217, 119, 6, 0.12)' : 'rgba(217, 119, 6, 0.08)',
                                                        },
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.ayahEndSymbolCircleGlyph,
                                                            {
                                                                fontSize: markerSize,
                                                                color: markerColor,
                                                                fontFamily: arabicFont,
                                                            },
                                                        ]}
                                                    >
                                                        ۝
                                                    </Text>
                                                    <Text
                                                        style={[
                                                            styles.ayahEndSymbolNumberText,
                                                            {
                                                                fontSize: numSize,
                                                                color: markerColor,
                                                                fontFamily: fonts.bold,
                                                            },
                                                        ]}
                                                    >
                                                        {toArabicUrduNumerals(ayah.numberInSurah)}
                                                    </Text>
                                                </View>
                                                {'  '}
                                            </React.Fragment>
                                        );
                                    })}
                                </Text>

                                {/* Clean Bottom Ornament */}
                                <View style={styles.mushafBottomDeco}>
                                    <View style={[styles.mushafDecoLine, { backgroundColor: isDark ? '#2A3C34' : '#E2E8F0' }]} />
                                    <Ionicons name="book-outline" size={14} color={colors.secondaryText} />
                                    <View style={[styles.mushafDecoLine, { backgroundColor: isDark ? '#2A3C34' : '#E2E8F0' }]} />
                                </View>
                            </View>
                        ) : (
                            /* TRANSLATION MODE (VERSE-BY-VERSE CARDS) */
                            selectedSurah.ayahs.map((ayah) => {
                                const urduText =
                                    urduEdition === 'kanzuliman'
                                        ? ayah.urduKanzulIman || ayah.urduJalandhari
                                        : ayah.urduJalandhari;

                                return (
                                    <View
                                        key={ayah.numberInSurah}
                                        style={[styles.ayahReaderCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                                    >
                                        <View style={styles.ayahNumberRow}>
                                            <View style={[styles.ayahNumberCircle, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                                <Text style={[styles.ayahNumberCircleText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                                    {ayah.numberInSurah}
                                                </Text>
                                            </View>
                                        </View>

                                        <Text style={[styles.surahArabicText, getArabicStyle(0.95), { color: arabicColor !== 'default' ? arabicColor : colors.text }]}>
                                            {ayah.arabic}
                                        </Text>

                                        <Text style={[styles.surahEnglishText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                            {ayah.english}
                                        </Text>

                                        <Text
                                            style={[
                                                styles.surahUrduText,
                                                getUrduStyle({ isMultiLine: true, tightPadding: true }),
                                                { color: urduColor !== 'default' ? urduColor : colors.text },
                                            ]}
                                        >
                                            {urduText}
                                        </Text>
                                    </View>
                                );
                            })
                        )}
                    </ScrollView>
                ) : (
                    /* MAIN HUB: Horizontal Swipeable Container between [ Azkar | Daily Surahs | Custom Duas ] */
                    <ScrollView
                        ref={pagerScrollRef}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={handleHorizontalScrollEnd}
                        style={{ flex: 1 }}
                        contentContainerStyle={{ width: SCREEN_WIDTH * 3 }}
                    >
                        {/* PAGE 1: AZKAR & AUTHENTIC DUAS */}
                        <View style={{ width: SCREEN_WIDTH, flex: 1 }}>
                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                                {/* Quranic Ayah Inspiration Banner */}
                                <View style={[styles.ayahBanner, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}>
                                    <Text style={[styles.ayahArabic, getDefaultArabicStyle(0.85 * 24 / globalArabicFontSize), { color: colors.goldDark, textAlign: 'center' }]}>
                                        أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ
                                    </Text>
                                    <Text
                                        style={[
                                            styles.ayahTranslation,
                                            { color: colors.text, fontFamily: fonts.regular, includeFontPadding: false },
                                        ]}
                                    >
                                        {isUrdu
                                            ? 'خبردار! اللہ کے ذکر سے ہی دلوں کو سکون و اطمینان ملتا ہے۔'
                                            : '"Unquestionably, by the remembrance of Allah hearts find rest."'}
                                    </Text>
                                    <Text style={[styles.ayahReference, { color: colors.goldDark, fontFamily: fonts.semiBold }]}>
                                        {isUrdu ? 'سورۃ الرعد (۱۳:۲۸)' : "Surah Ar-Ra'd (13:28)"}
                                    </Text>
                                </View>

                                <View style={styles.librarySectionHeader}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.librarySectionTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                            {isUrdu ? 'روزانہ اذکار' : 'Daily remembrance'}
                                        </Text>
                                        <Text style={[styles.librarySectionSubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                            {isUrdu ? 'اپنے وقت کے مطابق ذکر منتخب کریں' : 'Choose a collection for this moment'}
                                        </Text>
                                    </View>
                                </View>

                                {/* Category Cards */}
                                {categoryKeys.map((key) => {
                                    const cat = (azkarCollections as any)[key];
                                    const categoryIcon = key.toLowerCase().includes('morning') ? 'sunny-outline' : key.toLowerCase().includes('evening') ? 'moon-outline' : key.toLowerCase().includes('sleep') ? 'moon-outline' : key.toLowerCase().includes('salah') ? 'people-outline' : (cat.icon || 'book-outline');
                                    return (
                                        <TouchableOpacity
                                            key={key}
                                            style={[styles.categoryCard, { backgroundColor: colors.surface, borderBottomColor: colors.borderLight }]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setSelectedCategoryKey(key);
                                            }}
                                            activeOpacity={0.8}
                                        >
                                            <View style={[styles.cardIconCircle, { backgroundColor: colors.primaryLight }]}>
                                                <Ionicons name={categoryIcon as any} size={21} color={colors.primary} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.categoryCardTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 16, lineHeight: 22 }]}>
                                                    {isUrdu ? (cat.titleUr || cat.title) : cat.title}
                                                </Text>
                                                <Text style={[styles.categoryCardSub, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 13, lineHeight: 18 }]}>
                                                    {isUrdu ? (cat.subtitleUr || cat.subtitle) : cat.subtitle}
                                                </Text>
                                            </View>
                                            <Ionicons name="chevron-forward" size={19} color={colors.primary} />
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                        </View>

                        {/* PAGE 2: DAILY SURAHS */}
                        {/* PAGE 2: DAILY SURAHS */}
                        <View style={{ width: SCREEN_WIDTH, flex: 1 }}>
                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                                {/* Clean Section Header Matching Main Quran Module */}
                                <View style={{ marginBottom: 12, paddingHorizontal: 2 }}>
                                    <Text style={[styles.surahCardName, { fontSize: 17, color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 19 }]}>
                                        {isUrdu ? 'روزانہ کی مسنون سورتیں' : 'Daily Sunnah Surahs'}
                                    </Text>
                                    <Text style={[styles.surahCardTitleSub, { color: colors.secondaryText, fontFamily: fonts.regular, marginTop: 3 }, isUrdu && { fontSize: 13.5 }]}>
                                        {isUrdu
                                            ? 'قرآن ریڈر میں مکمل رسم الخط اور ترجمے کے ساتھ تلاوت کریں'
                                            : 'Opens in the unified Quran Reader with your saved script and settings'}
                                    </Text>
                                </View>

                                {/* Surahs List Cards */}
                                {DAILY_SURAHS.filter((surah) => surah.id !== 'al_kahf_first_10').map((surah) => {
                                    const isKahf = surah.surahNumber === 18;
                                    return (
                                        <TouchableOpacity
                                            key={surah.id}
                                            style={[
                                                styles.surahCard,
                                                {
                                                    backgroundColor: 'transparent',
                                                    borderColor: colors.borderLight,
                                                },
                                            ]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                navigation.navigate('SurahReader', { surahNumber: surah.surahNumber });
                                            }}
                                            activeOpacity={0.8}
                                        >
                                            <View style={styles.surahCardTop}>
                                                <View style={[styles.surahNumberBadge, { backgroundColor: isDark ? '#143323' : '#EBF6F0', borderColor: isDark ? colors.primary : 'rgba(13, 92, 58, 0.25)' }]}>
                                                    <Text style={[styles.surahNumberText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                                        {surah.surahNumber}
                                                    </Text>
                                                </View>
                                                <View style={{ flex: 1, marginHorizontal: 12 }}>
                                                    <Text style={[styles.surahCardName, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 18, lineHeight: 25 }]}>
                                                        {isUrdu ? surah.nameUr : surah.nameEn}
                                                    </Text>
                                                    <Text style={[styles.surahCardTitleSub, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 14 }]}>
                                                        {isUrdu ? surah.titleUr : surah.titleEn} • {surah.totalAyahs} {isUrdu ? 'آیات' : 'Ayahs'}
                                                    </Text>
                                                </View>
                                                <Ionicons name="chevron-forward" size={18} color={colors.secondaryText} />
                                            </View>

                                            {/* Friday Badge for Surah Al-Kahf */}
                                            {isKahf && isFriday && (
                                                <View style={[styles.fridayBadge, { backgroundColor: isFriday ? 'rgba(223, 177, 91, 0.16)' : (isDark ? 'rgba(255,255,255,0.06)' : '#F5F7F5') }]}>
                                                    <Ionicons name="calendar-outline" size={14} color={isFriday ? '#B08832' : colors.primary} style={{ marginRight: 6 }} />
                                                    <Text style={[styles.fridayBadgeText, { color: isFriday ? '#B08832' : colors.primary, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 13 }]}>
                                                        {isUrdu ? 'جمعۃ المبارک کی مسنون تلاوت (نور کی بشارت)' : 'Blessed Friday Sunnah Recitation'}
                                                    </Text>
                                                </View>
                                            )}
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                        </View>

                        {/* PAGE 3: CUSTOM DUAS */}
                        <View style={{ width: SCREEN_WIDTH, flex: 1 }}>
                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                                {/* Custom Duas Banner */}
                                <View style={[styles.customBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                    <View style={styles.customBannerLeft}>
                                        <Ionicons name="heart" size={24} color="#EF4444" style={{ marginRight: 10 }} />
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.customBannerTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 17 }]}>
                                                {isUrdu ? 'آپ کی ذاتی دعائیں اور ورد' : 'Your Personal Duas & Adhkar'}
                                            </Text>
                                            <Text style={[styles.customBannerSub, { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false }, isUrdu && { fontSize: 13.5 }]}>
                                                {isUrdu
                                                    ? 'اپنی دعائیں شامل کریں، تکرار کی حد اور روزانہ کا مقامی الارم مقرر کریں'
                                                    : 'Add personal supplications with custom target counts and daily reminder alerts'}
                                            </Text>
                                        </View>
                                    </View>
                                    <TouchableOpacity
                                        style={[styles.addDuaBannerBtn, { backgroundColor: colors.primary }]}
                                        onPress={() => setCustomModalVisible(true)}
                                        activeOpacity={0.8}
                                    >
                                        <Ionicons name="add" size={16} color="#FFFFFF" style={{ marginRight: 4 }} />
                                        <Text style={[styles.addDuaBannerBtnText, { fontFamily: fonts.bold }, isUrdu && { fontSize: 14 }]}>
                                            {isUrdu ? 'نئی دعا' : 'Add Dua'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>

                                {/* List of custom duas or empty state */}
                                {customDuas.length === 0 ? (
                                    <View style={[styles.emptyCustomCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                        <Ionicons name="heart-outline" size={48} color={colors.secondaryText} style={{ marginBottom: 12 }} />
                                        <Text style={[styles.emptyCustomTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 18 }]}>
                                            {isUrdu ? 'کوئی ذاتی دعا محفوظ نہیں' : 'No Custom Duas Saved Yet'}
                                        </Text>
                                        <Text style={[styles.emptyCustomSub, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 14, textAlign: 'center' }]}>
                                            {isUrdu
                                                ? 'اوپر دائیں "+ نئی دعا" دبا کر اپنے پسندیدہ کلمات، درود یا دعائیں شامل کریں۔'
                                                : 'Tap "+ Add Dua" above to save your favorite personal supplications, salawat, or daily verses.'}
                                        </Text>
                                    </View>
                                ) : (
                                    customDuas.map((dua) => {
                                        const isDone = dua.currentCount >= dua.targetCount;
                                        const percent = Math.min(100, Math.round((dua.currentCount / dua.targetCount) * 100));

                                        return (
                                            <View
                                                key={dua.id}
                                                style={[
                                                    styles.customDuaCard,
                                                    { backgroundColor: colors.surface, borderColor: colors.border },
                                                    isDone && { borderColor: colors.primary, backgroundColor: colors.primaryLight },
                                                ]}
                                            >
                                                <View style={styles.customDuaHeader}>
                                                    <View style={{ flex: 1, marginRight: 8 }}>
                                                        <Text style={[styles.customDuaTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 17 }]}>
                                                            {dua.title}
                                                        </Text>
                                                        {dua.reminderEnabled && (
                                                            <View style={styles.customReminderPill}>
                                                                <Ionicons name="alarm-outline" size={12} color="#F59E0B" style={{ marginRight: 4 }} />
                                                                <Text style={[styles.customReminderPillText, { fontFamily: fonts.medium }]}>
                                                                    {isUrdu ? 'روزانہ یاددہانی:' : 'Daily:'} {formatClockTime(dua.reminderHour ?? 9, dua.reminderMinute ?? 0)}
                                                                </Text>
                                                            </View>
                                                        )}
                                                    </View>

                                                    <TouchableOpacity
                                                        onPress={() => handleCustomDelete(dua)}
                                                        style={styles.customDeleteBtn}
                                                        activeOpacity={0.7}
                                                    >
                                                        <Ionicons name="trash-outline" size={18} color={colors.danger} />
                                                    </TouchableOpacity>
                                                </View>

                                                {dua.arabic ? (
                                                    <Text style={[styles.customDuaArabic, getArabicStyle(0.95), { color: colors.primary }]}>
                                                        {dua.arabic}
                                                    </Text>
                                                ) : null}

                                                {dua.meaning ? (
                                                    <Text style={[styles.customDuaMeaning, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                        {dua.meaning}
                                                    </Text>
                                                ) : null}

                                                {/* Counter Progress Row */}
                                                <View style={styles.customProgressRow}>
                                                    <View style={[styles.customProgressBarBg, { backgroundColor: isDark ? '#23302B' : '#E5E7EB' }]}>
                                                        <View style={[styles.customProgressBarFill, { width: `${percent}%`, backgroundColor: colors.primary }]} />
                                                    </View>
                                                    <Text style={[styles.customProgressText, { color: colors.secondaryText, fontFamily: fonts.semiBold }]}>
                                                        {dua.currentCount} / {dua.targetCount} ({percent}%)
                                                    </Text>
                                                </View>

                                                {/* Actions Row */}
                                                <View style={styles.customActionsRow}>
                                                    <TouchableOpacity
                                                        style={[styles.customResetBtn, { borderColor: colors.border }]}
                                                        onPress={() => handleCustomReset(dua.id)}
                                                        activeOpacity={0.7}
                                                    >
                                                        <Ionicons name="refresh-outline" size={15} color={colors.secondaryText} style={{ marginRight: 4 }} />
                                                        <Text style={[styles.customResetBtnText, { color: colors.secondaryText, fontFamily: fonts.medium }, isUrdu && { fontSize: 13 }]}>
                                                            {isUrdu ? 'دوبارہ شروع' : 'Reset'}
                                                        </Text>
                                                    </TouchableOpacity>

                                                    <TouchableOpacity
                                                        style={[
                                                            styles.customCountBtn,
                                                            { backgroundColor: colors.primary },
                                                            isDone && { backgroundColor: '#10B981' },
                                                        ]}
                                                        onPress={() => handleCustomIncrement(dua)}
                                                        activeOpacity={0.8}
                                                    >
                                                        <Ionicons name={isDone ? 'checkmark-circle' : 'finger-print-outline'} size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                                                        <Text style={[styles.customCountBtnText, { fontFamily: fonts.bold }, isUrdu && { fontSize: 15 }]}>
                                                            {isDone ? (isUrdu ? 'مکمل ہوا' : 'Completed!') : (isUrdu ? '+۱ تسبیح' : '+1 Count')}
                                                        </Text>
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                        );
                                    })
                                )}
                            </ScrollView>
                        </View>
                    </ScrollView>
                )}
            </View>

            {/* =========================================================================
                SURAH READING SETTINGS POPOVER MODAL (3-Dots Top-Right Menu)
               ========================================================================= */}
            <Modal
                visible={surahSettingsModalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setSurahSettingsModalVisible(false)}
            >
                <View style={styles.settingsModalOverlay}>
                    <TouchableOpacity
                        style={StyleSheet.absoluteFill}
                        accessible={false}
                        activeOpacity={1}
                        onPress={() => setSurahSettingsModalVisible(false)}
                    />
                    <View
                        style={[
                            styles.settingsModalCard,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <View style={styles.sheetGrabHandle} />
                        <View style={[styles.settingsModalHeader, { borderBottomColor: colors.borderLight }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <Ionicons name="options-outline" size={20} color={colors.primary} />
                                <Text style={[styles.settingsModalTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'تلاوت کی ترتیبات' : 'Reading Settings'}
                                </Text>
                            </View>
                            <TouchableOpacity
                                onPress={() => setSurahSettingsModalVisible(false)}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <Ionicons name="close" size={22} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView nestedScrollEnabled showsVerticalScrollIndicator style={styles.settingsScrollViewport}>
                            {/* Option 1: Reading Mode Toggle */}
                            <Text style={[styles.settingsSectionTitle, { color: colors.secondaryText, fontFamily: fonts.semiBold }]}>
                                {isUrdu ? 'پڑھنے کا انداز:' : 'Reading Mode:'}
                            </Text>
                            <View style={[styles.settingsSegmentBox, { backgroundColor: isDark ? '#1C2621' : '#F3F4F6' }]}>
                                <TouchableOpacity
                                    style={[
                                        styles.settingsSegmentBtn,
                                        surahReadingMode === 'mushaf' && [styles.settingsSegmentBtnActive, { backgroundColor: colors.primary }],
                                    ]}
                                    onPress={() => handleSelectSurahReadingMode('mushaf')}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons
                                        name="book-outline"
                                        size={16}
                                        color={surahReadingMode === 'mushaf' ? '#FFFFFF' : colors.secondaryText}
                                        style={{ marginRight: 6 }}
                                    />
                                    <Text
                                        style={[
                                            styles.settingsSegmentText,
                                            {
                                                color: surahReadingMode === 'mushaf' ? '#FFFFFF' : colors.secondaryText,
                                                fontFamily: fonts.semiBold,
                                            },
                                            isUrdu && { fontSize: 13.5 },
                                        ]}
                                    >
                                        {isUrdu ? 'مصحف موڈ (مسلسل)' : 'Mushaf Mode'}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[
                                        styles.settingsSegmentBtn,
                                        surahReadingMode === 'translation' && [styles.settingsSegmentBtnActive, { backgroundColor: colors.primary }],
                                    ]}
                                    onPress={() => handleSelectSurahReadingMode('translation')}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons
                                        name="language-outline"
                                        size={16}
                                        color={surahReadingMode === 'translation' ? '#FFFFFF' : colors.secondaryText}
                                        style={{ marginRight: 6 }}
                                    />
                                    <Text
                                        style={[
                                            styles.settingsSegmentText,
                                            {
                                                color: surahReadingMode === 'translation' ? '#FFFFFF' : colors.secondaryText,
                                                fontFamily: fonts.semiBold,
                                            },
                                            isUrdu && { fontSize: 13.5 },
                                        ]}
                                    >
                                        {isUrdu ? 'ترجمہ موڈ' : 'Translation Mode'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* Option 2: Font Size Adjuster */}
                            <Text style={[styles.settingsSectionTitle, { color: colors.secondaryText, fontFamily: fonts.semiBold, marginTop: 16 }]}>
                                {isUrdu ? 'قرآنی خط کا سائز:' : 'Arabic Font Size:'}
                            </Text>
                            <View style={[styles.settingsFontSizeRow, { backgroundColor: colors.background, borderColor: colors.borderLight }]}>
                                <TouchableOpacity
                                    style={[styles.settingsFontStepBtn, { borderColor: colors.border }]}
                                    onPress={() => handleAdjustFontSize(-2)}
                                    disabled={arabicFontSize <= 16}
                                    activeOpacity={0.7}
                                >
                                    <Text style={[styles.settingsFontStepText, { color: arabicFontSize <= 16 ? colors.textPlaceholder : colors.text, fontFamily: fonts.bold }]}>
                                        A-
                                    </Text>
                                </TouchableOpacity>

                                <View style={{ alignItems: 'center' }}>
                                    <Text style={[styles.settingsFontSizeValue, { color: colors.primary, fontFamily: fonts.bold }]}>
                                        {arabicFontSize}px
                                    </Text>
                                    <Text style={[styles.settingsFontSizeLabel, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                        {arabicFontSize <= 20 ? 'Small' : arabicFontSize <= 28 ? 'Medium' : arabicFontSize <= 34 ? 'Large' : 'Extra Large'}
                                    </Text>
                                </View>

                                <TouchableOpacity
                                    style={[styles.settingsFontStepBtn, { borderColor: colors.border }]}
                                    onPress={() => handleAdjustFontSize(2)}
                                    disabled={arabicFontSize >= 40}
                                    activeOpacity={0.7}
                                >
                                    <Text style={[styles.settingsFontStepText, { color: arabicFontSize >= 40 ? colors.textPlaceholder : colors.text, fontFamily: fonts.bold }]}>
                                        A+
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* Option 3: Urdu Translation Edition (if in translation mode) */}
                            {surahReadingMode === 'translation' && (
                                <>
                                    <Text style={[styles.settingsSectionTitle, { color: colors.secondaryText, fontFamily: fonts.semiBold, marginTop: 16 }]}>
                                        {isUrdu ? 'اردو ترجمہ کا نسخہ:' : 'Urdu Translation Edition:'}
                                    </Text>
                                    <View style={[styles.settingsSegmentBox, { backgroundColor: isDark ? '#1C2621' : '#F3F4F6' }]}>
                                        <TouchableOpacity
                                            style={[
                                                styles.settingsSegmentBtn,
                                                urduEdition === 'jalandhari' && [styles.settingsSegmentBtnActive, { backgroundColor: colors.primary }],
                                            ]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setUrduEdition('jalandhari');
                                                AsyncStorage.setItem('azkarUrduEdition_' + userEmail, 'jalandhari').catch(() => {});
                                            }}
                                            activeOpacity={0.8}
                                        >
                                            <Text
                                                style={[
                                                    styles.settingsSegmentText,
                                                    { color: urduEdition === 'jalandhari' ? '#FFFFFF' : colors.secondaryText, fontFamily: fonts.semiBold },
                                                    isUrdu && { fontSize: 13 },
                                                ]}
                                            >
                                                {isUrdu ? 'فتح محمد جالندھری' : 'F. M. Jalandhari'}
                                            </Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={[
                                                styles.settingsSegmentBtn,
                                                urduEdition === 'kanzuliman' && [styles.settingsSegmentBtnActive, { backgroundColor: colors.primary }],
                                            ]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setUrduEdition('kanzuliman');
                                                AsyncStorage.setItem('azkarUrduEdition_' + userEmail, 'kanzuliman').catch(() => {});
                                            }}
                                            activeOpacity={0.8}
                                        >
                                            <Text
                                                style={[
                                                    styles.settingsSegmentText,
                                                    { color: urduEdition === 'kanzuliman' ? '#FFFFFF' : colors.secondaryText, fontFamily: fonts.semiBold },
                                                    isUrdu && { fontSize: 13 },
                                                ]}
                                            >
                                                {isUrdu ? 'کنز الایمان' : 'Kanzul Iman'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                </>
                            )}

                            {/* Option 4: Full Font & Color Settings Link */}
                            <TouchableOpacity
                                style={[styles.settingsFontLinkBtn, { borderColor: colors.primary, backgroundColor: isDark ? '#1A2922' : '#F0FDF4' }]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    setSurahSettingsModalVisible(false);
                                    navigation.navigate('FontsAndSize');
                                }}
                                activeOpacity={0.8}
                            >
                                <Ionicons name="text" size={17} color={colors.primary} style={{ marginRight: 8 }} />
                                <Text style={[styles.settingsFontLinkText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'فونٹ اور رنگ تبدیل کریں (سیٹنگز)' : 'Customize Fonts & Colors in Settings'}
                                </Text>
                                <Ionicons name="chevron-forward" size={16} color={colors.primary} style={{ marginLeft: 6 }} />
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* =========================================================================
                ADD CUSTOM DUA MODAL
               ========================================================================= */}
            <Modal visible={customModalVisible} transparent={true} animationType="slide" onRequestClose={() => setCustomModalVisible(false)}>
                <KeyboardAvoidingView behavior="padding" style={styles.modalOverlay}>
                    <SafeAreaView edges={['bottom']} style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.modalHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.modalTitle, { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false }, isUrdu && { fontSize: 19 }]}>
                                    {isUrdu ? 'نئی ذاتی دعا شامل کریں' : 'Add Custom Dua / Zikr'}
                                </Text>
                                <Text style={[styles.modalSub, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu ? 'اپنے روزمرہ کے ورد اور یاددہانی کا تعین کریں' : 'Set custom target count and optional daily reminder'}
                                </Text>
                            </View>
                            <TouchableOpacity onPress={() => setCustomModalVisible(false)} style={styles.modalCloseBtn}>
                                <Ionicons name="close" size={24} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
                            {/* Title Input */}
                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 14 }]}>
                                {isUrdu ? 'دعا کا عنوان *' : 'Dua Title *'}
                            </Text>
                            <TextInput
                                style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                                placeholder={isUrdu ? 'مثلاً: درود شریف، استغفار، حفاظت کی دعا' : 'e.g., Salawat, Istighfar, Dua for Parents'}
                                placeholderTextColor={colors.textPlaceholder}
                                value={newTitle}
                                onChangeText={setNewTitle}
                            />

                            {/* Arabic Input */}
                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 14 }]}>
                                {isUrdu ? 'عربی متن (اختیاری)' : 'Arabic Text (Optional)'}
                            </Text>
                            <TextInput
                                style={[styles.textInput, styles.multilineInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                                placeholder={isUrdu ? 'عربی الفاظ یہاں درج کریں...' : 'Enter Arabic text...'}
                                placeholderTextColor={colors.textPlaceholder}
                                multiline
                                numberOfLines={3}
                                value={newArabic}
                                onChangeText={setNewArabic}
                            />

                            {/* Meaning / Transliteration Input */}
                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 14 }]}>
                                {isUrdu ? 'ترجمہ یا مفہوم (اختیاری)' : 'Translation / Meaning (Optional)'}
                            </Text>
                            <TextInput
                                style={[styles.textInput, styles.multilineInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                                placeholder={isUrdu ? 'دعا کا ترجمہ یا مقصد...' : 'Enter meaning or intent...'}
                                placeholderTextColor={colors.textPlaceholder}
                                multiline
                                numberOfLines={2}
                                value={newMeaning}
                                onChangeText={setNewMeaning}
                            />

                            {/* Target Count */}
                            <Text style={[styles.inputLabel, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 14 }]}>
                                {isUrdu ? 'تکرار کا ہدف (Target Count)' : 'Daily Target Count'}
                            </Text>
                            <TextInput
                                style={[styles.textInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                                placeholder="33"
                                placeholderTextColor={colors.textPlaceholder}
                                keyboardType="numeric"
                                value={newTarget}
                                onChangeText={setNewTarget}
                            />

                            {/* Reminder Switch */}
                            <View style={[styles.reminderToggleRow, { borderColor: colors.borderLight }]}>
                                <View style={{ flex: 1, marginRight: 10 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        <Ionicons name="alarm-outline" size={18} color={colors.primary} style={{ marginRight: 6 }} />
                                        <Text style={[styles.reminderToggleTitle, { color: colors.text, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 14.5 }]}>
                                            {isUrdu ? 'روزانہ کی یاددہانی (Reminder)' : 'Daily Local Reminder'}
                                        </Text>
                                    </View>
                                    <Text style={[styles.reminderToggleSub, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { fontSize: 12.5 }]}>
                                        {isUrdu ? 'طے شدہ وقت پر فون پر نوٹیفکیشن الرٹ موصول کریں' : 'Receive a gentle push notification at your chosen time'}
                                    </Text>
                                </View>
                                <Switch
                                    value={newReminderEnabled}
                                    onValueChange={setNewReminderEnabled}
                                    trackColor={{ false: colors.border, true: colors.primaryLight }}
                                    thumbColor={newReminderEnabled ? colors.primary : '#FFFFFF'}
                                />
                            </View>

                            {customModalVisible && newReminderEnabled && (
                                <ClockTimePicker value={newReminderTime} onChange={setNewReminderTime} />
                            )}

                            {/* Save Button */}
                            <TouchableOpacity
                                style={[styles.saveDuaBtn, { backgroundColor: colors.primary, opacity: newReminderEnabled && !selectedReminderTime ? 0.5 : 1 }]}
                                onPress={handleSaveNewCustomDua}
                                disabled={newReminderEnabled && !selectedReminderTime}
                                activeOpacity={0.85}
                            >
                                <Ionicons name="checkmark-done" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                                <Text style={[styles.saveDuaBtnText, { fontFamily: fonts.bold }, isUrdu && { fontSize: 16 }]}>
                                    {isUrdu ? 'دعا محفوظ کریں' : 'Save Custom Dua'}
                                </Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </SafeAreaView>
                </KeyboardAvoidingView>
            </Modal>

            <Modal visible={showRecitationOptions && selectedCategoryKey !== null} transparent animationType="fade" onRequestClose={() => setShowRecitationOptions(false)}>
                <SafeAreaView style={styles.recitationMenuOverlay} edges={['top']}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowRecitationOptions(false)} />
                    <View style={[styles.recitationMenu, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.recitationMenuTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                            {isUrdu ? 'مطالعے کی ترتیبات' : 'Reading settings'}
                        </Text>
                        <View style={styles.recitationMenuRow}>
                            <Text style={[styles.recitationMenuLabel, { color: colors.text, fontFamily: fonts.medium }]}>
                                {isUrdu ? 'عربی تحریر کا سائز' : 'Arabic text size'}
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <TouchableOpacity style={[styles.settingsFontStepBtn, styles.compactRecitationStepper, { borderColor: colors.border }]} hitSlop={6} accessibilityLabel={isUrdu ? 'سائز کم کریں' : 'Decrease text size'} disabled={arabicFontSize <= 16} onPress={() => handleAdjustFontSize(-2)}>
                                    <Ionicons name="remove" size={18} color={colors.text} />
                                </TouchableOpacity>
                                <Text style={[styles.recitationSizeValue, { color: colors.text }]}>{arabicFontSize}</Text>
                                <TouchableOpacity style={[styles.settingsFontStepBtn, styles.compactRecitationStepper, { borderColor: colors.border }]} hitSlop={6} accessibilityLabel={isUrdu ? 'سائز بڑھائیں' : 'Increase text size'} disabled={arabicFontSize >= 40} onPress={() => handleAdjustFontSize(2)}>
                                    <Ionicons name="add" size={18} color={colors.text} />
                                </TouchableOpacity>
                            </View>
                        </View>
                        <View style={styles.recitationMenuRow}>
                            <Text style={[styles.recitationMenuLabel, { color: colors.text, fontFamily: fonts.medium }]}>
                                {isUrdu ? 'تلفظ دکھائیں' : 'Show transliteration'}
                            </Text>
                            <Switch value={showTransliteration} onValueChange={value => {
                                setShowTransliteration(value);
                                void AsyncStorage.setItem('azkarShowTransliteration_' + userEmail, String(value)).catch(() => {});
                            }} trackColor={{ false: colors.border, true: colors.primaryLight }} thumbColor={showTransliteration ? colors.primary : '#FFFFFF'} />
                        </View>
                        <View style={styles.recitationMenuRow}>
                            <Text style={[styles.recitationMenuLabel, { color: colors.text, fontFamily: fonts.medium }]}>
                                {isUrdu ? 'ترجمہ دکھائیں' : 'Show translation'}
                            </Text>
                            <Switch value={showTranslation} onValueChange={value => {
                                setShowTranslation(value);
                                void AsyncStorage.setItem('azkarShowTranslation_' + userEmail, String(value)).catch(() => {});
                            }} trackColor={{ false: colors.border, true: colors.primaryLight }} thumbColor={showTranslation ? colors.primary : '#FFFFFF'} />
                        </View>
                    </View>
                </SafeAreaView>
            </Modal>

            <WalkthroughModal
                {...azkarSpotlight}
                screenKey={selectedCategoryKey ? 'azkar_category' : 'azkar'}
                visitKey={azkarSpotlightKey ?? undefined}
                targetRefs={{ firstItem: firstAzkarItemRef }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    fullBackground: {
        flex: 1,
    },
    headerContainer: {
        height: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
    },
    backButton: {
        width: 32,
        height: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        color: '#FFFFFF',
        textAlign: 'center',
        flex: 1,
        paddingHorizontal: 8,
    },
    rightSpacer: {
        width: 32,
    },
    headerAddBtn: {
        width: 32,
        height: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    segmentedTabBar: {
        flexDirection: 'row',
        paddingHorizontal: 12,
        paddingBottom: 2,
    },
    tabBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderBottomWidth: 3,
        borderBottomColor: 'transparent',
    },
    tabBtnActive: {
        borderBottomWidth: 3,
    },
    tabBtnText: {
        fontSize: 13,
    },
    bodyContainer: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 14,
        paddingBottom: 16,
    },
    ayahBanner: {
        paddingVertical: 7,
        paddingHorizontal: 12,
        borderRadius: 12,
        marginBottom: 10,
        borderWidth: 1,
    },
    ayahArabic: {
        fontSize: 15,
        marginBottom: 1,
    },
    ayahTranslation: {
        fontSize: 11.5,
        textAlign: 'center',
        lineHeight: 15,
        marginBottom: 1,
    },
    ayahReference: {
        fontSize: 11,
        textAlign: 'center',
    },
    categoryCard: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 4,
        borderBottomWidth: StyleSheet.hairlineWidth,
        marginBottom: 1,
        gap: 12,
    },
    cardIconCircle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 0,
    },
    categoryCardTitle: {
        fontSize: 15,
    },
    categoryCardSub: {
        fontSize: 12,
        marginTop: 2,
        lineHeight: 16,
    },
    librarySectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
        marginBottom: 8,
        paddingHorizontal: 2,
    },
    librarySectionTitle: { fontSize: 17 },
    librarySectionSubtitle: { fontSize: 12, marginTop: 3 },
    categorySubHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 14,
        gap: 12,
    },
    categoryDetailTitle: {
        fontSize: 15,
        flex: 1,
    },
    recitationProgress: {
        paddingTop: 8,
        paddingBottom: 12,
        marginBottom: 6,
        paddingHorizontal: 2,
    },
    recitationProgressHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    recitationProgressText: { fontSize: 13 },
    recitationProgressCount: { fontSize: 12 },
    recitationProgressTrack: {
        height: 6,
        borderRadius: 3,
        overflow: 'hidden',
    },
    recitationProgressFill: {
        height: '100%',
        borderRadius: 3,
    },
    dhikrCard: {
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        marginBottom: 12,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    arabicScript: {
        fontSize: 22,
        textAlign: 'right',
        lineHeight: 40,
        marginBottom: 10,
    },
    recitationNote: { fontSize: 13, marginBottom: 12 },
    recitationSection: {
        marginTop: 10,
        paddingTop: 14,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    surahSectionTitle: { fontSize: 14, marginBottom: 8 },
    recitationDetails: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: 12,
        marginTop: 8,
        gap: 8,
    },
    detailBody: { fontSize: 13, lineHeight: 21 },
    translationBody: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, overflow: 'hidden' },
    referenceText: { fontSize: 11, lineHeight: 17, marginTop: 2 },
    recitationMenuOverlay: {
        flex: 1,
        alignItems: 'flex-end',
        paddingHorizontal: 14,
        backgroundColor: 'rgba(0, 0, 0, 0.22)',
    },
    recitationMenu: {
        width: 244,
        marginTop: 52,
        borderRadius: 14,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 10,
        elevation: 8,
    },
    recitationMenuTitle: { fontSize: 13, marginBottom: 6 },
    recitationMenuRow: {
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    recitationMenuLabel: { fontSize: 12.5, flex: 1 },
    tapCounterBtn: {
        minHeight: 44,
        marginTop: 12,
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: 10,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'flex-end',
        gap: 7,
    },
    tapCounterText: { fontSize: 14, paddingHorizontal: 5, textAlign: 'center', fontVariant: ['tabular-nums'] },
    tapCounterIcon: { width: 30, height: 30, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
    // Surah Tab Styles
    translationSwitchCard: {
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 14,
    },
    translationSwitchHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    translationSwitchTitle: {
        fontSize: 13,
    },
    translationSegment: {
        flexDirection: 'row',
        gap: 8,
    },
    editionBtn: {
        flex: 1,
        paddingVertical: 8,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.08)',
    },
    editionBtnActive: {
        borderColor: 'transparent',
    },
    editionBtnText: {
        fontSize: 12.5,
    },
    surahCard: {
        paddingHorizontal: 4,
        paddingVertical: 13,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    surahCardTop: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    surahNumberBadge: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
    },
    surahNumberText: {
        fontSize: 13,
    },
    surahCardName: {
        fontSize: 15,
    },
    surahCardTitleSub: {
        fontSize: 11.5,
        marginTop: 2,
    },
    fridayBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 5,
        paddingHorizontal: 10,
        borderRadius: 8,
        marginTop: 10,
        marginBottom: 4,
    },
    fridayBadgeText: {
        fontSize: 11.5,
    },
    surahVirtueText: {
        fontSize: 11.5,
        lineHeight: 16,
        marginTop: 6,
    },
    readerHeaderCard: {
        padding: 16,
        borderRadius: 14,
        borderWidth: 1,
        alignItems: 'center',
        marginBottom: 14,
    },
    readerSurahName: {
        fontSize: 20,
        marginBottom: 4,
    },
    readerSurahSub: {
        fontSize: 12,
        marginBottom: 12,
    },
    bismillahBox: {
        width: '100%',
        paddingVertical: 10,
        borderRadius: 10,
        alignItems: 'center',
        borderWidth: 1,
    },
    bismillahText: {
        fontSize: 22,
        textAlign: 'center',
    },
    ayahReaderCard: {
        padding: 16,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 12,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    ayahNumberRow: {
        flexDirection: 'row',
        justifyContent: 'flex-start',
        marginBottom: 10,
    },
    ayahNumberCircle: {
        width: 26,
        height: 26,
        borderRadius: 13,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
    },
    ayahNumberCircleText: {
        fontSize: 11,
    },
    surahArabicText: {
        fontSize: 20,
        textAlign: 'right',
        lineHeight: 38,
        marginBottom: 10,
    },
    surahEnglishText: {
        fontSize: 12.5,
        lineHeight: 18,
        marginBottom: 10,
    },
    surahUrduText: {
        fontSize: 14,
        lineHeight: 22,
        textAlign: 'right',
    },
    // Surah Reading Mode Switcher
    resumeBookmarkBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 10,
        borderWidth: 1,
        marginBottom: 10,
    },
    resumeBookmarkText: {
        fontSize: 12.5,
    },
    surahModeSegmentCard: {
        flexDirection: 'row',
        borderRadius: 12,
        padding: 4,
        borderWidth: 1,
        marginBottom: 14,
    },
    surahModeSegmentBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderRadius: 9,
    },
    surahModeSegmentBtnActive: {},
    surahModeSegmentText: {
        fontSize: 13,
    },
    // Mushaf Toolbar (Font Size Adjuster)
    mushafToolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 14,
    },
    mushafToolbarLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    mushafToolbarLabel: {
        fontSize: 13,
    },
    mushafFontActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    mushafFontBtn: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        minWidth: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mushafFontBtnText: {
        fontSize: 13.5,
    },
    // Mushaf Page Framing
    mushafPageFrame: {
        borderRadius: 16,
        borderWidth: 2,
        padding: 10,
        marginBottom: 20,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
    },
    mushafInnerFrame: {
        borderRadius: 12,
        borderWidth: 1.5,
        paddingHorizontal: 16,
        paddingVertical: 18,
    },
    mushafHeaderCartouche: {
        borderRadius: 12,
        borderWidth: 1.5,
        paddingVertical: 12,
        paddingHorizontal: 16,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        marginBottom: 16,
    },
    cartoucheCornerDecoLeft: {
        position: 'absolute',
        left: 12,
    },
    cartoucheCornerDecoRight: {
        position: 'absolute',
        right: 12,
    },
    mushafCartoucheTitle: {
        fontSize: 24,
        lineHeight: 34,
        textAlign: 'center',
    },
    mushafCartoucheSub: {
        fontSize: 12,
        marginTop: 2,
        textAlign: 'center',
    },
    mushafBismillahRow: {
        alignItems: 'center',
        justifyContent: 'center',
        marginVertical: 10,
        paddingBottom: 8,
    },
    mushafBismillahText: {
        textAlign: 'center',
    },
    mushafTextContainer: {
        marginVertical: 10,
    },
    mushafContinuousText: {
        textAlign: 'justify',
        writingDirection: 'rtl',
    },
    mushafVerseMarker: {
        includeFontPadding: false,
    },
    mushafBottomDeco: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 18,
        paddingTop: 10,
        gap: 12,
    },
    mushafDecoLine: {
        height: 1,
        flex: 1,
    },
    mushafDecoSymbol: {
        fontSize: 18,
    },
    // Custom Duas Styles
    customBanner: {
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 14,
        gap: 10,
    },
    customBannerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    customBannerTitle: {
        fontSize: 14.5,
    },
    customBannerSub: {
        fontSize: 11.5,
        marginTop: 2,
        lineHeight: 16,
    },
    addDuaBannerBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 9,
        paddingHorizontal: 14,
        borderRadius: 10,
        alignSelf: 'flex-start',
    },
    addDuaBannerBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
    },
    emptyCustomCard: {
        padding: 30,
        borderRadius: 14,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
    },
    emptyCustomTitle: {
        fontSize: 16,
        marginBottom: 6,
    },
    emptyCustomSub: {
        fontSize: 12.5,
        lineHeight: 18,
    },
    customDuaCard: {
        padding: 16,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 12,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    customDuaHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    customDuaTitle: {
        fontSize: 15,
    },
    customReminderPill: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    customReminderPillText: {
        fontSize: 11,
        color: '#F59E0B',
    },
    customDeleteBtn: {
        padding: 4,
    },
    customDuaArabic: {
        fontSize: 18,
        textAlign: 'right',
        lineHeight: 34,
        marginVertical: 6,
    },
    customDuaMeaning: {
        fontSize: 12,
        lineHeight: 17,
        marginBottom: 10,
    },
    customProgressRow: {
        marginVertical: 8,
    },
    customProgressBarBg: {
        height: 6,
        borderRadius: 3,
        overflow: 'hidden',
        marginBottom: 4,
    },
    customProgressBarFill: {
        height: '100%',
        borderRadius: 3,
    },
    customProgressText: {
        fontSize: 11,
    },
    customActionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 6,
    },
    customResetBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 8,
        borderWidth: 1,
    },
    customResetBtnText: {
        fontSize: 12,
    },
    customCountBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 10,
    },
    customCountBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
    },
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
    },
    modalCard: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 20,
        maxHeight: '90%',
        borderWidth: 1,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 17,
    },
    modalSub: {
        fontSize: 12,
        marginTop: 2,
    },
    modalCloseBtn: {
        padding: 4,
    },
    inputLabel: {
        fontSize: 12.5,
        marginTop: 10,
        marginBottom: 6,
    },
    textInput: {
        borderRadius: 10,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 14,
    },
    multilineInput: {
        minHeight: 60,
        textAlignVertical: 'top',
    },
    reminderToggleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 14,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderBottomWidth: 1,
    },
    reminderToggleTitle: {
        fontSize: 13.5,
    },
    reminderToggleSub: {
        fontSize: 11.5,
        marginTop: 2,
    },
    saveDuaBtn: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 14,
        borderRadius: 12,
        marginTop: 18,
    },
    saveDuaBtnText: {
        color: '#FFFFFF',
        fontSize: 15,
    },
    headerRightMenuBtn: {
        width: 38,
        height: 38,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 19,
    },
    surahHeaderCartouche: {
        borderRadius: 12,
        borderWidth: 1.5,
        paddingVertical: 12,
        paddingHorizontal: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
    },
    surahCartoucheTitle: {
        textAlign: 'center',
    },
    surahCartoucheSub: {
        fontSize: 12.5,
        marginTop: 3,
        textAlign: 'center',
    },
    surahBismillahRow: {
        alignItems: 'center',
        justifyContent: 'center',
        marginVertical: 10,
        paddingBottom: 8,
    },
    surahBismillahText: {
        textAlign: 'center',
    },
    mushafContinuousContainer: {
        marginVertical: 8,
        paddingHorizontal: 4,
    },
    sheetGrabHandle: {
        width: 44,
        height: 5,
        borderRadius: 2.5,
        backgroundColor: '#D1D5DB',
        alignSelf: 'center',
        marginBottom: 8,
    },
    ayahEndSymbolWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 3,
        marginVertical: 1,
    },
    ayahEndSymbolCircleGlyph: {
        position: 'absolute',
        textAlign: 'center',
        includeFontPadding: false,
    },
    ayahEndSymbolNumberText: {
        textAlign: 'center',
        includeFontPadding: false,
    },
    settingsModalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        justifyContent: 'flex-end',
    },
    settingsModalCard: {
        maxHeight: '85%',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        borderTopWidth: 1,
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 32,
    },
    settingsScrollViewport: { flexGrow: 0, flexShrink: 1, maxHeight: 380 },
    settingsModalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        marginBottom: 14,
    },
    settingsModalTitle: {
        fontSize: 18,
    },
    settingsSectionTitle: {
        fontSize: 13,
        marginBottom: 8,
        marginTop: 6,
    },
    settingsSegmentBox: {
        flexDirection: 'row',
        borderRadius: 10,
        padding: 4,
    },
    settingsSegmentBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 9,
        borderRadius: 8,
    },
    settingsSegmentBtnActive: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.15,
        shadowRadius: 2,
        elevation: 2,
    },
    settingsSegmentText: {
        fontSize: 13,
    },
    settingsFontSizeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    settingsFontStepBtn: {
        width: 44,
        height: 40,
        borderWidth: 1,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    compactRecitationStepper: { width: 32, height: 28, borderRadius: 6 },
    recitationSizeValue: { minWidth: 28, textAlign: 'center' },
    settingsFontStepText: {
        fontSize: 16,
    },
    settingsFontSizeValue: {
        fontSize: 18,
    },
    settingsFontSizeLabel: {
        fontSize: 11,
        marginTop: 1,
    },
    settingsFontLinkBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 16,
        marginTop: 20,
        marginBottom: 8,
    },
    settingsFontLinkText: {
        fontSize: 13.5,
    },
});
