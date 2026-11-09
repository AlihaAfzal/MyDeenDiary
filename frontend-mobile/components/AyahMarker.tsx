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

const EASTERN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export const toEasternArabic = (num: number): string => {
    return String(num).replace(/\d/g, (d) => EASTERN_DIGITS[parseInt(d, 10)]);
};

export const AyahMarker: React.FC<AyahMarkerProps> = ({
    verseNumber,
    size = 28,
    color = '#10B981',
    useEasternDigits = true,
    onPress,
    style,
}) => {
    const displayText = useEasternDigits ? toEasternArabic(verseNumber) : String(verseNumber);
    // Dynamic precise font size with zero line-height offset
    const fontSize = displayText.length > 2 ? 9.5 : displayText.length === 2 ? 11.5 : 13;

    const Content = (
        <View
            style={[
                styles.outerCircle,
                {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    borderColor: color,
                },
                !onPress && styles.marginSpacing,
                style,
            ]}
        >
            <View
                style={[
                    styles.innerRing,
                    {
                        width: size - 6,
                        height: size - 6,
                        borderRadius: (size - 6) / 2,
                        borderColor: color,
                    },
                ]}
            >
                <Text
                    style={[
                        styles.numberText,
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
        </View>
    );

    if (onPress) {
        return (
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={onPress}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={[styles.touchableWrapper, { width: size, height: size }, style]}
            >
                {Content}
            </TouchableOpacity>
        );
    }

    return Content;
};

const styles = StyleSheet.create({
    touchableWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 8,
        marginVertical: 2,
        backgroundColor: 'transparent',
    },
    marginSpacing: {
        marginHorizontal: 8,
        marginVertical: 2,
    },
    outerCircle: {
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        backgroundColor: 'transparent',
    },
    innerRing: {
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 0.8,
        borderStyle: 'dashed',
        backgroundColor: 'transparent',
    },
    numberText: {
        fontFamily: 'Dubai-Bold',
        fontWeight: '700',
        textAlign: 'center',
        textAlignVertical: 'center',
        includeFontPadding: false,
    },
});

export default AyahMarker;
