type SurahTajweedMap = Record<string, string>;

const TAJWEED_LOADERS: Record<number, () => SurahTajweedMap> = {
    1: () => require('../assets/Quran/tajweed/1.json'),
    2: () => require('../assets/Quran/tajweed/2.json'),
    3: () => require('../assets/Quran/tajweed/3.json'),
    4: () => require('../assets/Quran/tajweed/4.json'),
    5: () => require('../assets/Quran/tajweed/5.json'),
    6: () => require('../assets/Quran/tajweed/6.json'),
    7: () => require('../assets/Quran/tajweed/7.json'),
    8: () => require('../assets/Quran/tajweed/8.json'),
    9: () => require('../assets/Quran/tajweed/9.json'),
    10: () => require('../assets/Quran/tajweed/10.json'),
    11: () => require('../assets/Quran/tajweed/11.json'),
    12: () => require('../assets/Quran/tajweed/12.json'),
    13: () => require('../assets/Quran/tajweed/13.json'),
    14: () => require('../assets/Quran/tajweed/14.json'),
    15: () => require('../assets/Quran/tajweed/15.json'),
    16: () => require('../assets/Quran/tajweed/16.json'),
    17: () => require('../assets/Quran/tajweed/17.json'),
    18: () => require('../assets/Quran/tajweed/18.json'),
    19: () => require('../assets/Quran/tajweed/19.json'),
    20: () => require('../assets/Quran/tajweed/20.json'),
    21: () => require('../assets/Quran/tajweed/21.json'),
    22: () => require('../assets/Quran/tajweed/22.json'),
    23: () => require('../assets/Quran/tajweed/23.json'),
    24: () => require('../assets/Quran/tajweed/24.json'),
    25: () => require('../assets/Quran/tajweed/25.json'),
    26: () => require('../assets/Quran/tajweed/26.json'),
    27: () => require('../assets/Quran/tajweed/27.json'),
    28: () => require('../assets/Quran/tajweed/28.json'),
    29: () => require('../assets/Quran/tajweed/29.json'),
    30: () => require('../assets/Quran/tajweed/30.json'),
    31: () => require('../assets/Quran/tajweed/31.json'),
    32: () => require('../assets/Quran/tajweed/32.json'),
    33: () => require('../assets/Quran/tajweed/33.json'),
    34: () => require('../assets/Quran/tajweed/34.json'),
    35: () => require('../assets/Quran/tajweed/35.json'),
    36: () => require('../assets/Quran/tajweed/36.json'),
    37: () => require('../assets/Quran/tajweed/37.json'),
    38: () => require('../assets/Quran/tajweed/38.json'),
    39: () => require('../assets/Quran/tajweed/39.json'),
    40: () => require('../assets/Quran/tajweed/40.json'),
    41: () => require('../assets/Quran/tajweed/41.json'),
    42: () => require('../assets/Quran/tajweed/42.json'),
    43: () => require('../assets/Quran/tajweed/43.json'),
    44: () => require('../assets/Quran/tajweed/44.json'),
    45: () => require('../assets/Quran/tajweed/45.json'),
    46: () => require('../assets/Quran/tajweed/46.json'),
    47: () => require('../assets/Quran/tajweed/47.json'),
    48: () => require('../assets/Quran/tajweed/48.json'),
    49: () => require('../assets/Quran/tajweed/49.json'),
    50: () => require('../assets/Quran/tajweed/50.json'),
    51: () => require('../assets/Quran/tajweed/51.json'),
    52: () => require('../assets/Quran/tajweed/52.json'),
    53: () => require('../assets/Quran/tajweed/53.json'),
    54: () => require('../assets/Quran/tajweed/54.json'),
    55: () => require('../assets/Quran/tajweed/55.json'),
    56: () => require('../assets/Quran/tajweed/56.json'),
    57: () => require('../assets/Quran/tajweed/57.json'),
    58: () => require('../assets/Quran/tajweed/58.json'),
    59: () => require('../assets/Quran/tajweed/59.json'),
    60: () => require('../assets/Quran/tajweed/60.json'),
    61: () => require('../assets/Quran/tajweed/61.json'),
    62: () => require('../assets/Quran/tajweed/62.json'),
    63: () => require('../assets/Quran/tajweed/63.json'),
    64: () => require('../assets/Quran/tajweed/64.json'),
    65: () => require('../assets/Quran/tajweed/65.json'),
    66: () => require('../assets/Quran/tajweed/66.json'),
    67: () => require('../assets/Quran/tajweed/67.json'),
    68: () => require('../assets/Quran/tajweed/68.json'),
    69: () => require('../assets/Quran/tajweed/69.json'),
    70: () => require('../assets/Quran/tajweed/70.json'),
    71: () => require('../assets/Quran/tajweed/71.json'),
    72: () => require('../assets/Quran/tajweed/72.json'),
    73: () => require('../assets/Quran/tajweed/73.json'),
    74: () => require('../assets/Quran/tajweed/74.json'),
    75: () => require('../assets/Quran/tajweed/75.json'),
    76: () => require('../assets/Quran/tajweed/76.json'),
    77: () => require('../assets/Quran/tajweed/77.json'),
    78: () => require('../assets/Quran/tajweed/78.json'),
    79: () => require('../assets/Quran/tajweed/79.json'),
    80: () => require('../assets/Quran/tajweed/80.json'),
    81: () => require('../assets/Quran/tajweed/81.json'),
    82: () => require('../assets/Quran/tajweed/82.json'),
    83: () => require('../assets/Quran/tajweed/83.json'),
    84: () => require('../assets/Quran/tajweed/84.json'),
    85: () => require('../assets/Quran/tajweed/85.json'),
    86: () => require('../assets/Quran/tajweed/86.json'),
    87: () => require('../assets/Quran/tajweed/87.json'),
    88: () => require('../assets/Quran/tajweed/88.json'),
    89: () => require('../assets/Quran/tajweed/89.json'),
    90: () => require('../assets/Quran/tajweed/90.json'),
    91: () => require('../assets/Quran/tajweed/91.json'),
    92: () => require('../assets/Quran/tajweed/92.json'),
    93: () => require('../assets/Quran/tajweed/93.json'),
    94: () => require('../assets/Quran/tajweed/94.json'),
    95: () => require('../assets/Quran/tajweed/95.json'),
    96: () => require('../assets/Quran/tajweed/96.json'),
    97: () => require('../assets/Quran/tajweed/97.json'),
    98: () => require('../assets/Quran/tajweed/98.json'),
    99: () => require('../assets/Quran/tajweed/99.json'),
    100: () => require('../assets/Quran/tajweed/100.json'),
    101: () => require('../assets/Quran/tajweed/101.json'),
    102: () => require('../assets/Quran/tajweed/102.json'),
    103: () => require('../assets/Quran/tajweed/103.json'),
    104: () => require('../assets/Quran/tajweed/104.json'),
    105: () => require('../assets/Quran/tajweed/105.json'),
    106: () => require('../assets/Quran/tajweed/106.json'),
    107: () => require('../assets/Quran/tajweed/107.json'),
    108: () => require('../assets/Quran/tajweed/108.json'),
    109: () => require('../assets/Quran/tajweed/109.json'),
    110: () => require('../assets/Quran/tajweed/110.json'),
    111: () => require('../assets/Quran/tajweed/111.json'),
    112: () => require('../assets/Quran/tajweed/112.json'),
    113: () => require('../assets/Quran/tajweed/113.json'),
    114: () => require('../assets/Quran/tajweed/114.json'),
};

const surahCache = new Map<number, SurahTajweedMap>();

export function getSurahTajweedMap(surahId: number): SurahTajweedMap | null {
    if (surahCache.has(surahId)) {
        return surahCache.get(surahId)!;
    }
    const loader = TAJWEED_LOADERS[surahId];
    if (!loader) return null;
    try {
        const data = loader();
        surahCache.set(surahId, data);
        return data;
    } catch {
        return null;
    }
}

export function getTajweedVerse(surahId: number, ayahNumber: number): string | null {
    const map = getSurahTajweedMap(surahId);
    return map ? map[String(ayahNumber)] || null : null;
}

export function clearTajweedCache(): void {
    surahCache.clear();
}
