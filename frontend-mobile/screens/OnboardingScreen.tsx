import React, { useState, useRef, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Animated,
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
import { getEmailKey } from '../services/trackingService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CARD_WIDTH = Math.round(SCREEN_WIDTH * 0.85);
const SPACING = 14;
const SNAP_INTERVAL = CARD_WIDTH + SPACING;
const SIDE_PADDING = (SCREEN_WIDTH - CARD_WIDTH) / 2;

interface IntentionOption {
    id: string;
    titleEn: string;
    titleUr: string;
    subEn: string;
    subUr: string;
    icon: keyof typeof Ionicons.glyphMap;
}

const ONBOARDING_INTENTIONS: IntentionOption[] = [
    {
        id: 'daily_prayers',
        titleEn: 'Consistent Daily Salah',
        titleUr: 'پنج وقتہ نماز کی پابندی',
        subEn: 'Live timings, next-prayer countdowns, and daily check-offs',
        subUr: 'فلکیاتی اوقات، الٹی گنتی اور روزانہ باقاعدہ ادائیگی',
        icon: 'time-outline',
    },
    {
        id: 'qaza_prayers',
        titleEn: 'Qaza Prayers Recovery',
        titleUr: 'قضا نمازوں کا حساب و ادائیگی',
        subEn: 'Step-by-step debt calculator and lifetime recovery tracking',
        subUr: 'چھٹی ہوئی نمازوں کا مکمل حساب اور آسان تدریجی ادائیگی',
        icon: 'calendar-outline',
    },
    {
        id: 'offline_quran',
        titleEn: 'Complete Offline Quran',
        titleUr: 'آف لائن تلاوتِ قرآن مجید',
        subEn: 'Authentic Mushaf continuous flow with Urdu & English translations',
        subUr: 'مستند مصحف پیراگراف فارمیٹ، اردو اور انگریزی تراجم',
        icon: 'book-outline',
    },
    {
        id: 'reflections_azkar',
        titleEn: 'Private Reflections & Azkar',
        titleUr: 'قلبی مناجات، اذکار و تسبیح',
        subEn: 'Letters to Allah sacred journal, Sunnah duas, and digital Tasbih',
        subUr: 'اللہ کے حضور نجی خطوط، مسنون دعائیں اور ڈیجیٹل تسبیح',
        icon: 'sparkles-outline',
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
 * Islamic Mihrab Arch Architectural Header SVG
 */
function MihrabArchContour({ width = SCREEN_WIDTH, height = 180 }: { width?: number; height?: number }) {
    const cx = width / 2;
    return (
        <Svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={[StyleSheet.absoluteFill, { top: 0 }]}
            pointerEvents="none"
        >
            <Defs>
                <LinearGradient id="mihrabGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#DFB15B" stopOpacity={0.22} />
                    <Stop offset="65%" stopColor="#0D5C3A" stopOpacity={0.08} />
                    <Stop offset="100%" stopColor="#0D5C3A" stopOpacity={0.0} />
                </LinearGradient>
            </Defs>
            {/* Outer Arch Curve */}
            <Path
                d={`M 0 0 L ${width} 0 L ${width} 50 C ${width * 0.75} 60, ${cx + 120} 30, ${cx} 15 C ${cx - 120} 30, ${width * 0.25} 60, 0 50 Z`}
                fill="url(#mihrabGrad)"
            />
            {/* Refined Cusped Mihrab Contour */}
            <Path
                d={`M ${cx - 140} 0 C ${cx - 100} 35, ${cx - 40} 45, ${cx} 22 C ${cx + 40} 45, ${cx + 100} 35, ${cx + 140} 0`}
                stroke="#DFB15B"
                strokeWidth={1.2}
                strokeOpacity={0.3}
                fill="none"
            />
        </Svg>
    );
}

/**
 * Sacred Geometric 8-Point Star Rosette Watermark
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
 * Spiritual Sanctuary Vector Emblem (Crescent Moon, Open Quran, Silk Ribbon, Star)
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

            {/* Open Holy Quran Book */}
            <Path
                d="M50 67 C44 64 38 64 33 66 L33 46 C38 44 44 44 50 47 Z"
                stroke={primaryColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="#FFFFFF"
                fillOpacity={0.92}
            />
            <Path
                d="M50 67 C56 64 62 64 67 66 L67 46 C62 44 56 44 50 47 Z"
                stroke={primaryColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="#FFFFFF"
                fillOpacity={0.92}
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
 * Live Fajr & Maghrib calculation preview helper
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

    // Screen 2 State: Selected Intentions (multi-select)
    const [selectedIntentions, setSelectedIntentions] = useState<string[]>([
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

    // Live prayer preview for Screen 3
    const liveTimes = useMemo(() => {
        return calculatePreviewTimes(selectedCity, asrMethod);
    }, [selectedCity, asrMethod]);

    const goToSlide = (index: number) => {
        if (index < 0 || index > 3) return;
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
        if (index >= 0 && index < 4 && index !== activeIndex) {
            setActiveIndex(index);
            soundHapticService.triggerFeedback();
        }
    };

    const toggleIntention = (id: string) => {
        soundHapticService.triggerFeedback();
        setSelectedIntentions((prev) => {
            if (prev.includes(id)) {
                if (prev.length === 1) return prev;
                return prev.filter((item) => item !== id);
            }
            return [...prev, id];
        });
    };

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

    const handleSaveAndProceed = async () => {
        soundHapticService.triggerFeedback();
        try {
            const email = (await AsyncStorage.getItem('userEmail')) || '';
            const emailKey = getEmailKey(email);

            await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
            if (emailKey !== 'guest') {
                await AsyncStorage.setItem(`hasCompletedOnboarding_${emailKey}`, 'true');
                await AsyncStorage.removeItem(`hasSeenAppWalkthrough_${emailKey}`);
            }
            await AsyncStorage.setItem('shouldShowWalkthrough', 'true');
            await AsyncStorage.removeItem('hasSeenAppWalkthrough');
            await AsyncStorage.removeItem('hasSeenWalkthrough');

            await AsyncStorage.setItem('userOnboardingGoals', JSON.stringify(selectedIntentions));
            await AsyncStorage.setItem('prayerCity', selectedCity);
            await AsyncStorage.setItem('autoLocation', String(autoLocation));
            await AsyncStorage.setItem('asrMethod', asrMethod);
            await scheduleDailyCheckInReminder().catch(() => {});
            navigation.replace('MainHub', { screen: 'Tracker', params: { startWalkthrough: true } });
        } catch {
            navigation.replace('MainHub', { screen: 'Tracker', params: { startWalkthrough: true } });
        }
    };

    const handleSkip = async () => {
        soundHapticService.triggerFeedback();
        try {
            const email = (await AsyncStorage.getItem('userEmail')) || '';
            const emailKey = getEmailKey(email);

            await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
            if (emailKey !== 'guest') {
                await AsyncStorage.setItem(`hasCompletedOnboarding_${emailKey}`, 'true');
                await AsyncStorage.removeItem(`hasSeenAppWalkthrough_${emailKey}`);
            }
            await AsyncStorage.setItem('shouldShowWalkthrough', 'true');
            await AsyncStorage.removeItem('hasSeenAppWalkthrough');
            await AsyncStorage.removeItem('hasSeenWalkthrough');

            await scheduleDailyCheckInReminder().catch(() => {});
            navigation.replace('MainHub', { screen: 'Tracker', params: { startWalkthrough: true } });
        } catch {
            navigation.replace('MainHub', { screen: 'Tracker', params: { startWalkthrough: true } });
        }
    };

    // =========================================================================
    // SLIDE RENDERERS (4 SERENE, UNCLUTTERED SCREENS)
    // =========================================================================

    // Slide 1: Welcome & Sanctuary
    const renderSlide1 = () => (
        <View style={styles.slideContent}>
            <View style={styles.slideHeaderCenter}>
                {/* Step Tag */}
                <View style={[styles.stepTagPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                    <Text style={[styles.stepTagText, { color: colors.primary, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'خوش آمدید' : 'WELCOME TO YOUR SANCTUARY'}
                    </Text>
                </View>

                <View style={styles.emblemWrapper}>
                    <SpiritualSanctuaryEmblem
                        size={104}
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
                        : 'A calm, distraction-free companion to nurture your daily Salah, Quran recitation, and heartfelt private reflections.'}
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
                    {isUrdu ? 'سفر کا آغاز کریں ›' : 'Begin Your Journey ›'}
                </Text>
            </TouchableOpacity>
        </View>
    );

    // Slide 2: Your Spiritual Intentions (Spacious 4 Full-Width Cards)
    const renderSlide2 = () => (
        <View style={styles.slideContent}>
            <View style={{ flex: 1 }}>
                <View style={[styles.stepTagPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                    <Text style={[styles.stepTagText, { color: colors.primary, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'دوسرا مرحلہ: ترجیحات' : 'STEP 2 OF 4 • INTENTIONS'}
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
                            ? 'جن امور پر آپ توجہ دینا چاہتے ہیں ان کا انتخاب فرمائیں۔ ہم آپ کے ڈیش بورڈ کو انہی کے مطابق ترتیب دیں گے۔'
                            : 'Select the areas you want to prioritize. We will organize your daily sanctuary around them.'}
                    </Text>
                </View>

                {/* 4 Spacious Full-Width Intention Cards */}
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.intentionsList}>
                    {ONBOARDING_INTENTIONS.map((item) => {
                        const isSelected = selectedIntentions.includes(item.id);
                        return (
                            <TouchableOpacity
                                key={item.id}
                                style={[
                                    styles.intentionFullCard,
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
                                onPress={() => toggleIntention(item.id)}
                                activeOpacity={0.8}
                            >
                                <View
                                    style={[
                                        styles.intentionIconWrap,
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
                                        name={item.icon}
                                        size={18}
                                        color={isSelected ? '#FFFFFF' : colors.secondaryText}
                                    />
                                </View>

                                <View style={{ flex: 1, paddingHorizontal: 12 }}>
                                    <Text
                                        style={[
                                            styles.intentionTitle,
                                            { color: colors.text, fontFamily: fonts.semiBold },
                                            isUrdu && { textAlign: 'right', fontSize: 13.5 },
                                        ]}
                                    >
                                        {isUrdu ? item.titleUr : item.titleEn}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.intentionSub,
                                            { color: colors.secondaryText, fontFamily: fonts.regular },
                                            isUrdu && { textAlign: 'right', fontSize: 11.5, lineHeight: 16 },
                                        ]}
                                        numberOfLines={2}
                                    >
                                        {isUrdu ? item.subUr : item.subEn}
                                    </Text>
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
                    {isUrdu ? 'جاری رکھیں ›' : 'Continue ›'}
                </Text>
            </TouchableOpacity>
        </View>
    );

    // Slide 3: Location & Accurate Prayer Timings
    const renderSlide3 = () => (
        <View style={styles.slideContent}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }}>
                <View style={[styles.stepTagPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                    <Text style={[styles.stepTagText, { color: colors.primary, fontFamily: fonts.bold }]}>
                        {isUrdu ? 'تیسرا مرحلہ: اوقاتِ نماز' : 'STEP 3 OF 4 • LOCATION'}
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
                            ? 'درست اوقات اور قبلہ رخ کے لیے اپنا شہر منتخب فرمائیں۔'
                            : 'Set your location for exact daily timings and Kaaba Qibla direction.'}
                    </Text>
                </View>

                {/* Auto-Detect GPS Card */}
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

                {/* Preset Cities Selector */}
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

                {/* 2-Column Asr Juristic Method Selector */}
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
                            {isUrdu ? 'جمہور (شافعی)' : 'Standard / Shafi'}
                        </Text>
                        <Text style={[styles.madhabSub, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                            {isUrdu ? 'شافعی، مالکی، حنبلی (1x)' : 'Shafi, Maliki, Hanbali (1x)'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Live Calculated Timings Preview Strip */}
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
                    {isUrdu ? 'جاری رکھیں ›' : 'Continue ›'}
                </Text>
            </TouchableOpacity>
        </View>
    );

    // Slide 4: Bismillah / Ready to Begin
    const renderSlide4 = () => (
        <View style={styles.slideContent}>
            <View style={{ flex: 1, justifyContent: 'space-between' }}>
                <View style={styles.slideHeaderCenter}>
                    {/* Step Tag */}
                    <View style={[styles.stepTagPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                        <Text style={[styles.stepTagText, { color: colors.primary, fontFamily: fonts.bold }]}>
                            {isUrdu ? 'آغاز کا وقت' : 'STEP 4 OF 4 • BISMILLAH'}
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
                            ? 'آپ کی تمام ترجیحات محفوظ کر لی گئی ہیں۔ اللہ پاک آپ کے اس سفر میں برکت، استقامت اور قلبی سکون عطا فرمائے۔'
                            : 'Everything has been prepared. May this sanctuary bring steadfastness, ease, and deep peace to your daily routine.'}
                    </Text>
                </View>

                {/* Comforting Quranic Ayah Box */}
                <View style={[styles.ayahNoteBox, { backgroundColor: isDark ? '#142018' : '#EDF7F2', borderColor: isDark ? '#263B2F' : '#D1E6DA' }]}>
                    <Text style={[styles.ayahArabicText, { color: colors.primary, fontFamily: 'Amiri_400Regular' }]}>
                        أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ
                    </Text>
                    <Text style={[styles.ayahNoteText, { color: colors.text, fontFamily: fonts.regular }]}>
                        {isUrdu
                            ? '"خبردار! اللہ کے ذکر سے ہی دلوں کو سکون اور اطمینان ملتا ہے۔" (سورۃ الرعد: ۲۸)'
                            : '"Verily, in the remembrance of Allah do hearts find rest." (Surah Ar-Ra\'d: 28)'}
                    </Text>
                </View>

                {/* Reassurance Note */}
                <View style={styles.reassuranceRow}>
                    <Ionicons name="information-circle-outline" size={15} color={colors.secondaryText} style={{ marginRight: 6 }} />
                    <Text style={[styles.reassuranceText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                        {isUrdu
                            ? 'تمام ترتیبات آپ کے فون پر محفوظ ہیں اور سیٹنگز سے کسی بھی وقت تبدیل کی جا سکتی ہیں۔'
                            : 'All preferences are saved locally and can be customized anytime in Settings.'}
                    </Text>
                </View>
            </View>

            <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: colors.primary }]}
                onPress={handleSaveAndProceed}
                activeOpacity={0.88}
            >
                <Text style={[styles.primaryActionBtnText, { fontFamily: fonts.bold }]}>
                    {isUrdu ? 'بسم اللہ • مائی دین ڈائری شروع کریں' : 'Bismillah • Enter My Deen Diary'}
                </Text>
            </TouchableOpacity>
        </View>
    );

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
                        <Stop offset="0%" stopColor={isDark ? '#09130E' : '#FAF9F5'} />
                        <Stop offset="45%" stopColor={isDark ? '#0E1B14' : '#F2F7F4'} />
                        <Stop offset="100%" stopColor={isDark ? '#13241B' : '#E7F1EB'} />
                    </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#sereneBgGrad)" />
            </Svg>

            {/* Architectural Mihrab Arch Contour */}
            <MihrabArchContour />

            {/* Sacred Geometric 8-Point Star Rosette Watermark */}
            <IslamicStarWatermark
                size={460}
                strokeColor={isDark ? '#34D399' : '#0D5C3A'}
                opacity={isDark ? 0.055 : 0.045}
            />

            <SafeAreaView style={styles.safeContainer} edges={['top', 'left', 'right', 'bottom']}>
                {/* Top Header Row: Brand, 4 Step Progress Pills, and Skip Button */}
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

                    {/* 4 Step Indicator Pills */}
                    <View style={styles.progressPillsRow}>
                        {[0, 1, 2, 3].map((step) => {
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

                    {/* Skip Button (Steps 1 to 3) */}
                    <View style={styles.headerRightCol}>
                        {activeIndex < 3 ? (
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
                        data={[0, 1, 2, 3]}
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
        marginBottom: 12,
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
    intentionsList: {
        paddingBottom: 6,
        gap: 10,
    },
    intentionFullCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        padding: 14,
        borderWidth: 1.2,
    },
    intentionIconWrap: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
    },
    intentionTitle: {
        fontSize: 13.5,
        marginBottom: 2,
    },
    intentionSub: {
        fontSize: 11,
        lineHeight: 15,
    },
    checkboxCircle: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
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
    readyIconCircle: {
        width: 74,
        height: 74,
        borderRadius: 37,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    ayahNoteBox: {
        borderRadius: 14,
        borderWidth: 1,
        padding: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
    },
    ayahArabicText: {
        fontSize: 20,
        textAlign: 'center',
        marginBottom: 8,
        lineHeight: 32,
    },
    ayahNoteText: {
        fontSize: 12,
        textAlign: 'center',
        lineHeight: 18,
    },
    reassuranceRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 10,
        marginBottom: 6,
    },
    reassuranceText: {
        fontSize: 11,
        textAlign: 'center',
        lineHeight: 15,
        flex: 1,
    },
});
