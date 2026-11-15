import React from 'react';
import { Text, StyleSheet, TextStyle } from 'react-native';

interface AyahMarkerProps {
    verseNumber: number;
    size?: number;
    color?: string;
    useEasternDigits?: boolean;
    onPress?: () => void;
    style?: TextStyle | TextStyle[];
}

// Classical Arabic-Indic Numerals: ٠, ١, ٢, ٣, ٤, ٥, ٦, ٧, ٨, ٩
const ARABIC_INDIC_DIGITS = ['\u0660', '\u0661', '\u0662', '\u0663', '\u0664', '\u0665', '\u0666', '\u0667', '\u0668', '\u0669'];

export const toEasternArabic = (num: number): string => {
    return String(num).replace(/\d/g, (d) => ARABIC_INDIC_DIGITS[parseInt(d, 10)]);
};

export const AyahMarker: React.FC<AyahMarkerProps> = ({
    verseNumber,
    size = 19,
    color = '#059669',
    useEasternDigits = true,
    style,
}) => {
    const displayText = useEasternDigits ? toEasternArabic(verseNumber) : String(verseNumber);
    const markerFontSize = Math.round(size * 0.9);

    return (
        <Text
            style={[
                styles.ayahMarkerText,
                {
                    color,
                    fontSize: markerFontSize,
                },
                style,
            ]}
        >
            {` \uFD3F${displayText}\uFD3E `}
        </Text>
    );
};

const styles = StyleSheet.create({
    ayahMarkerText: {
        fontFamily: 'Dubai-W23',
        fontWeight: '600',
        textAlign: 'center',
        textAlignVertical: 'center',
        includeFontPadding: false,
        writingDirection: 'rtl',
    },
});

export default AyahMarker;
