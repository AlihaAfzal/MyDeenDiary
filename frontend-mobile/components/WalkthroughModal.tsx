import React, { useState, useEffect, useRef } from 'react';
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
import Svg, { Polygon } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const STORAGE_KEY_APP_WALKTHROUGH = 'hasSeenAppWalkthrough';
export const STORAGE_KEY_WALKTHROUGH = 'hasSeenWalkthrough';

export interface WalkthroughTargetLayout {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
}

export interface WalkthroughModalProps {
    visible: boolean;
    onClose: () => void;
    targets?: {
        hero?: WalkthroughTargetLayout;
        prayers?: WalkthroughTargetLayout;
        azkar?: WalkthroughTargetLayout;
        grid?: WalkthroughTargetLayout;
        ayah?: WalkthroughTargetLayout;
    };
    onStepChange?: (stepIndex: number) => void;
}

interface WalkthroughStep {
    id: string;
    stepNumber: string;
    titleEn: string;
    titleUr: string;
    descEn: string;
    descUr: string;
    targetKey: 'hero' | 'prayers' | 'azkar' | 'grid' | 'ayah' | 'tabs';
    arrowPosition: 'top' | 'bottom';
}

const TOUR_STEPS: WalkthroughStep[] = [
    {
        id: 'hero_countdown',
        stepNumber: '1/6',
        titleEn: 'Live Prayer Timings',
        titleUr: 'اوقاتِ نماز اور کاؤنٹ ڈاؤن',
        descEn: 'Displays the current active prayer window and live countdown to the next prayer for your city.',
        descUr: 'موجودہ نماز کا وقت اور اگلی نماز تک کی الٹی گنتی آپ کے منتخب شہر کے مطابق دکھاتا ہے۔',
        targetKey: 'hero',
        arrowPosition: 'top',
    },
    {
        id: 'daily_prayers',
        stepNumber: '2/6',
        titleEn: 'Daily 5 Prayers & Adhan Alerts',
        titleUr: 'پانچ وقت کی فرض نمازیں اور اذان',
        descEn: 'Tap any prayer tile to mark it as prayed, and tap the bell icon in the header to set custom Adhan, tone, or silent alerts per prayer.',
        descUr: 'نماز ادا کرنے پر نشان لگائیں، اور ہر نماز کے لیے الگ اذان یا خاموش الرٹ سیٹ کرنے کے لیے اوپر گھنٹی کے نشان پر ٹیپ کریں۔',
        targetKey: 'prayers',
        arrowPosition: 'top',
    },
    {
        id: 'daily_azkar',
        stepNumber: '3/6',
        titleEn: 'Morning & Evening Azkar',
        titleUr: 'صبح و شام کے مسنون اذکار',
        descEn: 'Two cards to guard your daily remembrance. Tap the checkmark to record completion, or tap the card to open authentic duas.',
        descUr: 'صبح و شام کے مسنون اذکار۔ تسبیح مکمل کرنے پر نشان لگائیں یا مکمل دعاؤں کے لیے کارڈ پر ٹیپ کریں۔',
        targetKey: 'azkar',
        arrowPosition: 'top',
    },
    {
        id: 'feature_grid',
        stepNumber: '4/6',
        titleEn: 'Core Spiritual Tools Grid',
        titleUr: 'بنیادی روحانی فیچرز گرڈ',
        descEn: 'Instant access to your Qaza debt tracker, digital Tasbih counter with haptics, Kaaba Qibla compass, and private Letters to Allah diary.',
        descUr: 'قضا نمازوں کا حساب، ڈیجیٹل تسبیح، قبلہ رخ نما، اور اللہ کے حضور قلبی مناجات ڈائری تک فوری رسائی۔',
        targetKey: 'grid',
        arrowPosition: 'bottom',
    },
    {
        id: 'daily_ayah',
        stepNumber: '5/6',
        titleEn: 'Daily Quran Reflection',
        titleUr: 'روزانہ کی قرآنی آیت',
        descEn: 'A fresh inspirational verse every day with verified Urdu and English translations, plus a 1-tap shortcut to resume your Quran reading.',
        descUr: 'روزانہ ایک منتخب قرآنی آیت کا اردو و انگریزی ترجمہ اور قرآن مجید دوبارہ وہیں سے پڑھنے کا شارٹ کٹ۔',
        targetKey: 'ayah',
        arrowPosition: 'top',
    },
    {
        id: 'bottom_tabs',
        stepNumber: '6/6',
        titleEn: 'Explore the Sanctuary',
        titleUr: 'مکمل ایپ کا سفر',
        descEn: 'Switch seamlessly between Home Dashboard, complete 114-Surah offline Quran with Mushaf flow, Qaza Tracker, Azkar Library, and Settings.',
        descUr: 'ہوم ڈیش بورڈ، مکمل قرآن مجید، قضا ٹریکر، مسنون اذکار اور سیٹنگز کے درمیان آسانی سے سوئچ کریں۔',
        targetKey: 'tabs',
        arrowPosition: 'bottom',
    },
];

export default function WalkthroughModal({
    visible,
    onClose,
    targets,
    onStepChange,
}: WalkthroughModalProps) {
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();
    const [currentStep, setCurrentStep] = useState(0);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const translateYAnim = useRef(new Animated.Value(8)).current;

    useEffect(() => {
        if (visible) {
            fadeAnim.setValue(0);
            translateYAnim.setValue(8);
            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 220,
                    useNativeDriver: true,
                }),
                Animated.timing(translateYAnim, {
                    toValue: 0,
                    duration: 220,
                    useNativeDriver: true,
                }),
            ]).start();

            if (onStepChange) {
                onStepChange(currentStep);
            }
        }
    }, [visible, currentStep]);

    const handleFinish = async () => {
        soundHapticService.triggerFeedback();
        try {
            const email = (await AsyncStorage.getItem('userEmail')) || '';
            const cleanEmail = email.trim().toLowerCase();
            if (cleanEmail) {
                await AsyncStorage.setItem(`hasSeenAppWalkthrough_${cleanEmail}`, 'true');
            }
            await AsyncStorage.setItem(STORAGE_KEY_APP_WALKTHROUGH, 'true');
            await AsyncStorage.setItem(STORAGE_KEY_WALKTHROUGH, 'true');
            await AsyncStorage.removeItem('shouldShowWalkthrough');
        } catch {
            // Non-blocking fallback
        }
        setCurrentStep(0);
        onClose();
    };

    const handleNext = () => {
        soundHapticService.triggerFeedback();
        if (currentStep < TOUR_STEPS.length - 1) {
            const nextIdx = currentStep + 1;
            setCurrentStep(nextIdx);
            if (onStepChange) {
                onStepChange(nextIdx);
            }
        } else {
            handleFinish();
        }
    };

    const handlePrev = () => {
        soundHapticService.triggerFeedback();
        if (currentStep > 0) {
            const prevIdx = currentStep - 1;
            setCurrentStep(prevIdx);
            if (onStepChange) {
                onStepChange(prevIdx);
            }
        }
    };

    if (!visible) return null;

    const step = TOUR_STEPS[currentStep];

    // Compute Target Highlight Box based on layout measurements or calibrated safe anchors
    const getTargetHighlightBox = () => {
        const topSafe = Math.max(insets.top, 24);
        const bottomSafe = Math.max(insets.bottom, 12);

        switch (step.targetKey) {
            case 'hero':
                return {
                    top: topSafe + 54,
                    left: 16,
                    width: SCREEN_WIDTH - 32,
                    height: 120,
                    borderRadius: 18,
                };
            case 'prayers':
                return {
                    top: topSafe + 185,
                    left: 16,
                    width: SCREEN_WIDTH - 32,
                    height: 105,
                    borderRadius: 16,
                };
            case 'azkar':
                return {
                    top: topSafe + 298,
                    left: 16,
                    width: SCREEN_WIDTH - 32,
                    height: 104,
                    borderRadius: 16,
                };
            case 'grid':
                return {
                    top: topSafe + 195,
                    left: 16,
                    width: SCREEN_WIDTH - 32,
                    height: 205,
                    borderRadius: 18,
                };
            case 'ayah':
                return {
                    top: topSafe + 60,
                    left: 16,
                    width: SCREEN_WIDTH - 32,
                    height: 140,
                    borderRadius: 18,
                };
            case 'tabs':
                return {
                    bottom: 0,
                    left: 0,
                    width: SCREEN_WIDTH,
                    height: 64 + bottomSafe,
                    borderRadius: 0,
                };
        }
    };

    // Compute Tooltip Popover Placement (positioned with speech bubble arrow pointing to target)
    const getTooltipPlacement = () => {
        const highlight = getTargetHighlightBox();
        const tooltipWidth = Math.min(SCREEN_WIDTH - 40, 360);

        if (step.arrowPosition === 'top') {
            // Tooltip sits below the target box, arrow points UP
            return {
                top: (highlight.top || 0) + (highlight.height || 0) + 12,
                width: tooltipWidth,
                alignSelf: 'center' as const,
            };
        } else {
            // Tooltip sits above the target box, arrow points DOWN
            if (highlight.bottom !== undefined) {
                return {
                    bottom: highlight.height + 12,
                    width: tooltipWidth,
                    alignSelf: 'center' as const,
                };
            }
            return {
                top: Math.max(insets.top + 16, (highlight.top || 0) - 170),
                width: tooltipWidth,
                alignSelf: 'center' as const,
            };
        }
    };

    const highlightBox = getTargetHighlightBox();
    const tooltipPlacement = getTooltipPlacement();
    const isArrowTop = step.arrowPosition === 'top';

    const cardBgColor = isDark ? '#16251E' : '#FFFFFF';
    const cardBorderColor = isDark ? 'rgba(52, 211, 153, 0.25)' : 'rgba(13, 92, 58, 0.14)';

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={handleFinish}>
            <View style={styles.darkDimOverlay}>
                {/* Highlight Cutout Box around real component (Clean White/Emerald Border) */}
                <View
                    style={[
                        styles.targetHighlightCutout,
                        highlightBox,
                        {
                            borderColor: isDark ? '#34D399' : '#FFFFFF',
                            backgroundColor: isDark ? 'rgba(52, 211, 153, 0.08)' : 'rgba(255, 255, 255, 0.08)',
                        },
                    ]}
                    pointerEvents="none"
                />

                {/* Speech Bubble Tooltip Card with Directional Arrow (Exact Reference Pattern) */}
                <Animated.View
                    style={[
                        styles.tooltipBubbleWrapper,
                        tooltipPlacement,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: translateYAnim }],
                        },
                    ]}
                >
                    {/* Upward Pointer Arrow (points at target above) */}
                    {isArrowTop && (
                        <View style={styles.arrowUpContainer}>
                            <Svg width={22} height={11} viewBox="0 0 22 11">
                                <Polygon points="0,11 11,0 22,11" fill={cardBgColor} />
                            </Svg>
                        </View>
                    )}

                    {/* Speech Bubble Card Container */}
                    <View
                        style={[
                            styles.speechBubbleCard,
                            {
                                backgroundColor: cardBgColor,
                                borderColor: cardBorderColor,
                            },
                        ]}
                    >
                        {/* Title and Step Number Row */}
                        <View style={styles.cardHeaderRow}>
                            <View style={styles.stepBadgePill}>
                                <Text style={[styles.stepBadgeText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                    {step.stepNumber}
                                </Text>
                            </View>

                            <TouchableOpacity
                                onPress={handleFinish}
                                style={styles.skipTextButton}
                                activeOpacity={0.7}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                                <Text style={[styles.skipText, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                    {isUrdu ? 'چھوڑیں' : 'Skip Tour'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Title */}
                        <Text
                            style={[
                                styles.cardTitleText,
                                { color: colors.text, fontFamily: fonts.bold },
                                isUrdu && { textAlign: 'right', fontSize: 17 },
                            ]}
                        >
                            {isUrdu ? step.titleUr : step.titleEn}
                        </Text>

                        {/* Conversational Explanation */}
                        <Text
                            style={[
                                styles.cardDescText,
                                { color: colors.secondaryText, fontFamily: fonts.regular },
                                isUrdu && { textAlign: 'right', fontSize: 13, lineHeight: 20 },
                            ]}
                        >
                            {isUrdu ? step.descUr : step.descEn}
                        </Text>

                        {/* Bottom Actions Row */}
                        <View style={styles.cardActionsRow}>
                            {currentStep > 0 ? (
                                <TouchableOpacity
                                    style={[styles.backButton, { borderColor: colors.border }]}
                                    onPress={handlePrev}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="arrow-back" size={16} color={colors.text} />
                                    <Text style={[styles.backButtonText, { color: colors.text, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'پیچھے' : 'Back'}
                                    </Text>
                                </TouchableOpacity>
                            ) : (
                                <View />
                            )}

                            <TouchableOpacity
                                style={[styles.nextButton, { backgroundColor: colors.primary }]}
                                onPress={handleNext}
                                activeOpacity={0.88}
                            >
                                <Text style={[styles.nextButtonText, { fontFamily: fonts.bold }]}>
                                    {currentStep === TOUR_STEPS.length - 1
                                        ? (isUrdu ? 'شروع کریں' : 'OK, Got It')
                                        : (isUrdu ? 'اگلا ›' : 'Next ›')}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Downward Pointer Arrow (points at target below) */}
                    {!isArrowTop && (
                        <View style={styles.arrowDownContainer}>
                            <Svg width={22} height={11} viewBox="0 0 22 11">
                                <Polygon points="0,0 11,11 22,0" fill={cardBgColor} />
                            </Svg>
                        </View>
                    )}
                </Animated.View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    darkDimOverlay: {
        flex: 1,
        backgroundColor: 'rgba(8, 20, 14, 0.84)',
    },
    targetHighlightCutout: {
        position: 'absolute',
        borderWidth: 2,
        shadowColor: '#0D5C3A',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.45,
        shadowRadius: 12,
        elevation: 8,
    },
    tooltipBubbleWrapper: {
        position: 'absolute',
        zIndex: 9999,
        alignItems: 'center',
    },
    arrowUpContainer: {
        alignItems: 'center',
        marginBottom: -1,
        zIndex: 10,
    },
    arrowDownContainer: {
        alignItems: 'center',
        marginTop: -1,
        zIndex: 10,
    },
    speechBubbleCard: {
        width: '100%',
        borderRadius: 18,
        padding: 18,
        borderWidth: 1.2,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.28,
        shadowRadius: 18,
        elevation: 12,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    stepBadgePill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        backgroundColor: 'rgba(13, 92, 58, 0.1)',
    },
    stepBadgeText: {
        fontSize: 11,
        letterSpacing: 0.4,
    },
    skipTextButton: {
        paddingVertical: 2,
        paddingHorizontal: 4,
    },
    skipText: {
        fontSize: 12,
    },
    cardTitleText: {
        fontSize: 15.5,
        letterSpacing: 0.2,
        marginBottom: 6,
    },
    cardDescText: {
        fontSize: 12.8,
        lineHeight: 18.5,
        marginBottom: 16,
    },
    cardActionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 10,
        borderWidth: 1,
        gap: 4,
    },
    backButtonText: {
        fontSize: 12.5,
    },
    nextButton: {
        paddingHorizontal: 20,
        paddingVertical: 9,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#0D5C3A',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
    },
    nextButtonText: {
        color: '#FFFFFF',
        fontSize: 13,
        letterSpacing: 0.2,
    },
});
