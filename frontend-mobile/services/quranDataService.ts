import AsyncStorage from '@react-native-async-storage/async-storage';
import quranMetaRaw from '../assets/Quran/surah_metadata.json';
import { getSurahDetailFromLoader, clearSurahCache } from './surahLoaderService';

export const QURAN_BISMILLAH = getSurahDetailFromLoader(1)!.ayahs[0].ar;

export interface SurahSummary {
    id: number;
    name: string;
    arabic: string;
    translit: string;
    place: 'makkah' | 'madinah';
    verses: number;
    order: number;
    page: number;
}

export interface JuzItem {
    n: number;
    name: string;
    arabic: string;
    start: string;
    page: number;
    span: string;
    startSurah: number;
    startAyah: number;
    verses?: number;
}

export const JUZ_VERSE_COUNTS: Record<number, number> = {
    1: 148,
    2: 111,
    3: 126,
    4: 131,
    5: 124,
    6: 110,
    7: 149,
    8: 142,
    9: 159,
    10: 127,
    11: 151,
    12: 170,
    13: 154,
    14: 227,
    15: 185,
    16: 269,
    17: 190,
    18: 202,
    19: 339,
    20: 171,
    21: 178,
    22: 169,
    23: 357,
    24: 175,
    25: 246,
    26: 195,
    27: 399,
    28: 137,
    29: 431,
    30: 564,
};

export interface AyahItem {
    n: number;
    ar: string;
    ur: string;
    en: string;
}

export interface SurahDetail extends SurahSummary {
    ayahs: AyahItem[];
}

export type QuranViewMode = 'card' | 'urdu_only' | 'arabic_only' | 'mushaf';
export type QuranTextStyle = 'indopak' | 'uthmani';

export interface QuranReaderSettings {
    viewMode: QuranViewMode;
    textStyle: QuranTextStyle;
    fontSize: number; // default 24
    showArabic: boolean;
    showUrdu: boolean;
    showEnglish: boolean;
    arabicFont?: string;
    urduFont?: string;
    arabicColor?: string;
    urduColor?: string;
}

export interface QuranLastRead {
    surahNumber: number;
    verseNumber: number;
    surahName: string;
    juzNumber?: number;
    juzName?: string;
    juzArabic?: string;
    timestamp: number;
    readSource?: 'surah' | 'juz';
}

export interface QuranResumeOverview {
    overall: QuranLastRead | null;
    surah: QuranLastRead | null;
    juz: QuranLastRead | null;
}

export interface QuranBookmarkItem {
    id: string; // `${surahNumber}:${verseNumber}`
    surahNumber: number;
    surahName: string;
    surahArabic: string;
    verseNumber: number;
    arabicSnippet: string;
    translationSnippet?: string;
    juzNumber: number;
    juzName: string;
    timestamp: number;
}

const STORAGE_KEY_SETTINGS = '@quran_reader_settings';
const STORAGE_KEY_READING_MODE = '@quran_reader_view_mode';
let readingModeWrite = Promise.resolve();

async function getReaderPreferenceKey(key: string) {
    const email = (await AsyncStorage.getItem('userEmail'))?.trim().toLowerCase();
    return email ? `${key}_${email}` : key;
}
const STORAGE_KEY_LAST_READ = '@quran_last_read';
const STORAGE_KEY_LAST_SURAH = '@quran_last_read_surah';
const STORAGE_KEY_LAST_JUZ = '@quran_last_read_juz';
const QURAN_SCREEN_LAST_READ = '@quran_screen_last_read';
const QURAN_SCREEN_LAST_SURAH = '@quran_screen_last_surah';
const QURAN_SCREEN_LAST_JUZ = '@quran_screen_last_juz';
export type QuranReadingOrigin = 'quran' | 'daily';
const STORAGE_KEY_BOOKMARKS = '@quran_user_bookmarks';

export const DEFAULT_QURAN_SETTINGS: QuranReaderSettings = {
    viewMode: 'card',
    textStyle: 'indopak',
    fontSize: 24,
    showArabic: true,
    showUrdu: true,
    showEnglish: true,
};

// Lazy per-surah loaders
export { clearSurahCache } from './surahLoaderService';

/**
 * Returns all 114 Surahs metadata (lightweight, ~25KB instant load).
 */
export function getSurahList(): SurahSummary[] {
    return quranMetaRaw.surahs as SurahSummary[];
}

/**
 * Returns all 30 Juz metadata with clean Ayah spans.
 */
export function getJuzList(): JuzItem[] {
    const rawList = quranMetaRaw.juz as JuzItem[];
    return rawList.map((j) => ({
        ...j,
        verses: JUZ_VERSE_COUNTS[j.n] || 0,
    }));
}

/**
 * Returns a specific Surah with all its authentic verses, Urdu translation, and English translation.
 * Uses lazy per-surah JSON loader so memory usage and parse time are instantaneous (<2ms).
 */
export function getSurahDetail(surahNumber: number): SurahDetail | null {
    return getSurahDetailFromLoader(surahNumber);
}

/**
 * Load saved reader settings from AsyncStorage with fallback to defaults.
 */
export async function getQuranSettings(): Promise<QuranReaderSettings> {
    const settings = { ...DEFAULT_QURAN_SETTINGS };
    try {
        await readingModeWrite;
        const settingsKey = await getReaderPreferenceKey(STORAGE_KEY_SETTINGS);
        const modeKey = settingsKey.replace(STORAGE_KEY_SETTINGS, STORAGE_KEY_READING_MODE);
        const entries = Object.fromEntries(await AsyncStorage.multiGet([settingsKey, modeKey]));
        const stored = entries[settingsKey];
        try {
            if (stored) Object.assign(settings, JSON.parse(stored));
        } catch {
            // The separately stored reading mode can still be restored.
        }
        const mode = entries[modeKey];
        if (mode === 'card' || mode === 'arabic_only' || mode === 'mushaf' || mode === 'urdu_only') {
            settings.viewMode = mode;
        }
    } catch {
        // Keep the defaults if storage is unavailable.
    }
    return settings;
}

export function saveQuranReadingMode(mode: QuranViewMode): Promise<void> {
    const key = getReaderPreferenceKey(STORAGE_KEY_READING_MODE);
    readingModeWrite = readingModeWrite
        .then(async () => AsyncStorage.setItem(await key, mode))
        .catch(() => {});
    return readingModeWrite;
}

/**
 * Save reader settings to AsyncStorage.
 */
export async function saveQuranSettings(settings: QuranReaderSettings): Promise<void> {
    try {
        await AsyncStorage.setItem(await getReaderPreferenceKey(STORAGE_KEY_SETTINGS), JSON.stringify(settings));
    } catch {
        // Ignore storage write error
    }
}

/**
 * Resolves which Para / Juz an Ayah belongs to.
 */
export function getJuzForAyah(surahNumber: number, ayahNumber: number): JuzItem {
    const juzList = getJuzList();
    let match = juzList[0];
    for (const j of juzList) {
        if (j.startSurah < surahNumber || (j.startSurah === surahNumber && j.startAyah <= ayahNumber)) {
            match = j;
        } else {
            break;
        }
    }
    return match;
}

/**
 * Load the last read position from AsyncStorage.
 */
export async function getLastReadPosition(
    origin: QuranReadingOrigin = 'daily',
    readSource: 'surah' | 'juz' = 'surah'
): Promise<QuranLastRead | null> {
    try {
        const key = origin === 'quran'
            ? (readSource === 'juz' ? QURAN_SCREEN_LAST_JUZ : QURAN_SCREEN_LAST_SURAH)
            : STORAGE_KEY_LAST_READ;
        const stored = await AsyncStorage.getItem(key);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (!parsed.juzNumber) {
                const juz = getJuzForAyah(parsed.surahNumber, parsed.verseNumber);
                parsed.juzNumber = juz.n;
                parsed.juzName = juz.name;
                parsed.juzArabic = juz.arabic;
            }
            return parsed;
        }
    } catch {
        // Ignore storage read error
    }
    return null;
}

/**
 * Load comprehensive resume reading state (overall, last read Surah, and last read Para/Juz).
 */
export async function getQuranResumeOverview(): Promise<QuranResumeOverview> {
    let overall: QuranLastRead | null = null;
    let surah: QuranLastRead | null = null;
    let juz: QuranLastRead | null = null;

    try {
        const [overallRaw, surahRaw, juzRaw] = await Promise.all([
            AsyncStorage.getItem(QURAN_SCREEN_LAST_READ),
            AsyncStorage.getItem(QURAN_SCREEN_LAST_SURAH),
            AsyncStorage.getItem(QURAN_SCREEN_LAST_JUZ),
        ]);

        if (overallRaw) {
            overall = JSON.parse(overallRaw);
            if (overall && !overall.juzNumber) {
                const j = getJuzForAyah(overall.surahNumber, overall.verseNumber);
                overall.juzNumber = j.n;
                overall.juzName = j.name;
                overall.juzArabic = j.arabic;
            }
        }

        if (surahRaw) {
            surah = JSON.parse(surahRaw);
            if (surah && !surah.juzNumber) {
                const j = getJuzForAyah(surah.surahNumber, surah.verseNumber);
                surah.juzNumber = j.n;
                surah.juzName = j.name;
                surah.juzArabic = j.arabic;
            }
        }

        if (juzRaw) {
            juz = JSON.parse(juzRaw);
            if (juz && !juz.juzNumber) {
                const j = getJuzForAyah(juz.surahNumber, juz.verseNumber);
                juz.juzNumber = j.n;
                juz.juzName = j.name;
                juz.juzArabic = j.arabic;
            }
        }

    } catch {
        // Ignore read error
    }

    return { overall, surah, juz };
}

/**
 * Save the last read position to AsyncStorage (automatically tracking both Surah and Para positions).
 */
export async function saveLastReadPosition(
    surahNumber: number,
    verseNumber: number,
    surahName: string,
    readSource: 'surah' | 'juz' = 'surah',
    origin: QuranReadingOrigin = 'daily'
): Promise<void> {
    try {
        const juz = getJuzForAyah(surahNumber, verseNumber);
        const payload: QuranLastRead = {
            surahNumber,
            verseNumber,
            surahName,
            juzNumber: juz.n,
            juzName: juz.name,
            juzArabic: juz.arabic,
            timestamp: Date.now(),
            readSource,
        };

        const json = JSON.stringify(payload);
        const keys = origin === 'quran'
            ? [QURAN_SCREEN_LAST_READ, readSource === 'juz' ? QURAN_SCREEN_LAST_JUZ : QURAN_SCREEN_LAST_SURAH]
            : [STORAGE_KEY_LAST_READ, readSource === 'juz' ? STORAGE_KEY_LAST_JUZ : STORAGE_KEY_LAST_SURAH];
        await AsyncStorage.multiSet(keys.map(key => [key, json]));
    } catch {
        // Ignore storage write error
    }
}

/**
 * Load all user bookmarks sorted by most recent first.
 */
export async function getAllBookmarks(): Promise<QuranBookmarkItem[]> {
    try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY_BOOKMARKS);
        if (stored) {
            const list: QuranBookmarkItem[] = JSON.parse(stored);
            if (Array.isArray(list)) {
                return list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
            }
        }
    } catch {
        // Ignore read error
    }
    return [];
}

async function getFavoritesKey(): Promise<string> {
    const email = (await AsyncStorage.getItem('userEmail'))?.trim().toLowerCase();
    return `quranFavoriteSurahs_${email || 'guest'}`;
}

async function readFavoriteSurahs(key: string): Promise<number[]> {
    const saved = await AsyncStorage.getItem(key);
    if (!saved) return [];
    try {
        const ids: unknown = JSON.parse(saved);
        return Array.isArray(ids)
            ? [...new Set(ids.filter(id => Number.isInteger(id) && id >= 1 && id <= 114))]
            : [];
    } catch {
        return [];
    }
}

export async function getFavoriteSurahs(): Promise<number[]> {
    return readFavoriteSurahs(await getFavoritesKey());
}

export async function toggleFavoriteSurah(surahNumber: number): Promise<number[]> {
    const key = await getFavoritesKey();
    const current = await readFavoriteSurahs(key);
    const updated = current.includes(surahNumber)
        ? current.filter(id => id !== surahNumber)
        : [surahNumber, ...current];
    await AsyncStorage.setItem(key, JSON.stringify(updated));
    return updated;
}

/**
 * Load the most recent bookmark if any exists.
 */
export async function getMostRecentBookmark(): Promise<QuranBookmarkItem | null> {
    const all = await getAllBookmarks();
    return all.length > 0 ? all[0] : null;
}

/**
 * Add or update a bookmark. Returns updated array of bookmarks.
 */
export async function addBookmark(item: {
    surahNumber: number;
    verseNumber: number;
    surahName: string;
    surahArabic?: string;
    arabicSnippet?: string;
    translationSnippet?: string;
    juzNumber?: number;
    juzName?: string;
}): Promise<QuranBookmarkItem[]> {
    try {
        const current = await getAllBookmarks();
        const id = `${item.surahNumber}:${item.verseNumber}`;
        const filtered = current.filter((b) => b.id !== id);

        const juz = getJuzForAyah(item.surahNumber, item.verseNumber);
        const surahSummary = getSurahList().find((s) => s.id === item.surahNumber);

        const newItem: QuranBookmarkItem = {
            id,
            surahNumber: item.surahNumber,
            verseNumber: item.verseNumber,
            surahName: item.surahName,
            surahArabic: item.surahArabic || surahSummary?.arabic || '',
            arabicSnippet: item.arabicSnippet || '',
            translationSnippet: item.translationSnippet || '',
            juzNumber: item.juzNumber || juz.n,
            juzName: item.juzName || juz.name,
            timestamp: Date.now(),
        };

        const updated = [newItem, ...filtered];
        await AsyncStorage.setItem(STORAGE_KEY_BOOKMARKS, JSON.stringify(updated));
        return updated;
    } catch {
        return [];
    }
}

/**
 * Remove a bookmark by Surah and verse numbers. Returns updated array of bookmarks.
 */
export async function removeBookmark(
    surahNumber: number,
    verseNumber: number
): Promise<QuranBookmarkItem[]> {
    try {
        const current = await getAllBookmarks();
        const id = `${surahNumber}:${verseNumber}`;
        const updated = current.filter((b) => b.id !== id);
        await AsyncStorage.setItem(STORAGE_KEY_BOOKMARKS, JSON.stringify(updated));
        return updated;
    } catch {
        return [];
    }
}

/**
 * Toggle a bookmark: if exists, removes it; otherwise adds it.
 */
export async function toggleBookmark(item: {
    surahNumber: number;
    verseNumber: number;
    surahName: string;
    surahArabic?: string;
    arabicSnippet?: string;
    translationSnippet?: string;
    juzNumber?: number;
    juzName?: string;
}): Promise<{ isBookmarked: boolean; bookmarks: QuranBookmarkItem[] }> {
    const current = await getAllBookmarks();
    const id = `${item.surahNumber}:${item.verseNumber}`;
    const exists = current.some((b) => b.id === id);
    if (exists) {
        const updated = await removeBookmark(item.surahNumber, item.verseNumber);
        return { isBookmarked: false, bookmarks: updated };
    } else {
        const updated = await addBookmark(item);
        return { isBookmarked: true, bookmarks: updated };
    }
}

/**
 * Check if a specific verse is in the bookmarks list.
 */
export function isVerseInBookmarks(
    surahNumber: number,
    verseNumber: number,
    bookmarks: QuranBookmarkItem[]
): boolean {
    const id = `${surahNumber}:${verseNumber}`;
    return bookmarks.some((b) => b.id === id);
}


