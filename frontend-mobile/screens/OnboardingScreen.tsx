import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Animated,
    Switch,
    TextInput,
    Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import { scheduleDailyCheckInReminder } from '../services/notificationService';

const { width } = Dimensions.get('window');

interface FocusArea {
    id: string;
    titleEn: string;
    titleUr: string;
    descEn: string;
    descUr: string;
    icon: keyof typeof Ionicons.glyphMap;
}

const FOCUS_AREAS: FocusArea[] = [
    {
        id: 'daily_prayers',
        titleEn: 'Rebuild 5 Daily Prayers',
        titleUr: 'پانچ وقت کی نمازوں کا قیام',
        descEn: 'Track obligatory prayers, Sunnahs, and stay punctual',
        descUr: '۵ فرض نمازوں اور سنتوں کی باقاعدگی اور بروقت ادائیگی',
        icon: 'checkmark-circle-outline',
    },
    {
        id: 'qaza_prayers',
        titleEn: 'Recover Missed Qaza Prayers',
        titleUr: 'قضا نمازوں کی تدریجی ادائیگی',
        descEn: 'Calculate your historic backlog and fulfill them step by step',
        descUr: 'ماضی کی قضا نمازوں کا حساب اور آسان تدریجی ادائیگی',
        icon: 'time-outline',
    },
    {
        id: 'quran_surahs',
        titleEn: 'Daily Quran and Surahs',
        titleUr: 'روزانہ تلاوتِ قرآن اور مسنون سورتیں',
        descEn: 'Read Surah Al-Mulk, Ya-Sin, Al-Waqiah, and Friday Al-Kahf',
        descUr: 'سورۃ الملک، یٰس، الواقعہ، اور جمعہ کی مبارک سورۃ الکہف',
        icon: 'book-outline',
    },
    {
        id: 'daily_azkar',
        titleEn: 'Morning and Evening Azkar',
        titleUr: 'صبح و شام کے مسنون اذکار',
        descEn: 'Recite authentic daily protection adhkar with tasbeeh counters',
        descUr: 'صبح، شام اور مسنون دعائیں انٹرایکٹو تسبیح کاؤنٹر کے ساتھ',
        icon: 'sunny-outline',
    },
    {
        id: 'letters_to_allah',
        titleEn: 'Letters to Allah and Duas',
        titleUr: 'اللہ کے حضور خطوط اور دلی مناجات',
        descEn: 'Document sacred reflections, heartfelt prayers, and gratitude',
        descUr: 'اپنے دلی جذبات، دعائیں اور شکرگزاری نجی خطوط کی صورت میں',
        icon: 'mail-outline',
    },
];

interface ConsistencyOption {
    id: 'starting_fresh' | 'inconsistent' | 'consistent';
    titleEn: string;
    titleUr: string;
    descEn: string;
    descUr: string;
    icon: keyof typeof Ionicons.glyphMap;
}

const CONSISTENCY_OPTIONS: ConsistencyOption[] = [
    {
        id: 'starting_fresh',
        titleEn: 'Starting Fresh',
        titleUr: 'نئی شروعات',
        descEn: 'Building the habit from the beginning',
        descUr: 'نماز کی بنیاد اور معمول ازسرنو قائم کرنا',
        icon: 'leaf-outline',
    },
    {
        id: 'inconsistent',
        titleEn: 'Inconsistent',
        titleUr: 'کبھی کبھار',
        descEn: 'Praying occasionally and working toward five daily prayers',
        descUr: 'وقتاً فوقتاً نماز ادا کرنا اور پانچوں نمازوں کے لیے کوشاں ہونا',
        icon: 'pulse-outline',
    },
    {
        id: 'consistent',
        titleEn: 'Consistent',
        titleUr: 'مستقل پابندی',
        descEn: 'Praying regularly and focusing on punctuality',
        descUr: 'باقاعدگی سے ادا کرنا اور بروقت تکبیرِ اولیٰ پر توجہ دینا',
        icon: 'shield-checkmark-outline',
    },
];

const PRESET_CITIES = ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Peshawar', 'Quetta', 'Multan', 'London'];

type AlertMode = 'Tone' | 'Vibrate' | 'Silent';

const PRAYER_NAMES = [
    { key: 'fajr', labelEn: 'Fajr', labelUr: 'فجر' },
    { key: 'dhuhr', labelEn: 'Dhuhr', labelUr: 'ظہر' },
    { key: 'asr', labelEn: 'Asr', labelUr: 'عصر' },
    { key: 'maghrib', labelEn: 'Maghrib', labelUr: 'مغرب' },
    { key: 'isha', labelEn: 'Isha', labelUr: 'عشاء' },
];

export default function OnboardingScreen({ navigation }: any) {
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();

    const [currentStep, setCurrentStep] = useState<number>(1);

    // Screen 1: Focus Areas
    const [selectedFocus, setSelectedFocus] = useState<string[]>(['daily_prayers']);

    // Screen 2: Consistency Baseline
    const [consistency, setConsistency] = useState<'starting_fresh' | 'inconsistent' | 'consistent'>('inconsistent');

    // Screen 3: Prayer Timings & Location
    const [autoLocation, setAutoLocation] = useState<boolean>(true);
    const [selectedCity, setSelectedCity] = useState<string>('Karachi');
    const [customCityInput, setCustomCityInput] = useState<string>('');
    const [showCityInput, setShowCityInput] = useState<boolean>(false);
    const [asrMethod, setAsrMethod] = useState<'hanafi' | 'standard'>('hanafi');

    // Screen 4: Notification Style & Alerts
    const [prayerAlerts, setPrayerAlerts] = useState<Record<string, AlertMode>>({
        fajr: 'Tone',
        dhuhr: 'Tone',
        asr: 'Tone',
        maghrib: 'Tone',
        isha: 'Tone',
    });
    const [morningAzkarReminder, setMorningAzkarReminder] = useState<boolean>(true);
    const [fridayKahfReminder, setFridayKahfReminder] = useState<boolean>(true);

    // Screen 5: Nightly Review Time
    const [reviewTimeMinutes, setReviewTimeMinutes] = useState<number>(21 * 60 + 30); // 09:30 PM default

    // Animation Controllers
    const fadeAnim = useRef(new Animated.Value(1)).current;
    const slideAnim = useRef(new Animated.Value(0)).current;

    const transitionToStep = (nextStep: number, direction: 'forward' | 'backward' = 'forward') => {
        soundHapticService.triggerFeedback();
        const slideOffset = direction === 'forward' ? 30 : -30;

        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 0,
                duration: 120,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: -slideOffset,
                duration: 120,
                useNativeDriver: true,
            }),
        ]).start(() => {
            setCurrentStep(nextStep);
            slideAnim.setValue(slideOffset);

            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 180,
                    useNativeDriver: true,
                }),
                Animated.timing(slideAnim, {
                    toValue: 0,
                    duration: 180,
                    useNativeDriver: true,
                }),
            ]).start();
        });
    };

    const toggleFocus = (id: string) => {
        soundHapticService.triggerFeedback();
        setSelectedFocus((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const toggleAllFocus = () => {
        soundHapticService.triggerFeedback();
        if (selectedFocus.length === FOCUS_AREAS.length) {
            setSelectedFocus([]);
        } else {
            setSelectedFocus(FOCUS_AREAS.map((f) => f.id));
        }
    };

    const formatReviewTime = (minutes: number) => {
        const totalMinutes = ((minutes % (24 * 60)) + (24 * 60)) % (24 * 60);
        const hours24 = Math.floor(totalMinutes / 60);
        const mins = totalMinutes % 60;
        const period = hours24 >= 12 ? 'PM' : 'AM';
        const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
        const formattedHours = hours12 < 10 ? `0${hours12}` : `${hours12}`;
        const formattedMins = mins < 10 ? `0${mins}` : `${mins}`;
        return `${formattedHours}:${formattedMins} ${period}`;
    };

    const adjustReviewTime = (delta: number) => {
        soundHapticService.triggerFeedback();
        setReviewTimeMinutes((prev) => prev + delta);
    };

    const handleSaveAndProceed = async () => {
        soundHapticService.triggerFeedback();
        try {
            await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
            await AsyncStorage.setItem('shouldShowWalkthrough', 'true');
            await AsyncStorage.setItem('userOnboardingGoals', JSON.stringify(selectedFocus));
            await AsyncStorage.setItem('userConsistencyBaseline', consistency);
            await AsyncStorage.setItem('prayerCity', selectedCity);
            await AsyncStorage.setItem('autoLocation', String(autoLocation));
            await AsyncStorage.setItem('asrMethod', asrMethod);
            await AsyncStorage.setItem('prayerAlertModes', JSON.stringify(prayerAlerts));
            await AsyncStorage.setItem('morningAzkarReminder', String(morningAzkarReminder));
            await AsyncStorage.setItem('fridayKahfReminder', String(fridayKahfReminder));
            await AsyncStorage.setItem('dailyCheckInTime', formatReviewTime(reviewTimeMinutes));
            await AsyncStorage.setItem('dailyCheckInEnabled', 'true');
            await scheduleDailyCheckInReminder().catch(() => {});

            navigation.replace('MainHub');
        } catch {
            navigation.replace('MainHub');
        }
    };

    const handleSkip = async () => {
        soundHapticService.triggerFeedback();
        try {
            await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
            await AsyncStorage.setItem('shouldShowWalkthrough', 'true');
            await scheduleDailyCheckInReminder().catch(() => {});
            navigation.replace('MainHub');
        } catch {
            navigation.replace('MainHub');
        }
    };

    const isStep1Valid = selectedFocus.length > 0;

    return (
        <View style={[styles.fullBackground, { backgroundColor: isDark ? '#121815' : '#FAF8F5' }]}>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <SafeAreaView style={styles.safeContainer} edges={['top', 'left', 'right', 'bottom']}>
                {/* Header Row: Back (steps 2-5), Progress Indicator, and Skip */}
                <View style={styles.headerRow}>
                    <View style={styles.headerLeft}>
                        {currentStep > 1 ? (
                            <TouchableOpacity
                                style={styles.backButton}
                                onPress={() => transitionToStep(currentStep - 1, 'backward')}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="arrow-back" size={20} color={colors.text} />
                            </TouchableOpacity>
                        ) : (
                            <View style={styles.brandPill}>
                                <Ionicons name="compass-outline" size={16} color={colors.primary} style={{ marginRight: 5 }} />
                                <Text style={[styles.brandText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    My Deen Diary
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* Step Indicator Pills */}
                    <View style={styles.progressPillsRow}>
                        {[1, 2, 3, 4, 5].map((s) => (
                            <View
                                key={s}
                                style={[
                                    styles.progressPill,
                                    {
                                        backgroundColor:
                                            s === currentStep
                                                ? colors.primary
                                                : s < currentStep
                                                ? isDark
                                                    ? '#2A3C32'
                                                    : '#D1E5DA'
                                                : isDark
                                                ? '#232D28'
                                                : '#E5E1D7',
                                        width: s === currentStep ? 22 : 8,
                                    },
                                ]}
                            />
                        ))}
                    </View>

                    <TouchableOpacity style={styles.skipBtn} onPress={handleSkip} activeOpacity={0.7}>
                        <Text style={[styles.skipText, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                            {isUrdu ? 'چھوڑیں' : 'Skip'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Animated Body Container */}
                <Animated.View
                    style={[
                        styles.animatedBody,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateX: slideAnim }],
                        },
                    ]}
                >
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                        {/* =========================================================================
                            SCREEN 1: Niyyah and Focus Areas
                           ========================================================================= */}
                        {currentStep === 1 && (
                            <View>
                                <Text style={[styles.stepHeading, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { textAlign: 'right', fontSize: 22 }]}>
                                    {isUrdu ? 'آپ مائی دین ڈائری پر کن مقاصد کے لیے تشریف لائے ہیں؟' : 'What brings you to My Deen Diary?'}
                                </Text>
                                <Text style={[styles.stepSubtext, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { textAlign: 'right', fontSize: 14 }]}>
                                    {isUrdu
                                        ? 'اپنے روحانی اہداف منتخب فرمائیں تاکہ ہم آپ کے لیے ایپ کو مخصوص بنا سکیں۔'
                                        : 'Select your spiritual priorities to personalize your experience.'}
                                </Text>

                                {/* All of the Above Toggle Chip */}
                                <TouchableOpacity
                                    style={[
                                        styles.allChip,
                                        {
                                            backgroundColor:
                                                selectedFocus.length === FOCUS_AREAS.length
                                                    ? colors.primaryLight
                                                    : isDark
                                                    ? '#1C2621'
                                                    : '#F4EFE6',
                                            borderColor:
                                                selectedFocus.length === FOCUS_AREAS.length
                                                    ? colors.primary
                                                    : isDark
                                                    ? '#2F3F36'
                                                    : '#DDD8CB',
                                        },
                                    ]}
                                    onPress={toggleAllFocus}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons
                                        name={selectedFocus.length === FOCUS_AREAS.length ? 'checkmark-circle' : 'ellipse-outline'}
                                        size={18}
                                        color={selectedFocus.length === FOCUS_AREAS.length ? colors.primary : colors.secondaryText}
                                        style={{ marginRight: 8 }}
                                    />
                                    <Text
                                        style={[
                                            styles.allChipText,
                                            {
                                                color: selectedFocus.length === FOCUS_AREAS.length ? colors.primary : colors.text,
                                                fontFamily: fonts.semiBold,
                                            },
                                            isUrdu && { fontSize: 14 },
                                        ]}
                                    >
                                        {isUrdu ? 'مذکورہ تمام اہداف' : 'All of the Above'}
                                    </Text>
                                </TouchableOpacity>

                                {/* Selectable Cards (2x2 Square Grid + 5th Full Width Card) */}
                                <View style={styles.cardsGrid}>
                                    {FOCUS_AREAS.map((item, index) => {
                                        const isSelected = selectedFocus.includes(item.id);
                                        const isWide = index === 4;
                                        return (
                                            <TouchableOpacity
                                                key={item.id}
                                                style={[
                                                    isWide ? styles.focusCardWide : styles.focusCardSquare,
                                                    {
                                                        backgroundColor: isSelected
                                                            ? isDark
                                                                ? '#1E2C24'
                                                                : '#F0F7F3'
                                                            : isDark
                                                            ? '#1A231E'
                                                            : '#FCFAF7',
                                                        borderColor: isSelected
                                                            ? colors.primary
                                                            : isDark
                                                            ? '#2A3830'
                                                            : '#E8E3D8',
                                                    },
                                                ]}
                                                onPress={() => toggleFocus(item.id)}
                                                activeOpacity={0.8}
                                            >
                                                {isWide ? (
                                                    <View style={styles.focusCardWideInner}>
                                                        <View
                                                            style={[
                                                                styles.iconCircle,
                                                                {
                                                                    backgroundColor: isSelected ? colors.primaryLight : isDark ? '#26342D' : '#EFECE4',
                                                                },
                                                            ]}
                                                        >
                                                            <Ionicons
                                                                name={item.icon}
                                                                size={20}
                                                                color={isSelected ? colors.primary : colors.secondaryText}
                                                            />
                                                        </View>
                                                        <View style={{ flex: 1, marginHorizontal: 12 }}>
                                                            <Text
                                                                style={[
                                                                    styles.focusCardTitle,
                                                                    { color: colors.text, fontFamily: fonts.semiBold, marginBottom: 2 },
                                                                    isUrdu && { textAlign: 'right', fontSize: 14.5 },
                                                                ]}
                                                            >
                                                                {isUrdu ? item.titleUr : item.titleEn}
                                                            </Text>
                                                            <Text
                                                                style={[
                                                                    styles.focusCardDesc,
                                                                    { color: colors.secondaryText, fontFamily: fonts.regular },
                                                                    isUrdu && { textAlign: 'right', fontSize: 12 },
                                                                ]}
                                                                numberOfLines={2}
                                                            >
                                                                {isUrdu ? item.descUr : item.descEn}
                                                            </Text>
                                                        </View>
                                                        <View
                                                            style={[
                                                                styles.checkIndicator,
                                                                {
                                                                    borderColor: isSelected ? colors.primary : isDark ? '#3D4F44' : '#D1CBC0',
                                                                    backgroundColor: isSelected ? colors.primary : 'transparent',
                                                                },
                                                            ]}
                                                        >
                                                            {isSelected && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                                                        </View>
                                                    </View>
                                                ) : (
                                                    <View style={{ flex: 1, justifyContent: 'space-between' }}>
                                                        <View style={styles.focusCardTop}>
                                                            <View
                                                                style={[
                                                                    styles.iconCircle,
                                                                    {
                                                                        backgroundColor: isSelected ? colors.primaryLight : isDark ? '#26342D' : '#EFECE4',
                                                                    },
                                                                ]}
                                                            >
                                                                <Ionicons
                                                                    name={item.icon}
                                                                    size={20}
                                                                    color={isSelected ? colors.primary : colors.secondaryText}
                                                                />
                                                            </View>
                                                            <View
                                                                style={[
                                                                    styles.checkIndicator,
                                                                    {
                                                                        borderColor: isSelected ? colors.primary : isDark ? '#3D4F44' : '#D1CBC0',
                                                                        backgroundColor: isSelected ? colors.primary : 'transparent',
                                                                    },
                                                                ]}
                                                            >
                                                                {isSelected && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                                                            </View>
                                                        </View>

                                                        <View style={{ marginTop: 8 }}>
                                                            <Text
                                                                style={[
                                                                    styles.focusCardTitle,
                                                                    { color: colors.text, fontFamily: fonts.semiBold },
                                                                    isUrdu && { textAlign: 'right', fontSize: 13.5 },
                                                                ]}
                                                                numberOfLines={2}
                                                            >
                                                                {isUrdu ? item.titleUr : item.titleEn}
                                                            </Text>
                                                            <Text
                                                                style={[
                                                                    styles.focusCardDesc,
                                                                    { color: colors.secondaryText, fontFamily: fonts.regular },
                                                                    isUrdu && { textAlign: 'right', fontSize: 11 },
                                                                ]}
                                                                numberOfLines={2}
                                                            >
                                                                {isUrdu ? item.descUr : item.descEn}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                )}
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>
                        )}

                        {/* =========================================================================
                            SCREEN 2: Current Consistency Assessment
                           ========================================================================= */}
                        {currentStep === 2 && (
                            <View>
                                <Text style={[styles.stepHeading, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { textAlign: 'right', fontSize: 22 }]}>
                                    {isUrdu ? 'نماز کی پابندی میں آپ کا موجودہ سفر کہاں ہے؟' : 'Where are you currently on your prayer journey?'}
                                </Text>
                                <Text style={[styles.stepSubtext, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { textAlign: 'right', fontSize: 14 }]}>
                                    {isUrdu
                                        ? 'اپنی بنیاد کا انتخاب کریں تاکہ ہم آپ کی سہولت کے مطابق یاددہانی ترتیب دیں۔'
                                        : 'Choose a baseline so we can pace your reminders with care.'}
                                </Text>

                                <View style={styles.consistencyList}>
                                    {CONSISTENCY_OPTIONS.map((opt) => {
                                        const isSelected = consistency === opt.id;
                                        return (
                                            <TouchableOpacity
                                                key={opt.id}
                                                style={[
                                                    styles.consistencyCard,
                                                    {
                                                        backgroundColor: isSelected
                                                            ? isDark
                                                                ? '#1E2C24'
                                                                : '#F0F7F3'
                                                            : isDark
                                                            ? '#1A231E'
                                                            : '#FCFAF7',
                                                        borderColor: isSelected
                                                            ? colors.primary
                                                            : isDark
                                                            ? '#2A3830'
                                                            : '#E8E3D8',
                                                    },
                                                ]}
                                                onPress={() => {
                                                    soundHapticService.triggerFeedback();
                                                    setConsistency(opt.id);
                                                }}
                                                activeOpacity={0.8}
                                            >
                                                <View
                                                    style={[
                                                        styles.iconCircle,
                                                        {
                                                            backgroundColor: isSelected ? colors.primaryLight : isDark ? '#26342D' : '#EFECE4',
                                                        },
                                                    ]}
                                                >
                                                    <Ionicons
                                                        name={opt.icon}
                                                        size={22}
                                                        color={isSelected ? colors.primary : colors.secondaryText}
                                                    />
                                                </View>
                                                <View style={styles.consistencyTextCol}>
                                                    <Text
                                                        style={[
                                                            styles.consistencyTitle,
                                                            { color: colors.text, fontFamily: fonts.bold },
                                                            isUrdu && { textAlign: 'right', fontSize: 16 },
                                                        ]}
                                                    >
                                                        {isUrdu ? opt.titleUr : opt.titleEn}
                                                    </Text>
                                                    <Text
                                                        style={[
                                                            styles.consistencyDesc,
                                                            { color: colors.secondaryText, fontFamily: fonts.regular },
                                                            isUrdu && { textAlign: 'right', fontSize: 13 },
                                                        ]}
                                                    >
                                                        {isUrdu ? opt.descUr : opt.descEn}
                                                    </Text>
                                                </View>
                                                <View
                                                    style={[
                                                        styles.radioOuter,
                                                        {
                                                            borderColor: isSelected ? colors.primary : isDark ? '#3D4F44' : '#D1CBC0',
                                                        },
                                                    ]}
                                                >
                                                    {isSelected && <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />}
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>
                        )}

                        {/* =========================================================================
                            SCREEN 3: Prayer Timings and Calculation
                           ========================================================================= */}
                        {currentStep === 3 && (
                            <View>
                                <Text style={[styles.stepHeading, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { textAlign: 'right', fontSize: 22 }]}>
                                    {isUrdu ? 'اوقاتِ نماز کا درست حساب' : 'Accurate Salah Times'}
                                </Text>
                                <Text style={[styles.stepSubtext, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { textAlign: 'right', fontSize: 14 }]}>
                                    {isUrdu
                                        ? 'درست اور مستند اوقات کے لیے اپنا مقام منتخب فرمائیں۔'
                                        : 'Set your location for precise daily prayer schedules.'}
                                </Text>

                                {/* Auto-Location Card */}
                                <View
                                    style={[
                                        styles.settingCard,
                                        {
                                            backgroundColor: isDark ? '#1A231E' : '#FCFAF7',
                                            borderColor: isDark ? '#2A3830' : '#E8E3D8',
                                        },
                                    ]}
                                >
                                    <View style={styles.settingCardLeft}>
                                        <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
                                            <Ionicons name="location-outline" size={20} color={colors.primary} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.settingCardTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                                                {isUrdu ? 'خودکار مقام کی تلاش (GPS)' : 'Auto-Detect Location (GPS)'}
                                            </Text>
                                            <Text style={[styles.settingCardSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                {autoLocation
                                                    ? isUrdu
                                                        ? 'GPS کے ذریعے خودکار مقام فعال ہے'
                                                        : 'Location coordinates determined via GPS'
                                                    : isUrdu
                                                    ? 'دستی شہر منتخب کیا گیا ہے'
                                                    : 'Manual city selection active'}
                                            </Text>
                                        </View>
                                    </View>
                                    <Switch
                                        value={autoLocation}
                                        onValueChange={(val) => {
                                            soundHapticService.triggerFeedback();
                                            setAutoLocation(val);
                                        }}
                                        trackColor={{ false: isDark ? '#2F3F36' : '#E5E1D7', true: colors.primaryLight }}
                                        thumbColor={autoLocation ? colors.primary : '#FFFFFF'}
                                    />
                                </View>

                                {/* Manual City Fallback */}
                                <View style={styles.citySection}>
                                    <Text style={[styles.citySectionTitle, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'متبادل شہر کا انتخاب:' : 'Selected City Fallback:'}
                                    </Text>
                                    <View style={styles.cityPillsWrap}>
                                        {PRESET_CITIES.map((c) => (
                                            <TouchableOpacity
                                                key={c}
                                                style={[
                                                    styles.cityPill,
                                                    {
                                                        borderColor: selectedCity === c ? colors.primary : isDark ? '#2A3830' : '#E2DDCF',
                                                        backgroundColor: selectedCity === c ? colors.primaryLight : isDark ? '#1C2621' : '#F6F3EC',
                                                    },
                                                ]}
                                                onPress={() => {
                                                    soundHapticService.triggerFeedback();
                                                    setSelectedCity(c);
                                                    setShowCityInput(false);
                                                }}
                                            >
                                                <Text
                                                    style={[
                                                        styles.cityPillText,
                                                        {
                                                            color: selectedCity === c ? colors.primary : colors.text,
                                                            fontFamily: selectedCity === c ? fonts.bold : fonts.regular,
                                                        },
                                                    ]}
                                                >
                                                    {c}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}

                                        <TouchableOpacity
                                            style={[
                                                styles.cityPill,
                                                {
                                                    borderColor: showCityInput ? colors.primary : isDark ? '#2A3830' : '#E2DDCF',
                                                    backgroundColor: showCityInput ? colors.primaryLight : isDark ? '#1C2621' : '#F6F3EC',
                                                },
                                            ]}
                                            onPress={() => setShowCityInput(!showCityInput)}
                                        >
                                            <Text style={[styles.cityPillText, { color: colors.primary, fontFamily: fonts.medium }]}>
                                                + {isUrdu ? 'دوسرا شہر' : 'Other City'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>

                                    {showCityInput && (
                                        <View style={styles.customCityRow}>
                                            <TextInput
                                                style={[
                                                    styles.customCityInput,
                                                    {
                                                        backgroundColor: isDark ? '#141D18' : '#FFFFFF',
                                                        borderColor: colors.border,
                                                        color: colors.text,
                                                        fontFamily: fonts.regular,
                                                    },
                                                ]}
                                                placeholder={isUrdu ? 'شہر کا نام درج کریں...' : 'Enter your city name...'}
                                                placeholderTextColor={colors.textPlaceholder}
                                                value={customCityInput}
                                                onChangeText={setCustomCityInput}
                                            />
                                            <TouchableOpacity
                                                style={[styles.cityApplyBtn, { backgroundColor: colors.primary }]}
                                                onPress={() => {
                                                    if (customCityInput.trim()) {
                                                        soundHapticService.triggerFeedback();
                                                        setSelectedCity(customCityInput.trim());
                                                        setShowCityInput(false);
                                                    }
                                                }}
                                            >
                                                <Text style={[styles.cityApplyBtnText, { fontFamily: fonts.bold }]}>
                                                    {isUrdu ? 'طے کریں' : 'Set'}
                                                </Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>

                                {/* Juristic Method Chips */}
                                <View style={styles.juristicSection}>
                                    <Text style={[styles.citySectionTitle, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'نمازِ عصر کا فقہی طریقہ:' : 'Asr Juristic Method:'}
                                    </Text>
                                    <View style={styles.juristicRow}>
                                        <TouchableOpacity
                                            style={[
                                                styles.juristicCard,
                                                {
                                                    borderColor: asrMethod === 'hanafi' ? colors.primary : isDark ? '#2A3830' : '#E2DDCF',
                                                    backgroundColor: asrMethod === 'hanafi' ? (isDark ? '#1E2C24' : '#F0F7F3') : isDark ? '#1A231E' : '#FCFAF7',
                                                },
                                            ]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setAsrMethod('hanafi');
                                            }}
                                        >
                                            <Text style={[styles.juristicTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 15 }]}>
                                                {isUrdu ? 'حنفی' : 'Hanafi'}
                                            </Text>
                                            <Text style={[styles.juristicSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                {isUrdu ? 'عصر کا دیر سے وقت' : 'Shadow length factor: 2x'}
                                            </Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={[
                                                styles.juristicCard,
                                                {
                                                    borderColor: asrMethod === 'standard' ? colors.primary : isDark ? '#2A3830' : '#E2DDCF',
                                                    backgroundColor: asrMethod === 'standard' ? (isDark ? '#1E2C24' : '#F0F7F3') : isDark ? '#1A231E' : '#FCFAF7',
                                                },
                                            ]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setAsrMethod('standard');
                                            }}
                                        >
                                            <Text style={[styles.juristicTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 13.5 }]}>
                                                {isUrdu ? 'جمہور (شافعی، مالکی، حنبلی)' : "Standard (Shafi'i, Maliki, Hanbali)"}
                                            </Text>
                                            <Text style={[styles.juristicSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                {isUrdu ? 'شافعی، مالکی، حنبلی' : 'Shafi, Maliki, Hanbali (1x)'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        )}

                        {/* =========================================================================
                            SCREEN 4: Notification Style and Alerts
                           ========================================================================= */}
                        {currentStep === 4 && (
                            <View>
                                <Text style={[styles.stepHeading, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { textAlign: 'right', fontSize: 22 }]}>
                                    {isUrdu ? 'نماز کے انتباہات اور یاددہانی' : 'Daily Prayer Reminders'}
                                </Text>
                                <Text style={[styles.stepSubtext, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { textAlign: 'right', fontSize: 14 }]}>
                                    {isUrdu
                                        ? 'طے کریں کہ ہر نماز کی اطلاع کس انداز میں موصول ہو۔'
                                        : 'Customize how you want each prayer alert delivered.'}
                                </Text>

                                <View style={styles.prayerAlertsContainer}>
                                    {PRAYER_NAMES.map((p) => {
                                        const currentAlert = prayerAlerts[p.key];
                                        return (
                                            <View
                                                key={p.key}
                                                style={[
                                                    styles.prayerAlertRow,
                                                    {
                                                        backgroundColor: isDark ? '#1A231E' : '#FCFAF7',
                                                        borderColor: isDark ? '#2A3830' : '#E8E3D8',
                                                    },
                                                ]}
                                            >
                                                <Text style={[styles.prayerAlertLabel, { color: colors.text, fontFamily: fonts.bold }]}>
                                                    {isUrdu ? p.labelUr : p.labelEn}
                                                </Text>

                                                <View style={styles.alertModesWrap}>
                                                    {(['Tone', 'Vibrate', 'Silent'] as AlertMode[]).map((mode) => {
                                                        const isSelected = currentAlert === mode;
                                                        return (
                                                            <TouchableOpacity
                                                                key={mode}
                                                                style={[
                                                                    styles.alertModePill,
                                                                    {
                                                                        borderColor: isSelected ? colors.primary : isDark ? '#2E3B33' : '#DDD8CB',
                                                                        backgroundColor: isSelected ? colors.primaryLight : isDark ? '#141D18' : '#F6F3EC',
                                                                    },
                                                                ]}
                                                                onPress={() => {
                                                                    soundHapticService.triggerFeedback();
                                                                    setPrayerAlerts((prev) => ({ ...prev, [p.key]: mode }));
                                                                }}
                                                            >
                                                                <Text
                                                                    style={[
                                                                        styles.alertModeText,
                                                                        {
                                                                            color: isSelected ? colors.primary : colors.secondaryText,
                                                                            fontFamily: isSelected ? fonts.bold : fonts.regular,
                                                                        },
                                                                    ]}
                                                                >
                                                                    {mode}
                                                                </Text>
                                                            </TouchableOpacity>
                                                        );
                                                    })}
                                                </View>
                                            </View>
                                        );
                                    })}
                                </View>

                                {/* Extra Reminder Switches */}
                                <View
                                    style={[
                                        styles.extraRemindersCard,
                                        {
                                            backgroundColor: isDark ? '#1A231E' : '#FCFAF7',
                                            borderColor: isDark ? '#2A3830' : '#E8E3D8',
                                        },
                                    ]}
                                >
                                    <View style={styles.reminderToggleRow}>
                                        <View style={{ flex: 1, marginRight: 10 }}>
                                            <Text style={[styles.reminderToggleTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                                {isUrdu ? 'صبح کے اذکار کی یاددہانی (05:30 AM)' : 'Morning Azkar Reminder (05:30 AM)'}
                                            </Text>
                                            <Text style={[styles.reminderToggleSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                {isUrdu ? 'نمازِ فجر کے بعد مسنون اذکار' : 'Blessed daily protection adhkar after Fajr'}
                                            </Text>
                                        </View>
                                        <Switch
                                            value={morningAzkarReminder}
                                            onValueChange={(val) => {
                                                soundHapticService.triggerFeedback();
                                                setMorningAzkarReminder(val);
                                            }}
                                            trackColor={{ false: isDark ? '#2F3F36' : '#E5E1D7', true: colors.primaryLight }}
                                            thumbColor={morningAzkarReminder ? colors.primary : '#FFFFFF'}
                                        />
                                    </View>

                                    <View style={[styles.divider, { backgroundColor: isDark ? '#2A3830' : '#EFECE4' }]} />

                                    <View style={styles.reminderToggleRow}>
                                        <View style={{ flex: 1, marginRight: 10 }}>
                                            <Text style={[styles.reminderToggleTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                                {isUrdu ? 'جمعۃ المبارک سورۃ الکہف (08:30 AM)' : 'Friday Surah Al-Kahf Reminder (08:30 AM)'}
                                            </Text>
                                            <Text style={[styles.reminderToggleSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                                {isUrdu ? 'جمعہ کے دن نور اور حفاظت' : 'Light and protection between the two Fridays'}
                                            </Text>
                                        </View>
                                        <Switch
                                            value={fridayKahfReminder}
                                            onValueChange={(val) => {
                                                soundHapticService.triggerFeedback();
                                                setFridayKahfReminder(val);
                                            }}
                                            trackColor={{ false: isDark ? '#2F3F36' : '#E5E1D7', true: colors.primaryLight }}
                                            thumbColor={fridayKahfReminder ? colors.primary : '#FFFFFF'}
                                        />
                                    </View>
                                </View>
                            </View>
                        )}

                        {/* =========================================================================
                            SCREEN 5: Nightly Review Time Setup
                           ========================================================================= */}
                        {currentStep === 5 && (
                            <View>
                                <Text style={[styles.stepHeading, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { textAlign: 'right', fontSize: 22 }]}>
                                    {isUrdu ? 'روزانہ محاسبہ اور جائزے کا وقت' : 'Daily Prayer Review Time'}
                                </Text>
                                <Text style={[styles.stepSubtext, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && { textAlign: 'right', fontSize: 14 }]}>
                                    {isUrdu
                                        ? 'شام کا ایک وقت منتخب کریں تاکہ آپ پورے دن کی نمازوں کا جائزہ لے سکیں اور قضا نوٹ فرما سکیں۔'
                                        : 'Choose a time each evening to reflect, mark your day, and log any missed prayers.'}
                                </Text>

                                {/* Time Display Box */}
                                <View
                                    style={[
                                        styles.timeDisplayCard,
                                        {
                                            backgroundColor: isDark ? '#1A231E' : '#FCFAF7',
                                            borderColor: isDark ? '#2A3830' : '#E8E3D8',
                                        },
                                    ]}
                                >
                                    <Ionicons name="time-outline" size={26} color={colors.primary} style={{ marginBottom: 8 }} />
                                    <Text style={[styles.timeDisplayNumber, { color: colors.text, fontFamily: fonts.bold }]}>
                                        {formatReviewTime(reviewTimeMinutes)}
                                    </Text>
                                    <Text style={[styles.timeDisplaySub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                        {isUrdu ? 'روزانہ رات کی یاددہانی' : 'Every Evening Reminder'}
                                    </Text>

                                    {/* Stepper Buttons (-15m / +15m) */}
                                    <View style={styles.timeStepperRow}>
                                        <TouchableOpacity
                                            style={[styles.stepperBtn, { backgroundColor: isDark ? '#233028' : '#F2EFEB', borderColor: colors.border }]}
                                            onPress={() => adjustReviewTime(-15)}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons name="remove" size={18} color={colors.text} />
                                            <Text style={[styles.stepperBtnText, { color: colors.text, fontFamily: fonts.semiBold }]}>-15m</Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={[styles.stepperBtn, { backgroundColor: isDark ? '#233028' : '#F2EFEB', borderColor: colors.border }]}
                                            onPress={() => adjustReviewTime(15)}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons name="add" size={18} color={colors.text} />
                                            <Text style={[styles.stepperBtnText, { color: colors.text, fontFamily: fonts.semiBold }]}>+15m</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                {/* Presets Row */}
                                <View style={styles.presetsSection}>
                                    <Text style={[styles.citySectionTitle, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'مقبول اوقات کے انتخاب:' : 'Popular Check-in Times:'}
                                    </Text>
                                    <View style={styles.presetsRow}>
                                        {[
                                            { label: '09:00 PM', mins: 21 * 60 },
                                            { label: '09:30 PM', mins: 21 * 60 + 30 },
                                            { label: '10:00 PM', mins: 22 * 60 },
                                            { label: '10:30 PM', mins: 22 * 60 + 30 },
                                        ].map((preset) => {
                                            const isSelected = formatReviewTime(reviewTimeMinutes) === preset.label;
                                            return (
                                                <TouchableOpacity
                                                    key={preset.label}
                                                    style={[
                                                        styles.presetChip,
                                                        {
                                                            borderColor: isSelected ? colors.primary : isDark ? '#2A3830' : '#E2DDCF',
                                                            backgroundColor: isSelected ? colors.primaryLight : isDark ? '#1C2621' : '#F6F3EC',
                                                        },
                                                    ]}
                                                    onPress={() => {
                                                        soundHapticService.triggerFeedback();
                                                        setReviewTimeMinutes(preset.mins);
                                                    }}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.presetChipText,
                                                            {
                                                                color: isSelected ? colors.primary : colors.text,
                                                                fontFamily: isSelected ? fonts.bold : fonts.regular,
                                                            },
                                                        ]}
                                                    >
                                                        {preset.label}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>
                            </View>
                        )}
                    </ScrollView>
                </Animated.View>

                {/* Bottom Action Button Bar */}
                <View style={[styles.footerBar, { borderTopColor: isDark ? '#232D28' : '#EFECE4' }]}>
                    {currentStep < 5 ? (
                        <TouchableOpacity
                            style={[
                                styles.primaryButton,
                                {
                                    backgroundColor: (currentStep === 1 ? isStep1Valid : true)
                                        ? colors.primary
                                        : isDark
                                        ? '#26342D'
                                        : '#D5D1C8',
                                },
                            ]}
                            onPress={() => transitionToStep(currentStep + 1, 'forward')}
                            disabled={currentStep === 1 && !isStep1Valid}
                            activeOpacity={0.85}
                        >
                            <Text
                                style={[
                                    styles.primaryButtonText,
                                    {
                                        color: (currentStep === 1 ? isStep1Valid : true) ? '#FFFFFF' : isDark ? '#5A6F64' : '#8A857B',
                                        fontFamily: fonts.bold,
                                        includeFontPadding: false,
                                    },
                                    isUrdu && { fontSize: 16 },
                                ]}
                            >
                                {isUrdu ? 'جاری رکھیں' : 'Continue'}
                            </Text>
                            <Ionicons
                                name="arrow-forward"
                                size={18}
                                color={(currentStep === 1 ? isStep1Valid : true) ? '#FFFFFF' : isDark ? '#5A6F64' : '#8A857B'}
                                style={{ marginLeft: 6 }}
                            />
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            style={[styles.primaryButton, { backgroundColor: colors.primary }]}
                            onPress={handleSaveAndProceed}
                            activeOpacity={0.85}
                        >
                            <Text
                                style={[
                                    styles.primaryButtonText,
                                    {
                                        color: '#FFFFFF',
                                        fontFamily: fonts.bold,
                                        includeFontPadding: false,
                                    },
                                    isUrdu && { fontSize: 16 },
                                ]}
                            >
                                {isUrdu ? 'اپنا سفر شروع کریں' : 'Begin My Journey'}
                            </Text>
                            <Ionicons name="checkmark-circle-outline" size={19} color="#FFFFFF" style={{ marginLeft: 6 }} />
                        </TouchableOpacity>
                    )}
                </View>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    fullBackground: {
        flex: 1,
    },
    safeContainer: {
        flex: 1,
        paddingHorizontal: 20,
    },
    headerRow: {
        height: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerLeft: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    backButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    brandPill: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    brandText: {
        fontSize: 15,
        letterSpacing: 0.3,
    },
    progressPillsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    progressPill: {
        height: 5,
        borderRadius: 3,
    },
    skipBtn: {
        flex: 1,
        alignItems: 'flex-end',
        paddingVertical: 6,
        paddingHorizontal: 4,
    },
    skipText: {
        fontSize: 13.5,
    },
    animatedBody: {
        flex: 1,
    },
    scrollContent: {
        paddingTop: 16,
        paddingBottom: 24,
    },
    stepHeading: {
        fontSize: 22,
        lineHeight: 29,
        marginBottom: 8,
    },
    stepSubtext: {
        fontSize: 14,
        lineHeight: 20,
        marginBottom: 18,
    },
    allChip: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        marginBottom: 16,
    },
    allChipText: {
        fontSize: 13,
    },
    cardsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        rowGap: 12,
    },
    focusCardSquare: {
        width: '48%',
        aspectRatio: 1,
        minHeight: 140,
        borderWidth: 1.5,
        borderRadius: 16,
        padding: 12,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
    },
    focusCardWide: {
        width: '100%',
        minHeight: 82,
        borderWidth: 1.5,
        borderRadius: 16,
        padding: 12,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
    },
    focusCardWideInner: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    focusCardTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    iconCircle: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkIndicator: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 1.5,
        justifyContent: 'center',
        alignItems: 'center',
    },
    focusCardTitle: {
        fontSize: 15,
        marginBottom: 4,
    },
    focusCardDesc: {
        fontSize: 12.5,
        lineHeight: 18,
    },
    consistencyList: {
        gap: 12,
        marginTop: 6,
    },
    consistencyCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        borderWidth: 1.5,
    },
    consistencyTextCol: {
        flex: 1,
        marginHorizontal: 12,
    },
    consistencyTitle: {
        fontSize: 15.5,
        marginBottom: 3,
    },
    consistencyDesc: {
        fontSize: 12.5,
        lineHeight: 18,
    },
    radioOuter: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 2,
        justifyContent: 'center',
        alignItems: 'center',
    },
    radioInner: {
        width: 12,
        height: 12,
        borderRadius: 6,
    },
    settingCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: 18,
    },
    settingCardLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: 10,
        gap: 12,
    },
    settingCardTitle: {
        fontSize: 14.5,
        marginBottom: 2,
    },
    settingCardSub: {
        fontSize: 12,
    },
    citySection: {
        marginBottom: 18,
    },
    citySectionTitle: {
        fontSize: 12,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 10,
        marginLeft: 2,
    },
    cityPillsWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    cityPill: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 18,
        borderWidth: 1,
    },
    cityPillText: {
        fontSize: 12.5,
    },
    customCityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 10,
    },
    customCityInput: {
        flex: 1,
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        fontSize: 13.5,
    },
    cityApplyBtn: {
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    cityApplyBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
    },
    juristicSection: {
        marginTop: 4,
    },
    juristicRow: {
        flexDirection: 'row',
        gap: 10,
    },
    juristicCard: {
        flex: 1,
        padding: 14,
        borderRadius: 14,
        borderWidth: 1.5,
    },
    juristicTitle: {
        fontSize: 14,
        marginBottom: 4,
    },
    juristicSub: {
        fontSize: 11.5,
        lineHeight: 16,
    },
    prayerAlertsContainer: {
        gap: 8,
        marginBottom: 16,
    },
    prayerAlertRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    prayerAlertLabel: {
        fontSize: 14,
    },
    alertModesWrap: {
        flexDirection: 'row',
        gap: 6,
    },
    alertModePill: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
        borderWidth: 1,
    },
    alertModeText: {
        fontSize: 11.5,
    },
    extraRemindersCard: {
        borderRadius: 16,
        borderWidth: 1,
        padding: 14,
    },
    reminderToggleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 4,
    },
    reminderToggleTitle: {
        fontSize: 13.5,
        marginBottom: 2,
    },
    reminderToggleSub: {
        fontSize: 11.5,
    },
    divider: {
        height: 1,
        marginVertical: 10,
    },
    timeDisplayCard: {
        alignItems: 'center',
        padding: 24,
        borderRadius: 18,
        borderWidth: 1,
        marginBottom: 20,
    },
    timeDisplayNumber: {
        fontSize: 34,
        letterSpacing: 1,
        marginBottom: 4,
    },
    timeDisplaySub: {
        fontSize: 12.5,
        marginBottom: 16,
    },
    timeStepperRow: {
        flexDirection: 'row',
        gap: 14,
    },
    stepperBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        gap: 4,
    },
    stepperBtnText: {
        fontSize: 12.5,
    },
    presetsSection: {
        marginBottom: 10,
    },
    presetsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    presetChip: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 18,
        borderWidth: 1,
    },
    presetChipText: {
        fontSize: 12.5,
    },
    footerBar: {
        paddingVertical: 14,
        borderTopWidth: 1,
    },
    primaryButton: {
        height: 50,
        borderRadius: 14,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    primaryButtonText: {
        fontSize: 16,
    },
});
