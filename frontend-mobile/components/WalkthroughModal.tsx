import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    Dimensions,
    Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Rect, Polygon } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const STORAGE_KEY_APP_WALKTHROUGH = 'hasSeenAppWalkthrough';
export const STORAGE_KEY_WALKTHROUGH = 'hasSeenWalkthrough';

export type SpotlightScreenKey = 'home' | 'quran' | 'qaza' | 'monthly';

export interface WalkthroughTargetLayout {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    left?: number;
    top?: number;
    borderRadius?: number;
}

export interface WalkthroughModalProps {
    visible: boolean;
    onClose: () => void;
    screenKey?: SpotlightScreenKey;
    targets?: Record<string, WalkthroughTargetLayout>;
    onStepChange?: (stepIndex: number) => void;
}

interface SpotlightStep {
    id: string;
    stepNumber: string;
    titleEn: string;
    titleUr: string;
    descEn: string;
    descUr: string;
    targetKey: string;
}

// 2-3 focused steps per main tab
const SCREEN_STEPS: Record<SpotlightScreenKey, SpotlightStep[]> = {
    home: [
        {
            id: 'home_hero',
            stepNumber: '1/3',
            titleEn: 'Live Prayer Timings',
            titleUr: 'اوقاتِ نماز اور کاؤنٹ ڈاؤن',
            descEn: 'Shows the active prayer window and live countdown to the next prayer for your city.',
            descUr: 'آپ کے شہر کے مطابق موجودہ نماز کا وقت اور اگلی نماز تک کی الٹی گنتی۔',
            targetKey: 'hero',
        },
        {
            id: 'home_prayers',
            stepNumber: '2/3',
            titleEn: 'Daily Prayers & Adhan Alerts',
            titleUr: 'پانچ نمازیں اور اذان الرٹ',
            descEn: 'Tap any prayer to mark it as prayed. Tap the bell icon in the header to set custom Adhan, tone, or silent alerts.',
            descUr: 'نماز ادا کرنے پر نشان لگائیں۔ الگ اذان یا خاموش الرٹ سیٹ کرنے کے لیے اوپر گھنٹی پر ٹیپ کریں۔',
            targetKey: 'prayers',
        },
        {
            id: 'home_tools',
            stepNumber: '3/3',
            titleEn: 'Essential Deen Features',
            titleUr: 'اہم دینی فیچرز',
            descEn: 'Quick access to your Qaza debt tracker, digital Tasbih, Qibla compass, and daily Quran reflections.',
            descUr: 'قضا ٹریکر، ڈیجیٹل تسبیح، قبلہ رخ اور روزانہ کی قرآنی آیت تک فوری رسائی۔',
            targetKey: 'tools',
        },
    ],
    quran: [
        {
            id: 'quran_search',
            stepNumber: '1/3',
            titleEn: 'Search Any Surah or Juz',
            titleUr: 'سورۃ یا پارہ تلاش کریں',
            descEn: 'Quickly find any Surah by name or number, or switch tabs to read section by section.',
            descUr: 'کسی بھی سورۃ کو نام یا نمبر سے تلاش کریں یا پاروں کے حساب سے پڑھیں۔',
            targetKey: 'search',
        },
        {
            id: 'quran_resume',
            stepNumber: '2/3',
            titleEn: 'Resume Reading',
            titleUr: 'تلاوت جاری رکھیں',
            descEn: 'Your last reading position is saved automatically. Tap anytime to jump right back in.',
            descUr: 'آپ کی آخری تلاوت کا مقام محفوظ رہتا ہے۔ ایک ٹیپ سے فوراً دوبارہ شروع کریں۔',
            targetKey: 'resume',
        },
        {
            id: 'quran_reader',
            stepNumber: '3/3',
            titleEn: 'Clean Surah Reader',
            titleUr: 'آسان اور پرسکون مطالعہ',
            descEn: 'Tap any Surah to read with verified translations, audio recitation, and clear Arabic script.',
            descUr: 'آسان ترجمہ، تلاوت اور واضح عربی خط کے ساتھ پڑھنے کے لیے کسی بھی سورۃ پر ٹیپ کریں۔',
            targetKey: 'reader',
        },
    ],
    qaza: [
        {
            id: 'qaza_ring',
            stepNumber: '1/3',
            titleEn: 'Your Qaza Progress Ring',
            titleUr: 'قضا نمازوں کا تناسب',
            descEn: 'Shows your total, covered, and remaining missed prayers in one clear progress ring.',
            descUr: 'آپ کی کل، ادا شدہ اور باقی ماندہ قضا نمازوں کا واضح ریکارڈ۔',
            targetKey: 'ring',
        },
        {
            id: 'qaza_counter',
            stepNumber: '2/3',
            titleEn: 'Log Made-Up Prayers',
            titleUr: 'ادا شدہ قضا درج کریں',
            descEn: 'Whenever you offer a Qaza prayer, tap the plus button to reduce your remaining backlog.',
            descUr: 'جب بھی کوئی قضا نماز ادا کریں، پلس کے بٹن سے اپنا ریکارڈ کم کریں۔',
            targetKey: 'counter',
        },
        {
            id: 'qaza_sync',
            stepNumber: '3/3',
            titleEn: 'Automatic Missed Tracking',
            titleUr: 'خودکار قضا اندراج',
            descEn: 'Prayers marked missed in the morning check or monthly log automatically add here.',
            descUr: 'صبح کی چیک لسٹ یا ماہانہ لاگ میں چھوٹی ہوئی نمازیں خود بخود یہاں شامل ہو جاتی ہیں۔',
            targetKey: 'sync',
        },
    ],
    monthly: [
        {
            id: 'monthly_grid',
            stepNumber: '1/3',
            titleEn: 'Monthly Prayer Matrix',
            titleUr: 'ماہانہ نمازوں کا نقشہ',
            descEn: 'View your prayer log for every day of the month. Tap any cell to cycle Prayed, Missed, or Exempt.',
            descUr: 'پورے مہینے کی نمازوں کا ریکارڈ۔ کسی بھی خانے پر ٹیپ کر کے حالت تبدیل کریں۔',
            targetKey: 'grid',
        },
        {
            id: 'monthly_sync',
            stepNumber: '2/3',
            titleEn: 'Syncs to Your Qaza',
            titleUr: 'قضا ٹریکر سے ہم آہنگ',
            descEn: 'Marking past days as missed here automatically updates your Qaza debt so nothing is forgotten.',
            descUr: 'ماضی کے دنوں کو قضا مارک کرنے پر قضا ٹریکر خود بخود اپ ڈیٹ ہو جاتا ہے۔',
            targetKey: 'qazasync',
        },
        {
            id: 'monthly_habits',
            stepNumber: '3/3',
            titleEn: 'Consistency & Habits',
            titleUr: 'استقامت اور عادات',
            descEn: 'Monitor your monthly completion percentage and maintain regular Islamic habits.',
            descUr: 'اپنے استقلال کا گراف دیکھیں اور روزمرہ عبادت میں بہتری لائیں۔',
            targetKey: 'habits',
        },
    ],
};

export default function WalkthroughModal({
    visible,
    onClose,
    screenKey = 'home',
    targets,
    onStepChange,
}: WalkthroughModalProps) {
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();
    const [currentStep, setCurrentStep] = useState(0);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const translateYAnim = useRef(new Animated.Value(6)).current;

    const steps = SCREEN_STEPS[screenKey] || SCREEN_STEPS.home;

    useEffect(() => {
        if (visible) {
            setCurrentStep(0);
            fadeAnim.setValue(0);
            translateYAnim.setValue(6);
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
                onStepChange(0);
            }
        }
    }, [visible, screenKey]);

    useEffect(() => {
        if (visible) {
            fadeAnim.setValue(0);
            translateYAnim.setValue(6);
            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 180,
                    useNativeDriver: true,
                }),
                Animated.timing(translateYAnim, {
                    toValue: 0,
                    duration: 180,
                    useNativeDriver: true,
                }),
            ]).start();

            if (onStepChange) {
                onStepChange(currentStep);
            }
        }
    }, [currentStep]);

    const handleFinish = async () => {
        soundHapticService.triggerFeedback();
        try {
            const email = (await AsyncStorage.getItem('userEmail')) || '';
            const cleanEmail = email.trim().toLowerCase();
            const emailKey = cleanEmail || 'guest';

            await AsyncStorage.setItem(`hasSeenSpotlight_${screenKey}_${emailKey}`, 'true');
            if (screenKey === 'home') {
                await AsyncStorage.setItem(`hasSeenAppWalkthrough_${emailKey}`, 'true');
                await AsyncStorage.setItem(STORAGE_KEY_APP_WALKTHROUGH, 'true');
                await AsyncStorage.setItem(STORAGE_KEY_WALKTHROUGH, 'true');
                await AsyncStorage.removeItem('shouldShowWalkthrough');
            }
        } catch {
            // Non-blocking fallback
        }
        setCurrentStep(0);
        onClose();
    };

    const handleNext = () => {
        soundHapticService.triggerFeedback();
        if (currentStep < steps.length - 1) {
            const nextIdx = currentStep + 1;
            setCurrentStep(nextIdx);
        } else {
            handleFinish();
        }
    };

    const handlePrev = () => {
        soundHapticService.triggerFeedback();
        if (currentStep > 0) {
            setCurrentStep(currentStep - 1);
        }
    };

    if (!visible) return null;

    const step = steps[currentStep] || steps[0];

    // Compute pixel-accurate target rectangle
    const getTargetCoordinates = () => {
        const topSafe = Math.max(insets.top, 24);
        const passedTarget = targets?.[step.targetKey];

        if (passedTarget && passedTarget.width && passedTarget.height) {
            return {
                left: passedTarget.x ?? passedTarget.left ?? 16,
                top: passedTarget.y ?? passedTarget.top ?? topSafe + 50,
                width: passedTarget.width,
                height: passedTarget.height,
                borderRadius: passedTarget.borderRadius ?? 16,
            };
        }

        // Calibrated screen section fallbacks
        switch (screenKey) {
            case 'home':
                switch (step.targetKey) {
                    case 'hero':
                        return { left: 16, top: topSafe + 50, width: SCREEN_WIDTH - 32, height: 122, borderRadius: 16 };
                    case 'prayers':
                        return { left: 16, top: topSafe + 185, width: SCREEN_WIDTH - 32, height: 110, borderRadius: 16 };
                    case 'tools':
                    default:
                        return { left: 16, top: topSafe + 310, width: SCREEN_WIDTH - 32, height: 195, borderRadius: 16 };
                }
            case 'quran':
                switch (step.targetKey) {
                    case 'search':
                        return { left: 16, top: topSafe + 52, width: SCREEN_WIDTH - 32, height: 50, borderRadius: 14 };
                    case 'resume':
                        return { left: 16, top: topSafe + 114, width: SCREEN_WIDTH - 32, height: 62, borderRadius: 14 };
                    case 'reader':
                    default:
                        return { left: 16, top: topSafe + 190, width: SCREEN_WIDTH - 32, height: 160, borderRadius: 16 };
                }
            case 'qaza':
                switch (step.targetKey) {
                    case 'ring':
                        return { left: 16, top: topSafe + 56, width: SCREEN_WIDTH - 32, height: 145, borderRadius: 16 };
                    case 'counter':
                        return { left: 16, top: topSafe + 215, width: SCREEN_WIDTH - 32, height: 155, borderRadius: 16 };
                    case 'sync':
                    default:
                        return { left: 16, top: topSafe + 382, width: SCREEN_WIDTH - 32, height: 110, borderRadius: 16 };
                }
            case 'monthly':
                switch (step.targetKey) {
                    case 'grid':
                        return { left: 16, top: topSafe + 70, width: SCREEN_WIDTH - 32, height: 215, borderRadius: 16 };
                    case 'qazasync':
                        return { left: 16, top: topSafe + 298, width: SCREEN_WIDTH - 32, height: 95, borderRadius: 16 };
                    case 'habits':
                    default:
                        return { left: 16, top: topSafe + 405, width: SCREEN_WIDTH - 32, height: 120, borderRadius: 16 };
                }
            default:
                return { left: 16, top: topSafe + 80, width: SCREEN_WIDTH - 32, height: 120, borderRadius: 16 };
        }
    };

    const target = getTargetCoordinates();
    const r = target.borderRadius || 16;
    const x = Math.max(8, Math.min(SCREEN_WIDTH - target.width - 8, target.left));
    const y = Math.max(0, target.top);
    const w = Math.min(SCREEN_WIDTH - 16, target.width);
    const h = target.height;

    // SVG evenodd cutout path that carves out the target element
    const cutoutPath = `
        M 0 0
        H ${SCREEN_WIDTH}
        V ${SCREEN_HEIGHT}
        H 0
        Z
        M ${x + r} ${y}
        H ${x + w - r}
        A ${r} ${r} 0 0 1 ${x + w} ${y + r}
        V ${y + h - r}
        A ${r} ${r} 0 0 1 ${x + w - r} ${y + h}
        H ${x + r}
        A ${r} ${r} 0 0 1 ${x} ${y + h - r}
        V ${y + r}
        A ${r} ${r} 0 0 1 ${x + r} ${y}
        Z
    `;

    // Tooltip Speech Bubble Placement
    const tooltipWidth = Math.min(SCREEN_WIDTH - 36, 350);
    const bottomSafe = Math.max(insets.bottom, 16);
    const isBelow = y + h + 180 < SCREEN_HEIGHT - bottomSafe - 20;

    const tooltipPlacement = isBelow
        ? {
              top: y + h + 14,
              width: tooltipWidth,
              left: (SCREEN_WIDTH - tooltipWidth) / 2,
          }
        : {
              bottom: SCREEN_HEIGHT - y + 14,
              width: tooltipWidth,
              left: (SCREEN_WIDTH - tooltipWidth) / 2,
          };

    const cardBgColor = isDark ? '#16251E' : '#FFFFFF';
    const cardBorderColor = isDark ? 'rgba(52, 211, 153, 0.25)' : 'rgba(13, 92, 58, 0.12)';

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={handleFinish}>
            <View style={styles.modalFullContainer}>
                {/* SVG Dimmed Overlay with Pixel-Accurate Transparent Cutout */}
                <Svg width={SCREEN_WIDTH} height={SCREEN_HEIGHT} style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Path d={cutoutPath} fill="rgba(0, 0, 0, 0.72)" fillRule="evenodd" />
                    {/* Dashed Highlighting Frame Around Real Component */}
                    <Rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        rx={r}
                        ry={r}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                        strokeDasharray="6 4"
                        fill="none"
                    />
                </Svg>

                {/* Speech Bubble Tooltip Card with Pointer Arrow */}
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
                    {/* Upward Pointer Arrow (When tooltip is BELOW target) */}
                    {isBelow && (
                        <View style={styles.arrowUpContainer}>
                            <Svg width={20} height={10} viewBox="0 0 20 10">
                                <Polygon points="0,10 10,0 20,10" fill={cardBgColor} />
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
                        {/* Header Row: Step Pill and Skip Tour */}
                        <View style={styles.cardHeaderRow}>
                            <View style={[styles.stepBadgePill, { backgroundColor: isDark ? 'rgba(52, 211, 153, 0.15)' : 'rgba(13, 92, 58, 0.08)' }]}>
                                <Text style={[styles.stepBadgeText, { color: isDark ? '#34D399' : '#0D5C3A', fontFamily: fonts.bold }]}>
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
                                    {isUrdu ? 'چھوڑیں' : 'Skip'}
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

                        {/* Description */}
                        <Text
                            style={[
                                styles.cardDescText,
                                { color: colors.secondaryText, fontFamily: fonts.regular },
                                isUrdu && { textAlign: 'right', fontSize: 13, lineHeight: 20 },
                            ]}
                        >
                            {isUrdu ? step.descUr : step.descEn}
                        </Text>

                        {/* Bottom Actions Row: Back and Next / Got It */}
                        <View style={styles.cardActionsRow}>
                            {currentStep > 0 ? (
                                <TouchableOpacity
                                    style={[styles.backButton, { borderColor: isDark ? '#223629' : '#E5E7EB' }]}
                                    onPress={handlePrev}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="arrow-back" size={15} color={colors.text} />
                                    <Text style={[styles.backButtonText, { color: colors.text, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'پیچھے' : 'Back'}
                                    </Text>
                                </TouchableOpacity>
                            ) : (
                                <View />
                            )}

                            <TouchableOpacity
                                style={[styles.nextButton, { backgroundColor: '#0D5C3A' }]}
                                onPress={handleNext}
                                activeOpacity={0.88}
                            >
                                <Text style={[styles.nextButtonText, { fontFamily: fonts.bold }]}>
                                    {currentStep === steps.length - 1
                                        ? isUrdu
                                            ? 'سمجھ گیا'
                                            : 'Got It'
                                        : isUrdu
                                        ? 'آگے'
                                        : 'Next'}
                                </Text>
                                {currentStep < steps.length - 1 && (
                                    <Ionicons name="arrow-forward" size={15} color="#FFFFFF" style={{ marginLeft: 4 }} />
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Downward Pointer Arrow (When tooltip is ABOVE target) */}
                    {!isBelow && (
                        <View style={styles.arrowDownContainer}>
                            <Svg width={20} height={10} viewBox="0 0 20 10">
                                <Polygon points="0,0 20,0 10,10" fill={cardBgColor} />
                            </Svg>
                        </View>
                    )}
                </Animated.View>
            </View>
        </Modal>
    );
}

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
    modalFullContainer: {
        flex: 1,
    },
    tooltipBubbleWrapper: {
        position: 'absolute',
        zIndex: 999,
    },
    arrowUpContainer: {
        alignItems: 'center',
        marginBottom: -1,
        zIndex: 2,
    },
    arrowDownContainer: {
        alignItems: 'center',
        marginTop: -1,
        zIndex: 2,
    },
    speechBubbleCard: {
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 18,
        paddingTop: 14,
        paddingBottom: 14,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 8,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    stepBadgePill: {
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 10,
    },
    stepBadgeText: {
        fontSize: 12,
        includeFontPadding: false,
    },
    skipTextButton: {
        paddingVertical: 4,
        paddingHorizontal: 6,
    },
    skipText: {
        fontSize: 13,
        includeFontPadding: false,
    },
    cardTitleText: {
        fontSize: 16.5,
        marginBottom: 6,
        includeFontPadding: false,
    },
    cardDescText: {
        fontSize: 13.5,
        lineHeight: 20,
        marginBottom: 14,
        includeFontPadding: false,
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
        paddingVertical: 6,
        borderRadius: 14,
        borderWidth: 1,
        gap: 4,
    },
    backButtonText: {
        fontSize: 13,
        includeFontPadding: false,
    },
    nextButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 16,
        shadowColor: '#0D5C3A',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
    },
    nextButtonText: {
        color: '#FFFFFF',
        fontSize: 13.5,
        includeFontPadding: false,
    },
});
