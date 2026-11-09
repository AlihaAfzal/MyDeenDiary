import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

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
    const fontSize = displayText.length > 2 ? size * 0.34 : displayText.length === 2 ? size * 0.40 : size * 0.46;

    const Content = (
        <View style={[styles.container, { width: size, height: size }, style]}>
            <Svg width={size} height={size} viewBox="0 0 32 32" style={StyleSheet.absoluteFill}>
                {/* Outer serene ring */}
                <Circle
                    cx="16"
                    cy="16"
                    r="14"
                    stroke={color}
                    strokeWidth="1.4"
                    fill="none"
                    opacity={0.85}
                />
                {/* Inner delicate dotted ring */}
                <Circle
                    cx="16"
                    cy="16"
                    r="11.5"
                    stroke={color}
                    strokeWidth="0.8"
                    strokeDasharray="2, 2"
                    fill="none"
                    opacity={0.5}
                />
            </Svg>
            <View style={styles.numberWrapper} pointerEvents="none">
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
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
                {Content}
            </TouchableOpacity>
        );
    }

    return Content;
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 6,
        marginVertical: 1,
    },
    numberWrapper: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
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
