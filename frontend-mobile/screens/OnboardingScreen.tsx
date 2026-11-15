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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Coordinates, CalculationMethod, Madhab, PrayerTimes } from 'adhan';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, G, Polygon, Line, Path } from 'react-native-svg';

import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import { scheduleDailyCheckInReminder } from '../services/notificationService';
import { PRESET_CITY_COORDINATES } from '../services/prayerTimeService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CARD_WIDTH = Math.round(SCREEN_WIDTH * 0.84);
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
    'Quetta',
    'Multan',
    'Faisalabad',
    'London',
    'Makkah',
    'Madinah',
    'Dubai',
];

/**
 * Islamic 8-Point Geometric Star Watermark Component
 */
function IslamicStarWatermark({
    size = 420,
    strokeColor = '#0D5C3A',
    opacity = 0.045,
}: {
    size?: number;
    strokeColor?: string;
    opacity?: number;
}) {
    const cx = size / 2;
    const cy = size / 2;
    const rOuter = size * 0.45;
    const rMid = size * 0.32;
    const rInner = size * 0.19;
    const rCore = size * 0.07;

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
            <G opacity={opacity} stroke={strokeColor} strokeWidth={1.5} fill="none">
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
 * Minimalist Crescent & Open Book SVG Outline Emblem
 */
function CrescentBookEmblem({
    size = 96,
    primaryColor = '#0D5C3A',
    accentColor = '#10B981',
}: {
    size?: number;
    primaryColor?: string;
    accentColor?: string;
}) {
    return (
        <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
            {/* Soft decorative backdrop */}
            <Circle cx="50" cy="50" r="46" stroke={accentColor} strokeWidth="1" strokeDasharray="3, 3" opacity={0.35} />
            <Circle cx="50" cy="50" r="42" fill={accentColor} fillOpacity={0.08} />

            {/* Crescent Moon Wrapping the Left */}
            <Path
                d="M48 18 C28 18 16 34 16 52 C16 70 30 84 48 84 C38 78 30 66 30 52 C30 36 38 24 48 18 Z"
                stroke={primaryColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill={primaryColor}
                fillOpacity={0.12}
            />

            {/* Open Holy Quran Book */}
            <Path
                d="M50 68 C44 65 38 65 34 67 L34 46 C38 44 44 44 50 47 Z"
                stroke={primaryColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="#FFFFFF"
                fillOpacity={0.85}
            />
            <Path
                d="M50 68 C56 65 62 65 66 67 L66 46 C62 44 56 44 50 47 Z"
                stroke={primaryColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="#FFFFFF"
                fillOpacity={0.85}
            />
            <Line x1="50" y1="47" x2="50" y2="72" stroke={primaryColor} strokeWidth="2.2" strokeLinecap="round" />

            {/* Bookmark Ribbon */}
            <Path
                d="M50 70 L50 78 L53 75 L56 78 L56 70"
                stroke={accentColor}
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill={accentColor}
                fillOpacity={0.35}
            />

            {/* Radiant Mini Star */}
            <Path
                d="M50 28 L52 33 L57 35 L52 37 L50 42 L48 37 L43 35 L48 33 Z"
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
                <View style={styles.emblemWrapper}>
                    <CrescentBookEmblem
                        size={96}
                        primaryColor={colors.primary}
                        accentColor="#10B981"
                    />
                </View>

                <Text
                    style={[
                        styles.welcomeTitle,
                        { color: colors.text, fontFamily: fonts.bold },
                        isUrdu && { fontSize: 24, textAlign: 'center' },
                    ]}
                >
                    {isUrdu ? 'مائی دین ڈائری میں خوش آمدید' : 'Welcome to My Deen Diary'}
                </Text>

                <Text
                    style={[
                        styles.welcomeSubtitle,
                        { color: colors.secondaryText, fontFamily: fonts.regular },
                        isUrdu && { fontSize: 14, textAlign: 'center' },
                    ]}
                >
                    {isUrdu
                        ? 'روزمرہ نمازوں، تلاوتِ قرآن اور قلبی مناجات کے لیے ایک پرسکون اور اشتہارات سے پاک ہم سفر۔'
                        : 'A calm, distraction-free companion to nurture your daily Salah, Quran recitation, and private reflections.'}
                </Text>

                {/* Serene Trust Badges */}
                <View style={styles.trustBadgesRow}>
                    <View style={[styles.trustBadge, { backgroundColor: isDark ? '#1C2B22' : '#EDF5F0', borderColor: colors.border }]}>
                        <Ionicons name="shield-checkmark-outline" size={14} color={colors.primary} />
                        <Text style={[styles.trustBadgeText, { color: colors.primary, fontFamily: fonts.medium }]}>
                            {isUrdu ? '۱۰۰٪ محفوظ' : '100% Private'}
                        </Text>
                    </View>

                    <View style={[styles.trustBadge, { backgroundColor: isDark ? '#1C2B22' : '#EDF5F0', borderColor: colors.border }]}>
                        <Ionicons name="cloud-offline-outline" size={14} color={colors.primary} />
                        <Text style={[styles.trustBadgeText, { color: colors.primary, fontFamily: fonts.medium }]}>
                            {isUrdu ? 'مکمل آف لائن' : 'Offline Ready'}
                        </Text>
                    </View>

                    <View style={[styles.trustBadge, { backgroundColor: isDark ? '#1C2B22' : '#EDF5F0', borderColor: colors.border }]}>
                        <Ionicons name="sparkles-outline" size={14} color={colors.primary} />
                        <Text style={[styles.trustBadgeText, { color: colors.primary, fontFamily: fonts.medium }]}>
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
                    {isUrdu ? 'سیٹ اپ شروع کریں' : 'Begin Setup'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
        </View>
    );

    // Slide 2: What Brings You Here (Goals)
    const renderSlide2 = () => (
        <View style={styles.slideContent}>
            <View style={{ flex: 1 }}>
                <View style={styles.slideHeader}>
                    <Text
                        style={[
                            styles.slideTitle,
                            { color: colors.text, fontFamily: fonts.bold },
                            isUrdu && { textAlign: 'right', fontSize: 20 },
                        ]}
                    >
                        {isUrdu ? 'آپ کا بنیادی مقصد کیا ہے؟' : 'What brings you here?'}
                    </Text>
                    <Text
                        style={[
                            styles.slideSubtext,
                            { color: colors.secondaryText, fontFamily: fonts.regular },
                            isUrdu && { textAlign: 'right', fontSize: 13 },
                        ]}
                    >
                        {isUrdu
                            ? 'جن امور پر آپ توجہ دینا چاہتے ہیں ان کا انتخاب فرمائیں۔ ہم ایپ کو آپ کے مطابق ترتیب دیں گے۔'
                            : 'Select the areas you want to focus on. We will tailor your experience around them.'}
                    </Text>
                </View>

                {/* Select All Quick Button */}
                <View style={styles.filterTopBar}>
                    <TouchableOpacity onPress={toggleAllGoals} activeOpacity={0.7}>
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
                    <Text style={[styles.selectionCountText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                        {selectedGoals.length} {isUrdu ? 'منتخب' : 'selected'}
                    </Text>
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
                                                ? '#1E2D25'
                                                : '#EDF5F0'
                                            : isDark
                                            ? '#19241E'
                                            : '#FAF8F5',
                                        borderColor: isSelected
                                            ? colors.primary
                                            : isDark
                                            ? '#283830'
                                            : '#E6EAE7',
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
                                            size={17}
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
                                            <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                                        )}
                                    </View>
                                </View>

                                <Text
                                    style={[
                                        styles.goalTitle,
                                        { color: colors.text, fontFamily: fonts.semiBold },
                                        isUrdu && { textAlign: 'right', fontSize: 13 },
                                    ]}
                                    numberOfLines={2}
                                >
                                    {isUrdu ? goal.titleUr : goal.titleEn}
                                </Text>
                                <Text
                                    style={[
                                        styles.goalSub,
                                        { color: colors.secondaryText, fontFamily: fonts.regular },
                                        isUrdu && { textAlign: 'right', fontSize: 11 },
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
                <View style={styles.slideHeader}>
                    <Text
                        style={[
                            styles.slideTitle,
                            { color: colors.text, fontFamily: fonts.bold },
                            isUrdu && { textAlign: 'right', fontSize: 20 },
                        ]}
                    >
                        {isUrdu ? 'اوقاتِ نماز کا درست حساب' : 'Accurate Prayer Timings'}
                    </Text>
                    <Text
                        style={[
                            styles.slideSubtext,
                            { color: colors.secondaryText, fontFamily: fonts.regular },
                            isUrdu && { textAlign: 'right', fontSize: 13 },
                        ]}
                    >
                        {isUrdu
                            ? 'درست اوقات اور قبلہ رخ کے لیے اپنا شہر اور فقہی طریقہ منتخب فرمائیں۔'
                            : 'Set your city and juristic method for exact daily timings and Qibla direction.'}
                    </Text>
                </View>

                {/* Auto-Detect GPS Button */}
                <TouchableOpacity
                    style={[
                        styles.gpsDetectBtn,
                        {
                            borderColor: autoLocation ? colors.primary : isDark ? '#283830' : '#E6EAE7',
                            backgroundColor: autoLocation ? (isDark ? '#1E2D25' : '#EDF5F0') : isDark ? '#19241E' : '#FAF8F5',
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
                                            ? '#19241E'
                                            : '#FAF8F5',
                                        borderColor: isCurrent
                                            ? colors.primary
                                            : isDark
                                            ? '#283830'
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
                                backgroundColor: showCustomInput ? (isDark ? '#1E2D25' : '#EDF5F0') : isDark ? '#19241E' : '#FAF8F5',
                                borderColor: showCustomInput ? colors.primary : isDark ? '#283830' : '#E6EAE7',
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
                                borderColor: asrMethod === 'hanafi' ? colors.primary : isDark ? '#283830' : '#E6EAE7',
                                backgroundColor: asrMethod === 'hanafi' ? (isDark ? '#1E2D25' : '#EDF5F0') : isDark ? '#19241E' : '#FAF8F5',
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
                                borderColor: asrMethod === 'standard' ? colors.primary : isDark ? '#283830' : '#E6EAE7',
                                backgroundColor: asrMethod === 'standard' ? (isDark ? '#1E2D25' : '#EDF5F0') : isDark ? '#19241E' : '#FAF8F5',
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
                <View style={styles.slideHeader}>
                    <Text
                        style={[
                            styles.slideTitle,
                            { color: colors.text, fontFamily: fonts.bold },
                            isUrdu && { textAlign: 'right', fontSize: 20 },
                        ]}
                    >
                        {isUrdu ? 'پرسکون روزانہ یاددہانیاں' : 'Stay Consistent Gently'}
                    </Text>
                    <Text
                        style={[
                            styles.slideSubtext,
                            { color: colors.secondaryText, fontFamily: fonts.regular },
                            isUrdu && { textAlign: 'right', fontSize: 13 },
                        ]}
                    >
                        {isUrdu
                            ? 'صبح و شام کے اذکار اور رات کے جائزے کے لیے یاددہانیاں ترتیب دیں۔'
                            : 'Enable quiet reminders for your daily Azkar and nightly prayer reflection.'}
                    </Text>
                </View>

                {/* Reminder Toggle 1: Morning Azkar */}
                <View style={[styles.reminderToggleCard, { backgroundColor: isDark ? '#19241E' : '#FAF8F5', borderColor: colors.border }]}>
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
                <View style={[styles.reminderToggleCard, { backgroundColor: isDark ? '#19241E' : '#FAF8F5', borderColor: colors.border }]}>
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
                <View style={[styles.reminderToggleCard, { backgroundColor: isDark ? '#19241E' : '#FAF8F5', borderColor: colors.border }]}>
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
                    <View style={[styles.timeSelectorBox, { backgroundColor: isDark ? '#1E2D25' : '#EDF5F0', borderColor: colors.border }]}>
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
                                isUrdu && { fontSize: 24, textAlign: 'center' },
                            ]}
                        >
                            {isUrdu ? 'آپ کا روحانی سفر تیار ہے' : 'Your Sanctuary is Ready'}
                        </Text>

                        <Text
                            style={[
                                styles.welcomeSubtitle,
                                { color: colors.secondaryText, fontFamily: fonts.regular },
                                isUrdu && { fontSize: 13, textAlign: 'center' },
                            ]}
                        >
                            {isUrdu
                                ? 'آپ کے تمام ترجیحات محفوظ کر لی گئی ہیں۔ اللہ پاک آپ کے اس سفر میں برکت اور استقامت عطا فرمائے۔'
                                : 'Everything is prepared for your journey. May it bring peace, mindfulness, and consistency.'}
                        </Text>
                    </View>

                    {/* Clean Personalized Summary Card */}
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.summaryCardScroll}>
                        <View style={[styles.summaryCard, { backgroundColor: isDark ? '#19241E' : '#FAF8F5', borderColor: colors.border }]}>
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
                        <View style={[styles.ayahNoteBox, { backgroundColor: isDark ? '#142018' : '#EDF5F0', borderColor: colors.border }]}>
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
                    <Ionicons name="checkmark-circle-outline" size={20} color="#FFFFFF" style={{ marginLeft: 6 }} />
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
            outputRange: [0.92, 1.0, 0.92],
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
                            backgroundColor: isDark ? '#16231D' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15, 41, 30, 0.08)',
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
                        <Stop offset="0%" stopColor={isDark ? '#0D1612' : '#FAF8F5'} />
                        <Stop offset="45%" stopColor={isDark ? '#121F19' : '#F2F7F4'} />
                        <Stop offset="100%" stopColor={isDark ? '#172720' : '#E6EFEA'} />
                    </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#sereneBgGrad)" />
            </Svg>

            {/* Subtle Islamic Geometric Star Watermark */}
            <IslamicStarWatermark
                size={420}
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
        height: 6,
        borderRadius: 3,
    },
    headerRightCol: {
        minWidth: 80,
        alignItems: 'flex-end',
    },
    skipButton: {
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 14,
    },
    skipButtonText: {
        fontSize: 13,
    },
    carouselContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    slideOuter: {
        height: '100%',
        justifyContent: 'center',
    },
    slideCard: {
        flex: 1,
        borderRadius: 24,
        borderWidth: 1,
        overflow: 'hidden',
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.08,
        shadowRadius: 14,
        elevation: 4,
    },
    slideContent: {
        flex: 1,
        padding: 20,
        justifyContent: 'space-between',
    },
    slideHeaderCenter: {
        alignItems: 'center',
        paddingTop: 10,
    },
    emblemWrapper: {
        marginBottom: 16,
    },
    welcomeTitle: {
        fontSize: 22,
        textAlign: 'center',
        marginBottom: 8,
    },
    welcomeSubtitle: {
        fontSize: 13.5,
        lineHeight: 20,
        textAlign: 'center',
        paddingHorizontal: 8,
        marginBottom: 16,
    },
    trustBadgesRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 8,
        marginTop: 6,
    },
    trustBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        gap: 5,
    },
    trustBadgeText: {
        fontSize: 11.5,
    },
    slideHeader: {
        marginBottom: 10,
    },
    slideTitle: {
        fontSize: 19,
        marginBottom: 4,
    },
    slideSubtext: {
        fontSize: 12.5,
        lineHeight: 18,
    },
    filterTopBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    selectAllText: {
        fontSize: 12.5,
    },
    selectionCountText: {
        fontSize: 12,
    },
    goalsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 8,
        paddingBottom: 10,
    },
    goalCard: {
        width: '48.5%',
        padding: 11,
        borderRadius: 14,
        borderWidth: 1.25,
        marginBottom: 2,
    },
    goalCardTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    goalIconCircle: {
        width: 30,
        height: 30,
        borderRadius: 15,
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
        fontSize: 13,
        marginBottom: 2,
    },
    goalSub: {
        fontSize: 11,
        lineHeight: 14,
    },
    primaryActionBtn: {
        height: 48,
        borderRadius: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 8,
    },
    primaryActionBtnText: {
        color: '#FFFFFF',
        fontSize: 15,
    },
    gpsDetectBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 12,
        borderRadius: 14,
        borderWidth: 1.25,
        marginBottom: 12,
    },
    gpsDetectLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    gpsIconCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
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
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        borderWidth: 1,
    },
    cityPillText: {
        fontSize: 12,
    },
    customCityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 10,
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
        gap: 8,
        marginBottom: 12,
    },
    madhabCard: {
        flex: 1,
        padding: 10,
        borderRadius: 12,
        borderWidth: 1.25,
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
        padding: 12,
        borderRadius: 14,
        borderWidth: 1,
        marginTop: 4,
    },
    livePreviewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 8,
    },
    livePreviewTitle: {
        fontSize: 12.5,
    },
    livePreviewTimesRow: {
        flexDirection: 'row',
        gap: 8,
    },
    previewTimeChip: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 7,
        paddingHorizontal: 8,
        borderRadius: 10,
        borderWidth: StyleSheet.hairlineWidth,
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
        padding: 12,
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: 10,
    },
    reminderIconCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    reminderCardTitle: {
        fontSize: 13,
    },
    reminderCardSub: {
        fontSize: 11,
        marginTop: 2,
    },
    timeSelectorBox: {
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        marginTop: 4,
    },
    timeSelectorHeader: {
        fontSize: 12.5,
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
        paddingHorizontal: 12,
        alignItems: 'center',
    },
    timeValueText: {
        fontSize: 20,
    },
    timePresetsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 6,
    },
    timePresetChip: {
        flex: 1,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
    },
    timePresetChipText: {
        fontSize: 11,
    },
    readyIconCircle: {
        width: 72,
        height: 72,
        borderRadius: 36,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    summaryCardScroll: {
        paddingBottom: 8,
    },
    summaryCard: {
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 14,
        marginBottom: 10,
    },
    summaryItemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 4,
    },
    summaryIconBox: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    summaryItemLabel: {
        fontSize: 11,
    },
    summaryItemValue: {
        fontSize: 13,
        marginTop: 1,
    },
    summaryDivider: {
        height: StyleSheet.hairlineWidth,
        marginVertical: 8,
    },
    ayahNoteBox: {
        padding: 12,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        alignItems: 'center',
    },
    ayahNoteText: {
        fontSize: 12,
        fontStyle: 'italic',
        textAlign: 'center',
        lineHeight: 18,
    },
});
