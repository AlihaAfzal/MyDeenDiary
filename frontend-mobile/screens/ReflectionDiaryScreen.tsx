import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Image,
    PanResponder,
    Pressable,
    TouchableOpacity,
    TextInput,
    Modal,
    Alert,
    ActivityIndicator,
    Keyboard,
    KeyboardAvoidingView,
    AppState,
} from 'react-native';
import WalkthroughModal, { useFirstWalkthrough } from '../components/WalkthroughModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';
import { Asset, getPermissionsAsync, requestPermissionsAsync } from 'expo-media-library';
import { Platform } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic, URDU_CURATED_FONTS, UrduFontOption } from '../context/ArabicContext';
import { soundHapticService } from '../services/soundHapticsService';
import { getLetterDraftKey, getLocalDateStr } from '../services/trackingService';
import {
    deleteSyncedReflection, enterLetterScreen, getLetterStorageKey as getStorageKey,
    getLetterSyncId as syncId, getPendingDeletionKey, readPendingDeletions,
    retryPendingLetters, syncReflection, waitForBackgroundLetterRetry,
} from '../services/letterSync';
import { API_BASE_URL, fetchAccount } from './config';

export type LetterMood = 'Peaceful' | 'Anxious' | 'Grateful' | 'Repentant' | 'Hopeful';

const MOOD_EMOJI: Record<LetterMood, string> = {
    Peaceful: '😌', Anxious: '😟', Grateful: '🥰', Repentant: '😔', Hopeful: '🙂',
};
const LETTER_MONTH_NAMES = [
    ['january', 'jan', 'جنوری'], ['february', 'feb', 'فروری'], ['march', 'mar', 'مارچ'],
    ['april', 'apr', 'اپریل'], ['may', 'مئی'], ['june', 'jun', 'جون'],
    ['july', 'jul', 'جولائی'], ['august', 'aug', 'اگست'], ['september', 'sep', 'sept', 'ستمبر'],
    ['october', 'oct', 'اکتوبر'], ['november', 'nov', 'نومبر'], ['december', 'dec', 'دسمبر'],
];

function getLetterDateFilter(query: string): ((date: string) => boolean) | undefined {
    const dateQuery = query.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, digit =>
        String(digit.charCodeAt(0) & 0xf)
    );
    const dateParts = (date: string) => date.split('-').map(Number);

    if (/^\d{1,2}$/.test(dateQuery)) {
        const number = Number(dateQuery);
        return date => {
            const [, month, day] = dateParts(date);
            return month === number || day === number;
        };
    }

    const dayMonth = /^(\d{1,2})(?:\s+|[/-])(\d{1,2})$/.exec(dateQuery);
    if (dayMonth) {
        return date => {
            const [, month, day] = dateParts(date);
            return day === Number(dayMonth[1]) && month === Number(dayMonth[2]);
        };
    }

    const isoDate = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(dateQuery);
    if (isoDate) {
        return date => {
            const [year, month, day] = dateParts(date);
            return year === Number(isoDate[1])
                && (!isoDate[2] || month === Number(isoDate[2]))
                && (!isoDate[3] || day === Number(isoDate[3]));
        };
    }

    const [monthName, yearText, extra] = dateQuery.split(/\s+/);
    const monthIndex = LETTER_MONTH_NAMES.findIndex(names => names.includes(monthName.replace(/\.$/, '')));
    if (monthIndex >= 0 && !extra && (!yearText || /^\d{4}$/.test(yearText))) {
        return date => {
            const [year, month] = dateParts(date);
            return month === monthIndex + 1 && (!yearText || year === Number(yearText));
        };
    }
}

const GRID_SPACING = 16;
const LETTERS_HEADING_SIZE = 18;
const LETTER_STICKERS = [
    {
        id: 'moon', en: 'Crescent moon', ur: 'چاند', fill: '#F8D683', ink: '#986B41',
        shape: 'M30 5C17 2 7 12 8 25c1 12 13 19 24 14 5-2 8-6 9-10C27 36 17 22 23 12c2-3 4-5 7-7Z',
        detail: 'M33 12h8m-4-4v8m-23 9c1 4 4 7 8 9'
    },
    {
        id: 'stars', en: 'Sparkles', ur: 'ستارے', fill: '#FFE3A0', ink: '#A47045',
        shape: 'M23 6c1 10 5 14 15 16-10 2-14 6-16 16-2-10-6-14-15-16C17 20 21 16 23 6Z M35 32l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z',
        detail: 'M8 8v8m-4-4h8m20-9 2 3'
    },
    {
        id: 'heart', en: 'Heart', ur: 'دل', fill: '#F5B5BB', ink: '#995F68',
        shape: 'M23 39C15 33 5 26 5 17c0-8 11-12 18-3 6-10 18-7 18 2 0 9-10 17-18 23Z',
        detail: 'M11 18c0-3 3-5 6-4m19 20 3 3m2-8 4 1'
    },
    {
        id: 'leaf', en: 'Leaves', ur: 'پتے', fill: '#C9DEA5', ink: '#567656',
        shape: 'M23 28C15 26 9 21 9 11c8 1 14 5 16 12C27 13 33 8 42 7c0 11-7 18-16 20-2 9-9 13-19 13 2-7 7-11 16-12Z',
        detail: 'M13 42c11-7 17-17 23-29M16 18l9 9'
    },
    {
        id: 'flower', en: 'Blossom', ur: 'پھول', fill: '#F4C4D5', ink: '#9C6679',
        shape: 'M23 16C18 5 25 2 29 8c2 3 1 6 0 9 10-6 16 0 11 6-3 3-6 2-9 2 7 7 5 15-2 14-4-1-5-5-6-9-4 10-13 11-14 4-1-3 2-7 6-9-10 0-13-7-7-10 4-2 8 0 15 1Z',
        detail: 'M22 22h.1m4 0h.1m-5 4c2 2 4 2 6 0M38 7l3-3'
    },
    {
        id: 'cloud', en: 'Cloud', ur: 'بادل', fill: '#D5DDF7', ink: '#667698',
        shape: 'M12 35C2 35 3 22 12 21c0-8 11-12 16-5 6-4 13 0 13 6 8 2 5 13-2 13Z',
        detail: 'M17 26h.1m12 0h.1m-9 2c2 3 4 3 6 0m8-20 3 2m2-7 1 4'
    },
    {
        id: 'butterfly', en: 'Butterfly', ur: 'تتلی', fill: '#D9C0EE', ink: '#805C9A',
        shape: 'M23 24C17 10 7 5 5 13c-2 7 3 12 13 15-8 0-11 8-5 11 5 2 10-3 11-10 2 7 7 11 12 8 5-3 1-10-6-10 9-4 14-10 11-16-3-7-13-1-18 13Z',
        detail: 'M24 23v10m-2-11-5-5m8 5 3-6m-15 4 4 3m17-5-4 4'
    },
] as const;
type LetterSticker = typeof LETTER_STICKERS[number]['id'];
type StickerPlacement = { x: number; y: number; size: number };
type StickerBox = { left: number; top: number; size: number };

const STICKERS_PER_ROW = 5;
const STICKER_STEP = 40;
const DEFAULT_STICKER_SIZE = 34;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function StickerArt({ sticker, size }: { sticker: typeof LETTER_STICKERS[number]; size: number }) {
    return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
            <Path d={sticker.shape} fill={sticker.fill} stroke={sticker.ink} strokeWidth={1.5} strokeLinejoin="round" />
            <Path d={sticker.detail} fill="none" stroke={sticker.ink} strokeWidth={1.5} strokeLinecap="round" />
        </Svg>
    );
}

function MovableSticker({
    sticker, box, width, height, selected, accent, isUrdu, onSelect, onChange, onRemove, onGesture,
}: {
    sticker: typeof LETTER_STICKERS[number];
    box: StickerBox;
    width: number;
    height: number;
    selected: boolean;
    accent: string;
    isUrdu: boolean;
    onSelect: () => void;
    onChange: (box: StickerBox) => void;
    onRemove: () => void;
    onGesture: (active: boolean) => void;
}) {
    const [preview, setPreview] = useState<StickerBox | null>(null);
    const startBox = useRef(box);
    const pendingBox = useRef<StickerBox | null>(null);
    const latest = useRef({ box, width, height, onSelect, onChange, onGesture });
    latest.current = { box, width, height, onSelect, onChange, onGesture };
    const shown = preview || box;

    const [moveGesture, resizeGesture] = useMemo(() => [false, true].map(resize => PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
            startBox.current = latest.current.box;
            pendingBox.current = null;
            latest.current.onSelect();
            latest.current.onGesture(true);
        },
        onPanResponderMove: (_, { dx, dy }) => {
            const start = startBox.current;
            const { width, height } = latest.current;
            const next = resize ? {
                ...start,
                size: clamp(start.size + (dx + dy) / 2, 24, Math.min(160, width - start.left, height - start.top)),
            } : {
                ...start,
                left: clamp(start.left + dx, 0, width - start.size),
                top: clamp(start.top + dy, 0, height - start.size),
            };
            pendingBox.current = next;
            setPreview(next);
        },
        onPanResponderRelease: () => {
            if (pendingBox.current) latest.current.onChange(pendingBox.current);
            pendingBox.current = null;
            setPreview(null);
            latest.current.onGesture(false);
        },
        onPanResponderTerminate: () => {
            pendingBox.current = null;
            setPreview(null);
            latest.current.onGesture(false);
        },
        onPanResponderTerminationRequest: () => false,
    })), []);

    return (
        <View pointerEvents="box-none" style={[styles.placedSticker, {
            left: shown.left, top: shown.top, width: shown.size, height: shown.size, zIndex: selected ? 2 : 1,
        }]}>
            <View
                {...moveGesture.panHandlers}
                accessible
                accessibilityRole="button"
                accessibilityLabel={isUrdu ? sticker.ur : sticker.en}
                accessibilityState={{ selected }}
                accessibilityActions={[{ name: 'activate' }]}
                onAccessibilityAction={onSelect}
                style={[styles.stickerOutline, selected && { borderColor: accent }]}
            >
                <StickerArt sticker={sticker} size={shown.size} />
            </View>
            {selected && (
                <>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={isUrdu ? 'اسٹیکر ہٹائیں' : 'Remove sticker'}
                        hitSlop={6}
                        onPress={onRemove}
                        style={[styles.stickerRemove, { backgroundColor: accent }]}
                    >
                        <Ionicons name="close" color="#FFF" size={13} />
                    </TouchableOpacity>
                    <View {...resizeGesture.panHandlers} style={styles.stickerResizeTouch}>
                        <View style={[styles.stickerResize, { backgroundColor: accent }]}>
                            <Ionicons name="resize-outline" color="#FFF" size={12} />
                        </View>
                    </View>
                </>
            )}
        </View>
    );
}

function DiaryStickerPaper({
    top, body, paper, border, isUrdu = false, stickers = [], layout = [], editor,
}: {
    top: React.ReactNode;
    body: React.ReactNode;
    paper: string;
    border: string;
    isUrdu?: boolean;
    stickers?: LetterSticker[];
    layout?: ReflectionEntry['stickerLayout'];
    editor?: {
        active: number | null;
        accent: string;
        isUrdu: boolean;
        select: (index: number) => void;
        clearSelection: () => void;
        place: (index: number, placement: StickerPlacement) => void;
        remove: (index: number) => void;
        gesture: (active: boolean) => void;
    };
}) {
    const [page, setPage] = useState({ width: 0, height: 0 });
    const spiralCount = page.height > 0 ? Math.max(8, Math.floor((page.height - 28) / 22)) : 0;
    return (
        <View
            style={[styles.diaryPage, { backgroundColor: paper, borderColor: border }, isUrdu ? { paddingRight: 26 } : { paddingLeft: 26 }]}
            onLayout={({ nativeEvent: { layout: bounds } }) => setPage({ width: bounds.width, height: bounds.height })}
        >
            {spiralCount > 0 && (
                <View pointerEvents="none" style={[styles.spiralBindStrip, isUrdu ? { right: -7 } : { left: -7 }]}>
                    {Array.from({ length: spiralCount }).map((_, idx) => (
                        <View key={idx} style={[styles.spiralRing, { borderColor: border, backgroundColor: paper }]} />
                    ))}
                </View>
            )}
            {editor?.active != null && (
                <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={editor.clearSelection} />
            )}
            {top}
            {body}
            {stickers.length > 0 && page.width > 0 && page.height > 0 && (
                <View pointerEvents={editor ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, styles.stickerLayer]}>
                    {stickers.map((id, index) => {
                        const sticker = LETTER_STICKERS.find(option => option.id === id);
                        if (!sticker) return null;
                        const placement = layout[index];
                        const size = clamp(placement?.size ?? DEFAULT_STICKER_SIZE, 24, Math.min(160, page.width, page.height));
                        const rowStart = Math.floor(index / STICKERS_PER_ROW) * STICKERS_PER_ROW;
                        const rowWidth = Math.min(STICKERS_PER_ROW, stickers.length - rowStart) * STICKER_STEP;
                        const defaultLeft = (page.width - rowWidth) / 2 + (index - rowStart) * STICKER_STEP + 3;
                        const defaultTop = 36 + Math.floor(index / STICKERS_PER_ROW) * STICKER_STEP;
                        const box = {
                            left: clamp(placement ? placement.x * page.width : defaultLeft, 0, page.width - size),
                            top: clamp(placement?.y ?? defaultTop, 0, page.height - size),
                            size,
                        };
                        return editor ? (
                            <MovableSticker
                                key={index}
                                sticker={sticker}
                                box={box}
                                width={page.width}
                                height={page.height}
                                selected={editor.active === index}
                                accent={editor.accent}
                                isUrdu={editor.isUrdu}
                                onSelect={() => editor.select(index)}
                                onChange={value => editor.place(index, { x: value.left / page.width, y: value.top, size: value.size })}
                                onRemove={() => editor.remove(index)}
                                onGesture={editor.gesture}
                            />
                        ) : (
                            <View key={index} style={[styles.placedSticker, { left: box.left, top: box.top }]}>
                                <StickerArt sticker={sticker} size={box.size} />
                            </View>
                        );
                    })}
                </View>
            )}
        </View>
    );
}

function PaperGrid({ color }: { color: string }) {
    const [size, setSize] = useState({ width: 0, height: 0 });
    return (
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}
            onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
            {Array.from({ length: Math.floor(size.width / GRID_SPACING) }, (_, index) => (
                <View key={`column-${index}`} style={[styles.gridColumn, { left: (index + 1) * GRID_SPACING, backgroundColor: color }]} />
            ))}
            {Array.from({ length: Math.floor(size.height / GRID_SPACING) }, (_, index) => (
                <View key={`row-${index}`} style={[styles.gridRow, { top: (index + 1) * GRID_SPACING, backgroundColor: color }]} />
            ))}
        </View>
    );
}

export interface ReflectionEntry {
    id: string;
    date: string; // YYYY-MM-DD
    text: string;
    heading?: string;
    fontStyle?: 'simple' | 'handwriting' | 'calligraphy';
    fontSize?: number;
    fontFamily?: string;
    mood?: LetterMood;
    stickers?: LetterSticker[];
    stickerLayout?: (StickerPlacement | null)[];
    pendingSync?: boolean;
    hijriDate?: string;
    updatedAt: string;
}

export type LetterEntry = ReflectionEntry;

export const MOOD_OPTIONS: { id: LetterMood; labelEn: string; labelUr: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
    { id: 'Peaceful', labelEn: 'Peaceful', labelUr: 'پرسکون', icon: 'leaf-outline', color: '#10B981' },
    { id: 'Anxious', labelEn: 'Anxious', labelUr: 'مضطرب', icon: 'pulse-outline', color: '#F59E0B' },
    { id: 'Grateful', labelEn: 'Grateful', labelUr: 'شکر گزار', icon: 'heart-outline', color: '#059669' },
    { id: 'Repentant', labelEn: 'Repentant', labelUr: 'توبہ گزار', icon: 'water-outline', color: '#6366F1' },
    { id: 'Hopeful', labelEn: 'Hopeful', labelUr: 'پرامید', icon: 'sunny-outline', color: '#D97706' },
];

export const LETTER_PROMPTS = [
    {
        id: 'gratitude',
        chipEn: 'Gratitude',
        chipUr: 'شکر گزاری',
        starterEn: 'Gratitude: Ya Allah, I am grateful for ',
        starterUr: 'شکر گزاری: یا اللہ، میں تیرے اس احسان پر شکر گزار ہوں کہ ',
    },
    {
        id: 'dua',
        chipEn: "Du'a from the Heart",
        chipUr: 'دلی دعا',
        starterEn: "Du'a from the Heart: Ya Allah, please ease my ",
        starterUr: 'دلی دعا: یا اللہ، میری اس مشکل کو آسان فرما: ',
    },
    {
        id: 'forgiveness',
        chipEn: 'Seeking Forgiveness',
        chipUr: 'استغفار و توبہ',
        starterEn: 'Seeking Forgiveness: Astaghfirullah for ',
        starterUr: 'استغفار و توبہ: استغفراللہ، میں معافی مانگتا ہوں کہ ',
    },
    {
        id: 'struggle',
        chipEn: "Today's Struggle",
        chipUr: 'آج کی آزمائش',
        starterEn: "Today's Struggle: Ya Rabb, give me strength with ",
        starterUr: 'آج کی آزمائش: یا رب، مجھے اس معاملے میں صبر و ہمت عطا فرما: ',
    },
];

export const getHijriDateString = (dateInput: Date | string, isUrdu = false): string => {
    try {
        const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
        const locale = isUrdu ? 'ur-u-ca-islamic-umalqura' : 'en-u-ca-islamic-umalqura';
        return new Intl.DateTimeFormat(locale, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        }).format(d);
    } catch {
        return '';
    }
};

export const formatLetterDateTime = (isoDateStr: string, isUrdu = false): string => {
    try {
        const d = new Date(isoDateStr);
        if (isNaN(d.getTime())) return isoDateStr;
        const datePart = d.toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
        const timePart = d.toLocaleTimeString(isUrdu ? 'ur-PK' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
        return `${datePart} • ${timePart}`;
    } catch {
        return isoDateStr;
    }
};

export default function ReflectionDiaryScreen({ navigation }: any) {
    const { colors, isDark } = useTheme();
    const journal = isDark
        ? { canvas: '#141B17', paper: '#1C2520', ink: '#ECF2E9', muted: '#B0BEB2', line: '#39463D', accent: '#B4D6BD', tint: '#29382F', button: '#C3DEC9', onButton: '#192C21' }
        : { canvas: '#F7F6F1', paper: '#FFFFFF', ink: '#212D26', muted: '#56645B', line: '#DDDFD6', accent: '#28583E', tint: '#EBF0E9', button: '#28583E', onButton: '#FFFFFF' };
    const { t, fonts, isUrdu } = useLanguage();
    const { urduFont, setUrduFont, getUrduStyle } = useArabic();

    const [entries, setEntries] = useState<ReflectionEntry[]>([]);
    const [moodInsightsOpen, setMoodInsightsOpen] = useState(false);
    const moodCounts = useMemo(() => {
        const counts = new Map<LetterMood, number>();
        for (const { mood } of entries) {
            if (mood) counts.set(mood, (counts.get(mood) ?? 0) + 1);
        }
        return counts;
    }, [entries]);
    const maxMoodCount = Math.max(...MOOD_OPTIONS.map(mood => moodCounts.get(mood.id) ?? 0));
    const moodWeek = useMemo(() => {
        const today = new Date();
        const week = Array.from({ length: 7 }, (_, index) => {
            const day = new Date(today);
            day.setDate(today.getDate() - 6 + index);
            return { day, key: getLocalDateStr(day), moods: new Set<LetterMood>() };
        });
        const daysByKey = new Map(week.map(day => [day.key, day]));
        for (const entry of entries) {
            if (entry.mood) daysByKey.get(entry.date)?.moods.add(entry.mood);
        }
        return week;
    }, [entries]);
    const [loading, setLoading] = useState<boolean>(true);
    const [userEmail, setUserEmail] = useState<string>('');

    // Modal state for Add/Edit
    const [modalVisible, setModalVisible] = useState<boolean>(false);
    const [editingEntry, setEditingEntry] = useState<ReflectionEntry | null>(null);
    const [entryText, setEntryText] = useState<string>('');
    const [entryHeading, setEntryHeading] = useState<string>('');
    const [entryFontStyle, setEntryFontStyle] = useState<'simple' | 'handwriting' | 'calligraphy'>('simple');
    const [entryFontFamily, setEntryFontFamily] = useState<string>(fonts.regular);
    const [entryFontSize, setEntryFontSize] = useState(18);
    const [entryDate, setEntryDate] = useState<string>('');
    const [moodPickerOpen, setMoodPickerOpen] = useState(false);
    const [stickerPickerOpen, setStickerPickerOpen] = useState(false);
    const [inlineBarPanel, setInlineBarPanel] = useState<'font' | 'size' | 'color' | 'prompts' | null>(null);
    const [keyboardVisible, setKeyboardVisible] = useState(false);

    useEffect(() => {
        const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
        const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, []);
    const [entryStickers, setEntryStickers] = useState<LetterSticker[]>([]);
    const [entryStickerLayout, setEntryStickerLayout] = useState<NonNullable<ReflectionEntry['stickerLayout']>>([]);
    const [activeSticker, setActiveSticker] = useState<number | null>(null);
    const [stickerGestureActive, setStickerGestureActive] = useState(false);
    const [selectedMood, setSelectedMood] = useState<LetterMood | undefined>(undefined);
    const [saving, setSaving] = useState<boolean>(false);
    const [expandedComposerSection, setExpandedComposerSection] = useState<'mood' | 'prompts' | null>(null);
    const [preferencesVisible, setPreferencesVisible] = useState(false);
    const [preferenceFocus, setPreferenceFocus] = useState<'font' | 'size' | 'color' | 'mood' | 'prompts' | null>(null);
    const [pageTone, setPageTone] = useState<'warm' | 'plain' | 'soft'>('warm');
    const composerMood = MOOD_OPTIONS.find(mood => mood.id === selectedMood);
    const diaryPage = isDark
        ? (pageTone === 'plain' ? '#1C2520' : pageTone === 'soft' ? '#182820' : '#28241F')
        : (pageTone === 'plain' ? '#FFFFFF' : pageTone === 'soft' ? '#EEF7F0' : '#FFF5E8');
    const pageRule = isDark ? '#775A57' : '#E7BEB4';
    const selectedFontLabel = URDU_CURATED_FONTS.find(font => font.fontFamily === entryFontFamily)?.[isUrdu ? 'nameUr' : 'nameEn'] || (entryFontStyle === 'handwriting' ? (isUrdu ? 'ہینڈ رائٹنگ' : 'Handwriting') : entryFontStyle === 'calligraphy' ? 'Serif' : (isUrdu ? 'سادہ' : 'Simple'));
    // Modal state for Reading Full Letter
    const [readingEntry, setReadingEntry] = useState<ReflectionEntry | null>(null);
    const composerScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const letterBodyRef = useRef<React.ComponentRef<typeof TextInput>>(null);
    const composerOffset = useRef(0);
    const caretLine = useRef<{ y: number; height: number } | null>(null);
    const bodySelection = useRef({ start: 0, end: 0 });
    const [caretIndex, setCaretIndex] = useState(0);

    const revealCaret = () => {
        const line = caretLine.current;
        const scroller = composerScrollRef.current;
        const input = letterBodyRef.current;
        if (!keyboardVisible || !line || !scroller || !input?.isFocused()) return;
        input.measureInWindow((_x, y) => {
            scroller.getNativeScrollRef()?.measureInWindow((_sx, sy, _sw, height) => {
                if (height <= 0) return;
                const top = y + line.y;
                const bottom = top + line.height;
                const move = top < sy + 12 ? top - sy - 12 : Math.max(0, bottom - (sy + height) + 16);
                if (move) scroller.scrollTo({ y: Math.max(0, composerOffset.current + move), animated: false });
            });
        });
    };
    const [restoredSelection, setRestoredSelection] = useState<{ start: number; end: number }>();
    const restoredOffset = useRef<number | null>(null);
    const restoredDraft = useRef(false);
    const draftId = useRef('');
    const composerOpen = useRef(false);
    composerOpen.current = modalVisible;
    const persistDraftRef = useRef<() => void>(() => {});
    const draftWrite = useRef(Promise.resolve());
    const loadingReflections = useRef(false);
    const localMutation = useRef(false);
    const [exportEntry, setExportEntry] = useState<ReflectionEntry | null>(null);
    const [exporting, setExporting] = useState<'pdf' | 'image' | 'gallery' | null>(null);
    const exportPreviewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

    // Search query
    const [searchQuery, setSearchQuery] = useState<string>('');
    const lettersSpotlight = useFirstWalkthrough(modalVisible || readingEntry || exportEntry ? null : 'letters');

    useEffect(() => {
        const leave = enterLetterScreen();
        void loadReflections();
        AsyncStorage.getItem('lettersPageTone').then(value => {
            if (value === 'plain' || value === 'soft' || value === 'warm') setPageTone(value);
        }).catch(() => undefined);
        return leave;
    }, []);

    const writeDraft = (snapshot: string | null) => {
        const key = getLetterDraftKey(userEmail);
        draftWrite.current = draftWrite.current.catch(() => {}).then(() =>
            snapshot === null ? AsyncStorage.removeItem(key) : AsyncStorage.setItem(key, snapshot)
        );
        return draftWrite.current;
    };

    const persistDraft = () => {
        if (!modalVisible || readingEntry || localMutation.current) return;
        void writeDraft(JSON.stringify({
            id: draftId.current,
            editingEntry,
            text: entryText, heading: entryHeading, date: entryDate,
            fontStyle: entryFontStyle, fontFamily: entryFontFamily, fontSize: entryFontSize,
            mood: selectedMood, stickers: entryStickers, stickerLayout: entryStickerLayout,
            selection: bodySelection.current, offset: composerOffset.current,
        })).catch(() => {});
    };
    persistDraftRef.current = persistDraft;

    useEffect(persistDraft, [
        modalVisible, readingEntry, editingEntry, entryText, entryHeading, entryDate, entryFontStyle,
        entryFontFamily, entryFontSize, selectedMood, entryStickers, entryStickerLayout, userEmail,
    ]);

    useEffect(() => {
        const subscription = AppState.addEventListener('change', state => {
            if (state === 'active') {
                if (userEmail && !composerOpen.current) void loadReflections(true);
            } else {
                persistDraftRef.current();
            }
        });
        const retry = setInterval(() => {
            if (AppState.currentState === 'active' && userEmail && !composerOpen.current) void loadReflections(true);
        }, 15000);
        return () => {
            subscription.remove();
            clearInterval(retry);
        };
    }, [userEmail]);

    const loadReflections = async (pendingOnly = false) => {
        if (loadingReflections.current || localMutation.current) return;
        loadingReflections.current = true;
        if (!pendingOnly) setLoading(true);
        try {
            await waitForBackgroundLetterRetry();
            const email = (await AsyncStorage.getItem('userEmail')) || '';
            setUserEmail(email);

            // 1. Read local storage
            const key = getStorageKey(email);
            const raw = await AsyncStorage.getItem(key);
            let localList: ReflectionEntry[] = [];
            if (raw) {
                try {
                    localList = JSON.parse(raw);
                } catch {
                    localList = [];
                }
            }

            if (!restoredDraft.current) {
                restoredDraft.current = true;
                const rawDraft = await AsyncStorage.getItem(getLetterDraftKey(email));
                if (rawDraft) {
                    try {
                        const draft = JSON.parse(rawDraft);
                        if (typeof draft.text === 'string' && typeof draft.date === 'string') {
                            draftId.current = draft.id ?? draft.editingEntry?.id ?? '';
                            setEditingEntry(draft.editingEntry ?? null);
                            setEntryText(draft.text);
                            setEntryHeading(draft.heading ?? '');
                            setEntryDate(draft.date);
                            setEntryFontStyle(draft.fontStyle ?? 'simple');
                            setEntryFontFamily(draft.fontFamily ?? fonts.regular);
                            setEntryFontSize(draft.fontSize ?? 18);
                            setSelectedMood(draft.mood);
                            setEntryStickers(draft.stickers ?? []);
                            setEntryStickerLayout(draft.stickerLayout ?? []);
                            restoredOffset.current = draft.offset ?? 0;
                            composerOffset.current = restoredOffset.current ?? 0;
                            bodySelection.current = draft.selection ?? { start: draft.text.length, end: draft.text.length };
                            setCaretIndex(bodySelection.current.end);
                            setRestoredSelection(bodySelection.current);
                            setModalVisible(true);
                        }
                    } catch {
                        // Ignore unreadable local drafts.
                    }
                }
            }
            if (!pendingOnly) setEntries(localList);

            // Retry offline deletions before merging cloud entries back into local storage.
            if (email) {
                const pendingDates = await readPendingDeletions(email);
                if (pendingOnly && !pendingDates.length && !localList.some(entry => entry.pendingSync)) return;
                localList = await retryPendingLetters(email, localList, pendingDates);

                if (!pendingOnly) try {
                    const res = await fetchAccount(`${API_BASE_URL}/reflections/${encodeURIComponent(email)}`, {}, 5000);
                    if (res.ok) {
                        const data = await res.json();
                        if (data.status === 'success' && Array.isArray(data.reflections)) {
                            const cloudEntries: ReflectionEntry[] = data.reflections.map((r: any) => ({
                                id: r.id || `cloud_${r.date}`,
                                date: r.date,
                                text: r.text,
                                heading: r.heading,
                                fontStyle: r.fontStyle,
                                fontSize: r.font_size || r.fontSize,
                                fontFamily: r.font_family || r.fontFamily,
                                mood: r.mood,
                                stickers: Array.isArray(r.stickers)
                                    ? r.stickers.filter((id: unknown): id is LetterSticker => LETTER_STICKERS.some(sticker => sticker.id === id))
                                    : undefined,
                                stickerLayout: Array.isArray(r.stickerLayout) ? r.stickerLayout : undefined,
                                hijriDate: r.hijriDate || r.hijri_date,
                                updatedAt: r.updated_at || r.date,
                            }));

                            const mergedMap = new Map<string, ReflectionEntry>();
                            localList.forEach((e) => mergedMap.set(syncId(e), e));
                            cloudEntries.forEach((e) => {
                                const id = syncId(e);
                                const local = mergedMap.get(id);
                                if (!pendingDates.includes(id) && (!local || (
                                    !local.pendingSync && Date.parse(e.updatedAt) > Date.parse(local.updatedAt)
                                ))) {
                                    mergedMap.set(id, e);
                                }
                            });

                            const mergedList = Array.from(mergedMap.values());
                            localList = mergedList;
                            await AsyncStorage.setItem(key, JSON.stringify(mergedList)).catch(() => { });
                        }
                    }
                } catch {
                    // Non-blocking fallback to local list
                }
            }

            // Sort chronologically descending (newest first)
            localList.sort((a, b) => {
                const timeA = new Date(a.updatedAt || a.date).getTime();
                const timeB = new Date(b.updatedAt || b.date).getTime();
                return timeB - timeA;
            });
            setEntries(localList);
        } catch {
            if (!pendingOnly) setEntries([]);
        } finally {
            loadingReflections.current = false;
            if (!pendingOnly) setLoading(false);
        }
    };

    const persistEntries = async (updated: ReflectionEntry[]) => {
        updated.sort((a, b) => {
            const timeA = new Date(a.updatedAt || a.date).getTime();
            const timeB = new Date(b.updatedAt || b.date).getTime();
            return timeB - timeA;
        });
        const key = getStorageKey(userEmail);
        await AsyncStorage.setItem(key, JSON.stringify(updated));
        setEntries(updated);
    };

    const handleOpenAddModal = () => {
        if (loading) return;
        soundHapticService.triggerFeedback();
        const todayStr = getLocalDateStr();
        draftId.current = `reflection_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        bodySelection.current = { start: 0, end: 0 };
        setCaretIndex(0);
        composerOffset.current = 0;
        setRestoredSelection(undefined);
        setEditingEntry(null);
        setEntryDate(todayStr);
        setEntryText('');
        setEntryHeading('');
        setEntryFontStyle('simple');
        setEntryFontFamily(fonts.regular);
        setEntryFontSize(18);
        setSelectedMood(undefined);
        setEntryStickers([]);
        setEntryStickerLayout([]);
        setActiveSticker(null);
        setStickerGestureActive(false);
        setStickerPickerOpen(false);
        setExpandedComposerSection(null);
        setMoodPickerOpen(false);
        setModalVisible(true);
    };

    const handleOpenEditModal = (entry: ReflectionEntry) => {
        soundHapticService.triggerFeedback();
        draftId.current = entry.id;
        bodySelection.current = { start: entry.text.length, end: entry.text.length };
        setCaretIndex(entry.text.length);
        composerOffset.current = 0;
        setRestoredSelection(undefined);
        setEditingEntry(entry);
        setEntryDate(entry.date);
        setEntryText(entry.text);
        setEntryHeading(entry.heading || '');
        setEntryFontStyle(entry.fontStyle || 'simple');
        setEntryFontFamily(entry.fontFamily || fonts.regular);
        setEntryFontSize(entry.fontSize || 18);
        setSelectedMood(entry.mood);
        setEntryStickers(entry.stickers || []);
        setEntryStickerLayout(entry.stickerLayout || []);
        setActiveSticker(null);
        setStickerGestureActive(false);
        setStickerPickerOpen(false);
        setReadingEntry(null);
        setExpandedComposerSection(null);
        setMoodPickerOpen(false);
        setModalVisible(true);
    };

    const handleReadLetter = (entry: ReflectionEntry) => {
        handleOpenEditModal(entry);
        setReadingEntry(entry);
    };

    const handlePromptChipPress = (starter: string) => {
        soundHapticService.triggerFeedback();
        if (!entryText.trim()) {
            setEntryText(starter);
        } else if (entryText.endsWith('\n') || entryText.endsWith(' ')) {
            setEntryText(entryText + starter);
        } else {
            setEntryText(entryText + '\n\n' + starter);
        }
    };

    const handleSaveEntry = async () => {
        if (saving || localMutation.current || loadingReflections.current) return;
        if (!entryText.trim()) {
            Alert.alert(
                isUrdu ? 'لازمی فیلڈ' : 'Required',
                isUrdu ? 'براہ کرم اللہ کے حضور اپنا خط تحریر فرمائیں۔' : 'Please write your letter before saving.'
            );
            return;
        }

        setSaving(true);
        localMutation.current = true;
        soundHapticService.triggerFeedback();

        try {
            const todayStr = entryDate || getLocalDateStr();
            const nowIso = new Date().toISOString();
            const calculatedHijri = getHijriDateString(nowIso, isUrdu);
            const savedEntry: ReflectionEntry = {
                id: draftId.current || `reflection_${Date.now()}_${Math.random().toString(36).slice(2)}`,
                date: todayStr,
                text: entryText.trim(),
                heading: entryHeading.trim() || undefined,
                fontStyle: entryFontStyle,
                fontSize: entryFontSize,
                fontFamily: entryFontFamily,
                mood: selectedMood,
                stickers: entryStickers,
                stickerLayout: entryStickerLayout,
                pendingSync: userEmail ? true : undefined,
                hijriDate: editingEntry?.hijriDate || calculatedHijri,
                updatedAt: nowIso,
            };
            const updatedEntries = [savedEntry, ...entries.filter(item => item.id !== savedEntry.id)];
            await persistEntries(updatedEntries);
            await writeDraft(null).catch(() => {});

            if (userEmail) {
                try {
                    await syncReflection(userEmail, savedEntry);
                    await persistEntries(updatedEntries.map(item =>
                        item.id === savedEntry.id ? { ...item, pendingSync: undefined } : item
                    ));
                } catch {
                    // The saved letter remains marked for retry.
                }
            }

            setModalVisible(false);
            setEntryText('');
            setSelectedMood(undefined);
            setEditingEntry(null);
        } catch {
            Alert.alert(
                isUrdu ? 'خطا' : 'Error',
                isUrdu ? 'محفوظ کرنے میں مسئلہ پیش آیا۔' : 'Failed to save letter entry.'
            );
        } finally {
            localMutation.current = false;
            setSaving(false);
        }
    };

    const handleDeleteEntry = (entryId: string) => {
        soundHapticService.triggerFeedback();
        Alert.alert(
            isUrdu ? 'خط حذف کریں' : 'Delete Letter',
            isUrdu ? 'کیا آپ واقعی اس خط کو مستقل طور پر حذف کرنا چاہتے ہیں؟' : 'Are you sure you want to permanently delete this letter?',
            [
                { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                {
                    text: isUrdu ? 'حذف کریں' : 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        if (localMutation.current || loadingReflections.current) return;
                        const entry = entries.find((item) => item.id === entryId);
                        if (!entry) return;
                        const targetId = syncId(entry);
                        localMutation.current = true;

                        try {
                            if (userEmail) {
                                const pendingDates = await readPendingDeletions(userEmail);
                                if (!pendingDates.includes(targetId)) {
                                    await AsyncStorage.setItem(
                                        getPendingDeletionKey(userEmail),
                                        JSON.stringify([...pendingDates, targetId])
                                    );
                                }
                            }

                            const updated = entries.filter((item) => item.id !== entryId);
                            await AsyncStorage.setItem(getStorageKey(userEmail), JSON.stringify(updated));
                            setEntries(updated);
                            if (readingEntry?.id === entryId) setReadingEntry(null);
                            soundHapticService.triggerFeedback();

                            if (userEmail) {
                                try {
                                    await deleteSyncedReflection(userEmail, targetId);
                                    const pendingDates = await readPendingDeletions(userEmail);
                                    await AsyncStorage.setItem(
                                        getPendingDeletionKey(userEmail),
                                        JSON.stringify(pendingDates.filter(date => date !== targetId))
                                    );
                                } catch {
                                    Alert.alert('Letter removed on this device', 'Cloud deletion will retry when you next open Letters to Allah with an internet connection.');
                                }
                            }
                        } catch {
                            Alert.alert('Could not delete letter', 'Please try again.');
                        } finally {
                            localMutation.current = false;
                        }
                    },
                },
            ]
        );
    };

    const closeComposer = () => {
        if (readingEntry) {
            setReadingEntry(null);
            setModalVisible(false);
            return;
        }
        const hasChanges = Boolean(entryText.trim() || entryHeading.trim() || selectedMood || entryStickers.length || editingEntry?.stickers?.length || entryFontSize !== (editingEntry?.fontSize || 18) || entryFontFamily !== (editingEntry?.fontFamily || fonts.regular));
        if (!hasChanges) {
            void writeDraft(null).catch(() => {});
            setModalVisible(false);
            return;
        }
        Alert.alert(
            isUrdu ? 'خط محفوظ نہیں ہے' : 'Save this letter?',
            isUrdu ? 'کیا آپ اس خط کو محفوظ کرنا چاہتے ہیں؟' : 'You have unsaved changes. Would you like to save them?',
            [
                { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                { text: isUrdu ? 'محفوظ نہ کریں' : 'Discard', style: 'destructive', onPress: () => {
                    void writeDraft(null).catch(() => {});
                    setModalVisible(false);
                } },
                { text: isUrdu ? 'محفوظ کریں' : 'Save', onPress: () => { void handleSaveEntry(); } },
            ]
        );
    };

    const filteredEntries = useMemo(() => {
        if (!searchQuery.trim()) return entries;
        const q = searchQuery.trim().toLowerCase();
        const dateFilter = getLetterDateFilter(q);
        if (dateFilter) return entries.filter(entry => dateFilter(entry.date));
        return entries.filter(
            (e) =>
                e.heading?.toLowerCase().includes(q) ||
                e.text.toLowerCase().includes(q) ||
                e.date.toLowerCase().includes(q) ||
                (e.mood && e.mood.toLowerCase().includes(q))
        );
    }, [entries, searchQuery]);

    const renderDiaryPage = (entry: Pick<ReflectionEntry, 'date' | 'updatedAt' | 'heading' | 'text' | 'fontFamily' | 'fontSize' | 'stickers' | 'stickerLayout'>, editable: boolean) => {
        const fontFamily = entry.fontFamily || fonts.regular;
        const fontSize = entry.fontSize || 18;
        const selectedWritingIsUrdu = URDU_CURATED_FONTS.some(font => font.fontFamily === fontFamily);
        const writingLineHeight = selectedWritingIsUrdu
            ? Math.max(28, Math.round(fontSize * 1.58))
            : fontFamily === 'cursive'
                ? Math.max(29, Math.round(fontSize * 1.72))
                : fontFamily === 'serif'
                    ? Math.max(28, Math.round(fontSize * 1.65))
                    : Math.max(27, Math.round(fontSize * 1.62));
        const writingStyle = {
            fontFamily, fontSize, lineHeight: writingLineHeight,
            textAlign: selectedWritingIsUrdu ? 'right' as const : 'left' as const,
            writingDirection: selectedWritingIsUrdu ? 'rtl' as const : 'ltr' as const,
        };
        return (
            <DiaryStickerPaper
                paper={diaryPage}
                border={journal.line}
                isUrdu={isUrdu}
                stickers={entry.stickers}
                layout={entry.stickerLayout}
                editor={editable ? {
                    active: activeSticker,
                    accent: colors.primary,
                    isUrdu,
                    select: setActiveSticker,
                    clearSelection: () => setActiveSticker(null),
                    gesture: setStickerGestureActive,
                    place: (index, placement) => setEntryStickerLayout(current =>
                        Array.from({ length: entryStickers.length }, (_, position) => position === index ? placement : current[position] ?? null)
                    ),
                    remove: index => {
                        setEntryStickers(current => current.filter((_, position) => position !== index));
                        setEntryStickerLayout(current => current.filter((_, position) => position !== index));
                        setActiveSticker(null);
                    },
                } : undefined}
                top={(
                    <>
                        <PaperGrid color={isDark ? 'rgba(188, 172, 157, 0.18)' : 'rgba(153, 122, 139, 0.23)'} />
                        <View
                            pointerEvents="none"
                            style={[styles.diaryMargin, isUrdu ? { right: 14 } : { left: 14 }, { backgroundColor: pageRule }]}
                        />
                        <Text onPress={editable && activeSticker !== null ? () => setActiveSticker(null) : undefined} style={[styles.composerDate, { color: journal.muted, fontFamily: fonts.medium }, isUrdu && styles.urduAlignment]}>
                            {formatLetterDateTime(entry.updatedAt || entry.date, isUrdu)}
                        </Text>
                    </>
                )}
                body={(
                    <>
                        <TextInput
                            accessibilityLabel={isUrdu ? 'خط کا عنوان' : 'Letter title'}
                            style={[styles.letterHeadingInput, { color: journal.ink, fontFamily: fontFamily, fontWeight: '700', fontSize: Math.max(17, fontSize + 1) }, { textAlign: selectedWritingIsUrdu ? 'right' : 'left', writingDirection: selectedWritingIsUrdu ? 'rtl' : 'ltr' }]}
                            placeholder={editable ? (isUrdu ? 'عنوان' : 'Title') : undefined}
                            placeholderTextColor={journal.muted}
                            editable={editable}
                            value={entry.heading || ''}
                            onTouchStart={editable ? () => setActiveSticker(null) : undefined}
                            onChangeText={setEntryHeading}
                        />
                        <View>
                            {editable && keyboardVisible && (
                                <Text
                                    accessible={false}
                                    importantForAccessibility="no-hide-descendants"
                                    pointerEvents="none"
                                    style={[styles.caretMeasure, writingStyle]}
                                    onTextLayout={({ nativeEvent: { lines } }) => {
                                        caretLine.current = lines[lines.length - 1] ?? null;
                                        revealCaret();
                                    }}
                                >
                                    {entry.text.slice(0, caretIndex) + '\u200B'}
                                </Text>
                            )}
                            <TextInput
                                accessibilityLabel={isUrdu ? 'خط تحریر کریں' : 'Write your letter'}
                                ref={letterBodyRef}
                                style={[styles.diaryInput, writingStyle, { color: journal.ink }]}
                                placeholder={isUrdu ? 'اے اللہ، آج میرے دل میں...' : 'Dear Allah...'}
                                placeholderTextColor={journal.muted}
                                multiline
                                scrollEnabled={false}
                                selection={restoredSelection}
                                onSelectionChange={({ nativeEvent: { selection } }) => {
                                    bodySelection.current = selection;
                                    setCaretIndex(selection.end);
                                    if (restoredSelection && selection.start === restoredSelection.start && selection.end === restoredSelection.end) {
                                        setRestoredSelection(undefined);
                                    }
                                }}
                                editable={editable}
                                value={entry.text}
                                onTouchStart={editable ? () => setActiveSticker(null) : undefined}
                                onChangeText={text => {
                                    setRestoredSelection(undefined);
                                    setEntryText(text);
                                }}
                            />
                        </View>
                    </>
                )}
            />
        );
    };

    const handleExportEntry = async (type: 'pdf' | 'image' | 'gallery') => {
        if (!exportEntry || exporting) return;
        setExporting(type);
        soundHapticService.triggerFeedback();
        try {
            const canSaveWithoutPermission = Platform.OS === 'android' && Number(Platform.Version) >= 29;
            if (type === 'gallery' && !canSaveWithoutPermission) {
                let permission = await getPermissionsAsync(true);
                if (!permission.granted) permission = await requestPermissionsAsync(true);
                if (!permission.granted) {
                    Alert.alert(
                        isUrdu ? 'اجازت درکار ہے' : 'Photo permission required',
                        isUrdu ? 'آپ خط کو تصویر کے طور پر شیئر کر سکتے ہیں۔' : 'Allow photo access to save to your gallery, or choose Share image.'
                    );
                    return;
                }
            } else if (!await Sharing.isAvailableAsync()) {
                Alert.alert(isUrdu ? 'شیئرنگ دستیاب نہیں ہے' : 'Sharing is unavailable on this device');
                return;
            }

            const preview = exportPreviewRef.current?.getNativeScrollRef();
            if (!preview) throw new Error('Letter preview is unavailable');

            const heading = exportEntry.heading?.replace(/[^\p{L}\p{N}\p{M} ._-]+/gu, ' ').trim();
            const safeName = Array.from(heading || '').slice(0, 60).join('').replace(/[. ]+$/, '');
            const orderedLetters = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
            const letterNumber = Math.max(1, orderedLetters.findIndex(entry => entry.id === exportEntry.id) + 1);
            const filename = safeName || 'Letter to Allah ' + letterNumber;
            const directory = new Directory(Paths.cache, 'letter-export-' + Date.now());
            directory.create();

            const captureUri = await captureRef(preview, { format: 'png', snapshotContentContainer: true });
            try {
                if (type === 'pdf') {
                    const png = new File(captureUri);
                    const { width, height } = await Image.getSize(captureUri);
                    const pageWidth = 612;
                    const pageHeight = Math.ceil(pageWidth * height / width);
                    const base64 = await png.base64();
                    const { uri } = await Print.printToFileAsync({
                        width: pageWidth,
                        height: pageHeight,
                        html: '<!doctype html><html><head><meta charset="utf-8"><style>@page{margin:0}html,body{margin:0;padding:0}img{display:block;width:100%;height:auto}</style></head>'
                            + '<body><img alt="" src="data:image/png;base64,' + base64 + '"></body></html>',
                    });
                    const pdf = new File(directory, filename + '.pdf');
                    await new File(uri).move(pdf);
                    await Sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
                } else {
                    const image = new File(directory, filename + '.png');
                    await new File(captureUri).copy(image);
                    if (type === 'gallery') {
                        await Asset.create(image.uri);
                        Alert.alert(isUrdu ? 'گیلری میں محفوظ ہو گیا' : 'Saved to Gallery');
                    } else {
                        await Sharing.shareAsync(image.uri, { mimeType: 'image/png', UTI: 'public.png' });
                    }
                }
            } finally {
                releaseCapture(captureUri);
            }
        } catch {
            Alert.alert(
                isUrdu ? 'خط برآمد نہیں ہو سکا' : 'Could not export letter',
                isUrdu ? 'براہ کرم دوبارہ کوشش کریں۔' : 'Please try again.'
            );
        } finally {
            setExporting(null);
        }
    };

    const renderEntryCard = (entry: ReflectionEntry) => {
        const mood = MOOD_OPTIONS.find(option => option.id === entry.mood);
        const hijriDate = entry.hijriDate || getHijriDateString(entry.updatedAt || entry.date, isUrdu);
        const stamp = formatLetterDateTime(entry.updatedAt || entry.date, isUrdu);

        return (
            <TouchableOpacity key={entry.id} accessibilityRole="button" onPress={() => handleReadLetter(entry)} activeOpacity={0.85} style={[styles.entryCard, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                <Text numberOfLines={1} style={[styles.entryHeadingText, { color: journal.ink, fontFamily: fonts.semiBold }, isUrdu && styles.urduAlignment]}>
                    {entry.heading || (isUrdu ? 'بے عنوان خط' : 'Untitled letter')}
                </Text>
                <View style={[styles.entryHeaderRow, isUrdu && styles.reversedRow]}>
                    <View style={styles.entryDates}>
                        <Text style={[styles.entryDateText, { color: journal.accent, fontFamily: fonts.semiBold }, isUrdu && styles.urduAlignment]}>{stamp}</Text>
                        {hijriDate ? (
                            <Text style={[styles.entryHijriText, { color: journal.muted, fontFamily: fonts.regular }, isUrdu && styles.urduAlignment]}>{hijriDate}</Text>
                        ) : null}
                    </View>
                    {mood && (
                        <View style={[styles.moodBadgePill, { backgroundColor: journal.tint, borderColor: journal.line }]}>
                            <Text numberOfLines={1} style={[styles.moodBadgeText, { color: journal.ink, fontFamily: fonts.medium }]}>
                                {MOOD_EMOJI[mood.id]} {isUrdu ? mood.labelUr : mood.labelEn}
                            </Text>
                        </View>
                    )}
                </View>
                <View style={[styles.entryFooter, { borderTopColor: journal.line }, isUrdu && styles.reversedRow]}>
                    <View style={[styles.entryActionsRow, isUrdu && styles.reversedRow]}>
                        <TouchableOpacity
                            accessibilityRole="button"
                            style={styles.readFullLink}
                            onPress={() => handleReadLetter(entry)}
                        >
                            <Text style={[styles.readFullLinkText, { color: journal.accent, fontFamily: fonts.semiBold }]}>
                                {isUrdu ? 'خط پڑھیں' : 'Read letter'}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity accessibilityRole="button" style={styles.readFullLink} onPress={() => handleOpenEditModal(entry)}>
                            <Text style={[styles.readFullLinkText, { color: journal.accent, fontFamily: fonts.semiBold }]}>
                                {isUrdu ? 'ترمیم کریں' : 'Edit'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                    <View style={styles.entryActionsRow}>
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel={isUrdu ? 'خط شیئر کریں' : 'Share letter'}
                            style={[styles.actionBtn, { backgroundColor: journal.tint }]}
                            hitSlop={4}
                            onPress={() => setExportEntry(entry)}
                        >
                            <Ionicons name="share-social-outline" size={15} color={journal.ink} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel={isUrdu ? 'خط حذف کریں' : 'Delete letter'}
                            style={[styles.actionBtn, { backgroundColor: journal.tint }]}
                            hitSlop={4}
                            onPress={() => handleDeleteEntry(entry.id)}
                        >
                            <Ionicons name="trash-outline" size={15} color={journal.ink} />
                        </TouchableOpacity>
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <View style={[styles.fullContainer, { backgroundColor: journal.canvas }]}>
            <StatusBar style="light" />

            <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
                <View style={styles.headerBar}>
                    <TouchableOpacity
                        style={styles.headerIconBtn}
                        onPress={() => {
                            soundHapticService.triggerFeedback();
                            navigation.goBack();
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={isUrdu ? 'واپس جائیں' : 'Go back'}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>
                    <View style={styles.headerCopy}>
                        <Text accessibilityRole="header" style={[styles.headerTitle, { fontFamily: fonts.bold }]}>
                            {isUrdu ? 'اللہ کے حضور خطوط' : 'Letters to Allah'}
                        </Text>
                        <Text style={[styles.headerSubtitle, { fontFamily: fonts.regular }]}>
                            {isUrdu ? 'ذاتی ڈائری' : 'Private journal'}
                        </Text>
                    </View>
                    <TouchableOpacity
                        style={styles.addHeaderBtn}
                        onPress={() => handleOpenAddModal()}
                        accessibilityRole="button"
                        accessibilityLabel={isUrdu ? 'نیا خط لکھیں' : 'Write a letter'}
                        activeOpacity={0.8}
                    >
                        <Ionicons name="add" size={20} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
            </SafeAreaView>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* Search Bar */}
                {entries.length > 0 && (
                    <View
                        style={[
                            styles.searchBox,
                            isUrdu && styles.reversedRow,
                            {
                                backgroundColor: journal.paper,
                                borderColor: journal.line,
                            },
                        ]}
                    >
                        <Ionicons name="search-outline" size={18} color={journal.muted} style={{ marginRight: 8 }} />
                        <TextInput
                            style={[
                                styles.searchInput,
                                {
                                    color: journal.ink,
                                    fontFamily: fonts.regular,
                                    includeFontPadding: false,
                                },
                                isUrdu && { textAlign: 'right' },
                            ]}
                            placeholder={isUrdu ? 'خطوط اور جذبات میں تلاش کریں...' : 'Search letters'}
                            placeholderTextColor={journal.muted}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel={isUrdu ? 'تلاش صاف کریں' : 'Clear search'}>
                                <Ionicons name="close-circle" size={16} color={journal.muted} />
                            </TouchableOpacity>
                        )}
                    </View>
                )}

                {!loading && entries.some(entry => entry.pendingSync) && (
                    <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => void loadReflections()}
                        style={[styles.insightsToggle, styles.pendingSyncNotice, { backgroundColor: journal.tint }, isUrdu && styles.reversedRow]}
                    >
                        <Ionicons name="cloud-offline-outline" size={19} color={journal.accent} />
                        <Text style={[styles.entryDates, { color: journal.ink, fontFamily: fonts.medium }, isUrdu && styles.urduAlignment]}>
                            {isUrdu ? 'کچھ خطوط اس فون پر محفوظ ہیں۔ ہم آہنگی دوبارہ آزمائیں۔' : 'Some letters are saved on this phone. Tap to retry sync.'}
                        </Text>
                        <Ionicons name="refresh-outline" size={18} color={journal.accent} />
                    </TouchableOpacity>
                )}

                {!loading && entries.length > 0 && !searchQuery.trim() && (
                    <View style={[styles.insightsCard, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityState={{ expanded: moodInsightsOpen }}
                            onPress={() => setMoodInsightsOpen(open => !open)}
                            activeOpacity={0.75}
                            style={[styles.insightsToggle, isUrdu && styles.reversedRow]}
                        >
                            <View style={[styles.insightsIcon, { backgroundColor: journal.tint }]}>
                                <Ionicons name="stats-chart-outline" size={19} color={journal.accent} />
                            </View>
                            <View style={styles.entryDates}>
                                <Text style={[styles.insightsTitle, { color: journal.ink, fontFamily: fonts.bold }, isUrdu && styles.urduAlignment]}>
                                    {isUrdu ? 'کیفیات کا جائزہ' : 'Mood insights'}
                                </Text>
                                <Text style={[styles.listHeaderCount, { color: journal.muted, fontFamily: fonts.medium }, isUrdu && styles.urduAlignment]}>
                                    {isUrdu ? 'ہفتہ وار کیفیات اور مجموعی تعداد' : 'Weekly moods and totals'}
                                </Text>
                            </View>
                            <Ionicons name={moodInsightsOpen ? 'chevron-up' : 'chevron-down'} size={17} color={journal.muted} />
                        </TouchableOpacity>
                        {moodInsightsOpen && (
                            <View style={styles.insightsCharts}>
                                {maxMoodCount > 0 && (
                                    <View style={[styles.moodSummary, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                                        <Text style={[styles.listHeaderTitle, { color: journal.ink, fontFamily: fonts.bold }, isUrdu && styles.urduAlignment]}>
                                            {isUrdu ? 'وقت کے ساتھ کیفیات' : 'Mood over time'}
                                        </Text>
                                        <Text style={[{ color: journal.muted, fontFamily: fonts.medium }, isUrdu && styles.urduAlignment]}>
                                            {isUrdu ? 'گزشتہ ۷ دن' : 'Last 7 days'}
                                        </Text>
                                        {MOOD_OPTIONS.map(mood => {
                                            const label = isUrdu ? mood.labelUr : mood.labelEn;
                                            const locale = isUrdu ? 'ur-PK' : 'en-US';
                                            const markedDays = moodWeek.filter(day => day.moods.has(mood.id))
                                                .map(({ day }) => day.toLocaleDateString(locale, { month: 'short', day: 'numeric' }));
                                            const markedDates = markedDays.join(', ') || (isUrdu ? 'کوئی دن نہیں' : 'No days');
                                            return (
                                                <View key={mood.id} accessible accessibilityLabel={`${label}, ${markedDates}`} style={styles.moodTimelineRow}>
                                                    <Text style={styles.chartEmoji}>{MOOD_EMOJI[mood.id]}</Text>
                                                    <View style={[styles.moodTimelineTrack, { borderColor: journal.line }]}>
                                                        {moodWeek.map(day => (
                                                            <View key={day.key} style={styles.moodTimelineCell}>
                                                                {day.moods.has(mood.id) && <View style={[styles.moodTimelineDot, { backgroundColor: mood.color }]} />}
                                                            </View>
                                                        ))}
                                                    </View>
                                                </View>
                                            );
                                        })}
                                        <View style={styles.moodTimelineRow}>
                                            <View style={styles.moodTimelineLabelSpace} />
                                            <View style={styles.moodTimelineTrack}>
                                                {moodWeek.map(({ day, key }) => (
                                                    <Text key={key} style={[styles.moodTimelineDate, { color: journal.muted, fontFamily: fonts.medium }]}>
                                                        {day.toLocaleDateString(isUrdu ? 'ur-PK' : 'en-US', { day: 'numeric' })}
                                                    </Text>
                                                ))}
                                            </View>
                                        </View>
                                    </View>
                                )}
                                <View style={[styles.moodSummary, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                                    <Text style={[styles.listHeaderTitle, { color: journal.ink, fontFamily: fonts.bold }, isUrdu && styles.urduAlignment]}>
                                        {isUrdu ? 'کیفیات کا خلاصہ' : 'Mood summary'}
                                    </Text>
                                    {maxMoodCount === 0 ? (
                                        <Text style={[{ color: journal.muted, fontFamily: fonts.regular }, isUrdu && styles.urduAlignment]}>
                                            {isUrdu ? 'خلاصہ دیکھنے کے لیے کسی خط میں کیفیت منتخب کریں۔' : 'Choose a mood on a letter to see your summary.'}
                                        </Text>
                                    ) : (
                                        <View style={[styles.moodChartRow, isUrdu && styles.reversedRow]}>
                                            {MOOD_OPTIONS.map(mood => {
                                                const count = moodCounts.get(mood.id) ?? 0;
                                                const label = isUrdu ? mood.labelUr : mood.labelEn;
                                                return (
                                                    <View key={mood.id} accessible accessibilityLabel={`${label}, ${count}`} style={styles.moodChartColumn}>
                                                        <Text style={{ color: journal.muted, fontFamily: fonts.semiBold }}>{count}</Text>
                                                        <View style={[styles.moodChartTrack, { backgroundColor: journal.tint }]}>
                                                            <View style={[styles.moodChartBar, { backgroundColor: mood.color, height: `${count / maxMoodCount * 100}%` }]} />
                                                        </View>
                                                        <Text style={styles.chartEmoji}>{MOOD_EMOJI[mood.id]}</Text>
                                                        <Text numberOfLines={2} style={[styles.moodChartLabel, { color: journal.ink, fontFamily: fonts.medium }]}>{label}</Text>
                                                    </View>
                                                );
                                            })}
                                        </View>
                                    )}
                                </View>
                            </View>
                        )}
                    </View>
                )}

                {loading ? (
                    <View style={styles.centerContainer}>
                        <ActivityIndicator size="large" color={journal.accent} />
                    </View>
                ) : filteredEntries.length === 0 ? (
                    <View style={[styles.emptyContainer, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                        <View style={[styles.emptyIconCircle, { backgroundColor: journal.tint }]}>
                            <Ionicons name={searchQuery.trim() ? 'search-outline' : 'mail-outline'} size={25} color={journal.accent} />
                        </View>
                        <Text style={[styles.emptyTitle, { color: journal.ink, fontFamily: fonts.bold }]}>
                            {searchQuery.trim()
                                ? (isUrdu ? 'کوئی خط نہیں ملا' : 'No matching letters')
                                : (isUrdu ? 'اپنا پہلا خط لکھیں' : 'Write your first letter')}
                        </Text>
                        <Text style={[styles.emptySubtitle, { color: journal.muted, fontFamily: fonts.regular }]}>
                            {searchQuery.trim()
                                ? (isUrdu ? 'کوئی اور لفظ یا تاریخ تلاش کریں۔' : 'Try another word, mood, or date.')
                                : (isUrdu ? 'کسی دعا، شکر کے لمحے یا دل کی بات سے آغاز کریں۔' : 'Start with a dua, a moment of gratitude, or something on your mind.')}
                        </Text>
                        <TouchableOpacity
                            style={[styles.primaryAddBtn, { backgroundColor: journal.button }]}
                            onPress={searchQuery.trim() ? () => setSearchQuery('') : () => handleOpenAddModal()}
                            activeOpacity={0.85}
                        >
                            <Text style={[styles.primaryAddBtnText, { color: journal.onButton, fontFamily: fonts.semiBold }]}>
                                {searchQuery.trim()
                                    ? (isUrdu ? 'تلاش صاف کریں' : 'Clear search')
                                    : (isUrdu ? 'خط لکھیں' : 'Write a letter')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <View style={styles.lettersListWrap}>
                        <View style={[styles.listHeaderRow, isUrdu && styles.reversedRow]}>
                            <Text style={[styles.listHeaderTitle, { color: journal.ink, fontFamily: fonts.bold }, isUrdu && { textAlign: 'right', writingDirection: 'rtl' }]}>
                                {isUrdu ? 'محفوظ شدہ خطوط' : 'Past letters'}
                            </Text>
                            <Text style={[styles.listHeaderCount, { color: journal.muted, fontFamily: fonts.medium }]}>
                                {filteredEntries.length} {isUrdu ? 'خطوط' : filteredEntries.length === 1 ? 'letter' : 'letters'}
                            </Text>
                        </View>

                        {filteredEntries.map(renderEntryCard)}
                    </View>
                )}
            </ScrollView>

            <WalkthroughModal
                {...lettersSpotlight}
                screenKey="letters"
            />

            <Modal
                visible={exportEntry !== null}
                transparent
                animationType="fade"
                onRequestClose={() => { if (!exporting) setExportEntry(null); }}
            >
                {exportEntry && (
                    <View style={styles.preferenceBackdrop}>
                        <SafeAreaView edges={['bottom']} style={[styles.preferenceSheet, styles.exportSheet, { backgroundColor: journal.paper }]}>
                            <View style={styles.preferenceTitleRow}>
                                <Text style={[styles.preferenceTitle, { color: journal.ink, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'خط برآمد کریں' : 'Export letter'}
                                </Text>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel={isUrdu ? 'بند کریں' : 'Close'}
                                    disabled={exporting !== null}
                                    hitSlop={8}
                                    onPress={() => setExportEntry(null)}
                                >
                                    <Ionicons name="close" size={22} color={journal.ink} />
                                </TouchableOpacity>
                            </View>
                            <ScrollView
                                ref={exportPreviewRef}
                                collapsable={false}
                                removeClippedSubviews={false}
                                style={styles.exportPreview}
                            >
                                {renderDiaryPage(exportEntry, false)}
                            </ScrollView>
                            <View style={styles.exportActions}>
                                {([
                                    ['gallery', 'download-outline', isUrdu ? 'گیلری میں محفوظ کریں' : 'Save to Gallery'],
                                    ['image', 'image-outline', isUrdu ? 'تصویر شیئر کریں' : 'Share image'],
                                    ['pdf', 'document-outline', isUrdu ? 'پی ڈی ایف شیئر یا محفوظ کریں' : 'Share or save PDF'],
                                ] as const).map(([type, icon, label]) => (
                                    <TouchableOpacity
                                        key={type}
                                        accessibilityRole="button"
                                        disabled={exporting !== null}
                                        onPress={() => void handleExportEntry(type)}
                                        style={[styles.exportAction, { backgroundColor: journal.tint }, isUrdu && styles.reversedRow]}
                                    >
                                        {exporting === type
                                            ? <ActivityIndicator size="small" color={journal.accent} />
                                            : <Ionicons name={icon} size={18} color={journal.accent} />}
                                        <Text style={{ color: journal.ink, fontFamily: fonts.semiBold }}>{label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </SafeAreaView>
                    </View>
                )}
            </Modal>

            <Modal
                visible={preferencesVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setPreferencesVisible(false)}
            >
                <View style={styles.preferenceBackdrop}>
                    <View style={[styles.preferenceSheet, { backgroundColor: journal.paper }]}>
                        <View style={styles.preferenceTitleRow}>
                            <Text style={[styles.preferenceTitle, { color: journal.ink, fontFamily: fonts.bold }]}>
                                {preferenceFocus === 'font' ? (isUrdu ? 'فونٹ' : 'Font')
                                    : preferenceFocus === 'size' ? (isUrdu ? 'سائز' : 'Size')
                                        : preferenceFocus === 'color' ? (isUrdu ? 'رنگ' : 'Color')
                                            : preferenceFocus === 'prompts' ? (isUrdu ? 'تجاویز' : 'Prompts')
                                                : preferenceFocus === 'mood' ? (isUrdu ? 'دل کی کیفیت' : 'Mood')
                                                    : (isUrdu ? 'خط کی ترجیحات' : 'Letter preferences')}
                            </Text>
                            <TouchableOpacity onPress={() => setPreferencesVisible(false)} accessibilityLabel="Close preferences">
                                <Ionicons name="close" size={22} color={journal.ink} />
                            </TouchableOpacity>
                        </View>
                        {(!preferenceFocus || preferenceFocus === 'font') && <>
                            <Text style={[styles.preferenceLabel, { color: journal.muted, fontFamily: fonts.medium }]}>{isUrdu ? 'اردو فونٹ' : 'Urdu fonts'}</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.preferenceChoices}>
                                {URDU_CURATED_FONTS.map(font => {
                                    const selected = urduFont === font.id;
                                    return <TouchableOpacity key={font.id} onPress={() => { setUrduFont(font.id as UrduFontOption); setEntryFontFamily(font.fontFamily); }} style={[styles.preferenceChip, { borderColor: selected ? journal.accent : journal.line, backgroundColor: selected ? journal.tint : journal.canvas }]}>
                                        <Text style={[styles.preferenceChipText, getUrduStyle({ customFactor: 0.78 }), { color: journal.ink }]}>{isUrdu ? font.nameUr : font.nameEn}</Text>
                                    </TouchableOpacity>;
                                })}
                            </ScrollView>
                            <Text style={[styles.preferenceLabel, { color: journal.muted, fontFamily: fonts.medium }]}>{isUrdu ? 'انگریزی فونٹ' : 'English fonts'}</Text>
                            <View style={styles.preferenceChoices}>
                                {([['simple', isUrdu ? 'سادہ' : 'Simple'], ['handwriting', isUrdu ? 'ہینڈ رائٹنگ' : 'Handwriting'], ['calligraphy', isUrdu ? 'سیرف' : 'Serif']] as const).map(([key, label]) => {
                                    const selected = entryFontStyle === key;
                                    return <TouchableOpacity key={key} onPress={() => { setEntryFontStyle(key); setEntryFontFamily(key === 'handwriting' ? 'cursive' : key === 'calligraphy' ? 'serif' : fonts.regular); }} style={[styles.preferenceChip, { borderColor: selected ? journal.accent : journal.line, backgroundColor: selected ? journal.tint : journal.canvas }]}>
                                        <Text style={[styles.preferenceChipText, { color: journal.ink, fontFamily: key === 'handwriting' ? 'cursive' : key === 'calligraphy' ? 'serif' : fonts.regular }]}>{label}</Text>
                                    </TouchableOpacity>;
                                })}
                            </View>
                        </>}
                        {(!preferenceFocus || preferenceFocus === 'mood') && <View style={styles.preferenceOptionGroup}>
                            <TouchableOpacity style={styles.preferenceOptionHeader} onPress={() => setExpandedComposerSection(expandedComposerSection === 'mood' ? null : 'mood')}>
                                <Text style={[styles.preferenceLabel, { color: journal.ink, fontFamily: fonts.semiBold }]}>{isUrdu ? 'دل کی کیفیت' : 'How I feel'}</Text>
                                <Ionicons name={expandedComposerSection === 'mood' ? 'chevron-up' : 'chevron-down'} size={17} color={journal.accent} />
                            </TouchableOpacity>
                            {expandedComposerSection === 'mood' && <View style={styles.preferenceChoices}>{MOOD_OPTIONS.map(mood => (
                                <TouchableOpacity key={mood.id} onPress={() => { setSelectedMood(selectedMood === mood.id ? undefined : mood.id); setExpandedComposerSection(null); }} style={[styles.preferenceChip, { borderColor: selectedMood === mood.id ? journal.accent : journal.line, backgroundColor: selectedMood === mood.id ? journal.tint : journal.canvas }]}>
                                    <Text style={[styles.preferenceChipText, { color: journal.ink, fontFamily: fonts.medium }]}>{isUrdu ? mood.labelUr : mood.labelEn}</Text>
                                </TouchableOpacity>
                            ))}</View>}
                        </View>}
                        {(!preferenceFocus || preferenceFocus === 'prompts') && <View style={styles.preferenceOptionGroup}>
                            <TouchableOpacity style={styles.preferenceOptionHeader} onPress={() => setExpandedComposerSection(expandedComposerSection === 'prompts' ? null : 'prompts')}>
                                <Text style={[styles.preferenceLabel, { color: journal.ink, fontFamily: fonts.semiBold }]}>{isUrdu ? 'لکھنے کی تجاویز' : 'Writing prompts'}</Text>
                                <Ionicons name={expandedComposerSection === 'prompts' ? 'chevron-up' : 'chevron-down'} size={17} color={journal.accent} />
                            </TouchableOpacity>
                            {expandedComposerSection === 'prompts' && <View style={styles.preferenceChoices}>{LETTER_PROMPTS.map(prompt => (
                                <TouchableOpacity key={prompt.id} onPress={() => { handlePromptChipPress(isUrdu ? prompt.starterUr : prompt.starterEn); setExpandedComposerSection(null); }} style={[styles.preferenceChip, { borderColor: journal.line, backgroundColor: journal.canvas }]}>
                                    <Text style={[styles.preferenceChipText, { color: journal.ink, fontFamily: fonts.medium }]}>{isUrdu ? prompt.chipUr : prompt.chipEn}</Text>
                                </TouchableOpacity>
                            ))}</View>}
                        </View>}
                        {(!preferenceFocus || preferenceFocus === 'size') && <><Text style={[styles.preferenceLabel, { color: journal.muted, fontFamily: fonts.medium }]}>{isUrdu ? 'حروف کا سائز' : 'Letter size'}</Text>
                            <View style={styles.sizeControlRow}>
                                <TouchableOpacity onPress={() => setEntryFontSize(size => Math.max(14, size - 1))} style={styles.sizeControlButton}><Text style={styles.sizeControlText}>−</Text></TouchableOpacity>
                                <Text style={[styles.sizeValue, { color: journal.ink, fontFamily: fonts.semiBold }]}>{entryFontSize}</Text>
                                <TouchableOpacity onPress={() => setEntryFontSize(size => Math.min(30, size + 1))} style={styles.sizeControlButton}><Text style={styles.sizeControlText}>+</Text></TouchableOpacity>
                            </View></>}
                        {(!preferenceFocus || preferenceFocus === 'color') && <><Text style={[styles.preferenceLabel, { color: journal.muted, fontFamily: fonts.medium }]}>{isUrdu ? 'صفحے کا رنگ' : 'Page color'}</Text>
                            <View style={styles.preferenceChoices}>
                                {([['warm', isUrdu ? 'گرم' : 'Warm'], ['plain', isUrdu ? 'سادہ' : 'Plain'], ['soft', isUrdu ? 'نرم سبز' : 'Soft green']] as const).map(([tone, label]) => {
                                    const selected = pageTone === tone;
                                    return <TouchableOpacity key={tone} onPress={() => { setPageTone(tone); AsyncStorage.setItem('lettersPageTone', tone).catch(() => undefined); }} style={[styles.preferenceChip, { borderColor: selected ? journal.accent : journal.line, backgroundColor: isDark ? (tone === 'warm' ? '#28241F' : tone === 'plain' ? '#1C2520' : '#182820') : (tone === 'warm' ? '#FFF5E8' : tone === 'plain' ? '#FFFFFF' : '#EEF7F0') }]}>
                                        <Text style={[styles.preferenceChipText, { color: journal.ink, fontFamily: fonts.medium }]}>{label}</Text>
                                    </TouchableOpacity>;
                                })}
                            </View></>}
                    </View>
                </View>
            </Modal>

            <Modal
                visible={modalVisible}
                animationType="slide"
                presentationStyle="fullScreen"
                statusBarTranslucent
                navigationBarTranslucent
                onRequestClose={closeComposer}
            >
                <KeyboardAvoidingView behavior="padding" style={[styles.fullContainer, { backgroundColor: journal.canvas }]}>
                    <StatusBar style="light" />
                    <SafeAreaView edges={['top']} style={{ backgroundColor: colors.primary }}>
                        <View style={styles.headerBar}>
                            <TouchableOpacity
                                style={styles.headerIconBtn}
                                onPress={closeComposer}
                                accessibilityRole="button"
                                accessibilityLabel={isUrdu ? 'واپس جائیں' : 'Go back'}
                            >
                                <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                            </TouchableOpacity>
                            <Text accessibilityRole="header" style={[styles.headerTitle, styles.composerHeaderTitle, { fontFamily: fonts.bold }]}>
                                {readingEntry ? (isUrdu ? 'خط پڑھیں' : 'Read letter') : editingEntry
                                    ? (isUrdu ? 'خط میں ترمیم کریں' : 'Edit letter')
                                    : (isUrdu ? 'نیا خط' : 'New letter')}
                            </Text>
                            {readingEntry ? (
                                <TouchableOpacity style={styles.headerIconBtn} onPress={() => setReadingEntry(null)} accessibilityRole="button" accessibilityLabel={isUrdu ? 'خط میں ترمیم کریں' : 'Edit letter'}>
                                    <Ionicons name="create-outline" size={22} color="#FFFFFF" />
                                </TouchableOpacity>
                            ) : (
                                <View style={styles.headerActions}>
                                    <TouchableOpacity
                                        style={styles.headerIconBtn}
                                        onPress={() => { setPreferenceFocus(null); setPreferencesVisible(true); }}
                                        accessibilityRole="button"
                                        accessibilityLabel={isUrdu ? 'ترجیحات' : 'Letter preferences'}
                                    >
                                        <Ionicons name="options-outline" size={20} color="#FFFFFF" />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.headerIconBtn}
                                        onPress={handleSaveEntry}
                                        disabled={saving}
                                        accessibilityRole="button"
                                    >
                                        {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="checkmark" size={24} color="#FFFFFF" />}
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    </SafeAreaView>

                    <SafeAreaView edges={['bottom']} style={styles.fullContainer}>
                        {(!readingEntry || composerMood) && (
                            <View style={[styles.moodBox, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                                {readingEntry && composerMood ? (
                                    <Text style={[styles.moodStripLabel, styles.moodStripReadLabel, { color: journal.ink, fontFamily: fonts.semiBold }, isUrdu && styles.urduAlignment]}>
                                        {MOOD_EMOJI[composerMood.id]} {isUrdu ? composerMood.labelUr : composerMood.labelEn}
                                    </Text>
                                ) : (
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        accessibilityState={{ expanded: moodPickerOpen }}
                                        onPress={() => setMoodPickerOpen(open => !open)}
                                        style={[styles.moodStripToggle, isUrdu && styles.reversedRow]}
                                    >
                                        {composerMood
                                            ? <Text style={styles.chartEmoji}>{MOOD_EMOJI[composerMood.id]}</Text>
                                            : <Ionicons name="happy-outline" size={19} color={journal.accent} />}
                                        <Text style={[styles.moodStripLabel, styles.entryDates, { color: journal.ink, fontFamily: fonts.semiBold }, isUrdu && styles.urduAlignment]}>
                                            {composerMood
                                                ? (isUrdu ? composerMood.labelUr : composerMood.labelEn)
                                                : (isUrdu ? 'آج آپ کی کیفیت کیسی ہے؟' : 'How are you feeling today?')}
                                        </Text>
                                        <Ionicons name={moodPickerOpen ? 'chevron-up' : 'chevron-down'} size={17} color={journal.muted} />
                                    </TouchableOpacity>
                                )}
                                {!readingEntry && moodPickerOpen && (
                                    <View style={[styles.moodEmojiRow, isUrdu && styles.reversedRow]}>
                                        {MOOD_OPTIONS.map(mood => (
                                            <TouchableOpacity
                                                key={mood.id}
                                                accessibilityRole="button"
                                                accessibilityLabel={isUrdu ? mood.labelUr : mood.labelEn}
                                                accessibilityState={{ selected: selectedMood === mood.id }}
                                                onPress={() => {
                                                    setSelectedMood(selectedMood === mood.id ? undefined : mood.id);
                                                    setMoodPickerOpen(false);
                                                }}
                                                style={[styles.moodEmojiButton, selectedMood === mood.id && { backgroundColor: journal.tint, borderColor: journal.accent }]}
                                            >
                                                <Text style={styles.moodEmoji}>{MOOD_EMOJI[mood.id]}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </View>
                        )}
                        <ScrollView ref={composerScrollRef}
                            keyboardShouldPersistTaps="handled"
                            onLayout={revealCaret}
                            scrollEventThrottle={16}
                            onScroll={({ nativeEvent }) => { composerOffset.current = nativeEvent.contentOffset.y; }}
                            onContentSizeChange={(_width, height) => {
                                const offset = restoredOffset.current;
                                if (offset === null || height < offset) return;
                                restoredOffset.current = null;
                                composerScrollRef.current?.scrollTo({ y: offset, animated: false });
                            }}
                            scrollEnabled={!stickerGestureActive}
                            style={styles.fullContainer}
                            contentContainerStyle={styles.composerContent}
                        >
                            {renderDiaryPage({
                                date: entryDate,
                                updatedAt: editingEntry?.updatedAt || new Date().toISOString(),
                                heading: entryHeading,
                                text: entryText,
                                fontSize: entryFontSize,
                                fontFamily: entryFontFamily,
                                stickers: entryStickers,
                                stickerLayout: entryStickerLayout,
                            }, !readingEntry)}

                            {!readingEntry && <>
                                <View style={[styles.letterActionBar, styles.letterActionBarHidden, { display: 'none', backgroundColor: journal.paper, borderColor: journal.line }]}>
                                    {([
                                        ['text-outline', isUrdu ? 'فونٹ' : 'Font', () => { setPreferenceFocus('font'); setPreferencesVisible(true); }],
                                        ['resize-outline', isUrdu ? 'سائز' : 'Size', () => { setPreferenceFocus('size'); setPreferencesVisible(true); }],
                                        ['color-palette-outline', isUrdu ? 'رنگ' : 'Color', () => { setPreferenceFocus('color'); setPreferencesVisible(true); }],
                                        ['heart-outline', isUrdu ? 'سجاوٹ' : 'Stickers', () => setStickerPickerOpen(open => !open)],
                                        ['bulb-outline', isUrdu ? 'تجاویز' : 'Prompts', () => { setPreferenceFocus('prompts'); setPreferencesVisible(true); }],
                                    ] as const).map(([icon, label, onPress]) => (
                                        <TouchableOpacity key={label} style={styles.letterActionItem} onPress={onPress} accessibilityRole="button">
                                            <Ionicons name={icon as any} size={18} color={journal.accent} />
                                            <Text style={[styles.letterActionLabel, { color: journal.muted, fontFamily: fonts.medium }]} numberOfLines={1}>{label}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                <View style={[styles.composerOptions, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                                    {(['mood', 'prompts'] as const).map(section => {
                                        const expanded = expandedComposerSection === section;
                                        const moodSection = section === 'mood';
                                        const label = moodSection ? (isUrdu ? 'دل کی کیفیت' : 'How I feel')
                                            : (isUrdu ? 'لکھنے کی تجاویز' : 'Writing prompts');
                                        return (
                                            <View key={section} style={!moodSection && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: journal.line }}>
                                                <TouchableOpacity
                                                    accessibilityRole="button"
                                                    accessibilityState={{ expanded }}
                                                    onPress={() => setExpandedComposerSection(expanded ? null : section)}
                                                    style={styles.composerOptionRow}
                                                >
                                                    <Text style={[styles.composerOptionLabel, { color: journal.ink, fontFamily: fonts.semiBold }]}>{label}</Text>
                                                    {moodSection && composerMood && (
                                                        <Text style={[styles.composerOptionValue, { color: journal.muted, fontFamily: fonts.medium }]}>
                                                            {isUrdu ? composerMood.labelUr : composerMood.labelEn}
                                                        </Text>
                                                    )}
                                                    <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={journal.accent} />
                                                </TouchableOpacity>
                                                {expanded && (
                                                    <View style={styles.composerChoices}>
                                                        {moodSection ? MOOD_OPTIONS.map(mood => {
                                                            const selected = selectedMood === mood.id;
                                                            return (
                                                                <TouchableOpacity
                                                                    key={mood.id}
                                                                    accessibilityRole="button"
                                                                    accessibilityState={{ selected }}
                                                                    onPress={() => {
                                                                        soundHapticService.triggerFeedback();
                                                                        setSelectedMood(selected ? undefined : mood.id);
                                                                        setExpandedComposerSection(null);
                                                                    }}
                                                                    style={[styles.composerChoice, { borderColor: selected ? journal.accent : journal.line, backgroundColor: selected ? journal.tint : journal.canvas }]}
                                                                >
                                                                    <Ionicons name={mood.icon} size={14} color={journal.accent} />
                                                                    <Text style={[styles.composerOptionValue, { color: journal.ink, fontFamily: fonts.medium }]}>
                                                                        {isUrdu ? mood.labelUr : mood.labelEn}
                                                                    </Text>
                                                                </TouchableOpacity>
                                                            );
                                                        }) : LETTER_PROMPTS.map(prompt => (
                                                            <TouchableOpacity
                                                                key={prompt.id}
                                                                style={[styles.composerChoice, { backgroundColor: journal.canvas, borderColor: journal.line }]}
                                                                onPress={() => {
                                                                    handlePromptChipPress(isUrdu ? prompt.starterUr : prompt.starterEn);
                                                                    setExpandedComposerSection(null);
                                                                }}
                                                            >
                                                                <Text style={[styles.composerOptionValue, { color: journal.ink, fontFamily: fonts.medium }]}>
                                                                    {isUrdu ? prompt.chipUr : prompt.chipEn}
                                                                </Text>
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                )}
                                            </View>
                                        );
                                    })}
                                </View>
                            </>}
                        </ScrollView>
                        {!readingEntry && <View style={styles.letterActionBarFixed}>
                            {inlineBarPanel && (
                                <View style={[styles.stickerPicker, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                                    <View style={styles.preferenceTitleRow}>
                                        <Text style={[styles.moodStripLabel, { color: journal.ink, fontFamily: fonts.semiBold }, isUrdu && styles.urduAlignment]}>
                                            {inlineBarPanel === 'font' ? (isUrdu ? 'فونٹ' : 'Font')
                                                : inlineBarPanel === 'size' ? (isUrdu ? 'سائز' : 'Size')
                                                    : inlineBarPanel === 'color' ? (isUrdu ? 'رنگ' : 'Color')
                                                        : (isUrdu ? 'تجاویز' : 'Prompts')}
                                        </Text>
                                        <TouchableOpacity onPress={() => setInlineBarPanel(null)} accessibilityLabel="Close panel">
                                            <Ionicons name="close" size={18} color={journal.muted} />
                                        </TouchableOpacity>
                                    </View>
                                    {inlineBarPanel === 'font' && <>
                                        <Text style={[styles.preferenceLabel, { color: journal.muted, fontFamily: fonts.medium }]}>{isUrdu ? 'اردو فونٹ' : 'Urdu fonts'}</Text>
                                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.preferenceChoices}>
                                            {URDU_CURATED_FONTS.map(font => {
                                                const selected = urduFont === font.id;
                                                return <TouchableOpacity key={font.id} onPress={() => { setUrduFont(font.id as UrduFontOption); setEntryFontFamily(font.fontFamily); }} style={[styles.preferenceChip, { borderColor: selected ? journal.accent : journal.line, backgroundColor: selected ? journal.tint : journal.canvas }]}>
                                                    <Text style={[styles.preferenceChipText, getUrduStyle({ customFactor: 0.78 }), { color: journal.ink }]}>{isUrdu ? font.nameUr : font.nameEn}</Text>
                                                </TouchableOpacity>;
                                            })}
                                        </ScrollView>
                                        <Text style={[styles.preferenceLabel, { color: journal.muted, fontFamily: fonts.medium }]}>{isUrdu ? 'انگریزی فونٹ' : 'English fonts'}</Text>
                                        <View style={styles.preferenceChoices}>
                                            {([['simple', isUrdu ? 'سادہ' : 'Simple'], ['handwriting', isUrdu ? 'ہینڈ رائٹنگ' : 'Handwriting'], ['calligraphy', isUrdu ? 'سیرف' : 'Serif']] as const).map(([key, label]) => {
                                                const selected = entryFontStyle === key;
                                                return <TouchableOpacity key={key} onPress={() => { setEntryFontStyle(key); setEntryFontFamily(key === 'handwriting' ? 'cursive' : key === 'calligraphy' ? 'serif' : fonts.regular); }} style={[styles.preferenceChip, { borderColor: selected ? journal.accent : journal.line, backgroundColor: selected ? journal.tint : journal.canvas }]}>
                                                    <Text style={[styles.preferenceChipText, { color: journal.ink, fontFamily: key === 'handwriting' ? 'cursive' : key === 'calligraphy' ? 'serif' : fonts.regular }]}>{label}</Text>
                                                </TouchableOpacity>;
                                            })}
                                        </View>
                                    </>}
                                    {inlineBarPanel === 'size' && (
                                        <View style={styles.sizeControlRow}>
                                            <TouchableOpacity onPress={() => setEntryFontSize(size => Math.max(14, size - 1))} style={styles.sizeControlButton}><Text style={styles.sizeControlText}>−</Text></TouchableOpacity>
                                            <Text style={[styles.sizeValue, { color: journal.ink, fontFamily: fonts.semiBold }]}>{entryFontSize}</Text>
                                            <TouchableOpacity onPress={() => setEntryFontSize(size => Math.min(30, size + 1))} style={styles.sizeControlButton}><Text style={styles.sizeControlText}>+</Text></TouchableOpacity>
                                        </View>
                                    )}
                                    {inlineBarPanel === 'color' && (
                                        <View style={styles.preferenceChoices}>
                                            {([['warm', isUrdu ? 'گرم' : 'Warm'], ['plain', isUrdu ? 'سادہ' : 'Plain'], ['soft', isUrdu ? 'نرم سبز' : 'Soft green']] as const).map(([tone, label]) => {
                                                const selected = pageTone === tone;
                                                return <TouchableOpacity key={tone} onPress={() => { setPageTone(tone); AsyncStorage.setItem('lettersPageTone', tone).catch(() => undefined); }} style={[styles.preferenceChip, { borderColor: selected ? journal.accent : journal.line, backgroundColor: isDark ? (tone === 'warm' ? '#28241F' : tone === 'plain' ? '#1C2520' : '#182820') : (tone === 'warm' ? '#FFF5E8' : tone === 'plain' ? '#FFFFFF' : '#EEF7F0') }]}>
                                                    <Text style={[styles.preferenceChipText, { color: journal.ink, fontFamily: fonts.medium }]}>{label}</Text>
                                                </TouchableOpacity>;
                                            })}
                                        </View>
                                    )}
                                    {inlineBarPanel === 'prompts' && (
                                        <View style={styles.preferenceChoices}>
                                            {LETTER_PROMPTS.map(prompt => (
                                                <TouchableOpacity key={prompt.id} onPress={() => { handlePromptChipPress(isUrdu ? prompt.starterUr : prompt.starterEn); setInlineBarPanel(null); }} style={[styles.preferenceChip, { borderColor: journal.line, backgroundColor: journal.canvas }]}>
                                                    <Text style={[styles.preferenceChipText, { color: journal.ink, fontFamily: fonts.medium }]}>{isUrdu ? prompt.chipUr : prompt.chipEn}</Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    )}
                                </View>
                            )}
                            {stickerPickerOpen && (
                                <View style={[styles.stickerPicker, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                                    <Text style={[styles.moodStripLabel, { color: journal.ink, fontFamily: fonts.semiBold }, isUrdu && styles.urduAlignment]}>
                                        {isUrdu ? 'خط کی سجاوٹ' : 'Letter stickers'}
                                    </Text>
                                    <View style={[styles.moodEmojiRow, isUrdu && styles.reversedRow]}>
                                        {LETTER_STICKERS.map(sticker => (
                                            <TouchableOpacity
                                                key={sticker.id}
                                                accessibilityRole="button"
                                                accessibilityLabel={isUrdu ? sticker.ur : 'Add ' + sticker.en}
                                                onPress={() => {
                                                    setActiveSticker(entryStickers.length);
                                                    setEntryStickers(current => [...current, sticker.id]);
                                                    setStickerPickerOpen(false);
                                                }}
                                                style={styles.moodEmojiButton}
                                            >
                                                <StickerArt sticker={sticker} size={28} />
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>
                            )}
                            <View style={[styles.letterActionBar, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                                {([
                                    ['text-outline', isUrdu ? 'فونٹ' : 'Font', () => { setStickerPickerOpen(false); setInlineBarPanel(p => p === 'font' ? null : 'font'); }],
                                    ['resize-outline', isUrdu ? 'سائز' : 'Size', () => { setStickerPickerOpen(false); setInlineBarPanel(p => p === 'size' ? null : 'size'); }],
                                    ['color-palette-outline', isUrdu ? 'رنگ' : 'Color', () => { setStickerPickerOpen(false); setInlineBarPanel(p => p === 'color' ? null : 'color'); }],
                                    ['heart-outline', isUrdu ? 'اسٹیکرز' : 'Stickers', () => { setInlineBarPanel(null); setStickerPickerOpen(open => !open); }],
                                    ['bulb-outline', isUrdu ? 'تجاویز' : 'Prompts', () => { setStickerPickerOpen(false); setInlineBarPanel(p => p === 'prompts' ? null : 'prompts'); }],
                                ] as const).map(([icon, label, onPress]) => (
                                    <TouchableOpacity key={label} style={styles.letterActionItem} onPress={onPress} accessibilityRole="button">
                                        <Ionicons name={icon as any} size={18} color={colors.primary} />
                                        <Text style={[styles.letterActionLabel, { color: colors.primary, fontFamily: fonts.medium }]} numberOfLines={1}>{label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>}
                    </SafeAreaView>
                </KeyboardAvoidingView>
            </Modal>

        </View>
    );
}

const styles = StyleSheet.create({
    gridColumn: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth },
    gridRow: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
    moodBox: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, marginHorizontal: 16, marginTop: 12, paddingHorizontal: 12, paddingVertical: 4 },
    moodStripToggle: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8 },
    moodStripLabel: { fontSize: 13 },
    moodStripReadLabel: { paddingVertical: 8 },
    moodEmojiRow: { flexDirection: 'row', alignItems: 'center' },
    moodEmojiButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent', borderRadius: 8 },
    moodEmoji: { fontSize: 22 },
    stickerLayer: { direction: 'ltr', zIndex: 2 },
    placedSticker: { position: 'absolute' },
    stickerOutline: { width: '100%', height: '100%', borderWidth: StyleSheet.hairlineWidth, borderColor: 'transparent', borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
    stickerRemove: { position: 'absolute', top: 0, right: 0, width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    stickerResizeTouch: { position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, alignItems: 'flex-end', justifyContent: 'flex-end' },
    stickerResize: { width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    stickerPicker: { marginBottom: 8, padding: 10, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, gap: 4 },
    insightsCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, marginBottom: 20 },
    insightsToggle: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
    pendingSyncNotice: { minHeight: 48, borderRadius: 14, marginBottom: 12, paddingVertical: 8 },
    insightsIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    insightsTitle: { fontSize: LETTERS_HEADING_SIZE, marginBottom: 2 },
    insightsCharts: { paddingHorizontal: 10, paddingBottom: 10, gap: 8 },
    moodSummary: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 12, gap: 8 },
    moodChartRow: { flexDirection: 'row', gap: 4 },
    moodChartColumn: { flex: 1, minWidth: 0, alignItems: 'center', gap: 5 },
    reversedRow: { flexDirection: 'row-reverse' },
    moodChartLabel: { width: '100%', textAlign: 'center', fontSize: 11 },
    moodChartTrack: { width: 22, height: 70, justifyContent: 'flex-end', borderRadius: 5, overflow: 'hidden' },
    moodChartBar: { width: '100%', borderRadius: 5 },
    chartEmoji: { fontSize: 17 },
    moodTimelineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    moodTimelineTrack: { flex: 1, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: 'transparent' },
    moodTimelineCell: { flex: 1, minHeight: 20, alignItems: 'center', justifyContent: 'center' },
    moodTimelineDot: { width: 11, height: 11, borderRadius: 6 },
    moodTimelineLabelSpace: { width: 20 },
    moodTimelineDate: { flex: 1, textAlign: 'center', fontSize: 11 },
    fullContainer: {
        flex: 1,
    },
    headerBar: {
        minHeight: 60,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    backButton: { width: 42, height: 42, justifyContent: 'center', alignItems: 'center' },
    headerCopy: { flex: 1, alignItems: 'center' },
    headerTitle: { color: '#FFFFFF', fontSize: 18, textAlign: 'center' },
    composerHeaderTitle: { position: 'absolute', left: 0, right: 0, zIndex: 0 },
    headerSubtitle: { color: '#E7F3EB', fontSize: 12, textAlign: 'center', marginTop: 2 },
    urduAlignment: { textAlign: 'right' },
    addHeaderBtn: {
        width: 42,
        height: 42,
        borderRadius: 12,
        backgroundColor: 'transparent',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerIconBtn: { width: 40, height: 42, justifyContent: 'center', alignItems: 'center', zIndex: 2 },
    headerActions: { flexDirection: 'row', alignItems: 'center', width: 80, zIndex: 2 },
    preferenceBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.42)', justifyContent: 'flex-end' },
    preferenceSheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 30 },
    exportSheet: { maxHeight: '88%' },
    exportPreview: { flexGrow: 0, flexShrink: 1, maxHeight: 320, marginHorizontal: -4 },
    exportActions: { gap: 8, marginTop: 12 },
    exportAction: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12, borderRadius: 10 },
    preferenceTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
    preferenceTitle: { fontSize: 18 },
    preferenceLabel: { fontSize: 13, marginBottom: 9, marginTop: 4 },
    preferenceChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 10 },
    preferenceChip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
    preferenceChipText: { fontSize: 13 },
    preferenceOptionGroup: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#D9E1DA', paddingTop: 8, marginTop: 4 },
    preferenceOptionHeader: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    sizeControlRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 10 },
    sizeControlButton: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF2EC' },
    sizeControlText: { fontSize: 22, color: '#28583E' },
    sizeValue: { minWidth: 30, textAlign: 'center', fontSize: 16 },
    scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 16,
        minHeight: 48,
        paddingHorizontal: 14,
        paddingVertical: 10,
        marginBottom: 12,
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        paddingVertical: 0,
    },
    centerContainer: {
        paddingVertical: 60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyContainer: {
        alignItems: 'center',
        paddingVertical: 34,
        paddingHorizontal: 22,
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
    },
    emptyIconCircle: {
        width: 48,
        height: 48,
        borderRadius: 13,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 18,
    },
    emptyTitle: {
        fontSize: LETTERS_HEADING_SIZE,
        textAlign: 'center',
        marginBottom: 8,
    },
    emptySubtitle: {
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 24,
    },
    primaryAddBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 10,
    },
    primaryAddBtnText: {
        fontSize: 13,
    },
    lettersListWrap: {
        marginBottom: 20,
    },
    listHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
        paddingHorizontal: 2,
    },
    listHeaderTitle: {
        fontSize: LETTERS_HEADING_SIZE,
    },
    listHeaderCount: {
        fontSize: 12.5,
    },
    entryCard: {
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 20,
        padding: 16,
        marginBottom: 12,
    },
    entryHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    entryDates: { flex: 1 },
    entryDateText: {
        fontSize: 13,
    },
    entryHijriText: {
        fontSize: 11.5,
        marginTop: 2,
    },
    entryFooter: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 10, marginTop: 6, paddingTop: 4, borderTopWidth: StyleSheet.hairlineWidth },
    entryActionsRow: {
        gap: 8,
        flexDirection: 'row',
        alignItems: 'center',
    },
    actionBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        justifyContent: 'center',
        alignItems: 'center',
    },
    moodBadgePill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 1,
        alignSelf: 'flex-start',
    },
    moodBadgeText: {
        fontSize: 11.5,
    },
    readFullLink: {
        minHeight: 44,
        paddingHorizontal: 3,
        justifyContent: 'center',
        alignSelf: 'flex-start',
    },
    readFullLinkText: {
        fontSize: 12.5,
    },
    composerSave: {
        minHeight: 42,
        minWidth: 58,
        paddingHorizontal: 10,
        borderRadius: 10,
        backgroundColor: 'rgba(255, 255, 255, 0.18)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    composerSaveText: { color: '#FFFFFF', fontSize: 14 },
    composerContent: { padding: 16, paddingBottom: 24, gap: 14 },
    spiralBindStrip: { position: 'absolute', top: 14, bottom: 14, justifyContent: 'space-between', zIndex: 3 },
    spiralRing: { width: 14, height: 8, borderRadius: 4, borderWidth: 1.5 },
    diaryPage: {
        minHeight: 290,
        paddingVertical: 18,
        paddingHorizontal: 25,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 14,
        overflow: 'hidden',
    },
    diaryMargin: { position: 'absolute', width: StyleSheet.hairlineWidth, top: 0, bottom: 0 },
    composerDate: { fontSize: 12, marginBottom: 10 },
    letterHeadingInput: { fontSize: 19, padding: 0, includeFontPadding: false },
    visiblePreferences: { minHeight: 34, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', paddingVertical: 6, marginBottom: 10 },
    visiblePreferencesText: { flex: 1, fontSize: 12 },
    pageColorSwatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, marginRight: 8 },
    letterActionBar: { minHeight: 62, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 6 },
    letterActionBarHidden: { display: 'none' },
    letterActionBarFixed: { marginHorizontal: 16, marginBottom: 12 },
    letterActionItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 54 },
    letterActionLabel: { fontSize: 10 },
    entryHeadingText: { fontSize: LETTERS_HEADING_SIZE, marginBottom: 6 },
    fontPicker: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12 },
    fontPickerLabel: { fontSize: 14, marginBottom: 9 },
    fontPickerChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    fontChoice: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
    fontChoiceText: { fontSize: 13 },
    diaryInput: { flexGrow: 1, minHeight: 220, padding: 0, fontSize: 16, lineHeight: 27, textAlignVertical: 'top', includeFontPadding: false },
    caretMeasure: { position: 'absolute', left: 0, right: 0, top: 0, opacity: 0, includeFontPadding: false },
    composerOptions: { display: 'none', borderWidth: StyleSheet.hairlineWidth, borderRadius: 12 },
    composerOptionRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 },
    composerOptionLabel: { flex: 1, fontSize: 14 },
    composerOptionValue: { fontSize: 13 },
    composerChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingBottom: 12 },
    composerChoice: {
        minHeight: 38,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 9,
        paddingHorizontal: 10,
    },
    fullLetterPaper: {
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
    },
    fullLetterBodyText: {
        fontSize: 15,
        lineHeight: 28,
    },
});
