import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { TextStyle, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SupportedLanguage, TRANSLATIONS } from '../locales/translations';
import { FONTS, URDU_FONTS, URDU_FONT_SIZES, getUrduLineHeight as calcUrduLineHeight } from '../constants/theme';

export type UrduSize = 'small' | 'medium' | 'large';

export interface LanguageContextValue {
    language: SupportedLanguage;
    isUrdu: boolean;
    setLanguage: (lang: SupportedLanguage) => void;
    t: (key: string, fallback?: string) => string;
    fonts: typeof FONTS;
    urduSize: UrduSize;
    setUrduSize: (size: UrduSize) => Promise<void>;
    urduFontSize: number;
    getUrduStyle: (options?: { isMultiLine?: boolean; fontSize?: number; tightPadding?: boolean }) => TextStyle;
    getUrduLineHeight: (fontSize: number, isMultiLine?: boolean) => number | undefined;
    reloadLanguageForUser: (email?: string | null) => Promise<void>;
}

export const URDU_SIZE_METRICS: Record<UrduSize, { fontSize: number; singleLineHeight: number; multiLineHeight: number }> = {
    small: { fontSize: 16, singleLineHeight: 22, multiLineHeight: 22 },
    medium: { fontSize: 18, singleLineHeight: 25, multiLineHeight: 25 },
    large: { fontSize: 26, singleLineHeight: 35, multiLineHeight: 35 },
};

const URDU_SIZE_MAP: Record<UrduSize, number> = {
    small: URDU_SIZE_METRICS.small.fontSize,
    medium: URDU_SIZE_METRICS.medium.fontSize,
    large: URDU_SIZE_METRICS.large.fontSize,
};

const LanguageContext = createContext<LanguageContextValue>({
    language: 'en',
    isUrdu: false,
    setLanguage: () => {},
    t: (k, fb) => fb || k,
    fonts: FONTS,
    urduSize: 'medium',
    setUrduSize: async () => {},
    urduFontSize: 18,
    getUrduStyle: () => ({}),
    getUrduLineHeight: () => undefined,
    reloadLanguageForUser: async () => {},
});

export const LANGUAGE_STORAGE_KEY = 'userPref_lang';
export const URDU_SIZE_STORAGE_KEY = 'userPref_urduSize';

export const getLanguageStorageKey = (email?: string | null): string => {
    const clean = email?.trim().toLowerCase();
    return clean ? `${LANGUAGE_STORAGE_KEY}_${clean}` : `${LANGUAGE_STORAGE_KEY}_guest`;
};

export const getUrduSizeStorageKey = (email?: string | null): string => {
    const clean = email?.trim().toLowerCase();
    return clean ? `${URDU_SIZE_STORAGE_KEY}_${clean}` : `${URDU_SIZE_STORAGE_KEY}_guest`;
};

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
    const [language, setLanguageState] = useState<SupportedLanguage>('en');
    const [urduSize, setUrduSizeState] = useState<UrduSize>('medium');

    const reloadLanguageForUser = async (emailOverride?: string | null) => {
        try {
            const email = emailOverride !== undefined
                ? emailOverride
                : await AsyncStorage.getItem('userEmail');
            const saved = await AsyncStorage.getItem(getLanguageStorageKey(email));
            if (saved === 'en' || saved === 'ur') {
                setLanguageState(saved);
            } else {
                setLanguageState('en');
            }
            const savedUrduSize = await AsyncStorage.getItem(getUrduSizeStorageKey(email));
            if (savedUrduSize === 'small' || savedUrduSize === 'medium' || savedUrduSize === 'large') {
                setUrduSizeState(savedUrduSize);
            } else {
                setUrduSizeState('medium');
            }
        } catch {
            setLanguageState('en');
            setUrduSizeState('medium');
        }
    };

    useEffect(() => {
        reloadLanguageForUser();
    }, []);

    const setLanguage = async (lang: SupportedLanguage) => {
        setLanguageState(lang);
        try {
            const email = await AsyncStorage.getItem('userEmail');
            await AsyncStorage.setItem(getLanguageStorageKey(email), lang);
        } catch {
            // Non-blocking
        }
    };

    const setUrduSize = async (size: UrduSize) => {
        setUrduSizeState(size);
        try {
            const email = await AsyncStorage.getItem('userEmail');
            await AsyncStorage.setItem(getUrduSizeStorageKey(email), size);
        } catch {
            // Non-blocking
        }
    };

    const isUrdu = language === 'ur';

    const t = (key: string, fallback?: string): string => {
        const dict = TRANSLATIONS[language];
        if (dict && dict[key]) {
            return dict[key];
        }
        if (TRANSLATIONS.en[key]) {
            return TRANSLATIONS.en[key];
        }
        return fallback || key;
    };

    const fonts = isUrdu ? URDU_FONTS : FONTS;
    const urduFontSize = URDU_SIZE_MAP[urduSize] || 18;

    const getUrduStyle = (options?: { isMultiLine?: boolean; fontSize?: number; tightPadding?: boolean }): TextStyle => {
        const metrics = URDU_SIZE_METRICS[urduSize];
        const targetSize = options?.fontSize ?? metrics.fontSize;
        const isMulti = options?.isMultiLine ?? false;
        const computedLineHeight = isMulti
            ? metrics.multiLineHeight
            : metrics.singleLineHeight;

        return {
            fontFamily: 'Dubai-W23',
            fontSize: targetSize,
            lineHeight: computedLineHeight,
            textAlign: 'right',
            writingDirection: 'rtl',
            includeFontPadding: false,
            ...(options?.tightPadding !== false ? { paddingVertical: 2 } : {}),
        };
    };

    const getUrduLineHeight = (fontSize: number, isMultiLine: boolean = false): number | undefined => {
        return calcUrduLineHeight(fontSize, isMultiLine);
    };

    return (
        <LanguageContext.Provider
            value={{
                language,
                isUrdu,
                setLanguage,
                t,
                fonts,
                urduSize,
                setUrduSize,
                urduFontSize,
                getUrduStyle,
                getUrduLineHeight,
                reloadLanguageForUser,
            }}
        >
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => useContext(LanguageContext);

