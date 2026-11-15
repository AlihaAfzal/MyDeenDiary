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
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { soundHapticService } from '../services/soundHapticsService';
import { API_BASE_URL, fetchWithTimeout } from './config';

export type LetterMood = 'Peaceful' | 'Anxious' | 'Grateful' | 'Repentant' | 'Hopeful';

export interface ReflectionEntry {
    id: string;
    date: string; // YYYY-MM-DD
    text: string;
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
    const { t, fonts, isUrdu } = useLanguage();

    const [entries, setEntries] = useState<ReflectionEntry[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [userEmail, setUserEmail] = useState<string>('');

    // Modal state for Add/Edit
    const [modalVisible, setModalVisible] = useState<boolean>(false);
    const [editingEntry, setEditingEntry] = useState<ReflectionEntry | null>(null);
    const [entryText, setEntryText] = useState<string>('');
    const [entryDate, setEntryDate] = useState<string>('');
    const [selectedMood, setSelectedMood] = useState<LetterMood | undefined>(undefined);
    const [saving, setSaving] = useState<boolean>(false);

    // Modal state for Reading Full Letter
    const [readingEntry, setReadingEntry] = useState<ReflectionEntry | null>(null);

    // Search query
    const [searchQuery, setSearchQuery] = useState<string>('');

    const getStorageKey = (email: string) => `userReflections_${email || 'guest'}`;

    useEffect(() => {
        loadReflections();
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

            // 2. Fetch from cloud backend if available
            if (email) {
                try {
                    const res = await fetchWithTimeout(`${API_BASE_URL}/reflections/${email}`, {}, 5000);
                    if (res.ok) {
                        const data = await res.json();
                        if (data.status === 'success' && Array.isArray(data.reflections)) {
                            const cloudEntries: ReflectionEntry[] = data.reflections.map((r: any) => ({
                                id: r.id || `cloud_${r.date}`,
                                date: r.date,
                                text: r.text,
                                mood: r.mood,
                                hijriDate: r.hijriDate || r.hijri_date,
                                updatedAt: r.updated_at || r.date,
                            }));

                            const mergedMap = new Map<string, ReflectionEntry>();
                            localList.forEach((e) => mergedMap.set(e.date, e));
                            cloudEntries.forEach((e) => {
                                if (!mergedMap.has(e.date)) {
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
        setSelectedMood(undefined);
        setModalVisible(true);
    };

    const handleOpenEditModal = (entry: ReflectionEntry) => {
        soundHapticService.triggerFeedback();
        setEditingEntry(entry);
        setEntryDate(entry.date);
        setEntryText(entry.text);
        setSelectedMood(entry.mood);
        setReadingEntry(null);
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
                        mood: selectedMood,
                        hijriDate: calculatedHijri,
                        updatedAt: nowIso,
                    };
                    updatedList = [newEntry, ...entries];
                }
            }

            await persistEntries(updatedList);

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
                        const updated = entries.filter((e) => e.id !== entryId);
                        await persistEntries(updated);
                        if (readingEntry && readingEntry.id === entryId) {
                            setReadingEntry(null);
                        }
                        soundHapticService.triggerFeedback();
                    },
                },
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
        const moodObj = entry.mood ? MOOD_OPTIONS.find((m) => m.id === entry.mood) : null;
        const hijriDisplay = entry.hijriDate || getHijriDateString(entry.updatedAt || entry.date, isUrdu);
        const formattedStamp = formatLetterDateTime(entry.updatedAt || entry.date, isUrdu);

        return (
            <View
                key={entry.id}
                style={[
                    styles.entryCard,
                    {
                        backgroundColor: isDark ? '#1A231E' : '#FCFAF7',
                        borderColor: isDark ? '#2E3B33' : '#E8E3D8',
                    },
                ]}
            >
                {/* Header Row: Date & Time + Actions */}
                <View style={styles.entryHeaderRow}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                        <View style={styles.dateTimeRow}>
                            <Ionicons name="time-outline" size={13} color={colors.primary} style={{ marginRight: 4 }} />
                            <Text style={[styles.entryDateText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
                                {formattedStamp}
                            </Text>
                        </View>
                        {hijriDisplay ? (
                            <Text style={[styles.entryHijriText, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {hijriDisplay}
                            </Text>
                        ) : null}
                    </View>

                    <View style={styles.entryActionsRow}>
                        <TouchableOpacity
                            style={[styles.actionBtn, { backgroundColor: isDark ? '#233028' : '#F2EFEB' }]}
                            onPress={() => handleOpenEditModal(entry)}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="create-outline" size={15} color={colors.text} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.actionBtn, { backgroundColor: isDark ? '#2D1B1B' : '#FEE2E2', marginLeft: 6 }]}
                            onPress={() => handleDeleteEntry(entry.id)}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="trash-outline" size={15} color={colors.danger} />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Mood Tag Badge */}
                {moodObj ? (
                    <View style={styles.moodBadgeWrap}>
                        <View style={[styles.moodBadgePill, { backgroundColor: isDark ? '#22332A' : '#EAF5EE', borderColor: moodObj.color }]}>
                            <Ionicons name={moodObj.icon} size={12} color={moodObj.color} style={{ marginRight: 4 }} />
                            <Text style={[styles.moodBadgeText, { color: moodObj.color, fontFamily: fonts.medium }]}>
                                {isUrdu ? moodObj.labelUr : moodObj.labelEn}
                            </Text>
                        </View>
                    </View>
                ) : null}

                {/* Excerpt Body */}
                <Text
                    style={[
                        styles.entryBodyText,
                        {
                            color: colors.text,
                            fontFamily: fonts.regular,
                            includeFontPadding: false,
                        },
                        isUrdu && { fontSize: 16, lineHeight: 26, textAlign: 'right' },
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
                    <Text style={[styles.readFullLinkText, { color: colors.primary, fontFamily: fonts.semiBold }, isUrdu && { fontSize: 13 }]}>
                        {isUrdu ? 'مکمل خط پڑھیں ›' : 'Read Full Letter ›'}
                    </Text>
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <View style={[styles.fullContainer, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />

            {/* Top Navigation Bar */}
            <SafeAreaView style={[styles.safeHeader, { backgroundColor: colors.primary }]} edges={['top']}>
                <View style={styles.headerBar}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => {
                            soundHapticService.triggerFeedback();
                            navigation.goBack();
                        }}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>

                    <View style={{ flex: 1, alignItems: 'center' }}>
                        <Text
                            style={[
                                styles.headerTitle,
                                { fontFamily: fonts.bold, includeFontPadding: false },
                                isUrdu && { fontSize: 20 },
                            ]}
                        >
                            {isUrdu ? 'اللہ کے حضور خطوط' : 'Letters to Allah'}
                        </Text>
                        <Text style={[styles.headerSubtitle, { fontFamily: fonts.regular }]}>
                            {isUrdu ? 'دلی مناجات اور خالص شکرگزاری' : 'Private Spiritual Reflection'}
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={styles.addHeaderBtn}
                        onPress={() => handleOpenAddModal()}
                        activeOpacity={0.8}
                    >
                        <Ionicons name="create-outline" size={20} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
            </SafeAreaView>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                {/* Horizontal Inspiration Prompt Chips */}
                <View style={styles.promptsSection}>
                    <Text style={[styles.promptsHeading, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                        {isUrdu ? 'دلی مناجات کے اشارے' : 'Inspiration Prompts'}
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.promptsRow}>
                        {LETTER_PROMPTS.map((p) => (
                            <TouchableOpacity
                                key={p.id}
                                style={[
                                    styles.promptChip,
                                    {
                                        backgroundColor: isDark ? '#1C2621' : '#F5F2EB',
                                        borderColor: isDark ? '#2F3F36' : '#DDD8CB',
                                    },
                                ]}
                                onPress={() => handleOpenAddModal(isUrdu ? p.starterUr : p.starterEn)}
                                activeOpacity={0.75}
                            >
                                <Ionicons name="pencil-outline" size={13} color={colors.primary} style={{ marginRight: 5 }} />
                                <Text style={[styles.promptChipText, { color: colors.text, fontFamily: fonts.medium }, isUrdu && { fontSize: 13 }]}>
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
                                backgroundColor: isDark ? '#1C2621' : '#FCFAF7',
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <Ionicons name="search-outline" size={18} color={colors.secondaryText} style={{ marginRight: 8 }} />
                        <TextInput
                            style={[
                                styles.searchInput,
                                {
                                    color: colors.text,
                                    fontFamily: fonts.regular,
                                    includeFontPadding: false,
                                },
                                isUrdu && { textAlign: 'right' },
                            ]}
                            placeholder={isUrdu ? 'خطوط اور جذبات میں تلاش کریں...' : 'Search letters, reflections, or moods...'}
                            placeholderTextColor={colors.textPlaceholder}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={() => setSearchQuery('')}>
                                <Ionicons name="close-circle" size={16} color={colors.secondaryText} />
                            </TouchableOpacity>
                        )}
                    </View>
                )}

                {loading ? (
                    <View style={styles.centerContainer}>
                        <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                ) : filteredEntries.length === 0 ? (
                    <View style={styles.emptyContainer}>
                        <View style={[styles.emptyIconCircle, { backgroundColor: isDark ? '#1F2C26' : '#EAF5EE' }]}>
                            <Ionicons name="mail-outline" size={44} color={colors.primary} />
                        </View>
                        <Text
                            style={[
                                styles.emptyTitle,
                                { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false },
                                isUrdu && { fontSize: 20 },
                            ]}
                        >
                            {isUrdu ? 'ابھی کوئی خط درج نہیں ہے' : 'No Letters Written Yet'}
                        </Text>
                        <Text
                            style={[
                                styles.emptySubtitle,
                                { color: colors.secondaryText, fontFamily: fonts.regular, includeFontPadding: false },
                                isUrdu && { fontSize: 15, lineHeight: 22 },
                            ]}
                        >
                            {isUrdu
                                ? 'اللہ کے حضور اپنے دلی جذبات، دعائیں، شکرگزاری اور کیفیات کو ایک پرسکون اور نجی خط کی صورت میں قلمبند فرمائیں۔'
                                : 'Pour your heart out in private letters to Allah. Track your emotions, document your gratitude, and preserve intimate spiritual moments.'}
                        </Text>

                        <TouchableOpacity
                            style={[styles.primaryAddBtn, { backgroundColor: colors.primary }]}
                            onPress={() => handleOpenAddModal()}
                            activeOpacity={0.85}
                        >
                            <Ionicons name="pencil" size={17} color="#FFFFFF" style={{ marginRight: 8 }} />
                            <Text
                                style={[
                                    styles.primaryAddBtnText,
                                    { fontFamily: fonts.bold, includeFontPadding: false },
                                    isUrdu && { fontSize: 16 },
                                ]}
                            >
                                {isUrdu ? 'پہلا خط تحریر کریں' : 'Write Your First Letter'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <View style={styles.lettersListWrap}>
                        <View style={styles.listHeaderRow}>
                            <Text style={[styles.listHeaderTitle, { color: colors.text, fontFamily: fonts.bold }, isUrdu && { fontSize: 16 }]}>
                                {isUrdu ? 'محفوظ شدہ خطوط کی تاریخ' : 'Past Letters'}
                            </Text>
                            <Text style={[styles.listHeaderCount, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                {filteredEntries.length} {isUrdu ? 'خطوط' : filteredEntries.length === 1 ? 'letter' : 'letters'}
                            </Text>
                        </View>

                        {filteredEntries.map(renderEntryCard)}
                    </View>
                )}
            </ScrollView>

            {/* Write / Edit Letter Modal */}
            <Modal
                visible={modalVisible}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setModalVisible(false)}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.modalOverlay}
                >
                    <View
                        style={[
                            styles.modalCard,
                            {
                                backgroundColor: isDark ? '#1C2621' : '#FCFAF7',
                                borderColor: isDark ? '#2E3B33' : '#E8E3D8',
                            },
                        ]}
                    >
                        {/* Modal Header */}
                        <View style={[styles.modalHeaderRow, { borderBottomColor: isDark ? '#2E3B33' : '#E8E3D8' }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <Ionicons name="mail-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                                <Text
                                    style={[
                                        styles.modalTitle,
                                        { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false },
                                        isUrdu && { fontSize: 18 },
                                    ]}
                                >
                                    {editingEntry
                                        ? isUrdu
                                            ? 'خط میں ترمیم کریں'
                                            : 'Edit Letter to Allah'
                                        : isUrdu
                                        ? 'اللہ کے حضور خط'
                                        : 'Letter to Allah'}
                                </Text>
                            </View>

                            <TouchableOpacity onPress={() => setModalVisible(false)} activeOpacity={0.7} style={styles.closeBtn}>
                                <Ionicons name="close" size={22} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 440 }}>
                            {/* Date Hint */}
                            <Text style={[styles.modalDateHint, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                {formatLetterDateTime(new Date().toISOString(), isUrdu)}
                            </Text>

                            {/* Prompts Bar inside Modal */}
                            <Text style={[styles.modalFieldLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                {isUrdu ? 'فوری آغاز کے لیے منتخب کریں:' : 'Tap to insert starter prompt:'}
                            </Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                                {LETTER_PROMPTS.map((p) => (
                                    <TouchableOpacity
                                        key={p.id}
                                        style={[
                                            styles.modalPromptPill,
                                            {
                                                backgroundColor: isDark ? '#24332B' : '#F3EFE7',
                                                borderColor: isDark ? '#33473D' : '#DDD8CB',
                                            },
                                        ]}
                                        onPress={() => handlePromptChipPress(isUrdu ? p.starterUr : p.starterEn)}
                                    >
                                        <Text style={[styles.modalPromptPillText, { color: colors.primary, fontFamily: fonts.medium }]}>
                                            + {isUrdu ? p.chipUr : p.chipEn}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            {/* Mood Tag Selector */}
                            <Text style={[styles.modalFieldLabel, { color: colors.secondaryText, fontFamily: fonts.medium }]}>
                                {isUrdu ? 'دلی کیفیت اور کیفیتِ قلب:' : 'Current Emotional State (Mood):'}
                            </Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                                {MOOD_OPTIONS.map((m) => {
                                    const isSelected = selectedMood === m.id;
                                    return (
                                        <TouchableOpacity
                                            key={m.id}
                                            style={[
                                                styles.moodSelectorPill,
                                                {
                                                    borderColor: isSelected ? m.color : isDark ? '#2E3B33' : '#DDD8CB',
                                                    backgroundColor: isSelected
                                                        ? isDark
                                                            ? '#22382C'
                                                            : '#EAF5EE'
                                                        : isDark
                                                        ? '#1F2A24'
                                                        : '#F9F7F3',
                                                },
                                            ]}
                                            onPress={() => {
                                                soundHapticService.triggerFeedback();
                                                setSelectedMood(isSelected ? undefined : m.id);
                                            }}
                                            activeOpacity={0.75}
                                        >
                                            <Ionicons
                                                name={m.icon}
                                                size={14}
                                                color={isSelected ? m.color : colors.secondaryText}
                                                style={{ marginRight: 5 }}
                                            />
                                            <Text
                                                style={[
                                                    styles.moodSelectorText,
                                                    {
                                                        color: isSelected ? m.color : colors.text,
                                                        fontFamily: isSelected ? fonts.bold : fonts.regular,
                                                    },
                                                    isUrdu && { fontSize: 13 },
                                                ]}
                                            >
                                                {isUrdu ? m.labelUr : m.labelEn}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>

                            {/* Multiline Letter Text Area */}
                            <TextInput
                                style={[
                                    styles.modalTextInput,
                                    {
                                        backgroundColor: isDark ? '#141D18' : '#FFFFFF',
                                        borderColor: isDark ? '#2E3B33' : '#E8E3D8',
                                        color: colors.text,
                                        fontFamily: fonts.regular,
                                    },
                                    isUrdu && { textAlign: 'right', fontSize: 16, lineHeight: 28 },
                                ]}
                                placeholder={
                                    isUrdu
                                        ? 'اللہ کے حضور اپنے دلی جذبات، دعائیں، شکر گزاری اور کیفیات تحریر فرمائیں...'
                                        : 'Dear Allah, today my heart carries...'
                                }
                                placeholderTextColor={colors.textPlaceholder}
                                multiline
                                numberOfLines={8}
                                value={entryText}
                                onChangeText={setEntryText}
                            />
                        </ScrollView>

                        {/* Modal Action Buttons */}
                        <View style={styles.modalBtnRow}>
                            <TouchableOpacity
                                style={[styles.cancelBtn, { borderColor: colors.border }]}
                                onPress={() => setModalVisible(false)}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.cancelBtnText, { color: colors.secondaryText, fontFamily: fonts.semiBold }]}>
                                    {isUrdu ? 'منسوخ' : 'Cancel'}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.submitBtn, { backgroundColor: colors.primary }]}
                                onPress={handleSaveEntry}
                                disabled={saving}
                                activeOpacity={0.85}
                            >
                                {saving ? (
                                    <ActivityIndicator size="small" color="#FFFFFF" />
                                ) : (
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        <Ionicons name="save-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                                        <Text style={[styles.submitBtnText, { fontFamily: fonts.bold }]}>
                                            {isUrdu ? 'خط محفوظ کریں' : 'Save Letter'}
                                        </Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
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
                                backgroundColor: isDark ? '#1C2621' : '#FCFAF7',
                                borderColor: isDark ? '#2E3B33' : '#E8E3D8',
                                maxHeight: '85%',
                            },
                        ]}
                    >
                        {/* Reading Header */}
                        <View style={[styles.modalHeaderRow, { borderBottomColor: isDark ? '#2E3B33' : '#E8E3D8' }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <Ionicons name="book-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
                                <Text
                                    style={[
                                        styles.modalTitle,
                                        { color: colors.text, fontFamily: fonts.bold, includeFontPadding: false },
                                        isUrdu && { fontSize: 18 },
                                    ]}
                                >
                                    {isUrdu ? 'اللہ کے حضور خط' : 'Letter to Allah'}
                                </Text>
                            </View>

                            <TouchableOpacity onPress={() => setReadingEntry(null)} activeOpacity={0.7} style={styles.closeBtn}>
                                <Ionicons name="close" size={22} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>

                        {readingEntry && (
                            <ScrollView showsVerticalScrollIndicator={false} style={{ marginVertical: 10 }}>
                                <View style={{ marginBottom: 12 }}>
                                    <Text style={[styles.entryDateText, { color: colors.primary, fontFamily: fonts.bold }]}>
                                        {formatLetterDateTime(readingEntry.updatedAt || readingEntry.date, isUrdu)}
                                    </Text>
                                    <Text style={[styles.entryHijriText, { color: colors.secondaryText, fontFamily: fonts.regular, marginTop: 2 }]}>
                                        {readingEntry.hijriDate || getHijriDateString(readingEntry.updatedAt || readingEntry.date, isUrdu)}
                                    </Text>
                                </View>

                                {readingEntry.mood && (
                                    <View style={{ marginBottom: 14 }}>
                                        {(() => {
                                            const mObj = MOOD_OPTIONS.find((m) => m.id === readingEntry.mood);
                                            if (!mObj) return null;
                                            return (
                                                <View style={[styles.moodBadgePill, { backgroundColor: isDark ? '#22332A' : '#EAF5EE', borderColor: mObj.color, alignSelf: 'flex-start' }]}>
                                                    <Ionicons name={mObj.icon} size={13} color={mObj.color} style={{ marginRight: 5 }} />
                                                    <Text style={[styles.moodBadgeText, { color: mObj.color, fontFamily: fonts.semiBold }]}>
                                                        {isUrdu ? mObj.labelUr : mObj.labelEn}
                                                    </Text>
                                                </View>
                                            );
                                        })()}
                                    </View>
                                )}

                                <View style={[styles.fullLetterPaper, { backgroundColor: isDark ? '#141D18' : '#FFFFFF', borderColor: isDark ? '#2E3B33' : '#E8E3D8' }]}>
                                    <Text
                                        style={[
                                            styles.fullLetterBodyText,
                                            { color: colors.text, fontFamily: fonts.regular },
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
                                        style={[styles.cancelBtn, { borderColor: colors.primary, flex: 1, marginRight: 6 }]}
                                        onPress={() => handleOpenEditModal(readingEntry)}
                                        activeOpacity={0.7}
                                    >
                                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                            <Ionicons name="create-outline" size={15} color={colors.primary} style={{ marginRight: 5 }} />
                                            <Text style={[styles.cancelBtnText, { color: colors.primary, fontFamily: fonts.semiBold }]}>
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
                                style={[styles.submitBtn, { backgroundColor: colors.primary, flex: 1 }]}
                                onPress={() => setReadingEntry(null)}
                                activeOpacity={0.85}
                            >
                                <Text style={[styles.submitBtnText, { fontFamily: fonts.bold }]}>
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
    safeHeader: {
        elevation: 4,
        shadowColor: '#000',
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    headerBar: {
        height: 60,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
    },
    backButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        color: '#FFFFFF',
    },
    headerSubtitle: {
        fontSize: 11.5,
        color: 'rgba(255, 255, 255, 0.8)',
        marginTop: 1,
    },
    addHeaderBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 40,
    },
    promptsSection: {
        marginBottom: 16,
    },
    promptsHeading: {
        fontSize: 12,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 8,
        marginLeft: 2,
    },
    promptsRow: {
        gap: 8,
        paddingRight: 10,
    },
    promptChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 20,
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
        paddingVertical: 48,
        paddingHorizontal: 24,
    },
    emptyIconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 18,
    },
    emptyTitle: {
        fontSize: 19,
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
        borderRadius: 12,
        elevation: 2,
    },
    primaryAddBtnText: {
        color: '#FFFFFF',
        fontSize: 15,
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
        fontSize: 15,
    },
    listHeaderCount: {
        fontSize: 12.5,
    },
    entryCard: {
        borderWidth: 1,
        borderRadius: 14,
        padding: 16,
        marginBottom: 12,
        elevation: 3,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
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
        width: 30,
        height: 30,
        borderRadius: 15,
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
        fontSize: 14.5,
        lineHeight: 22,
    },
    readFullLink: {
        marginTop: 10,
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
        padding: 18,
        maxHeight: '88%',
        elevation: 10,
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
        fontSize: 17,
    },
    closeBtn: {
        padding: 4,
    },
    modalDateHint: {
        fontSize: 12,
        marginBottom: 10,
    },
    modalFieldLabel: {
        fontSize: 12,
        marginBottom: 6,
    },
    modalPromptPill: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 14,
        borderWidth: 1,
        marginRight: 6,
    },
    modalPromptPillText: {
        fontSize: 11.5,
    },
    moodSelectorPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 16,
        borderWidth: 1,
        marginRight: 6,
    },
    moodSelectorText: {
        fontSize: 12,
    },
    modalTextInput: {
        borderWidth: 1,
        borderRadius: 12,
        padding: 14,
        fontSize: 14.5,
        minHeight: 150,
        textAlignVertical: 'top',
        marginBottom: 16,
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
        lineHeight: 24,
    },
});
