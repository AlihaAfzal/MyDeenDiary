import React from 'react';
import { Text, StyleSheet, TextStyle } from 'react-native';

export interface AyahMarkerProps {
    verseNumber: number;
    size?: number;
    arabicFontSize?: number;
    color?: string;
    fontFamily?: string;
    useEasternDigits?: boolean;
    onPress?: () => void;
    style?: TextStyle | TextStyle[];
}

// Classical Arabic-Indic Numerals: ٠, ١, ٢, ٣, ٤, ٥, ٦, ٧, ٨, ٩ (for Madina / Uthmani typography: Amiri, Scheherazade, KFGQPC)
const MADINA_ARABIC_INDIC_DIGITS = ['\u0660', '\u0661', '\u0662', '\u0663', '\u0664', '\u0665', '\u0666', '\u0667', '\u0668', '\u0669'];

// Extended Arabic-Indic / Urdu Numerals: ۰, ۱, ۲, ۳, ۴, ۵, ۶, ۷, ۸, ۹ (for Indo-Pak typography: PDMS Saleem, NooreHira, IndopakNastaleeq)
// In Indo-Pak fonts like PDMS Saleem Quran, U+0661-U+0669 have 0 advance and empty outlines, whereas U+06F0-U+06F9 contain crisp, fully-proportioned numerals.
const INDOPAK_EXTENDED_DIGITS = ['\u06F0', '\u06F1', '\u06F2', '\u06F3', '\u06F4', '\u06F5', '\u06F6', '\u06F7', '\u06F8', '\u06F9'];

export function isIndoPakFont(fontFamily?: string): boolean {
    if (!fontFamily) return true;
    const lower = fontFamily.toLowerCase();
    return (
        lower.includes('saleem') ||
        lower.includes('indopak') ||
        lower.includes('nastaleeq') ||
        lower.includes('jameel') ||
        lower.includes('mehr') ||
        lower.includes('nafees')
    );
}

export const toIndoPakArabic = (num: number): string => {
    return String(num).replace(/\d/g, (d) => INDOPAK_EXTENDED_DIGITS[parseInt(d, 10)] ?? d);
};

export const toMadinaArabic = (num: number): string => {
    return String(num).replace(/\d/g, (d) => MADINA_ARABIC_INDIC_DIGITS[parseInt(d, 10)] ?? d);
};

export const toEasternArabic = (num: number, isIndoPak = false): string => {
    return isIndoPak ? toIndoPakArabic(num) : toMadinaArabic(num);
};

export const AyahMarker: React.FC<AyahMarkerProps> = ({
    verseNumber,
    size,
    arabicFontSize,
    color = '#16a34a',
    fontFamily = 'PDMS_Saleem_Quran',
    useEasternDigits = true,
    style,
}) => {
    const isIndoPak = isIndoPakFont(fontFamily);
    const displayText = useEasternDigits
        ? (isIndoPak ? toIndoPakArabic(verseNumber) : toMadinaArabic(verseNumber))
        : String(verseNumber);

    const baseSize = arabicFontSize || size || 24;
    const numDigits = String(verseNumber).length;

    // Indo-Pak glyphs (PDMS Saleem) for extended digits are drawn around 300 font units within a 2048 EM square.
    // Scaling the digit fontSize proportionally to ~1.32x-1.62x of the base Arabic font size ensures
    // the verse number inside the Ayah symbol scales dynamically with Arabic text settings while remaining
    // crisp, centered, and balanced.
    const bracketSize = isIndoPak ? Math.round(baseSize * 1.05) : Math.round(baseSize * 0.8);
    const digitSize = isIndoPak
        ? (numDigits >= 3
            ? Math.round(baseSize * 1.45)
            : numDigits === 2
            ? Math.round(baseSize * 1.62)
            : Math.round(baseSize * 1.78))
        : (numDigits >= 3
            ? Math.round(baseSize * 0.68)
            : numDigits === 2
            ? Math.round(baseSize * 0.72)
            : Math.round(baseSize * 0.76));

    return (
        <Text
            style={[
                styles.ayahMarkerText,
                {
                    color,
                    fontFamily,
                    fontSize: bracketSize,
                },
                style,
            ]}
        >
            {'\u00A0\uFD3F'}
            <Text
                style={[
                    styles.digitText,
                    {
                        color,
                        fontFamily,
                        fontSize: digitSize,
                    },
                ]}
            >
                {displayText}
            </Text>
            {'\uFD3E'}
        </Text>
    );
};

const styles = StyleSheet.create({
    ayahMarkerText: {
        includeFontPadding: false,
        writingDirection: 'rtl',
        fontWeight: '400',
    },
    digitText: {
        includeFontPadding: false,
        writingDirection: 'rtl',
        fontWeight: '400',
    },
});

export default AyahMarker;
