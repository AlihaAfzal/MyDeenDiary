import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

interface AyahMarkerProps {
    verseNumber: number;
    size?: number;
    color?: string;
    useEasternDigits?: boolean;
    onPress?: () => void;
    style?: any;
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
    onPress,
    style,
}) => {
    const displayText = useEasternDigits ? toEasternArabic(verseNumber) : String(verseNumber);
    // Delicate, strictly proportional diameter (18px to 20px)
    const markerSize = Math.min(20, Math.max(18, Math.round(size)));
    const fontSize = displayText.length > 2 ? 8.5 : displayText.length === 2 ? 9.5 : 10;

    const Badge = (
        <View
            style={[
                styles.delicateRing,
                {
                    width: markerSize,
                    height: markerSize,
                    borderRadius: markerSize / 2,
                    borderColor: color,
                },
                style,
            ]}
        >
            <Text
                style={[
                    styles.verseNumberText,
                    {
                        color,
                        fontSize,
                    },
                ]}
                numberOfLines={1}
            >
                {displayText}
            </Text>
        </View>
    );

    if (onPress) {
        return (
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={onPress}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.touchableWrapper}
            >
                {Badge}
            </TouchableOpacity>
        );
    }

    return Badge;
};

const styles = StyleSheet.create({
    touchableWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 3,
        paddingHorizontal: 1,
        alignSelf: 'center',
    },
    delicateRing: {
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 0.8,
        backgroundColor: 'transparent',
        marginHorizontal: 3,
        alignSelf: 'center',
    },
    verseNumberText: {
        fontFamily: 'Dubai-W23',
        fontWeight: '600',
        textAlign: 'center',
        textAlignVertical: 'center',
        includeFontPadding: false,
        writingDirection: 'rtl',
    },
});

export default AyahMarker;
