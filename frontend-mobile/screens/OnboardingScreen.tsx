import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Dimensions,
    ScrollView,
    TextInput,
    ActivityIndicator,
    NativeSyntheticEvent,
    NativeScrollEvent,
    Image,
    ImageSourcePropType,
    Animated,
    Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import Svg, {
    Defs,
    RadialGradient,
    Stop,
    Rect,
} from 'react-native-svg';

import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic, ArabicFontOption } from '../context/ArabicContext';
import { soundHapticService } from '../services/soundHapticsService';
import {
    savePerPrayerAlertModes,
    PrayerNotificationAlertMode,
} from '../services/prayerTimeService';
import { getQuranSettings, saveQuranSettings } from '../services/quranDataService';
import { refreshDefaultPrayerBasedAzkarReminders } from '../services/notificationService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TOTAL_SLIDES = 6;

// =============================================================================
// 3D STUDIO ONBOARDING VISUALS WITH SUBTLE FLOATING MOTION
// =============================================================================

const ONBOARDING_ICONS = {
    language: require('../assets/onboarding/slide1_language.png'),
    location: require('../assets/onboarding/slide2_location.png'),
    calculation: require('../assets/onboarding/slide3_calculation.png'),
    quran: require('../assets/onboarding/slide4_quran.png'),
    focus: require('../assets/onboarding/slide5_focus.png'),
    alerts: require('../assets/onboarding/slide6_alerts.png'),
};

interface Animated3DVisualProps {
    source: ImageSourcePropType;
    size?: number;
    isActive: boolean;
}

function Animated3DVisual({ source, size = 104, isActive }: Animated3DVisualProps) {
    const floatAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (!isActive) {
            floatAnim.stopAnimation();
            floatAnim.setValue(0);
            return;
        }

        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(floatAnim, {
                    toValue: 1,
                    duration: 2200,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(floatAnim, {
                    toValue: 0,
                    duration: 2200,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
            ])
        );
        loop.start();

        return () => loop.stop();
    }, [isActive, floatAnim]);

    const translateY = floatAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -6],
    });

    const scale = floatAnim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [1, 1.025, 1],
    });

    return (
        <Animated.View
            style={{
                width: size,
                height: size,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ translateY }, { scale }],
            }}
        >
            <Image
                source={source}
                style={{ width: size, height: size }}
                resizeMode="contain"
            />
        </Animated.View>
    );
}

// =============================================================================
// PRESETS & DATA
// =============================================================================

const PAKISTAN_CITY_IDS = new Set([
    'Rawalpindi',
    'Islamabad',
    'Lahore',
    'Karachi',
    'Peshawar',
    'Quetta',
    'Multan',
    'Faisalabad',
    'Sialkot',
    'Hyderabad',
    'Gujranwala',
]);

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

type CalcAuthorityId = 'karachi' | 'makkah' | 'isna' | 'mwl';
type JuristicMethodId = 'hanafi' | 'shafii';

const CALC_AUTHORITIES: {
    id: CalcAuthorityId;
    labelEn: string;
    labelUr: string;
    regionEn: string;
    regionUr: string;
}[] = [
    {
        id: 'karachi',
        labelEn: 'Karachi',
        labelUr: 'جامعۃ العلوم کراچی',
        regionEn: 'Pakistan & South Asia',
        regionUr: 'پاکستان و جنوبی ایشیا',
    },
    {
        id: 'makkah',
        labelEn: 'Umm al-Qura',
        labelUr: 'ام القریٰ (مکہ)',
        regionEn: 'Saudi Arabia & Gulf',
        regionUr: 'سعودی عرب و خلیج',
    },
    {
        id: 'isna',
        labelEn: 'ISNA',
        labelUr: 'اسنا (شمالی امریکہ)',
        regionEn: 'North America',
        regionUr: 'شمالی امریکہ',
    },
    {
        id: 'mwl',
        labelEn: 'MWL',
        labelUr: 'رابطہ عالم اسلامی',
        regionEn: 'Europe & Global',
        regionUr: 'یورپ و عالمی معیار',
    },
];

type ScriptPresetId = 'indopak' | 'madani';

const QURAN_SCRIPT_OPTIONS: {
    id: ScriptPresetId;
    titleEn: string;
    titleUr: string;
    descEn: string;
    descUr: string;
    fontFamily: ArabicFontOption;
    textStyle: 'indopak' | 'uthmani';
}[] = [
    {
        id: 'indopak',
        titleEn: 'Indo-Pak Script',
        titleUr: 'پاک و ہند رسم الخط',
        descEn: 'Familiar South Asian 16-Line Mushaf calligraphy',
        descUr: 'برصغیر کا معروف سلیم قرآن رسم الخط',
        fontFamily: 'PDMS_Saleem_Quran',
        textStyle: 'indopak',
    },
    {
        id: 'madani',
        titleEn: 'Madani Uthmani Script',
        titleUr: 'مدنی عثمانی رسم الخط',
        descEn: 'Authentic King Fahd Complex Uthmanic Mushaf script',
        descUr: 'مستند مجمع الملک فہد مدنی عثمانی رسم الخط',
        fontFamily: 'NooreHira',
        textStyle: 'uthmani',
    },
];

const FOCUS_PRESETS = [
    {
        id: 'prayers',
        titleEn: 'Daily Prayers',
        titleUr: 'روزانہ پانچوں نمازیں',
        descEn: 'Stay consistent with all 5 daily prayers and timely reminders.',
        descUr: 'پانچوں فرض نمازوں کی پابندی اور بروقت یاد دہانی۔',
        icon: 'time-outline',
    },
    {
        id: 'qaza',
        titleEn: 'Missed Qaza',
        titleUr: 'قضا نمازوں کا حساب',
        descEn: 'Track past missed prayers and make them up step by step.',
        descUr: 'چھوٹی ہوئی قضا نمازوں کا منظم حساب اور ادائیگی۔',
        icon: 'refresh-outline',
    },
    {
        id: 'quran_azkar',
        titleEn: 'Daily Quran & Azkar',
        titleUr: 'تلاوتِ قرآن اور اذکار',
        descEn: 'Build a daily habit of Quran reading and morning/evening Azkar.',
        descUr: 'روزانہ تلاوتِ قرآن اور صبح و شام کے مسنون اذکار۔',
        icon: 'book-outline',
    },
    {
        id: 'letters',
        titleEn: 'Letters to Allah',
        titleUr: 'رب سے سرگوشیاں (ڈائری)',
        descEn: 'Write quiet reflections, gratitude notes, and personal duas.',
        descUr: 'اپنے احساسات، شکر گزاری اور دعائیں سکون سے تحریر کریں۔',
        icon: 'journal-outline',
    },
];

const ALERT_PRESETS: {
    id: PrayerNotificationAlertMode;
    labelEn: string;
    labelUr: string;
    descEn: string;
    descUr: string;
    icon: string;
}[] = [
    {
        id: 'adhan',
        labelEn: 'Adhan Sound',
        labelUr: 'اذان الرٹ',
        descEn: 'Hear the call to prayer at each prayer time.',
        descUr: 'ہر نماز کے وقت پرسکون اذان کی آواز سنیں۔',
        icon: 'volume-high-outline',
    },
    {
        id: 'tone',
        labelEn: 'Standard Notification Tone',
        labelUr: 'معیاری نوٹیفکیشن ٹون',
        descEn: 'A short gentle chime when prayer time enters.',
        descUr: 'نماز کا وقت داخل ہونے پر موبائل کا ہلکا ٹون۔',
        icon: 'notifications-outline',
    },
    {
        id: 'silent',
        labelEn: 'Silent Banner',
        labelUr: 'خاموش بینر',
        descEn: 'Quiet visual notification without any sound.',
        descUr: 'بغیر آواز کے صرف اسکرین پر خاموش پیغام۔',
        icon: 'notifications-off-outline',
    },
    {
        id: 'off',
        labelEn: 'Off',
        labelUr: 'بند (دستی)',
        descEn: 'No alerts scheduled. View prayer times inside the app.',
        descUr: 'کوئی الرٹ نہیں، اوقات ایپ میں خود دیکھیں۔',
        icon: 'close-circle-outline',
    },
];

// =============================================================================
// MAIN COMPONENT (Bilingual 6-Slide Pre-Auth Setup)
// =============================================================================

export default function OnboardingScreen({ navigation, route }: any) {
    const { colors, isDark } = useTheme();
    const { language, setLanguage, isUrdu, fonts } = useLanguage();
    const { arabicFont, setArabicFont } = useArabic();

    const fromSettings = route?.params?.fromSettings === true;
    const [currentIndex, setCurrentIndex] = useState(0);
    const scrollRef = useRef<any>(null);

    // Slide 2: Location Setup (internal storage values always remain English keys)
    const [selectedCity, setSelectedCity] = useState('Rawalpindi');
    const [customCityText, setCustomCityText] = useState('');
    const [isDetectingLocation, setIsDetectingLocation] = useState(false);
    const [locationStatusMessage, setLocationStatusMessage] = useState('');

    // Slide 3: Juristic Method & Calculation Authority (smart default Hanafi + Karachi)
    const [asrMethod, setAsrMethod] = useState<JuristicMethodId>('hanafi');
    const [calcMethod, setCalcMethod] = useState<CalcAuthorityId>('karachi');
    const hasManuallySetCalcRef = useRef(false);

    // Slide 4: Quran Script Preview
    const [selectedScript, setSelectedScript] = useState<ScriptPresetId>('indopak');

    // Slide 5: Spiritual Focus (multi-select)
    const [selectedFocuses, setSelectedFocuses] = useState<string[]>([]);

    // Slide 6: Prayer Alerts
    const [selectedAlertMode, setSelectedAlertMode] = useState<PrayerNotificationAlertMode>('adhan');

    // Load saved preferences on mount (helpful when previewing from Settings)
    useEffect(() => {
        (async () => {
            try {
                const [savedCity, savedCalc, savedAsr, savedFocus, savedAlert] = await Promise.all([
                    AsyncStorage.getItem('prayerCity'),
                    AsyncStorage.getItem('prayerCalcMethod'),
                    AsyncStorage.getItem('asrJuristicMethod'),
                    AsyncStorage.getItem('userPrimaryFocus'),
                    AsyncStorage.getItem('prayerAlertMode'),
                ]);

                if (savedCity) {
                    const match = CITY_PRESETS.find((c) => c.nameEn.toLowerCase() === savedCity.toLowerCase());
                    if (match) {
                        setSelectedCity(match.id);
                    } else {
                        setSelectedCity('Other');
                        setCustomCityText(savedCity);
                    }
                }
                if (savedCalc === 'karachi' || savedCalc === 'makkah' || savedCalc === 'isna' || savedCalc === 'mwl') {
                    setCalcMethod(savedCalc);
                }
                if (savedAsr === 'hanafi' || savedAsr === 'shafii') {
                    setAsrMethod(savedAsr);
                }
                if (fromSettings && savedFocus) {
                    try {
                        const parsed = JSON.parse(savedFocus);
                        if (Array.isArray(parsed) && parsed.length > 0) {
                            setSelectedFocuses(parsed);
                        } else {
                            setSelectedFocuses([savedFocus]);
                        }
                    } catch {
                        setSelectedFocuses([savedFocus]);
                    }
                }
                if (savedAlert === 'adhan' || savedAlert === 'tone' || savedAlert === 'silent' || savedAlert === 'off') {
                    setSelectedAlertMode(savedAlert);
                }
            } catch {
                // Non-blocking
            }
        })();
    }, []);

    // Sync initial script preset with active ArabicContext font
    useEffect(() => {
        if (arabicFont === 'NooreHira' || arabicFont === 'AmiriQuran' || arabicFont === 'ScheherazadeNew') {
            setSelectedScript('madani');
        } else {
            setSelectedScript('indopak');
        }
    }, [arabicFont]);

    const applyRegionalDefaultsForCity = (cityName: string) => {
        const clean = cityName.trim().toLowerCase();
        const isPakistani = Array.from(PAKISTAN_CITY_IDS).some((c) => c.toLowerCase() === clean);
        if (isPakistani && !hasManuallySetCalcRef.current) {
            setAsrMethod('hanafi');
            setCalcMethod('karachi');
        }
    };

    const handleSelectLanguage = (lang: 'en' | 'ur') => {
        soundHapticService.triggerFeedback();
        setLanguage(lang);
    };

    const handleSelectCityPreset = (cityId: string) => {
        soundHapticService.triggerFeedback();
        setSelectedCity(cityId);
        if (cityId !== 'Other') {
            applyRegionalDefaultsForCity(cityId);
        }
    };

    const handleSelectScript = async (option: (typeof QURAN_SCRIPT_OPTIONS)[number]) => {
        soundHapticService.triggerFeedback();
        setSelectedScript(option.id);
        await setArabicFont(option.fontFamily);
        try {
            const currentSettings = await getQuranSettings();
            await saveQuranSettings({
                ...currentSettings,
                textStyle: option.textStyle,
            });
        } catch {
            // Non-blocking
        }
    };

    const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = event.nativeEvent.contentOffset.x;
        const index = Math.round(offsetX / SCREEN_WIDTH);
        if (index > 4 && selectedFocuses.length === 0) {
            scrollRef.current?.scrollTo({ x: 4 * SCREEN_WIDTH, animated: false });
            setCurrentIndex(4);
            return;
        }
        if (index !== currentIndex && index >= 0 && index < TOTAL_SLIDES) {
            setCurrentIndex(index);
        }
    };

    const needsFocus = currentIndex === 4 && selectedFocuses.length === 0;

    const handleNext = () => {
        if (needsFocus) return;
        soundHapticService.triggerFeedback();
        if (currentIndex < TOTAL_SLIDES - 1) {
            const nextIdx = currentIndex + 1;
            scrollRef.current?.scrollTo({ x: nextIdx * SCREEN_WIDTH, animated: true });
            setCurrentIndex(nextIdx);
        } else {
            handleComplete();
        }
    };

    const handlePrev = () => {
        soundHapticService.triggerFeedback();
        if (currentIndex > 0) {
            const prevIdx = currentIndex - 1;
            scrollRef.current?.scrollTo({ x: prevIdx * SCREEN_WIDTH, animated: true });
            setCurrentIndex(prevIdx);
        } else if (fromSettings) {
            navigation.goBack();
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
            let finalCity = selectedCity === 'Other' ? customCityText.trim() : selectedCity;
            if (!finalCity) {
                finalCity = 'Rawalpindi';
            }

            const chosenScriptObj =
                QURAN_SCRIPT_OPTIONS.find((s) => s.id === selectedScript) || QURAN_SCRIPT_OPTIONS[0];

            await AsyncStorage.multiSet([
                ['prayerCity', finalCity],
                ['prayerLocationCity', finalCity],
                ['userCity', finalCity],
                ['userSelectedCity', finalCity],
                ['prayerCalcMethod', calcMethod],
                ['calcMethod', calcMethod],
                ['asrJuristicMethod', asrMethod],
                ['asrMethod', asrMethod],
                ['madhab', asrMethod === 'hanafi' ? 'hanafi' : 'shafii'],
                ['userPrimaryFocus', JSON.stringify(selectedFocuses)],
                ['prayerAlertMode', selectedAlertMode],
                ['hasCompletedOnboarding', 'true'],
            ]);

            await setArabicFont(chosenScriptObj.fontFamily);
            const currentReaderSettings = await getQuranSettings();
            await saveQuranSettings({
                ...currentReaderSettings,
                textStyle: chosenScriptObj.textStyle,
            });

            await savePerPrayerAlertModes({
                fajr: selectedAlertMode,
                dhuhr: selectedAlertMode,
                asr: selectedAlertMode,
                maghrib: selectedAlertMode,
                isha: selectedAlertMode,
            });
            void refreshDefaultPrayerBasedAzkarReminders().catch(() => {});

        } catch {
            // Non-blocking fallback
        }

        if (fromSettings) {
            navigation.goBack();
        } else {
            navigation.replace('SignUp');
        }
    };

    const handleDetectLocation = async () => {
        soundHapticService.triggerFeedback();
        setIsDetectingLocation(true);
        setLocationStatusMessage(isUrdu ? 'مقام معلوم کیا جا رہا ہے...' : 'Detecting your city...');
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                setLocationStatusMessage(
                    isUrdu ? 'مقام کی اجازت نہیں ملی۔ نیچے سے شہر منتخب کریں۔' : 'Location permission denied. Please pick a city below.'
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
                applyRegionalDefaultsForCity(match.id);
            } else {
                setSelectedCity('Other');
                setCustomCityText(cleanCity);
                applyRegionalDefaultsForCity(cleanCity);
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

    const canvasBg = isDark ? '#0C130E' : '#F8FAF8';
    const isPakistanCity =
        selectedCity !== 'Other'
            ? PAKISTAN_CITY_IDS.has(selectedCity)
            : Array.from(PAKISTAN_CITY_IDS).some((c) => c.toLowerCase() === customCityText.trim().toLowerCase());
    const activeScriptOption =
        QURAN_SCRIPT_OPTIONS.find((s) => s.id === selectedScript) || QURAN_SCRIPT_OPTIONS[0];

    // Helper for clean Urdu typography without vertical clipping
    const urduTextAdjust = isUrdu ? { fontFamily: 'Dubai-W23', includeFontPadding: false, paddingVertical: 1 } : null;
    const activeAccentText = isDark ? '#34D399' : '#0D5C3A';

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

                {/* Top Header Row: Back (when on slide > 0 or fromSettings) and Subtle Right Skip */}
                <View style={styles.topHeaderRow}>
                    {currentIndex > 0 || fromSettings ? (
                        <TouchableOpacity
                            onPress={handlePrev}
                            style={styles.headerIconButton}
                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="arrow-back" size={22} color={colors.text} />
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.headerPlaceholder} />
                    )}

                    {currentIndex < TOTAL_SLIDES - 1 ? (
                        <TouchableOpacity
                            onPress={handleSkip}
                            style={styles.skipButton}
                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                            activeOpacity={0.7}
                        >
                            <Text style={[styles.skipButtonText, { color: colors.secondaryText, fontFamily: fonts.medium }, urduTextAdjust]}>
                                {isUrdu ? 'ابھی نہیں' : 'Skip'}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.headerPlaceholder} />
                    )}
                </View>

                {/* Paged Full-Bleed Carousel (6 Screens) */}
                <ScrollView
                    ref={scrollRef}
                    horizontal
                    pagingEnabled
                    disableIntervalMomentum
                    showsHorizontalScrollIndicator={false}
                    onMomentumScrollEnd={handleScroll}
                    bounces={false}
                    style={styles.carouselScrollView}
                >
                    {/* SLIDE 1: Language Selection & Greeting */}
                    <ScrollView
                        style={{ width: SCREEN_WIDTH }}
                        contentContainerStyle={styles.slideScrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.visualHeroWrap}>
                            <Animated3DVisual
                                source={ONBOARDING_ICONS.language}
                                size={130}
                                isActive={currentIndex === 0}
                            />
                        </View>

                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu, urduTextAdjust]}>
                            {isUrdu ? 'مائی دین ڈائری میں خوش آمدید' : 'Welcome to My Deen Diary'}
                        </Text>

                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu, urduTextAdjust]}>
                            {isUrdu
                                ? 'اپنی پسندیدہ زبان منتخب کریں تاکہ ہم ایپ کو آپ کے لیے آسان بنا سکیں۔'
                                : 'Select your preferred language to personalize your daily spiritual companion.'}
                        </Text>

                        <View style={styles.languageCardsContainer}>
                            <TouchableOpacity
                                style={[
                                    styles.languageCard,
                                    language === 'en'
                                        ? { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.22)' : 'rgba(13, 92, 58, 0.06)' }
                                        : { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' },
                                ]}
                                onPress={() => handleSelectLanguage('en')}
                                activeOpacity={0.75}
                            >
                                <View style={styles.languageTextCol}>
                                    <Text style={[styles.languageCardTitle, { color: colors.text, fontFamily: 'PlusJakartaSans_700Bold' }]}>
                                        English
                                    </Text>
                                    <Text style={[styles.languageCardSub, { color: colors.secondaryText, fontFamily: 'PlusJakartaSans_400Regular' }]}>
                                        Clear English interface & translations
                                    </Text>
                                </View>
                                <Ionicons
                                    name={language === 'en' ? 'checkmark-circle' : 'ellipse-outline'}
                                    size={22}
                                    color={language === 'en' ? '#0D5C3A' : colors.secondaryText}
                                />
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.languageCard,
                                    language === 'ur'
                                        ? { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.22)' : 'rgba(13, 92, 58, 0.06)' }
                                        : { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' },
                                ]}
                                onPress={() => handleSelectLanguage('ur')}
                                activeOpacity={0.75}
                            >
                                <View style={styles.languageTextCol}>
                                    <Text style={[styles.languageCardTitleUrdu, { color: colors.text, fontFamily: 'Dubai-Bold' }]}>
                                        اردو
                                    </Text>
                                    <Text style={[styles.languageCardSubUrdu, { color: colors.secondaryText, fontFamily: 'Dubai-W23' }]}>
                                        مکمل اردو انٹرفیس اور مستند تراجم
                                    </Text>
                                </View>
                                <Ionicons
                                    name={language === 'ur' ? 'checkmark-circle' : 'ellipse-outline'}
                                    size={22}
                                    color={language === 'ur' ? '#0D5C3A' : colors.secondaryText}
                                />
                            </TouchableOpacity>
                        </View>
                    </ScrollView>

                    {/* SLIDE 2: Location Setup */}
                    <ScrollView
                        style={{ width: SCREEN_WIDTH }}
                        contentContainerStyle={styles.slideScrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.visualCompactWrap}>
                            <Animated3DVisual
                                source={ONBOARDING_ICONS.location}
                                size={92}
                                isActive={currentIndex === 1}
                            />
                        </View>

                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu, urduTextAdjust]}>
                            {isUrdu ? 'آپ کا شہر کون سا ہے؟' : 'Where are you located?'}
                        </Text>

                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu, urduTextAdjust]}>
                            {isUrdu
                                ? 'نماز کے درست اوقات اور قبلہ رخ کے لیے اپنا شہر منتخب کریں۔'
                                : 'We calculate accurate daily prayer times and Qibla based on your city.'}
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
                                <Ionicons name="navigate-outline" size={16} color={isDark ? '#34D399' : '#0D5C3A'} />
                            )}
                            <Text style={[styles.gpsButtonText, { color: isDark ? '#34D399' : '#0D5C3A', fontFamily: fonts.medium }, urduTextAdjust]}>
                                {isUrdu ? 'موجودہ مقام حاصل کریں' : 'Use Current Location'}
                            </Text>
                        </TouchableOpacity>

                        {locationStatusMessage ? (
                            <Text style={[styles.locationStatusText, { color: colors.secondaryText, fontFamily: fonts.regular }, urduTextAdjust]}>
                                {locationStatusMessage}
                            </Text>
                        ) : null}

                        {/* City Pills Grid (Displays translated Urdu labels when isUrdu, stores English keys) */}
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
                                        onPress={() => handleSelectCityPreset(city.id)}
                                        activeOpacity={0.7}
                                    >
                                        <Text
                                            style={[
                                                styles.cityPillText,
                                                {
                                                    color: isSelected ? '#FFFFFF' : colors.text,
                                                    fontFamily: isSelected ? fonts.bold : fonts.medium,
                                                },
                                                isUrdu && { fontSize: 13.5, lineHeight: 20 },
                                                urduTextAdjust,
                                            ]}
                                        >
                                            {isUrdu ? city.nameUr : city.nameEn}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {selectedCity === 'Other' && (
                            <View style={[styles.customCityInputWrapper, { backgroundColor: isDark ? '#16251E' : '#FFFFFF', borderColor: isDark ? '#223629' : '#E5E7EB' }]}>
                                <Ionicons name="location-outline" size={17} color="#0D5C3A" style={{ marginRight: 8 }} />
                                <TextInput
                                    style={[styles.customCityInput, { color: colors.text, fontFamily: fonts.medium }, urduTextAdjust]}
                                    placeholder={isUrdu ? 'اپنے شہر کا نام درج کریں (مثلاً فیصل آباد)' : 'Enter city name (e.g. Faisalabad)'}
                                    placeholderTextColor={colors.secondaryText}
                                    value={customCityText}
                                    onChangeText={(txt) => {
                                        setCustomCityText(txt);
                                        applyRegionalDefaultsForCity(txt);
                                    }}
                                    autoCapitalize="words"
                                />
                            </View>
                        )}
                    </ScrollView>

                    {/* SLIDE 3: Juristic Method & Calculation Authority */}
                    <ScrollView
                        style={{ width: SCREEN_WIDTH }}
                        contentContainerStyle={styles.slideScrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.visualCompactWrap}>
                            <Animated3DVisual
                                source={ONBOARDING_ICONS.calculation}
                                size={88}
                                isActive={currentIndex === 2}
                            />
                        </View>

                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu, urduTextAdjust]}>
                            {isUrdu ? 'فقہی مسلک اور طریقۂ حساب' : 'Prayer Calculation & Fiqh'}
                        </Text>

                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu, urduTextAdjust]}>
                            {isUrdu
                                ? 'یہ انتخاب عصر کے وقت اور قضا میں وتر کی حیثیت طے کرتا ہے۔'
                                : 'This sets your Asr timing and whether Witr is marked optional in Qaza.'}
                        </Text>

                        {isPakistanCity && (
                            <View style={[styles.regionalPillHint, { backgroundColor: isDark ? 'rgba(52, 211, 153, 0.1)' : '#ECFDF5' }]}>
                                <Ionicons name="checkmark-circle-outline" size={14} color={isDark ? '#34D399' : '#0D5C3A'} />
                                <Text style={[styles.regionalPillText, { color: isDark ? '#34D399' : '#0D5C3A', fontFamily: fonts.medium }, urduTextAdjust]}>
                                    {isUrdu
                                        ? 'پاکستان کے لیے موزوں: حنفی اور جامعۃ العلوم کراچی'
                                        : 'Recommended for your city: Hanafi & Karachi'}
                                </Text>
                            </View>
                        )}

                        {/* Juristic Method (Asr & Witr) */}
                        <View style={styles.sectionBlockContainer}>
                            <Text style={[styles.subSectionLabel, { color: colors.secondaryText, fontFamily: fonts.semiBold }, urduTextAdjust]}>
                                {isUrdu ? 'فقہی مسلک (عصر اور وتر)' : 'JURISTIC METHOD (ASR & WITR)'}
                            </Text>
                            <View style={styles.twoColRow}>
                                <TouchableOpacity
                                    style={[
                                        styles.methodSelectCard,
                                        asrMethod === 'hanafi'
                                            ? { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.22)' : 'rgba(13, 92, 58, 0.06)' }
                                            : { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' },
                                    ]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        hasManuallySetCalcRef.current = true;
                                        setAsrMethod('hanafi');
                                    }}
                                    activeOpacity={0.75}
                                >
                                    <Text style={[styles.methodCardTitle, { color: asrMethod === 'hanafi' ? activeAccentText : colors.text, fontFamily: fonts.bold }, urduTextAdjust]}>
                                        {isUrdu ? 'حنفی' : 'Hanafi'}
                                    </Text>
                                    <Text style={[styles.methodCardSub, { color: colors.secondaryText, fontFamily: fonts.regular }, urduTextAdjust]}>
                                        {isUrdu ? 'وتر واجب، عصر دو مثل' : 'Witr Wajib, later Asr'}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[
                                        styles.methodSelectCard,
                                        asrMethod === 'shafii'
                                            ? { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.22)' : 'rgba(13, 92, 58, 0.06)' }
                                            : { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' },
                                    ]}
                                    onPress={() => {
                                        soundHapticService.triggerFeedback();
                                        hasManuallySetCalcRef.current = true;
                                        setAsrMethod('shafii');
                                    }}
                                    activeOpacity={0.75}
                                >
                                    <Text style={[styles.methodCardTitle, { color: asrMethod === 'shafii' ? activeAccentText : colors.text, fontFamily: fonts.bold }, urduTextAdjust]}>
                                        {isUrdu ? 'شافعی / مالکی / حنبلی' : "Shafi'i / Maliki / Hanbali"}
                                    </Text>
                                    <Text style={[styles.methodCardSub, { color: colors.secondaryText, fontFamily: fonts.regular }, urduTextAdjust]}>
                                        {isUrdu ? 'وتر سنت، عصر ایک مثل' : 'Witr optional in Qaza'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Calculation Authority */}
                        <View style={styles.sectionBlockContainer}>
                            <Text style={[styles.subSectionLabel, { color: colors.secondaryText, fontFamily: fonts.semiBold }, urduTextAdjust]}>
                                {isUrdu ? 'حساب کا ادارہ (Authority)' : 'CALCULATION AUTHORITY'}
                            </Text>
                            <View style={styles.authorityGrid}>
                                {CALC_AUTHORITIES.map((auth) => {
                                    const isSelected = calcMethod === auth.id;
                                    return (
                                        <TouchableOpacity
                                            key={auth.id}
                                            style={[
                                                styles.authorityPill,
                                                isSelected
                                                    ? { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.22)' : 'rgba(13, 92, 58, 0.06)' }
                                                    : { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' },
                                            ]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                hasManuallySetCalcRef.current = true;
                                                setCalcMethod(auth.id);
                                            }}
                                            activeOpacity={0.75}
                                        >
                                            <Text style={[styles.authorityTitle, { color: isSelected ? activeAccentText : colors.text, fontFamily: isSelected ? fonts.bold : fonts.semiBold }, urduTextAdjust]} numberOfLines={1}>
                                                {isUrdu ? auth.labelUr : auth.labelEn}
                                            </Text>
                                            <Text style={[styles.authoritySub, { color: colors.secondaryText, fontFamily: fonts.regular }, urduTextAdjust]} numberOfLines={1}>
                                                {isUrdu ? auth.regionUr : auth.regionEn}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>
                    </ScrollView>

                    {/* SLIDE 4: Quran Script Preview */}
                    <ScrollView
                        style={{ width: SCREEN_WIDTH }}
                        contentContainerStyle={styles.slideScrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.visualCompactWrap}>
                            <Animated3DVisual
                                source={ONBOARDING_ICONS.quran}
                                size={88}
                                isActive={currentIndex === 3}
                            />
                        </View>

                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu, urduTextAdjust]}>
                            {isUrdu ? 'قرآنی رسم الخط منتخب کریں' : 'Choose Your Quran Script'}
                        </Text>

                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu, urduTextAdjust]}>
                            {isUrdu
                                ? 'تلاوت کے لیے اپنا پسندیدہ خط منتخب کریں۔ لائیو نمونہ نیچے دیکھیں۔'
                                : 'Pick the Quran reading style you read best. Preview updates live below.'}
                        </Text>

                        {/* Live Bismillah Script Preview */}
                        <View
                            style={[
                                styles.scriptPreviewBox,
                                {
                                    backgroundColor: isDark ? '#132018' : '#FFFFFF',
                                    borderColor: isDark ? '#243B2E' : 'rgba(13, 92, 58, 0.14)',
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.scriptPreviewArabic,
                                    {
                                        color: colors.text,
                                        fontFamily: activeScriptOption.fontFamily,
                                    },
                                ]}
                            >
                                بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
                            </Text>
                        </View>

                        {/* 3 Script Options */}
                        <View style={styles.focusOptionsContainer}>
                            {QURAN_SCRIPT_OPTIONS.map((opt) => {
                                const isSelected = selectedScript === opt.id;
                                return (
                                    <TouchableOpacity
                                        key={opt.id}
                                        style={[
                                            styles.focusRow,
                                            isSelected
                                                ? { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.2)' : 'rgba(13, 92, 58, 0.06)' }
                                                : { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' },
                                        ]}
                                        onPress={() => handleSelectScript(opt)}
                                        activeOpacity={0.75}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.focusRowText, { color: colors.text, fontFamily: isSelected ? fonts.bold : fonts.semiBold }, urduTextAdjust]}>
                                                {isUrdu ? opt.titleUr : opt.titleEn}
                                            </Text>
                                            <Text style={[styles.focusRowSub, { color: colors.secondaryText, fontFamily: fonts.regular }, urduTextAdjust]} numberOfLines={1}>
                                                {isUrdu ? opt.descUr : opt.descEn}
                                            </Text>
                                        </View>
                                        <Ionicons
                                            name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                                            size={20}
                                            color={isSelected ? '#0D5C3A' : colors.secondaryText}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </ScrollView>

                    {/* SLIDE 5: Spiritual Focus */}
                    <ScrollView
                        style={{ width: SCREEN_WIDTH }}
                        contentContainerStyle={styles.slideScrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.visualCompactWrap}>
                            <Animated3DVisual
                                source={ONBOARDING_ICONS.focus}
                                size={90}
                                isActive={currentIndex === 4}
                            />
                        </View>

                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu, urduTextAdjust]}>
                            {isUrdu ? 'آپ کا بنیادی ہدف کیا ہے؟' : 'What matters most right now?'}
                        </Text>

                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu, urduTextAdjust]}>
                            {isUrdu
                                ? 'اپنے ایک یا زیادہ اہداف منتخب کریں تاکہ ہم آپ کے روزانہ معمول کو بہتر بنا سکیں۔'
                                : 'Choose one or more goals so we can tailor your daily spiritual routine.'}
                        </Text>

                        <View style={styles.focusOptionsContainer}>
                            {FOCUS_PRESETS.map((item) => {
                                const isSelected = selectedFocuses.includes(item.id);
                                return (
                                    <TouchableOpacity
                                        key={item.id}
                                        style={[
                                            styles.focusRow,
                                            isSelected
                                                ? { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.2)' : 'rgba(13, 92, 58, 0.06)' }
                                                : { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' },
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setSelectedFocuses((prev) => {
                                                if (prev.includes(item.id)) {
                                                    return prev.filter((f) => f !== item.id);
                                                }
                                                return [...prev, item.id];
                                            });
                                        }}
                                        activeOpacity={0.7}
                                    >
                                        <View style={[styles.focusIconWrap, { backgroundColor: isSelected ? '#0D5C3A' : isDark ? '#223629' : '#F3F4F6' }]}>
                                            <Ionicons name={item.icon as any} size={17} color={isSelected ? '#FFFFFF' : colors.secondaryText} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.focusRowText, { color: colors.text, fontFamily: isSelected ? fonts.bold : fonts.semiBold }, urduTextAdjust]}>
                                                {isUrdu ? item.titleUr : item.titleEn}
                                            </Text>
                                            <Text style={[styles.focusRowSub, { color: colors.secondaryText, fontFamily: fonts.regular }, urduTextAdjust]} numberOfLines={1}>
                                                {isUrdu ? item.descUr : item.descEn}
                                            </Text>
                                        </View>
                                        <Ionicons
                                            name={isSelected ? 'checkbox' : 'square-outline'}
                                            size={20}
                                            color={isSelected ? (isDark ? '#34D399' : '#0D5C3A') : colors.secondaryText}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </ScrollView>

                    {/* SLIDE 6: Prayer Alerts Setup */}
                    <ScrollView
                        style={{ width: SCREEN_WIDTH }}
                        contentContainerStyle={styles.slideScrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={styles.visualCompactWrap}>
                            <Animated3DVisual
                                source={ONBOARDING_ICONS.alerts}
                                size={90}
                                isActive={currentIndex === 5}
                            />
                        </View>

                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu, urduTextAdjust]}>
                            {isUrdu ? 'اذان اور نماز کے الرٹس' : 'Never Miss a Prayer'}
                        </Text>

                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu, urduTextAdjust]}>
                            {isUrdu
                                ? 'نماز کے اوقات میں یاد دہانی کا پسندیدہ طریقہ منتخب کریں۔'
                                : 'Choose how you would like to be reminded when it is time to pray.'}
                        </Text>

                        <View style={styles.alertOptionsContainer}>
                            {ALERT_PRESETS.map((alert) => {
                                const isSelected = selectedAlertMode === alert.id;
                                return (
                                    <TouchableOpacity
                                        key={alert.id}
                                        style={[
                                            styles.alertOptionCard,
                                            isSelected
                                                ? { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.2)' : 'rgba(13, 92, 58, 0.06)' }
                                                : { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' },
                                        ]}
                                        onPress={() => {
                                            soundHapticService.triggerFeedback();
                                            setSelectedAlertMode(alert.id);
                                        }}
                                        activeOpacity={0.75}
                                    >
                                        <View style={[styles.alertIconCircle, { backgroundColor: isSelected ? '#0D5C3A' : isDark ? '#223629' : '#F3F4F6' }]}>
                                            <Ionicons name={alert.icon as any} size={17} color={isSelected ? '#FFFFFF' : colors.secondaryText} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.alertCardTitle, { color: colors.text, fontFamily: isSelected ? fonts.bold : fonts.semiBold }, urduTextAdjust]}>
                                                {isUrdu ? alert.labelUr : alert.labelEn}
                                            </Text>
                                            <Text style={[styles.alertCardSub, { color: colors.secondaryText, fontFamily: fonts.regular }, urduTextAdjust]} numberOfLines={1}>
                                                {isUrdu ? alert.descUr : alert.descEn}
                                            </Text>
                                        </View>
                                        <Ionicons
                                            name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                                            size={20}
                                            color={isSelected ? '#0D5C3A' : colors.secondaryText}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </ScrollView>
                </ScrollView>

                {/* Bottom Controls: 6 Minimal Dots and Pill CTA */}
                <View style={styles.bottomControls}>
                    <View style={styles.dotsRow}>
                        {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => {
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
                    {(() => {
                        const isFocusSlideDisabled = needsFocus;
                        return (
                            <TouchableOpacity
                                style={[styles.primaryButton, { backgroundColor: '#0D5C3A', opacity: isFocusSlideDisabled ? 0.45 : 1 }]}
                                onPress={handleNext}
                                disabled={isFocusSlideDisabled}
                                activeOpacity={0.88}
                            >
                        <Text style={[styles.primaryButtonText, { fontFamily: fonts.bold }, urduTextAdjust]}>
                            {currentIndex === TOTAL_SLIDES - 1
                                ? isUrdu
                                    ? 'شروع کریں'
                                    : 'Get Started'
                                : isUrdu
                                ? 'آگے'
                                : 'Next'}
                        </Text>
                    </TouchableOpacity>
                        );
                    })()}
                </View>
            </SafeAreaView>
        </View>
    );
}

// =============================================================================
// STYLES (Clean Borderless Minimalist Canvas, Bilingual Safe Typography)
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
    slideScrollContent: {
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 26,
        paddingVertical: 8,
    },
    visualHeroWrap: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 2,
    },
    visualCompactWrap: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    bismillahHeader: {
        fontSize: 25,
        lineHeight: 46,
        paddingVertical: 2,
        textAlign: 'center',
        marginBottom: 6,
    },
    slideTitle: {
        fontSize: 22,
        textAlign: 'center',
        marginBottom: 6,
        includeFontPadding: false,
    },
    slideTitleUrdu: {
        fontSize: 21,
        lineHeight: 33,
    },
    slideDescriptionCompact: {
        fontSize: 13.5,
        textAlign: 'center',
        lineHeight: 20,
        paddingHorizontal: 12,
        marginBottom: 14,
        includeFontPadding: false,
    },
    slideDescriptionUrdu: {
        fontSize: 13.5,
        lineHeight: 24,
    },
    languageCardsContainer: {
        width: '100%',
        maxWidth: 340,
        gap: 10,
    },
    languageCard: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderRadius: 16,
        borderWidth: 1.5,
    },
    languageTextCol: {
        flex: 1,
        paddingRight: 10,
    },
    languageCardTitle: {
        fontSize: 16,
        includeFontPadding: false,
    },
    languageCardSub: {
        fontSize: 12,
        marginTop: 2,
        includeFontPadding: false,
    },
    languageCardTitleUrdu: {
        fontSize: 18,
        lineHeight: 28,
        textAlign: 'left',
        includeFontPadding: false,
    },
    languageCardSubUrdu: {
        fontSize: 12.5,
        lineHeight: 20,
        textAlign: 'left',
        includeFontPadding: false,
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
        height: 42,
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 12,
        marginTop: 10,
    },
    customCityInput: {
        flex: 1,
        fontSize: 13.5,
        paddingVertical: 0,
    },
    regionalPillHint: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 16,
        marginBottom: 12,
    },
    regionalPillText: {
        fontSize: 11.5,
        includeFontPadding: false,
    },
    sectionBlockContainer: {
        width: '100%',
        maxWidth: 344,
        marginBottom: 12,
    },
    subSectionLabel: {
        fontSize: 11,
        letterSpacing: 0.6,
        marginBottom: 6,
        textAlign: 'center',
        includeFontPadding: false,
    },
    twoColRow: {
        flexDirection: 'row',
        gap: 8,
    },
    methodSelectCard: {
        flex: 1,
        paddingHorizontal: 10,
        paddingVertical: 10,
        borderRadius: 14,
        borderWidth: 1.3,
        alignItems: 'center',
    },
    methodCardTitle: {
        fontSize: 13,
        textAlign: 'center',
        includeFontPadding: false,
    },
    methodCardSub: {
        fontSize: 11,
        textAlign: 'center',
        marginTop: 2,
        includeFontPadding: false,
    },
    authorityGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 8,
    },
    authorityPill: {
        width: '48.5%',
        paddingHorizontal: 10,
        paddingVertical: 9,
        borderRadius: 14,
        borderWidth: 1.3,
        alignItems: 'center',
    },
    authorityTitle: {
        fontSize: 13,
        includeFontPadding: false,
    },
    authoritySub: {
        fontSize: 11,
        marginTop: 2,
        includeFontPadding: false,
    },
    scriptPreviewBox: {
        width: '100%',
        maxWidth: 340,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    scriptPreviewArabic: {
        fontSize: 25,
        lineHeight: 46,
        textAlign: 'center',
        writingDirection: 'rtl',
    },
    focusOptionsContainer: {
        width: '100%',
        maxWidth: 340,
        gap: 8,
    },
    focusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 14,
        borderWidth: 1.2,
    },
    focusIconWrap: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    focusRowText: {
        fontSize: 13.5,
        includeFontPadding: false,
    },
    focusRowSub: {
        fontSize: 11.5,
        marginTop: 1,
        includeFontPadding: false,
    },
    alertOptionsContainer: {
        width: '100%',
        maxWidth: 340,
        gap: 8,
    },
    alertOptionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 14,
        borderWidth: 1.2,
    },
    alertIconCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    alertCardTitle: {
        fontSize: 13.5,
        includeFontPadding: false,
    },
    alertCardSub: {
        fontSize: 11.5,
        marginTop: 1,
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
        marginBottom: 16,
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
