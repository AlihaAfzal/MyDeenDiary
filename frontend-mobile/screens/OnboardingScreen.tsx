import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Dimensions,
    NativeSyntheticEvent,
    NativeScrollEvent,
    TextInput,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import Svg, {
    Defs,
    RadialGradient,
    LinearGradient,
    Stop,
    Rect,
    Circle,
    G,
    Polygon,
    Path,
    Ellipse,
} from 'react-native-svg';

import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import {
    savePerPrayerAlertModes,
    PrayerNotificationAlertMode,
} from '../services/prayerTimeService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// =============================================================================
// CUSTOM ISLAMIC VECTOR ILLUSTRATIONS (Pure SVG, Zero Text Emojis, No Star/Sparkles)
// =============================================================================

/**
 * Slide 1: Noble Quran on Wooden Rehal with Golden Pages and Ribbon
 */
function IllustrationQuran({ size = 200 }: { size?: number }) {
    const cx = size / 2;
    const cy = size / 2;
    return (
        <Svg width={size} height={size} viewBox="0 0 220 220">
            <Defs>
                <RadialGradient id="quranHalo" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#0D5C3A" stopOpacity={0.12} />
                    <Stop offset="65%" stopColor="#DFB15B" stopOpacity={0.06} />
                    <Stop offset="100%" stopColor="#0D5C3A" stopOpacity={0} />
                </RadialGradient>
                <LinearGradient id="woodGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#8C5329" />
                    <Stop offset="100%" stopColor="#5D3414" />
                </LinearGradient>
                <LinearGradient id="pageGradLeft" x1="1" y1="0" x2="0" y2="0">
                    <Stop offset="0%" stopColor="#FFF9EB" />
                    <Stop offset="100%" stopColor="#FFFFFF" />
                </LinearGradient>
                <LinearGradient id="pageGradRight" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0%" stopColor="#FFF9EB" />
                    <Stop offset="100%" stopColor="#FFFFFF" />
                </LinearGradient>
                <LinearGradient id="goldTrim" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0%" stopColor="#DFB15B" />
                    <Stop offset="50%" stopColor="#F5D78E" />
                    <Stop offset="100%" stopColor="#C49339" />
                </LinearGradient>
            </Defs>

            {/* Ambient Halo Circle */}
            <Circle cx={cx} cy={cy} r={102} fill="url(#quranHalo)" />
            <Circle cx={cx} cy={cy} r={90} stroke="#DFB15B" strokeWidth={1} strokeOpacity={0.2} strokeDasharray="3 4" fill="none" />

            {/* Wooden Rehal (X-Stand) Base */}
            <Path d="M 50 178 L 110 134 L 170 178 L 158 184 L 110 148 L 62 184 Z" fill="url(#woodGrad)" />
            <Path d="M 68 182 L 110 152 L 152 182 L 110 155 Z" fill="#42250E" opacity={0.6} />

            {/* Rehal Upper Legs */}
            <Path d="M 65 130 L 110 148 L 155 130 L 148 124 L 110 140 L 72 124 Z" fill="url(#woodGrad)" />

            {/* Book Shadow */}
            <Path d="M 36 126 C 60 136, 100 134, 110 142 C 120 134, 160 136, 184 126 L 180 132 C 158 142, 118 140, 110 146 C 102 140, 62 142, 40 132 Z" fill="#000000" opacity={0.12} />

            {/* Leather Book Cover */}
            <Path d="M 34 124 C 60 132, 100 130, 110 138 C 120 130, 160 132, 186 124 L 184 76 C 158 84, 118 82, 110 90 C 102 82, 62 84, 36 76 Z" fill="#0D5C3A" />

            {/* Gilded Page Edges */}
            <Path d="M 36 121 C 62 129, 100 127, 110 135 C 120 127, 158 129, 184 121 L 182 78 C 158 86, 118 84, 110 92 C 102 84, 62 86, 38 78 Z" fill="url(#goldTrim)" />

            {/* Open Pages - Left Side */}
            <Path d="M 38 118 C 62 124, 98 123, 110 131 L 110 88 C 98 80, 62 81, 38 75 Z" fill="url(#pageGradLeft)" />

            {/* Open Pages - Right Side */}
            <Path d="M 182 118 C 158 124, 122 123, 110 131 L 110 88 C 122 80, 158 81, 182 75 Z" fill="url(#pageGradRight)" />

            {/* Center Spine Crease */}
            <Path d="M 110 88 L 110 131" stroke="#DFB15B" strokeWidth={1.5} opacity={0.6} />

            {/* Left Page Calligraphic Lines */}
            <Path d="M 48 87 Q 75 92 100 90" stroke="#DFB15B" strokeWidth={1.5} strokeLinecap="round" opacity={0.7} />
            <Path d="M 46 95 Q 75 100 100 98" stroke="#104E32" strokeWidth={1.2} strokeLinecap="round" opacity={0.4} />
            <Path d="M 48 103 Q 75 108 100 106" stroke="#104E32" strokeWidth={1.2} strokeLinecap="round" opacity={0.4} />
            <Path d="M 52 111 Q 75 116 100 114" stroke="#104E32" strokeWidth={1.2} strokeLinecap="round" opacity={0.35} />

            {/* Right Page Calligraphic Lines */}
            <Path d="M 120 90 Q 145 92 172 87" stroke="#DFB15B" strokeWidth={1.5} strokeLinecap="round" opacity={0.7} />
            <Path d="M 120 98 Q 145 100 174 95" stroke="#104E32" strokeWidth={1.2} strokeLinecap="round" opacity={0.4} />
            <Path d="M 120 106 Q 145 108 172 103" stroke="#104E32" strokeWidth={1.2} strokeLinecap="round" opacity={0.4} />
            <Path d="M 120 114 Q 145 116 168 111" stroke="#104E32" strokeWidth={1.2} strokeLinecap="round" opacity={0.35} />

            {/* Center Silk Bookmark Ribbon */}
            <Path d="M 110 87 C 111 105, 108 128, 114 146 C 117 154, 115 160, 112 166 L 118 166 C 122 158, 118 152, 116 145 C 112 128, 114 105, 110 87 Z" fill="#DFB15B" />
        </Svg>
    );
}

/**
 * Slide 2: The Holy Kaaba, Crescent Moon and Qibla Compass Alignment Ring
 */
function IllustrationQiblaPrayer({ size = 200 }: { size?: number }) {
    const cx = size / 2;
    const cy = size / 2;
    return (
        <Svg width={size} height={size} viewBox="0 0 220 220">
            <Defs>
                <RadialGradient id="qiblaHalo" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#DFB15B" stopOpacity={0.15} />
                    <Stop offset="65%" stopColor="#0D5C3A" stopOpacity={0.06} />
                    <Stop offset="100%" stopColor="#0D5C3A" stopOpacity={0} />
                </RadialGradient>
                <LinearGradient id="kaabaGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#252A27" />
                    <Stop offset="100%" stopColor="#111413" />
                </LinearGradient>
                <LinearGradient id="goldHizam" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0%" stopColor="#DFB15B" />
                    <Stop offset="50%" stopColor="#FFE094" />
                    <Stop offset="100%" stopColor="#C49339" />
                </LinearGradient>
            </Defs>

            {/* Ambient Halo & Compass Rings */}
            <Circle cx={cx} cy={cy} r={102} fill="url(#qiblaHalo)" />
            <Circle cx={cx} cy={cy} r={92} stroke="#0D5C3A" strokeWidth={1} strokeOpacity={0.25} strokeDasharray="4 4" fill="none" />
            <Circle cx={cx} cy={cy} r={78} stroke="#DFB15B" strokeWidth={1} strokeOpacity={0.3} fill="none" />

            {/* Qibla Directional Pointer (North Arrow at 12 o'clock) */}
            <Polygon points="110,22 114,34 110,31 106,34" fill="#0D5C3A" />
            <Circle cx={110} cy={18} r={2} fill="#DFB15B" />

            {/* Celestial Crescent Moon & Orb at Upper Right */}
            <Path d="M 158 42 A 16 16 0 1 0 178 62 A 13 13 0 1 1 158 42 Z" fill="#DFB15B" opacity={0.85} />
            <Circle cx={166} cy={52} r={2} fill="#DFB15B" opacity={0.9} />

            {/* Kaaba Marble Base (Shadharwan) */}
            <Path d="M 68 168 L 110 182 L 152 168 L 110 155 Z" fill="#E5E7EB" opacity={0.8} />

            {/* Kaaba Left Wall */}
            <Path d="M 72 165 L 110 178 L 110 108 L 72 96 Z" fill="url(#kaabaGrad)" />

            {/* Kaaba Right Wall */}
            <Path d="M 110 178 L 148 165 L 148 96 L 110 108 Z" fill="#181C1A" />

            {/* Kaaba Roof */}
            <Path d="M 72 96 L 110 108 L 148 96 L 110 85 Z" fill="#3A403D" />

            {/* Golden Belt (Hizam) - Left Side */}
            <Path d="M 72 112 L 110 124 L 110 119 L 72 107 Z" fill="url(#goldHizam)" />

            {/* Golden Belt (Hizam) - Right Side */}
            <Path d="M 110 124 L 148 112 L 148 107 L 110 119 Z" fill="url(#goldHizam)" />

            {/* Golden Door (Bab al-Kaaba) on Right Wall */}
            <Path d="M 118 165 L 132 160 L 132 128 L 118 133 Z" fill="url(#goldHizam)" />
            <Path d="M 121 163 L 129 160 L 129 133 L 121 136 Z" fill="#996D19" opacity={0.45} />

            {/* Ground Shadow */}
            <Ellipse cx={cx} cy={186} rx={52} ry={9} fill="#000000" opacity={0.12} />
        </Svg>
    );
}

/**
 * Slide 3: Location Pin & Islamic Arch for City Selection
 */
function IllustrationLocationCity({ size = 160 }: { size?: number }) {
    const cx = size / 2;
    const cy = size / 2;
    return (
        <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
                <RadialGradient id="locHalo" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#0D5C3A" stopOpacity={0.14} />
                    <Stop offset="70%" stopColor="#DFB15B" stopOpacity={0.05} />
                    <Stop offset="100%" stopColor="#0D5C3A" stopOpacity={0} />
                </RadialGradient>
                <LinearGradient id="pinGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#146A43" />
                    <Stop offset="100%" stopColor="#0D5C3A" />
                </LinearGradient>
            </Defs>

            {/* Halo */}
            <Circle cx={cx} cy={cy} r={80} fill="url(#locHalo)" />
            <Circle cx={cx} cy={cy} r={70} stroke="#0D5C3A" strokeWidth={1} strokeOpacity={0.2} strokeDasharray="3 4" fill="none" />

            {/* Mosque Arch Outline */}
            <Path
                d="M 60 150 L 60 95 C 60 72, 80 54, 100 42 C 120 54, 140 72, 140 95 L 140 150"
                stroke="#0D5C3A"
                strokeWidth={1.5}
                strokeOpacity={0.3}
                fill="none"
            />
            <Circle cx={100} cy={38} r={2.5} fill="#DFB15B" opacity={0.7} />

            {/* Elegant Location Pin Marker */}
            <Path
                d="M 100 68 C 88 68, 78 78, 78 90 C 78 107, 100 132, 100 132 C 100 132, 122 107, 122 90 C 122 78, 112 68, 100 68 Z"
                fill="url(#pinGrad)"
            />
            <Circle cx={100} cy={90} r={7} fill="#FFFFFF" />
            <Circle cx={100} cy={90} r={3.5} fill="#DFB15B" />

            {/* Pin Ground Shadow */}
            <Ellipse cx={100} cy={140} rx={22} ry={5} fill="#000000" opacity={0.12} />
        </Svg>
    );
}

/**
 * Slide 4: Spiritual Goal Checkmark & Bell Notification Icon
 */
function IllustrationFocusAlerts({ size = 160 }: { size?: number }) {
    const cx = size / 2;
    const cy = size / 2;
    return (
        <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
                <RadialGradient id="focusHalo" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#DFB15B" stopOpacity={0.15} />
                    <Stop offset="70%" stopColor="#0D5C3A" stopOpacity={0.06} />
                    <Stop offset="100%" stopColor="#0D5C3A" stopOpacity={0} />
                </RadialGradient>
                <LinearGradient id="bellGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#DFB15B" />
                    <Stop offset="100%" stopColor="#A8751E" />
                </LinearGradient>
            </Defs>

            <Circle cx={cx} cy={cy} r={80} fill="url(#focusHalo)" />
            <Circle cx={cx} cy={cy} r={70} stroke="#DFB15B" strokeWidth={1} strokeOpacity={0.25} strokeDasharray="3 4" fill="none" />

            {/* Bell Body */}
            <Path
                d="M 100 58 C 84 58, 80 72, 80 88 C 80 102, 72 110, 68 116 L 132 116 C 128 110, 120 102, 120 88 C 120 72, 116 58, 100 58 Z"
                fill="url(#bellGrad)"
            />
            {/* Bell Top Loop */}
            <Circle cx={100} cy={54} r={4.5} stroke="#DFB15B" strokeWidth={2} fill="none" />
            {/* Bell Clapper */}
            <Circle cx={100} cy={122} r={5} fill="#A8751E" />

            {/* Sound Wave Rings */}
            <Path d="M 60 85 C 55 92, 55 102, 60 108" stroke="#DFB15B" strokeWidth={1.8} strokeLinecap="round" fill="none" opacity={0.65} />
            <Path d="M 140 85 C 145 92, 145 102, 140 108" stroke="#DFB15B" strokeWidth={1.8} strokeLinecap="round" fill="none" opacity={0.65} />

            {/* Small Checkmark Badge */}
            <Circle cx={128} cy={122} r={14} fill="#0D5C3A" />
            <Path d="M 123 122 L 127 126 L 134 118" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
    );
}

// =============================================================================
// PRESETS & DATA
// =============================================================================

const CITY_PRESETS = [
    { id: 'Rawalpindi', nameEn: 'Rawalpindi', nameUr: 'راولپنڈی' },
    { id: 'Islamabad', nameEn: 'Islamabad', nameUr: 'اسلام آباد' },
    { id: 'Lahore', nameEn: 'Lahore', nameUr: 'لاہور' },
    { id: 'Karachi', nameEn: 'Karachi', nameUr: 'کراچی' },
    { id: 'Peshawar', nameEn: 'Peshawar', nameUr: 'پشاور' },
    { id: 'Quetta', nameEn: 'Quetta', nameUr: 'کوئٹہ' },
    { id: 'Multan', nameEn: 'Multan', nameUr: 'ملتان' },
    { id: 'Other', nameEn: 'Other', nameUr: 'دیگر' },
];

const FOCUS_PRESETS = [
    {
        id: 'prayers',
        titleEn: 'Never miss daily prayers',
        titleUr: 'روزانہ پانچوں نمازوں کی پابندی',
        icon: 'time-outline',
    },
    {
        id: 'qaza',
        titleEn: 'Make up missed Qaza',
        titleUr: 'چھوٹی ہوئی قضا نمازیں ادا کرنا',
        icon: 'refresh-outline',
    },
    {
        id: 'quran_azkar',
        titleEn: 'Read Quran and Azkar daily',
        titleUr: 'روزانہ تلاوتِ قرآن اور مسنون اذکار',
        icon: 'book-outline',
    },
];

const ALERT_PRESETS: { id: PrayerNotificationAlertMode; labelEn: string; labelUr: string; icon: string }[] = [
    { id: 'adhan', labelEn: 'Adhan Sound', labelUr: 'اذان الرٹ', icon: 'volume-high-outline' },
    { id: 'tone', labelEn: 'Standard Tone', labelUr: 'موبائل رنگ ٹون', icon: 'notifications-outline' },
    { id: 'silent', labelEn: 'Silent Banner', labelUr: 'خاموش بینر', icon: 'notifications-off-outline' },
    { id: 'off', labelEn: 'Off', labelUr: 'بند', icon: 'close-circle-outline' },
];

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function OnboardingScreen({ navigation, route }: any) {
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();

    const fromSettings = route?.params?.fromSettings === true;
    const [currentIndex, setCurrentIndex] = useState(0);
    const scrollRef = useRef<any>(null);

    // Interactive Question 1: Location Setup
    const [selectedCity, setSelectedCity] = useState('Rawalpindi');
    const [customCityText, setCustomCityText] = useState('');
    const [isDetectingLocation, setIsDetectingLocation] = useState(false);
    const [locationStatusMessage, setLocationStatusMessage] = useState('');

    // Interactive Question 2: Primary Focus & Prayer Alerts
    const [selectedFocus, setSelectedFocus] = useState('prayers');
    const [selectedAlertMode, setSelectedAlertMode] = useState<PrayerNotificationAlertMode>('adhan');

    // Load any existing city preference on mount
    useEffect(() => {
        (async () => {
            try {
                const saved =
                    (await AsyncStorage.getItem('prayerCity')) ||
                    (await AsyncStorage.getItem('prayerLocationCity')) ||
                    'Rawalpindi';
                if (saved) {
                    const match = CITY_PRESETS.find((c) => c.nameEn.toLowerCase() === saved.toLowerCase());
                    if (match) {
                        setSelectedCity(match.id);
                    } else {
                        setSelectedCity('Other');
                        setCustomCityText(saved);
                    }
                }
            } catch {
                // Non-blocking
            }
        })();
    }, []);

    const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = event.nativeEvent.contentOffset.x;
        const index = Math.round(offsetX / SCREEN_WIDTH);
        if (index !== currentIndex && index >= 0 && index < 4) {
            setCurrentIndex(index);
        }
    };

    const handleNext = () => {
        soundHapticService.triggerFeedback();
        if (currentIndex < 3) {
            const nextIdx = currentIndex + 1;
            scrollRef.current?.scrollTo({ x: nextIdx * SCREEN_WIDTH, animated: true });
            setCurrentIndex(nextIdx);
        } else {
            handleComplete();
        }
    };

    const handleSkip = async () => {
        soundHapticService.triggerFeedback();
        await completeFlow();
    };

    const handleComplete = async () => {
        soundHapticService.triggerFeedback();
        await completeFlow();
    };

    const completeFlow = async () => {
        try {
            // Determine resolved city
            let finalCity = selectedCity === 'Other' ? customCityText.trim() : selectedCity;
            if (!finalCity) {
                finalCity = 'Rawalpindi';
            }

            // Save city across all lookup keys
            await AsyncStorage.multiSet([
                ['prayerCity', finalCity],
                ['prayerLocationCity', finalCity],
                ['userCity', finalCity],
                ['userSelectedCity', finalCity],
                ['userPrimaryFocus', selectedFocus],
                ['prayerAlertMode', selectedAlertMode],
                ['hasCompletedOnboarding', 'true'],
            ]);

            // Save per-prayer alert modes for all 5 prayers
            await savePerPrayerAlertModes({
                fajr: selectedAlertMode,
                dhuhr: selectedAlertMode,
                asr: selectedAlertMode,
                maghrib: selectedAlertMode,
                isha: selectedAlertMode,
            });

            // Set walkthrough flag so the dashboard spotlights trigger cleanly
            await AsyncStorage.setItem('shouldShowWalkthrough', 'true');
        } catch {
            // Non-blocking fallback
        }

        if (fromSettings) {
            navigation.goBack();
        } else {
            navigation.replace('Login');
        }
    };

    // Auto GPS Location Detection
    const handleDetectLocation = async () => {
        soundHapticService.triggerFeedback();
        setIsDetectingLocation(true);
        setLocationStatusMessage(isUrdu ? 'مقام معلوم کیا جا رہا ہے...' : 'Detecting your city...');
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                setLocationStatusMessage(
                    isUrdu ? 'مقام کی اجازت نہیں ملی۔ براہ کرم نیچے سے شہر منتخب کریں۔' : 'Location permission denied. Please pick a city below.'
                );
                setIsDetectingLocation(false);
                return;
            }

            const loc = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
            });

            const [geo] = await Location.reverseGeocodeAsync({
                latitude: loc.coords.latitude,
                longitude: loc.coords.longitude,
            });

            const detectedCity = geo?.city || geo?.subregion || geo?.region || 'Rawalpindi';
            const cleanCity = detectedCity.replace(/\s+City$/i, '').trim();

            const match = CITY_PRESETS.find(
                (c) => c.nameEn.toLowerCase() === cleanCity.toLowerCase()
            );
            if (match) {
                setSelectedCity(match.id);
            } else {
                setSelectedCity('Other');
                setCustomCityText(cleanCity);
            }

            setLocationStatusMessage(
                isUrdu ? `آپ کا شہر: ${cleanCity}` : `Detected: ${cleanCity}`
            );
        } catch {
            setLocationStatusMessage(
                isUrdu ? 'مقام خودکار معلوم نہ ہو سکا۔ فہرست سے منتخب کریں۔' : 'Could not detect automatically. Please select below.'
            );
        } finally {
            setIsDetectingLocation(false);
        }
    };

    // Full-bleed serene background canvas tint
    const canvasBg = isDark ? '#0C130E' : '#F8FAF8';

    return (
        <View style={[styles.fullCanvas, { backgroundColor: canvasBg }]}>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <SafeAreaView style={styles.safeContainer} edges={['top', 'bottom']}>
                {/* Top Ambient Vignette Glow */}
                <View style={styles.topAmbientGlow} pointerEvents="none">
                    <Svg width={SCREEN_WIDTH} height={160} viewBox={`0 0 ${SCREEN_WIDTH} 160`}>
                        <Defs>
                            <RadialGradient id="topSageGlow" cx="50%" cy="0%" r="80%">
                                <Stop offset="0%" stopColor="#0D5C3A" stopOpacity={isDark ? 0.22 : 0.08} />
                                <Stop offset="100%" stopColor="#0D5C3A" stopOpacity={0} />
                            </RadialGradient>
                        </Defs>
                        <Rect x={0} y={0} width={SCREEN_WIDTH} height={160} fill="url(#topSageGlow)" />
                    </Svg>
                </View>

                {/* Top Header Row: Back (if fromSettings) and Subtle Right Skip */}
                <View style={styles.topHeaderRow}>
                    {fromSettings ? (
                        <TouchableOpacity
                            onPress={() => navigation.goBack()}
                            style={styles.headerIconButton}
                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="arrow-back" size={22} color={colors.text} />
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.headerPlaceholder} />
                    )}

                    {currentIndex < 3 ? (
                        <TouchableOpacity
                            onPress={handleSkip}
                            style={styles.skipButton}
                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                            activeOpacity={0.7}
                        >
                            <Text style={[styles.skipButtonText, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                {isUrdu ? 'چھوڑیں' : 'Skip'}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.headerPlaceholder} />
                    )}
                </View>

                {/* Paged Full-Bleed Carousel */}
                <ScrollView
                    ref={scrollRef}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    onScroll={handleScroll}
                    scrollEventThrottle={16}
                    bounces={false}
                    style={styles.carouselScrollView}
                >
                    {/* SLIDE 1: Quran Reading */}
                    <View style={styles.slidePage}>
                        <View style={styles.illustrationWrapper}>
                            <IllustrationQuran size={210} />
                        </View>
                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu]}>
                            {isUrdu ? 'روزانہ تلاوتِ قرآن' : 'Read the Quran Daily'}
                        </Text>
                        <Text style={[styles.slideDescription, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu]}>
                            {isUrdu
                                ? 'خوبصورت اور آسان خطاطی کے ساتھ تلاوت کریں اور ترجمہ سمجھیں۔'
                                : 'Read with clear Arabic fonts, easy translations, and keep your place with simple bookmarks.'}
                        </Text>
                    </View>

                    {/* SLIDE 2: Timely Prayers & Qibla */}
                    <View style={styles.slidePage}>
                        <View style={styles.illustrationWrapper}>
                            <IllustrationQiblaPrayer size={210} />
                        </View>
                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu]}>
                            {isUrdu ? 'نماز کی پابندی' : 'Never Miss a Prayer'}
                        </Text>
                        <Text style={[styles.slideDescription, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu]}>
                            {isUrdu
                                ? 'اپنے شہر کے درست اوقات، بروقت اذان اور قبلہ رخ معلوم کریں۔'
                                : 'Get accurate prayer times for your city, listen to the Adhan, and find the Qibla easily.'}
                        </Text>
                    </View>

                    {/* SLIDE 3: Interactive Question 1 - Location for Prayer Times */}
                    <View style={styles.slidePage}>
                        <View style={styles.questionIllustrationWrapper}>
                            <IllustrationLocationCity size={130} />
                        </View>
                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu]}>
                            {isUrdu ? 'آپ کا شہر کون سا ہے؟' : 'Where are you located?'}
                        </Text>
                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu]}>
                            {isUrdu
                                ? 'درست اوقاتِ نماز کے لیے اپنا شہر منتخب کریں۔'
                                : 'We calculate exact prayer times and Qibla based on your city.'}
                        </Text>

                        {/* GPS Auto-detect Button */}
                        <TouchableOpacity
                            style={[
                                styles.gpsButton,
                                {
                                    borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(13, 92, 58, 0.2)',
                                    backgroundColor: isDark ? 'rgba(52, 211, 153, 0.08)' : 'rgba(13, 92, 58, 0.05)',
                                },
                            ]}
                            onPress={handleDetectLocation}
                            disabled={isDetectingLocation}
                            activeOpacity={0.7}
                        >
                            {isDetectingLocation ? (
                                <ActivityIndicator size="small" color="#0D5C3A" />
                            ) : (
                                <Ionicons name="navigate-outline" size={17} color="#0D5C3A" />
                            )}
                            <Text style={[styles.gpsButtonText, { color: '#0D5C3A', fontFamily: fonts.medium }]}>
                                {isUrdu ? 'موجودہ مقام حاصل کریں' : 'Use Current Location'}
                            </Text>
                        </TouchableOpacity>

                        {locationStatusMessage ? (
                            <Text style={[styles.locationStatusText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {locationStatusMessage}
                            </Text>
                        ) : null}

                        {/* City Pills Grid */}
                        <View style={styles.cityPillsGrid}>
                            {CITY_PRESETS.map((city) => {
                                const isSelected = selectedCity === city.id;
                                return (
                                    <TouchableOpacity
                                        key={city.id}
                                        style={[
                                            styles.cityPill,
                                            isSelected
                                                ? [styles.cityPillSelected, { backgroundColor: '#0D5C3A' }]
                                                : [styles.cityPillUnselected, { backgroundColor: isDark ? '#16251E' : '#FFFFFF', borderColor: isDark ? '#223629' : '#E5E7EB' }],
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setSelectedCity(city.id);
                                        }}
                                        activeOpacity={0.7}
                                    >
                                        <Text
                                            style={[
                                                styles.cityPillText,
                                                {
                                                    color: isSelected ? '#FFFFFF' : colors.text,
                                                    fontFamily: isSelected ? fonts.bold : fonts.medium,
                                                },
                                            ]}
                                        >
                                            {isUrdu ? city.nameUr : city.nameEn}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Custom City Text Input if "Other" is chosen */}
                        {selectedCity === 'Other' && (
                            <View style={[styles.customCityInputWrapper, { backgroundColor: isDark ? '#16251E' : '#FFFFFF', borderColor: isDark ? '#223629' : '#E5E7EB' }]}>
                                <Ionicons name="location-outline" size={18} color="#0D5C3A" style={{ marginRight: 8 }} />
                                <TextInput
                                    style={[styles.customCityInput, { color: colors.text, fontFamily: fonts.medium }]}
                                    placeholder={isUrdu ? 'اپنے شہر کا نام درج کریں (مثلاً فیصل آباد)' : 'Enter city name (e.g. Faisalabad)'}
                                    placeholderTextColor={colors.secondaryText}
                                    value={customCityText}
                                    onChangeText={setCustomCityText}
                                    autoCapitalize="words"
                                />
                            </View>
                        )}
                    </View>

                    {/* SLIDE 4: Interactive Question 2 - Main Focus & Prayer Alerts */}
                    <View style={styles.slidePage}>
                        <View style={styles.questionIllustrationWrapper}>
                            <IllustrationFocusAlerts size={130} />
                        </View>
                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu]}>
                            {isUrdu ? 'آپ کا بنیادی مقصد کیا ہے؟' : 'Personalize Your Routine'}
                        </Text>
                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu]}>
                            {isUrdu
                                ? 'اپنا ہدف اور نماز کے الرٹ کا طریقہ منتخب کریں۔'
                                : 'Choose what matters most to you right now.'}
                        </Text>

                        {/* Focus Options (3 Flat Clean Rows) */}
                        <View style={styles.focusOptionsContainer}>
                            {FOCUS_PRESETS.map((item) => {
                                const isSelected = selectedFocus === item.id;
                                return (
                                    <TouchableOpacity
                                        key={item.id}
                                        style={[
                                            styles.focusRow,
                                            isSelected
                                                ? [styles.focusRowSelected, { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.2)' : 'rgba(13, 92, 58, 0.06)' }]
                                                : [styles.focusRowUnselected, { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' }],
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setSelectedFocus(item.id);
                                        }}
                                        activeOpacity={0.7}
                                    >
                                        <View style={[styles.focusIconWrap, { backgroundColor: isSelected ? '#0D5C3A' : isDark ? '#223629' : '#F3F4F6' }]}>
                                            <Ionicons name={item.icon as any} size={18} color={isSelected ? '#FFFFFF' : colors.secondaryText} />
                                        </View>
                                        <Text style={[styles.focusRowText, { color: colors.text, fontFamily: isSelected ? fonts.bold : fonts.medium }]}>
                                            {isUrdu ? item.titleUr : item.titleEn}
                                        </Text>
                                        <Ionicons
                                            name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                                            size={20}
                                            color={isSelected ? '#0D5C3A' : colors.secondaryText}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Prayer Alerts Mode Selector */}
                        <View style={styles.alertModeSection}>
                            <Text style={[styles.alertModeHeading, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                {isUrdu ? 'نماز کے الرٹس' : 'Prayer Notifications'}
                            </Text>
                            <View style={styles.alertPillsRow}>
                                {ALERT_PRESETS.map((alert) => {
                                    const isSelected = selectedAlertMode === alert.id;
                                    return (
                                        <TouchableOpacity
                                            key={alert.id}
                                            style={[
                                                styles.alertPill,
                                                isSelected
                                                    ? [styles.alertPillSelected, { backgroundColor: '#0D5C3A' }]
                                                    : [styles.alertPillUnselected, { backgroundColor: isDark ? '#16251E' : '#FFFFFF', borderColor: isDark ? '#223629' : '#E5E7EB' }],
                                            ]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setSelectedAlertMode(alert.id);
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons
                                                name={alert.icon as any}
                                                size={14}
                                                color={isSelected ? '#FFFFFF' : colors.secondaryText}
                                                style={{ marginRight: 4 }}
                                            />
                                            <Text
                                                style={[
                                                    styles.alertPillText,
                                                    {
                                                        color: isSelected ? '#FFFFFF' : colors.text,
                                                        fontFamily: isSelected ? fonts.bold : fonts.medium,
                                                    },
                                                ]}
                                            >
                                                {isUrdu ? alert.labelUr : alert.labelEn}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>
                    </View>
                </ScrollView>

                {/* Bottom Controls: Minimal Dot Indicators and Pill CTA */}
                <View style={styles.bottomControls}>
                    {/* Minimal Dots */}
                    <View style={styles.dotsRow}>
                        {[0, 1, 2, 3].map((idx) => {
                            const isActive = currentIndex === idx;
                            return (
                                <View
                                    key={idx}
                                    style={[
                                        styles.dot,
                                        isActive
                                            ? [styles.activeDotPill, { backgroundColor: '#0D5C3A' }]
                                            : [styles.inactiveDot, { backgroundColor: isDark ? '#223629' : '#D1D5DB' }],
                                    ]}
                                />
                            );
                        })}
                    </View>

                    {/* Single Rounded Forest-Green Primary CTA Button */}
                    <TouchableOpacity
                        style={[styles.primaryButton, { backgroundColor: '#0D5C3A' }]}
                        onPress={handleNext}
                        activeOpacity={0.88}
                    >
                        <Text style={[styles.primaryButtonText, { fontFamily: fonts.bold }]}>
                            {currentIndex === 3
                                ? isUrdu
                                    ? 'شروع کریں'
                                    : 'Get Started'
                                : isUrdu
                                ? 'آگے'
                                : 'Next'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        </View>
    );
}

// =============================================================================
// STYLES (Studio Minimalist, Zero Boxed Containers, Generous Whitespace)
// =============================================================================

const styles = StyleSheet.create({
    fullCanvas: {
        flex: 1,
    },
    safeContainer: {
        flex: 1,
        justifyContent: 'space-between',
    },
    topAmbientGlow: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 160,
    },
    topHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        paddingTop: 8,
        height: 44,
        zIndex: 10,
    },
    headerIconButton: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerPlaceholder: {
        width: 38,
        height: 38,
    },
    skipButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    skipButtonText: {
        fontSize: 14.5,
        includeFontPadding: false,
    },
    carouselScrollView: {
        flex: 1,
    },
    slidePage: {
        width: SCREEN_WIDTH,
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
    },
    illustrationWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 26,
    },
    questionIllustrationWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
    },
    slideTitle: {
        fontSize: 22,
        textAlign: 'center',
        marginBottom: 8,
        includeFontPadding: false,
    },
    slideTitleUrdu: {
        fontSize: 21,
        lineHeight: 32,
    },
    slideDescription: {
        fontSize: 14.5,
        textAlign: 'center',
        lineHeight: 22,
        paddingHorizontal: 14,
        includeFontPadding: false,
    },
    slideDescriptionCompact: {
        fontSize: 13.5,
        textAlign: 'center',
        lineHeight: 20,
        paddingHorizontal: 14,
        marginBottom: 16,
        includeFontPadding: false,
    },
    slideDescriptionUrdu: {
        fontSize: 13,
        lineHeight: 22,
    },
    gpsButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 20,
        borderWidth: 1,
        gap: 6,
        marginBottom: 10,
    },
    gpsButtonText: {
        fontSize: 12.5,
        includeFontPadding: false,
    },
    locationStatusText: {
        fontSize: 12,
        marginBottom: 10,
        textAlign: 'center',
    },
    cityPillsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 8,
        maxWidth: 340,
    },
    cityPill: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
    },
    cityPillSelected: {
        borderColor: '#0D5C3A',
    },
    cityPillUnselected: {},
    cityPillText: {
        fontSize: 13,
        includeFontPadding: false,
    },
    customCityInputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        maxWidth: 320,
        height: 44,
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 12,
        marginTop: 12,
    },
    customCityInput: {
        flex: 1,
        fontSize: 13.5,
        paddingVertical: 0,
    },
    focusOptionsContainer: {
        width: '100%',
        maxWidth: 340,
        gap: 8,
        marginBottom: 14,
    },
    focusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 14,
        borderWidth: 1.2,
    },
    focusRowSelected: {},
    focusRowUnselected: {},
    focusIconWrap: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    focusRowText: {
        flex: 1,
        fontSize: 13.5,
        includeFontPadding: false,
    },
    alertModeSection: {
        width: '100%',
        maxWidth: 340,
        alignItems: 'center',
    },
    alertModeHeading: {
        fontSize: 12,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 8,
        includeFontPadding: false,
    },
    alertPillsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 6,
    },
    alertPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 16,
        borderWidth: 1,
    },
    alertPillSelected: {
        borderColor: '#0D5C3A',
    },
    alertPillUnselected: {},
    alertPillText: {
        fontSize: 11.5,
        includeFontPadding: false,
    },
    bottomControls: {
        paddingHorizontal: 28,
        paddingBottom: 20,
        alignItems: 'center',
    },
    dotsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        marginBottom: 20,
    },
    dot: {
        height: 7,
        borderRadius: 3.5,
    },
    inactiveDot: {
        width: 7,
    },
    activeDotPill: {
        width: 24,
    },
    primaryButton: {
        width: '100%',
        height: 52,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#0D5C3A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.22,
        shadowRadius: 8,
        elevation: 4,
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        includeFontPadding: false,
    },
});
