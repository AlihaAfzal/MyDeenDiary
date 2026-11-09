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

const STORAGE_KEY_SETTINGS = '@quran_reader_settings';
const STORAGE_KEY_LAST_READ = '@quran_last_read';
const STORAGE_KEY_LAST_SURAH = '@quran_last_read_surah';
const STORAGE_KEY_LAST_JUZ = '@quran_last_read_juz';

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
export async function getLastReadPosition(): Promise<QuranLastRead | null> {
    try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY_LAST_READ);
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
            AsyncStorage.getItem(STORAGE_KEY_LAST_READ),
            AsyncStorage.getItem(STORAGE_KEY_LAST_SURAH),
            AsyncStorage.getItem(STORAGE_KEY_LAST_JUZ),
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

        // Graceful fallbacks so user always has both options available
        if (overall) {
            if (!surah) surah = overall;
            if (!juz) juz = overall;
        } else if (surah) {
            overall = surah;
            if (!juz) juz = surah;
        } else if (juz) {
            overall = juz;
            if (!surah) surah = juz;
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
    readSource: 'surah' | 'juz' = 'surah'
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
        const writes: Promise<void>[] = [
            AsyncStorage.setItem(STORAGE_KEY_LAST_READ, json),
        ];

        if (readSource === 'juz') {
            writes.push(AsyncStorage.setItem(STORAGE_KEY_LAST_JUZ, json));
        } else {
            writes.push(AsyncStorage.setItem(STORAGE_KEY_LAST_SURAH, json));
        }

        await Promise.all(writes);
    } catch {
        // Ignore storage write error
    }
}

