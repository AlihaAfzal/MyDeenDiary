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
import { soundHapticService } from '../services/soundHapticsService';
import {
    savePerPrayerAlertModes,
    PrayerNotificationAlertMode,
} from '../services/prayerTimeService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// =============================================================================
// MINIMAL SERENE ONBOARDING VISUAL BADGES (Clean Vector Glyphs in Soft Emblem)
// =============================================================================

interface OnboardingVisualBadgeProps {
    icon: keyof typeof Ionicons.glyphMap;
    size?: number;
    isDark?: boolean;
}

function OnboardingVisualBadge({
    icon,
    size = 130,
    isDark = false,
}: OnboardingVisualBadgeProps) {
    const outerSize = size;
    const innerSize = Math.round(size * 0.74);
    const iconSize = Math.round(size * 0.38);

    return (
        <View
            style={{
                width: outerSize,
                height: outerSize,
                borderRadius: outerSize / 2,
                backgroundColor: isDark ? 'rgba(13, 92, 58, 0.22)' : 'rgba(13, 92, 58, 0.06)',
                borderWidth: 1.5,
                borderColor: isDark ? 'rgba(52, 211, 153, 0.25)' : 'rgba(13, 92, 58, 0.14)',
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <View
                style={{
                    width: innerSize,
                    height: innerSize,
                    borderRadius: innerSize / 2,
                    backgroundColor: isDark ? '#14231B' : '#FFFFFF',
                    borderWidth: 1,
                    borderColor: isDark ? '#23392D' : 'rgba(13, 92, 58, 0.12)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: '#0D5C3A',
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: isDark ? 0.2 : 0.06,
                    shadowRadius: 6,
                    elevation: 2,
                }}
            >
                <Ionicons
                    name={icon}
                    size={iconSize}
                    color={isDark ? '#34D399' : '#0D5C3A'}
                />
            </View>
        </View>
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
        descEn: 'Timely reminders and habit tracking for all 5 daily prayers.',
        descUr: 'پانچوں نمازوں کے بروقت الرٹس اور حاضری کا ریکارڈ۔',
        icon: 'time-outline',
    },
    {
        id: 'qaza',
        titleEn: 'Make up missed Qaza',
        titleUr: 'چھوٹی ہوئی قضا نمازیں ادا کرنا',
        descEn: 'Easily calculate past missed prayers and systematically recover your debt.',
        descUr: 'گزشتہ سالوں کی قضا کا آسان حساب اور باقاعدہ ادائیگی۔',
        icon: 'refresh-outline',
    },
    {
        id: 'quran_azkar',
        titleEn: 'Read Quran and Azkar daily',
        titleUr: 'روزانہ تلاوتِ قرآن اور مسنون اذکار',
        descEn: 'Build a continuous reading habit with morning and evening remembrances.',
        descUr: 'خوبصورت خط میں روزمرہ تلاوت اور مسنون دعاؤں کا معمول۔',
        icon: 'book-outline',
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
        descEn: 'Hear the beautiful call to prayer at each prayer time.',
        descUr: 'ہر نماز کے وقت پرسکون اور مستند اذان کی آواز سنیں۔',
        icon: 'volume-high-outline',
    },
    {
        id: 'tone',
        labelEn: 'Standard Notification Tone',
        labelUr: 'موبائل رنگ ٹون',
        descEn: 'A short gentle chime on your device when prayer enters.',
        descUr: 'نماز کے وقت آپ کے موبائل کا معیاری نوٹیفکیشن ٹون۔',
        icon: 'notifications-outline',
    },
    {
        id: 'silent',
        labelEn: 'Silent Banner',
        labelUr: 'خاموش بینر',
        descEn: 'A quiet visual notification banner on your screen without sound.',
        descUr: 'اسکرین پر پرسکون بینر بغیر کسی آواز یا خلل کے۔',
        icon: 'notifications-off-outline',
    },
    {
        id: 'off',
        labelEn: 'Off (Manual)',
        labelUr: 'الرٹس بند (دستی)',
        descEn: 'No alerts scheduled. Check prayer times manually inside the app.',
        descUr: 'الرٹ موصول نہیں ہوں گے، اوقات ایپ سے خود دیکھیں۔',
        icon: 'close-circle-outline',
    },
];

// =============================================================================
// MAIN COMPONENT (5 Well-Paced Screens)
// =============================================================================

export default function OnboardingScreen({ navigation, route }: any) {
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();

    const fromSettings = route?.params?.fromSettings === true;
    const [currentIndex, setCurrentIndex] = useState(0);
    const scrollRef = useRef<any>(null);

    // Question 1: Location Setup
    const [selectedCity, setSelectedCity] = useState('Rawalpindi');
    const [customCityText, setCustomCityText] = useState('');
    const [isDetectingLocation, setIsDetectingLocation] = useState(false);
    const [locationStatusMessage, setLocationStatusMessage] = useState('');

    // Question 2: Primary Focus
    const [selectedFocus, setSelectedFocus] = useState('prayers');

    // Question 3: Dedicated Notification & Adhan Setup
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
        if (index !== currentIndex && index >= 0 && index < 5) {
            setCurrentIndex(index);
        }
    };

    const handleNext = () => {
        soundHapticService.triggerFeedback();
        if (currentIndex < 4) {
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
            let finalCity = selectedCity === 'Other' ? customCityText.trim() : selectedCity;
            if (!finalCity) {
                finalCity = 'Rawalpindi';
            }

            await AsyncStorage.multiSet([
                ['prayerCity', finalCity],
                ['prayerLocationCity', finalCity],
                ['userCity', finalCity],
                ['userSelectedCity', finalCity],
                ['userPrimaryFocus', selectedFocus],
                ['prayerAlertMode', selectedAlertMode],
                ['hasCompletedOnboarding', 'true'],
            ]);

            await savePerPrayerAlertModes({
                fajr: selectedAlertMode,
                dhuhr: selectedAlertMode,
                asr: selectedAlertMode,
                maghrib: selectedAlertMode,
                isha: selectedAlertMode,
            });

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

                    {currentIndex < 4 ? (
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

                {/* Paged Full-Bleed Carousel (5 Screens) */}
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
                    {/* SCREEN 1: Warm Welcome & Mission */}
                    <View style={styles.slidePage}>
                        <View style={styles.illustrationWrapper}>
                            <OnboardingVisualBadge icon="book-outline" size={130} isDark={isDark} />
                        </View>
                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu]}>
                            {isUrdu ? 'مائی دین ڈائری میں خوش آمدید' : 'Welcome to My Deen Diary'}
                        </Text>
                        <Text style={[styles.slideDescription, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu]}>
                            {isUrdu
                                ? 'ایک سادہ اور پرسکون ذاتی جگہ، جہاں آپ روزانہ نمازوں کی پابندی، تلاوتِ قرآن اور اپنے ایمان کی حفاظت کر سکتے ہیں۔'
                                : 'A simple, private space to build daily prayer consistency, read the Quran, and nurture your faith every day.'}
                        </Text>
                    </View>

                    {/* SCREEN 2: Core Daily Tools Overview */}
                    <View style={styles.slidePage}>
                        <View style={styles.illustrationWrapper}>
                            <OnboardingVisualBadge icon="grid-outline" size={130} isDark={isDark} />
                        </View>
                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu]}>
                            {isUrdu ? 'تمام دینی معمولات ایک جگہ' : 'Everything in One Place'}
                        </Text>
                        <Text style={[styles.slideDescription, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu]}>
                            {isUrdu
                                ? 'پانچوں فرض نمازیں، مکمل آف لائن قرآن مجید، مسنون اذکار، ڈیجیٹل تسبیح، قبلہ رخ اور قضا نمازوں کا خودکار حساب۔'
                                : 'Daily prayer checklist, offline Quran with clear fonts, morning and evening Azkar, digital Tasbih, Qibla compass, and Qaza tracking.'}
                        </Text>
                    </View>

                    {/* SCREEN 3: Interactive Location Setup */}
                    <View style={styles.slidePage}>
                        <View style={styles.questionIllustrationWrapper}>
                            <OnboardingVisualBadge icon="location-outline" size={100} isDark={isDark} />
                        </View>
                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu]}>
                            {isUrdu ? 'آپ کا شہر کون سا ہے؟' : 'Where are you located?'}
                        </Text>
                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu]}>
                            {isUrdu
                                ? 'درست فلکیاتی اوقات اور قبلہ رخ کے لیے اپنا شہر منتخب کریں۔'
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
                                <Ionicons name="navigate-outline" size={16} color="#0D5C3A" />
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

                        {selectedCity === 'Other' && (
                            <View style={[styles.customCityInputWrapper, { backgroundColor: isDark ? '#16251E' : '#FFFFFF', borderColor: isDark ? '#223629' : '#E5E7EB' }]}>
                                <Ionicons name="location-outline" size={17} color="#0D5C3A" style={{ marginRight: 8 }} />
                                <TextInput
                                    style={[styles.customCityInput, { color: colors.text, fontFamily: fonts.medium }]}
                                    placeholder={isUrdu ? 'اپنے شہر کا نام درج کریں' : 'Enter city name (e.g. Faisalabad)'}
                                    placeholderTextColor={colors.secondaryText}
                                    value={customCityText}
                                    onChangeText={setCustomCityText}
                                    autoCapitalize="words"
                                />
                            </View>
                        )}
                    </View>

                    {/* SCREEN 4: Interactive Main Focus */}
                    <View style={styles.slidePage}>
                        <View style={styles.questionIllustrationWrapper}>
                            <OnboardingVisualBadge icon="compass-outline" size={100} isDark={isDark} />
                        </View>
                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu]}>
                            {isUrdu ? 'آپ کا بنیادی ہدف کیا ہے؟' : 'What matters most right now?'}
                        </Text>
                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu]}>
                            {isUrdu
                                ? 'اپنا مقصد منتخب کریں تاکہ ہم آپ کے معمول کو بہتر بنا سکیں۔'
                                : 'Choose your primary goal so we can tailor your daily experience.'}
                        </Text>

                        {/* Focus Options */}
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
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.focusRowText, { color: colors.text, fontFamily: isSelected ? fonts.bold : fonts.semiBold }]}>
                                                {isUrdu ? item.titleUr : item.titleEn}
                                            </Text>
                                            <Text style={[styles.focusRowSub, { color: colors.secondaryText, fontFamily: fonts.regular }]} numberOfLines={1}>
                                                {isUrdu ? item.descUr : item.descEn}
                                            </Text>
                                        </View>
                                        <Ionicons
                                            name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                                            size={20}
                                            color={isSelected ? '#0D5C3A' : colors.secondaryText}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    {/* SCREEN 5: Dedicated Notification & Adhan Alerts */}
                    <View style={styles.slidePage}>
                        <View style={styles.questionIllustrationWrapper}>
                            <OnboardingVisualBadge icon="notifications-outline" size={100} isDark={isDark} />
                        </View>
                        <Text style={[styles.slideTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && styles.slideTitleUrdu]}>
                            {isUrdu ? 'اذان اور نماز کے الرٹس' : 'Never Miss a Prayer'}
                        </Text>
                        <Text style={[styles.slideDescriptionCompact, { color: colors.secondaryText, fontFamily: fonts.regular }, isUrdu && styles.slideDescriptionUrdu]}>
                            {isUrdu
                                ? 'نماز کے اوقات میں یاد دہانی کا پسندیدہ طریقہ منتخب کریں۔'
                                : 'Choose how you would like to be reminded when it is time to pray.'}
                        </Text>

                        {/* Dedicated 4 Alert Options */}
                        <View style={styles.alertOptionsContainer}>
                            {ALERT_PRESETS.map((alert) => {
                                const isSelected = selectedAlertMode === alert.id;
                                return (
                                    <TouchableOpacity
                                        key={alert.id}
                                        style={[
                                            styles.alertOptionCard,
                                            isSelected
                                                ? [styles.alertOptionCardActive, { borderColor: '#0D5C3A', backgroundColor: isDark ? 'rgba(13, 92, 58, 0.2)' : 'rgba(13, 92, 58, 0.06)' }]
                                                : [styles.alertOptionCardInactive, { borderColor: isDark ? '#1F3327' : '#E5E7EB', backgroundColor: isDark ? '#142019' : '#FFFFFF' }],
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
                                            <Text style={[styles.alertCardTitle, { color: colors.text, fontFamily: isSelected ? fonts.bold : fonts.semiBold }]}>
                                                {isUrdu ? alert.labelUr : alert.labelEn}
                                            </Text>
                                            <Text style={[styles.alertCardSub, { color: colors.secondaryText, fontFamily: fonts.regular }]} numberOfLines={1}>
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
                    </View>
                </ScrollView>

                {/* Bottom Controls: 5 Minimal Dots and Pill CTA */}
                <View style={styles.bottomControls}>
                    <View style={styles.dotsRow}>
                        {[0, 1, 2, 3, 4].map((idx) => {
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
                            {currentIndex === 4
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
        marginBottom: 24,
    },
    questionIllustrationWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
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
        marginBottom: 14,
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
    focusOptionsContainer: {
        width: '100%',
        maxWidth: 340,
        gap: 9,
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
    alertOptionCardActive: {},
    alertOptionCardInactive: {},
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
        marginBottom: 18,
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
