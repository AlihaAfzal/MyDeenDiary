import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

interface QazaIconProps {
    focused?: boolean;
    color: string;
    size?: number;
    strokeWidth?: number;
}

/**
 * Dignified, minimalist outline icon representing missed/makeup prayers (Qaza):
 * A clean calendar sheet with tracked prayer slots and a clock badge in the bottom-right corner.
 */
export default function QazaIcon({
    focused = false,
    color,
    size = 24,
    strokeWidth = 1.75,
}: QazaIconProps) {
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            {/* Top Calendar Binding Rings */}
            <Path
                d="M8 2.2V4.4M16 2.2V4.4"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
            />

            {/* Calendar Sheet Outline */}
            <Path
                d="M12.5 21H6.5C5.1 21 4 19.9 4 18.5V6.7C4 5.3 5.1 4.2 6.5 4.2H17.5C18.9 4.2 20 5.3 20 6.7V12.5"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
            />

            {/* Calendar Header Line */}
            <Path
                d="M4 8.5H20"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
            />

            {/* Prayer Track Slots / Date Markers */}
            <Path
                d="M7.5 12H9.5M13 12H15M7.5 16H9.5"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
            />

            {/* Bottom-Right Clock Badge */}
            <Circle
                cx={17}
                cy={17}
                r={4.5}
                stroke={color}
                strokeWidth={strokeWidth}
                fill={focused ? color : 'none'}
            />

            {/* Clock Hands */}
            <Path
                d="M17 14.6V17H19.2"
                stroke={focused ? '#FFFFFF' : color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </Svg>
    );
}

