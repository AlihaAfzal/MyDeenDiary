import { SurahDetail } from './quranDataService';

const SURAH_LOADERS: Record<number, () => SurahDetail> = {
    1: () => require('../assets/Quran/surahs/1.json'),
    2: () => require('../assets/Quran/surahs/2.json'),
    3: () => require('../assets/Quran/surahs/3.json'),
    4: () => require('../assets/Quran/surahs/4.json'),
    5: () => require('../assets/Quran/surahs/5.json'),
    6: () => require('../assets/Quran/surahs/6.json'),
    7: () => require('../assets/Quran/surahs/7.json'),
    8: () => require('../assets/Quran/surahs/8.json'),
    9: () => require('../assets/Quran/surahs/9.json'),
    10: () => require('../assets/Quran/surahs/10.json'),
    11: () => require('../assets/Quran/surahs/11.json'),
    12: () => require('../assets/Quran/surahs/12.json'),
    13: () => require('../assets/Quran/surahs/13.json'),
    14: () => require('../assets/Quran/surahs/14.json'),
    15: () => require('../assets/Quran/surahs/15.json'),
    16: () => require('../assets/Quran/surahs/16.json'),
    17: () => require('../assets/Quran/surahs/17.json'),
    18: () => require('../assets/Quran/surahs/18.json'),
    19: () => require('../assets/Quran/surahs/19.json'),
    20: () => require('../assets/Quran/surahs/20.json'),
    21: () => require('../assets/Quran/surahs/21.json'),
    22: () => require('../assets/Quran/surahs/22.json'),
    23: () => require('../assets/Quran/surahs/23.json'),
    24: () => require('../assets/Quran/surahs/24.json'),
    25: () => require('../assets/Quran/surahs/25.json'),
    26: () => require('../assets/Quran/surahs/26.json'),
    27: () => require('../assets/Quran/surahs/27.json'),
    28: () => require('../assets/Quran/surahs/28.json'),
    29: () => require('../assets/Quran/surahs/29.json'),
    30: () => require('../assets/Quran/surahs/30.json'),
    31: () => require('../assets/Quran/surahs/31.json'),
    32: () => require('../assets/Quran/surahs/32.json'),
    33: () => require('../assets/Quran/surahs/33.json'),
    34: () => require('../assets/Quran/surahs/34.json'),
    35: () => require('../assets/Quran/surahs/35.json'),
    36: () => require('../assets/Quran/surahs/36.json'),
    37: () => require('../assets/Quran/surahs/37.json'),
    38: () => require('../assets/Quran/surahs/38.json'),
    39: () => require('../assets/Quran/surahs/39.json'),
    40: () => require('../assets/Quran/surahs/40.json'),
    41: () => require('../assets/Quran/surahs/41.json'),
    42: () => require('../assets/Quran/surahs/42.json'),
    43: () => require('../assets/Quran/surahs/43.json'),
    44: () => require('../assets/Quran/surahs/44.json'),
    45: () => require('../assets/Quran/surahs/45.json'),
    46: () => require('../assets/Quran/surahs/46.json'),
    47: () => require('../assets/Quran/surahs/47.json'),
    48: () => require('../assets/Quran/surahs/48.json'),
    49: () => require('../assets/Quran/surahs/49.json'),
    50: () => require('../assets/Quran/surahs/50.json'),
    51: () => require('../assets/Quran/surahs/51.json'),
    52: () => require('../assets/Quran/surahs/52.json'),
    53: () => require('../assets/Quran/surahs/53.json'),
    54: () => require('../assets/Quran/surahs/54.json'),
    55: () => require('../assets/Quran/surahs/55.json'),
    56: () => require('../assets/Quran/surahs/56.json'),
    57: () => require('../assets/Quran/surahs/57.json'),
    58: () => require('../assets/Quran/surahs/58.json'),
    59: () => require('../assets/Quran/surahs/59.json'),
    60: () => require('../assets/Quran/surahs/60.json'),
    61: () => require('../assets/Quran/surahs/61.json'),
    62: () => require('../assets/Quran/surahs/62.json'),
    63: () => require('../assets/Quran/surahs/63.json'),
    64: () => require('../assets/Quran/surahs/64.json'),
    65: () => require('../assets/Quran/surahs/65.json'),
    66: () => require('../assets/Quran/surahs/66.json'),
    67: () => require('../assets/Quran/surahs/67.json'),
    68: () => require('../assets/Quran/surahs/68.json'),
    69: () => require('../assets/Quran/surahs/69.json'),
    70: () => require('../assets/Quran/surahs/70.json'),
    71: () => require('../assets/Quran/surahs/71.json'),
    72: () => require('../assets/Quran/surahs/72.json'),
    73: () => require('../assets/Quran/surahs/73.json'),
    74: () => require('../assets/Quran/surahs/74.json'),
    75: () => require('../assets/Quran/surahs/75.json'),
    76: () => require('../assets/Quran/surahs/76.json'),
    77: () => require('../assets/Quran/surahs/77.json'),
    78: () => require('../assets/Quran/surahs/78.json'),
    79: () => require('../assets/Quran/surahs/79.json'),
    80: () => require('../assets/Quran/surahs/80.json'),
    81: () => require('../assets/Quran/surahs/81.json'),
    82: () => require('../assets/Quran/surahs/82.json'),
    83: () => require('../assets/Quran/surahs/83.json'),
    84: () => require('../assets/Quran/surahs/84.json'),
    85: () => require('../assets/Quran/surahs/85.json'),
    86: () => require('../assets/Quran/surahs/86.json'),
    87: () => require('../assets/Quran/surahs/87.json'),
    88: () => require('../assets/Quran/surahs/88.json'),
    89: () => require('../assets/Quran/surahs/89.json'),
    90: () => require('../assets/Quran/surahs/90.json'),
    91: () => require('../assets/Quran/surahs/91.json'),
    92: () => require('../assets/Quran/surahs/92.json'),
    93: () => require('../assets/Quran/surahs/93.json'),
    94: () => require('../assets/Quran/surahs/94.json'),
    95: () => require('../assets/Quran/surahs/95.json'),
    96: () => require('../assets/Quran/surahs/96.json'),
    97: () => require('../assets/Quran/surahs/97.json'),
    98: () => require('../assets/Quran/surahs/98.json'),
    99: () => require('../assets/Quran/surahs/99.json'),
    100: () => require('../assets/Quran/surahs/100.json'),
    101: () => require('../assets/Quran/surahs/101.json'),
    102: () => require('../assets/Quran/surahs/102.json'),
    103: () => require('../assets/Quran/surahs/103.json'),
    104: () => require('../assets/Quran/surahs/104.json'),
    105: () => require('../assets/Quran/surahs/105.json'),
    106: () => require('../assets/Quran/surahs/106.json'),
    107: () => require('../assets/Quran/surahs/107.json'),
    108: () => require('../assets/Quran/surahs/108.json'),
    109: () => require('../assets/Quran/surahs/109.json'),
    110: () => require('../assets/Quran/surahs/110.json'),
    111: () => require('../assets/Quran/surahs/111.json'),
    112: () => require('../assets/Quran/surahs/112.json'),
    113: () => require('../assets/Quran/surahs/113.json'),
    114: () => require('../assets/Quran/surahs/114.json'),
};

const COMBINING_MARKS = '[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]';
const ARABIC_LETTERS = '[\\u0620-\\u064A\\u066E-\\u06D3\\u06D5\\u0640\\u200D]';
const MEDIAL_YAA_REGEX = new RegExp(
    `([\\u0649\\u06CC])(?=${COMBINING_MARKS}*${ARABIC_LETTERS})`,
    'g'
);

/**
 * Normalizes medial and initial Arabic Yaa characters (\u0649 Alef Maksura and \u06CC Farsi Yeh)
 * to dual-joining Arabic Yeh (\u064A) whenever followed by an Arabic letter,
 * while preserving true word-final Alif Maksura (\u0649) at the end of words like مُوسَىٰ.
 */
export function normalizeQuranArabicText(text: string): string {
    if (!text) return text;
    return text.replace(MEDIAL_YAA_REGEX, '\u064A');
}

const surahCache = new Map<number, SurahDetail>();

export function getSurahDetailFromLoader(surahNumber: number): SurahDetail | null {
    if (surahCache.has(surahNumber)) {
        return surahCache.get(surahNumber)!;
    }
    const loader = SURAH_LOADERS[surahNumber];
    if (!loader) return null;
    try {
        const raw = loader();
        const normalizedDetail: SurahDetail = {
            ...raw,
            ayahs: raw.ayahs.map((ayah) => ({
                ...ayah,
                ar: normalizeQuranArabicText(ayah.ar),
            })),
        };
        surahCache.set(surahNumber, normalizedDetail);
        return normalizedDetail;
    } catch {
        return null;
    }
}

export function clearSurahCache(): void {
    surahCache.clear();
}
