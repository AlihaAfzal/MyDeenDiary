import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { TextStyle, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ArabicScript = 'indopak' | 'madani';
export type ArabicSize = 'small' | 'medium' | 'large';

export type ArabicFontOption = 'NooreHira' | 'PDMS_Saleem_Quran' | 'AmiriQuran' | 'ScheherazadeNew';
export type UrduFontOption = 'Nafees' | 'Dubai-W23' | 'Jameel_Noori_Nastaleeq' | 'MehrNastaleeq' | 'NotoNastaliqUrdu';

export interface CuratedFontItem {
    id: string;
    nameEn: string;
    nameUr: string;
    sampleText: string;
    fontFamily: string;
}

export const ARABIC_CURATED_FONTS: CuratedFontItem[] = [
    {
        id: 'PDMS_Saleem_Quran',
        nameEn: 'PDMS Saleem',
        nameUr: 'سلیم قرآن',
        sampleText: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
        fontFamily: 'PDMS_Saleem_Quran',
    },
    {
        id: 'NooreHira',
        nameEn: 'NooreHira',
        nameUr: 'نور حرا',
        sampleText: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
        fontFamily: 'NooreHira',
    },
    {
        id: 'AmiriQuran',
        nameEn: 'Amiri Quran',
        nameUr: 'امیری قرآن',
        sampleText: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
        fontFamily: 'AmiriQuran',
    },
    {
        id: 'ScheherazadeNew',
        nameEn: 'Scheherazade New',
        nameUr: 'شہرزاد نسخ',
        sampleText: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
        fontFamily: 'ScheherazadeNew',
    },
];

export const URDU_CURATED_FONTS: CuratedFontItem[] = [
    {
        id: 'Nafees',
        nameEn: 'Nafees Nastaliq',
        nameUr: 'نفیس نستعلیق',
        sampleText: 'اے ہمارے رب! ہمیں دنیا و آخرت میں بھلائی عطا فرما۔',
        fontFamily: 'Nafees',
    },
    {
        id: 'Dubai-W23',
        nameEn: 'Dubai (Modern)',
        nameUr: 'دبئی فانٹ',
        sampleText: 'اے ہمارے رب! ہمیں دنیا و آخرت میں بھلائی عطا فرما۔',
        fontFamily: 'Dubai-W23',
    },
    {
        id: 'Jameel_Noori_Nastaleeq',
        nameEn: 'Jameel Noori',
        nameUr: 'جمیل نوری نستعلیق',
        sampleText: 'اے ہمارے رب! ہمیں دنیا و آخرت میں بھلائی عطا فرما۔',
        fontFamily: 'Jameel_Noori_Nastaleeq',
    },
    {
        id: 'MehrNastaleeq',
        nameEn: 'Mehr Nastaliq',
        nameUr: 'مہر نستعلیق',
        sampleText: 'اے ہمارے رب! ہمیں دنیا و آخرت میں بھلائی عطا فرما۔',
        fontFamily: 'MehrNastaleeq',
    },
    {
        id: 'NotoNastaliqUrdu',
        nameEn: 'Noto Nastaliq',
        nameUr: 'نوتو نستعلیق اردو',
        sampleText: 'اے ہمارے رب! ہمیں دنیا و آخرت میں بھلائی عطا فرما۔',
        fontFamily: 'NotoNastaliqUrdu',
    },
];

export const COLOR_PALETTE = [
    { id: 'default', label: 'Default', colorHex: 'default' },
    { id: 'emerald', label: 'Emerald', colorHex: '#0D5C3A' },
    { id: 'gold', label: 'Gold Amber', colorHex: '#B45309' },
    { id: 'charcoal', label: 'Charcoal', colorHex: '#1F2937' },
    { id: 'navy', label: 'Royal Blue', colorHex: '#1E3A8A' },
    { id: 'crimson', label: 'Deep Crimson', colorHex: '#831843' },
    { id: 'white', label: 'Pure White', colorHex: '#FFFFFF' },
];

export interface ArabicContextType {
    // Curated font preferences
    arabicFont: ArabicFontOption;
    setArabicFont: (font: ArabicFontOption) => Promise<void>;
    urduFont: UrduFontOption;
    setUrduFont: (font: UrduFontOption) => Promise<void>;

    // Precise font sizes (16 to 40)
    arabicFontSize: number;
    setArabicFontSize: (size: number) => Promise<void>;
    urduFontSize: number;
    setUrduFontSize: (size: number) => Promise<void>;

    // Custom text colors
    arabicColor: string;
    setArabicColor: (color: string) => Promise<void>;
    urduColor: string;
    setUrduColor: (color: string) => Promise<void>;

    // Helpers
    getArabicStyle: (customFactor?: number, overrideColor?: string) => TextStyle;
    getUrduStyle: (options?: { isMultiLine?: boolean; customFactor?: number; tightPadding?: boolean; overrideColor?: string }) => TextStyle;

    // Backward compatibility
    arabicScript: ArabicScript;
    setArabicScript: (script: ArabicScript) => Promise<void>;
    arabicSize: ArabicSize;
    setArabicSize: (size: ArabicSize) => Promise<void>;
    urduSize: ArabicSize;
    setUrduSize: (size: ArabicSize) => Promise<void>;
    fontFamily: string;
    fontSize: number;
    lineHeight: number;
}

export const STORAGE_KEY_ARABIC_SCRIPT = 'userPref_arabicScript';
export const STORAGE_KEY_ARABIC_SIZE = 'userPref_arabicSize';
export const STORAGE_KEY_URDU_SIZE = 'userPref_urduSize';

export const STORAGE_KEY_ARABIC_FONT = 'userPref_arabicFontFamily';
export const STORAGE_KEY_URDU_FONT = 'userPref_urduFontFamily';
export const STORAGE_KEY_ARABIC_FONT_SIZE = 'userPref_arabicFontSizeVal';
export const STORAGE_KEY_URDU_FONT_SIZE = 'userPref_urduFontSizeVal';
export const STORAGE_KEY_ARABIC_COLOR = 'userPref_arabicTextColor';
export const STORAGE_KEY_URDU_COLOR = 'userPref_urduTextColor';

const SCRIPT_FONT_MAP: Record<ArabicScript, ArabicFontOption> = {
    indopak: 'PDMS_Saleem_Quran',
    madani: 'NooreHira',
};

const ArabicContext = createContext<ArabicContextType>({
    arabicFont: 'PDMS_Saleem_Quran',
    setArabicFont: async () => {},
    urduFont: 'Nafees',
    setUrduFont: async () => {},
    arabicFontSize: 30,
    setArabicFontSize: async () => {},
    urduFontSize: 20,
    setUrduFontSize: async () => {},
    arabicColor: 'default',
    setArabicColor: async () => {},
    urduColor: 'default',
    setUrduColor: async () => {},
    getArabicStyle: () => ({}),
    getUrduStyle: () => ({}),
    arabicScript: 'indopak',
    setArabicScript: async () => {},
    arabicSize: 'medium',
    setArabicSize: async () => {},
    urduSize: 'medium',
    setUrduSize: async () => {},
    fontFamily: 'PDMS_Saleem_Quran',
    fontSize: 30,
    lineHeight: 54,
});

export const ArabicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // Curated Fonts
    const [arabicFont, setArabicFontState] = useState<ArabicFontOption>('PDMS_Saleem_Quran');
    const [urduFont, setUrduFontState] = useState<UrduFontOption>('Nafees');

    // Font Sizes (16 to 40)
    const [arabicFontSize, setArabicFontSizeState] = useState<number>(30);
    const [urduFontSize, setUrduFontSizeState] = useState<number>(20);

    // Text Colors
    const [arabicColor, setArabicColorState] = useState<string>('default');
    const [urduColor, setUrduColorState] = useState<string>('default');

    // Legacy State
    const [arabicScript, setScriptState] = useState<ArabicScript>('indopak');
    const [arabicSize, setSizeState] = useState<ArabicSize>('medium');
    const [urduSize, setUrduSizeState] = useState<ArabicSize>('medium');

    useEffect(() => {
        const loadTypographySettings = async () => {
            try {
                // Curated Font Family
                const savedArabicFont = await AsyncStorage.getItem(STORAGE_KEY_ARABIC_FONT);
                if (savedArabicFont) {
                    if (savedArabicFont === 'Dubai-W23') {
                        setArabicFontState('PDMS_Saleem_Quran');
                        await AsyncStorage.setItem(STORAGE_KEY_ARABIC_FONT, 'PDMS_Saleem_Quran');
                    } else {
                        setArabicFontState(savedArabicFont as ArabicFontOption);
                    }
                }
                const savedUrduFont = await AsyncStorage.getItem(STORAGE_KEY_URDU_FONT);
                if (savedUrduFont) {
                    setUrduFontState(savedUrduFont as UrduFontOption);
                }

                // Font Sizes
                const savedArabicSizeVal = await AsyncStorage.getItem(STORAGE_KEY_ARABIC_FONT_SIZE);
                if (savedArabicSizeVal) {
                    const parsed = parseInt(savedArabicSizeVal, 10);
                    if (!isNaN(parsed) && parsed >= 16 && parsed <= 40) {
                        setArabicFontSizeState(parsed);
                    }
                }
                const savedUrduSizeVal = await AsyncStorage.getItem(STORAGE_KEY_URDU_FONT_SIZE);
                if (savedUrduSizeVal) {
                    const parsed = parseInt(savedUrduSizeVal, 10);
                    if (!isNaN(parsed) && parsed >= 16 && parsed <= 40) {
                        setUrduFontSizeState(parsed);
                    }
                }

                // Text Colors
                const savedArabicColor = await AsyncStorage.getItem(STORAGE_KEY_ARABIC_COLOR);
                if (savedArabicColor) {
                    setArabicColorState(savedArabicColor);
                }
                const savedUrduColor = await AsyncStorage.getItem(STORAGE_KEY_URDU_COLOR);
                if (savedUrduColor) {
                    setUrduColorState(savedUrduColor);
                }

                // Legacy values
                const savedScript = await AsyncStorage.getItem(STORAGE_KEY_ARABIC_SCRIPT);
                if (savedScript === 'indopak' || savedScript === 'madani') {
                    setScriptState(savedScript);
                }
                const savedSize = await AsyncStorage.getItem(STORAGE_KEY_ARABIC_SIZE);
                if (savedSize === 'small' || savedSize === 'medium' || savedSize === 'large') {
                    setSizeState(savedSize);
                }
                const savedUrdu = await AsyncStorage.getItem(STORAGE_KEY_URDU_SIZE);
                if (savedUrdu === 'small' || savedUrdu === 'medium' || savedUrdu === 'large') {
                    setUrduSizeState(savedUrdu);
                }
            } catch {
                // Non-blocking fallback
            }
        };
        loadTypographySettings();
    }, []);

    const setArabicFont = async (font: ArabicFontOption) => {
        setArabicFontState(font);
        const targetScript: ArabicScript = font === 'PDMS_Saleem_Quran' ? 'indopak' : 'madani';
        setScriptState(targetScript);
        await AsyncStorage.setItem(STORAGE_KEY_ARABIC_FONT, font).catch(() => {});
        await AsyncStorage.setItem(STORAGE_KEY_ARABIC_SCRIPT, targetScript).catch(() => {});
        try {
            const raw = await AsyncStorage.getItem('@quran_reader_settings');
            const parsed = raw ? JSON.parse(raw) : {};
            parsed.textStyle = targetScript === 'indopak' ? 'indopak' : 'uthmani';
            await AsyncStorage.setItem('@quran_reader_settings', JSON.stringify(parsed));
        } catch {}
    };

    const setUrduFont = async (font: UrduFontOption) => {
        setUrduFontState(font);
        await AsyncStorage.setItem(STORAGE_KEY_URDU_FONT, font).catch(() => {});
    };

    const setArabicFontSize = async (size: number) => {
        const clamped = Math.min(40, Math.max(16, size));
        setArabicFontSizeState(clamped);
        await AsyncStorage.setItem(STORAGE_KEY_ARABIC_FONT_SIZE, clamped.toString()).catch(() => {});
        try {
            const raw = await AsyncStorage.getItem('@quran_reader_settings');
            const parsed = raw ? JSON.parse(raw) : {};
            parsed.fontSize = clamped;
            await AsyncStorage.setItem('@quran_reader_settings', JSON.stringify(parsed));
        } catch {}
    };

    const setUrduFontSize = async (size: number) => {
        const clamped = Math.min(40, Math.max(16, size));
        setUrduFontSizeState(clamped);
        await AsyncStorage.setItem(STORAGE_KEY_URDU_FONT_SIZE, clamped.toString()).catch(() => {});
    };

    const setArabicColor = async (color: string) => {
        setArabicColorState(color);
        await AsyncStorage.setItem(STORAGE_KEY_ARABIC_COLOR, color).catch(() => {});
    };

    const setUrduColor = async (color: string) => {
        setUrduColorState(color);
        await AsyncStorage.setItem(STORAGE_KEY_URDU_COLOR, color).catch(() => {});
    };

    // Legacy setters
    const setArabicScript = async (script: ArabicScript) => {
        setScriptState(script);
        const mapped = SCRIPT_FONT_MAP[script];
        setArabicFontState(mapped);
        await AsyncStorage.setItem(STORAGE_KEY_ARABIC_SCRIPT, script).catch(() => {});
        await AsyncStorage.setItem(STORAGE_KEY_ARABIC_FONT, mapped).catch(() => {});
        try {
            const raw = await AsyncStorage.getItem('@quran_reader_settings');
            const parsed = raw ? JSON.parse(raw) : {};
            parsed.textStyle = script === 'indopak' ? 'indopak' : 'uthmani';
            await AsyncStorage.setItem('@quran_reader_settings', JSON.stringify(parsed));
        } catch {}
    };

    const setArabicSize = async (size: ArabicSize) => {
        setSizeState(size);
        const num = size === 'small' ? 24 : size === 'medium' ? 30 : 38;
        setArabicFontSizeState(num);
        await AsyncStorage.setItem(STORAGE_KEY_ARABIC_SIZE, size).catch(() => {});
        await AsyncStorage.setItem(STORAGE_KEY_ARABIC_FONT_SIZE, num.toString()).catch(() => {});
    };

    const setUrduSize = async (size: ArabicSize) => {
        setUrduSizeState(size);
        const num = size === 'small' ? 16 : size === 'medium' ? 20 : 26;
        setUrduFontSizeState(num);
        await AsyncStorage.setItem(STORAGE_KEY_URDU_SIZE, size).catch(() => {});
        await AsyncStorage.setItem(STORAGE_KEY_URDU_FONT_SIZE, num.toString()).catch(() => {});
    };

    const getArabicStyle = useCallback((customFactor: number = 1, overrideColor?: string): TextStyle => {
        const adjustedFontSize = Math.round(arabicFontSize * customFactor);
        const adjustedLineHeight = Math.round(arabicFontSize * 1.8 * customFactor);
        const resolvedColor = overrideColor || (arabicColor !== 'default' ? arabicColor : undefined);

        const styleObj: TextStyle = {
            fontFamily: arabicFont,
            fontSize: adjustedFontSize,
            lineHeight: adjustedLineHeight,
            paddingVertical: 10,
            textAlign: 'right',
            writingDirection: 'rtl',
            ...(Platform.OS === 'android' ? { includeFontPadding: false } : {}),
            ...(resolvedColor ? { color: resolvedColor } : {}),
        };

        return styleObj;
    }, [arabicFont, arabicFontSize, arabicColor]);

    const getUrduStyle = useCallback((options?: { isMultiLine?: boolean; customFactor?: number; tightPadding?: boolean; overrideColor?: string }): TextStyle => {
        const factor = options?.customFactor ?? 1;
        const targetSize = Math.round(urduFontSize * factor);
        const computedLineHeight = Math.round(urduFontSize * 1.4 * factor);
        const resolvedColor = options?.overrideColor || (urduColor !== 'default' ? urduColor : undefined);

        const styleObj: TextStyle = {
            fontFamily: urduFont,
            fontSize: targetSize,
            lineHeight: computedLineHeight,
            textAlign: 'right',
            writingDirection: 'rtl',
            includeFontPadding: false,
            ...(options?.tightPadding !== false ? { paddingVertical: 2 } : {}),
            ...(resolvedColor ? { color: resolvedColor } : {}),
        };

        return styleObj;
    }, [urduFont, urduFontSize, urduColor]);

    const contextValue = useMemo(() => ({
        arabicFont,
        setArabicFont,
        urduFont,
        setUrduFont,
        arabicFontSize,
        setArabicFontSize,
        urduFontSize,
        setUrduFontSize,
        arabicColor,
        setArabicColor,
        urduColor,
        setUrduColor,
        getArabicStyle,
        getUrduStyle,
        arabicScript,
        setArabicScript,
        arabicSize,
        setArabicSize,
        urduSize,
        setUrduSize,
        fontFamily: arabicFont,
        fontSize: arabicFontSize,
        lineHeight: Math.round(arabicFontSize * 1.8),
    }), [
        arabicFont,
        urduFont,
        arabicFontSize,
        urduFontSize,
        arabicColor,
        urduColor,
        getArabicStyle,
        getUrduStyle,
        arabicScript,
        arabicSize,
        urduSize,
    ]);

    return (
        <ArabicContext.Provider value={contextValue}>
            {children}
        </ArabicContext.Provider>
    );
};

export const useArabic = () => useContext(ArabicContext);
