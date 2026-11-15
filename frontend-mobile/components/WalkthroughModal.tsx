import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    Dimensions,
    Animated,
    Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const STORAGE_KEY_APP_WALKTHROUGH = 'hasSeenAppWalkthrough';
export const STORAGE_KEY_WALKTHROUGH = 'hasSeenWalkthrough';

interface WalkthroughModalProps {
    visible: boolean;
    onClose: () => void;
}

interface WalkthroughStep {
    id: string;
    tagEn: string;
    tagUr: string;
    titleEn: string;
    titleUr: string;
    descEn: string;
    descUr: string;
    icon: keyof typeof Ionicons.glyphMap;
    iconColor: string;
    chipsEn: string[];
    chipsUr: string[];
    spotlightBadgeEn: string;
    spotlightBadgeUr: string;
    // Relative coordinates for spotlight and card positioning
    spotlightType: 'prayers' | 'azkar' | 'grid' | 'tabs';
}

const WALKTHROUGH_STEPS: WalkthroughStep[] = [
    {
        id: 'prayers_strip',
        tagEn: 'STEP 1 OF 4 • DAILY SALAH',
        tagUr: 'پہلا مرحلہ: روزانہ کی نمازیں',
        titleEn: 'Daily 5 Prayers Strip',
        titleUr: 'پانچ وقت کی فرض نمازیں',
        descEn: 'View live calculated timings, track the next-prayer countdown, and tap any prayer card to mark it as prayed or inspect Sunnah breakdowns.',
        descUr: 'فلکیاتی اوقاتِ نماز اور الٹی گنتی دیکھیں۔ کسی بھی نماز کو ادا شدہ نشان زد کرنے یا سنتوں کی تفصیل جاننے کے لیے کارڈ پر ٹیپ کریں۔',
        icon: 'time-outline',
        iconColor: '#10B981',
        chipsEn: ['Live Countdown', 'Fajr to Isha', 'Tap to Mark'],
        chipsUr: ['براہ راست کاؤنٹ ڈاؤن', 'فجر تا عشاء', 'مارک کریں'],
        spotlightBadgeEn: 'DAILY PRAYERS STRIP',
        spotlightBadgeUr: 'فرض نمازوں کی پٹی',
        spotlightType: 'prayers',
    },
    {
        id: 'azkar_cards',
        tagEn: 'STEP 2 OF 4 • DAILY REMEMBRANCE',
        tagUr: 'دوسرا مرحلہ: صبح و شام کے اذکار',
        titleEn: 'Morning & Evening Azkar',
        titleUr: 'صبح و شام کے مسنون اذکار',
        descEn: 'Two dedicated cards keep you grounded in Sunnah duas. Tap the circular checkmark to record completion, or tap the card to open authentic recitations.',
        descUr: 'صبح و شام کے مسنون اذکار کے لیے دو مخصوص کارڈز۔ تسبیح مکمل کرنے پر نشان لگائیں یا مکمل دعاؤں کے لیے کارڈ پر ٹیپ کریں۔',
        icon: 'sparkles-outline',
        iconColor: '#DFB15B',
        chipsEn: ['Morning Sunnahs', 'Evening Protection', 'Quick Mark'],
        chipsUr: ['صبح کے اذکار', 'شام کی دعائیں', 'آسان اندراج'],
        spotlightBadgeEn: 'DAILY AZKAR CARDS',
        spotlightBadgeUr: 'صبح و شام کے اذکار',
        spotlightType: 'azkar',
    },
    {
        id: 'feature_grid',
        tagEn: 'STEP 3 OF 4 • CORE SPIRITUAL TOOLS',
        tagUr: 'تیسرا مرحلہ: بنیادی فیچرز گرڈ',
        titleEn: 'Spiritual Companion Grid',
        titleUr: 'بنیادی روحانی فیچرز گرڈ',
        descEn: 'Direct access to your essential daily tools: Qaza Tracker to log missed prayers, digital Tasbih counter, Kaaba Qibla Finder, Letters to Allah private journal, and Monthly Habit log.',
        descUr: 'قضا نمازوں کا حساب، ڈیجیٹل تسبیح کاؤنٹر، قبلہ رخ نما، اللہ کے حضور قلبی مناجات، اور ماہانہ عادت کے گرڈ تک فوری رسائی۔',
        icon: 'grid-outline',
        iconColor: '#3B82F6',
        chipsEn: ['Qaza Tracker', 'Digital Tasbih', 'Qibla Finder', 'Letters to Allah', 'Monthly Log'],
        chipsUr: ['قضا ٹریکر', 'تسبیح کاؤنٹر', 'قبلہ رخ', 'خطوط الی اللہ', 'ماہانہ جائزہ'],
        spotlightBadgeEn: 'CORE FEATURE GRID',
        spotlightBadgeUr: 'بنیادی فیچرز گرڈ',
        spotlightType: 'grid',
    },
    {
        id: 'bottom_tabs',
        tagEn: 'STEP 4 OF 4 • BOTTOM NAVIGATION',
        tagUr: 'چوتھا مرحلہ: نیویگیشن بار',
        titleEn: 'Bottom Navigation Bar',
        titleUr: 'نیچے موجود نیویگیشن بار',
        descEn: 'Switch seamlessly across your sanctuary: Home Dashboard, Quran reader with Mushaf & Urdu translations, Qaza calculator, Azkar Library, and Settings to personalize your experience.',
        descUr: 'ہوم ڈیش بورڈ، قرآن مجید، قضا ٹریکر، اذکار لائبریری اور سیٹنگز کے درمیان آسانی سے سوئچ کریں۔',
        icon: 'compass-outline',
        iconColor: '#8B5CF6',
        chipsEn: ['Home', 'Qaza', 'Quran', 'Azkar', 'Settings'],
        chipsUr: ['ہوم', 'قضا', 'قرآن', 'اذکار', 'سیٹنگز'],
        spotlightBadgeEn: 'BOTTOM TAB BAR',
        spotlightBadgeUr: 'نیویگیشن بار',
        spotlightType: 'tabs',
    },
];

export default function WalkthroughModal({ visible, onClose }: WalkthroughModalProps) {
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();
    const [currentStep, setCurrentStep] = useState(0);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const cardTranslateY = useRef(new Animated.Value(14)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;

    // Trigger step transition animation
    const animateStepTransition = () => {
        fadeAnim.setValue(0);
        cardTranslateY.setValue(14);
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 260,
                useNativeDriver: true,
            }),
            Animated.spring(cardTranslateY, {
                toValue: 0,
                friction: 8,
                tension: 40,
                useNativeDriver: true,
            }),
        ]).start();
    };

    // Pulse animation for spotlight outline
    useEffect(() => {
        if (visible) {
            animateStepTransition();
            const pulseLoop = Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, {
                        toValue: 1.025,
                        duration: 1000,
                        useNativeDriver: true,
                    }),
                    Animated.timing(pulseAnim, {
                        toValue: 1.0,
                        duration: 1000,
                        useNativeDriver: true,
                    }),
                ])
            );
            pulseLoop.start();
            return () => pulseLoop.stop();
        }
    }, [visible, currentStep]);

    const handleFinish = async () => {
        soundHapticService.triggerFeedback();
        try {
            await AsyncStorage.setItem(STORAGE_KEY_APP_WALKTHROUGH, 'true');
            await AsyncStorage.setItem(STORAGE_KEY_WALKTHROUGH, 'true');
        } catch {
            // Non-blocking fallback
        }
        setCurrentStep(0);
        onClose();
    };

    const handleNext = () => {
        soundHapticService.triggerFeedback();
        if (currentStep < WALKTHROUGH_STEPS.length - 1) {
            setCurrentStep((prev) => prev + 1);
        } else {
            handleFinish();
        }
    };

    const handlePrev = () => {
        soundHapticService.triggerFeedback();
        if (currentStep > 0) {
            setCurrentStep((prev) => prev - 1);
        }
    };

    if (!visible) return null;

    const step = WALKTHROUGH_STEPS[currentStep];

    // Calculate Spotlight Box Geometry based on target section
    const getSpotlightLayout = () => {
        const topOffset = Math.max(insets.top, 24);
        switch (step.spotlightType) {
            case 'prayers':
                return {
                    top: topOffset + 80,
                    left: 16,
                    right: 16,
                    height: 116,
                    borderRadius: 18,
                };
            case 'azkar':
                return {
                    top: topOffset + 215,
                    left: 16,
                    right: 16,
                    height: 108,
                    borderRadius: 18,
                };
            case 'grid':
                return {
                    top: topOffset + 340,
                    left: 16,
                    right: 16,
                    height: 200,
                    borderRadius: 20,
                };
            case 'tabs':
                return {
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: 64 + Math.max(insets.bottom, 10),
                    borderRadius: 0,
                };
        }
    };

    // Calculate Tooltip Card Placement
    const getCardStyle = () => {
        const topOffset = Math.max(insets.top, 24);
        switch (step.spotlightType) {
            case 'prayers':
                return {
                    top: topOffset + 208,
                    alignSelf: 'center' as const,
                };
            case 'azkar':
                return {
                    top: topOffset + 335,
                    alignSelf: 'center' as const,
                };
            case 'grid':
                return {
                    top: topOffset + 40,
                    alignSelf: 'center' as const,
                };
            case 'tabs':
                return {
                    bottom: 74 + Math.max(insets.bottom, 12),
                    alignSelf: 'center' as const,
                };
        }
    };

    const spotlightLayout = getSpotlightLayout();
    const cardPlacement = getCardStyle();

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={handleFinish}>
            <View style={styles.overlayRoot}>
                {/* Spotlight Focus Box with Pulse Effect */}
                <Animated.View
                    style={[
                        styles.spotlightBox,
                        spotlightLayout,
                        {
                            transform: [{ scale: pulseAnim }],
                        },
                    ]}
                    pointerEvents="none"
                >
                    {/* Glowing Spotlight Tag */}
                    <View style={[styles.spotlightTagBadge, { backgroundColor: colors.primary }]}>
                        <Ionicons name="sparkles" size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
                        <Text style={[styles.spotlightTagText, { fontFamily: fonts.bold }]}>
                            {isUrdu ? step.spotlightBadgeUr : step.spotlightBadgeEn}
                        </Text>
                    </View>
                </Animated.View>

                {/* Floating Tooltip Card */}
                <Animated.View
                    style={[
                        styles.tooltipCardContainer,
                        cardPlacement,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: cardTranslateY }],
                        },
                    ]}
                >
                    <View
                        style={[
                            styles.tooltipCard,
                            {
                                backgroundColor: isDark ? '#142019' : '#FFFFFF',
                                borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(13, 92, 58, 0.16)',
                            },
                        ]}
                    >
                        {/* Header: Step Pill & Close / Skip */}
                        <View style={styles.cardHeaderRow}>
                            <View style={[styles.stepPill, { backgroundColor: isDark ? '#1C2E24' : '#E8F5EE' }]}>
                                <Text style={[styles.stepPillText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {isUrdu ? step.tagUr : step.tagEn}
                                </Text>
                            </View>

                            <TouchableOpacity
                                onPress={handleFinish}
                                style={styles.skipBtn}
                                activeOpacity={0.7}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <Text style={[styles.skipBtnText, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                    {isUrdu ? 'چھوڑیں' : 'Skip Tour'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Title Row with Dedicated Accent Icon */}
                        <View style={styles.titleRow}>
                            <View style={[styles.iconCircle, { backgroundColor: isDark ? '#1B2C22' : '#EDF7F2' }]}>
                                <Ionicons name={step.icon} size={22} color={step.iconColor} />
                            </View>
                            <View style={{ flex: 1, marginLeft: 12 }}>
                                <Text
                                    style={[
                                        styles.stepTitle,
                                        { color: colors.text, fontFamily: fonts.bold },
                                        isUrdu && { textAlign: 'right', fontSize: 18 },
                                    ]}
                                    numberOfLines={1}
                                >
                                    {isUrdu ? step.titleUr : step.titleEn}
                                </Text>
                            </View>
                        </View>

                        {/* Description Text */}
                        <Text
                            style={[
                                styles.stepDescription,
                                { color: colors.secondaryText, fontFamily: fonts.regular },
                                isUrdu && { textAlign: 'right', fontSize: 13.5, lineHeight: 22 },
                            ]}
                        >
                            {isUrdu ? step.descUr : step.descEn}
                        </Text>

                        {/* Key Highlights Pill Chips */}
                        <View style={styles.chipsRow}>
                            {(isUrdu ? step.chipsUr : step.chipsEn).map((chip, idx) => (
                                <View
                                    key={`chip-${idx}`}
                                    style={[
                                        styles.chipPill,
                                        {
                                            backgroundColor: isDark ? '#1A2921' : '#F4F7F5',
                                            borderColor: isDark ? 'rgba(52, 211, 153, 0.15)' : 'rgba(13, 92, 58, 0.08)',
                                        },
                                    ]}
                                >
                                    <View style={[styles.chipDot, { backgroundColor: colors.primary }]} />
                                    <Text style={[styles.chipText, { color: colors.text, fontFamily: fonts.medium }]}>
                                        {chip}
                                    </Text>
                                </View>
                            ))}
                        </View>

                        {/* Footer Controls: Dots & Navigation Buttons */}
                        <View style={styles.footerRow}>
                            {/* Step Indicator Dots */}
                            <View style={styles.dotsRow}>
                                {WALKTHROUGH_STEPS.map((_, i) => (
                                    <View
                                        key={`dot-${i}`}
                                        style={[
                                            styles.indicatorDot,
                                            {
                                                backgroundColor: i === currentStep ? colors.primary : colors.border,
                                                width: i === currentStep ? 20 : 6,
                                            },
                                        ]}
                                    />
                                ))}
                            </View>

                            {/* Action Buttons */}
                            <View style={styles.actionButtonsRight}>
                                {currentStep > 0 && (
                                    <TouchableOpacity
                                        style={[styles.backStepBtn, { borderColor: colors.border }]}
                                        onPress={handlePrev}
                                        activeOpacity={0.7}
                                    >
                                        <Ionicons name="chevron-back" size={18} color={colors.text} />
                                    </TouchableOpacity>
                                )}

                                <TouchableOpacity
                                    style={[styles.nextStepBtn, { backgroundColor: colors.primary }]}
                                    onPress={handleNext}
                                    activeOpacity={0.85}
                                >
                                    <Text style={[styles.nextStepBtnText, { fontFamily: fonts.bold }]}>
                                        {currentStep === WALKTHROUGH_STEPS.length - 1
                                            ? (isUrdu ? 'مکمل کریں' : 'Finish Tour')
                                            : (isUrdu ? 'اگلا ›' : 'Next ›')}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlayRoot: {
        flex: 1,
        backgroundColor: 'rgba(6, 17, 11, 0.82)',
    },
    spotlightBox: {
        position: 'absolute',
        borderWidth: 2,
        borderColor: '#10B981',
        backgroundColor: 'rgba(16, 185, 129, 0.08)',
        shadowColor: '#10B981',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.45,
        shadowRadius: 14,
        elevation: 8,
    },
    spotlightTagBadge: {
        position: 'absolute',
        top: -12,
        right: 14,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 4,
    },
    spotlightTagText: {
        color: '#FFFFFF',
        fontSize: 10,
        letterSpacing: 0.6,
    },
    tooltipCardContainer: {
        position: 'absolute',
        width: SCREEN_WIDTH - 32,
        zIndex: 999,
    },
    tooltipCard: {
        borderRadius: 22,
        padding: 20,
        borderWidth: 1.5,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.35,
        shadowRadius: 20,
        elevation: 12,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    stepPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    stepPillText: {
        fontSize: 10.5,
        letterSpacing: 0.5,
    },
    skipBtn: {
        paddingVertical: 4,
        paddingHorizontal: 8,
    },
    skipBtnText: {
        fontSize: 12.5,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    iconCircle: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepTitle: {
        fontSize: 17,
        letterSpacing: 0.2,
    },
    stepDescription: {
        fontSize: 13,
        lineHeight: 19,
        marginBottom: 14,
    },
    chipsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: 18,
    },
    chipPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
    },
    chipDot: {
        width: 5,
        height: 5,
        borderRadius: 2.5,
        marginRight: 6,
    },
    chipText: {
        fontSize: 11.5,
    },
    footerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: 'rgba(150, 150, 150, 0.15)',
    },
    dotsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    indicatorDot: {
        height: 6,
        borderRadius: 3,
    },
    actionButtonsRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    backStepBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    nextStepBtn: {
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
    },
    nextStepBtnText: {
        color: '#FFFFFF',
        fontSize: 13.5,
    },
});
