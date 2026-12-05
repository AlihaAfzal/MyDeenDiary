import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    Modal,
    Switch,
    Pressable,
    ScrollView,
    Animated,
    Dimensions,
    ActivityIndicator,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import {
    useArabic,
    URDU_CURATED_FONTS,
    ArabicFontOption,
    UrduFontOption,
} from '../context/ArabicContext';
import { soundHapticService } from '../services/soundHapticsService';
import {
    getSurahDetail,
    getSurahList,
    getJuzList,
    JuzItem,
    getQuranSettings,
    saveQuranSettings,
    saveLastReadPosition,
    getLastReadPosition,
    getAllBookmarks,
    toggleBookmark,
    isVerseInBookmarks,
    SurahDetail,
    AyahItem,
    QuranReaderSettings,
    QuranViewMode,
    QuranTextStyle,
    DEFAULT_QURAN_SETTINGS,
    QuranBookmarkItem,
    normalizeQuranArabicText,
} from '../services/quranDataService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AyahMarker, { toEasternArabic } from '../components/AyahMarker';
import WalkthroughModal from '../components/WalkthroughModal';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const COLOR_PRESETS = [
    { label: 'Default', value: 'default', hex: '#16a34a' },
    { label: 'Classic Black', value: '#1F2937', hex: '#1F2937' },
    { label: 'Forest Green', value: '#0D5C3A', hex: '#0D5C3A' },
    { label: 'Warm Sepia', value: '#B45309', hex: '#B45309' },
    { label: 'Night White', value: '#FFFFFF', hex: '#E2E8F0' },
];

export default function SurahReaderScreen() {
    const navigation = useNavigation<any>();
    const route = useRoute<any>();
    const { colors, isDark } = useTheme();
    const { isUrdu, fonts } = useLanguage();
    const {
        arabicFont,
        setArabicFont,
        urduFont,
        setUrduFont,
        arabicFontSize,
        setArabicFontSize,
        arabicColor,
        setArabicColor,
        urduColor,
        setUrduColor,
    } = useArabic();

    const currentSurahNumber: number = route.params?.surahNumber || 1;
    const initialVerse: number | undefined = route.params?.initialVerse;
    const readSource: 'surah' | 'juz' = route.params?.source || 'surah';

    const [surah, setSurah] = useState<SurahDetail | null>(() => getSurahDetail(currentSurahNumber));
    const [settings, setSettings] = useState<QuranReaderSettings>(DEFAULT_QURAN_SETTINGS);
    const [settingsVisible, setSettingsVisible] = useState(false);
    const [bookmarkedVerse, setBookmarkedVerse] = useState<number>(1);
    const [savedBookmarks, setSavedBookmarks] = useState<QuranBookmarkItem[]>([]);
    const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);

    const flatListRef = useRef<FlatList<AyahItem>>(null);
    const mushafScrollRef = useRef<any>(null);
    const currentReadingVerseRef = useRef<number>(initialVerse || 1);
    const surahRef = useRef(surah);
    surahRef.current = surah;
    const saveLastReadTimerRef = useRef<any>(null);
    const readerSettingsRef = useRef<any>(null);
    const readerBookmarkRef = useRef<any>(null);
    const [showSpotlight, setShowSpotlight] = useState(false);

    useEffect(() => {
        const checkSpotlight = async () => {
            try {
                const seen = await AsyncStorage.getItem('hasSeenSpotlight_surah_reader');
                if (!seen) {
                    setTimeout(() => setShowSpotlight(true), 500);
                }
            } catch {
                // Ignore storage errors
            }
        };
        checkSpotlight();
    }, []);

    const isMushafMode = settings.viewMode === 'arabic_only' || (settings.viewMode as any) === 'mushaf';

    // Synchronize Surah detail when currentSurahNumber changes
    useEffect(() => {
        const detail = getSurahDetail(currentSurahNumber);
        if (detail) {
            setSurah(detail);
            const startV = initialVerse || 1;
            currentReadingVerseRef.current = startV;
        }
    }, [currentSurahNumber, initialVerse]);

    // Load Settings, Bookmarks, and record initial reading position once on mount
    useEffect(() => {
        let isMounted = true;

        const loadAllData = async () => {
            try {
                const [settingsData, lastReadPos, bookmarksData] = await Promise.all([
                    getQuranSettings(),
                    getLastReadPosition(),
                    getAllBookmarks(),
                ]);

                if (!isMounted) return;

                if (settingsData) {
                    if (arabicFontSize && settingsData.fontSize === DEFAULT_QURAN_SETTINGS.fontSize && arabicFontSize !== DEFAULT_QURAN_SETTINGS.fontSize) {
                        setSettings({ ...settingsData, fontSize: arabicFontSize });
                    } else {
                        setSettings(settingsData);
                    }
                }

                if (lastReadPos && lastReadPos.surahNumber === currentSurahNumber) {
                    setBookmarkedVerse(lastReadPos.verseNumber);
                    currentReadingVerseRef.current = lastReadPos.verseNumber;
                } else if (initialVerse) {
                    setBookmarkedVerse(initialVerse);
                    currentReadingVerseRef.current = initialVerse;
                }

                if (bookmarksData) {
                    setSavedBookmarks(bookmarksData);
                }

                const targetSurah = surahRef.current || getSurahDetail(currentSurahNumber);
                if (targetSurah) {
                    const trackingVerse = initialVerse || (lastReadPos && lastReadPos.surahNumber === currentSurahNumber ? lastReadPos.verseNumber : 1);
                    saveLastReadPosition(targetSurah.id, trackingVerse, targetSurah.name, readSource);
                }
            } catch {
                // Ignore storage read error
            }
        };

        loadAllData();

        return () => {
            isMounted = false;
        };
    }, [currentSurahNumber, initialVerse, arabicFontSize, readSource]);

    // Save position on back/unmount as safety net
    useEffect(() => {
        return () => {
            if (saveLastReadTimerRef.current) {
                clearTimeout(saveLastReadTimerRef.current);
            }
            if (surahRef.current && currentReadingVerseRef.current) {
                saveLastReadPosition(surahRef.current.id, currentReadingVerseRef.current, surahRef.current.name, readSource);
            }
        };
    }, [readSource]);

    // Scroll to initial verse if requested (instant, non-animated jump)
    useEffect(() => {
        if (initialVerse && surah && initialVerse > 1 && initialVerse <= surah.ayahs.length) {
            const timer = setTimeout(() => {
                flatListRef.current?.scrollToIndex({
                    index: initialVerse - 1,
                    animated: false,
                    viewPosition: 0,
                });
            }, 80);
            return () => clearTimeout(timer);
        }
    }, [initialVerse, surah?.id]);

    // Auto-bookmark first visible verse on scroll with debounce
    const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
        if (viewableItems && viewableItems.length > 0 && surahRef.current) {
            const firstItem = viewableItems[0].item as AyahItem;
            if (firstItem) {
                currentReadingVerseRef.current = firstItem.n;
                if (saveLastReadTimerRef.current) {
                    clearTimeout(saveLastReadTimerRef.current);
                }
                saveLastReadTimerRef.current = setTimeout(() => {
                    if (surahRef.current) {
                        saveLastReadPosition(surahRef.current.id, firstItem.n, surahRef.current.name, readSource);
                    }
                }, 400);
            }
        }
    }).current;

    const viewabilityConfig = useRef({
        itemVisiblePercentThreshold: 40,
    }).current;

    const handleUpdateSettings = (partial: Partial<QuranReaderSettings>) => {
        const updated = { ...settings, ...partial };
        setSettings(updated);
        saveQuranSettings(updated);
    };

    const isVerseBookmarked = (verseNum: number) => {
        const id = `${currentSurahNumber}:${verseNum}`;
        return savedBookmarks.some((b) => b.id === id);
    };

    const handleToggleBookmark = async (item: AyahItem) => {
        if (!surah) return;
        const { isBookmarked, bookmarks } = await toggleBookmark({
            surahNumber: surah.id,
            verseNumber: item.n,
            surahName: surah.name,
            surahArabic: surah.arabic,
            arabicSnippet: item.ar,
            translationSnippet: item.ur || item.en || '',
        });
        setSavedBookmarks(bookmarks);
        currentReadingVerseRef.current = item.n;
        setBookmarkedVerse(item.n);
        saveLastReadPosition(surah.id, item.n, surah.name, readSource);

        if (isBookmarked) {
            setBookmarkToast(`Bookmarked Verse ${item.n}`);
        } else {
            setBookmarkToast(`Removed Bookmark: Verse ${item.n}`);
        }
        setTimeout(() => setBookmarkToast(null), 2000);
    };

    const handleSetBookmark = (verseNum: number) => {
        if (!surah) return;
        const item = surah.ayahs.find((a) => a.n === verseNum);
        if (item) {
            handleToggleBookmark(item);
        }
    };

    const navigateToSurah = (newSurahNum: number) => {
        if (newSurahNum >= 1 && newSurahNum <= 114) {
            navigation.replace('SurahReader', { surahNumber: newSurahNum });
        }
    };

    // Arabic Font family selection synchronized directly with global typography preferences
    const arabicFontFamily = useMemo(() => {
        return arabicFont || 'PDMS_Saleem_Quran';
    }, [arabicFont]);

    // Bismillah is shown for all surahs except Surah 9 (At-Tawbah) and Surah 1 (which has it as Ayah 1)
    const showBismillahBanner = surah ? surah.id !== 9 && surah.id !== 1 : false;

    // Active Juz lookup for header titles when reading by Parah or Surah
    const activeJuz = useMemo(() => {
        const juzList = getJuzList();
        if (route.params?.juzNumber) {
            return juzList.find((j) => j.n === route.params.juzNumber) || null;
        }
        if (readSource === 'juz') {
            const v = initialVerse || 1;
            const match = juzList.find(
                (j) => j.startSurah === currentSurahNumber && j.startAyah === v
            );
            if (match) return match;
            for (let i = juzList.length - 1; i >= 0; i--) {
                const j = juzList[i];
                if (currentSurahNumber > j.startSurah || (currentSurahNumber === j.startSurah && v >= j.startAyah)) {
                    return j;
                }
            }
        }
        return null;
    }, [readSource, currentSurahNumber, initialVerse, route.params?.juzNumber]);

    const headerTitleText = useMemo(() => {
        if (!surah) return '';
        if (readSource === 'juz' && activeJuz) {
            return isUrdu ? `پارہ ${activeJuz.n}: ${activeJuz.arabic}` : `Juz ${activeJuz.n}: ${activeJuz.name}`;
        }
        return `${surah.id}. ${isUrdu ? surah.arabic : surah.name}`;
    }, [surah, readSource, activeJuz, isUrdu]);

    const headerSubtitleText = useMemo(() => {
        if (!surah) return '';
        const revelation = surah.place === 'madinah'
            ? (isUrdu ? 'مدنی' : 'Medinan')
            : (isUrdu ? 'مکی' : 'Meccan');
        const versesLabel = isUrdu ? `${surah.verses} آیات` : `${surah.verses} Verses`;
        if (readSource === 'juz' && activeJuz) {
            return isUrdu
                ? `${activeJuz.verses || ''} آیات • ${activeJuz.span}`
                : `${activeJuz.verses || ''} Verses • ${activeJuz.span}`;
        }
        return `${revelation} • ${versesLabel}`;
    }, [surah, readSource, activeJuz, isUrdu]);

    // Full Parah (Juz) sections from startSurah:startAyah to end of Juz
    const juzSections = useMemo(() => {
        if (readSource !== 'juz' || !activeJuz) return null;
        const juzList = getJuzList();
        const nextJuz = juzList.find((j) => j.n === activeJuz.n + 1) || null;
        const endSurah = nextJuz ? nextJuz.startSurah : 114;
        const endAyahBefore = nextJuz ? nextJuz.startAyah : 999;

        const sections: {
            surahId: number;
            surahName: string;
            surahArabic: string;
            showBismillah: boolean;
            ayahs: AyahItem[];
        }[] = [];

        for (let sId = activeJuz.startSurah; sId <= endSurah; sId++) {
            const detail = getSurahDetail(sId);
            if (!detail) continue;
            const startA = sId === activeJuz.startSurah ? activeJuz.startAyah : 1;
            const filtered = detail.ayahs.filter((a) => {
                if (a.n < startA) return false;
                if (nextJuz && sId === endSurah && a.n >= endAyahBefore) return false;
                return true;
            });
            if (filtered.length > 0) {
                sections.push({
                    surahId: detail.id,
                    surahName: detail.name,
                    surahArabic: detail.arabic,
                    showBismillah: detail.id !== 9 && detail.id !== 1 && startA === 1,
                    ayahs: filtered,
                });
            }
        }
        return sections;
    }, [readSource, activeJuz]);

    const cardListData = useMemo(() => {
        if (juzSections) {
            const flat: (AyahItem & { _surahHeader?: { id: number; name: string; arabic: string; showBismillah: boolean } })[] = [];
            juzSections.forEach((sec) => {
                sec.ayahs.forEach((a, idx) => {
                    flat.push({
                        ...a,
                        ...(idx === 0
                            ? {
                                  _surahHeader: {
                                      id: sec.surahId,
                                      name: sec.surahName,
                                      arabic: sec.surahArabic,
                                      showBismillah: sec.showBismillah,
                                  },
                              }
                            : {}),
                    });
                });
            });
            return flat;
        }
        return surah ? surah.ayahs : [];
    }, [juzSections, surah]);

    // Render Ayah in Card Mode
    const renderCardAyah = (item: AyahItem) => {
        const isBookmarked = isVerseBookmarked(item.n) || bookmarkedVerse === item.n;

        return (
            <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => handleToggleBookmark(item)}
                style={[
                    styles.ayahCard,
                    {
                        backgroundColor: colors.surface,
                        borderColor: isBookmarked ? colors.primary : colors.border,
                        borderWidth: isBookmarked ? 1.5 : 1,
                    },
                ]}
            >
                {/* Verse Header Row */}
                <View style={styles.ayahHeaderRow}>
                    <View
                        style={[
                            styles.verseNumberBadge,
                            {
                                backgroundColor: isBookmarked
                                    ? isDark ? '#064e3b' : '#ecfdf5'
                                    : isDark ? '#1e293b' : '#f1f5f9',
                                borderColor: isBookmarked ? colors.primary : colors.border,
                            },
                        ]}
                    >
                        <Text style={[styles.verseNumberText, { color: colors.primary }]}>
                            Verse {item.n}
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={styles.bookmarkButton}
                        onPress={() => handleToggleBookmark(item)}
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    >
                        <Ionicons
                            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                            size={18}
                            color={isBookmarked ? colors.primary : colors.secondaryText}
                        />
                    </TouchableOpacity>
                </View>

                {/* Arabic Text */}
                {settings.showArabic && (
                    <View style={styles.arabicTextRow}>
                        <Text
                            style={[
                                styles.arabicText,
                                {
                                    fontFamily: arabicFontFamily,
                                    fontSize: settings.fontSize,
                                    lineHeight: Math.round(settings.fontSize * 2.1),
                                    color: arabicColor && arabicColor !== 'default' ? arabicColor : colors.text,
                                },
                            ]}
                        >
                            {normalizeQuranArabicText(item.ar)}
                            <AyahMarker
                                verseNumber={item.n}
                                arabicFontSize={settings.fontSize}
                                size={Math.round(settings.fontSize * 0.95)}
                                fontFamily={arabicFontFamily}
                                color={colors.primary}
                            />
                        </Text>
                    </View>
                )}

                {/* Urdu Translation */}
                {settings.showUrdu && item.ur ? (
                    <View
                        style={[
                            styles.translationRow,
                            settings.showArabic && styles.translationBorderTop,
                            { borderTopColor: colors.border },
                        ]}
                    >
                        <Text
                            style={[
                                styles.urduText,
                                {
                                    fontFamily: urduFont,
                                    fontSize: Math.max(16, settings.fontSize * 0.72),
                                    lineHeight: Math.max(28, settings.fontSize * 1.3),
                                    color: urduColor && urduColor !== 'default' ? urduColor : (isDark ? '#e2e8f0' : '#1e293b'),
                                },
                            ]}
                        >
                            {item.ur}
                        </Text>
                    </View>
                ) : null}

                {/* English Translation */}
                {settings.showEnglish && item.en ? (
                    <View style={styles.englishRow}>
                        <Text
                            style={[
                                styles.englishText,
                                {
                                    color: colors.secondaryText,
                                    fontSize: Math.max(13, settings.fontSize * 0.58),
                                    lineHeight: Math.max(20, settings.fontSize * 0.9),
                                },
                            ]}
                        >
                            {item.en}
                        </Text>
                    </View>
                ) : null}
            </TouchableOpacity>
        );
    };

    // Render Ayah in Urdu Only Mode
    const renderUrduOnlyAyah = (item: AyahItem) => {
        const isBookmarked = isVerseBookmarked(item.n) || bookmarkedVerse === item.n;
        return (
            <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => handleToggleBookmark(item)}
                style={[
                    styles.ayahCard,
                    {
                        backgroundColor: colors.surface,
                        borderColor: isBookmarked ? colors.primary : colors.border,
                        borderWidth: isBookmarked ? 1.5 : 1,
                    },
                ]}
            >
                <View style={styles.ayahHeaderRow}>
                    <View
                        style={[
                            styles.verseNumberBadge,
                            {
                                backgroundColor: isBookmarked
                                    ? isDark ? '#064e3b' : '#ecfdf5'
                                    : isDark ? '#1e293b' : '#f1f5f9',
                                borderColor: isBookmarked ? colors.primary : colors.border,
                            },
                        ]}
                    >
                        <Text style={[styles.verseNumberText, { color: colors.primary }]}>
                            Verse {item.n}
                        </Text>
                    </View>
                    <TouchableOpacity
                        onPress={() => handleToggleBookmark(item)}
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    >
                        <Ionicons
                            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                            size={18}
                            color={isBookmarked ? colors.primary : colors.secondaryText}
                        />
                    </TouchableOpacity>
                </View>

                <View style={styles.translationRow}>
                    <Text
                        style={[
                            styles.urduText,
                            {
                                fontFamily: urduFont,
                                fontSize: Math.max(17, settings.fontSize * 0.75),
                                lineHeight: Math.max(30, settings.fontSize * 1.35),
                                color: urduColor && urduColor !== 'default' ? urduColor : colors.text,
                            },
                        ]}
                    >
                        {item.ur}
                    </Text>
                </View>

                {settings.showEnglish && item.en ? (
                    <View style={styles.englishRow}>
                        <Text style={[styles.englishText, { color: colors.secondaryText }]}>
                            {item.en}
                        </Text>
                    </View>
                ) : null}
            </TouchableOpacity>
        );
    };

    // Render Ayah in Mushaf / Arabic Only Mode
    const renderMushafAyah = (item: AyahItem) => {
        return (
            <View style={styles.mushafAyahContainer}>
                <Text
                    style={[
                        styles.mushafArabicText,
                        {
                            fontFamily: arabicFontFamily,
                            fontSize: settings.fontSize,
                            lineHeight: settings.fontSize * 2.2,
                            color: arabicColor && arabicColor !== 'default' ? arabicColor : colors.text,
                        },
                    ]}
                >
                    {normalizeQuranArabicText(item.ar)}
                    <AyahMarker
                        verseNumber={item.n}
                        arabicFontSize={settings.fontSize}
                        size={Math.round(settings.fontSize * 0.95)}
                        fontFamily={arabicFontFamily}
                        color={colors.primary}
                    />
                </Text>
            </View>
        );
    };

    const renderItem = ({ item }: { item: AyahItem & { _surahHeader?: { id: number; name: string; arabic: string; showBismillah: boolean } } }) => {
        const content = settings.viewMode === 'urdu_only' ? renderUrduOnlyAyah(item) : renderCardAyah(item);
        if (!item._surahHeader) return content;
        const hdr = item._surahHeader;
        return (
            <View>
                <View style={{ paddingVertical: 10, alignItems: 'center' }}>
                    <Text style={{ fontSize: 16, color: colors.primary, fontFamily: fonts.bold }}>
                        {`${hdr.id}. ${isUrdu ? hdr.arabic : hdr.name}`}
                    </Text>
                </View>
                {hdr.showBismillah && (
                    <View style={styles.bismillahInlineContainer}>
                        <Text
                            style={[
                                styles.bismillahText,
                                {
                                    fontFamily: arabicFontFamily,
                                    fontSize: settings.fontSize,
                                    lineHeight: Math.round(settings.fontSize * 2.0),
                                    color: arabicColor && arabicColor !== 'default' ? arabicColor : colors.primary,
                                },
                            ]}
                        >
                            {normalizeQuranArabicText('بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ')}
                        </Text>
                    </View>
                )}
                {content}
            </View>
        );
    };

    // Footer with sleek minimalist text-links for Previous / Next Surah or Parah (Juz)
    const renderFooter = () => {
        if (readSource === 'juz' && activeJuz) {
            const juzList = getJuzList();
            const prevJuz = activeJuz.n > 1 ? juzList.find((j) => j.n === activeJuz.n - 1) : null;
            const nextJuz = activeJuz.n < 30 ? juzList.find((j) => j.n === activeJuz.n + 1) : null;
            return (
                <View style={styles.footerContainer}>
                    <View style={styles.surahNavRow}>
                        {prevJuz ? (
                            <TouchableOpacity
                                style={styles.surahNavLink}
                                activeOpacity={0.65}
                                onPress={() =>
                                    navigation.replace('SurahReader', {
                                        surahNumber: prevJuz.startSurah,
                                        initialVerse: prevJuz.startAyah,
                                        source: 'juz',
                                        juzNumber: prevJuz.n,
                                    })
                                }
                                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                            >
                                <Text style={[styles.surahNavLinkText, { color: colors.primary }]} numberOfLines={1}>
                                    {`‹ Previous: Juz ${prevJuz.n}`}
                                </Text>
                            </TouchableOpacity>
                        ) : (
                            <View style={{ flex: 1 }} />
                        )}

                        {nextJuz ? (
                            <TouchableOpacity
                                style={[styles.surahNavLink, { alignItems: 'flex-end' }]}
                                activeOpacity={0.65}
                                onPress={() =>
                                    navigation.replace('SurahReader', {
                                        surahNumber: nextJuz.startSurah,
                                        initialVerse: nextJuz.startAyah,
                                        source: 'juz',
                                        juzNumber: nextJuz.n,
                                    })
                                }
                                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                            >
                                <Text style={[styles.surahNavLinkText, { color: colors.primary, textAlign: 'right' }]} numberOfLines={1}>
                                    {`Next: Juz ${nextJuz.n} ›`}
                                </Text>
                            </TouchableOpacity>
                        ) : (
                            <View style={{ flex: 1 }} />
                        )}
                    </View>
                </View>
            );
        }

        if (!surah) return null;
        const allSurahs = getSurahList();
        const prevSurah = surah.id > 1 ? allSurahs[surah.id - 2] : null;
        const nextSurah = surah.id < 114 ? allSurahs[surah.id] : null;

        return (
            <View style={styles.footerContainer}>
                <View style={styles.surahNavRow}>
                    {prevSurah ? (
                        <TouchableOpacity
                            style={styles.surahNavLink}
                            activeOpacity={0.65}
                            onPress={() => navigateToSurah(prevSurah.id)}
                            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                        >
                            <Text style={[styles.surahNavLinkText, { color: colors.primary }]} numberOfLines={1}>
                                {`‹ Previous: ${prevSurah.name}`}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <View style={{ flex: 1 }} />
                    )}

                    {nextSurah ? (
                        <TouchableOpacity
                            style={[styles.surahNavLink, { alignItems: 'flex-end' }]}
                            activeOpacity={0.65}
                            onPress={() => navigateToSurah(nextSurah.id)}
                            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
                        >
                            <Text style={[styles.surahNavLinkText, { color: colors.primary, textAlign: 'right' }]} numberOfLines={1}>
                                {`Next: ${nextSurah.name} ›`}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <View style={{ flex: 1 }} />
                    )}
                </View>
            </View>
        );
    };

    if (!surah) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <StatusBar style="light" />
                <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
                    <View style={[styles.headerContainer, { backgroundColor: colors.primary }]}>
                        <TouchableOpacity
                            style={styles.headerIconButton}
                            onPress={() => navigation.goBack()}
                            activeOpacity={0.7}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                        <View style={styles.headerTitleContainer}>
                            <Text style={[styles.headerTitle, { fontFamily: fonts.bold }]}>
                                {isUrdu ? 'قرآن مجید' : 'The Quran'}
                            </Text>
                        </View>
                        <View style={{ width: 44 }} />
                    </View>
                </SafeAreaView>
                <View style={styles.centerLoading}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />

            {/* Top Navigation Bar in Consistent Forest-Green */}
            <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
                <View style={[styles.headerContainer, { backgroundColor: colors.primary }]}>
                    <TouchableOpacity
                        style={styles.headerIconButton}
                        onPress={() => navigation.goBack()}
                        activeOpacity={0.7}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel="Go back"
                    >
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>

                    <View style={styles.headerTitleContainer}>
                        <Text
                            style={[
                                styles.headerTitle,
                                { fontFamily: fonts.bold },
                                isUrdu && { fontSize: 18 },
                            ]}
                            numberOfLines={1}
                        >
                            {headerTitleText}
                        </Text>
                        <Text
                            style={[
                                styles.headerSubtitle,
                                { fontFamily: fonts.medium },
                            ]}
                            numberOfLines={1}
                        >
                            {headerSubtitleText}
                        </Text>
                    </View>

                    {/* Right-Side Settings & Bookmark Icons */}
                    <View style={styles.headerRightActions}>
                        <TouchableOpacity
                            ref={readerBookmarkRef}
                            style={styles.headerIconButton}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                handleSetBookmark(currentReadingVerseRef.current);
                            }}
                            activeOpacity={0.7}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            accessibilityLabel="Bookmark current verse"
                        >
                            <Ionicons
                                name={isVerseBookmarked(currentReadingVerseRef.current) ? 'bookmark' : 'bookmark-outline'}
                                size={22}
                                color="#FFFFFF"
                            />
                        </TouchableOpacity>

                        <TouchableOpacity
                            ref={readerSettingsRef}
                            style={styles.headerIconButton}
                            onPress={() => {
                                soundHapticService.triggerFeedback();
                                setSettingsVisible(true);
                            }}
                            activeOpacity={0.7}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            accessibilityLabel="Reader Settings"
                        >
                            <Ionicons name="options-outline" size={22} color="#FFFFFF" />
                        </TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>

            {/* Bookmark Toast Alert */}
            {bookmarkToast && (
                <View style={[styles.toastContainer, { backgroundColor: colors.primary }]}>
                    <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.toastText}>{bookmarkToast}</Text>
                </View>
            )}

            {/* Verses Reading Content: True Continuous Mushaf Flow or Card/Urdu FlatList */}
            {isMushafMode ? (
                <ScrollView
                    ref={mushafScrollRef}
                    contentContainerStyle={styles.mushafScrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Subtle Surah Header Banner */}
                    {!juzSections && (
                        <View
                            style={{
                                alignItems: 'center',
                                paddingVertical: 10,
                                marginBottom: 4,
                                borderBottomWidth: 1,
                                borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,41,30,0.08)',
                            }}
                        >
                            <Text style={{ fontSize: 18, color: colors.primary, fontFamily: fonts.bold }}>
                                {`${surah.id}. ${isUrdu ? surah.arabic : surah.name}`}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.secondaryText, fontFamily: fonts.medium, marginTop: 2 }}>
                                {headerSubtitleText}
                            </Text>
                        </View>
                    )}

                    {/* Centered Inline Bismillah */}
                    {showBismillahBanner && (
                        <View style={styles.bismillahInlineContainer}>
                            <Text
                                style={[
                                    styles.bismillahText,
                                    {
                                        fontFamily: arabicFontFamily,
                                        fontSize: settings.fontSize,
                                        lineHeight: Math.round(settings.fontSize * 2.0),
                                        color: arabicColor && arabicColor !== 'default' ? arabicColor : colors.primary,
                                    },
                                ]}
                            >
                                {normalizeQuranArabicText('بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ')}
                            </Text>
                        </View>
                    )}

                    {/* Continuous Inline Mushaf Paragraph Flow (Full Juz or Single Surah) */}
                    {(juzSections || [
                        {
                            surahId: surah.id,
                            surahName: surah.name,
                            surahArabic: surah.arabic,
                            showBismillah: showBismillahBanner,
                            ayahs: surah.ayahs,
                        },
                    ]).map((sec, secIdx) => (
                        <View key={`mushaf-sec-${sec.surahId}-${secIdx}`} style={styles.mushafSeamlessContainer}>
                            {juzSections && (
                                <View
                                    style={{
                                        paddingVertical: 10,
                                        marginTop: secIdx > 0 ? 14 : 0,
                                        marginBottom: 4,
                                        alignItems: 'center',
                                        borderTopWidth: secIdx > 0 ? 1 : 0,
                                        borderBottomWidth: 1,
                                        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,41,30,0.08)',
                                    }}
                                >
                                    <Text style={{ fontSize: 16, color: colors.primary, fontFamily: fonts.bold }}>
                                        {`${sec.surahId}. ${isUrdu ? sec.surahArabic : sec.surahName}`}
                                    </Text>
                                </View>
                            )}
                            {sec.showBismillah && !(secIdx === 0 && !juzSections) && (
                                <View style={styles.bismillahInlineContainer}>
                                    <Text
                                        style={[
                                            styles.bismillahText,
                                            {
                                                fontFamily: arabicFontFamily,
                                                fontSize: settings.fontSize,
                                                lineHeight: Math.round(settings.fontSize * 2.0),
                                                color: arabicColor && arabicColor !== 'default' ? arabicColor : colors.primary,
                                            },
                                        ]}
                                    >
                                        {normalizeQuranArabicText('بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ')}
                                    </Text>
                                </View>
                            )}
                            <Text
                                style={[
                                    styles.continuousMushafText,
                                    {
                                        fontFamily: arabicFontFamily,
                                        fontSize: settings.fontSize,
                                        lineHeight: Math.round(settings.fontSize * 2.25),
                                        color: arabicColor && arabicColor !== 'default' ? arabicColor : colors.text,
                                        textAlign: 'center',
                                        writingDirection: 'rtl',
                                    },
                                ]}
                            >
                                {sec.ayahs.map((item) => {
                                    const isBookmarked = isVerseBookmarked(item.n);
                                    return (
                                        <React.Fragment key={`mushaf-${sec.surahId}-${item.n}`}>
                                            <Text
                                                style={[
                                                    isBookmarked && {
                                                        color: colors.primary,
                                                        fontWeight: '400',
                                                    },
                                                ]}
                                                onPress={() => handleToggleBookmark(item)}
                                            >
                                                {normalizeQuranArabicText(item.ar)}
                                            </Text>
                                            <AyahMarker
                                                verseNumber={item.n}
                                                arabicFontSize={settings.fontSize}
                                                size={Math.round(settings.fontSize * 0.95)}
                                                fontFamily={arabicFontFamily}
                                                color={colors.primary}
                                            />
                                            {' '}
                                        </React.Fragment>
                                    );
                                })}
                            </Text>
                        </View>
                    ))}

                    {renderFooter()}
                </ScrollView>
            ) : (
                <FlatList
                    ref={flatListRef}
                    data={cardListData}
                    keyExtractor={(item, idx) => `ayah-${surah.id}-${item.n}-${idx}`}
                    renderItem={renderItem}
                    ListHeaderComponent={
                        !juzSections && showBismillahBanner ? (
                            <View style={styles.bismillahInlineContainer}>
                                <Text
                                    style={[
                                        styles.bismillahText,
                                        {
                                            fontFamily: arabicFontFamily,
                                            fontSize: settings.fontSize,
                                            lineHeight: Math.round(settings.fontSize * 2.0),
                                            color: arabicColor && arabicColor !== 'default' ? arabicColor : colors.primary,
                                        },
                                    ]}
                                >
                                    {normalizeQuranArabicText('بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ')}
                                </Text>
                            </View>
                        ) : undefined
                    }
                    ListFooterComponent={renderFooter}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    onViewableItemsChanged={onViewableItemsChanged}
                    viewabilityConfig={viewabilityConfig}
                    initialNumToRender={8}
                    maxToRenderPerBatch={8}
                    windowSize={7}
                    removeClippedSubviews={false}
                    onScrollToIndexFailed={(info) => {
                        const estimatedOffset = info.averageItemLength
                            ? info.averageItemLength * info.index
                            : info.index * 120;
                        flatListRef.current?.scrollToOffset({
                            offset: estimatedOffset,
                            animated: false,
                        });
                        setTimeout(() => {
                            if (flatListRef.current && initialVerse && initialVerse <= surah.ayahs.length) {
                                flatListRef.current.scrollToIndex({
                                    index: initialVerse - 1,
                                    animated: false,
                                    viewPosition: 0,
                                });
                            }
                        }, 80);
                    }}
                />
            )}

            {/* Reading Settings Bottom Sheet Modal */}
            <Modal
                visible={settingsVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setSettingsVisible(false)}
            >
                <Pressable style={styles.modalBackdrop} onPress={() => setSettingsVisible(false)}>
                    <Pressable
                        style={[
                            styles.modalSheet,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                            },
                        ]}
                        onPress={(e) => e.stopPropagation()}
                    >
                        {/* Drag Handle */}
                        <View style={styles.modalHandleWrapper}>
                            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
                        </View>

                        {/* Modal Header */}
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: colors.text }]}>Reading Settings</Text>
                            <TouchableOpacity
                                onPress={() => setSettingsVisible(false)}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <Ionicons name="close" size={22} color={colors.secondaryText} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalScroll}>
                            {/* View Modes */}
                            <Text style={[styles.sectionLabel, { color: colors.secondaryText }]}>VIEW MODE</Text>
                            <View style={[styles.modeSegmentContainer, { backgroundColor: isDark ? '#1e293b' : '#f1f5f9' }]}>
                                <Pressable
                                    style={[
                                        styles.modeSegmentItem,
                                        settings.viewMode === 'card' && [styles.modeSegmentItemActive, { backgroundColor: colors.primary }],
                                    ]}
                                    onPress={() => handleUpdateSettings({ viewMode: 'card' })}
                                >
                                    <Text
                                        style={[
                                            styles.modeSegmentText,
                                            { color: settings.viewMode === 'card' ? '#ffffff' : colors.text },
                                        ]}
                                    >
                                        Card Mode
                                    </Text>
                                </Pressable>

                                <Pressable
                                    style={[
                                        styles.modeSegmentItem,
                                        settings.viewMode === 'urdu_only' && [styles.modeSegmentItemActive, { backgroundColor: colors.primary }],
                                    ]}
                                    onPress={() => handleUpdateSettings({ viewMode: 'urdu_only' })}
                                >
                                    <Text
                                        style={[
                                            styles.modeSegmentText,
                                            { color: settings.viewMode === 'urdu_only' ? '#ffffff' : colors.text },
                                        ]}
                                    >
                                        Urdu Only
                                    </Text>
                                </Pressable>

                                <Pressable
                                    style={[
                                        styles.modeSegmentItem,
                                        isMushafMode && [styles.modeSegmentItemActive, { backgroundColor: colors.primary }],
                                    ]}
                                    onPress={() => handleUpdateSettings({ viewMode: 'arabic_only' })}
                                >
                                    <Text
                                        style={[
                                            styles.modeSegmentText,
                                            { color: isMushafMode ? '#ffffff' : colors.text },
                                        ]}
                                    >
                                        Mushaf
                                    </Text>
                                </Pressable>
                            </View>

                            {/* Unified Arabic Script & Font Selector */}
                            <Text style={[styles.sectionLabel, { color: colors.secondaryText, marginTop: 18 }]}>
                                {isUrdu ? 'عربی رسم الخط اور فونٹ' : 'ARABIC SCRIPT & FONT'}
                            </Text>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                style={styles.fontPillScroll}
                                contentContainerStyle={styles.fontPillScrollContent}
                            >
                                {[
                                    { id: 'PDMS_Saleem_Quran', labelEn: 'Indo-Pak Script', labelUr: 'پاک و ہند رسم الخط', textStyle: 'indopak' as QuranTextStyle },
                                    { id: 'NooreHira', labelEn: 'Madani Uthmani Script', labelUr: 'مدنی عثمانی رسم الخط', textStyle: 'uthmani' as QuranTextStyle },
                                ].map((f) => {
                                    const active = f.id === 'PDMS_Saleem_Quran' ? arabicFont === 'PDMS_Saleem_Quran' : arabicFont !== 'PDMS_Saleem_Quran';
                                    return (
                                        <TouchableOpacity
                                            key={f.id}
                                            style={[
                                                styles.fontPill,
                                                { borderColor: active ? colors.primary : colors.border },
                                                active && { backgroundColor: isDark ? '#143323' : '#E8F5E9' },
                                            ]}
                                            onPress={() => {
                                                setArabicFont(f.id as ArabicFontOption);
                                                handleUpdateSettings({ textStyle: f.textStyle });
                                                soundHapticService.triggerFeedback();
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Text
                                                style={[
                                                    styles.fontPillText,
                                                    { color: active ? colors.primary : colors.text, fontFamily: fonts.semiBold },
                                                ]}
                                            >
                                                {isUrdu ? f.labelUr : f.labelEn}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>

                            {/* Urdu Translation Font Options */}
                            <Text style={[styles.sectionLabel, { color: colors.secondaryText, marginTop: 18 }]}>
                                URDU TRANSLATION FONT
                            </Text>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                style={styles.fontPillScroll}
                                contentContainerStyle={styles.fontPillScrollContent}
                            >
                                {URDU_CURATED_FONTS.map((f) => {
                                    const active = urduFont === f.id;
                                    return (
                                        <TouchableOpacity
                                            key={f.id}
                                            style={[
                                                styles.fontPill,
                                                { borderColor: active ? colors.primary : colors.border },
                                                active && { backgroundColor: isDark ? '#143323' : '#E8F5E9' },
                                            ]}
                                            onPress={() => {
                                                setUrduFont(f.id as UrduFontOption);
                                                soundHapticService.triggerFeedback();
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Text
                                                style={[
                                                    styles.fontPillText,
                                                    { color: active ? colors.primary : colors.text, fontFamily: f.fontFamily },
                                                ]}
                                            >
                                                {isUrdu ? f.nameUr : f.nameEn}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>

                            {/* Text & Theme Color Presets */}
                            <Text style={[styles.sectionLabel, { color: colors.secondaryText, marginTop: 18 }]}>
                                TEXT COLOR PRESETS
                            </Text>
                            <View style={styles.colorPresetsRow}>
                                {COLOR_PRESETS.map((preset) => {
                                    const isActive = arabicColor === preset.value || (!arabicColor && preset.value === 'default');
                                    return (
                                        <TouchableOpacity
                                            key={preset.label}
                                            style={[
                                                styles.colorPresetSwatch,
                                                { backgroundColor: preset.hex, borderColor: isActive ? colors.primary : 'transparent' },
                                                isActive && styles.colorPresetSwatchActive,
                                            ]}
                                            onPress={() => {
                                                setArabicColor(preset.value);
                                                setUrduColor(preset.value);
                                                soundHapticService.triggerFeedback();
                                            }}
                                            activeOpacity={0.8}
                                        >
                                            {isActive && (
                                                <Ionicons
                                                    name="checkmark"
                                                    size={16}
                                                    color={preset.hex === '#FFFFFF' || preset.hex === '#E2E8F0' ? '#000000' : '#FFFFFF'}
                                                />
                                            )}
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            {/* Font Size Adjuster */}
                            <Text style={[styles.sectionLabel, { color: colors.secondaryText, marginTop: 18 }]}>
                                FONT SIZE
                            </Text>
                            <View
                                style={[
                                    styles.stepperContainer,
                                    {
                                        backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                                        borderColor: colors.border,
                                    },
                                ]}
                            >
                                <TouchableOpacity
                                    style={[styles.stepperButton, { borderColor: colors.border }]}
                                    onPress={() => {
                                        const nextSize = Math.max(18, settings.fontSize - 2);
                                        handleUpdateSettings({ fontSize: nextSize });
                                        setArabicFontSize(nextSize);
                                    }}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="remove" size={20} color={colors.text} />
                                </TouchableOpacity>

                                <View style={styles.stepperValueBox}>
                                    <Text style={[styles.stepperValueText, { color: colors.text }]}>
                                        {settings.fontSize} px
                                    </Text>
                                </View>

                                <TouchableOpacity
                                    style={[styles.stepperButton, { borderColor: colors.border }]}
                                    onPress={() => {
                                        const nextSize = Math.min(38, settings.fontSize + 2);
                                        handleUpdateSettings({ fontSize: nextSize });
                                        setArabicFontSize(nextSize);
                                    }}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="add" size={20} color={colors.text} />
                                </TouchableOpacity>
                            </View>

                            {/* Visibility Toggles */}
                            <Text style={[styles.sectionLabel, { color: colors.secondaryText, marginTop: 18 }]}>
                                DISPLAY OPTIONS
                            </Text>

                            {/* Show Arabic Toggle */}
                            <View style={[styles.toggleRow, { borderBottomColor: colors.border }]}>
                                <Text style={[styles.toggleLabel, { color: colors.text }]}>Show Arabic</Text>
                                <Switch
                                    value={settings.showArabic}
                                    onValueChange={(val) => handleUpdateSettings({ showArabic: val })}
                                    trackColor={{ false: colors.border, true: colors.primary }}
                                />
                            </View>

                            {/* Show Urdu Translation Toggle */}
                            <View style={[styles.toggleRow, { borderBottomColor: colors.border }]}>
                                <Text style={[styles.toggleLabel, { color: colors.text }]}>Urdu Translation (Jalandhari)</Text>
                                <Switch
                                    value={settings.showUrdu}
                                    onValueChange={(val) => handleUpdateSettings({ showUrdu: val })}
                                    trackColor={{ false: colors.border, true: colors.primary }}
                                />
                            </View>

                            {/* Show English Translation Toggle */}
                            <View style={[styles.toggleRow, { borderBottomColor: colors.border }]}>
                                <Text style={[styles.toggleLabel, { color: colors.text }]}>English Translation (Sahih)</Text>
                                <Switch
                                    value={settings.showEnglish}
                                    onValueChange={(val) => handleUpdateSettings({ showEnglish: val })}
                                    trackColor={{ false: colors.border, true: colors.primary }}
                                />
                            </View>
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>

            <WalkthroughModal
                visible={showSpotlight}
                screenKey="surah_reader"
                targetRefs={{
                    settings: readerSettingsRef,
                    bookmark: readerBookmarkRef,
                }}
                onClose={() => setShowSpotlight(false)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    centerLoading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerContainer: {
        height: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
    },
    headerIconButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitleContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 6,
    },
    headerTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#FFFFFF',
        textAlign: 'center',
    },
    headerSubtitle: {
        fontSize: 12,
        color: 'rgba(255, 255, 255, 0.85)',
        marginTop: 2,
        textAlign: 'center',
    },
    headerRightActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    toastContainer: {
        position: 'absolute',
        top: 14,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        zIndex: 99,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
    },
    toastText: {
        color: '#ffffff',
        fontSize: 12,
        fontWeight: '600',
    },
    listContent: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 8,
    },
    mushafListContent: {
        paddingHorizontal: 16,
        paddingTop: 16,
    },
    bismillahInlineContainer: {
        alignItems: 'center',
        paddingVertical: 10,
        marginBottom: 6,
    },
    bismillahText: {
        textAlign: 'center',
        writingDirection: 'rtl',
        fontWeight: '400',
        letterSpacing: 0,
        includeFontPadding: false,
    },
    ayahCard: {
        borderRadius: 14,
        padding: 14,
        marginBottom: 12,
        shadowColor: '#0F291E',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    ayahHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    verseNumberBadge: {
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 8,
        borderWidth: 1,
    },
    verseNumberText: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    bookmarkButton: {
        padding: 4,
        minWidth: 44,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    arabicTextRow: {
        width: '100%',
        marginBottom: 10,
    },
    arabicText: {
        width: '100%',
        textAlign: 'right',
        writingDirection: 'rtl',
        fontWeight: '400',
        letterSpacing: 0,
    },
    translationBorderTop: {
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: 10,
        marginTop: 4,
    },
    translationRow: {
        marginBottom: 6,
    },
    urduText: {
        width: '100%',
        textAlign: 'right',
        writingDirection: 'rtl',
    },
    englishRow: {
        marginTop: 4,
    },
    englishText: {
        textAlign: 'left',
    },
    mushafAyahContainer: {
        flexDirection: 'row-reverse',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'flex-start',
        marginBottom: 16,
    },
    mushafArabicText: {
        textAlign: 'right',
        writingDirection: 'rtl',
        fontWeight: '400',
        letterSpacing: 0,
    },
    mushafScrollContent: {
        paddingHorizontal: 12,
        paddingTop: 12,
        paddingBottom: 8,
    },
    mushafSeamlessContainer: {
        width: '100%',
    },
    mushafLineRow: {
        width: '100%',
        paddingVertical: 10,
        paddingHorizontal: 6,
        borderBottomWidth: 1,
    },
    continuousMushafText: {
        width: '100%',
        textAlign: 'center',
        writingDirection: 'rtl',
        fontWeight: '400',
        letterSpacing: 0,
        includeFontPadding: false,
    },
    mushafAyahTextBookmarked: {
        fontWeight: '400',
    },
    mushafInlineMarker: {
        fontWeight: '400',
        includeFontPadding: false,
    },
    footerContainer: {
        marginTop: 28,
        marginBottom: 44,
        paddingTop: 16,
        borderWidth: 0,
        borderColor: 'transparent',
        backgroundColor: 'transparent',
        elevation: 0,
        shadowOpacity: 0,
    },
    surahNavRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        borderWidth: 0,
        borderColor: 'transparent',
        backgroundColor: 'transparent',
        elevation: 0,
        shadowOpacity: 0,
    },
    surahNavLink: {
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 4,
        borderWidth: 0,
        borderColor: 'transparent',
        backgroundColor: 'transparent',
        elevation: 0,
        shadowOpacity: 0,
    },
    surahNavLinkText: {
        fontSize: 14,
        fontWeight: '600',
        letterSpacing: 0.2,
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalSheet: {
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        borderWidth: 1,
        borderBottomWidth: 0,
        maxHeight: '80%',
        paddingBottom: 30,
    },
    modalHandleWrapper: {
        alignItems: 'center',
        paddingVertical: 10,
    },
    modalHandle: {
        width: 38,
        height: 4,
        borderRadius: 2,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingBottom: 14,
    },
    modalTitle: {
        fontSize: 17,
        fontWeight: '700',
    },
    modalScroll: {
        paddingHorizontal: 20,
        paddingBottom: 20,
    },
    sectionLabel: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.8,
        marginBottom: 8,
    },
    modeSegmentContainer: {
        flexDirection: 'row',
        borderRadius: 12,
        padding: 4,
    },
    modeSegmentItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        borderRadius: 8,
    },
    modeSegmentItemActive: {},
    modeSegmentText: {
        fontSize: 13,
        fontWeight: '600',
    },
    stepperContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 12,
        borderWidth: 1,
        padding: 6,
    },
    stepperButton: {
        width: 40,
        height: 40,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    stepperValueBox: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepperValueText: {
        fontSize: 15,
        fontWeight: '700',
    },
    toggleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    toggleLabel: {
        fontSize: 14,
        fontWeight: '500',
    },
    toggleSubtext: {
        fontSize: 12,
        marginTop: 2,
    },
    fontPillScroll: {
        marginTop: 4,
        marginBottom: 4,
    },
    fontPillScrollContent: {
        flexDirection: 'row',
        gap: 8,
        paddingVertical: 4,
    },
    fontPill: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    fontPillText: {
        fontSize: 13,
        fontWeight: '600',
    },
    colorPresetsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 6,
    },
    colorPresetSwatch: {
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    colorPresetSwatchActive: {
        borderWidth: 2.5,
    },
});
