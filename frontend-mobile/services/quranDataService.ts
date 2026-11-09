import AsyncStorage from '@react-native-async-storage/async-storage';
import quranMetaRaw from '../data/quranMeta.json';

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
}

export interface AyahItem {
    n: number;
    ar: string;
    ur: string;
    en: string;
}

export interface SurahDetail extends SurahSummary {
    ayahs: AyahItem[];
}

export type QuranViewMode = 'card' | 'urdu_only' | 'arabic_only';
export type QuranTextStyle = 'indopak' | 'uthmani';

export interface QuranReaderSettings {
    viewMode: QuranViewMode;
    textStyle: QuranTextStyle;
    fontSize: number; // default 24
    showArabic: boolean;
    showUrdu: boolean;
    showEnglish: boolean;
}

export interface QuranLastRead {
    surahNumber: number;
    verseNumber: number;
    surahName: string;
    timestamp: number;
}

const STORAGE_KEY_SETTINGS = '@quran_reader_settings';
const STORAGE_KEY_LAST_READ = '@quran_last_read';

export const DEFAULT_QURAN_SETTINGS: QuranReaderSettings = {
    viewMode: 'card',
    textStyle: 'indopak',
    fontSize: 24,
    showArabic: true,
    showUrdu: true,
    showEnglish: true,
};

// Cached full data
let cachedFullQuran: { surahs: SurahDetail[]; juz: any[] } | null = null;

function loadFullQuran(): { surahs: SurahDetail[]; juz: any[] } {
    if (!cachedFullQuran) {
        // Lazy-require the full 3.7MB bundle only when a Surah reading view is opened
        const fullData = require('../data/quranData.json');
        cachedFullQuran = fullData;
    }
    return cachedFullQuran!;
}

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
    return quranMetaRaw.juz as JuzItem[];
}

/**
 * Returns a specific Surah with all its authentic verses, Urdu translation, and English translation.
 */
export function getSurahDetail(surahNumber: number): SurahDetail | null {
    const full = loadFullQuran();
    const found = full.surahs.find((s) => s.id === surahNumber);
    return found || null;
}

/**
 * Load saved reader settings from AsyncStorage with fallback to defaults.
 */
export async function getQuranSettings(): Promise<QuranReaderSettings> {
    try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY_SETTINGS);
        if (stored) {
            const parsed = JSON.parse(stored);
            return { ...DEFAULT_QURAN_SETTINGS, ...parsed };
        }
    } catch {
        // Ignore storage read error
    }
    return DEFAULT_QURAN_SETTINGS;
}

/**
 * Save reader settings to AsyncStorage.
 */
export async function saveQuranSettings(settings: QuranReaderSettings): Promise<void> {
    try {
        await AsyncStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch {
        // Ignore storage write error
    }
}

/**
 * Load the last read position from AsyncStorage.
 */
export async function getLastReadPosition(): Promise<QuranLastRead | null> {
    try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY_LAST_READ);
        if (stored) {
            return JSON.parse(stored);
        }
    } catch {
        // Ignore storage read error
    }
    return null;
}

/**
 * Save the last read position to AsyncStorage.
 */
export async function saveLastReadPosition(
    surahNumber: number,
    verseNumber: number,
    surahName: string
): Promise<void> {
    try {
        const payload: QuranLastRead = {
            surahNumber,
            verseNumber,
            surahName,
            timestamp: Date.now(),
        };
        await AsyncStorage.setItem(STORAGE_KEY_LAST_READ, JSON.stringify(payload));
    } catch {
        // Ignore storage write error
    }
}

