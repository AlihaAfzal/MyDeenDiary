import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    TextInput,
    Pressable,
    Modal,
    ScrollView,
    useWindowDimensions,
    NativeSyntheticEvent,
    NativeScrollEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic } from '../context/ArabicContext';
import { soundHapticService } from '../services/soundHapticsService';
import WalkthroughModal from '../components/WalkthroughModal';
import {
    getSurahList,
    getSurahDetail,
    getJuzList,
    getLastReadPosition,
    getQuranResumeOverview,
    saveLastReadPosition,
    getAllBookmarks,
    getFavoriteSurahs,
    removeBookmark,
    SurahSummary,
    JuzItem,
    QuranLastRead,
    QuranResumeOverview,
    QuranBookmarkItem,
} from '../services/quranDataService';

export default function QuranScreen() {
    const navigation = useNavigation<any>();
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const { isUrdu, fonts } = useLanguage();
    const { arabicFont, urduFont } = useArabic();

    // Default Dubai modern font for Arabic/Urdu Quran typography
    const quranDubaiFont = 'Dubai-W23';

    const [activeTab, setActiveTab] = useState<'surah' | 'juz'>('surah');
    const [searchQuery, setSearchQuery] = useState('');
    const [isSearchFocused, setIsSearchFocused] = useState(false);

    useEffect(() => {
        const tabBarStyle = {
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            height: 56 + Math.max(insets.bottom, 10),
            paddingBottom: Math.max(insets.bottom, 8),
            paddingTop: 3,
        };
        navigation.setOptions({
            tabBarStyle: isSearchFocused ? { display: 'none' } : tabBarStyle,
        });
        return () => {
            navigation.setOptions({ tabBarStyle });
        };
    }, [isSearchFocused, navigation, colors.surface, colors.border, insets.bottom]);
    const [lastRead, setLastRead] = useState<QuranLastRead | null>(null);
    const [spotlightVisible, setSpotlightVisible] = useState(false);
    const [resumeOverview, setResumeOverview] = useState<QuranResumeOverview>({
        overall: null,
        surah: null,
        juz: null,
    });
    const [bookmarks, setBookmarks] = useState<QuranBookmarkItem[]>([]);
    const [bookmarksModalVisible, setBookmarksModalVisible] = useState(false);
    const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
    const [favoritesVisible, setFavoritesVisible] = useState(false);

    const searchTargetRef = useRef<any>(null);
    const tabsTargetRef = useRef<any>(null);
    const firstSurahRef = useRef<React.ComponentRef<typeof TouchableOpacity>>(null);
    const firstJuzRef = useRef<React.ComponentRef<typeof TouchableOpacity>>(null);
    const [bookmarkSearch, setBookmarkSearch] = useState('');

    const { width: screenWidth } = useWindowDimensions();
    const pagerScrollRef = useRef<any>(null);

    const handleSelectTab = (tab: 'surah' | 'juz') => {
        if (tab === activeTab) return;
        soundHapticService.triggerFeedback();
        setActiveTab(tab);
        const idx = tab === 'surah' ? 0 : 1;
        pagerScrollRef.current?.scrollTo({ x: idx * screenWidth, animated: true });
    };

    const handleHorizontalScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = event.nativeEvent.contentOffset.x;
        const pageIndex = Math.round(offsetX / screenWidth);
        const nextTab: 'surah' | 'juz' = pageIndex === 1 ? 'juz' : 'surah';
        if (nextTab !== activeTab) {
            soundHapticService.triggerFeedback();
            setActiveTab(nextTab);
        }
    };

    useEffect(() => {
        const idx = activeTab === 'surah' ? 0 : 1;
        pagerScrollRef.current?.scrollTo({ x: idx * screenWidth, animated: false });
    }, [screenWidth]);

    const surahs = useMemo(() => getSurahList(), []);
    const juzList = useMemo(() => getJuzList(), []);

    const favoriteSurahs = useMemo(() => favoriteIds.flatMap(id => {
        const surah = surahs.find(item => item.id === id);
        return surah ? [surah] : [];
    }), [favoriteIds, surahs]);
    const hasSurahResume = !searchQuery && Boolean(resumeOverview.surah || resumeOverview.overall);
    const hasJuzResume = !searchQuery && Boolean(resumeOverview.juz || resumeOverview.overall);

    // Refresh last read, resume reading overview, and saved bookmarks on screen focus
    useFocusEffect(
        useCallback(() => {
            getQuranResumeOverview().then((overview) => {
                setResumeOverview(overview);
                setLastRead(overview.overall);
            });
            getAllBookmarks().then((items) => {
                setBookmarks(items);
            });

            let active = true;
            void getFavoriteSurahs().then(ids => {
                if (active) setFavoriteIds(ids);
            }).catch(() => {});

            // Check first-time spotlight for Quran screen scoped per user
            AsyncStorage.getItem('userEmail').then(async (email) => {
                try {
                    const cleanEmail = (email || '').trim().toLowerCase();
                    const emailKey = cleanEmail || 'guest';
                    const hasSeen = (await AsyncStorage.getItem(`hasSeenSpotlight_quran_${emailKey}`)) === 'true';
                    if (!hasSeen) {
                        setTimeout(() => {
                            setSpotlightVisible(true);
                        }, 500);
                    }
                } catch {
                    // Non-blocking
                }
            });
            return () => { active = false; };
        }, [])
    );

    // Filter surahs
    const filteredSurahs = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return surahs;
        return surahs.filter((s) => {
            const matchName = s.name.toLowerCase().includes(query);
            const matchArabic = s.arabic.includes(query);
            const matchId = String(s.id) === query;
            const matchTranslit = s.translit.toLowerCase().includes(query);
            return matchName || matchArabic || matchId || matchTranslit;
        });
    }, [surahs, searchQuery]);

    // Filter juz with smart Para / Juz prefix detection
    const filteredJuz = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return juzList;

        const cleanNumber = query.replace(/(para|juz|\s)/gi, '');

        return juzList.filter((j) => {
            const matchName = j.name.toLowerCase().includes(query);
            const matchArabic = j.arabic.includes(query);
            const matchNum = String(j.n) === query || (cleanNumber.length > 0 && String(j.n) === cleanNumber);
            const matchSpan = j.span.toLowerCase().includes(query);
            const matchParaPrefix = `para ${j.n}`.includes(query) || `juz ${j.n}`.includes(query);
            return matchName || matchArabic || matchNum || matchSpan || matchParaPrefix;
        });
    }, [juzList, searchQuery]);

    // Filter bookmarks for modal view
    const filteredBookmarks = useMemo(() => {
        const query = bookmarkSearch.trim().toLowerCase();
        if (!query) return bookmarks;
        return bookmarks.filter((b) => {
            const matchSurah = b.surahName.toLowerCase().includes(query);
            const matchNum = String(b.verseNumber) === query || String(b.surahNumber) === query;
            const exactArabic = getSurahDetail(b.surahNumber)?.ayahs.find((ayah) => ayah.n === b.verseNumber)?.ar ?? '';
            const matchArabic = exactArabic.includes(query) || b.surahArabic.includes(query);
            const matchTrans = b.translationSnippet?.toLowerCase().includes(query);
            const matchJuz = String(b.juzNumber) === query || b.juzName.toLowerCase().includes(query);
            return matchSurah || matchNum || matchArabic || matchTrans || matchJuz;
        });
    }, [bookmarks, bookmarkSearch]);

    const handleOpenSurah = (surahNumber: number, initialVerse?: number) => {
        const target = surahs.find((s) => s.id === surahNumber);
        if (target) {
            saveLastReadPosition(surahNumber, initialVerse || 1, target.name, 'surah');
        }
        navigation.navigate('SurahReader', { surahNumber, initialVerse, source: 'surah' });
    };

    const handleOpenJuz = (item: JuzItem) => {
        const target = surahs.find((s) => s.id === item.startSurah);
        if (target) {
            saveLastReadPosition(item.startSurah, item.startAyah, target.name || `Surah ${item.startSurah}`, 'juz');
        }
        navigation.navigate('SurahReader', {
            surahNumber: item.startSurah,
            initialVerse: item.startAyah,
            source: 'juz',
        });
    };

    const handleOpenBookmark = (item: QuranBookmarkItem) => {
        setBookmarksModalVisible(false);
        saveLastReadPosition(item.surahNumber, item.verseNumber, item.surahName, 'surah');
        navigation.navigate('SurahReader', {
            surahNumber: item.surahNumber,
            initialVerse: item.verseNumber,
            source: 'surah',
        });
    };

    const handleDeleteBookmark = async (surahNumber: number, verseNumber: number) => {
        const updated = await removeBookmark(surahNumber, verseNumber);
        setBookmarks(updated);
    };

    const handleResumeSurah = () => {
        const target = resumeOverview.surah || resumeOverview.overall || lastRead;
        if (target) {
            navigation.navigate('SurahReader', {
                surahNumber: target.surahNumber,
                initialVerse: target.verseNumber,
                source: 'surah',
            });
        }
    };

    const handleResumeJuz = () => {
        const target = resumeOverview.juz || resumeOverview.overall || lastRead;
        if (target) {
            navigation.navigate('SurahReader', {
                surahNumber: target.surahNumber,
                initialVerse: target.verseNumber,
                source: 'juz',
            });
        }
    };

    const handleResumeReading = () => {
        if (activeTab === 'juz') {
            handleResumeJuz();
        } else {
            handleResumeSurah();
        }
    };

    const renderSurahItem = ({ item, index }: { item: SurahSummary; index?: number }) => {
        const isMedinan = item.place === 'madinah';
        const isFirst = index === 0;
        return (
            <TouchableOpacity
                ref={isFirst ? firstSurahRef : undefined}
                style={[
                    styles.card,
                    {
                        backgroundColor: colors.surface,
                        borderColor: colors.borderLight,
                    },
                ]}
                activeOpacity={0.7}
                onPress={() => handleOpenSurah(item.id)}
            >
                {/* Surah Number Badge */}
                <View
                    style={[
                        styles.numberBadge,
                        {
                            backgroundColor: colors.background,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <Text
                        style={[
                            styles.numberBadgeText,
                            { color: colors.primary, fontFamily: fonts.semiBold },
                        ]}
                    >
                        {item.id}
                    </Text>
                </View>

                {/* Surah Details */}
                <View style={styles.surahInfo}>
                    <Text
                        style={[
                            styles.surahTitle,
                            { color: colors.text, fontFamily: fonts.semiBold },
                        ]}
                    >
                        {item.name}
                    </Text>
                    <Text
                        style={[
                            styles.surahMeta,
                            { color: colors.secondaryText, fontFamily: fonts.regular },
                        ]}
                    >
                        {isUrdu
                            ? `${item.verses} آیات · ${isMedinan ? 'مدنی' : 'مکی'}`
                            : `${item.verses} verses · ${isMedinan ? 'Medinan' : 'Meccan'}`}
                    </Text>
                </View>

                {/* Surah Arabic Title */}
                <View style={styles.arabicWrapper}>
                    <Text
                        style={[
                            styles.surahArabicTitle,
                            {
                                color: colors.primary,
                                fontFamily: arabicFont || 'PDMS_Saleem_Quran',
                                fontWeight: 'normal',
                            },
                        ]}
                    >
                        {item.arabic}
                    </Text>
                </View>

                <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.secondaryText}
                    style={styles.chevron}
                />
            </TouchableOpacity>
        );
    };

    const renderJuzItem = ({ item, index }: { item: JuzItem; index: number }) => {
        const verseCount = item.verses || 0;
        return (
            <TouchableOpacity
                ref={index === 0 ? firstJuzRef : undefined}
                style={[
                    styles.card,
                    {
                        backgroundColor: colors.surface,
                        borderColor: colors.borderLight,
                    },
                ]}
                activeOpacity={0.7}
                onPress={() => handleOpenJuz(item)}
            >
                {/* Juz Number Circular Badge */}
                <View
                    style={[
                        styles.numberBadge,
                        {
                            backgroundColor: colors.background,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <Text
                        style={[
                            styles.numberBadgeText,
                            { color: colors.primary, fontFamily: fonts.semiBold },
                        ]}
                    >
                        {item.n}
                    </Text>
                </View>

                {/* Juz Center Details: Classical Name & Total Verses */}
                <View style={styles.surahInfo}>
                    <Text
                        style={[
                            styles.surahTitle,
                            { color: colors.text, fontFamily: fonts.semiBold },
                        ]}
                        numberOfLines={1}
                    >
                        {item.name}
                    </Text>
                    <Text
                        style={[
                            styles.surahMeta,
                            { color: colors.secondaryText, fontFamily: fonts.regular },
                        ]}
                        numberOfLines={1}
                    >
                        {isUrdu ? `آیات: ${verseCount}` : `Verses: ${verseCount}`}
                    </Text>
                </View>

                {/* Juz Right Arabic Title */}
                <View style={styles.arabicWrapper}>
                    <Text
                        style={[
                            styles.surahArabicTitle,
                            {
                                color: colors.primary,
                                fontFamily: arabicFont || 'PDMS_Saleem_Quran',
                                fontSize: 22,
                                fontWeight: 'normal',
                            },
                        ]}
                    >
                        {item.arabic}
                    </Text>
                </View>

                <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.secondaryText}
                    style={styles.chevron}
                />
            </TouchableOpacity>
        );
    };

    const renderBookmarkItem = ({ item }: { item: QuranBookmarkItem }) => {
        const exactArabic = getSurahDetail(item.surahNumber)?.ayahs.find((ayah) => ayah.n === item.verseNumber)?.ar;
        return (
            <TouchableOpacity
                style={[
                    styles.card,
                    {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                    },
                ]}
                activeOpacity={0.75}
                onPress={() => handleOpenBookmark(item)}
            >
                {/* Verse / Surah Number Badge */}
                <View
                    style={[
                        styles.numberBadge,
                        {
                            backgroundColor: colors.primaryLight,
                            borderColor: colors.primary,
                        },
                    ]}
                >
                    <Ionicons name="bookmark" size={16} color={colors.primary} />
                </View>

                {/* Bookmark Details */}
                <View style={styles.surahInfo}>
                    <View style={styles.bookmarkTitleRow}>
                        <Text style={[styles.surahTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                            {item.surahName} : Verse {item.verseNumber}
                        </Text>
                        {item.surahArabic ? (
                            <Text
                                style={[
                                    styles.bookmarkSurahArabic,
                                    {
                                        color: colors.primary,
                                        fontFamily: arabicFont || 'PDMS_Saleem_Quran',
                                        fontWeight: 'normal',
                                    },
                                ]}
                            >
                                {item.surahArabic}
                            </Text>
                        ) : null}
                    </View>

                    <Text style={[styles.surahMeta, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                        Para {item.juzNumber}: {item.juzName}
                    </Text>

                    {exactArabic ? (
                        <Text
                            style={[
                                styles.bookmarkArabicSnippet,
                                {
                                    color: colors.text,
                                    fontFamily: arabicFont || 'PDMS_Saleem_Quran',
                                    fontWeight: 'normal',
                                },
                            ]}
                        >
                            {exactArabic}
                        </Text>
                    ) : null}
                </View>

                {/* Delete Bookmark Action */}
                <View style={styles.bookmarkActionsRow}>
                    <TouchableOpacity
                        style={[
                            styles.bookmarkDeleteBtn,
                            { backgroundColor: colors.background, borderColor: colors.border },
                        ]}
                        onPress={() => handleDeleteBookmark(item.surahNumber, item.verseNumber)}
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    >
                        <Ionicons name="trash-outline" size={15} color={colors.secondaryText} />
                    </TouchableOpacity>
                    <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.secondaryText}
                        style={styles.chevron}
                    />
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar style="light" />

            {/* Standard Top Header (56px, theme primary background) */}
            <SafeAreaView style={{ backgroundColor: colors.primary }} edges={['top']}>
                <View style={[styles.headerContainer, { backgroundColor: colors.primary }]}>
                    <View style={styles.headerSide}>
                        <TouchableOpacity
                            style={styles.headerIconButton}
                            onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home'))}
                            accessibilityLabel={isUrdu ? 'واپس جائیں' : 'Go back'}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                    </View>

                    <Text
                        style={[
                            styles.headerTitle,
                            { fontFamily: fonts.bold, includeFontPadding: false },
                            isUrdu && { fontSize: 21, lineHeight: 28 },
                        ]}
                        numberOfLines={1}
                    >
                        {isUrdu ? 'قرآن مجید' : 'The Quran'}
                    </Text>

                    <View style={[styles.headerSide, styles.headerActions]}>
                        <TouchableOpacity
                            style={styles.headerIconButton}
                            onPress={() => setFavoritesVisible(true)}
                            accessibilityRole="button"
                            accessibilityLabel={isUrdu ? 'پسندیدہ سورتیں' : 'Favorite surahs'}
                            activeOpacity={0.7}
                            hitSlop={{ top: 6, bottom: 6 }}
                        >
                            <Ionicons name={favoriteIds.length ? 'heart' : 'heart-outline'} size={22} color={favoriteIds.length ? '#F59E0B' : '#FFFFFF'} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.headerIconButton}
                            onPress={() => setBookmarksModalVisible(true)}
                            accessibilityLabel={isUrdu ? 'محفوظ نشانیاں' : 'Saved bookmarks'}
                            activeOpacity={0.7}
                            hitSlop={{ top: 6, bottom: 6 }}
                        >
                            <Ionicons name="bookmark-outline" size={22} color="#FFFFFF" />
                            {bookmarks.length > 0 && (
                                <View style={[styles.headerBadgeDot, { backgroundColor: '#F59E0B' }]} />
                            )}
                        </TouchableOpacity>
                    </View>
                </View>

                {!isSearchFocused && searchQuery.trim().length === 0 && (
                    <View ref={tabsTargetRef} collapsable={false} style={styles.tabBar}>
                        {([
                            ['surah', isUrdu ? 'سورتیں' : 'Surah', 'book-outline'],
                            ['juz', isUrdu ? 'پارے' : 'Juz', 'layers-outline'],
                        ] as const).map(([tab, label, icon]) => {
                            const selected = activeTab === tab;
                            return (
                                <Pressable
                                    key={tab}
                                    style={[styles.tabItem, selected && { borderBottomColor: '#F59E0B' }]}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected }}
                                    onPress={() => handleSelectTab(tab)}
                                >
                                    <Ionicons name={icon} size={15} color={selected ? '#F59E0B' : 'rgba(255, 255, 255, 0.7)'} />
                                    <Text style={[styles.tabText, {
                                        color: selected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.7)',
                                        fontFamily: selected ? fonts.bold : fonts.medium,
                                    }, isUrdu && { fontSize: 13.5 }]}>
                                        {label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                )}
            </SafeAreaView>

            {/* Search Input Bar */}
            <View ref={searchTargetRef} collapsable={false} style={styles.searchSection}>
                <View
                    style={[
                        styles.searchContainer,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <Ionicons name="search-outline" size={18} color={colors.secondaryText} style={styles.searchIcon} />
                    <TextInput
                        style={[styles.searchInput, { color: colors.text, fontFamily: fonts.regular }]}
                        placeholder={
                            activeTab === 'surah'
                                ? (isUrdu ? 'سورۃ کا نام یا نمبر تلاش کریں' : 'Search surahs')
                                : (isUrdu ? 'پارہ کا نام یا نمبر تلاش کریں' : 'Search juz')
                        }
                        placeholderTextColor={colors.secondaryText}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        onFocus={() => setIsSearchFocused(true)}
                        onBlur={() => setIsSearchFocused(false)}
                        autoCapitalize="none"
                        autoCorrect={false}
                        clearButtonMode="while-editing"
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel={isUrdu ? 'تلاش صاف کریں' : 'Clear search'} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                            <Ionicons name="close-circle" size={18} color={colors.secondaryText} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* Horizontal Swipeable Container between [ Surah ] and [ Juz / Parah ] */}
            <ScrollView
                ref={pagerScrollRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={handleHorizontalScrollEnd}
                onScrollEndDrag={handleHorizontalScrollEnd}
                directionalLockEnabled={true}
                nestedScrollEnabled={true}
                style={{ flex: 1 }}
                contentContainerStyle={{ width: screenWidth * 2 }}
            >
                {/* PAGE 1: SURAH LIST */}
                <View style={{ width: screenWidth, flex: 1 }}>
                    <FlatList
                        data={filteredSurahs}
                        keyExtractor={(item) => `surah-${item.id}`}
                        renderItem={renderSurahItem}
                        contentContainerStyle={[
                            styles.listContent,
                            hasSurahResume && styles.listContentWithBottomBar,
                        ]}
                        showsVerticalScrollIndicator={false}
                        nestedScrollEnabled={true}
                        initialNumToRender={15}
                        maxToRenderPerBatch={20}
                        windowSize={10}
                        ListEmptyComponent={
                            <View style={styles.emptyContainer}>
                                <Ionicons name="search-outline" size={44} color={colors.secondaryText} />
                                <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>No Surah Found</Text>
                                <Text style={[styles.emptySubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    Try searching by Surah name, number, or Arabic title.
                                </Text>
                            </View>
                        }
                    />
                </View>

                {/* PAGE 2: JUZ / PARAH LIST */}
                <View style={{ width: screenWidth, flex: 1 }}>
                    <FlatList
                        data={filteredJuz}
                        keyExtractor={(item) => `juz-${item.n}`}
                        renderItem={renderJuzItem}
                        contentContainerStyle={[
                            styles.listContent,
                            hasJuzResume && styles.listContentWithBottomBar,
                        ]}
                        showsVerticalScrollIndicator={false}
                        nestedScrollEnabled={true}
                        initialNumToRender={15}
                        maxToRenderPerBatch={20}
                        windowSize={10}
                        ListEmptyComponent={
                            <View style={styles.emptyContainer}>
                                <Ionicons name="search-outline" size={44} color={colors.secondaryText} />
                                <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>No Juz Found</Text>
                                <Text style={[styles.emptySubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    Try searching by Juz name or number.
                                </Text>
                            </View>
                        }
                    />
                </View>
            </ScrollView>

            {/* Sleek Non-Box Horizontal Bottom Resume Bar (Surah on Surah tab, Juz on Juz tab) */}
            {activeTab === 'surah' && hasSurahResume && (
                <TouchableOpacity
                    style={[
                        styles.bottomResumeBar,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.borderLight,
                        },
                    ]}
                    activeOpacity={0.85}
                    onPress={handleResumeSurah}
                >
                    <View style={styles.bottomResumeLeft}>
                        <View
                            style={[
                                styles.bottomResumeIconBox,
                                { backgroundColor: colors.primaryLight },
                            ]}
                        >
                            <Ionicons name="book-outline" size={15} color={colors.primary} />
                        </View>
                        <View style={styles.bottomResumeTexts}>
                            <Text style={[styles.bottomResumeLabel, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {isUrdu ? 'تلاوت جاری رکھیں' : 'Resume surah'}
                            </Text>
                            <Text style={[styles.bottomResumeTitle, { color: colors.text, fontFamily: fonts.semiBold }]} numberOfLines={1}>
                                {(resumeOverview.surah || resumeOverview.overall)?.surahName}, Verse {(resumeOverview.surah || resumeOverview.overall)?.verseNumber}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.bottomResumeAction}>
                        <Text style={[styles.bottomResumeActionText, { color: colors.primary }]}>
                            {isUrdu ? 'جاری رکھیں' : 'Continue'}
                        </Text>
                        <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                    </View>
                </TouchableOpacity>
            )}

            {activeTab === 'juz' && hasJuzResume && (
                <TouchableOpacity
                    style={[
                        styles.bottomResumeBar,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.borderLight,
                        },
                    ]}
                    activeOpacity={0.85}
                    onPress={handleResumeJuz}
                >
                    <View style={styles.bottomResumeLeft}>
                        <View
                            style={[
                                styles.bottomResumeIconBox,
                                { backgroundColor: colors.primaryLight },
                            ]}
                        >
                            <Ionicons name="layers-outline" size={15} color={colors.primary} />
                        </View>
                        <View style={styles.bottomResumeTexts}>
                            <Text style={[styles.bottomResumeLabel, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                {isUrdu ? 'پارہ جاری رکھیں' : 'Resume juz'}
                            </Text>
                            <Text style={[styles.bottomResumeTitle, { color: colors.text, fontFamily: fonts.semiBold }]} numberOfLines={1}>
                                Para {(resumeOverview.juz || resumeOverview.overall)?.juzNumber}: {(resumeOverview.juz || resumeOverview.overall)?.juzName} (Verse {(resumeOverview.juz || resumeOverview.overall)?.verseNumber})
                            </Text>
                        </View>
                    </View>

                    <View style={styles.bottomResumeAction}>
                        <Text style={[styles.bottomResumeActionText, { color: colors.primary }]}>
                            {isUrdu ? 'جاری رکھیں' : 'Continue'}
                        </Text>
                        <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                    </View>
                </TouchableOpacity>
            )}

            {/* Saved Bookmarks Modal (Accessed via Top Right Three Dots) */}
            <Modal
                visible={bookmarksModalVisible}
                animationType="slide"
                presentationStyle="pageSheet"
                onRequestClose={() => setBookmarksModalVisible(false)}
            >
                <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                        <View style={styles.modalTitleRow}>
                            <Ionicons name="bookmark" size={18} color={colors.primary} style={{ marginRight: 8 }} />
                            <Text style={[styles.modalTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>Saved Bookmarks</Text>
                            <View style={[styles.modalBadge, { backgroundColor: colors.background }]}>
                                <Text style={[styles.modalBadgeText, { color: colors.primary }]}>
                                    {bookmarks.length}
                                </Text>
                            </View>
                        </View>
                        <TouchableOpacity
                            style={[styles.modalCloseBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            onPress={() => setBookmarksModalVisible(false)}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Ionicons name="close" size={18} color={colors.text} />
                        </TouchableOpacity>
                    </View>

                    {bookmarks.length > 3 && (
                        <View style={styles.modalSearchSection}>
                            <View
                                style={[
                                    styles.searchContainer,
                                    { backgroundColor: colors.surface, borderColor: colors.border, height: 40 },
                                ]}
                            >
                                <Ionicons name="search-outline" size={16} color={colors.secondaryText} style={styles.searchIcon} />
                                <TextInput
                                    style={[styles.searchInput, { color: colors.text, fontFamily: fonts.regular, fontSize: 13 }]}
                                    placeholder={isUrdu ? 'محفوظ نشانیاں تلاش کریں' : 'Search bookmarks'}
                                    placeholderTextColor={colors.secondaryText}
                                    value={bookmarkSearch}
                                    onChangeText={setBookmarkSearch}
                                    autoCapitalize="none"
                                    clearButtonMode="while-editing"
                                />
                            </View>
                        </View>
                    )}

                    <FlatList
                        data={filteredBookmarks}
                        keyExtractor={(item) => `modal-bm-${item.id}`}
                        renderItem={renderBookmarkItem}
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                        ListEmptyComponent={
                            <View style={styles.emptyContainer}>
                                <Ionicons name="bookmark-outline" size={44} color={colors.secondaryText} />
                                <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                    {bookmarkSearch ? 'No Matching Bookmarks' : 'No Bookmarks Yet'}
                                </Text>
                                <Text style={[styles.emptySubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {bookmarkSearch
                                        ? 'Try searching with a different keyword.'
                                        : 'Tap on any Ayah or bookmark icon while reading to save your favorite verses.'}
                                </Text>
                            </View>
                        }
                    />
                </SafeAreaView>
            </Modal>

            <Modal
                visible={favoritesVisible}
                animationType="slide"
                presentationStyle="pageSheet"
                onRequestClose={() => setFavoritesVisible(false)}
            >
                <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                        <View style={styles.modalTitleRow}>
                            <Ionicons name="heart" size={18} color={colors.primary} style={{ marginRight: 8 }} />
                            <Text style={[styles.modalTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                {isUrdu ? 'پسندیدہ سورتیں' : 'Favorite Surahs'}
                            </Text>
                        </View>
                        <TouchableOpacity
                            style={[styles.modalCloseBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            onPress={() => setFavoritesVisible(false)}
                            accessibilityRole="button"
                            accessibilityLabel={isUrdu ? 'بند کریں' : 'Close'}
                        >
                            <Ionicons name="close" size={18} color={colors.text} />
                        </TouchableOpacity>
                    </View>

                    <FlatList
                        data={favoriteSurahs}
                        keyExtractor={item => String(item.id)}
                        contentContainerStyle={styles.listContent}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                accessibilityRole="button"
                                style={[styles.card, styles.favoriteRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                                onPress={() => {
                                    setFavoritesVisible(false);
                                    handleOpenSurah(item.id);
                                }}
                            >
                                <Text numberOfLines={1} style={[styles.favoriteName, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                    {item.name}
                                </Text>
                                <Text style={{ color: colors.primary, fontFamily: arabicFont }}>{item.arabic}</Text>
                            </TouchableOpacity>
                        )}
                        ListEmptyComponent={
                            <View style={styles.emptyContainer}>
                                <Ionicons name="heart-outline" size={42} color={colors.secondaryText} />
                                <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: fonts.semiBold }]}>
                                    {isUrdu ? 'کوئی پسندیدہ سورت نہیں' : 'No favorite surahs yet'}
                                </Text>
                                <Text style={[styles.emptySubtitle, { color: colors.secondaryText, fontFamily: fonts.regular }]}>
                                    {isUrdu ? 'تلاوت کے دوران دل کے نشان پر دبائیں۔' : 'Tap the heart while reading to save a surah here.'}
                                </Text>
                            </View>
                        }
                    />
                </SafeAreaView>
            </Modal>

            {/* Quran Screen Spotlight Walkthrough */}
            <WalkthroughModal
                visible={spotlightVisible}
                screenKey="quran"
                onClose={() => setSpotlightVisible(false)}
                targetRefs={{
                    search: searchTargetRef,
                    resume: tabsTargetRef,
                    reader: activeTab === 'surah' ? firstSurahRef : firstJuzRef,
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerContainer: {
        height: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
    },
    headerSide: { width: 72, flexDirection: 'row', alignItems: 'center' },
    headerActions: { justifyContent: 'flex-end' },
    headerIconButton: {
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: 18,
        color: '#FFFFFF',
        textAlign: 'center',
        flex: 1,
        paddingHorizontal: 8,
    },
    topHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    headerTitleContainer: {
        alignItems: 'center',
    },
    headerSubtitle: {
        fontSize: 13,
        fontWeight: '600',
        marginTop: 2,
    },
    searchSection: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 4,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        minHeight: 46,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
    },
    searchIcon: {
        marginRight: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        paddingVertical: 0,
    },
    headerBadgeDot: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 7,
        height: 7,
        borderRadius: 3.5,
    },
    bottomResumeBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 11,
        marginHorizontal: 16,
        marginBottom: 8,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
    },
    bottomResumeLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        marginRight: 10,
    },
    bottomResumeIconBox: {
        width: 32,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    bottomResumeTexts: {
        flex: 1,
    },
    bottomResumeLabel: {
        fontSize: 11,
    },
    bottomResumeTitle: {
        fontSize: 13,
        marginTop: 2,
    },
    bottomResumeAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    bottomResumeActionText: {
        fontSize: 12,
        fontWeight: '700',
    },
    listContentWithBottomBar: {
        paddingBottom: 12,
    },
    modalContainer: {
        flex: 1,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    modalTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    modalTitle: {
        fontSize: 17,
        fontWeight: '700',
    },
    modalBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 12,
        marginLeft: 8,
    },
    modalBadgeText: {
        fontSize: 12,
        fontWeight: '700',
    },
    modalCloseBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    modalSearchSection: {
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 4,
    },
    bookmarkTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    bookmarkSurahArabic: {
        fontSize: 16,
        fontWeight: 'normal',
    },
    bookmarkArabicSnippet: {
        fontSize: 15,
        fontWeight: 'normal',
        marginTop: 4,
    },
    bookmarkActionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    bookmarkDeleteBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: StyleSheet.hairlineWidth,
    },
    tabBar: {
        flexDirection: 'row',
        paddingHorizontal: 12,
        paddingBottom: 2,
    },
    tabItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderBottomWidth: 3,
        borderBottomColor: 'transparent',
        gap: 5,
    },
    tabText: {
        fontSize: 13,
        includeFontPadding: false,
    },
    favoriteRow: {
        marginTop: 8,
        gap: 12,
    },
    favoriteName: {
        flex: 1,
        fontSize: 16,
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 6,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 64,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 11,
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: 5,
    },
    numberBadge: {
        width: 36,
        height: 36,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        marginRight: 12,
    },
    numberBadgeText: {
        fontSize: 13,
    },
    surahInfo: {
        flex: 1,
    },
    surahTitle: {
        fontSize: 15,
    },
    surahMeta: {
        fontSize: 12,
        marginTop: 3,
    },
    arabicWrapper: {
        maxWidth: '39%',
        paddingHorizontal: 8,
    },
    surahArabicTitle: {
        fontSize: 21,
        fontWeight: 'normal',
        textAlign: 'right',
    },
    chevron: {
        marginLeft: 2,
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: '700',
        marginTop: 14,
    },
    emptySubtitle: {
        fontSize: 13,
        textAlign: 'center',
        marginTop: 6,
        paddingHorizontal: 30,
    },
});
