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
    StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Rect, Polygon } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useWalkthrough } from '../context/WalkthroughContext';
import { soundHapticService } from '../services/soundHapticsService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const STORAGE_KEY_APP_WALKTHROUGH = 'hasSeenAppWalkthrough';
export const STORAGE_KEY_WALKTHROUGH = 'hasSeenWalkthrough';

export type SpotlightScreenKey = 'home' | 'quran' | 'qaza' | 'monthly' | 'surah_reader' | 'progress' | 'azkar' | 'tasbeeh';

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
    targetRefs?: Record<string, React.RefObject<any>>;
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

// 2-3 focused steps per main tab with accurate descriptions
const SCREEN_STEPS: Record<SpotlightScreenKey, SpotlightStep[]> = {
    home: [
        {
            id: 'home_hero',
            stepNumber: '1/3',
            titleEn: 'Daily Inspiration & Reflections',
            titleUr: 'روزانہ کی قرآنی آیت اور ڈائری',
            descEn: 'A fresh inspirational Quran verse every day with translations, prayer streaks, and quick reminders.',
            descUr: 'روزانہ ایک منتخب قرآنی آیت، وظائف اور آپ کے استقلال کا ریکارڈ۔',
            targetKey: 'hero',
        },
        {
            id: 'home_prayers',
            stepNumber: '2/3',
            titleEn: 'Daily Prayers & Adhan Alerts',
            titleUr: 'پانچ نمازیں اور اذان الرٹ',
            descEn: 'Tap any prayer tile to mark it as prayed. Tap the bell icon in the header to set custom Adhan, tone, or silent alerts.',
            descUr: 'نماز ادا کرنے پر نشان لگائیں۔ الگ اذان یا خاموش الرٹ سیٹ کرنے کے لیے اوپر گھنٹی پر ٹیپ کریں۔',
            targetKey: 'prayers',
        },
        {
            id: 'home_tools',
            stepNumber: '3/3',
            titleEn: 'Essential Deen Features',
            titleUr: 'اہم دینی فیچرز',
            descEn: 'Fast access to your Qaza debt tracker, digital Tasbih counter with haptics, and Kaaba Qibla compass.',
            descUr: 'قضا ٹریکر، ڈیجیٹل تسبیح، اور قبلہ رخ نما تک فوری رسائی۔',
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
            titleEn: 'Surah & Juz Reading Flow',
            titleUr: 'سورتوں اور پاروں کی ترتیب',
            descEn: 'Switch between complete 114 Surahs or 30 Juz, and jump straight to your saved bookmarks.',
            descUr: 'سورتوں اور پاروں کے درمیان آسانی سے سوئچ کریں اور بُک مارکس دیکھیں۔',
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
            descEn: 'Whenever you offer a Qaza prayer, tap the +1 button to mark it fulfilled and reduce your backlog.',
            descUr: 'جب بھی کوئی قضا نماز ادا کریں، پلس کے بٹن سے اپنا ریکارڈ کم کریں۔',
            targetKey: 'counter',
        },
        {
            id: 'qaza_sync',
            stepNumber: '3/3',
            titleEn: 'Full Progress & Analytics',
            titleUr: 'مکمل تجزیہ اور ہسٹری',
            descEn: 'Tap here to view your complete recovery roadmap, calculate past years, and view fulfillment logs.',
            descUr: 'تفصیلی تجزیہ، گزشتہ سالوں کا حساب اور مکمل ہسٹری لاگ دیکھیں۔',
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
            descUr: 'پورے مہینے کی نمازوں کا ریکارڈ۔ خانے پر ٹیپ کر کے حالت تبدیل کریں۔',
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
            titleEn: 'Export & Share Records',
            titleUr: 'ریکارڈ ایکسپورٹ کریں',
            descEn: 'Generate verified PDF or image summaries of your prayer matrix to share or print.',
            descUr: 'اپنے ماہانہ چارٹ کا پی ڈی ایف یا تصویری خلاصہ محفوظ کریں یا شیئر کریں۔',
            targetKey: 'habits',
        },
    ],
    surah_reader: [
        {
            id: 'reader_settings',
            stepNumber: '1/2',
            titleEn: 'Customize Script, Font & Colors',
            titleUr: 'رسم الخط، فونٹ اور رنگ تبدیل کریں',
            descEn: 'Tap the sliders icon to switch between Indo-Pak & Madani Uthmani scripts, resize text, or change reading colors.',
            descUr: 'پاک و ہند یا مدنی رسم الخط، فونٹ کا سائز اور رنگ تبدیل کرنے کے لیے یہاں ٹیپ کریں۔',
            targetKey: 'settings',
        },
        {
            id: 'reader_bookmark',
            stepNumber: '2/2',
            titleEn: 'Save & Resume Bookmarks',
            titleUr: 'بک مارکس محفوظ کریں',
            descEn: 'Tap the bookmark icon or any verse to save your reading spot and jump back anytime.',
            descUr: 'اپنی تلاوت کی جگہ محفوظ کرنے کے لیے بک مارک آئیکن یا کسی بھی آیت پر ٹیپ کریں۔',
            targetKey: 'bookmark',
        },
    ],
    progress: [
        {
            id: 'progress_overview',
            stepNumber: '1/2',
            titleEn: 'Track Your Worship Trends',
            titleUr: 'اپنی عبادات کا جائزہ لیں',
            descEn: 'View your prayer consistency, Qaza completion progress, and weekly activity charts in one place.',
            descUr: 'اپنی نمازوں کی پابندی، قضا کی تکمیل اور ہفتہ وار کارکردگی کے چارٹس یہاں دیکھیں۔',
            targetKey: 'overview',
        },
        {
            id: 'progress_charts',
            stepNumber: '2/2',
            titleEn: 'Switch Timeframes & Details',
            titleUr: 'تفصیلات اور رپورٹس دیکھیں',
            descEn: 'Explore breakdowns by prayer and timeframe to stay motivated and spot areas to improve.',
            descUr: 'بہتری کے لیے ہر نماز اور وقت کے لحاظ سے تفصیلی رپورٹس دیکھیں۔',
            targetKey: 'charts',
        },
    ],
    azkar: [
        {
            id: 'azkar_categories',
            stepNumber: '1/2',
            titleEn: 'Daily Azkar & Surahs',
            titleUr: 'روزانہ کے اذکار اور سورتیں',
            descEn: 'Browse Morning, Evening, After-Prayer Azkar, and daily Surahs like Yaseen, Mulk, and Kahf.',
            descUr: 'صبح و شام کے اذکار، نماز کے بعد کی دعائیں اور روزانہ کی سورتیں یہاں پڑھیں۔',
            targetKey: 'categories',
        },
        {
            id: 'azkar_counter',
            stepNumber: '2/2',
            titleEn: 'Tap to Count & Read',
            titleUr: 'تسبیح اور تلاوت کریں',
            descEn: 'Open any card to read Arabic with translation and track your daily repetitions effortlessly.',
            descUr: 'عربی متن، ترجمہ اور تعداد گننے کے لیے کسی بھی کارڈ پر ٹیپ کریں۔',
            targetKey: 'counter',
        },
    ],
    tasbeeh: [
        {
            id: 'tasbeeh_counter',
            stepNumber: '1/1',
            titleEn: 'Digital Tasbih Counter',
            titleUr: 'ڈیجیٹل تسبیح کاؤنٹر',
            descEn: 'Tap anywhere on the counter ring to count your dhikr, switch presets, or reset when finished.',
            descUr: 'ذکر گننے کے لیے کاؤنٹر پر ٹیپ کریں، تسبیح تبدیل کریں یا مکمل ہونے پر ری سیٹ کریں۔',
            targetKey: 'counter',
        },
    ],
};

export default function WalkthroughModal({
    visible,
    onClose,
    screenKey = 'home',
    targets,
    targetRefs,
    onStepChange,
}: WalkthroughModalProps) {
    const insets = useSafeAreaInsets();
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();
    const [currentStep, setCurrentStep] = useState(0);
    const [liveLayout, setLiveLayout] = useState<WalkthroughTargetLayout | null>(null);
    const { getTargetRef } = useWalkthrough();

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const translateYAnim = useRef(new Animated.Value(6)).current;

    const steps = SCREEN_STEPS[screenKey] || SCREEN_STEPS.home;
    const step = steps[currentStep] || steps[0];

    // Reset when modal opens
    useEffect(() => {
        if (visible) {
            setCurrentStep(0);
            measureTarget(0);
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
        } else {
            setLiveLayout(null);
        }
    }, [visible, screenKey]);

    // Measure live layout on step change
    useEffect(() => {
        if (visible) {
            measureTarget(currentStep);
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

    const measureTarget = (stepIndex: number) => {
        const targetStep = steps[stepIndex] || steps[0];
        const ref =
            targetRefs?.[targetStep.targetKey] ||
            getTargetRef(`${screenKey}_${targetStep.targetKey}`) ||
            getTargetRef(targetStep.targetKey);
        if (ref?.current && typeof ref.current.measureInWindow === 'function') {
            const executeMeasure = () => {
                if (ref?.current && typeof ref.current.measureInWindow === 'function') {
                    try {
                        ref.current.measureInWindow((x: number, y: number, width: number, height: number) => {
                            if (width > 0 && height > 0) {
                                const { width: winWidth, height: winHeight } = Dimensions.get('window');
                                const statusBarOffset = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0;
                                const clampedLeft = Math.max(4, Math.min(Math.round(x), winWidth - 20));
                                const clampedTop = Math.max(4, Math.min(Math.round(y + statusBarOffset), winHeight - 20));
                                const clampedWidth = Math.min(Math.round(width), winWidth - clampedLeft - 4);
                                const clampedHeight = Math.min(Math.round(height), winHeight - clampedTop - 4);
                                if (clampedWidth > 8 && clampedHeight > 8) {
                                    setLiveLayout({
                                        left: clampedLeft,
                                        top: clampedTop,
                                        width: clampedWidth,
                                        height: clampedHeight,
                                        borderRadius: 16,
                                    });
                                } else {
                                    setLiveLayout(null);
                                }
                            }
                        });
                    } catch {
                        // Non-blocking fallback
                    }
                }
            };
            executeMeasure();
            setTimeout(executeMeasure, 100);
            setTimeout(executeMeasure, 280);
        } else {
            setLiveLayout(null);
        }
    };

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

    // Compute pixel-accurate target rectangle from live ref measurement (no rigid coordinates)
    const getTargetCoordinates = (): WalkthroughTargetLayout | null => {
        if (liveLayout && liveLayout.width && liveLayout.height) {
            return liveLayout;
        }
        const passedTarget = targets?.[step.targetKey];
        if (passedTarget && passedTarget.width && passedTarget.height) {
            return {
                left: passedTarget.x ?? passedTarget.left ?? 16,
                top: passedTarget.y ?? passedTarget.top ?? 100,
                width: passedTarget.width,
                height: passedTarget.height,
                borderRadius: passedTarget.borderRadius ?? 16,
            };
        }
        return null;
    };

    const target = getTargetCoordinates();
    const hasMeasuredTarget = Boolean(target && target.width && target.height);
    const r = target?.borderRadius || 16;
    const padding = 6;
    const targetWidth = target?.width ?? 0;
    const targetHeight = target?.height ?? 0;
    const x = hasMeasuredTarget ? Math.max(6, Math.min(SCREEN_WIDTH - targetWidth - 6, (target?.left ?? 16) - padding)) : 0;
    const y = hasMeasuredTarget ? Math.max(0, (target?.top ?? 0) - padding) : 0;
    const w = hasMeasuredTarget ? Math.min(SCREEN_WIDTH - 12, targetWidth + padding * 2) : 0;
    const h = hasMeasuredTarget ? targetHeight + padding * 2 : 0;

    // SVG evenodd cutout path (or full-screen dim when using centered fallback tooltip)
    const cutoutPath = hasMeasuredTarget
        ? `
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
    `
        : `
        M 0 0
        H ${SCREEN_WIDTH}
        V ${SCREEN_HEIGHT}
        H 0
        Z
    `;

    // Tooltip Speech Bubble Placement (anchored to target, or cleanly centered fallback)
    const tooltipWidth = Math.min(SCREEN_WIDTH - 36, 350);
    const bottomSafe = Math.max(insets.bottom, 16);
    const isBelow = hasMeasuredTarget && y + h + 180 < SCREEN_HEIGHT - bottomSafe - 20;

    const tooltipPlacement = !hasMeasuredTarget
        ? {
              top: Math.round((SCREEN_HEIGHT - 210) / 2),
              width: tooltipWidth,
              left: (SCREEN_WIDTH - tooltipWidth) / 2,
          }
        : isBelow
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
    const cardLeft = (SCREEN_WIDTH - tooltipWidth) / 2;
    const arrowLeft = hasMeasuredTarget
        ? Math.max(16, Math.min(Math.round(x + w / 2 - cardLeft - 10), tooltipWidth - 36))
        : (tooltipWidth - 20) / 2;

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={handleFinish}
            statusBarTranslucent={true}
        >
            <View style={styles.modalFullContainer}>
                {/* SVG Dimmed Overlay with Smooth Transparent Cutout (No Dotted Border) */}
                <Svg width={SCREEN_WIDTH} height={SCREEN_HEIGHT} style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Path d={cutoutPath} fill="rgba(0, 0, 0, 0.72)" fillRule="evenodd" />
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
                    {hasMeasuredTarget && isBelow && (
                        <View style={[styles.arrowUpContainer, { alignSelf: 'flex-start', marginLeft: arrowLeft }]}>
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
                    {hasMeasuredTarget && !isBelow && (
                        <View style={[styles.arrowDownContainer, { alignSelf: 'flex-start', marginLeft: arrowLeft }]}>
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
