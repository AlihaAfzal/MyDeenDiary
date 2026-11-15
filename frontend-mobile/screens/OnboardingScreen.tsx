import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Dimensions,
    NativeSyntheticEvent,
    NativeScrollEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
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

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// =============================================================================
// CUSTOM ISLAMIC VECTOR ILLUSTRATIONS (Pure SVG, Zero Text Emojis, No Star/Sparkles)
// =============================================================================

/**
 * Slide 1: Noble Quran on Wooden Rehal with Golden Pages and Ribbon
 */
function IllustrationQuran({ size = 220 }: { size?: number }) {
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
function IllustrationQiblaPrayer({ size = 220 }: { size?: number }) {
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
 * Slide 3: 33 Tasbih Prayer Beads with Mihrab Arch Backdrop
 */
function IllustrationAzkarTasbih({ size = 220 }: { size?: number }) {
    const cx = size / 2;
    const cy = size / 2;
    const beads: { x: number; y: number; r: number }[] = [];
    const totalBeads = 33;
    for (let i = 0; i < totalBeads; i++) {
        const angle = (i / totalBeads) * Math.PI * 2 - Math.PI / 2;
        const bx = 110 + 52 * Math.cos(angle);
        const by = 108 + 42 * Math.sin(angle);
        beads.push({ x: bx, y: by, r: 4.2 });
    }

    return (
        <Svg width={size} height={size} viewBox="0 0 220 220">
            <Defs>
                <RadialGradient id="tasbihHalo" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#0D5C3A" stopOpacity={0.12} />
                    <Stop offset="65%" stopColor="#DFB15B" stopOpacity={0.06} />
                    <Stop offset="100%" stopColor="#0D5C3A" stopOpacity={0} />
                </RadialGradient>
                <LinearGradient id="beadGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#2A7C52" />
                    <Stop offset="50%" stopColor="#0D5C3A" />
                    <Stop offset="100%" stopColor="#083823" />
                </LinearGradient>
                <LinearGradient id="goldTassel" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#DFB15B" />
                    <Stop offset="100%" stopColor="#A8751E" />
                </LinearGradient>
            </Defs>

            {/* Background Halo */}
            <Circle cx={cx} cy={cy} r={102} fill="url(#tasbihHalo)" />

            {/* Silhouette Mihrab Arch Backdrop */}
            <Path
                d="M 68 184 L 68 110 C 68 85, 88 64, 110 50 C 132 64, 152 85, 152 110 L 152 184"
                stroke="#0D5C3A"
                strokeWidth={1.2}
                strokeOpacity={0.22}
                fill="none"
            />
            <Path
                d="M 80 184 L 80 115 C 80 94, 94 76, 110 65 C 126 76, 140 94, 140 115 L 140 184"
                stroke="#DFB15B"
                strokeWidth={1}
                strokeOpacity={0.2}
                fill="none"
            />

            {/* Small Crescent atop Arch */}
            <Path d="M 106 38 A 6 6 0 1 0 114 46 A 4.8 4.8 0 1 1 106 38 Z" fill="#DFB15B" opacity={0.7} />

            {/* Tasbih String Loop Path Behind Beads */}
            <Ellipse cx={110} cy={108} rx={52} ry={42} stroke="#DFB15B" strokeWidth={1} opacity={0.4} fill="none" />

            {/* Beads */}
            {beads.map((b, idx) => (
                <G key={idx}>
                    <Circle cx={b.x} cy={b.y} r={b.r} fill="url(#beadGrad)" />
                    <Circle cx={b.x - 1.2} cy={b.y - 1.2} r={1.2} fill="#A7F3D0" opacity={0.65} />
                </G>
            ))}

            {/* Tassel Finial (Imam bead) at Bottom */}
            <Path d="M 107 150 L 113 150 L 112 162 L 108 162 Z" fill="url(#goldTassel)" />
            <Circle cx={110} cy={165} r={3} fill="#DFB15B" />
            <Path d="M 110 168 L 104 186 M 110 168 L 108 188 M 110 168 L 112 188 M 110 168 L 116 186" stroke="#DFB15B" strokeWidth={1.4} strokeLinecap="round" opacity={0.85} />
        </Svg>
    );
}

/**
 * Slide 4: Spiritual Sanctuary Deen Diary, Quill Pen & Growth Emblem
 */
function IllustrationSanctuaryDiary({ size = 220 }: { size?: number }) {
    const cx = size / 2;
    const cy = size / 2;
    return (
        <Svg width={size} height={size} viewBox="0 0 220 220">
            <Defs>
                <RadialGradient id="diaryHalo" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#0D5C3A" stopOpacity={0.12} />
                    <Stop offset="65%" stopColor="#DFB15B" stopOpacity={0.06} />
                    <Stop offset="100%" stopColor="#0D5C3A" stopOpacity={0} />
                </RadialGradient>
                <LinearGradient id="coverGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#146A43" />
                    <Stop offset="100%" stopColor="#083B24" />
                </LinearGradient>
                <LinearGradient id="goldEmboss" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#F5D78E" />
                    <Stop offset="100%" stopColor="#C49339" />
                </LinearGradient>
            </Defs>

            {/* Background Halo */}
            <Circle cx={cx} cy={cy} r={102} fill="url(#diaryHalo)" />
            <Circle cx={cx} cy={cy} r={90} stroke="#DFB15B" strokeWidth={1} strokeOpacity={0.25} strokeDasharray="3 4" fill="none" />

            {/* Soft Mosque Dome Outline in Upper Halo */}
            <Path
                d="M 85 85 C 85 65, 110 50, 110 50 C 110 50, 135 65, 135 85"
                stroke="#0D5C3A"
                strokeWidth={1}
                strokeOpacity={0.25}
                fill="none"
            />
            <Circle cx={110} cy={46} r={2} fill="#DFB15B" opacity={0.6} />

            {/* Diary Journal Shadow */}
            <Rect x={76} y={80} width={76} height={102} rx={8} fill="#000000" opacity={0.12} />

            {/* Diary Pages Rim */}
            <Rect x={75} y={77} width={75} height={100} rx={8} fill="#FFF9EB" stroke="#DFB15B" strokeWidth={0.8} />

            {/* Leather Journal Cover */}
            <Rect x={72} y={74} width={74} height={100} rx={8} fill="url(#coverGrad)" />

            {/* Book Spine Stitching */}
            <Path d="M 79 74 L 79 174" stroke="#DFB15B" strokeWidth={1.2} opacity={0.5} strokeDasharray="3 3" />

            {/* Embossed Islamic Medallion on Cover */}
            <Circle cx={112} cy={118} r={18} stroke="url(#goldEmboss)" strokeWidth={1.2} fill="none" />
            <Circle cx={112} cy={118} r={13} stroke="url(#goldEmboss)" strokeWidth={0.8} strokeDasharray="2 2" fill="none" />
            <Polygon points="112,109 114,115 120,113 116,118 120,123 114,121 112,127 110,121 104,123 108,118 104,113 110,115" fill="url(#goldEmboss)" />

            {/* Hanging Silk Ribbon Bookmark */}
            <Path d="M 112 174 L 112 192 L 116 188 L 120 192 L 120 174 Z" fill="#DFB15B" />

            {/* Elegant Golden Quill / Pen Resting Beside */}
            <Path d="M 154 94 Q 146 122 136 150 L 134 154 L 138 152 Q 148 124 156 96 Z" fill="url(#goldEmboss)" />
            <Circle cx={134} cy={155} r={1.5} fill="#0D5C3A" />
        </Svg>
    );
}

// =============================================================================
// SLIDES DATA CONFIGURATION
// =============================================================================

interface SlideItem {
    id: string;
    titleEn: string;
    titleUr: string;
    descEn: string;
    descUr: string;
    illustrationType: 'quran' | 'prayer' | 'azkar' | 'diary';
}

const ONBOARDING_SLIDES: SlideItem[] = [
    {
        id: 'quran',
        titleEn: 'Noble Quran & Reflections',
        titleUr: 'قرآن مجید اور روزمرہ تلاوت',
        descEn: 'Immerse in the Words of Allah with crystal-clear typography, verified translations, and ayah bookmarks.',
        descUr: 'خوبصورت اور واضح خطاطی کے ساتھ کلامِ الٰہی کی تلاوت کریں اور اپنے رب کا قرب حاصل کریں۔',
        illustrationType: 'quran',
    },
    {
        id: 'prayer',
        titleEn: 'Timely Prayers & Qibla',
        titleUr: 'اوقاتِ نماز اور قبلہ رخ',
        descEn: 'Accurate calculated prayer timings for your exact city, customizable adhan notifications, and compass.',
        descUr: 'درست ترین فلکیاتی اوقات، اذان الرٹس اور قطب نما کے ذریعے ہمیشہ وقت پر نماز ادا کریں۔',
        illustrationType: 'prayer',
    },
    {
        id: 'azkar',
        titleEn: 'Morning & Evening Azkar',
        titleUr: 'صبح و شام کے مسنون اذکار',
        descEn: 'Authentic Sunnah supplications, protective daily remembrances, and a responsive digital tasbih counter.',
        descUr: 'مسنون دعائیں، حفاظتی اذکار اور جدید ڈیجیٹل تسبیح کے ساتھ اپنے دن کا بابرکت آغاز کریں۔',
        illustrationType: 'azkar',
    },
    {
        id: 'diary',
        titleEn: 'Your Spiritual Sanctuary',
        titleUr: 'آپ کی ذاتی دینی ڈائری اور محاسبہ',
        descEn: 'Track your daily 5 prayers, recover missed Qaza, record grateful reflections, and build consistency.',
        descUr: 'روزانہ کے فرائض، قضا نمازوں کا ریکارڈ اور دلی کیفیات کا محفوظ احاطہ ایک پرسکون جگہ پر۔',
        illustrationType: 'diary',
    },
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

    const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = event.nativeEvent.contentOffset.x;
        const index = Math.round(offsetX / SCREEN_WIDTH);
        if (index !== currentIndex && index >= 0 && index < ONBOARDING_SLIDES.length) {
            setCurrentIndex(index);
        }
    };

    const handleNext = () => {
        soundHapticService.triggerFeedback();
        if (currentIndex < ONBOARDING_SLIDES.length - 1) {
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
            await AsyncStorage.setItem('hasCompletedOnboarding', 'true');
        } catch {
            // Non-blocking fallback
        }

        if (fromSettings) {
            navigation.goBack();
        } else {
            navigation.replace('Login');
        }
    };

    const renderIllustration = (type: SlideItem['illustrationType']) => {
        switch (type) {
            case 'quran':
                return <IllustrationQuran size={230} />;
            case 'prayer':
                return <IllustrationQiblaPrayer size={230} />;
            case 'azkar':
                return <IllustrationAzkarTasbih size={230} />;
            case 'diary':
                return <IllustrationSanctuaryDiary size={230} />;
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

                    {currentIndex < ONBOARDING_SLIDES.length - 1 ? (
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
                    {ONBOARDING_SLIDES.map((slide) => (
                        <View key={slide.id} style={styles.slidePage}>
                            {/* Centered Illustration */}
                            <View style={styles.illustrationWrapper}>
                                {renderIllustration(slide.illustrationType)}
                            </View>

                            {/* Centered Title */}
                            <Text
                                style={[
                                    styles.slideTitle,
                                    { color: colors.text, fontFamily: fonts.bold },
                                    isUrdu && styles.slideTitleUrdu,
                                ]}
                            >
                                {isUrdu ? slide.titleUr : slide.titleEn}
                            </Text>

                            {/* Centered 2-Line Subtitle */}
                            <Text
                                style={[
                                    styles.slideDescription,
                                    { color: colors.secondaryText, fontFamily: fonts.regular },
                                    isUrdu && styles.slideDescriptionUrdu,
                                ]}
                            >
                                {isUrdu ? slide.descUr : slide.descEn}
                            </Text>
                        </View>
                    ))}
                </ScrollView>

                {/* Bottom Controls: Minimal Dot Indicators and Pill CTA */}
                <View style={styles.bottomControls}>
                    {/* Minimal Dots */}
                    <View style={styles.dotsRow}>
                        {ONBOARDING_SLIDES.map((_, idx) => {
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
                            {currentIndex === ONBOARDING_SLIDES.length - 1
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
        paddingHorizontal: 32,
    },
    illustrationWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 32,
    },
    slideTitle: {
        fontSize: 23,
        textAlign: 'center',
        marginBottom: 12,
        includeFontPadding: false,
    },
    slideTitleUrdu: {
        fontSize: 22,
        lineHeight: 34,
    },
    slideDescription: {
        fontSize: 14.5,
        textAlign: 'center',
        lineHeight: 23,
        paddingHorizontal: 10,
        includeFontPadding: false,
    },
    slideDescriptionUrdu: {
        fontSize: 13.5,
        lineHeight: 24,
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
        marginBottom: 24,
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
