import React, { useState, useRef, useMemo } from 'react';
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
    ActivityIndicator,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Coordinates, CalculationMethod, Madhab, PrayerTimes } from 'adhan';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Rect, Circle, G, Polygon, Line, Path } from 'react-native-svg';

import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import { scheduleDailyCheckInReminder } from '../services/notificationService';
import { PRESET_CITY_COORDINATES } from '../services/prayerTimeService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CARD_WIDTH = Math.round(SCREEN_WIDTH * 0.85);
const SPACING = 14;
const SNAP_INTERVAL = CARD_WIDTH + SPACING;
const SIDE_PADDING = (SCREEN_WIDTH - CARD_WIDTH) / 2;

// Goal / Focus Area Option Interface
interface GoalOption {
    id: string;
    titleEn: string;
    titleUr: string;
    subEn: string;
    subUr: string;
    icon: keyof typeof Ionicons.glyphMap;
}

const ONBOARDING_GOALS: GoalOption[] = [
    {
        id: 'daily_prayers',
        titleEn: 'Daily 5 Prayers',
        titleUr: '۵ فرض نمازیں',
        subEn: 'Punctuality & Habit',
        subUr: 'باقاعدگی اور بروقت ادائیگی',
        icon: 'time-outline',
    },
    {
        id: 'qaza_prayers',
        titleEn: 'Qaza Fulfillment',
        titleUr: 'قضا نمازوں کا حساب',
        subEn: 'Step by Step Recovery',
        subUr: 'آسان تدریجی ادائیگی',
        icon: 'calendar-outline',
    },
    {
        id: 'offline_quran',
        titleEn: 'Offline Quran',
        titleUr: 'آف لائن تلاوتِ قرآن',
        subEn: 'Authentic Translations',
        subUr: 'مستند اردو و انگریزی تراجم',
        icon: 'book-outline',
    },
    {
        id: 'letters_to_allah',
        titleEn: 'Letters to Allah',
        titleUr: 'اللہ کے حضور خطوط',
        subEn: 'Sacred Reflections',
        subUr: 'قلبی مناجات اور دعائیں',
        icon: 'create-outline',
    },
    {
        id: 'daily_azkar',
        titleEn: 'Morning & Evening Azkar',
        titleUr: 'صبح و شام کے اذکار',
        subEn: 'Sunnah Adhkar & Tasbeeh',
        subUr: 'مسنون دعائیں اور تسبیح',
        icon: 'sparkles-outline',
    },
    {
        id: 'monthly_habits',
        titleEn: 'Monthly Habits & Log',
        titleUr: 'ماہانہ جائزہ اور عادات',
        subEn: 'Consistency Grid',
        subUr: 'روحانی تسلسل کا گرڈ',
        icon: 'grid-outline',
    },
];

const PRESET_CITIES = [
    'Karachi',
    'Lahore',
    'Islamabad',
    'Rawalpindi',
    'Peshawar',
    'Multan',
    'Faisalabad',
    'Quetta',
    'Makkah',
    'Madinah',
    'Dubai',
    'London',
];

/**
 * Enhanced Islamic Sacred Geometric Rosette Watermark
 */
function IslamicStarWatermark({
    size = 460,
    strokeColor = '#0D5C3A',
    opacity = 0.045,
}: {
    size?: number;
    strokeColor?: string;
    opacity?: number;
}) {
    const cx = size / 2;
    const cy = size / 2;
    const rOuter = size * 0.46;
    const rMid = size * 0.33;
    const rInner = size * 0.20;
    const rCore = size * 0.08;

    const get8PointStar = (outerR: number, innerR: number) => {
        const points: string[] = [];
        for (let i = 0; i < 16; i++) {
            const angle = (i * Math.PI) / 8 - Math.PI / 2;
            const r = i % 2 === 0 ? outerR : innerR;
            points.push(`${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`);
        }
        return points.join(' ');
    };

    return (
        <Svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            style={[
                StyleSheet.absoluteFill,
                {
                    top: '50%',
                    left: '50%',
                    marginLeft: -size / 2,
                    marginTop: -size / 2,
                },
            ]}
            pointerEvents="none"
        >
            <G opacity={opacity} stroke={strokeColor} strokeWidth={1.2} fill="none">
                <Circle cx={cx} cy={cy} r={rOuter} />
                <Circle cx={cx} cy={cy} r={rMid} />
                <Circle cx={cx} cy={cy} r={rInner} strokeDasharray="4, 4" />
                <Circle cx={cx} cy={cy} r={rCore} fill={strokeColor} fillOpacity={0.2} />

                <Polygon points={get8PointStar(rOuter, rMid * 1.05)} />
                <Polygon points={get8PointStar(rMid, rInner * 1.05)} />

                <Rect
                    x={cx - rMid * 0.71}
                    y={cy - rMid * 0.71}
                    width={rMid * 1.42}
                    height={rMid * 1.42}
                />
                <Rect
                    x={cx - rMid * 0.71}
                    y={cy - rMid * 0.71}
                    width={rMid * 1.42}
                    height={rMid * 1.42}
                    transform={`rotate(45, ${cx}, ${cy})`}
                />

                {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
                    const rad = (angle * Math.PI) / 180;
                    const x1 = cx + rCore * Math.cos(rad);
                    const y1 = cy + rCore * Math.sin(rad);
                    const x2 = cx + rOuter * Math.cos(rad);
                    const y2 = cy + rOuter * Math.sin(rad);
                    return <Line key={`ray-${angle}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={1} />;
                })}
            </G>
        </Svg>
    );
}

/**
 * Studio-Grade Crescent Moon & Open Mushaf Sacred Vector Emblem
 */
function SpiritualSanctuaryEmblem({
    size = 104,
    primaryColor = '#0D5C3A',
    accentColor = '#10B981',
}: {
    size?: number;
    primaryColor?: string;
    accentColor?: string;
}) {
    return (
        <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            {/* Outer Decorative Halo Ring */}
            <Circle cx="50" cy="50" r="47" stroke={accentColor} strokeWidth="1" strokeDasharray="3, 3" opacity={0.35} />
            <Circle cx="50" cy="50" r="42" fill={accentColor} fillOpacity={0.06} />

            {/* Graceful Crescent Moon */}
            <Path
                d="M48 16 C28 16 15 32 15 52 C15 72 30 86 50 86 C38 80 29 68 29 52 C29 36 38 23 48 16 Z"
                stroke={primaryColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill={primaryColor}
                fillOpacity={0.14}
            />

            {/* Sacred Open Quran / Book with Soft Pages */}
            <Path
                d="M50 67 C44 64 38 64 33 66 L33 46 C38 44 44 44 50 47 Z"
                stroke={primaryColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="#FFFFFF"
                fillOpacity={0.9}
            />
            <Path
                d="M50 67 C56 64 62 64 67 66 L67 46 C62 44 56 44 50 47 Z"
                stroke={primaryColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="#FFFFFF"
                fillOpacity={0.9}
            />
            <Line x1="50" y1="47" x2="50" y2="71" stroke={primaryColor} strokeWidth="2.2" strokeLinecap="round" />

            {/* Bookmark Silk Ribbon */}
            <Path
                d="M50 69 L50 78 L53 75 L56 78 L56 69"
                stroke={accentColor}
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill={accentColor}
                fillOpacity={0.4}
            />

            {/* Radiant Celestial 8-Point Star */}
            <Path
                d="M50 26 L52 31 L57 33 L52 35 L50 40 L48 35 L43 33 L48 31 Z"
                fill={accentColor}
                stroke={primaryColor}
                strokeWidth="1"
                strokeLinejoin="round"
            />
        </Svg>
    );
}

/**
 * Format minutes into 12-hour AM/PM string (e.g. 09:30 PM)
 */
function formatTimeFromMinutes(minutes: number): string {
    const total = ((minutes % (24 * 60)) + 24 * 60) % (24 * 60);
    const h24 = Math.floor(total / 60);
    const mins = total % 60;
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 || 12;
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return `${pad(h12)}:${pad(mins)} ${period}`;
}

/**
 * Helper to calculate live Fajr & Maghrib preview
 */
function calculatePreviewTimes(
    cityName: string,
    madhabKey: 'hanafi' | 'standard'
): { fajr: string; maghrib: string } {
    try {
        const coord = PRESET_CITY_COORDINATES[cityName] || PRESET_CITY_COORDINATES.Karachi;
        const coords = new Coordinates(coord.latitude, coord.longitude);
        const params = CalculationMethod.Karachi();
        params.madhab = madhabKey === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
        const pt = new PrayerTimes(coords, new Date(), params);

        const format = (d: Date) => {
            let h = d.getHours();
            const m = d.getMinutes();
            const period = h >= 12 ? 'PM' : 'AM';
            h = h % 12 || 12;
            const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
            return `${pad(h)}:${pad(m)} ${period}`;
        };

        return {
            fajr: format(pt.fajr),
            maghrib: format(pt.maghrib),
        };
    } catch {
        return { fajr: '05:28 AM', maghrib: '05:45 PM' };
    }
}

export default function OnboardingScreen({ navigation }: any) {
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();

    const [activeIndex, setActiveIndex] = useState<number>(0);
    const scrollX = useRef(new Animated.Value(0)).current;
    const flatListRef = useRef<any>(null);

    // Screen 2 State: Selected Goals (multi-select)
    const [selectedGoals, setSelectedGoals] = useState<string[]>([
        'daily_prayers',
        'qaza_prayers',
        'offline_quran',
    ]);

    // Screen 3 State: Location & Prayer Calculation
    const [selectedCity, setSelectedCity] = useState<string>('Karachi');
    const [autoLocation, setAutoLocation] = useState<boolean>(true);
    const [asrMethod, setAsrMethod] = useState<'hanafi' | 'standard'>('hanafi');
    const [isLocating, setIsLocating] = useState<boolean>(false);
    const [customCityInput, setCustomCityInput] = useState<string>('');
    const [showCustomInput, setShowCustomInput] = useState<boolean>(false);

    // Screen 4 State: Daily Reminders
    const [morningAzkarReminder, setMorningAzkarReminder] = useState<boolean>(true);
    const [eveningAzkarReminder, setEveningAzkarReminder] = useState<boolean>(true);
    const [dailyCheckInEnabled, setDailyCheckInEnabled] = useState<boolean>(true);
    const [reviewTimeMinutes, setReviewTimeMinutes] = useState<number>(21 * 60 + 30); // 09:30 PM default

    // Live prayer preview for Screen 3
    const liveTimes = useMemo(() => {
        return calculatePreviewTimes(selectedCity, asrMethod);
    }, [selectedCity, asrMethod]);

    // Carousel Navigation Handlers
    const goToSlide = (index: number) => {
        if (index < 0 || index > 4) return;
        soundHapticService.triggerFeedback();
        flatListRef.current?.scrollToOffset({
            offset: index * SNAP_INTERVAL,
            animated: true,
        });
        setActiveIndex(index);
    };

    const handleMomentumScrollEnd = (e: any) => {
        const offsetX = e.nativeEvent.contentOffset.x;
        const index = Math.round(offsetX / SNAP_INTERVAL);
        if (index >= 0 && index < 5 && index !== activeIndex) {
            setActiveIndex(index);
            soundHapticService.triggerFeedback();
        }
    };

    // Toggle Goal Selection
    const toggleGoal = (id: string) => {
        soundHapticService.triggerFeedback();
        setSelectedGoals((prev) => {
            if (prev.includes(id)) {
                if (prev.length === 1) return prev; // Keep at least one
                return prev.filter((item) => item !== id);
            }
            return [...prev, id];
        });
    };

    const toggleAllGoals = () => {
        soundHapticService.triggerFeedback();
        if (selectedGoals.length === ONBOARDING_GOALS.length) {
            setSelectedGoals(['daily_prayers']);
        } else {
            setSelectedGoals(ONBOARDING_GOALS.map((g) => g.id));
        }
    };

    // Auto-detect GPS
    const handleAutoDetectGPS = async () => {
        soundHapticService.triggerFeedback();
        setIsLocating(true);
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status === 'granted') {
                const pos = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Balanced,
                });
                const [geo] = await Location.reverseGeocodeAsync({
                    latitude: pos.coords.latitude,
                    longitude: pos.coords.longitude,
                });
                const detected = geo?.city || geo?.subregion || geo?.region || 'Karachi';
                setSelectedCity(detected);
                setAutoLocation(true);
                setShowCustomInput(false);
            }
        } catch {
            // Non-blocking fallback
        } finally {
            setIsLocating(false);
        }
    };

    // Complete Onboarding
    const handleSaveAndProceed = async () => {
        soundHapticService.triggerFeedback();
        try {
            await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
            await AsyncStorage.setItem('shouldShowWalkthrough', 'true');
            await AsyncStorage.setItem('hasSeenAppWalkthrough', 'false');
            await AsyncStorage.setItem('userOnboardingGoals', JSON.stringify(selectedGoals));
            await AsyncStorage.setItem('prayerCity', selectedCity);
            await AsyncStorage.setItem('autoLocation', String(autoLocation));
            await AsyncStorage.setItem('asrMethod', asrMethod);
            await AsyncStorage.setItem('morningAzkarReminder', String(morningAzkarReminder));
            await AsyncStorage.setItem('eveningAzkarReminder', String(eveningAzkarReminder));
            await AsyncStorage.setItem('dailyCheckInTime', formatTimeFromMinutes(reviewTimeMinutes));
            await AsyncStorage.setItem('dailyCheckInEnabled', String(dailyCheckInEnabled));

            if (dailyCheckInEnabled) {
                await scheduleDailyCheckInReminder().catch(() => {});
            }

            navigation.replace('MainHub');
        } catch {
            navigation.replace('MainHub');
        }
    };

    // Skip to main hub
    const handleSkip = async () => {
        soundHapticService.triggerFeedback();
        try {
            await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
            await AsyncStorage.setItem('shouldShowWalkthrough', 'true');
            await AsyncStorage.setItem('hasSeenAppWalkthrough', 'false');
            await scheduleDailyCheckInReminder().catch(() => {});
            navigation.replace('MainHub');
        } catch {
            navigation.replace('MainHub');
        }
    };

    // =========================================================================
    // SLIDE RENDERERS
    // =========================================================================

    // Slide 1: Welcome Screen
    const renderSlide1 = () => (
        <View style={styles.slideContent}>
            <View style={styles.slideHeaderCenter}>
                {/* Step Tag */}
                <View style={[styles.stepTagPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                    <Text style={[styles.stepTagText, { color: colors.primary, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'پہلا مرحلہ: خوش آمدید' : 'STEP 1 OF 5 • WELCOME'}
                    </Text>
                </View>

                <View style={styles.emblemWrapper}>
                    <SpiritualSanctuaryEmblem
                        size={100}
                        primaryColor={colors.primary}
                        accentColor="#10B981"
                    />
                </View>

                <Text
                    style={[
                        styles.welcomeTitle,
                        { color: colors.text, fontFamily: fonts.bold },
                        isUrdu && { fontSize: 23, textAlign: 'center' },
                    ]}
                >
                    {isUrdu ? 'مائی دین ڈائری میں خوش آمدید' : 'Welcome to My Deen Diary'}
                </Text>

                <Text
                    style={[
                        styles.welcomeSubtitle,
                        { color: colors.secondaryText, fontFamily: fonts.regular },
                        isUrdu && { fontSize: 13.5, textAlign: 'center', lineHeight: 22 },
                    ]}
                >
                    {isUrdu
                        ? 'روزمرہ نمازوں، تلاوتِ قرآن اور قلبی مناجات کے لیے ایک پرسکون، پاکیزہ اور اشتہارات سے پاک ہم سفر۔'
                        : 'A serene, distraction-free sanctuary designed to nurture your daily Salah, Quran recitation, and heartfelt private reflections.'}
                </Text>

                {/* Serene Trust Badges */}
                <View style={styles.trustBadgesRow}>
                    <View style={[styles.trustBadge, { backgroundColor: isDark ? '#1C2B22' : '#EDF5F0', borderColor: isDark ? 'rgba(52,211,153,0.2)' : 'rgba(13,92,58,0.12)' }]}>
                        <Ionicons name="shield-checkmark-outline" size={13} color={colors.primary} />
                        <Text style={[styles.trustBadgeText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                            {isUrdu ? '۱۰۰٪ محفوظ' : '100% Private'}
                        </Text>
                    </View>

                    <View style={[styles.trustBadge, { backgroundColor: isDark ? '#1C2B22' : '#EDF5F0', borderColor: isDark ? 'rgba(52,211,153,0.2)' : 'rgba(13,92,58,0.12)' }]}>
                        <Ionicons name="cloud-offline-outline" size={13} color={colors.primary} />
                        <Text style={[styles.trustBadgeText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                            {isUrdu ? 'مکمل آف لائن' : 'Offline Ready'}
                        </Text>
                    </View>

                    <View style={[styles.trustBadge, { backgroundColor: isDark ? '#1C2B22' : '#EDF5F0', borderColor: isDark ? 'rgba(52,211,153,0.2)' : 'rgba(13,92,58,0.12)' }]}>
                        <Ionicons name="sparkles-outline" size={13} color={colors.primary} />
                        <Text style={[styles.trustBadgeText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                            {isUrdu ? 'بغیر اشتہارات' : 'Zero Ads'}
                        </Text>
                    </View>
                </View>
            </View>

            <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: colors.primary }]}
                onPress={() => goToSlide(1)}
                activeOpacity={0.88}
            >
                <Text style={[styles.primaryActionBtnText, { fontFamily: fonts.bold }]}>
                    {isUrdu ? 'سفر کا آغاز کریں' : 'Begin Your Journey'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
        </View>
    );

    // Slide 2: What Brings You Here (Goals)
    const renderSlide2 = () => (
        <View style={styles.slideContent}>
            <View style={{ flex: 1 }}>
                {/* Step Tag */}
                <View style={[styles.stepTagPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                    <Text style={[styles.stepTagText, { color: colors.primary, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'دوسرا مرحلہ: ترجیحات' : 'STEP 2 OF 5 • PERSONALIZATION'}
                    </Text>
                </View>

                <View style={styles.slideHeader}>
                    <Text
                        style={[
                            styles.slideTitle,
                            { color: colors.text, fontFamily: fonts.bold },
                            isUrdu && { textAlign: 'right', fontSize: 19 },
                        ]}
                    >
                        {isUrdu ? 'آپ کا بنیادی مقصد کیا ہے؟' : 'What brings you here?'}
                    </Text>
                    <Text
                        style={[
                            styles.slideSubtext,
                            { color: colors.secondaryText, fontFamily: fonts.regular },
                            isUrdu && { textAlign: 'right', fontSize: 12.5, lineHeight: 18 },
                        ]}
                    >
                        {isUrdu
                            ? 'جن امور پر آپ توجہ دینا چاہتے ہیں ان کا انتخاب فرمائیں۔ ہم ڈیش بورڈ کو آپ کے مطابق ترتیب دیں گے۔'
                            : 'Select the areas you want to prioritize. We will organize your daily sanctuary around them.'}
                    </Text>
                </View>

                {/* Select All Quick Button */}
                <View style={styles.filterTopBar}>
                    <TouchableOpacity onPress={toggleAllGoals} activeOpacity={0.7} style={styles.selectAllBtn}>
                        <Text style={[styles.selectAllText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                            {selectedGoals.length === ONBOARDING_GOALS.length
                                ? isUrdu
                                    ? 'انتخاب تبدیل کریں'
                                    : 'Reset Selection'
                                : isUrdu
                                ? 'سب منتخب کریں'
                                : 'Select All'}
                        </Text>
                    </TouchableOpacity>
                    <View style={[styles.countBadge, { backgroundColor: isDark ? '#1C2E24' : '#EDF5F0' }]}>
                        <Text style={[styles.selectionCountText, { color: colors.primary, fontFamily: fonts.bold }]}>
                            {selectedGoals.length} {isUrdu ? 'منتخب' : 'selected'}
                        </Text>
                    </View>
                </View>

                {/* 2-Column Selectable Cards */}
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.goalsGrid}>
                    {ONBOARDING_GOALS.map((goal) => {
                        const isSelected = selectedGoals.includes(goal.id);
                        return (
                            <TouchableOpacity
                                key={goal.id}
                                style={[
                                    styles.goalCard,
                                    {
                                        backgroundColor: isSelected
                                            ? isDark
                                                ? '#1E2F26'
                                                : '#EDF7F2'
                                            : isDark
                                            ? '#17241E'
                                            : '#FAF8F5',
                                        borderColor: isSelected
                                            ? colors.primary
                                            : isDark
                                            ? 'rgba(52,211,153,0.12)'
                                            : 'rgba(13,92,58,0.08)',
                                    },
                                ]}
                                onPress={() => toggleGoal(goal.id)}
                                activeOpacity={0.8}
                            >
                                <View style={styles.goalCardTopRow}>
                                    <View
                                        style={[
                                            styles.goalIconCircle,
                                            {
                                                backgroundColor: isSelected
                                                    ? colors.primary
                                                    : isDark
                                                    ? '#25352C'
                                                    : '#ECE8DF',
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name={goal.icon}
                                            size={16}
                                            color={isSelected ? '#FFFFFF' : colors.secondaryText}
                                        />
                                    </View>
                                    <View
                                        style={[
                                            styles.checkboxCircle,
                                            {
                                                borderColor: isSelected
                                                    ? colors.primary
                                                    : isDark
                                                    ? '#394B41'
                                                    : '#D0CAC0',
                                                backgroundColor: isSelected ? colors.primary : 'transparent',
                                            },
                                        ]}
                                    >
                                        {isSelected && (
                                            <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                                        )}
                                    </View>
                                </View>

                                <Text
                                    style={[
                                        styles.goalTitle,
                                        { color: colors.text, fontFamily: fonts.semiBold },
                                        isUrdu && { textAlign: 'right', fontSize: 12.5 },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {isUrdu ? goal.titleUr : goal.titleEn}
                                </Text>
                                <Text
                                    style={[
                                        styles.goalSub,
                                        { color: colors.secondaryText, fontFamily: fonts.regular },
                                        isUrdu && { textAlign: 'right', fontSize: 10.5 },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {isUrdu ? goal.subUr : goal.subEn}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </View>

            <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: colors.primary }]}
                onPress={() => goToSlide(2)}
                activeOpacity={0.88}
            >
                <Text style={[styles.primaryActionBtnText, { fontFamily: fonts.bold }]}>
                    {isUrdu ? 'جاری رکھیں' : 'Continue'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
        </View>
    );

    // Slide 3: Location & Prayer Calculation
    const renderSlide3 = () => (
        <View style={styles.slideContent}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }}>
                {/* Step Tag */}
                <View style={[styles.stepTagPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                    <Text style={[styles.stepTagText, { color: colors.primary, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'تیسرا مرحلہ: اوقاتِ نماز' : 'STEP 3 OF 5 • ACCURATE TIMINGS'}
                    </Text>
                </View>

                <View style={styles.slideHeader}>
                    <Text
                        style={[
                            styles.slideTitle,
                            { color: colors.text, fontFamily: fonts.bold },
                            isUrdu && { textAlign: 'right', fontSize: 19 },
                        ]}
                    >
                        {isUrdu ? 'اوقاتِ نماز کا درست حساب' : 'Accurate Prayer Timings'}
                    </Text>
                    <Text
                        style={[
                            styles.slideSubtext,
                            { color: colors.secondaryText, fontFamily: fonts.regular },
                            isUrdu && { textAlign: 'right', fontSize: 12.5, lineHeight: 18 },
                        ]}
                    >
                        {isUrdu
                            ? 'درست اوقات اور قبلہ رخ کے لیے اپنا شہر اور فقہی طریقہ منتخب فرمائیں۔'
                            : 'Set your city and juristic method for exact daily timings and Kaaba Qibla direction.'}
                    </Text>
                </View>

                {/* Auto-Detect GPS Button */}
                <TouchableOpacity
                    style={[
                        styles.gpsDetectBtn,
                        {
                            borderColor: autoLocation ? colors.primary : isDark ? 'rgba(52,211,153,0.12)' : '#E6EAE7',
                            backgroundColor: autoLocation ? (isDark ? '#1E2F26' : '#EDF7F2') : isDark ? '#17241E' : '#FAF8F5',
                        },
                    ]}
                    onPress={handleAutoDetectGPS}
                    activeOpacity={0.75}
                >
                    <View style={styles.gpsDetectLeft}>
                        <View style={[styles.gpsIconCircle, { backgroundColor: colors.primary }]}>
                            {isLocating ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <Ionicons name="location-outline" size={18} color="#FFFFFF" />
                            )}
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={[styles.gpsDetectTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                {isUrdu ? 'خودکار مقام کی تلاش (GPS)' : 'Auto-Detect Location (GPS)'}
                            </Text>
                            <Text style={[styles.gpsDetectSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {selectedCity} {autoLocation ? '(Active)' : ''}
                            </Text>
                        </View>
                    </View>
                    <Ionicons
                        name={autoLocation ? 'checkmark-circle' : 'radio-button-off-outline'}
                        size={20}
                        color={autoLocation ? colors.primary : colors.secondaryText}
                    />
                </TouchableOpacity>

                {/* Preset Cities Picker */}
                <Text style={[styles.inputSectionLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                    {isUrdu ? 'شہر کا انتخاب:' : 'Select City:'}
                </Text>
                <View style={styles.cityPillsWrap}>
                    {PRESET_CITIES.map((c) => {
                        const isCurrent = selectedCity === c;
                        return (
                            <TouchableOpacity
                                key={c}
                                style={[
                                    styles.cityPill,
                                    {
                                        backgroundColor: isCurrent
                                            ? colors.primary
                                            : isDark
                                            ? '#17241E'
                                            : '#FAF8F5',
                                        borderColor: isCurrent
                                            ? colors.primary
                                            : isDark
                                            ? 'rgba(52,211,153,0.12)'
                                            : '#E6EAE7',
                                    },
                                ]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    setSelectedCity(c);
                                    setAutoLocation(false);
                                    setShowCustomInput(false);
                                }}
                                activeOpacity={0.7}
                            >
                                <Text
                                    style={[
                                        styles.cityPillText,
                                        {
                                            color: isCurrent ? '#FFFFFF' : colors.text,
                                            fontFamily: isCurrent ? fonts.bold : fonts.regular,
                                        },
                                    ]}
                                >
                                    {c}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}

                    <TouchableOpacity
                        style={[
                            styles.cityPill,
                            {
                                backgroundColor: showCustomInput ? (isDark ? '#1E2F26' : '#EDF7F2') : isDark ? '#17241E' : '#FAF8F5',
                                borderColor: showCustomInput ? colors.primary : isDark ? 'rgba(52,211,153,0.12)' : '#E6EAE7',
                            },
                        ]}
                        onPress={() => setShowCustomInput(!showCustomInput)}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.cityPillText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                            + {isUrdu ? 'دوسرا شہر' : 'Other City'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Custom City Input Field */}
                {showCustomInput && (
                    <View style={styles.customCityRow}>
                        <TextInput
                            style={[
                                styles.customCityInput,
                                {
                                    backgroundColor: isDark ? '#121A15' : '#FFFFFF',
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
                            style={[styles.customCitySetBtn, { backgroundColor: colors.primary }]}
                            onPress={() => {
                                if (customCityInput.trim()) {
                                    soundHapticService.triggerFeedback();
                                    setSelectedCity(customCityInput.trim());
                                    setAutoLocation(false);
                                    setShowCustomInput(false);
                                }
                            }}
                        >
                            <Text style={[styles.customCitySetBtnText, { fontFamily: fonts.bold }]}>
                                {isUrdu ? 'طے کریں' : 'Set'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Juristic Madhab Toggle */}
                <Text style={[styles.inputSectionLabel, { color: colors.secondaryText, fontFamily: fonts.medium, marginTop: 14 }]}>
                    {isUrdu ? 'نمازِ عصر کا فقہی طریقہ:' : 'Asr Juristic Method:'}
                </Text>
                <View style={styles.madhabRow}>
                    <TouchableOpacity
                        style={[
                            styles.madhabCard,
                            {
                                borderColor: asrMethod === 'hanafi' ? colors.primary : isDark ? 'rgba(52,211,153,0.12)' : '#E6EAE7',
                                backgroundColor: asrMethod === 'hanafi' ? (isDark ? '#1E2F26' : '#EDF7F2') : isDark ? '#17241E' : '#FAF8F5',
                            },
                        ]}
                        onPress={() => {
                            soundHapticService.triggerFeedback();
                            setAsrMethod('hanafi');
                        }}
                        activeOpacity={0.75}
                    >
                        <Text style={[styles.madhabTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                            {isUrdu ? 'حنفی' : 'Hanafi'}
                        </Text>
                        <Text style={[styles.madhabSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? 'عصر کا دیر سے وقت (2x سایہ)' : 'Later Asr (2x shadow)'}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            styles.madhabCard,
                            {
                                borderColor: asrMethod === 'standard' ? colors.primary : isDark ? 'rgba(52,211,153,0.12)' : '#E6EAE7',
                                backgroundColor: asrMethod === 'standard' ? (isDark ? '#1E2F26' : '#EDF7F2') : isDark ? '#17241E' : '#FAF8F5',
                            },
                        ]}
                        onPress={() => {
                            soundHapticService.triggerFeedback();
                            setAsrMethod('standard');
                        }}
                        activeOpacity={0.75}
                    >
                        <Text style={[styles.madhabTitle, { color: colors.text, fontFamily: fonts.bold }]}>
                            {isUrdu ? 'جمہور (شافعی، مالکی، حنبلی)' : 'Standard / Shafi'}
                        </Text>
                        <Text style={[styles.madhabSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? 'شافعی، مالکی، حنبلی (1x)' : 'Shafi, Maliki, Hanbali (1x)'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Live Prayer Timings Preview Strip */}
                <View style={[styles.livePreviewStrip, { backgroundColor: isDark ? '#1A2A20' : '#EDF7F2', borderColor: isDark ? '#293C30' : '#D1E6DA' }]}>
                    <View style={styles.livePreviewHeader}>
                        <Ionicons name="time-outline" size={15} color={colors.primary} />
                        <Text style={[styles.livePreviewTitle, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                            {isUrdu ? `آج کے اوقات (${selectedCity})` : `Today's Timings (${selectedCity})`}
                        </Text>
                    </View>

                    <View style={styles.livePreviewTimesRow}>
                        <View style={[styles.previewTimeChip, { backgroundColor: isDark ? '#142018' : '#FFFFFF', borderColor: colors.border }]}>
                            <Ionicons name="partly-sunny-outline" size={15} color={colors.primary} style={{ marginRight: 6 }} />
                            <Text style={[styles.previewTimeLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>Fajr: </Text>
                            <Text style={[styles.previewTimeValue, { color: colors.text, fontFamily: fonts.bold }]}>
                                {liveTimes.fajr}
                            </Text>
                        </View>

                        <View style={[styles.previewTimeChip, { backgroundColor: isDark ? '#142018' : '#FFFFFF', borderColor: colors.border }]}>
                            <Ionicons name="moon-outline" size={15} color={colors.primary} style={{ marginRight: 6 }} />
                            <Text style={[styles.previewTimeLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>Maghrib: </Text>
                            <Text style={[styles.previewTimeValue, { color: colors.text, fontFamily: fonts.bold }]}>
                                {liveTimes.maghrib}
                            </Text>
                        </View>
                    </View>
                </View>
            </ScrollView>

            <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: colors.primary }]}
                onPress={() => goToSlide(3)}
                activeOpacity={0.88}
            >
                <Text style={[styles.primaryActionBtnText, { fontFamily: fonts.bold }]}>
                    {isUrdu ? 'جاری رکھیں' : 'Continue'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
        </View>
    );

    // Slide 4: Gentle Daily Reminders
    const renderSlide4 = () => (
        <View style={styles.slideContent}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }}>
                {/* Step Tag */}
                <View style={[styles.stepTagPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                    <Text style={[styles.stepTagText, { color: colors.primary, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'چوتھا مرحلہ: یاددہانیاں' : 'STEP 4 OF 5 • MINDFUL HABITS'}
                    </Text>
                </View>

                <View style={styles.slideHeader}>
                    <Text
                        style={[
                            styles.slideTitle,
                            { color: colors.text, fontFamily: fonts.bold },
                            isUrdu && { textAlign: 'right', fontSize: 19 },
                        ]}
                    >
                        {isUrdu ? 'پرسکون روزانہ یاددہانیاں' : 'Stay Consistent Gently'}
                    </Text>
                    <Text
                        style={[
                            styles.slideSubtext,
                            { color: colors.secondaryText, fontFamily: fonts.regular },
                            isUrdu && { textAlign: 'right', fontSize: 12.5, lineHeight: 18 },
                        ]}
                    >
                        {isUrdu
                            ? 'صبح و شام کے اذکار اور رات کے جائزے کے لیے پرسکون یاددہانیاں ترتیب دیں۔'
                            : 'Enable quiet reminders for your daily Azkar and nightly prayer reflection.'}
                    </Text>
                </View>

                {/* Reminder Toggle 1: Morning Azkar */}
                <View style={[styles.reminderToggleCard, { backgroundColor: isDark ? '#17241E' : '#FAF8F5', borderColor: colors.border }]}>
                    <View style={[styles.reminderIconCircle, { backgroundColor: colors.primary }]}>
                        <Ionicons name="sunny-outline" size={18} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1, paddingHorizontal: 10 }}>
                        <Text style={[styles.reminderCardTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                            {isUrdu ? 'صبح کے اذکار کی یاددہانی' : 'Morning Azkar Reminder'}
                        </Text>
                        <Text style={[styles.reminderCardSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? 'روزانہ صبح 05:30 AM (فجر کے بعد)' : 'Daily at 05:30 AM after Fajr'}
                        </Text>
                    </View>
                    <Switch
                        value={morningAzkarReminder}
                        onValueChange={(val) => {
                            soundHapticService.triggerFeedback();
                            setMorningAzkarReminder(val);
                        }}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor="#FFFFFF"
                    />
                </View>

                {/* Reminder Toggle 2: Evening Azkar */}
                <View style={[styles.reminderToggleCard, { backgroundColor: isDark ? '#17241E' : '#FAF8F5', borderColor: colors.border }]}>
                    <View style={[styles.reminderIconCircle, { backgroundColor: colors.primary }]}>
                        <Ionicons name="moon-outline" size={18} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1, paddingHorizontal: 10 }}>
                        <Text style={[styles.reminderCardTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                            {isUrdu ? 'شام کے اذکار کی یاددہانی' : 'Evening Azkar Reminder'}
                        </Text>
                        <Text style={[styles.reminderCardSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? 'روزانہ شام 05:30 PM (مغرب سے قبل)' : 'Daily at 05:30 PM before Maghrib'}
                        </Text>
                    </View>
                    <Switch
                        value={eveningAzkarReminder}
                        onValueChange={(val) => {
                            soundHapticService.triggerFeedback();
                            setEveningAzkarReminder(val);
                        }}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor="#FFFFFF"
                    />
                </View>

                {/* Reminder Toggle 3: Nightly Prayer Check-in */}
                <View style={[styles.reminderToggleCard, { backgroundColor: isDark ? '#17241E' : '#FAF8F5', borderColor: colors.border }]}>
                    <View style={[styles.reminderIconCircle, { backgroundColor: colors.primary }]}>
                        <Ionicons name="time-outline" size={18} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1, paddingHorizontal: 10 }}>
                        <Text style={[styles.reminderCardTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                            {isUrdu ? 'رات کا نماز جائزہ و محاسبہ' : 'Nightly Prayer Check-in'}
                        </Text>
                        <Text style={[styles.reminderCardSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? 'دن کی تمام نمازوں کا جائزہ اور قضا کا اندراج' : 'Review daily prayers and record missed slots'}
                        </Text>
                    </View>
                    <Switch
                        value={dailyCheckInEnabled}
                        onValueChange={(val) => {
                            soundHapticService.triggerFeedback();
                            setDailyCheckInEnabled(val);
                        }}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor="#FFFFFF"
                    />
                </View>

                {/* Interactive Time Selector if Nightly Check-in enabled */}
                {dailyCheckInEnabled && (
                    <View style={[styles.timeSelectorBox, { backgroundColor: isDark ? '#1E2F26' : '#EDF7F2', borderColor: colors.border }]}>
                        <Text style={[styles.timeSelectorHeader, { color: colors.text, fontFamily: fonts.semiBold }]}>
                            {isUrdu ? 'یاددہانی کا پسندیدہ وقت:' : 'Preferred Reminder Time:'}
                        </Text>

                        <View style={styles.stepperContainer}>
                            <TouchableOpacity
                                style={[styles.stepperButton, { borderColor: colors.border, backgroundColor: isDark ? '#16231D' : '#FFFFFF' }]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    setReviewTimeMinutes((m) => Math.max(0, m - 15));
                                }}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="remove" size={18} color={colors.text} />
                                <Text style={[styles.stepperBtnLabel, { color: colors.text, fontFamily: fonts.medium }]}>-15m</Text>
                            </TouchableOpacity>

                            <View style={styles.timeValueDisplay}>
                                <Text style={[styles.timeValueText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {formatTimeFromMinutes(reviewTimeMinutes)}
                                </Text>
                            </View>

                            <TouchableOpacity
                                style={[styles.stepperButton, { borderColor: colors.border, backgroundColor: isDark ? '#16231D' : '#FFFFFF' }]}
                                onPress={() => {
                                    soundHapticService.triggerFeedback();
                                    setReviewTimeMinutes((m) => Math.min(24 * 60 - 1, m + 15));
                                }}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="add" size={18} color={colors.text} />
                                <Text style={[styles.stepperBtnLabel, { color: colors.text, fontFamily: fonts.medium }]}>+15m</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Quick Presets */}
                        <View style={styles.timePresetsRow}>
                            {[
                                { label: '09:00 PM', mins: 21 * 60 },
                                { label: '09:30 PM', mins: 21 * 60 + 30 },
                                { label: '10:00 PM', mins: 22 * 60 },
                                { label: '10:30 PM', mins: 22 * 60 + 30 },
                            ].map((preset) => {
                                const isSelected = formatTimeFromMinutes(reviewTimeMinutes) === preset.label;
                                return (
                                    <TouchableOpacity
                                        key={preset.label}
                                        style={[
                                            styles.timePresetChip,
                                            {
                                                backgroundColor: isSelected ? colors.primary : isDark ? '#16231D' : '#FFFFFF',
                                                borderColor: isSelected ? colors.primary : colors.border,
                                            },
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setReviewTimeMinutes(preset.mins);
                                        }}
                                        activeOpacity={0.7}
                                    >
                                        <Text
                                            style={[
                                                styles.timePresetChipText,
                                                {
                                                    color: isSelected ? '#FFFFFF' : colors.text,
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
                )}
            </ScrollView>

            <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: colors.primary }]}
                onPress={() => goToSlide(4)}
                activeOpacity={0.88}
            >
                <Text style={[styles.primaryActionBtnText, { fontFamily: fonts.bold }]}>
                    {isUrdu ? 'جاری رکھیں' : 'Continue'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
        </View>
    );

    // Slide 5: Ready to Begin (Personalized Summary)
    const renderSlide5 = () => {
        const goalNames = selectedGoals
            .map((id) => {
                const found = ONBOARDING_GOALS.find((g) => g.id === id);
                return found ? (isUrdu ? found.titleUr : found.titleEn) : '';
            })
            .filter(Boolean);

        return (
            <View style={styles.slideContent}>
                <View style={{ flex: 1 }}>
                    <View style={styles.slideHeaderCenter}>
                        {/* Step Tag */}
                        <View style={[styles.stepTagPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                            <Text style={[styles.stepTagText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                {isUrdu ? 'پانچواں مرحلہ: آغاز' : 'STEP 5 OF 5 • YOUR SANCTUARY'}
                            </Text>
                        </View>

                        <View
                            style={[
                                styles.readyIconCircle,
                                {
                                    backgroundColor: isDark ? '#1C2B22' : '#EDF5F0',
                                    borderColor: colors.primary,
                                },
                            ]}
                        >
                            <Ionicons name="checkmark-circle-outline" size={44} color={colors.primary} />
                        </View>

                        <Text
                            style={[
                                styles.welcomeTitle,
                                { color: colors.text, fontFamily: fonts.bold },
                                isUrdu && { fontSize: 23, textAlign: 'center' },
                            ]}
                        >
                            {isUrdu ? 'آپ کا روحانی سفر تیار ہے' : 'Your Sanctuary is Ready'}
                        </Text>

                        <Text
                            style={[
                                styles.welcomeSubtitle,
                                { color: colors.secondaryText, fontFamily: fonts.regular },
                                isUrdu && { fontSize: 13, textAlign: 'center', lineHeight: 20 },
                            ]}
                        >
                            {isUrdu
                                ? 'آپ کی تمام ترجیحات محفوظ کر لی گئی ہیں۔ اللہ پاک آپ کے اس سفر میں برکت اور استقامت عطا فرمائے۔'
                                : 'Everything is prepared for your journey. May this bring peace, mindfulness, and consistency to your daily routine.'}
                        </Text>
                    </View>

                    {/* Clean Personalized Summary Card */}
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.summaryCardScroll}>
                        <View style={[styles.summaryCard, { backgroundColor: isDark ? '#17241E' : '#FAF8F5', borderColor: colors.border }]}>
                            {/* Summary Item 1: Priorities */}
                            <View style={styles.summaryItemRow}>
                                <View style={[styles.summaryIconBox, { backgroundColor: colors.primary }]}>
                                    <Ionicons name="checkmark-done" size={16} color="#FFFFFF" />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={[styles.summaryItemLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'منتخب اہداف' : 'Focus Priorities'}
                                    </Text>
                                    <Text style={[styles.summaryItemValue, { color: colors.text, fontFamily: fonts.semiBold }]} numberOfLines={2}>
                                        {goalNames.join(', ')}
                                    </Text>
                                </View>
                            </View>

                            <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />

                            {/* Summary Item 2: Location & Calculation */}
                            <View style={styles.summaryItemRow}>
                                <View style={[styles.summaryIconBox, { backgroundColor: colors.primary }]}>
                                    <Ionicons name="location-outline" size={16} color="#FFFFFF" />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={[styles.summaryItemLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'شہر اور طریقہ' : 'Location & Juristic Method'}
                                    </Text>
                                    <Text style={[styles.summaryItemValue, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                        {selectedCity} ({asrMethod === 'hanafi' ? 'Hanafi' : 'Standard / Shafi'})
                                    </Text>
                                </View>
                            </View>

                            <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />

                            {/* Summary Item 3: Reminders */}
                            <View style={styles.summaryItemRow}>
                                <View style={[styles.summaryIconBox, { backgroundColor: colors.primary }]}>
                                    <Ionicons name="notifications-outline" size={16} color="#FFFFFF" />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={[styles.summaryItemLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'یاددہانی ترتیبات' : 'Gentle Reminders'}
                                    </Text>
                                    <Text style={[styles.summaryItemValue, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                        {dailyCheckInEnabled
                                            ? `Nightly at ${formatTimeFromMinutes(reviewTimeMinutes)}`
                                            : 'Silent mode active'}
                                    </Text>
                                </View>
                            </View>
                        </View>

                        {/* Spiritual Calm Ayah Note */}
                        <View style={[styles.ayahNoteBox, { backgroundColor: isDark ? '#142018' : '#EDF7F2', borderColor: isDark ? '#263B2F' : '#D1E6DA' }]}>
                            <Text style={[styles.ayahNoteText, { color: colors.primary, fontFamily: fonts.regular }]}>
                                {isUrdu
                                    ? '"خبردار! اللہ کے ذکر سے ہی دلوں کو سکون اور اطمینان ملتا ہے۔" (سورۃ الرعد: ۲۸)'
                                    : '"Verily, in the remembrance of Allah do hearts find rest." (13:28)'}
                            </Text>
                        </View>
                    </ScrollView>
                </View>

                <TouchableOpacity
                    style={[styles.primaryActionBtn, { backgroundColor: colors.primary }]}
                    onPress={handleSaveAndProceed}
                    activeOpacity={0.88}
                >
                    <Text style={[styles.primaryActionBtnText, { fontFamily: fonts.bold }]}>
                        {isUrdu ? 'مائی دین ڈائری شروع کریں' : 'Enter My Deen Diary'}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
                </TouchableOpacity>
            </View>
        );
    };

    // Render Slide Card Container
    const renderSlideItem = ({ item, index }: { item: number; index: number }) => {
        const inputRange = [
            (index - 1) * SNAP_INTERVAL,
            index * SNAP_INTERVAL,
            (index + 1) * SNAP_INTERVAL,
        ];

        const scale = scrollX.interpolate({
            inputRange,
            outputRange: [0.93, 1.0, 0.93],
            extrapolate: 'clamp',
        });

        const opacity = scrollX.interpolate({
            inputRange,
            outputRange: [0.65, 1.0, 0.65],
            extrapolate: 'clamp',
        });

        return (
            <Animated.View
                style={[
                    styles.slideOuter,
                    {
                        width: CARD_WIDTH,
                        transform: [{ scale }],
                        opacity,
                    },
                ]}
            >
                <View
                    style={[
                        styles.slideCard,
                        {
                            backgroundColor: isDark ? '#15221B' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(52,211,153,0.16)' : 'rgba(13, 92, 58, 0.1)',
                        },
                    ]}
                >
                    {index === 0 && renderSlide1()}
                    {index === 1 && renderSlide2()}
                    {index === 2 && renderSlide3()}
                    {index === 3 && renderSlide4()}
                    {index === 4 && renderSlide5()}
                </View>
            </Animated.View>
        );
    };

    return (
        <View style={styles.rootContainer}>
            <StatusBar style={isDark ? 'light' : 'dark'} />

            {/* Serene Multi-Stop Linear Gradient Background */}
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                    <LinearGradient id="sereneBgGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor={isDark ? '#0A1410' : '#FAF8F5'} />
                        <Stop offset="45%" stopColor={isDark ? '#101E17' : '#F2F7F4'} />
                        <Stop offset="100%" stopColor={isDark ? '#15241D' : '#E6EFEA'} />
                    </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#sereneBgGrad)" />
            </Svg>

            {/* Subtle Islamic Geometric Star Watermark */}
            <IslamicStarWatermark
                size={460}
                strokeColor={isDark ? '#34D399' : '#0D5C3A'}
                opacity={isDark ? 0.055 : 0.045}
            />

            <SafeAreaView style={styles.safeContainer} edges={['top', 'left', 'right', 'bottom']}>
                {/* Header Row: Back / Brand, 5 Step Progress Pills, and Skip Button */}
                <View style={styles.topHeaderBar}>
                    <View style={styles.headerLeftCol}>
                        {activeIndex > 0 ? (
                            <TouchableOpacity
                                style={[styles.backNavBtn, { backgroundColor: isDark ? '#1E2C24' : '#F2EFEB' }]}
                                onPress={() => goToSlide(activeIndex - 1)}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="arrow-back" size={18} color={colors.text} />
                            </TouchableOpacity>
                        ) : (
                            <View style={styles.brandBadge}>
                                <Ionicons name="compass-outline" size={16} color={colors.primary} style={{ marginRight: 5 }} />
                                <Text style={[styles.brandBadgeText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    My Deen Diary
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* 5 Step Indicator Pills */}
                    <View style={styles.progressPillsRow}>
                        {[0, 1, 2, 3, 4].map((step) => {
                            const isCurrent = step === activeIndex;
                            return (
                                <TouchableOpacity
                                    key={`step-pill-${step}`}
                                    onPress={() => goToSlide(step)}
                                    activeOpacity={0.7}
                                    style={[
                                        styles.stepPill,
                                        {
                                            backgroundColor: isCurrent
                                                ? colors.primary
                                                : isDark
                                                ? '#25352C'
                                                : '#D2DFD8',
                                            width: isCurrent ? 24 : 7,
                                        },
                                    ]}
                                />
                            );
                        })}
                    </View>

                    {/* Skip Button (Steps 1 to 4) */}
                    <View style={styles.headerRightCol}>
                        {activeIndex < 4 ? (
                            <TouchableOpacity style={styles.skipButton} onPress={handleSkip} activeOpacity={0.7}>
                                <Text style={[styles.skipButtonText, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                    {isUrdu ? 'چھوڑیں' : 'Skip'}
                                </Text>
                            </TouchableOpacity>
                        ) : (
                            <View style={{ width: 44 }} />
                        )}
                    </View>
                </View>

                {/* Side-Peek Carousel */}
                <View style={styles.carouselContainer}>
                    <Animated.FlatList
                        ref={flatListRef}
                        data={[0, 1, 2, 3, 4]}
                        keyExtractor={(item) => `slide-${item}`}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        snapToInterval={SNAP_INTERVAL}
                        snapToAlignment="start"
                        decelerationRate="fast"
                        contentContainerStyle={{
                            paddingHorizontal: SIDE_PADDING,
                            paddingTop: 8,
                            paddingBottom: 16,
                        }}
                        ItemSeparatorComponent={() => <View style={{ width: SPACING }} />}
                        onScroll={Animated.event(
                            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                            { useNativeDriver: true }
                        )}
                        scrollEventThrottle={16}
                        onMomentumScrollEnd={handleMomentumScrollEnd}
                        renderItem={renderSlideItem}
                    />
                </View>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    rootContainer: {
        flex: 1,
    },
    safeContainer: {
        flex: 1,
    },
    topHeaderBar: {
        height: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
    },
    headerLeftCol: {
        minWidth: 80,
        flexDirection: 'row',
        alignItems: 'center',
    },
    backNavBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    brandBadge: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    brandBadgeText: {
        fontSize: 14,
        letterSpacing: 0.2,
    },
    progressPillsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    stepPill: {
        height: 7,
        borderRadius: 3.5,
    },
    headerRightCol: {
        minWidth: 80,
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    skipButton: {
        paddingVertical: 6,
        paddingHorizontal: 10,
    },
    skipButtonText: {
        fontSize: 13,
    },
    carouselContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    slideOuter: {
        flex: 1,
        maxHeight: Math.min(SCREEN_HEIGHT * 0.84, 690),
        marginVertical: 'auto',
    },
    slideCard: {
        flex: 1,
        borderRadius: 24,
        padding: 22,
        borderWidth: 1.2,
        shadowColor: '#071F14',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 20,
        elevation: 6,
    },
    slideContent: {
        flex: 1,
        justifyContent: 'space-between',
    },
    stepTagPill: {
        alignSelf: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
        marginBottom: 10,
    },
    stepTagText: {
        fontSize: 10.5,
        letterSpacing: 0.6,
    },
    slideHeaderCenter: {
        alignItems: 'center',
        paddingTop: 4,
    },
    emblemWrapper: {
        marginBottom: 14,
    },
    welcomeTitle: {
        fontSize: 21,
        textAlign: 'center',
        marginBottom: 8,
        letterSpacing: 0.2,
    },
    welcomeSubtitle: {
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 19,
        paddingHorizontal: 6,
        marginBottom: 18,
    },
    trustBadgesRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        flexWrap: 'wrap',
    },
    trustBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        gap: 5,
    },
    trustBadgeText: {
        fontSize: 11.5,
    },
    primaryActionBtn: {
        height: 50,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 12,
        shadowColor: '#0D5C3A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.22,
        shadowRadius: 8,
        elevation: 4,
    },
    primaryActionBtnText: {
        color: '#FFFFFF',
        fontSize: 15,
        letterSpacing: 0.2,
    },
    slideHeader: {
        marginBottom: 10,
    },
    slideTitle: {
        fontSize: 18,
        marginBottom: 4,
        letterSpacing: 0.2,
    },
    slideSubtext: {
        fontSize: 12.5,
        lineHeight: 18,
    },
    filterTopBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    selectAllBtn: {
        paddingVertical: 2,
    },
    selectAllText: {
        fontSize: 12.5,
    },
    countBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    selectionCountText: {
        fontSize: 11,
    },
    goalsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        paddingBottom: 6,
    },
    goalCard: {
        width: '48.5%',
        borderRadius: 15,
        padding: 12,
        borderWidth: 1,
        marginBottom: 10,
    },
    goalCardTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    goalIconCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkboxCircle: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    goalTitle: {
        fontSize: 12.5,
        marginBottom: 2,
    },
    goalSub: {
        fontSize: 10.5,
        lineHeight: 14,
    },
    gpsDetectBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 14,
        borderWidth: 1,
        padding: 12,
        marginBottom: 14,
    },
    gpsDetectLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    gpsIconCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    gpsDetectTitle: {
        fontSize: 13.5,
    },
    gpsDetectSub: {
        fontSize: 11.5,
        marginTop: 1,
    },
    inputSectionLabel: {
        fontSize: 12,
        marginBottom: 8,
    },
    cityPillsWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: 10,
    },
    cityPill: {
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1,
    },
    cityPillText: {
        fontSize: 12,
    },
    customCityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    customCityInput: {
        flex: 1,
        height: 40,
        borderRadius: 10,
        borderWidth: 1,
        paddingHorizontal: 12,
        fontSize: 13,
    },
    customCitySetBtn: {
        height: 40,
        paddingHorizontal: 16,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    customCitySetBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
    },
    madhabRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 14,
    },
    madhabCard: {
        flex: 1,
        borderRadius: 12,
        borderWidth: 1,
        padding: 10,
    },
    madhabTitle: {
        fontSize: 13,
        marginBottom: 2,
    },
    madhabSub: {
        fontSize: 10.5,
        lineHeight: 14,
    },
    livePreviewStrip: {
        borderRadius: 12,
        borderWidth: 1,
        padding: 12,
        marginTop: 2,
    },
    livePreviewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 8,
    },
    livePreviewTitle: {
        fontSize: 12,
    },
    livePreviewTimesRow: {
        flexDirection: 'row',
        gap: 8,
    },
    previewTimeChip: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 8,
        borderWidth: 1,
    },
    previewTimeLabel: {
        fontSize: 11.5,
    },
    previewTimeValue: {
        fontSize: 12,
    },
    reminderToggleCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 14,
        borderWidth: 1,
        padding: 12,
        marginBottom: 10,
    },
    reminderIconCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    reminderCardTitle: {
        fontSize: 13,
        marginBottom: 2,
    },
    reminderCardSub: {
        fontSize: 11,
    },
    timeSelectorBox: {
        borderRadius: 14,
        borderWidth: 1,
        padding: 12,
        marginTop: 4,
    },
    timeSelectorHeader: {
        fontSize: 12,
        marginBottom: 8,
    },
    stepperContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    stepperButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
        gap: 4,
    },
    stepperBtnLabel: {
        fontSize: 12,
    },
    timeValueDisplay: {
        paddingHorizontal: 14,
        paddingVertical: 6,
    },
    timeValueText: {
        fontSize: 18,
        letterSpacing: 0.5,
    },
    timePresetsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 6,
    },
    timePresetChip: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
    },
    timePresetChipText: {
        fontSize: 11,
    },
    readyIconCircle: {
        width: 74,
        height: 74,
        borderRadius: 37,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    summaryCardScroll: {
        paddingBottom: 6,
    },
    summaryCard: {
        borderRadius: 14,
        borderWidth: 1,
        padding: 14,
        marginBottom: 10,
    },
    summaryItemRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    summaryIconBox: {
        width: 30,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
    },
    summaryItemLabel: {
        fontSize: 11,
        marginBottom: 1,
    },
    summaryItemValue: {
        fontSize: 12.5,
    },
    summaryDivider: {
        height: StyleSheet.hairlineWidth,
        marginVertical: 10,
    },
    ayahNoteBox: {
        borderRadius: 12,
        borderWidth: 1,
        padding: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    ayahNoteText: {
        fontSize: 12,
        textAlign: 'center',
        lineHeight: 18,
        fontStyle: 'italic',
    },
});
