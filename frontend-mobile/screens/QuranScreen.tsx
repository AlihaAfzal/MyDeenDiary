import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    TextInput,
    Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useArabic } from '../context/ArabicContext';
import {
    getSurahList,
    getJuzList,
    getLastReadPosition,
    SurahSummary,
    JuzItem,
    QuranLastRead,
} from '../services/quranDataService';

export default function QuranScreen() {
    const navigation = useNavigation<any>();
    const { colors, isDark } = useTheme();
    const { isUrdu } = useLanguage();
    const { urduFont } = useArabic();

    // Standard Dubai font binding synchronized with global font settings
    const quranDubaiFont = urduFont || 'Dubai-W23';

    const [activeTab, setActiveTab] = useState<'surah' | 'juz'>('surah');
    const [searchQuery, setSearchQuery] = useState('');
    const [lastRead, setLastRead] = useState<QuranLastRead | null>(null);

    const surahs = useMemo(() => getSurahList(), []);
    const juzList = useMemo(() => getJuzList(), []);

    // Refresh last read bookmark on screen focus
    useFocusEffect(
        useCallback(() => {
            getLastReadPosition().then((pos) => {
                setLastRead(pos);
            });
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

    const handleOpenSurah = (surahNumber: number, initialVerse?: number) => {
        navigation.navigate('SurahReader', { surahNumber, initialVerse });
    };

    const handleResumeReading = () => {
        if (lastRead) {
            navigation.navigate('SurahReader', {
                surahNumber: lastRead.surahNumber,
                initialVerse: lastRead.verseNumber,
            });
        }
    };

    const renderSurahItem = ({ item }: { item: SurahSummary }) => {
        const isMedinan = item.place === 'madinah';
        return (
            <TouchableOpacity
                style={[
                    styles.card,
                    {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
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
                            backgroundColor: isDark ? '#1e293b' : '#f1f5f9',
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <Text
                        style={[
                            styles.numberBadgeText,
                            { color: colors.primary },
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
                            { color: colors.text },
                        ]}
                    >
                        {item.id}. {item.name}
                    </Text>
                    <Text
                        style={[
                            styles.surahMeta,
                            { color: colors.secondaryText },
                        ]}
                    >
                        {item.verses} Verses : {isMedinan ? 'Medinan' : 'Meccan'}
                    </Text>
                </View>

                {/* Surah Arabic Title */}
                <View style={styles.arabicWrapper}>
                    <Text
                        style={[
                            styles.surahArabicTitle,
                            { color: colors.primary, fontFamily: quranDubaiFont },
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

    const renderJuzItem = ({ item }: { item: JuzItem }) => {
        return (
            <TouchableOpacity
                style={[
                    styles.card,
                    {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                    },
                ]}
                activeOpacity={0.7}
                onPress={() => handleOpenSurah(item.startSurah, item.startAyah)}
            >
                {/* Juz Number Badge */}
                <View
                    style={[
                        styles.numberBadge,
                        {
                            backgroundColor: isDark ? '#1e293b' : '#f1f5f9',
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <Text
                        style={[
                            styles.numberBadgeText,
                            { color: colors.primary },
                        ]}
                    >
                        {item.n}
                    </Text>
                </View>

                {/* Juz Details */}
                <View style={styles.surahInfo}>
                    <Text
                        style={[
                            styles.surahTitle,
                            { color: colors.text },
                        ]}
                    >
                        Para {item.n}: {item.name}
                    </Text>
                    <Text
                        style={[
                            styles.surahMeta,
                            { color: colors.secondaryText },
                        ]}
                        numberOfLines={2}
                    >
                        {item.span}
                    </Text>
                </View>

                {/* Juz Arabic Opening Title */}
                <View style={styles.arabicWrapper}>
                    <Text
                        style={[
                            styles.surahArabicTitle,
                            { color: colors.primary, fontFamily: quranDubaiFont },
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

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
            <StatusBar style={isDark ? 'light' : 'dark'} />

            {/* Top Navigation Header */}
            <View style={[styles.topHeader, { borderBottomColor: colors.border }]}>
                <TouchableOpacity
                    style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    onPress={() => navigation.goBack()}
                    activeOpacity={0.7}
                >
                    <Ionicons name="arrow-back" size={20} color={colors.text} />
                </TouchableOpacity>

                <View style={styles.headerTitleContainer}>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>The Quran</Text>
                    <Text style={[styles.headerSubtitle, { color: colors.primary, fontFamily: quranDubaiFont }]}>
                        القرآن الکریم
                    </Text>
                </View>

                <View style={{ width: 40 }} />
            </View>

            {/* Search Input Bar */}
            <View style={styles.searchSection}>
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
                        style={[styles.searchInput, { color: colors.text }]}
                        placeholder={
                            activeTab === 'surah'
                                ? 'Search Surah by name or number (e.g. Al-Mulk, 67)'
                                : 'Search Para by name or number (e.g. Para 1, Amma, 30)'
                        }
                        placeholderTextColor={colors.secondaryText}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        autoCapitalize="none"
                        autoCorrect={false}
                        clearButtonMode="while-editing"
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                            <Ionicons name="close-circle" size={18} color={colors.secondaryText} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* Resume Reading Card (if bookmark exists and no active search) */}
            {lastRead && !searchQuery && (
                <View style={styles.resumeContainer}>
                    <TouchableOpacity
                        style={[
                            styles.resumeCard,
                            {
                                backgroundColor: isDark ? '#064e3b' : '#ecfdf5',
                                borderColor: isDark ? '#059669' : '#a7f3d0',
                            },
                        ]}
                        activeOpacity={0.8}
                        onPress={handleResumeReading}
                    >
                        <View style={styles.resumeLeft}>
                            <View
                                style={[
                                    styles.resumeIconBox,
                                    {
                                        backgroundColor: isDark ? '#047857' : '#d1fae5',
                                    },
                                ]}
                            >
                                <Ionicons name="bookmark" size={18} color={isDark ? '#a7f3d0' : '#059669'} />
                            </View>
                            <View style={styles.resumeTexts}>
                                <Text style={[styles.resumeLabel, { color: isDark ? '#a7f3d0' : '#047857' }]}>
                                    Continue Reading
                                </Text>
                                <Text style={[styles.resumeTitle, { color: isDark ? '#ffffff' : '#065f46' }]}>
                                    {lastRead.surahName}, Verse {lastRead.verseNumber}
                                </Text>
                            </View>
                        </View>
                        <View style={styles.resumeAction}>
                            <Text style={[styles.resumeActionText, { color: isDark ? '#6ee7b7' : '#059669' }]}>
                                Resume
                            </Text>
                            <Ionicons name="chevron-forward" size={14} color={isDark ? '#6ee7b7' : '#059669'} />
                        </View>
                    </TouchableOpacity>
                </View>
            )}

            {/* Segmented Tabs: [ Surah ] and [ Juz ] */}
            <View style={styles.tabContainer}>
                <View
                    style={[
                        styles.tabBar,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <Pressable
                        style={[
                            styles.tabItem,
                            activeTab === 'surah' && {
                                backgroundColor: colors.primary,
                            },
                        ]}
                        onPress={() => setActiveTab('surah')}
                    >
                        <Text
                            style={[
                                styles.tabText,
                                {
                                    color: activeTab === 'surah' ? '#ffffff' : colors.secondaryText,
                                    fontWeight: activeTab === 'surah' ? '700' : '500',
                                },
                            ]}
                        >
                            Surah
                        </Text>
                        <View
                            style={[
                                styles.tabBadge,
                                {
                                    backgroundColor: activeTab === 'surah' ? 'rgba(255,255,255,0.25)' : isDark ? '#1e293b' : '#f1f5f9',
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.tabBadgeText,
                                    { color: activeTab === 'surah' ? '#ffffff' : colors.secondaryText },
                                ]}
                            >
                                114
                            </Text>
                        </View>
                    </Pressable>

                    <Pressable
                        style={[
                            styles.tabItem,
                            activeTab === 'juz' && {
                                backgroundColor: colors.primary,
                            },
                        ]}
                        onPress={() => setActiveTab('juz')}
                    >
                        <Text
                            style={[
                                styles.tabText,
                                {
                                    color: activeTab === 'juz' ? '#ffffff' : colors.secondaryText,
                                    fontWeight: activeTab === 'juz' ? '700' : '500',
                                },
                            ]}
                        >
                            Juz
                        </Text>
                        <View
                            style={[
                                styles.tabBadge,
                                {
                                    backgroundColor: activeTab === 'juz' ? 'rgba(255,255,255,0.25)' : isDark ? '#1e293b' : '#f1f5f9',
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.tabBadgeText,
                                    { color: activeTab === 'juz' ? '#ffffff' : colors.secondaryText },
                                ]}
                            >
                                30
                            </Text>
                        </View>
                    </Pressable>
                </View>
            </View>

            {/* List View */}
            {activeTab === 'surah' ? (
                <FlatList
                    data={filteredSurahs}
                    keyExtractor={(item) => `surah-${item.id}`}
                    renderItem={renderSurahItem}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    initialNumToRender={15}
                    maxToRenderPerBatch={20}
                    windowSize={10}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Ionicons name="search-outline" size={44} color={colors.secondaryText} />
                            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Surah Found</Text>
                            <Text style={[styles.emptySubtitle, { color: colors.secondaryText }]}>
                                Try searching by Surah name, number, or Arabic title.
                            </Text>
                        </View>
                    }
                />
            ) : (
                <FlatList
                    data={filteredJuz}
                    keyExtractor={(item) => `juz-${item.n}`}
                    renderItem={renderJuzItem}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    initialNumToRender={15}
                    maxToRenderPerBatch={20}
                    windowSize={10}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Ionicons name="search-outline" size={44} color={colors.secondaryText} />
                            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Juz Found</Text>
                            <Text style={[styles.emptySubtitle, { color: colors.secondaryText }]}>
                                Try searching by Juz name or number.
                            </Text>
                        </View>
                    }
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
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
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    headerSubtitle: {
        fontSize: 13,
        fontWeight: '600',
        marginTop: 2,
    },
    searchSection: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 6,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        height: 44,
        borderRadius: 12,
        borderWidth: 1,
    },
    searchIcon: {
        marginRight: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        paddingVertical: 0,
    },
    resumeContainer: {
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 4,
    },
    resumeCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
    },
    resumeLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    resumeIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    resumeTexts: {
        flex: 1,
    },
    resumeLabel: {
        fontSize: 11,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    resumeTitle: {
        fontSize: 14,
        fontWeight: '700',
        marginTop: 2,
    },
    resumeAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        marginLeft: 8,
    },
    resumeActionText: {
        fontSize: 13,
        fontWeight: '700',
    },
    tabContainer: {
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    tabBar: {
        flexDirection: 'row',
        borderRadius: 12,
        padding: 4,
        borderWidth: 1,
    },
    tabItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        borderRadius: 8,
        gap: 6,
    },
    tabText: {
        fontSize: 14,
    },
    tabBadge: {
        paddingHorizontal: 6,
        paddingVertical: 1,
        borderRadius: 10,
    },
    tabBadgeText: {
        fontSize: 11,
        fontWeight: '600',
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 32,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 13,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 8,
    },
    numberBadge: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        marginRight: 12,
    },
    numberBadgeText: {
        fontSize: 13,
        fontWeight: '700',
    },
    surahInfo: {
        flex: 1,
    },
    surahTitle: {
        fontSize: 15,
        fontWeight: '700',
    },
    surahMeta: {
        fontSize: 12,
        marginTop: 3,
    },
    arabicWrapper: {
        paddingHorizontal: 10,
    },
    surahArabicTitle: {
        fontSize: 20,
        fontWeight: '700',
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
