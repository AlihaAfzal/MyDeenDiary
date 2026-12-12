import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    PixelRatio,
    Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Path, Polygon } from 'react-native-svg';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useWalkthrough } from '../context/WalkthroughContext';
import { soundHapticService } from '../services/soundHapticsService';

const CARD_MARGIN = 18;
const DASHBOARD_HIGHLIGHT_PADDING_X = 8;
const SCRIM_COLOR = 'rgba(0, 0, 0, 0.72)';
const ARROW_HALF_WIDTH = 10;
const ARROW_HEIGHT = 10;

export type SpotlightScreenKey = 'home' | 'quran' | 'qaza' | 'monthly' | 'surah_reader' | 'progress' | 'azkar' | 'azkar_category' | 'letters' | 'qibla' | 'tasbeeh';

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
    visitKey?: string;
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
    targetKey?: string;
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
            stepNumber: '1/2',
            titleEn: 'Search Any Surah or Juz',
            titleUr: 'سورۃ یا پارہ تلاش کریں',
            descEn: 'Quickly find any Surah by name or number, or switch tabs to read section by section.',
            descUr: 'کسی بھی سورۃ کو نام یا نمبر سے تلاش کریں یا پاروں کے حساب سے پڑھیں۔',
            targetKey: 'search',
        },
        {
            id: 'quran_resume',
            stepNumber: '2/2',
            titleEn: 'Surah & Juz Reading Flow',
            titleUr: 'سورتوں اور پاروں کی ترتیب',
            descEn: 'Use these tabs to browse all 114 surahs or all 30 juz.',
            descUr: 'ان ٹیبز سے ۱۱۴ سورتیں یا ۳۰ پارے دیکھیں۔',
            targetKey: 'resume',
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
            id: 'azkar_overview',
            stepNumber: '1/1',
            titleEn: 'Dua and Azkar',
            titleUr: 'دعائیں اور اذکار',
            descEn: 'Explore Morning, Evening, and After-Prayer Azkar, read daily Surahs, or add your own duas.',
            descUr: 'صبح، شام اور نماز کے بعد کے اذکار دیکھیں، روزانہ کی سورتیں پڑھیں یا اپنی دعائیں شامل کریں۔',
        },
    ],
    azkar_category: [
        {
            id: 'azkar_counter',
            stepNumber: '1/1',
            titleEn: 'Tap to Count',
            titleUr: 'گنتی کے لیے ٹیپ کریں',
            descEn: 'After each recitation, tap the counter on the item to record one repetition. The number beside it is the recitation goal.',
            descUr: 'ہر بار پڑھنے کے بعد اس ذکر کے کاؤنٹر پر ٹیپ کریں۔ ساتھ والا عدد بتاتا ہے کہ اسے کتنی بار پڑھنا ہے۔',
            targetKey: 'firstItem',
        },
    ],
    letters: [
        {
            id: 'letters_write',
            stepNumber: '1/1',
            titleEn: 'Letters to Allah',
            titleUr: 'اللہ کے حضور خطوط',
            descEn: 'Tap the compose button to write a letter about a dua, a worry, or something you are grateful for. Try a prompt if you need help getting started.',
            descUr: 'دعا، فکر یا شکر کے کسی موضوع پر خط لکھنے کے لیے قلم کے بٹن پر ٹیپ کریں۔ آغاز کے لیے کوئی تجویز منتخب کر سکتے ہیں۔',
        },
    ],
    qibla: [
        {
            id: 'qibla_compass',
            stepNumber: '1/1',
            titleEn: 'Find the Qibla',
            titleUr: 'قبلہ تلاش کریں',
            descEn: 'Hold your phone flat and turn until the compass shows you are aligned. Use your current location or choose a city from the header.',
            descUr: 'فون کو سیدھا اور ہموار رکھیں اور رخ بدلیں یہاں تک کہ قطب نما قبلے کی سمت دکھائے۔ اپنا موجودہ مقام استعمال کریں یا اوپر سے شہر منتخب کریں۔',
            targetKey: 'compass',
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

export const WALKTHROUGH_DELAY_MS = 1250;

function getSpotlightStorageKey(visitKey: string, email: string | null) {
    const emailKey = email?.trim().toLowerCase() || 'guest';
    return `hasSeenSpotlight_${visitKey}_${emailKey}`;
}

export function useFirstWalkthrough(visitKey: string | null, legacyVisitKeys?: string[]) {
    const [visibleKey, setVisibleKey] = useState<string | null>(null);

    useFocusEffect(useCallback(() => {
        if (!visitKey) return;

        let active = true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        setVisibleKey(null);

        const checkSeen = async () => {
            const email = await AsyncStorage.getItem('userEmail');
            const seen = await AsyncStorage.getItem(getSpotlightStorageKey(visitKey, email));
            if (!seen && legacyVisitKeys?.length) {
                const priorVisits = await AsyncStorage.multiGet(legacyVisitKeys.map(key => getSpotlightStorageKey(key, email)));
                if (priorVisits.some(([, value]) => value === 'true')) {
                    await AsyncStorage.setItem(getSpotlightStorageKey(visitKey, email), 'true');
                    return;
                }
            }
            if (active && !seen) {
                timer = setTimeout(() => setVisibleKey(visitKey), WALKTHROUGH_DELAY_MS);
            }
        };
        void checkSeen().catch(() => {});
        return () => {
            active = false;
            clearTimeout(timer);
            setVisibleKey(null);
        };
    }, [visitKey, legacyVisitKeys]));

    return {
        visible: visitKey !== null && visibleKey === visitKey,
        onClose: () => setVisibleKey(null),
    };
}

export default function WalkthroughModal(props: WalkthroughModalProps) {
    if (!props.visible) return null;
    return <WalkthroughContent key={props.visitKey ?? props.screenKey ?? 'home'} {...props} />;
}

function WalkthroughContent({
    onClose,
    screenKey = 'home',
    visitKey = screenKey,
    targets,
    targetRefs,
    onStepChange,
}: WalkthroughModalProps) {
    const insets = useSafeAreaInsets();
    const { isUrdu, fonts } = useLanguage();
    const { colors, isDark } = useTheme();
    const cardText = isDark ? '#F5FBF7' : '#173D2A';
    const cardSecondaryText = isDark ? '#C9D8D1' : '#48665A';
    const { getTargetRef } = useWalkthrough();

    const rootRef = useRef<React.ComponentRef<typeof View>>(null);
    const modalReadyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [viewport, setViewport] = useState({ width: 0, height: 0 });
    const [cardLayout, setCardLayout] = useState<{ stepId: string; width: number; height: number } | null>(null);
    const [currentStep, setCurrentStep] = useState(0);
    const [modalReady, setModalReady] = useState(false);
    const [measurement, setMeasurement] = useState<{
        stepId: string;
        layout: WalkthroughTargetLayout | null;
    } | null>(null);

    const steps = SCREEN_STEPS[screenKey];
    const step = steps[currentStep];
    const targetKey = step.targetKey;
    const waitForModalShow = currentStep === 0 && screenKey === 'surah_reader';
    const scrollsOnStepChange = Boolean(onStepChange);
    const targetRef = targetKey ? targetRefs?.[targetKey] ||
        getTargetRef(`${screenKey}_${targetKey}`) ||
        getTargetRef(targetKey) : undefined;

    useEffect(() => () => {
        if (modalReadyTimer.current) clearTimeout(modalReadyTimer.current);
    }, []);

    useEffect(() => {
        onStepChange?.(currentStep);
    }, [currentStep, onStepChange]);

    useEffect(() => {
        if (!targetRef || viewport.width <= 0 || viewport.height <= 0 || (waitForModalShow && !modalReady)) return;

        let active = true;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const finishMeasurement = (layout: WalkthroughTargetLayout | null, retry: boolean) => {
            if (!active) return;
            if (!layout && retry) {
                timer = setTimeout(() => measureTarget(false), 120);
                return;
            }
            active = false;
            clearTimeout(fallbackTimer);
            setMeasurement({ stepId: step.id, layout });
        };

        const measureTarget = (retry: boolean) => {
            const root = rootRef.current;
            const target = targetRef.current;
            if (!root || typeof target?.measureInWindow !== 'function') {
                finishMeasurement(null, retry);
                return;
            }

            root.measureInWindow((rootX, rootY) => {
                if (!active) return;

                target.measureInWindow((x: number, y: number, width: number, height: number) => {
                    const valid = [rootX, rootY, x, y, width, height].every(Number.isFinite)
                        && width > 0 && height > 0;
                    finishMeasurement(valid ? { x: x - rootX, y: y - rootY, width, height } : null, retry);
                });
            });
        };

        // Let scrolling targets and the reader bookmark settle before measuring.
        const scrollDelay = scrollsOnStepChange
            ? (currentStep === 0 ? 180 : 280)
            : screenKey === 'surah_reader' && step.id === 'reader_bookmark' ? 120 : 0;
        const fallbackTimer = setTimeout(() => finishMeasurement(null, false), scrollDelay + 500);
        if (scrollDelay) {
            timer = setTimeout(() => measureTarget(true), scrollDelay);
        } else {
            measureTarget(true);
        }
        return () => {
            active = false;
            clearTimeout(timer);
            clearTimeout(fallbackTimer);
        };
    }, [step.id, currentStep, targetRef, viewport.width, viewport.height, scrollsOnStepChange, waitForModalShow, modalReady]);

    const seenWrite = useRef<Promise<void> | null>(null);
    const markAsSeen = () => {
        if (!seenWrite.current) {
            seenWrite.current = AsyncStorage.getItem('userEmail')
                .then(email => AsyncStorage.setItem(getSpotlightStorageKey(visitKey, email), 'true'))
                .catch(() => { seenWrite.current = null; });
        }
        return seenWrite.current;
    };

    const handleFinish = async () => {
        soundHapticService.triggerFeedback();
        await markAsSeen();
        onClose();
    };

    const handleNext = () => {
        soundHapticService.triggerFeedback();
        if (currentStep < steps.length - 1) {
            setMeasurement(null);
            setCurrentStep(currentStep + 1);
        } else {
            handleFinish();
        }
    };

    const handlePrev = () => {
        soundHapticService.triggerFeedback();
        if (currentStep > 0) {
            setMeasurement(null);
            setCurrentStep(currentStep - 1);
        }
    };

    const target = (measurement?.stepId === step.id ? measurement.layout : null)
        ?? (targetKey ? targets?.[targetKey] : undefined);
    const targetX = target?.x ?? target?.left;
    const targetY = target?.y ?? target?.top;
    const targetWidth = target?.width ?? 0;
    const targetHeight = target?.height ?? 0;
    const { width, height } = viewport;
    const round = PixelRatio.roundToNearestPixel;
    const targetLeft = Math.max(0, round(targetX ?? 0));
    const targetRight = Math.min(width, round((targetX ?? 0) + targetWidth));
    const top = Math.max(0, round(targetY ?? 0));
    const bottom = Math.min(height, round((targetY ?? 0) + targetHeight));
    const hasTarget = targetX !== undefined && targetY !== undefined && targetRight > targetLeft && bottom > top;
    const highlightPaddingX = hasTarget && screenKey === 'home' ? DASHBOARD_HIGHLIGHT_PADDING_X : 0;
    const left = Math.max(0, targetLeft - highlightPaddingX);
    const right = Math.min(width, targetRight + highlightPaddingX);
    const targetCenter = targetX === undefined ? width / 2 : targetX + targetWidth / 2;
    const arrowX = Math.max(targetLeft, Math.min(targetCenter, targetRight));

    const cardWidth = Math.max(0, Math.min(width - CARD_MARGIN * 2, 350));
    const centeredLeft = (width - cardWidth) / 2;
    const minCardLeft = Math.max(0, arrowX - cardWidth + ARROW_HALF_WIDTH);
    const maxCardLeft = Math.min(width - cardWidth, arrowX - ARROW_HALF_WIDTH);
    const anchoredLeft = Math.min(width - cardWidth, Math.max(minCardLeft, Math.min(centeredLeft, maxCardLeft)));
    const cardHeight = cardLayout?.stepId === step.id && Math.abs(cardLayout.width - cardWidth) <= 1
        ? cardLayout.height
        : 0;
    const safeTop = insets.top + 12;
    const safeBottom = height - insets.bottom - 12;
    const spaceAbove = top - safeTop;
    const spaceBelow = safeBottom - bottom;
    const requiredSpace = cardHeight + ARROW_HEIGHT + 4;
    const isBelow = spaceBelow >= requiredSpace || (spaceAbove < requiredSpace && spaceBelow >= spaceAbove);
    const preferredTop = isBelow ? bottom + ARROW_HEIGHT + 4 : top - requiredSpace;
    const cardTop = Math.max(safeTop, Math.min(preferredTop, safeBottom - cardHeight));

    const highlightWidth = right - left;
    const highlightHeight = bottom - top;
    const radius = Math.max(0, Math.min(target?.borderRadius ?? 14, highlightWidth / 2, highlightHeight / 2));
    // Each path fills one corner of the opening.
    const cornerPaths = [
        `M 0 ${radius} V 0 H ${radius} A ${radius} ${radius} 0 0 0 0 ${radius} Z`,
        `M ${highlightWidth - radius} 0 H ${highlightWidth} V ${radius} A ${radius} ${radius} 0 0 0 ${highlightWidth - radius} 0 Z`,
        `M ${highlightWidth} ${highlightHeight - radius} V ${highlightHeight} H ${highlightWidth - radius} A ${radius} ${radius} 0 0 0 ${highlightWidth} ${highlightHeight - radius} Z`,
        `M ${radius} ${highlightHeight} H 0 V ${highlightHeight - radius} A ${radius} ${radius} 0 0 0 ${radius} ${highlightHeight} Z`,
    ];
    const waitingForPlacement = (targetRef && measurement?.stepId !== step.id) || (hasTarget && cardHeight <= 0);
    const tooltipOpacity = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        tooltipOpacity.setValue(0);
        if (!width || waitingForPlacement) return;
        const animation = Animated.timing(tooltipOpacity, { toValue: 1, duration: 220, useNativeDriver: true });
        animation.start();
        return () => animation.stop();
    }, [step.id, waitingForPlacement, width, tooltipOpacity]);
    const tooltipPlacement = hasTarget && cardHeight > 0 ? {
        position: 'absolute' as const,
        top: cardTop,
        left: anchoredLeft,
    } : undefined;

    return (
        <Modal
            visible
            transparent
            animationType="fade"
            onShow={() => {
                void markAsSeen();
                if (waitForModalShow) {
                    modalReadyTimer.current = setTimeout(() => setModalReady(true), 350);
                }
            }}
            onRequestClose={handleFinish}
            statusBarTranslucent
            navigationBarTranslucent
        >
            <View
                ref={rootRef}
                collapsable={false}
                style={styles.modalFullContainer}
                onLayout={({ nativeEvent: { layout } }) => {
                    setViewport({ width: layout.width, height: layout.height });
                }}
            >
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    {hasTarget ? (
                        <>
                            <View style={[styles.scrim, { top: 0, left: 0, right: 0, height: top }]} />
                            <View style={[styles.scrim, { top: bottom, left: 0, right: 0, bottom: 0 }]} />
                            <View style={[styles.scrim, { top, left: 0, width: left, height: bottom - top }]} />
                            <View style={[styles.scrim, { top, left: right, right: 0, height: bottom - top }]} />
                            {radius > 0 && (
                                <Svg width={highlightWidth} height={highlightHeight} style={{ position: 'absolute', left, top }}>
                                    {cornerPaths.map((path, index) => <Path key={index} d={path} fill={SCRIM_COLOR} />)}
                                </Svg>
                            )}
                        </>
                    ) : (
                        <View style={[StyleSheet.absoluteFill, styles.scrim]} />
                    )}
                </View>

                <Animated.View
                    key={step.id}
                    pointerEvents={waitingForPlacement ? 'none' : 'auto'}
                    style={[{ width: cardWidth, opacity: tooltipOpacity }, tooltipPlacement]}
                    onLayout={({ nativeEvent: { layout } }) => {
                        if (layout.width > 0) {
                            setCardLayout({ stepId: step.id, width: layout.width, height: layout.height });
                        }
                    }}
                >
                    {tooltipPlacement && (
                        <Svg
                            pointerEvents="none"
                            width={ARROW_HALF_WIDTH * 2}
                            height={ARROW_HEIGHT}
                            style={[
                                styles.arrow,
                                { left: arrowX - anchoredLeft - ARROW_HALF_WIDTH },
                                isBelow ? { top: 1 - ARROW_HEIGHT } : { bottom: 1 - ARROW_HEIGHT },
                            ]}
                        >
                            <Polygon
                                points={isBelow
                                    ? `0,${ARROW_HEIGHT} ${ARROW_HALF_WIDTH},0 ${ARROW_HALF_WIDTH * 2},${ARROW_HEIGHT}`
                                    : `0,0 ${ARROW_HALF_WIDTH},${ARROW_HEIGHT} ${ARROW_HALF_WIDTH * 2},0`}
                                fill={colors.primaryLight}
                            />
                        </Svg>
                    )}

                    {/* Speech Bubble Card Container */}
                    <View style={[styles.speechBubbleCard, { backgroundColor: colors.primaryLight }]}>
                        {/* Header Row: Step Pill and Skip Tour */}
                        <View style={styles.cardHeaderRow}>
                            <View style={[styles.stepBadgePill, { backgroundColor: isDark ? '#2C5942' : '#D8EBE0' }]}>
                                <Text style={[styles.stepBadgeText, { color: cardText, fontFamily: fonts.bold }]}>
                                    {step.stepNumber}
                                </Text>
                            </View>

                            <TouchableOpacity
                                onPress={handleFinish}
                                style={styles.skipTextButton}
                                activeOpacity={0.7}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                                <Text style={[styles.skipText, { color: cardSecondaryText, fontFamily: fonts.medium }]}>
                                    {isUrdu ? 'چھوڑیں' : 'Skip'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Title */}
                        <Text
                            style={[
                                styles.cardTitleText,
                                { color: cardText, fontFamily: fonts.bold },
                                isUrdu && { textAlign: 'right', fontSize: 17 },
                            ]}
                        >
                            {isUrdu ? step.titleUr : step.titleEn}
                        </Text>

                        {/* Description */}
                        <Text
                            style={[
                                styles.cardDescText,
                                { color: cardSecondaryText, fontFamily: fonts.regular },
                                isUrdu && { textAlign: 'right', fontSize: 13, lineHeight: 20 },
                            ]}
                        >
                            {isUrdu ? step.descUr : step.descEn}
                        </Text>

                        {/* Bottom Actions Row: Back and Next / Got It */}
                        <View style={styles.cardActionsRow}>
                            {currentStep > 0 ? (
                                <TouchableOpacity
                                    style={[styles.backButton, { borderColor: isDark ? '#637D71' : '#9DC5AA' }]}
                                    onPress={handlePrev}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="arrow-back" size={15} color={cardText} />
                                    <Text style={[styles.backButtonText, { color: cardText, fontFamily: fonts.medium }]}>
                                        {isUrdu ? 'پیچھے' : 'Back'}
                                    </Text>
                                </TouchableOpacity>
                            ) : (
                                <View />
                            )}

                            <TouchableOpacity
                                style={styles.nextButton}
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
        justifyContent: 'center',
        alignItems: 'center',
    },
    scrim: {
        position: 'absolute',
        backgroundColor: SCRIM_COLOR,
    },
    arrow: {
        position: 'absolute',
        zIndex: 1,
    },
    speechBubbleCard: {
        borderRadius: 16,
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
        backgroundColor: '#344940',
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
        borderColor: '#637D71',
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
        backgroundColor: '#21543C',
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
