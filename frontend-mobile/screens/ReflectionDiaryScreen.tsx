import React, { useState, useEffect, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    Modal,
    Alert,
    ActivityIndicator,
    KeyboardAvoidingView,
} from 'react-native';
import WalkthroughModal, { useFirstWalkthrough } from '../components/WalkthroughModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic, URDU_CURATED_FONTS, UrduFontOption } from '../context/ArabicContext';
import { soundHapticService } from '../services/soundHapticsService';
import { API_BASE_URL, fetchWithTimeout } from './config';

export type LetterMood = 'Peaceful' | 'Anxious' | 'Grateful' | 'Repentant' | 'Hopeful';

export interface ReflectionEntry {
    id: string;
    date: string; // YYYY-MM-DD
    text: string;
    heading?: string;
    fontStyle?: 'simple' | 'handwriting' | 'calligraphy';
    fontSize?: number;
    fontFamily?: string;
    mood?: LetterMood;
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
    const [selectedMood, setSelectedMood] = useState<LetterMood | undefined>(undefined);
    const [saving, setSaving] = useState<boolean>(false);
    const [expandedComposerSection, setExpandedComposerSection] = useState<'mood' | 'prompts' | null>(null);
    const [preferencesVisible, setPreferencesVisible] = useState(false);
    const [preferenceFocus, setPreferenceFocus] = useState<'font' | 'size' | 'color' | 'mood' | 'prompts' | null>(null);
    const [pageTone, setPageTone] = useState<'warm' | 'plain' | 'soft'>('warm');
    const composerMood = MOOD_OPTIONS.find(mood => mood.id === selectedMood);
    const diaryPage = isDark ? '#28241F' : pageTone === 'plain' ? '#FFFFFF' : pageTone === 'soft' ? '#EEF7F0' : '#FFF5E8';
    const pageRule = isDark ? '#775A57' : '#E7BEB4';
    const selectedFontLabel = URDU_CURATED_FONTS.find(font => font.fontFamily === entryFontFamily)?.[isUrdu ? 'nameUr' : 'nameEn'] || (entryFontStyle === 'handwriting' ? (isUrdu ? 'ہینڈ رائٹنگ' : 'Handwriting') : entryFontStyle === 'calligraphy' ? 'Serif' : (isUrdu ? 'سادہ' : 'Simple'));
    const selectedWritingIsUrdu = URDU_CURATED_FONTS.some(font => font.fontFamily === entryFontFamily);
    const writingLineHeight = selectedWritingIsUrdu
        ? Math.max(28, Math.round(entryFontSize * 1.58))
        : entryFontFamily === 'cursive'
            ? Math.max(29, Math.round(entryFontSize * 1.72))
            : entryFontFamily === 'serif'
                ? Math.max(28, Math.round(entryFontSize * 1.65))
                : Math.max(27, Math.round(entryFontSize * 1.62));
    const writingRuleTop = selectedWritingIsUrdu ? 52 : 68;

    // Modal state for Reading Full Letter
    const [readingEntry, setReadingEntry] = useState<ReflectionEntry | null>(null);

    // Search query
    const [searchQuery, setSearchQuery] = useState<string>('');
    const lettersSpotlight = useFirstWalkthrough(modalVisible || readingEntry ? null : 'letters');

    const getStorageKey = (email: string) => `userReflections_${email || 'guest'}`;
    const getPendingDeletionKey = (email: string) => `pendingReflectionDeletes_${email}`;

    const readPendingDeletions = async (email: string): Promise<string[]> => {
        try {
            const raw = await AsyncStorage.getItem(getPendingDeletionKey(email));
            const dates = raw ? JSON.parse(raw) : [];
            return Array.isArray(dates) ? dates.filter((date): date is string => typeof date === 'string') : [];
        } catch {
            return [];
        }
    };

    const deleteSyncedReflection = async (email: string, date: string): Promise<void> => {
        const response = await fetchWithTimeout(
            `${API_BASE_URL}/reflections/${encodeURIComponent(email)}/${encodeURIComponent(date)}`,
            { method: 'DELETE' },
            5000
        );
        if (!response.ok) throw new Error('Cloud deletion failed');
    };

    useEffect(() => {
        loadReflections();
        AsyncStorage.getItem('lettersPageTone').then(value => {
            if (value === 'plain' || value === 'soft' || value === 'warm') setPageTone(value);
        }).catch(() => undefined);
    }, []);

    const loadReflections = async () => {
        setLoading(true);
        try {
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

            // Retry offline deletions before merging cloud entries back into local storage.
            if (email) {
                const pendingDates = await readPendingDeletions(email);
                const remainingDates: string[] = [];
                for (const date of pendingDates) {
                    try {
                        await deleteSyncedReflection(email, date);
                    } catch {
                        remainingDates.push(date);
                    }
                }
                if (remainingDates.length !== pendingDates.length) {
                    await AsyncStorage.setItem(getPendingDeletionKey(email), JSON.stringify(remainingDates));
                }

                try {
                    const res = await fetchWithTimeout(`${API_BASE_URL}/reflections/${email}`, {}, 5000);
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
                                hijriDate: r.hijriDate || r.hijri_date,
                                updatedAt: r.updated_at || r.date,
                            }));

                            const mergedMap = new Map<string, ReflectionEntry>();
                            localList.forEach((e) => mergedMap.set(e.date, e));
                            cloudEntries.forEach((e) => {
                                if (!remainingDates.includes(e.date) && !mergedMap.has(e.date)) {
                                    mergedMap.set(e.date, e);
                                }
                            });

                            const mergedList = Array.from(mergedMap.values());
                            localList = mergedList;
                            await AsyncStorage.setItem(key, JSON.stringify(mergedList)).catch(() => {});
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
            setEntries([]);
        } finally {
            setLoading(false);
        }
    };

    const persistEntries = async (updated: ReflectionEntry[]) => {
        updated.sort((a, b) => {
            const timeA = new Date(a.updatedAt || a.date).getTime();
            const timeB = new Date(b.updatedAt || b.date).getTime();
            return timeB - timeA;
        });
        setEntries(updated);
        const key = getStorageKey(userEmail);
        await AsyncStorage.setItem(key, JSON.stringify(updated)).catch(() => {});
    };

    const handleOpenAddModal = (presetPrompt?: string) => {
        soundHapticService.triggerFeedback();
        const todayStr = new Date().toISOString().split('T')[0];
        setEditingEntry(null);
        setEntryDate(todayStr);
        setEntryText(presetPrompt || '');
        setEntryHeading('');
        setEntryFontStyle('simple');
        setEntryFontFamily(fonts.regular);
        setEntryFontSize(18);
        setSelectedMood(undefined);
        setExpandedComposerSection(null);
        setModalVisible(true);
    };

    const handleOpenEditModal = (entry: ReflectionEntry) => {
        soundHapticService.triggerFeedback();
        setEditingEntry(entry);
        setEntryDate(entry.date);
        setEntryText(entry.text);
        setEntryHeading(entry.heading || '');
        setEntryFontStyle(entry.fontStyle || 'simple');
        setEntryFontFamily(entry.fontFamily || fonts.regular);
        setEntryFontSize(entry.fontSize || 18);
        setSelectedMood(entry.mood);
        setReadingEntry(null);
        setExpandedComposerSection(null);
        setModalVisible(true);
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
        if (!entryText.trim()) {
            Alert.alert(
                isUrdu ? 'لازمی فیلڈ' : 'Required',
                isUrdu ? 'براہ کرم اللہ کے حضور اپنا خط تحریر فرمائیں۔' : 'Please write your letter before saving.'
            );
            return;
        }

        setSaving(true);
        soundHapticService.triggerFeedback();

        try {
            const todayStr = entryDate || new Date().toISOString().split('T')[0];
            const nowIso = new Date().toISOString();
            const calculatedHijri = getHijriDateString(nowIso, isUrdu);
            let updatedList: ReflectionEntry[] = [];

            if (editingEntry) {
                updatedList = entries.map((item) =>
                    item.id === editingEntry.id
                        ? {
                              ...item,
                              text: entryText.trim(),
                              heading: entryHeading.trim() || undefined,
                              fontStyle: entryFontStyle,
                              fontSize: entryFontSize,
                              fontFamily: entryFontFamily,
                              mood: selectedMood,
                              hijriDate: item.hijriDate || calculatedHijri,
                              updatedAt: nowIso,
                          }
                        : item
                );
            } else {
                const existingIdx = entries.findIndex((e) => e.date === todayStr);
                if (existingIdx >= 0) {
                    updatedList = entries.map((item, idx) =>
                        idx === existingIdx
                            ? {
                                  ...item,
                                  text: entryText.trim(),
                                  heading: entryHeading.trim() || undefined,
                                  fontStyle: entryFontStyle,
                                  fontSize: entryFontSize,
                                  fontFamily: entryFontFamily,
                                  mood: selectedMood || item.mood,
                                  hijriDate: item.hijriDate || calculatedHijri,
                                  updatedAt: nowIso,
                              }
                            : item
                    );
                } else {
                    const newEntry: ReflectionEntry = {
                        id: `letter_${Date.now()}`,
                        date: todayStr,
                        text: entryText.trim(),
                        heading: entryHeading.trim() || undefined,
                        fontStyle: entryFontStyle,
                        fontSize: entryFontSize,
                        fontFamily: entryFontFamily,
                        mood: selectedMood,
                        hijriDate: calculatedHijri,
                        updatedAt: nowIso,
                    };
                    updatedList = [newEntry, ...entries];
                }
            }

            await persistEntries(updatedList);

            if (userEmail) {
                const pendingDates = await readPendingDeletions(userEmail);
                if (pendingDates.includes(todayStr)) {
                    await AsyncStorage.setItem(
                        getPendingDeletionKey(userEmail),
                        JSON.stringify(pendingDates.filter(date => date !== todayStr))
                    );
                }
            }

            if (userEmail) {
                try {
                    await fetchWithTimeout(
                        `${API_BASE_URL}/save-progress`,
                        {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                email: userEmail,
                                date_str: todayStr,
                                reflection_text: entryText.trim(),
                            }),
                        },
                        4000
                    );
                } catch {
                    // Non-blocking sync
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
                        const entry = entries.find((item) => item.id === entryId);
                        if (!entry) return;

                        try {
                            if (userEmail) {
                                const pendingDates = await readPendingDeletions(userEmail);
                                if (!pendingDates.includes(entry.date)) {
                                    await AsyncStorage.setItem(
                                        getPendingDeletionKey(userEmail),
                                        JSON.stringify([...pendingDates, entry.date])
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
                                    await deleteSyncedReflection(userEmail, entry.date);
                                    const pendingDates = await readPendingDeletions(userEmail);
                                    await AsyncStorage.setItem(
                                        getPendingDeletionKey(userEmail),
                                        JSON.stringify(pendingDates.filter(date => date !== entry.date))
                                    );
                                } catch {
                                    Alert.alert('Letter removed on this device', 'Cloud deletion will retry when you next open Letters to Allah with an internet connection.');
                                }
                            }
                        } catch {
                            Alert.alert('Could not delete letter', 'Please try again.');
                        }
                    },
                },
            ]
        );
    };

    const closeComposer = () => {
        const hasChanges = Boolean(entryText.trim() || entryHeading.trim() || selectedMood || entryFontSize !== (editingEntry?.fontSize || 18) || entryFontFamily !== (editingEntry?.fontFamily || fonts.regular));
        if (!hasChanges) {
            setModalVisible(false);
            return;
        }
        Alert.alert(
            isUrdu ? 'خط محفوظ نہیں ہے' : 'Save this letter?',
            isUrdu ? 'کیا آپ اس خط کو محفوظ کرنا چاہتے ہیں؟' : 'You have unsaved changes. Would you like to save them?',
            [
                { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                { text: isUrdu ? 'محفوظ نہ کریں' : 'Discard', style: 'destructive', onPress: () => setModalVisible(false) },
                { text: isUrdu ? 'محفوظ کریں' : 'Save', onPress: () => { void handleSaveEntry(); } },
            ]
        );
    };

    const filteredEntries = useMemo(() => {
        if (!searchQuery.trim()) return entries;
        const q = searchQuery.toLowerCase();
        return entries.filter(
            (e) =>
                e.text.toLowerCase().includes(q) ||
                e.date.toLowerCase().includes(q) ||
                (e.mood && e.mood.toLowerCase().includes(q))
        );
    }, [entries, searchQuery]);

    const renderEntryCard = (entry: ReflectionEntry) => {
        const letterFontFamily = entry.fontStyle === 'handwriting' ? 'cursive' : entry.fontStyle === 'calligraphy' ? 'serif' : fonts.regular;
        const moodObj = entry.mood ? MOOD_OPTIONS.find((m) => m.id === entry.mood) : null;
        const hijriDisplay = entry.hijriDate || getHijriDateString(entry.updatedAt || entry.date, isUrdu);
        const formattedStamp = formatLetterDateTime(entry.updatedAt || entry.date, isUrdu);

        return (
            <View
                key={entry.id}
                style={[
                    styles.entryCard,
                    {
                        backgroundColor: journal.paper,
                        borderColor: journal.line,
                    },
                ]}
            >
                {/* Header Row: Date & Time + Actions */}
                <View style={styles.entryHeaderRow}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                        <View style={styles.dateTimeRow}>
                            <Text style={[styles.entryDateText, { color: journal.accent, fontFamily: fonts.semiBold }]}>
                                {formattedStamp}
                            </Text>
                        </View>
                        {hijriDisplay ? (
                            <Text style={[styles.entryHijriText, { color: journal.muted, fontFamily: fonts.regular }]}>
                                {hijriDisplay}
                            </Text>
                        ) : null}
                    </View>

                    <View style={styles.entryActionsRow}>
                        <TouchableOpacity
                            style={[styles.actionBtn, { backgroundColor: journal.tint }]}
                            onPress={() => handleOpenEditModal(entry)}
                            accessibilityLabel={isUrdu ? 'خط میں ترمیم کریں' : 'Edit letter'}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="create-outline" size={15} color={journal.ink} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.actionBtn, { backgroundColor: journal.tint, marginLeft: 6 }]}
                            onPress={() => handleDeleteEntry(entry.id)}
                            accessibilityLabel={isUrdu ? 'خط حذف کریں' : 'Delete letter'}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="trash-outline" size={15} color={colors.danger} />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Mood Tag Badge */}
                {moodObj ? (
                    <View style={styles.moodBadgeWrap}>
                        <View style={[styles.moodBadgePill, { backgroundColor: journal.tint, borderColor: journal.line }]}>
                            <Ionicons name={moodObj.icon} size={12} color={moodObj.color} style={{ marginRight: 4 }} />
                            <Text style={[styles.moodBadgeText, { color: journal.ink, fontFamily: fonts.medium }]}>
                                {isUrdu ? moodObj.labelUr : moodObj.labelEn}
                            </Text>
                        </View>
                    </View>
                ) : null}

                {/* Excerpt Body */}
                {entry.heading ? <Text style={[styles.entryHeadingText, { color: journal.ink, fontFamily: entry.fontFamily || letterFontFamily, fontSize: Math.max(16, (entry.fontSize || 16) + 1) }]}>{entry.heading}</Text> : null}
                <Text
                    style={[
                        styles.entryBodyText,
                        {
                            color: journal.ink,
                            fontFamily: entry.fontFamily || letterFontFamily,
                            fontSize: entry.fontSize || 16,
                            includeFontPadding: false,
                        },
                        isUrdu && { fontSize: 16, lineHeight: 26, textAlign: 'right', writingDirection: 'rtl' },
                    ]}
                    numberOfLines={3}
                >
                    {entry.text}
                </Text>

                {/* Read Full Letter Link */}
                <TouchableOpacity
                    style={styles.readFullLink}
                    onPress={() => {
                        soundHapticService.triggerFeedback();
                        setReadingEntry(entry);
                    }}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.readFullLinkText, { color: journal.accent, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 13 }]}>
                        {isUrdu ? 'خط پڑھیں' : 'Read letter'}
                    </Text>
                    <Ionicons name={isUrdu ? "arrow-back" : "arrow-forward"} size={14} color={journal.accent} />
                </TouchableOpacity>
            </View>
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
                <View style={styles.promptsSection}>
                    <Text style={[styles.promptsHeading, { color: journal.ink, fontFamily: fonts.semiBold }, isUrdu && styles.urduAlignment]}>
                        {isUrdu ? 'دلی مناجات کے اشارے' : 'Writing prompts'}
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.promptsRow}>
                        {LETTER_PROMPTS.map((p) => (
                            <TouchableOpacity
                                key={p.id}
                                style={[
                                    styles.promptChip,
                                    {
                                        backgroundColor: journal.canvas,
                                        borderColor: journal.line,
                                    },
                                ]}
                                onPress={() => handleOpenAddModal(isUrdu ? p.starterUr : p.starterEn)}
                                activeOpacity={0.75}
                            >
                                <Text style={[styles.promptChipText, { color: journal.ink, fontFamily: fonts.medium }, isUrdu && { fontSize: 13 }]}>
                                    {isUrdu ? p.chipUr : p.chipEn}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>

                {/* Search Bar */}
                {entries.length > 0 && (
                    <View
                        style={[
                            styles.searchBox,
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
                            placeholder={isUrdu ? 'خطوط اور جذبات میں تلاش کریں...' : 'Search letters, reflections, or moods...'}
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
                        <View style={styles.listHeaderRow}>
                            <Text style={[styles.listHeaderTitle, { color: journal.ink, fontFamily: fonts.bold }, isUrdu && { fontSize: 16 }]}>
                                {isUrdu ? 'محفوظ شدہ خطوط کی تاریخ' : 'Past letters'}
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
                visible={preferencesVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setPreferencesVisible(false)}
            >
                <View style={styles.preferenceBackdrop}>
                    <View style={[styles.preferenceSheet, { backgroundColor: journal.paper }]}>
                        <View style={styles.preferenceTitleRow}>
                            <Text style={[styles.preferenceTitle, { color: journal.ink, fontFamily: fonts.bold }]}>{isUrdu ? 'خط کی ترجیحات' : 'Letter preferences'}</Text>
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
                                return <TouchableOpacity key={tone} onPress={() => { setPageTone(tone); AsyncStorage.setItem('lettersPageTone', tone).catch(() => undefined); }} style={[styles.preferenceChip, { borderColor: selected ? journal.accent : journal.line, backgroundColor: tone === 'warm' ? '#FFF5E8' : tone === 'plain' ? '#FFFFFF' : '#EEF7F0' }]}>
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
                onRequestClose={closeComposer}
            >
                <KeyboardAvoidingView behavior="padding" style={[styles.fullContainer, { backgroundColor: journal.canvas }]}>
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
                                {editingEntry
                                    ? (isUrdu ? 'خط میں ترمیم کریں' : 'Edit letter')
                                    : (isUrdu ? 'نیا خط' : 'New letter')}
                            </Text>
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
                        </View>
                    </SafeAreaView>

                    <SafeAreaView edges={['bottom']} style={styles.fullContainer}>
                        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.composerContent}>
                            <View style={[styles.diaryPage, { backgroundColor: diaryPage, borderColor: journal.line }]}>
                                <View
                                    pointerEvents="none"
                                    style={[styles.diaryMargin, isUrdu ? { right: 14 } : { left: 14 }, { backgroundColor: pageRule }]}
                                />
                                <View pointerEvents="none" style={styles.diaryRules}>
                                    {Array.from({ length: 12 }).map((_, index) => (
                                        <View key={index} style={[styles.diaryRule, { backgroundColor: pageRule, top: writingRuleTop + index * writingLineHeight }]} />
                                    ))}
                                </View>
                                <Text style={[styles.composerDate, { color: journal.muted, fontFamily: fonts.medium }, isUrdu && styles.urduAlignment]}>
                                    {formatLetterDateTime(editingEntry?.updatedAt || new Date().toISOString(), isUrdu)}
                                </Text>
                                <TextInput
                                    accessibilityLabel={isUrdu ? 'خط کا عنوان' : 'Letter heading'}
                                    style={[styles.letterHeadingInput, { color: journal.ink, fontFamily: entryFontFamily, fontSize: Math.max(17, entryFontSize + 1) }, { textAlign: selectedWritingIsUrdu ? 'right' : 'left', writingDirection: selectedWritingIsUrdu ? 'rtl' : 'ltr' }]}
                                    placeholder={isUrdu ? 'عنوان (اختیاری)' : 'Heading (optional)'}
                                    placeholderTextColor={journal.muted}
                                    value={entryHeading}
                                    onChangeText={setEntryHeading}
                                />
                                <TextInput
                                    accessibilityLabel={isUrdu ? 'خط تحریر کریں' : 'Write your letter'}
                                    style={[
                                        styles.diaryInput,
                                        { color: journal.ink, fontFamily: entryFontFamily, fontSize: entryFontSize },
                                        { lineHeight: writingLineHeight },
                                        { textAlign: selectedWritingIsUrdu ? 'right' : 'left', writingDirection: selectedWritingIsUrdu ? 'rtl' : 'ltr' },
                                    ]}
                                    placeholder={isUrdu ? 'اے اللہ، آج میرے دل میں...' : 'Dear Allah...'}
                                    placeholderTextColor={journal.muted}
                                    multiline
                                    scrollEnabled={false}
                                    value={entryText}
                                    onChangeText={setEntryText}
                                />
                            </View>

                            <View style={[styles.letterActionBar, styles.letterActionBarHidden, { display: 'none', backgroundColor: journal.paper, borderColor: journal.line }]}>
                                {([
                                    ['text-outline', isUrdu ? 'فونٹ' : 'Font', () => { setPreferenceFocus('font'); setPreferencesVisible(true); }],
                                    ['resize-outline', isUrdu ? 'سائز' : 'Size', () => { setPreferenceFocus('size'); setPreferencesVisible(true); }],
                                    ['color-palette-outline', isUrdu ? 'رنگ' : 'Color', () => { setPreferenceFocus('color'); setPreferencesVisible(true); }],
                                    ['heart-outline', isUrdu ? 'کیفیت' : 'How I feel', () => { setPreferenceFocus('mood'); setPreferencesVisible(true); }],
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
                        </ScrollView>
                        <View style={[styles.letterActionBar, styles.letterActionBarFixed, { backgroundColor: journal.paper, borderColor: journal.line }]}>
                            {([
                                ['text-outline', isUrdu ? 'فونٹ' : 'Font', () => { setPreferenceFocus('font'); setPreferencesVisible(true); }],
                                ['resize-outline', isUrdu ? 'سائز' : 'Size', () => { setPreferenceFocus('size'); setPreferencesVisible(true); }],
                                ['color-palette-outline', isUrdu ? 'رنگ' : 'Color', () => { setPreferenceFocus('color'); setPreferencesVisible(true); }],
                                ['heart-outline', isUrdu ? 'کیفیت' : 'How I feel', () => { setPreferenceFocus('mood'); setPreferencesVisible(true); }],
                                ['bulb-outline', isUrdu ? 'تجاویز' : 'Prompts', () => { setPreferenceFocus('prompts'); setPreferencesVisible(true); }],
                            ] as const).map(([icon, label, onPress]) => (
                                <TouchableOpacity key={label} style={styles.letterActionItem} onPress={onPress} accessibilityRole="button">
                                    <Ionicons name={icon as any} size={18} color={colors.primary} />
                                    <Text style={[styles.letterActionLabel, { color: colors.primary, fontFamily: fonts.medium }]} numberOfLines={1}>{label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </SafeAreaView>
                </KeyboardAvoidingView>
            </Modal>

            {/* Read Full Letter Modal */}
            <Modal
                visible={!!readingEntry}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setReadingEntry(null)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[
                            styles.modalCard,
                            {
                                backgroundColor: journal.paper,
                                borderColor: journal.line,
                                maxHeight: '85%',
                            },
                        ]}
                    >
                        {/* Reading Header */}
                        <View style={[styles.modalHeaderRow, { borderBottomColor: journal.line }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <Ionicons name="book-outline" size={20} color={journal.accent} style={{ marginRight: 8 }} />
                                <Text
                                    style={[
                                        styles.modalTitle,
                                        { color: journal.ink, fontFamily: fonts.bold, includeFontPadding: false },
                                        isUrdu && { fontSize: 18 },
                                    ]}
                                >
                                    {isUrdu ? 'اللہ کے حضور خط' : 'Letter to Allah'}
                                </Text>
                            </View>

                            <TouchableOpacity onPress={() => setReadingEntry(null)} activeOpacity={0.7} style={styles.closeBtn}>
                                <Ionicons name="close" size={22} color={journal.muted} />
                            </TouchableOpacity>
                        </View>

                        {readingEntry && (
                            <ScrollView showsVerticalScrollIndicator={false} style={{ marginVertical: 10 }}>
                                <View style={{ marginBottom: 12 }}>
                                    <Text style={[styles.entryDateText, { color: journal.accent, fontFamily: fonts.bold }]}>
                                        {formatLetterDateTime(readingEntry.updatedAt || readingEntry.date, isUrdu)}
                                    </Text>
                                    <Text style={[styles.entryHijriText, { color: journal.muted, fontFamily: fonts.regular, marginTop: 2 }]}>
                                        {readingEntry.hijriDate || getHijriDateString(readingEntry.updatedAt || readingEntry.date, isUrdu)}
                                    </Text>
                                </View>

                                {readingEntry.mood && (
                                    <View style={{ marginBottom: 14 }}>
                                        {(() => {
                                            const mObj = MOOD_OPTIONS.find((m) => m.id === readingEntry.mood);
                                            if (!mObj) return null;
                                            return (
                                                <View style={[styles.moodBadgePill, { backgroundColor: journal.tint, borderColor: journal.line, alignSelf: 'flex-start' }]}>
                                                    <Ionicons name={mObj.icon} size={13} color={mObj.color} style={{ marginRight: 5 }} />
                                                    <Text style={[styles.moodBadgeText, { color: journal.ink, fontFamily: fonts.semiBold }]}>
                                                        {isUrdu ? mObj.labelUr : mObj.labelEn}
                                                    </Text>
                                                </View>
                                            );
                                        })()}
                                    </View>
                                )}

                                <View style={[styles.fullLetterPaper, { backgroundColor: journal.canvas, borderColor: journal.line }]}>
                                    <Text
                                        style={[
                                            styles.fullLetterBodyText,
                                            { color: journal.ink, fontFamily: fonts.regular },
                                            isUrdu && { fontSize: 17, lineHeight: 30, textAlign: 'right' },
                                        ]}
                                    >
                                        {readingEntry.text}
                                    </Text>
                                </View>
                            </ScrollView>
                        )}

                        {/* Action row in Read modal */}
                        <View style={styles.modalBtnRow}>
                            {readingEntry && (
                                <>
                                    <TouchableOpacity
                                        style={[styles.cancelBtn, { borderColor: journal.accent, flex: 1, marginRight: 6 }]}
                                        onPress={() => handleOpenEditModal(readingEntry)}
                                        activeOpacity={0.7}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                            <Ionicons name="create-outline" size={15} color={journal.accent} style={{ marginRight: 5 }} />
                                            <Text style={[styles.cancelBtnText, { color: journal.accent, fontFamily: fonts.semiBold }]}>
                                                {isUrdu ? 'ترمیم کریں' : 'Edit'}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[styles.cancelBtn, { borderColor: colors.danger, flex: 1, marginRight: 6 }]}
                                        onPress={() => handleDeleteEntry(readingEntry.id)}
                                        activeOpacity={0.7}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                            <Ionicons name="trash-outline" size={15} color={colors.danger} style={{ marginRight: 5 }} />
                                            <Text style={[styles.cancelBtnText, { color: colors.danger, fontFamily: fonts.semiBold }]}>
                                                {isUrdu ? 'حذف کریں' : 'Delete'}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                </>
                            )}

                            <TouchableOpacity
                                style={[styles.submitBtn, { backgroundColor: journal.button, flex: 1 }]}
                                onPress={() => setReadingEntry(null)}
                                activeOpacity={0.85}
                            >
                                <Text style={[styles.submitBtnText, { color: journal.onButton, fontFamily: fonts.bold }]}>
                                    {isUrdu ? 'بند کریں' : 'Close'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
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
    promptsSection: {
        marginBottom: 16,
    },
    promptsHeading: {
        fontSize: 14,
        marginBottom: 9,
    },
    promptsRow: {
        gap: 8,
        paddingRight: 10,
    },
    promptChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        minHeight: 40,
        borderRadius: 10,
        borderWidth: 1,
    },
    promptChipText: {
        fontSize: 12.5,
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginBottom: 16,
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
        fontSize: 23,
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
        fontSize: 22,
    },
    listHeaderCount: {
        fontSize: 12.5,
    },
    entryCard: {
        borderWidth: 1,
        borderRadius: 14,
        padding: 16,
        marginBottom: 12,
    },
    entryHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    dateTimeRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    entryDateText: {
        fontSize: 13,
    },
    entryHijriText: {
        fontSize: 11.5,
        marginTop: 2,
    },
    entryActionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    actionBtn: {
        width: 42,
        height: 42,
        borderRadius: 11,
        justifyContent: 'center',
        alignItems: 'center',
    },
    moodBadgeWrap: {
        marginBottom: 8,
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
    entryBodyText: {
        fontSize: 15,
        lineHeight: 25,
    },
    readFullLink: {
        marginTop: 8,
        minHeight: 40,
        gap: 6,
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
    },
    readFullLinkText: {
        fontSize: 12.5,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        justifyContent: 'center',
        paddingHorizontal: 16,
    },
    modalCard: {
        borderWidth: 1,
        borderRadius: 18,
        padding: 20,
        maxHeight: '90%',
    },
    modalHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: 12,
        borderBottomWidth: 1,
        marginBottom: 10,
    },
    modalTitle: {
        fontSize: 22,
    },
    closeBtn: {
        padding: 4,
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
    diaryPage: {
        minHeight: 290,
        paddingVertical: 18,
        paddingHorizontal: 25,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 14,
        overflow: 'hidden',
    },
    diaryMargin: { position: 'absolute', width: StyleSheet.hairlineWidth, top: 0, bottom: 0 },
    diaryRules: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    diaryRule: { position: 'absolute', left: 14, right: 14, height: StyleSheet.hairlineWidth, opacity: 0.55 },
    composerDate: { fontSize: 12, marginBottom: 10 },
    letterHeadingInput: { fontSize: 19, marginBottom: 10, paddingVertical: 3 },
    visiblePreferences: { minHeight: 34, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', paddingVertical: 6, marginBottom: 10 },
    visiblePreferencesText: { flex: 1, fontSize: 12 },
    pageColorSwatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, marginRight: 8 },
    letterActionBar: { minHeight: 62, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 6 },
    letterActionBarHidden: { display: 'none' },
    letterActionBarFixed: { position: 'absolute', left: 16, right: 16, bottom: 12, zIndex: 10 },
    letterActionItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 54 },
    letterActionLabel: { fontSize: 10 },
    entryHeadingText: { fontSize: 17, marginBottom: 6 },
    fontPicker: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12 },
    fontPickerLabel: { fontSize: 14, marginBottom: 9 },
    fontPickerChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    fontChoice: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
    fontChoiceText: { fontSize: 13 },
    diaryInput: { flexGrow: 1, minHeight: 220, padding: 0, fontSize: 16, lineHeight: 27, textAlignVertical: 'top' },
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
    modalBtnRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 10,
        marginTop: 4,
    },
    cancelBtn: {
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 10,
        borderWidth: 1,
    },
    cancelBtnText: {
        fontSize: 13.5,
    },
    submitBtn: {
        paddingVertical: 10,
        paddingHorizontal: 18,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    submitBtnText: {
        color: '#FFFFFF',
        fontSize: 13.5,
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
